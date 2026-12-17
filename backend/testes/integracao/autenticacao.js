import { test } from "node:test";
import assert from "node:assert/strict";
import jwt from "jsonwebtoken";
import { prepararTeste } from "../apoio/contexto.js";

test("cadastro, sessões, recuperação temporária e limites de autenticação", async (etapa) => {
    const contexto = await prepararTeste();
    const { requisitar, modelos, seguranca } = contexto;

    try {
        const conta = await contexto.cadastrar();
        const email = conta.usuario.email;
        await etapa.test("cadastro não expõe hashes nem permite escolher permissões", async () => {
            assert.equal(conta.usuario.perfil, "proprietario");
            assert.equal(conta.usuario.senhaHash, undefined);
            const resultado = await requisitar("/autenticacao/cadastro", { metodo: "POST", corpo: { perfil: "administrador_plataforma" } });
            assert.equal(resultado.status, 400);
            assert.equal((await requisitar("/autenticacao/perfil")).status, 401);
        });
        await etapa.test("login retorna somente campos seguros", async () => {
            const resultado = await requisitar("/autenticacao/login", { metodo: "POST", corpo: { email, senha: conta.senha } });
            assert.equal(resultado.status, 200);
            assert.equal(resultado.dados.usuario.senhaHash, undefined);
            assert.equal((await requisitar("/autenticacao/perfil", { token: resultado.dados.token })).dados.id, conta.usuario.id);
            const invalido = jwt.sign({ versao: 0 }, seguranca.chave, { subject: String(conta.usuario.id), expiresIn: -1, issuer: "primecut", audience: "primecut-api" });
            assert.equal((await requisitar("/autenticacao/perfil", { token: invalido })).status, 401);
        });
        await etapa.test("alterar a senha revoga o token anterior", async () => {
            const resultado = await requisitar("/autenticacao/senha", { metodo: "PUT", token: conta.token,
                corpo: { senhaAtual: conta.senha, novaSenha: "Nova_senha_ficticia_123!" } });
            assert.equal(resultado.status, 200);
            assert.equal((await requisitar("/autenticacao/perfil", { token: conta.token })).status, 401);
        });
        await etapa.test("recuperação usa token de uso único sem retornar o segredo na API", async () => {
            const resultado = await requisitar("/autenticacao/recuperar-senha", { metodo: "POST", corpo: { email } });
            assert.equal(resultado.status, 202);
            assert.equal(resultado.dados.token, undefined);
            const entrega = contexto.entregas.at(-1);
            assert.equal(entrega.email, email);
            const registro = await modelos.RecuperacaoSenha.findOne({ where: { usuarioId: conta.usuario.id } });
            assert.notEqual(registro.tokenHash, entrega.token);
            const corpo = { token: entrega.token, novaSenha: "Recuperada_ficticia_123!" };
            assert.equal((await requisitar("/autenticacao/redefinir-senha", { metodo: "POST", corpo })).status, 200);
            assert.equal((await requisitar("/autenticacao/redefinir-senha", { metodo: "POST", corpo })).status, 400);
            const inexistente = await requisitar("/autenticacao/recuperar-senha", { metodo: "POST", corpo: { email: "inexistente@exemplo.com" } });
            assert.deepEqual(inexistente.dados, resultado.dados);
        });
        await etapa.test("tentativas repetidas de login são limitadas", async () => {
            let resultado;
            for (let indice = 0; indice < 9; indice += 1) {
                resultado = await requisitar("/autenticacao/login", { metodo: "POST", corpo: { email: "limite@exemplo.com", senha: "senha_errada_123" } });
            }
            assert.equal(resultado.status, 429);
            assert.ok(resultado.resposta.headers.get("Retry-After"));
        });
        await etapa.test("CORS rejeita origem desconhecida", async () => {
            const resultado = await requisitar("/saude", { cabecalhos: { Origin: "https://origem-invalida.exemplo" } });
            assert.equal(resultado.status, 403);
        });
    } finally { await contexto.encerrar(); }
});
