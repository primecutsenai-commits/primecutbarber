import { describe, test, before, after } from "node:test";
import assert from "node:assert/strict";
import { prepararInterface } from "../apoio/contexto.js";
import { solicitar } from "../../js/api.js";
import { dataLocal, somarDias } from "../../js/interface.js";
import { registrarRecebimento, obterRecebimentoPendente } from "../../js/recebimentos.js";

describe("financeiro do painel com reenvio seguro e histórico real", () => {
    let contexto; let atendimento; let primeiroPagamento; let profissional;
    before(async () => {
        contexto = await prepararInterface();
        const servico = await solicitar("/servicos", { metodo: "POST", dados: { nome: "Atendimento financeiro", preco: "100.00", duracao: 30 } });
        profissional = await solicitar("/barbeiros", { metodo: "POST", dados: { nome: "Profissional financeiro", percentualComissao: "50.00", servicos: [servico.id] } });
        const cliente = await solicitar("/clientes", { metodo: "POST", dados: { nome: "Cliente financeiro", telefone: "11966665555" } });
        const horarios = Array.from({ length: 7 }, (_, diaSemana) => ({ diaSemana, inicio: "08:00", fim: "18:00" }));
        await solicitar("/horarios-funcionamento", { metodo: "PUT", dados: { horarios } });
        await solicitar(`/barbeiros/${profissional.id}/horarios`, { metodo: "PUT", dados: { horarios } });
        atendimento = await solicitar("/agendamentos", { metodo: "POST", dados: { clienteId: cliente.id, barbeiroId: profissional.id, servicos: [servico.id], data: somarDias(dataLocal(contexto.conta.barbearia.fusoHorario), 1), hora: "09:00" } });
        await solicitar(`/agendamentos/${atendimento.id}/confirmar`, { metodo: "POST" });
    });
    after(async () => { if (contexto) await contexto.encerrarInterface(); });

    test("resposta perdida preserva a operação e o reenvio não duplica recebimentos", async () => {
        const dados = { agendamentoId: atendimento.id, valor: "40.00", forma: "pix" };
        const fetchOriginal = globalThis.fetch; let perdeuResposta = false;
        globalThis.fetch = async (caminho, opcoes) => {
            const resposta = await fetchOriginal(caminho, opcoes);
            if (!perdeuResposta && caminho === "/api/v1/pagamentos" && opcoes.method === "POST") { perdeuResposta = true; throw new TypeError("Resposta perdida após gravação"); }
            return resposta;
        };
        try { await assert.rejects(registrarRecebimento(contexto.conta.usuario, dados), /Não foi possível conectar/); }
        finally { globalThis.fetch = fetchOriginal; }
        assert.ok(obterRecebimentoPendente(contexto.conta.usuario));
        await assert.rejects(registrarRecebimento(contexto.conta.usuario, { ...dados, valor: "45.00" }), /recebimento sem confirmação/);
        primeiroPagamento = await registrarRecebimento(contexto.conta.usuario, dados);
        assert.equal(obterRecebimentoPendente(contexto.conta.usuario), null);
        const lista = await solicitar(`/pagamentos?agendamentoId=${atendimento.id}`);
        assert.equal(lista.total, 1); assert.equal(lista.dados[0].id, primeiroPagamento.id);
    });

    test("saldo impede excesso e estornos preservam os lançamentos", async () => {
        await registrarRecebimento(contexto.conta.usuario, { agendamentoId: atendimento.id, valor: "60.00", forma: "dinheiro" });
        await assert.rejects(registrarRecebimento(contexto.conta.usuario, { agendamentoId: atendimento.id, valor: "1.00", forma: "pix" }), (erro) => erro.status === 409);
        assert.equal(obterRecebimentoPendente(contexto.conta.usuario), null);
        await solicitar(`/pagamentos/${primeiroPagamento.id}/estornar`, { metodo: "POST", dados: { motivo: "Ajuste do recebimento" } });
        await registrarRecebimento(contexto.conta.usuario, { agendamentoId: atendimento.id, valor: "40.00", forma: "cartao_debito" });
        const lista = await solicitar(`/pagamentos?agendamentoId=${atendimento.id}`);
        assert.equal(lista.total, 3); assert.ok(lista.dados.some((item) => item.id === primeiroPagamento.id && item.estornadoEm));
        await assert.rejects(solicitar(`/agendamentos/${atendimento.id}/cancelar`, { metodo: "POST" }), (erro) => erro.status === 409);
    });

    test("despesas permitem correção de descrição e cancelamento sem apagar histórico", async () => {
        const despesa = await solicitar("/despesas", { metodo: "POST", dados: { descricao: "Material de trabalho", categoria: "Insumos", valor: "20.00" } });
        await solicitar(`/despesas/${despesa.id}`, { metodo: "PUT", dados: { descricao: "Material utilizado", categoria: "Operação" } });
        const cancelada = await solicitar("/despesas", { metodo: "POST", dados: { descricao: "Lançamento de teste", categoria: "Outros", valor: "5.00" } });
        await solicitar(`/despesas/${cancelada.id}`, { metodo: "DELETE", dados: { motivo: "Lançamento incorreto" } });
        assert.equal((await solicitar("/despesas")).total, 2);
        const resumo = await solicitar("/financeiro");
        assert.equal(resumo.receitasLiquidas, "100.00"); assert.equal(resumo.estornos, "40.00");
        assert.equal(resumo.despesasLiquidas, "20.00"); assert.equal(resumo.lucroOperacional, "80.00");
    });

    test("conclusão gera comissão e o repasse repetido é registrado uma única vez", async () => {
        await contexto.modelos.Agendamento.update({ inicio: new Date(Date.now() - 3600000), fim: new Date(Date.now() - 1800000) }, { where: { id: atendimento.id, barbeariaId: contexto.conta.barbearia.id } });
        await solicitar(`/agendamentos/${atendimento.id}/iniciar`, { metodo: "POST" });
        await solicitar(`/agendamentos/${atendimento.id}/concluir`, { metodo: "POST" });
        const lista = await solicitar(`/comissoes?status=pendente&barbeiroId=${profissional.id}`);
        assert.equal(lista.total, 1); assert.equal(lista.dados[0].valor, "50.00");
        const repasse = await solicitar(`/comissoes/${lista.dados[0].id}/pagar`, { metodo: "POST" });
        const repetido = await solicitar(`/comissoes/${lista.dados[0].id}/pagar`, { metodo: "POST" });
        assert.equal(repasse.pagaEm, repetido.pagaEm);
        const resumo = await solicitar("/financeiro"); assert.equal(resumo.comissoesPagas, "50.00"); assert.equal(resumo.lucroOperacional, "30.00");
    });

    test("relatórios conciliam caixa, serviços e desempenho no período", async () => {
        const dados = await solicitar("/relatorios");
        assert.equal(dados.financeiro.receitasLiquidas, "100.00"); assert.equal(dados.financeiro.lucroOperacional, "30.00");
        assert.equal(dados.agenda.atendimentosConcluidos, 1);
        assert.equal(dados.agenda.servicosMaisRealizados[0].quantidade, 1);
        assert.equal(dados.agenda.desempenhoProfissionais.find((item) => item.barbeiroId === profissional.id).concluidos, 1);
    });
});
