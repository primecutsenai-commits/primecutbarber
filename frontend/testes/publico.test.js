import { test } from "node:test";
import assert from "node:assert/strict";
import { obterReservaPublica, guardarReservaPublica } from "../js/publico.js";

test("confirmação pública guarda apenas o acesso da reserva e rejeita armazenamento inválido", () => {
    const original = Object.getOwnPropertyDescriptor(globalThis, "sessionStorage");
    const registros = new Map();
    Object.defineProperty(globalThis, "sessionStorage", { configurable: true, value: {
        getItem: (chave) => registros.get(chave) ?? null,
        setItem: (chave, valor) => registros.set(chave, valor)
    } });
    try {
        assert.equal(obterReservaPublica(), null);
        guardarReservaPublica("barbearia-teste", { id: 10, tokenAgendamento: "a".repeat(64), nomeCliente: "Não deve ser guardado" });
        assert.deepEqual(obterReservaPublica(), { slug: "barbearia-teste", id: 10, token: "a".repeat(64) });
        registros.set("primecut.reserva-publica", "inválido");
        assert.equal(obterReservaPublica(), null);
        registros.set("primecut.reserva-publica", JSON.stringify({ slug: "../privado", id: 10, token: "a".repeat(64) }));
        assert.equal(obterReservaPublica(), null);
    } finally {
        if (original) Object.defineProperty(globalThis, "sessionStorage", original);
        else delete globalThis.sessionStorage;
    }
});
