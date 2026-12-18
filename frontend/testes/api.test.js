import { test, beforeEach, afterEach } from "node:test";
import assert from "node:assert/strict";
import { guardarSessao, obterSessao, limparSessao, solicitar, ErroApi } from "../js/api.js";

function criarArmazenamento() {
    const valores = new Map();
    return {
        getItem: (chave) => valores.get(chave) ?? null,
        setItem: (chave, valor) => valores.set(chave, valor),
        removeItem: (chave) => valores.delete(chave)
    };
}

const propriedadesOriginais = new Map();
beforeEach(() => {
    for (const nome of ["sessionStorage", "localStorage", "fetch", "dispatchEvent"]) {
        propriedadesOriginais.set(nome, Object.getOwnPropertyDescriptor(globalThis, nome));
    }
    Object.defineProperty(globalThis, "sessionStorage", { configurable: true, value: criarArmazenamento() });
    Object.defineProperty(globalThis, "localStorage", { configurable: true, value: criarArmazenamento() });
});
afterEach(() => {
    for (const [nome, descritor] of propriedadesOriginais) {
        if (descritor) Object.defineProperty(globalThis, nome, descritor);
        else delete globalThis[nome];
    }
});

const usuario = { id: 1, nome: "Titular", perfil: "proprietario" };

test("a sessão é temporária por padrão e a persistência exige escolha explícita", () => {
    guardarSessao("token-ficticio", usuario);
    assert.equal(localStorage.getItem("primecut.sessao"), null);
    assert.deepEqual(obterSessao(), { token: "token-ficticio", usuario });
    guardarSessao("outro-token", usuario, true);
    assert.equal(sessionStorage.getItem("primecut.sessao"), null);
    assert.deepEqual(obterSessao(), { token: "outro-token", usuario });
    limparSessao();
    assert.equal(obterSessao(), null);
});

test("sessões corrompidas são ignoradas e armazenamento bloqueado gera orientação", () => {
    sessionStorage.setItem("primecut.sessao", "{invalido");
    localStorage.setItem("primecut.sessao", "null");
    assert.equal(obterSessao(), null);
    Object.defineProperty(globalThis, "sessionStorage", { configurable: true, get() { throw new Error("Bloqueado"); } });
    assert.doesNotThrow(limparSessao);
    assert.throws(() => guardarSessao("token-ficticio", usuario), /Permita o armazenamento/);
});

test("requisições privadas enviam JWT e as públicas omitem a sessão", async () => {
    guardarSessao("token-ficticio", usuario);
    const chamadas = [];
    globalThis.fetch = async (endereco, opcoes) => {
        chamadas.push({ endereco, opcoes });
        return Response.json({ mensagem: "Recebido" });
    };
    await solicitar("/autenticacao/perfil");
    await solicitar("/autenticacao/login", { metodo: "POST", autenticar: false, dados: { email: "teste@exemplo.com", senha: "Senha_ficticia_123" } });
    assert.equal(chamadas[0].endereco, "/api/v1/autenticacao/perfil");
    assert.equal(chamadas[0].opcoes.headers.Authorization, "Bearer token-ficticio");
    assert.equal(chamadas[1].opcoes.headers.Authorization, undefined);
    assert.equal(chamadas[1].opcoes.credentials, "omit");
    assert.equal(chamadas[1].opcoes.method, "POST");
    assert.equal(JSON.parse(chamadas[1].opcoes.body).email, "teste@exemplo.com");
});

test("401 privado limpa a sessão e avisa o painel mesmo sem JSON válido", async () => {
    guardarSessao("token-ficticio", usuario);
    let evento;
    globalThis.dispatchEvent = (valor) => { evento = valor; };
    globalThis.fetch = async () => new Response("Resposta inválida", { status: 401 });
    await assert.rejects(solicitar("/autenticacao/perfil"), ErroApi);
    assert.equal(obterSessao(), null);
    assert.equal(evento.type, "sessao-expirada");
});

test("login recusado e acesso proibido não apagam uma sessão existente", async () => {
    guardarSessao("token-ficticio", usuario);
    globalThis.fetch = async () => Response.json({ mensagem: "E-mail ou senha inválidos." }, { status: 401 });
    await assert.rejects(solicitar("/autenticacao/login", { autenticar: false }), /E-mail ou senha inválidos/);
    assert.ok(obterSessao());
    globalThis.fetch = async () => Response.json({ mensagem: "Sem permissão." }, { status: 403 });
    await assert.rejects(solicitar("/clientes"), (erro) => erro.status === 403);
    assert.ok(obterSessao());
});

test("senha atual incorreta pode ser corrigida sem encerrar a sessão do formulário", async () => {
    guardarSessao("token-ficticio", usuario);
    globalThis.fetch = async () => Response.json({ mensagem: "Senha atual inválida." }, { status: 401 });
    await assert.rejects(solicitar("/autenticacao/perfil", { metodo: "PUT", dados: { email: "novo@exemplo.com", senhaAtual: "Incorreta" }, invalidarSessao: false }), /Senha atual inválida/);
    assert.ok(obterSessao());
});

test("falhas de rede, tempo limite, cancelamento e respostas vazias são tratados", async () => {
    globalThis.fetch = async () => { throw new TypeError("Falha interna da rede"); };
    await assert.rejects(solicitar("/planos"), /Não foi possível conectar/);
    globalThis.fetch = async () => { throw new DOMException("Tempo esgotado", "TimeoutError"); };
    await assert.rejects(solicitar("/planos"), /demorou para responder/);
    globalThis.fetch = async () => { throw new DOMException("Cancelado", "AbortError"); };
    await assert.rejects(solicitar("/planos"), (erro) => erro.name === "AbortError");
    globalThis.fetch = async () => new Response(null, { status: 204 });
    assert.equal(await solicitar("/planos"), null);
});
