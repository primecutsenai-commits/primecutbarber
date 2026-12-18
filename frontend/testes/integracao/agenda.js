import { describe, test, before, after } from "node:test";
import assert from "node:assert/strict";
import { prepararInterface } from "../apoio/contexto.js";
import { solicitar } from "../../js/api.js";
import { dataLocal, somarDias } from "../../js/interface.js";

describe("agenda do painel com disponibilidade e concorrência reais", () => {
    let contexto; let cliente; let profissional; let servicos; let data; let reserva;
    before(async () => {
        contexto = await prepararInterface();
        servicos = await Promise.all([
            solicitar("/servicos", { metodo: "POST", dados: { nome: "Corte", preco: "35.50", duracao: 30 } }),
            solicitar("/servicos", { metodo: "POST", dados: { nome: "Barba", preco: "24.50", duracao: 30 } })
        ]);
        cliente = await solicitar("/clientes", { metodo: "POST", dados: { nome: "Cliente da agenda", telefone: "11977776666" } });
        profissional = await solicitar("/barbeiros", { metodo: "POST", dados: { nome: "Profissional", percentualComissao: "40.00", servicos: servicos.map((item) => item.id) } });
        const horarios = Array.from({ length: 7 }, (_, diaSemana) => ({ diaSemana, inicio: "08:00", fim: "18:00" }));
        await solicitar("/horarios-funcionamento", { metodo: "PUT", dados: { horarios } });
        await solicitar(`/barbeiros/${profissional.id}/horarios`, { metodo: "PUT", dados: { horarios } });
        data = somarDias(dataLocal(contexto.conta.barbearia.fusoHorario), 1);
    });
    after(async () => { if (contexto) await contexto.encerrarInterface(); });

    test("o total vem da API e duas reservas simultâneas ocupam somente uma vaga", async () => {
        const consulta = await solicitar(`/disponibilidade?data=${data}&barbeiroId=${profissional.id}&servicos=${servicos.map((item) => item.id)}`);
        assert.equal(consulta.precoTotal, "60.00"); assert.equal(consulta.duracaoTotal, 60);
        const dados = { clienteId: cliente.id, barbeiroId: profissional.id, servicos: servicos.map((item) => item.id), data, hora: "09:00", observacoes: "Preferência do cliente" };
        const resultados = await Promise.allSettled([solicitar("/agendamentos", { metodo: "POST", dados }), solicitar("/agendamentos", { metodo: "POST", dados })]);
        assert.equal(resultados.filter((item) => item.status === "fulfilled").length, 1);
        assert.equal(resultados.find((item) => item.status === "rejected").reason.status, 409);
        reserva = resultados.find((item) => item.status === "fulfilled").value;
        const lista = await solicitar(`/agendamentos?inicio=${data}&fim=${data}&limite=20`);
        assert.equal(lista.total, 1); assert.equal(lista.dados[0].Cliente.nome, cliente.nome);
        assert.equal(lista.dados[0].Barbeiro.nome, profissional.nome); assert.equal(lista.dados[0].itens.length, 2);
    });

    test("reagendamento mantém o orçamento histórico e libera a vaga anterior", async () => {
        await solicitar(`/servicos/${servicos[0].id}`, { metodo: "PUT", dados: { preco: "99.90", duracao: 45 } });
        const novaData = somarDias(data, 1);
        const consulta = await solicitar(`/agendamentos/${reserva.id}/disponibilidade?data=${novaData}&barbeiroId=${profissional.id}&servicos=${servicos.map((item) => item.id)}`);
        assert.equal(consulta.precoTotal, "60.00"); assert.equal(consulta.duracaoTotal, 60);
        await solicitar(`/agendamentos/${reserva.id}/reagendar`, { metodo: "PUT", dados: { barbeiroId: profissional.id, servicos: servicos.map((item) => item.id), data: novaData, hora: "10:00" } });
        const salvo = await solicitar(`/agendamentos/${reserva.id}`);
        assert.equal(salvo.precoTotal, "60.00"); assert.equal(salvo.itens[0].duracao, 30);
        const anterior = await solicitar(`/disponibilidade?data=${data}&barbeiroId=${profissional.id}&servicos=${servicos[1].id}`);
        assert.ok(anterior.horarios.some((item) => item.hora === "09:00"));
    });

    test("confirmação, restrição de início futuro e cancelamento obedecem às transições", async () => {
        assert.equal((await solicitar(`/agendamentos/${reserva.id}/confirmar`, { metodo: "POST" })).status, "confirmado");
        await assert.rejects(solicitar(`/agendamentos/${reserva.id}/iniciar`, { metodo: "POST" }), (erro) => erro.status === 409);
        assert.equal((await solicitar(`/agendamentos/${reserva.id}/cancelar`, { metodo: "POST" })).status, "cancelado");
        await assert.rejects(solicitar(`/agendamentos/${reserva.id}/confirmar`, { metodo: "POST" }), (erro) => erro.status === 409);
    });

    test("início e conclusão de atendimento geram uma única comissão", async () => {
        const atendimento = await solicitar("/agendamentos", { metodo: "POST", dados: { clienteId: cliente.id, barbeiroId: profissional.id, servicos: [servicos[1].id], data, hora: "11:00" } });
        await solicitar(`/agendamentos/${atendimento.id}/confirmar`, { metodo: "POST" });
        // Simula a passagem do tempo exclusivamente no banco isolado desta integração.
        await contexto.modelos.Agendamento.update({ inicio: new Date(Date.now() - 3600000), fim: new Date(Date.now() - 1800000) }, { where: { id: atendimento.id, barbeariaId: contexto.conta.barbearia.id } });
        await solicitar(`/agendamentos/${atendimento.id}/iniciar`, { metodo: "POST" });
        assert.equal((await solicitar(`/agendamentos/${atendimento.id}/concluir`, { metodo: "POST" })).status, "concluido");
        await solicitar(`/agendamentos/${atendimento.id}/concluir`, { metodo: "POST" });
        assert.equal(await contexto.modelos.Comissao.count({ where: { agendamentoId: atendimento.id, barbeariaId: contexto.conta.barbearia.id } }), 1);
    });
});
