import { describe, test, before, after } from "node:test";
import assert from "node:assert/strict";
import { prepararInterface } from "../apoio/contexto.js";
import { solicitar } from "../../js/api.js";
import { solicitarPublico, listarCatalogoPublico } from "../../js/publico.js";
import { dataLocal, somarDias } from "../../js/interface.js";

describe("agendamento público pelo cliente Fetch e proxy", () => {
    let contexto;
    let servico;
    let adicional;
    let profissional;
    let slug;
    let data;
    let reserva;
    before(async () => {
        contexto = await prepararInterface();
        slug = contexto.conta.barbearia.slug;
        data = somarDias(dataLocal(contexto.conta.barbearia.fusoHorario), 2);
        servico = await solicitar("/servicos", { metodo: "POST", dados: { nome: "Corte público", preco: "45.50", duracao: 30 } });
        adicional = await solicitar("/servicos", { metodo: "POST", dados: { nome: "Barba pública", preco: "25.00", duracao: 20 } });
        profissional = await solicitar("/barbeiros", { metodo: "POST", dados: { nome: "Profissional público", percentualComissao: "40.00", servicos: [servico.id, adicional.id] } });
        await solicitar("/barbeiros", { metodo: "POST", dados: { nome: "Somente corte", servicos: [servico.id] } });
        const horarios = Array.from({ length: 7 }, (_, diaSemana) => [
            { diaSemana, inicio: "09:00", fim: "12:00" }, { diaSemana, inicio: "13:00", fim: "18:00" }
        ]).flat();
        await solicitar("/horarios-funcionamento", { metodo: "PUT", dados: { horarios } });
        await solicitar(`/barbeiros/${profissional.id}/horarios`, { metodo: "PUT", dados: { horarios } });
    });
    after(async () => { if (contexto) await contexto.encerrarInterface(); });

    test("apresentação e catálogo não expõem dados privados e filtram profissionais habilitados", async () => {
        const empresa = await solicitarPublico(slug);
        assert.equal(empresa.nome, contexto.conta.barbearia.nome);
        assert.equal(empresa.Assinatura, undefined);
        assert.equal((await listarCatalogoPublico(slug, "/servicos")).length, 2);
        const profissionais = await listarCatalogoPublico(slug, "/barbeiros", { servicos: `${servico.id},${adicional.id}` });
        assert.deepEqual(profissionais.map((item) => item.id), [profissional.id]);
        assert.equal(profissionais[0].percentualComissao, undefined);
        assert.equal(profissionais[0].usuarioId, undefined);
    });

    test("disponibilidade calcula soma dos serviços e respeita intervalo", async () => {
        const parametros = new URLSearchParams({ servicos: `${servico.id},${adicional.id}`, barbeiroId: profissional.id, data });
        const vagas = await solicitarPublico(slug, `/disponibilidade?${parametros}`);
        assert.equal(vagas.precoTotal, "70.50");
        assert.equal(vagas.duracaoTotal, 50);
        assert.equal(vagas.percentualComissao, undefined);
        assert.ok(vagas.horarios.some((item) => item.hora === "09:00"));
        assert.ok(!vagas.horarios.some((item) => item.hora === "12:00"));
    });

    test("duas reservas públicas concorrentes ocupam uma única vaga", async () => {
        const dados = { barbeiroId: profissional.id, servicos: [servico.id, adicional.id], data, hora: "09:00",
            cliente: { nome: "Cliente público", telefone: "11977776666", email: "publico@exemplo.com" } };
        const resultados = await Promise.allSettled([
            solicitarPublico(slug, "/agendamentos", { metodo: "POST", dados }),
            solicitarPublico(slug, "/agendamentos", { metodo: "POST", dados })
        ]);
        assert.equal(resultados.filter((item) => item.status === "fulfilled").length, 1);
        assert.equal(resultados.find((item) => item.status === "rejected").reason.status, 409);
        reserva = resultados.find((item) => item.status === "fulfilled").value;
        assert.match(reserva.tokenAgendamento, /^[a-f0-9]{64}$/);
        assert.equal(reserva.clienteId, undefined);
        assert.equal(reserva.tokenPublicoHash, undefined);
    });

    test("confirmação exige código público e conserva preços e durações históricos", async () => {
        await assert.rejects(solicitarPublico(slug, `/agendamentos/${reserva.id}`), (erro) => erro.status === 404);
        // O JWT do proprietário não substitui o código específico da reserva pública.
        await assert.rejects(solicitar(`/publico/${slug}/agendamentos/${reserva.id}`), (erro) => erro.status === 404);
        await solicitar(`/servicos/${servico.id}`, { metodo: "PUT", dados: { preco: "99.00", duracao: 60 } });
        const registro = await solicitarPublico(slug, `/agendamentos/${reserva.id}`, {
            cabecalhos: { Authorization: `Agendamento ${reserva.tokenAgendamento}` }
        });
        assert.equal(registro.precoTotal, "70.50");
        assert.equal(registro.duracaoTotal, 50);
        assert.ok(registro.servicos.some((item) => item.preco === "45.50"));
    });

    test("cancelamento autenticado pelo código libera a vaga", async () => {
        const resultado = await solicitarPublico(slug, `/agendamentos/${reserva.id}/cancelar`, {
            metodo: "POST", cabecalhos: { Authorization: `Agendamento ${reserva.tokenAgendamento}` }
        });
        assert.equal(resultado.status, "cancelado");
        const vagas = await solicitarPublico(slug, `/disponibilidade?servicos=${servico.id}&barbeiroId=${profissional.id}&data=${data}`);
        assert.ok(vagas.horarios.some((item) => item.hora === "09:00"));
    });
});
