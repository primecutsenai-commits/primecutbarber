import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import aplicativo from "../src/aplicativo.js";

let servidor;
let endereco;

before(async () => {
    servidor = aplicativo.listen(0, "127.0.0.1");
    await once(servidor, "listening");
    endereco = `http://127.0.0.1:${servidor.address().port}`;
});

after(async () => {
    if (servidor) {
        await new Promise((resolver, rejeitar) => {
            servidor.close((erro) => erro ? rejeitar(erro) : resolver());
        });
    }
});

test("a rota de saúde responde com sucesso e JSON em português", async () => {
    const resposta = await fetch(`${endereco}/api/v1/saude`);

    assert.equal(resposta.status, 200);
    assert.match(resposta.headers.get("content-type"), /application\/json/);
    assert.equal(resposta.headers.get("x-powered-by"), null);
    assert.deepEqual(await resposta.json(), { mensagem: "API PrimeCut em funcionamento." });
});

test("uma rota inexistente responde com 404 em JSON", async () => {
    const resposta = await fetch(`${endereco}/api/v1/inexistente`);

    assert.equal(resposta.status, 404);
    assert.deepEqual(await resposta.json(), { mensagem: "Rota não encontrada." });
});

test("a rota de saúde não aceita cadastro por POST", async () => {
    const resposta = await fetch(`${endereco}/api/v1/saude`, { method: "POST" });

    assert.equal(resposta.status, 404);
    assert.deepEqual(await resposta.json(), { mensagem: "Rota não encontrada." });
});

test("um JSON inválido recebe 400 sem expor detalhes internos", async () => {
    const resposta = await fetch(`${endereco}/api/v1/saude`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: '{"nome":'
    });

    assert.equal(resposta.status, 400);
    assert.deepEqual(await resposta.json(), {
        mensagem: "O corpo da requisição deve conter um JSON válido."
    });
});

test("um corpo maior que 16 KB recebe 413", async () => {
    const resposta = await fetch(`${endereco}/api/v1/saude`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ texto: "a".repeat(17 * 1024) })
    });

    assert.equal(resposta.status, 413);
    assert.deepEqual(await resposta.json(), {
        mensagem: "O corpo da requisição excede o limite de 16 KB."
    });
});
