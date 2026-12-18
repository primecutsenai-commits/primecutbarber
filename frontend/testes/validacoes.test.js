import { test } from "node:test";
import assert from "node:assert/strict";
import { validarNovaSenha } from "../js/validacoes.js";

test("confirmação de senha respeita letras, números e o limite UTF-8 do Bcrypt", () => {
    assert.doesNotThrow(() => validarNovaSenha("Senha_longa_123", "Senha_longa_123"));
    assert.throws(() => validarNovaSenha("Senha_longa_123", "Outra_senha_123"), /iguais/);
    assert.throws(() => validarNovaSenha("abcdefghijk", "abcdefghijk"), /letras e números/);
    const longa = "a1" + "é".repeat(36);
    assert.throws(() => validarNovaSenha(longa, longa), /72 bytes/);
});
