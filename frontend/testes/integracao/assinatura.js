import { describe, test, before, after } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { prepararInterface } from "../apoio/contexto.js";
import { solicitar } from "../../js/api.js";

describe("assinatura pelo cliente Fetch e proxy", () => {
    let contexto;
    before(async () => { contexto = await prepararInterface(); });
    after(async () => { if (contexto) await contexto.encerrarInterface(); });

    test("consulta plano contratado, recursos, limites e datas reais", async () => {
        const assinatura = await solicitar("/assinatura");
        assert.equal(assinatura.barbeariaId, contexto.conta.barbearia.id);
        assert.equal(assinatura.Plano.nome, "Premium");
        assert.ok(assinatura.Plano.funcionalidades.includes("agenda"));
        assert.ok(assinatura.Plano.limiteProfissionais > 0);
        assert.ok(new Date(assinatura.vencimento) > new Date(assinatura.inicio));
        assert.ok((await solicitar("/planos", { autenticar: false })).length >= 3);
    });

    test("gerente consulta, mas somente proprietário cancela e a escrita é bloqueada", async () => {
        const email = `gerente-${randomUUID()}@exemplo.com`;
        const senha = "Senha_ficticia_123!";
        await solicitar("/usuarios", { metodo: "POST", dados: { nome: "Gerente", email, senha, perfil: "gerente" } });
        const acesso = await solicitar("/autenticacao/login", { metodo: "POST", autenticar: false, dados: { email, senha } });
        const opcoes = { autenticar: false, cabecalhos: { Authorization: `Bearer ${acesso.token}` } };
        assert.equal((await solicitar("/assinatura", opcoes)).barbeariaId, contexto.conta.barbearia.id);
        await assert.rejects(solicitar("/assinatura/cancelar", { ...opcoes, metodo: "POST" }), (erro) => erro.status === 403);
        assert.equal((await solicitar("/assinatura/cancelar", { metodo: "POST" })).status, "cancelada");
        assert.equal((await solicitar("/assinatura")).status, "cancelada");
        await assert.rejects(solicitar("/clientes", { metodo: "POST", dados: { nome: "Bloqueado", telefone: "11999990000" } }), (erro) => erro.status === 403);
    });
});
