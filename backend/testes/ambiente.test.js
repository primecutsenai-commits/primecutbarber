import { test } from "node:test";
import assert from "node:assert/strict";
import { obterPorta } from "../src/configuracoes/ambiente.js";

test("usa a porta 3000 quando PORTA não é informada", () => {
    assert.equal(obterPorta(), 3000);
});

test("aceita uma porta configurada e os limites válidos", () => {
    assert.equal(obterPorta("4000"), 4000);
    assert.equal(obterPorta("1"), 1);
    assert.equal(obterPorta("65535"), 65535);
});

test("rejeita portas inválidas antes de abrir o servidor", () => {
    const valoresInvalidos = ["", "abc", "3000abc", "3e3", "3.5", " 3000 ", "0", "-1", "65536"];

    for (const valor of valoresInvalidos) {
        assert.throws(() => obterPorta(valor), {
            message: "PORTA deve ser um número inteiro entre 1 e 65535."
        });
    }
});
