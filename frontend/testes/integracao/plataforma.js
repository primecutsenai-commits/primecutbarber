import { describe, test, before, after } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { prepararInterface } from "../apoio/contexto.js";
import { solicitar, guardarSessao } from "../../js/api.js";

describe("administração da plataforma pelo cliente Fetch e proxy", () => {
    let contexto;
    let plano;
    let tokenProprietario;
    before(async () => {
        contexto = await prepararInterface();
        tokenProprietario = contexto.conta.token;
        // A conta existe somente no banco separado e usa a senha fictícia do contexto.
        const titular = await contexto.modelos.Usuario.findByPk(contexto.conta.usuario.id);
        const administrador = await contexto.modelos.Usuario.create({
            nome: "Administrador da interface", email: `admin-${randomUUID()}@exemplo.com`,
            senhaHash: titular.senhaHash, perfil: "administrador_plataforma", barbeariaId: null
        });
        contexto.usuariosExtras.push(administrador.id);
        const acesso = await solicitar("/autenticacao/login", { metodo: "POST", autenticar: false,
            dados: { email: administrador.email, senha: contexto.conta.senha } });
        guardarSessao(acesso.token, acesso.usuario);
    });
    after(async () => { if (contexto) await contexto.encerrarInterface(); });
    function comoProprietario(caminho, opcoes = {}) {
        return solicitar(caminho, { ...opcoes, autenticar: false, cabecalhos: { Authorization: `Bearer ${tokenProprietario}` } });
    }

    test("administrador pesquisa empresas e consulta assinatura, sem acesso a cadastros privados", async () => {
        const empresas = await solicitar("/plataforma/barbearias?busca=Barbearia&ativo=true&pagina=1&limite=20");
        const empresa = empresas.dados.find((item) => item.id === contexto.conta.barbearia.id);
        assert.equal(empresa.Assinatura.Plano.nome, "Premium");
        assert.equal((await solicitar(`/plataforma/barbearias/${empresa.id}`)).slug, contexto.conta.barbearia.slug);
        await assert.rejects(solicitar("/clientes"), (erro) => erro.status === 403);
        await assert.rejects(comoProprietario("/plataforma/planos"), (erro) => erro.status === 403);
    });

    test("cria e edita um plano com valores, recursos, limites e teste validados", async () => {
        plano = await solicitar("/plataforma/planos", { metodo: "POST", dados: {
            nome: `Plano da interface ${randomUUID().slice(0, 8)}`, valorMensal: "29.90",
            limiteProfissionais: 3, diasTeste: 7, funcionalidades: ["agenda", "clientes", "financeiro", "relatorios"]
        } });
        contexto.planosExtras.push(plano.id);
        await solicitar(`/plataforma/planos/${plano.id}`, { metodo: "PUT", dados: { valorMensal: "39.90", limiteProfissionais: 4, diasTeste: 10 } });
        const salvo = (await solicitar("/plataforma/planos")).find((item) => item.id === plano.id);
        assert.equal(salvo.valorMensal, "39.90");
        assert.equal(salvo.limiteProfissionais, 4);
        assert.equal(salvo.diasTeste, 10);
        await assert.rejects(solicitar(`/plataforma/planos/${plano.id}`, { metodo: "PUT", dados: { funcionalidades: ["agenda", "clientes", "relatorios"] } }), (erro) => erro.status === 400);
    });

    test("altera plano e vigência, rejeita datas inválidas e preserva plano contratado inativo", async () => {
        const caminho = `/plataforma/barbearias/${contexto.conta.barbearia.id}/assinatura`;
        await solicitar(caminho, { metodo: "PUT", dados: {
            planoId: plano.id, status: "ativa", vencimento: new Date(Date.now() + 30 * 86400000).toISOString()
        } });
        assert.equal((await comoProprietario("/assinatura")).Plano.id, plano.id);
        await assert.rejects(solicitar(caminho, { metodo: "PUT", dados: { vencimento: "2000-01-01T00:00:00.000Z" } }), (erro) => erro.status === 400);
        await solicitar(`/plataforma/planos/${plano.id}`, { metodo: "PUT", dados: { ativo: false } });
        assert.ok(!(await solicitar("/planos", { autenticar: false })).some((item) => item.id === plano.id));
        assert.equal((await comoProprietario("/assinatura")).Plano.id, plano.id);
        await solicitar(caminho, { metodo: "PUT", dados: { status: "suspensa" } });
        await assert.rejects(comoProprietario("/clientes", { metodo: "POST", dados: { nome: "Bloqueado", telefone: "11977778888" } }), (erro) => erro.status === 403);
        await solicitar(caminho, { metodo: "PUT", dados: { status: "ativa" } });
        await solicitar(`/plataforma/planos/${plano.id}`, { metodo: "PUT", dados: { ativo: true } });
    });

    test("desativa empresa, protege o público e exige novo login após reativação", async () => {
        const caminho = `/plataforma/barbearias/${contexto.conta.barbearia.id}`;
        await solicitar(caminho, { metodo: "PUT", dados: { ativo: false } });
        await assert.rejects(comoProprietario("/autenticacao/perfil"), (erro) => erro.status === 401);
        await assert.rejects(solicitar(`/publico/${contexto.conta.barbearia.slug}`, { autenticar: false }), (erro) => erro.status === 404);
        await solicitar(caminho, { metodo: "PUT", dados: { ativo: true } });
        await assert.rejects(comoProprietario("/autenticacao/perfil"), (erro) => erro.status === 401);
        const acesso = await solicitar("/autenticacao/login", { metodo: "POST", autenticar: false,
            dados: { email: contexto.conta.usuario.email, senha: contexto.conta.senha } });
        assert.equal(acesso.usuario.id, contexto.conta.usuario.id);
    });
});
