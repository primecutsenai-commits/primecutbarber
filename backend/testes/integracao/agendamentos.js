import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { prepararTeste } from "../apoio/contexto.js";
import { prepararAgenda } from "../apoio/agenda.js";
import { horarioParaUtc } from "../../src/utilitarios/datas.js";

test("agenda privada e pública, concorrência, histórico e transições", async (etapa) => {
    const contexto = await prepararTeste();
    const { requisitar, modelos } = contexto;
    try {
        const conta = await contexto.cadastrar();
        const outra = await contexto.cadastrar();
        const token = conta.token;
        const agenda = await prepararAgenda(contexto, conta);
        let reserva;
        let reservaOutra;
        let tokenBarbeiro;

        await etapa.test("disponibilidade respeita períodos e intervalos", async () => {
            const resultado = await requisitar(`/disponibilidade?${agenda.consulta}`, { token });
            assert.equal(resultado.status, 200);
            assert.equal(resultado.dados.precoTotal, "35.50");
            assert.ok(resultado.dados.horarios.some((horario) => horario.hora === "09:00"));
            assert.ok(!resultado.dados.horarios.some((horario) => horario.hora === "12:00"));
            assert.equal(resultado.dados.percentualComissao, undefined);
        });

        await etapa.test("duas requisições simultâneas para a mesma vaga geram somente uma reserva", async () => {
            const resultados = await Promise.all([1, 2].map(() => requisitar("/agendamentos", { metodo: "POST", token, corpo: { ...agenda.dados, hora: "09:00" } })));
            assert.equal(resultados.filter((resultado) => resultado.status === 201).length, 1);
            assert.equal(resultados.filter((resultado) => resultado.status === 409).length, 1);
            reserva = resultados.find((resultado) => resultado.status === 201).dados;
            const resultado = await requisitar(`/disponibilidade?${agenda.consulta}`, { token });
            assert.ok(!resultado.dados.horarios.some((horario) => ["09:00", "09:15"].includes(horario.hora)));
            assert.ok(resultado.dados.horarios.some((horario) => horario.hora === "09:30"));
        });

        await etapa.test("bloqueios impedem reservas e não encobrem agendamentos existentes", async () => {
            const fuso = conta.barbearia.fusoHorario;
            const corpo = { barbeiroId: agenda.barbeiro.id, inicio: horarioParaUtc(agenda.data, "14:00", fuso).toISOString(), fim: horarioParaUtc(agenda.data, "15:00", fuso).toISOString(), motivo: "Folga" };
            assert.equal((await requisitar("/bloqueios-agenda", { metodo: "POST", token, corpo })).status, 201);
            assert.equal((await requisitar("/agendamentos", { metodo: "POST", token, corpo: { ...agenda.dados, hora: "14:00" } })).status, 409);
            assert.equal((await requisitar("/bloqueios-agenda", { metodo: "POST", token, corpo: { ...corpo, inicio: reserva.inicio, fim: reserva.fim } })).status, 409);
            assert.equal((await requisitar(`/agendamentos/${reserva.id}`, { token: outra.token })).status, 404);
            assert.equal((await requisitar(`/agendamentos/${reserva.id}/cancelar`, { metodo: "POST", token: outra.token })).status, 404);
        });

        await etapa.test("alterações no catálogo não reescrevem o preço e a duração históricos", async () => {
            assert.equal((await requisitar(`/servicos/${agenda.servico.id}`, { metodo: "PUT", token, corpo: { preco: "50.00", duracao: 60 } })).status, 200);
            const original = await requisitar(`/agendamentos/${reserva.id}`, { token });
            assert.equal(original.dados.precoTotal, "35.50");
            assert.equal(original.dados.itens[0].duracao, 30);
            const consulta = await requisitar(`/agendamentos/${reserva.id}/disponibilidade?${agenda.consulta}`, { token });
            assert.equal(consulta.dados.precoTotal, "35.50");
            const { clienteId, ...dados } = agenda.dados;
            const reagendado = await requisitar(`/agendamentos/${reserva.id}/reagendar`, { metodo: "PUT", token, corpo: { ...dados, hora: "10:00" } });
            assert.equal(reagendado.status, 200);
            assert.equal(reagendado.dados.precoTotal, "35.50");
            assert.equal(reagendado.dados.duracaoTotal, 30);
            reserva = reagendado.dados;
        });

        await etapa.test("reserva pública não exige conta e sua gestão exige token secreto", async () => {
            const base = `/publico/${conta.barbearia.slug}`;
            assert.equal((await requisitar(base)).status, 200);
            const resultado = await requisitar(`${base}/agendamentos`, { metodo: "POST", corpo: {
                barbeiroId: agenda.barbeiro.id, servicos: [agenda.servico.id], data: agenda.data, hora: "11:00",
                cliente: { nome: "Cliente público", telefone: "11999990001" }
            } });
            assert.equal(resultado.status, 201);
            assert.ok(resultado.dados.tokenAgendamento);
            assert.equal(resultado.dados.tokenPublicoHash, undefined);
            const caminho = `${base}/agendamentos/${resultado.dados.id}`;
            assert.equal((await requisitar(caminho)).status, 404);
            assert.equal((await requisitar(`${caminho}/cancelar`, { metodo: "POST" })).status, 404);
            const cabecalhos = { Authorization: `Agendamento ${resultado.dados.tokenAgendamento}` };
            const leitura = await requisitar(caminho, { cabecalhos });
            assert.equal(leitura.status, 200);
            assert.equal(leitura.dados.clienteId, undefined);
            assert.equal((await requisitar(`${caminho}/cancelar`, { metodo: "POST", cabecalhos })).status, 200);
            const disponiveis = await requisitar(`${base}/disponibilidade?${agenda.consulta}`);
            assert.ok(disponiveis.dados.horarios.some((horario) => horario.hora === "11:00"));
        });

        await etapa.test("barbeiro acessa somente a própria agenda e não cria reservas pelo painel", async () => {
            const email = `${randomUUID()}@exemplo.com`;
            const usuario = await requisitar("/usuarios", { metodo: "POST", token, corpo: { nome: "Conta profissional", email, senha: contexto.senha, perfil: "barbeiro" } });
            assert.equal(usuario.status, 201);
            assert.equal((await requisitar(`/barbeiros/${agenda.barbeiro.id}`, { metodo: "PUT", token, corpo: { usuarioId: usuario.dados.id, percentualComissao: "70.00" } })).status, 200);
            const login = await requisitar("/autenticacao/login", { metodo: "POST", corpo: { email, senha: contexto.senha } });
            tokenBarbeiro = login.dados.token;
            assert.equal((await requisitar(`/agendamentos/${reserva.id}`, { token: tokenBarbeiro })).status, 200);
            assert.equal((await requisitar("/agendamentos", { metodo: "POST", token: tokenBarbeiro, corpo: { ...agenda.dados, hora: "15:00" } })).status, 403);
            const segundo = await agenda.criar("/barbeiros", { nome: "Segundo profissional", servicos: [agenda.servico.id] });
            assert.equal((await requisitar(`/barbeiros/${segundo.id}/horarios`, { metodo: "PUT", token, corpo: { horarios: agenda.horarios } })).status, 200);
            reservaOutra = await agenda.criar("/agendamentos", { ...agenda.dados, barbeiroId: segundo.id, hora: "15:00" });
            assert.equal((await requisitar(`/agendamentos/${reservaOutra.id}`, { token: tokenBarbeiro })).status, 403);
            const listagem = await requisitar(`/agendamentos?inicio=${agenda.data}&fim=${agenda.data}`, { token: tokenBarbeiro });
            assert.ok(listagem.dados.dados.every((registro) => registro.barbeiroId === agenda.barbeiro.id));
        });

        await etapa.test("transições inválidas são recusadas e conclusão gera uma comissão histórica", async () => {
            assert.equal((await requisitar(`/agendamentos/${reserva.id}/iniciar`, { metodo: "POST", token })).status, 409);
            assert.equal((await requisitar(`/agendamentos/${reserva.id}/concluir`, { metodo: "POST", token })).status, 409);
            assert.equal((await requisitar(`/agendamentos/${reserva.id}/confirmar`, { metodo: "POST", token })).status, 200);
            await modelos.Agendamento.update({ inicio: new Date(Date.now() - 3600000), fim: new Date(Date.now() - 1800000) }, { where: { id: reserva.id, barbeariaId: conta.barbearia.id } });
            assert.equal((await requisitar(`/agendamentos/${reserva.id}/iniciar`, { metodo: "POST", token: tokenBarbeiro })).status, 200);
            assert.equal((await requisitar(`/agendamentos/${reserva.id}/concluir`, { metodo: "POST", token: tokenBarbeiro })).status, 200);
            assert.equal((await requisitar(`/agendamentos/${reserva.id}/concluir`, { metodo: "POST", token: tokenBarbeiro })).status, 200);
            const comissao = await modelos.Comissao.findOne({ where: { agendamentoId: reserva.id } });
            assert.equal(comissao.percentual, "40.00");
            assert.equal(comissao.valor, "14.20");
            assert.equal(await modelos.Comissao.count({ where: { agendamentoId: reserva.id } }), 1);
        });

        await etapa.test("assinatura vencida bloqueia novos agendamentos e o agendamento público", async () => {
            await modelos.Assinatura.update({ inicio: new Date(Date.now() - 259200000), vencimento: new Date(Date.now() - 86400000) }, { where: { barbeariaId: conta.barbearia.id } });
            assert.equal((await requisitar("/agendamentos", { metodo: "POST", token, corpo: { ...agenda.dados, hora: "16:00" } })).status, 403);
            assert.equal((await requisitar(`/publico/${conta.barbearia.slug}`)).status, 403);
            assert.equal((await requisitar(`/agendamentos/${reserva.id}`, { token })).status, 200);
        });
    } finally { await contexto.encerrar(); }
});
