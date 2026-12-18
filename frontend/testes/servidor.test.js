import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import { criarServidorFrontend } from "../servidor.js";

let servidor;
let api;
let endereco;
let respostaRecebida;

before(async () => {
    api = http.createServer(async (requisicao, resposta) => {
        const partes = [];
        for await (const parte of requisicao) partes.push(parte);
        respostaRecebida = { caminho: requisicao.url, metodo: requisicao.method,
            token: requisicao.headers.authorization, origem: requisicao.headers.origin, corpo: Buffer.concat(partes).toString() };
        resposta.writeHead(422, { "Content-Type": "application/json" });
        resposta.end(JSON.stringify({ mensagem: "Dados inválidos." }));
    });
    await new Promise((resolver) => api.listen(0, "127.0.0.1", resolver));
    servidor = criarServidorFrontend(`http://127.0.0.1:${api.address().port}`);
    await new Promise((resolver) => servidor.listen(0, "127.0.0.1", resolver));
    endereco = `http://127.0.0.1:${servidor.address().port}`;
});
after(async () => {
    await Promise.all([servidor, api].map((instancia) => new Promise((resolver) => instancia.close(resolver))));
});

test("serve as páginas públicas e a entrada do painel com proteção de conteúdo", async () => {
    for (const caminho of ["/", "/login.html", "/cadastro.html", "/recuperar-senha.html", "/redefinir-senha.html", "/painel/"]) {
        const resposta = await fetch(endereco + caminho);
        assert.equal(resposta.status, 200, caminho);
        assert.match(resposta.headers.get("content-type"), /text\/html/);
        assert.match(resposta.headers.get("content-security-policy"), /script-src 'self'/);
        assert.equal(resposta.headers.get("referrer-policy"), "no-referrer");
        const pagina = await resposta.text();
        assert.match(pagina, /lang="pt-BR"/);
        if (caminho.endsWith(".html")) assert.match(pagina, /<form[^>]+method="post"/);
    }
});

test("todos os recursos locais referenciados pelas páginas estão disponíveis", async () => {
    for (const caminho of ["/", "/login.html", "/cadastro.html", "/recuperar-senha.html", "/redefinir-senha.html", "/painel/"]) {
        const pagina = await (await fetch(endereco + caminho)).text();
        const recursos = [...pagina.matchAll(/(?:href|src)="(\/[^"#]*)(?:#[^"]*)?"/g)];
        for (const [, recurso] of recursos) {
            assert.equal((await fetch(endereco + recurso)).status, 200, `${caminho} → ${recurso}`);
        }
    }
});

test("não expõe arquivos internos, testes, credenciais ou caminhos externos", async () => {
    for (const caminho of ["/.env", "/package.json", "/servidor.js", "/testes/api.test.js", "/%2e%2e%5cbackend/.env", "/js/%00.js", "/inexistente.html"]) {
        assert.equal((await fetch(endereco + caminho)).status, 404, caminho);
    }
    assert.throws(() => criarServidorFrontend("https://exemplo.com"), /somente uma API local/);
});

test("HEAD não envia conteúdo e páginas estáticas recusam POST", async () => {
    const resposta = await fetch(endereco + "/login.html", { method: "HEAD" });
    assert.equal(resposta.status, 200);
    assert.equal(await resposta.text(), "");
    const recusada = await fetch(endereco + "/login.html", { method: "POST", body: "senha=ficticia" });
    assert.equal(recusada.status, 405);
});

test("o proxy preserva método, JWT, origem, corpo, consulta e status da API", async () => {
    const resposta = await fetch(endereco + "/api/v1/autenticacao/login?teste=1", {
        method: "POST", headers: { Authorization: "Bearer token-ficticio", Origin: endereco, "Content-Type": "application/json" },
        body: JSON.stringify({ email: "teste@exemplo.com" })
    });
    assert.equal(resposta.status, 422);
    assert.deepEqual(await resposta.json(), { mensagem: "Dados inválidos." });
    assert.deepEqual(respostaRecebida, { caminho: "/api/v1/autenticacao/login?teste=1", metodo: "POST", token: "Bearer token-ficticio",
        origem: endereco, corpo: JSON.stringify({ email: "teste@exemplo.com" }) });
});

test("API indisponível recebe erro legível em JSON", async () => {
    const temporario = http.createServer();
    await new Promise((resolver) => temporario.listen(0, "127.0.0.1", resolver));
    const porta = temporario.address().port;
    await new Promise((resolver) => temporario.close(resolver));
    const isolado = criarServidorFrontend(`http://127.0.0.1:${porta}`);
    await new Promise((resolver) => isolado.listen(0, "127.0.0.1", resolver));
    try {
        const resposta = await fetch(`http://127.0.0.1:${isolado.address().port}/api/v1/planos`);
        assert.equal(resposta.status, 503);
        assert.match((await resposta.json()).mensagem, /Não foi possível conectar/);
    } finally {
        await new Promise((resolver) => isolado.close(resolver));
    }
});
