import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import jwt from "jsonwebtoken";
import { prepararTeste } from "../apoio/contexto.js";
import { prepararAgenda } from "../apoio/agenda.js";

test("revisão de segurança e cenários de falha", async (etapa) => {
    const contexto = await prepararTeste();
    const { requisitar, modelos, seguranca } = contexto;
    try {
        const conta = await contexto.cadastrar();
        const outra = await contexto.cadastrar();

        await etapa.test("tokens com emissor, algoritmo ou assinatura diferentes são rejeitados", async () => {
            const opcoes = { subject: String(conta.usuario.id), expiresIn: 3600, issuer: "primecut", audience: "primecut-api" };
            for (const token of [
                jwt.sign({ versao: 0 }, "outra_chave_ficticia", opcoes),
                jwt.sign({ versao: 0 }, seguranca.chave, { ...opcoes, issuer: "outro_emissor" }),
                jwt.sign({ versao: 0 }, seguranca.chave, { ...opcoes, algorithm: "HS384" })
            ]) assert.equal((await requisitar("/autenticacao/perfil", { token })).status, 401);
        });

        await etapa.test("cadastro com e-mail duplicado faz rollback sem deixar empresa órfã", async () => {
            const slug = `teste-${randomUUID()}`;
            const resultado = await requisitar("/autenticacao/cadastro", { metodo: "POST", corpo: {
                barbearia: { nome: "Não deve permanecer", slug }, proprietario: { nome: "Duplicado", email: conta.usuario.email, senha: contexto.senha }
            } });
            assert.equal(resultado.status, 409);
            assert.equal(await modelos.Barbearia.count({ where: { slug } }), 0);
        });

        await etapa.test("token de recuperação expirado não altera a senha", async () => {
            assert.equal((await requisitar("/autenticacao/recuperar-senha", { metodo: "POST", corpo: { email: conta.usuario.email } })).status, 202);
            const entrega = contexto.entregas.at(-1);
            await modelos.RecuperacaoSenha.update({ expiraEm: new Date(Date.now() - 60000) }, { where: { usuarioId: conta.usuario.id } });
            assert.equal((await requisitar("/autenticacao/redefinir-senha", { metodo: "POST", corpo: { token: entrega.token, novaSenha: "Nao_deve_alterar_123" } })).status, 400);
            assert.equal((await requisitar("/autenticacao/login", { metodo: "POST", corpo: { email: conta.usuario.email, senha: contexto.senha } })).status, 200);
        });

        await etapa.test("duas redefinições simultâneas consomem o token apenas uma vez", async () => {
            await requisitar("/autenticacao/recuperar-senha", { metodo: "POST", corpo: { email: conta.usuario.email } });
            const entrega = contexto.entregas.at(-1);
            const corpo = { token: entrega.token, novaSenha: "Senha_nova_concorrente_123" };
            const resultados = await Promise.all([1, 2].map(() => requisitar("/autenticacao/redefinir-senha", { metodo: "POST", corpo })));
            assert.equal(resultados.filter((resultado) => resultado.status === 200).length, 1);
            assert.equal(resultados.filter((resultado) => resultado.status === 400).length, 1);
            assert.equal((await requisitar("/autenticacao/perfil", { token: conta.token })).status, 401);
            const login = await requisitar("/autenticacao/login", { metodo: "POST", corpo: { email: conta.usuario.email, senha: corpo.novaSenha } });
            assert.equal(login.status, 200);
            conta.token = login.dados.token;
        });

        await etapa.test("login preserva espaços e o perfil não aceita escalada de privilégios", async () => {
            const email = `${randomUUID()}@exemplo.com`;
            const senha = "  Senha_ficticia_123  ";
            assert.equal((await requisitar("/usuarios", { metodo: "POST", token: conta.token, corpo: { nome: "Conta com espaços", email, senha, perfil: "recepcionista" } })).status, 201);
            const login = await requisitar("/autenticacao/login", { metodo: "POST", corpo: { email, senha } });
            assert.equal(login.status, 200);
            assert.equal((await requisitar("/autenticacao/perfil", { metodo: "PUT", token: login.dados.token, corpo: { perfil: "administrador_plataforma" } })).status, 400);
            assert.equal((await requisitar("/autenticacao/sair", { metodo: "POST", token: login.dados.token })).status, 200);
            assert.equal((await requisitar("/autenticacao/perfil", { token: login.dados.token })).status, 401);
        });

        await etapa.test("filtros e identificadores maliciosos não ampliam o escopo da consulta", async () => {
            const agenda = await prepararAgenda(contexto, conta);
            const busca = encodeURIComponent("' OR 1=1 --");
            assert.equal((await requisitar(`/clientes?busca=${busca}`, { token: conta.token })).dados.total, 0);
            assert.equal((await requisitar(`/clientes?barbeariaId=${outra.barbearia.id}`, { token: conta.token })).dados.total, 1);
            assert.equal((await requisitar(`/clientes/${encodeURIComponent("1 OR 1=1")}`, { token: conta.token })).status, 400);
            const caminho = `/publico/${conta.barbearia.slug}/agendamentos`;
            const publico = await requisitar(caminho, { metodo: "POST", corpo: { barbeiroId: agenda.barbeiro.id, servicos: [agenda.servico.id],
                data: agenda.data, hora: "09:00", cliente: { nome: "Público", telefone: "11999990001" } } });
            assert.equal(publico.status, 201);
            const cabecalhos = { Authorization: `Agendamento ${publico.dados.tokenAgendamento}` };
            const { clienteId, ...dados } = agenda.dados;
            const reagendado = await requisitar(`${caminho}/${publico.dados.id}/reagendar`, { metodo: "PUT", cabecalhos, corpo: { ...dados, hora: "10:00" } });
            assert.equal(reagendado.status, 200);
            assert.equal((await requisitar(`${caminho}/${publico.dados.id}/cancelar`, { metodo: "POST", cabecalhos: { Authorization: `Agendamento ${"a".repeat(64)}` } })).status, 404);
            const detalhes = await requisitar(`/agendamentos/${publico.dados.id}`, { token: conta.token });
            const serializado = JSON.stringify(detalhes.dados);
            for (const campo of ["senhaHash", "tokenPublicoHash", "versaoToken"]) assert.ok(!serializado.includes(campo));
            assert.equal((await requisitar(`/agendamentos/${publico.dados.id}/confirmar`, { metodo: "POST", token: conta.token })).status, 200);
            assert.equal((await requisitar(`/agendamentos/${publico.dados.id}/ausencia`, { metodo: "POST", token: conta.token })).status, 409);
            await modelos.Agendamento.update({ inicio: new Date(Date.now() - 3600000), fim: new Date(Date.now() - 1800000) }, { where: { id: publico.dados.id, barbeariaId: conta.barbearia.id } });
            assert.equal((await requisitar(`/agendamentos/${publico.dados.id}/ausencia`, { metodo: "POST", token: conta.token })).status, 200);
            assert.equal(await modelos.Comissao.count({ where: { agendamentoId: publico.dados.id } }), 0);
        });
    } finally { await contexto.encerrar(); }
});
