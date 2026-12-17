import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { prepararTeste } from "../apoio/contexto.js";
import { prepararAgenda } from "../apoio/agenda.js";
import { horarioParaUtc, partesLocais } from "../../src/utilitarios/datas.js";

test("pagamentos, estornos, despesas, comissões e indicadores reais", async (etapa) => {
    const contexto = await prepararTeste();
    const { requisitar, modelos } = contexto;
    try {
        const conta = await contexto.cadastrar();
        const outra = await contexto.cadastrar();
        const token = conta.token;
        const agenda = await prepararAgenda(contexto, conta);
        const reserva = await agenda.criar("/agendamentos", { ...agenda.dados, hora: "09:00" });
        await requisitar(`/agendamentos/${reserva.id}/confirmar`, { metodo: "POST", token });
        let primeiro;
        let segundo;
        let comissao;
        let finalizado;

        await etapa.test("pagamentos concorrentes não ultrapassam o saldo da reserva", async () => {
            const resultados = await Promise.all([1, 2].map(() => requisitar("/pagamentos", { metodo: "POST", token,
                cabecalhos: { "Idempotency-Key": randomUUID() }, corpo: { agendamentoId: reserva.id, valor: "25.00", forma: "pix" } })));
            assert.equal(resultados.filter((resultado) => resultado.status === 201).length, 1);
            assert.equal(resultados.filter((resultado) => resultado.status === 409).length, 1);
            primeiro = resultados.find((resultado) => resultado.status === 201).dados;
        });

        await etapa.test("reenvio idempotente não duplica recebimento e rejeita conteúdo diferente", async () => {
            const chave = randomUUID();
            const opcoes = { metodo: "POST", token, cabecalhos: { "Idempotency-Key": chave }, corpo: { agendamentoId: reserva.id, valor: "10.50", forma: "dinheiro" } };
            const criado = await requisitar("/pagamentos", opcoes);
            assert.equal(criado.status, 201);
            segundo = criado.dados;
            const repetido = await requisitar("/pagamentos", opcoes);
            assert.equal(repetido.status, 200);
            assert.equal(repetido.dados.id, segundo.id);
            assert.equal((await requisitar("/pagamentos", { ...opcoes, corpo: { ...opcoes.corpo, valor: "5.00" } })).status, 409);
            assert.equal(await modelos.Pagamento.count({ where: { agendamentoId: reserva.id } }), 2);
            assert.equal((await requisitar(`/agendamentos/${reserva.id}/cancelar`, { metodo: "POST", token })).status, 409);
        });

        await etapa.test("estorno preserva o lançamento e libera cancelamento somente após devolver tudo", async () => {
            assert.equal((await requisitar(`/pagamentos/${primeiro.id}/estornar`, { metodo: "POST", token: outra.token, corpo: { motivo: "Tentativa" } })).status, 404);
            for (const pagamento of [primeiro, segundo]) {
                const resultado = await requisitar(`/pagamentos/${pagamento.id}/estornar`, { metodo: "POST", token, corpo: { motivo: "Cancelamento solicitado" } });
                assert.equal(resultado.status, 200);
                assert.ok(resultado.dados.estornadoEm);
            }
            assert.equal(await modelos.Pagamento.count({ where: { agendamentoId: reserva.id } }), 2);
            assert.equal((await requisitar(`/agendamentos/${reserva.id}/cancelar`, { metodo: "POST", token })).status, 200);
        });

        await etapa.test("conclusão e comissão paga mantêm o valor e são idempotentes", async () => {
            finalizado = await agenda.criar("/agendamentos", { ...agenda.dados, hora: "10:00" });
            await requisitar(`/agendamentos/${finalizado.id}/confirmar`, { metodo: "POST", token });
            await modelos.Agendamento.update({ inicio: new Date(Date.now() - 3600000), fim: new Date(Date.now() - 1800000) }, { where: { id: finalizado.id, barbeariaId: conta.barbearia.id } });
            assert.equal((await requisitar(`/agendamentos/${finalizado.id}/iniciar`, { metodo: "POST", token })).status, 200);
            assert.equal((await requisitar(`/agendamentos/${finalizado.id}/concluir`, { metodo: "POST", token })).status, 200);
            const pagamento = await requisitar("/pagamentos", { metodo: "POST", token, cabecalhos: { "Idempotency-Key": randomUUID() },
                corpo: { agendamentoId: finalizado.id, valor: "35.50", forma: "cartao_credito" } });
            assert.equal(pagamento.status, 201);
            comissao = await modelos.Comissao.findOne({ where: { agendamentoId: finalizado.id } });
            assert.equal(comissao.valor, "14.20");
            const primeiroPagamento = await requisitar(`/comissoes/${comissao.id}/pagar`, { metodo: "POST", token });
            const repetido = await requisitar(`/comissoes/${comissao.id}/pagar`, { metodo: "POST", token });
            assert.equal(primeiroPagamento.status, 200);
            assert.equal(repetido.dados.pagaEm, primeiroPagamento.dados.pagaEm);
        });

        await etapa.test("despesas canceladas permanecem no histórico e relatórios conciliam centavos", async () => {
            const despesa = await agenda.criar("/despesas", { descricao: "Material de trabalho", categoria: "insumos", valor: "10.00" });
            const incorreta = await agenda.criar("/despesas", { descricao: "Lançamento incorreto", categoria: "insumos", valor: "5.00" });
            assert.equal((await requisitar(`/despesas/${incorreta.id}`, { metodo: "DELETE", token, corpo: { motivo: "Lançamento duplicado" } })).status, 200);
            assert.equal((await modelos.Despesa.findByPk(despesa.id)).valor, "10.00");
            const resumo = await requisitar("/financeiro", { token });
            assert.equal(resumo.status, 200);
            assert.equal(resumo.dados.receitasBrutas, "71.00");
            assert.equal(resumo.dados.estornos, "35.50");
            assert.equal(resumo.dados.receitasLiquidas, "35.50");
            assert.equal(resumo.dados.despesasLiquidas, "10.00");
            assert.equal(resumo.dados.comissoesPagas, "14.20");
            assert.equal(resumo.dados.lucroOperacional, "11.30");
            assert.equal(resumo.dados.ticketMedio, "35.50");
            assert.equal(resumo.dados.faturamentoMensal[0].valor, "35.50");
            assert.equal((await requisitar("/financeiro", { token: outra.token })).dados.receitasLiquidas, "0.00");
        });

        await etapa.test("ocupação considera capacidade, pausas, bloqueios e cancelamentos", async () => {
            await agenda.criar("/agendamentos", { ...agenda.dados, hora: "15:00" });
            await agenda.criar("/bloqueios-agenda", { barbeiroId: agenda.barbeiro.id,
                inicio: horarioParaUtc(agenda.data, "16:00", conta.barbearia.fusoHorario).toISOString(),
                fim: horarioParaUtc(agenda.data, "17:00", conta.barbearia.fusoHorario).toISOString(), motivo: "Pausa" });
            const painel = await requisitar(`/dashboard?inicio=${agenda.data}&fim=${agenda.data}`, { token });
            assert.equal(painel.status, 200);
            assert.equal(painel.dados.agenda.minutosDisponiveis, 420);
            assert.equal(painel.dados.agenda.minutosReservados, 30);
            assert.equal(painel.dados.agenda.taxaOcupacao, 7.14);
            const hoje = partesLocais(new Date(), conta.barbearia.fusoHorario).data;
            const relatorio = await requisitar(`/relatorios?inicio=${hoje}&fim=${agenda.data}`, { token });
            assert.equal(relatorio.status, 200);
            assert.equal(relatorio.dados.financeiro.receitasLiquidas, "35.50");
        });

        await etapa.test("estorno posterior não apaga a receita do período original", async () => {
            const outraAgenda = await prepararAgenda(contexto, outra);
            const outraReserva = await outraAgenda.criar("/agendamentos", { ...outraAgenda.dados, hora: "09:00" });
            await requisitar(`/agendamentos/${outraReserva.id}/confirmar`, { metodo: "POST", token: outra.token });
            const ontem = new Date(Date.now() - 86400000);
            const opcoes = { metodo: "POST", token: outra.token, cabecalhos: { "Idempotency-Key": randomUUID() },
                corpo: { agendamentoId: outraReserva.id, valor: "35.50", forma: "pix", recebidoEm: ontem.toISOString() } };
            const recebido = await requisitar("/pagamentos", opcoes);
            assert.equal(recebido.status, 201);
            assert.equal((await requisitar("/pagamentos", opcoes)).status, 200);
            assert.equal((await requisitar(`/pagamentos/${recebido.dados.id}/estornar`, { metodo: "POST", token: outra.token, corpo: { motivo: "Devolução ao cliente" } })).status, 200);
            const data = partesLocais(ontem, outra.barbearia.fusoHorario).data;
            const historico = await requisitar(`/financeiro?inicio=${data}&fim=${data}`, { token: outra.token });
            assert.equal(historico.dados.receitasLiquidas, "35.50");
            const atual = await requisitar("/financeiro", { token: outra.token });
            assert.equal(atual.dados.receitasLiquidas, "-35.50");
            assert.equal(atual.dados.lucroOperacional, "-35.50");
        });

        await etapa.test("recepção não acessa relatórios financeiros e o plano controla funcionalidades", async () => {
            const email = `${randomUUID()}@exemplo.com`;
            await agenda.criar("/usuarios", { nome: "Recepção", email, senha: contexto.senha, perfil: "recepcionista" });
            const login = await requisitar("/autenticacao/login", { metodo: "POST", corpo: { email, senha: contexto.senha } });
            assert.equal((await requisitar("/financeiro", { token: login.dados.token })).status, 403);
            assert.equal((await requisitar("/dashboard", { token: login.dados.token })).dados.financeiro, null);
            assert.equal((await requisitar("/pagamentos", { token: login.dados.token })).status, 200);
            const plano = await modelos.Plano.findOne({ where: { nome: "Básico" } });
            await modelos.Assinatura.update({ planoId: plano.id }, { where: { barbeariaId: conta.barbearia.id } });
            assert.equal((await requisitar("/financeiro", { token })).status, 403);
            assert.equal((await requisitar("/dashboard", { token })).dados.financeiro, null);
        });
    } finally { await contexto.encerrar(); }
});
