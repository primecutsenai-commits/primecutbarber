import { test } from "node:test";
import assert from "node:assert/strict";
import { gerarCsv } from "../js/exportacao.js";

test("CSV preserva acentos, separadores, aspas e neutraliza fórmulas", () => {
    const csv = gerarCsv(["Serviço", "Valor"], [['Corte; "premium"', "35.50"], ["=SOMA(A1:A2)", "40.00"], ["\t+1+1", "10.00"]]);
    assert.ok(csv.startsWith("\ufeff"));
    assert.ok(csv.includes('"Corte; ""premium""";"35.50"'));
    assert.ok(csv.includes('"\'=SOMA(A1:A2)"'));
    assert.ok(csv.includes('"\'\t+1+1"'));
});
