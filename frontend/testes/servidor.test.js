import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import { readdir, readFile } from "node:fs/promises";
import { criarServidorFrontend } from "../servidor.js";

let servidor;
let api;
let endereco;
let respostaRecebida;
let paginasPublicas;

before(async () => {
    const raiz = new URL("../", import.meta.url);
    paginasPublicas = ["/"];
    for (const pasta of ["", "painel/", "agendamento/"]) {
        let arquivos;
        try { arquivos = await readdir(new URL(pasta, raiz)); } catch (erro) { if (erro.code === "ENOENT") continue; throw erro; }
        paginasPublicas.push(...arquivos.filter((arquivo) => arquivo.endsWith(".html")).map((arquivo) => `/${pasta}${arquivo}`));
    }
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
    for (const caminho of paginasPublicas) {
        const resposta = await fetch(endereco + caminho);
        assert.equal(resposta.status, 200, caminho);
        assert.match(resposta.headers.get("content-type"), /text\/html/);
        assert.match(resposta.headers.get("content-security-policy"), /script-src 'self'/);
        assert.equal(resposta.headers.get("referrer-policy"), "no-referrer");
        const pagina = await resposta.text();
        assert.match(pagina, /lang="pt-BR"/);
        for (const [formulario] of pagina.matchAll(/<form\b[^>]*>/g)) assert.match(formulario, /method="post"/);
    }
});

test("todos os recursos locais referenciados pelas páginas estão disponíveis", async () => {
    for (const caminho of paginasPublicas) {
        const pagina = await (await fetch(endereco + caminho)).text();
        const recursos = [...pagina.matchAll(/(?:href|src)="(\/[^"#]*)(?:#[^"]*)?"/g)];
        for (const [, recurso] of recursos) {
            assert.equal((await fetch(endereco + recurso)).status, 200, `${caminho} → ${recurso}`);
        }
    }
});

test("os módulos JavaScript importam somente arquivos locais publicados", async () => {
    const pasta = new URL("../js/", import.meta.url);
    for (const arquivo of await readdir(pasta)) {
        if (!arquivo.endsWith(".js")) continue;
        const codigo = await readFile(new URL(arquivo, pasta), "utf8");
        for (const [, modulo] of codigo.matchAll(/from\s+"([^"]+)"/g)) {
            assert.ok(modulo.startsWith("./"), `${arquivo}: importação deve ser local`);
            const caminho = new URL(modulo, `${endereco}/js/${arquivo}`).pathname;
            assert.equal((await fetch(endereco + caminho)).status, 200, `${arquivo} → ${modulo}`);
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
