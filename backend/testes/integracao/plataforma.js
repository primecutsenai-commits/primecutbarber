import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import bcrypt from "bcrypt";
import { prepararTeste } from "../apoio/contexto.js";

test("administração de planos, assinaturas e ativação de empresas", async (etapa) => {
    const contexto = await prepararTeste();
    const { modelos, requisitar } = contexto;
    try {
        const conta = await contexto.cadastrar();
        const administrador = await modelos.Usuario.create({ nome: "Administrador de teste", email: `${randomUUID()}@exemplo.com`,
            senhaHash: await bcrypt.hash(contexto.senha, 4), perfil: "administrador_plataforma", barbeariaId: null });
        contexto.usuariosExtras.push(administrador.id);
        const login = await requisitar("/autenticacao/login", { metodo: "POST", corpo: { email: administrador.email, senha: contexto.senha } });
        const token = login.dados.token;
        let plano;

        await etapa.test("usuários de barbearia não administram a plataforma", async () => {
            assert.equal((await requisitar("/plataforma/barbearias", { token: conta.token })).status, 403);
            assert.equal((await requisitar("/clientes", { token })).status, 403);
            assert.equal((await requisitar("/plataforma/barbearias", { token })).status, 200);
            assert.equal((await requisitar("/assinatura", { token: conta.token })).status, 200);
        });

        await etapa.test("administrador configura valores, funcionalidades, limites e teste do plano", async () => {
            const resultado = await requisitar("/plataforma/planos", { metodo: "POST", token, corpo: {
                nome: `Plano de teste ${randomUUID().slice(0, 8)}`, valorMensal: "19.90", limiteProfissionais: 1,
                funcionalidades: ["agenda", "clientes", "financeiro", "relatorios"], diasTeste: 7
            } });
            assert.equal(resultado.status, 201);
            plano = resultado.dados;
            contexto.planosExtras.push(plano.id);
            assert.ok((await requisitar("/planos")).dados.some((registro) => registro.id === plano.id));
            assert.equal((await requisitar(`/plataforma/planos/${plano.id}`, { metodo: "PUT", token: conta.token, corpo: { valorMensal: "0.00" } })).status, 403);
            assert.equal((await requisitar(`/plataforma/planos/${plano.id}`, { metodo: "PUT", token, corpo: { funcionalidades: ["relatorios"] } })).status, 400);
        });

        await etapa.test("somente a plataforma pode ativar, renovar e trocar o plano de uma assinatura", async () => {
            const caminho = `/plataforma/barbearias/${conta.barbearia.id}/assinatura`;
            const corpo = { planoId: plano.id, status: "ativa", vencimento: new Date(Date.now() + 2592000000).toISOString() };
            assert.equal((await requisitar(caminho, { metodo: "PUT", token: conta.token, corpo })).status, 403);
            assert.equal((await requisitar(caminho, { metodo: "PUT", token, corpo })).status, 200);
            const profissional = await requisitar("/barbeiros", { metodo: "POST", token: conta.token, corpo: { nome: "Primeiro" } });
            assert.equal(profissional.status, 201);
            assert.equal((await requisitar("/barbeiros", { metodo: "POST", token: conta.token, corpo: { nome: "Acima do limite" } })).status, 409);
            assert.equal((await requisitar(caminho, { metodo: "PUT", token, corpo: { status: "suspensa" } })).status, 200);
            assert.equal((await requisitar("/clientes", { metodo: "POST", token: conta.token, corpo: { nome: "Bloqueado", telefone: "11999990000" } })).status, 403);
            assert.equal((await requisitar(caminho, { metodo: "PUT", token, corpo: { status: "ativa" } })).status, 200);
        });

        await etapa.test("desativar e reativar empresa revoga os tokens anteriores", async () => {
            const caminho = `/plataforma/barbearias/${conta.barbearia.id}`;
            assert.equal((await requisitar(caminho, { metodo: "PUT", token, corpo: { ativo: false } })).status, 200);
            assert.equal((await requisitar("/autenticacao/perfil", { token: conta.token })).status, 401);
            assert.equal((await requisitar(`/publico/${conta.barbearia.slug}`)).status, 404);
            assert.equal((await requisitar(caminho, { metodo: "PUT", token, corpo: { ativo: true } })).status, 200);
            assert.equal((await requisitar("/autenticacao/perfil", { token: conta.token })).status, 401);
            const novoLogin = await requisitar("/autenticacao/login", { metodo: "POST", corpo: { email: conta.usuario.email, senha: contexto.senha } });
            assert.equal(novoLogin.status, 200);
            conta.token = novoLogin.dados.token;
        });

        await etapa.test("plano desativado sai da vitrine sem apagar assinaturas existentes", async () => {
            assert.equal((await requisitar(`/plataforma/planos/${plano.id}`, { metodo: "DELETE", token })).status, 200);
            assert.ok(!(await requisitar("/planos")).dados.some((registro) => registro.id === plano.id));
            const assinatura = await requisitar("/assinatura", { token: conta.token });
            assert.equal(assinatura.dados.planoId, plano.id);
            assert.equal(assinatura.dados.status, "ativa");
        });

        await etapa.test("proprietário cancela a assinatura sem gerar cobrança externa", async () => {
            const resultado = await requisitar("/assinatura/cancelar", { metodo: "POST", token: conta.token });
            assert.equal(resultado.status, 200);
            assert.equal(resultado.dados.status, "cancelada");
            assert.equal((await requisitar("/clientes", { metodo: "POST", token: conta.token, corpo: { nome: "Bloqueado", telefone: "11999990000" } })).status, 403);
        });
    } finally { await contexto.encerrar(); }
});
