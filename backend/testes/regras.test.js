import { test } from "node:test";
import assert from "node:assert/strict";
import { centavos, decimal, percentual, saldoDecimal, calcularComissao } from "../src/utilitarios/dinheiro.js";
import { unirIntervalos } from "../src/servicos/relatorios.js";
import { horarioParaUtc, validarData, inicioDia, sobrepoe } from "../src/utilitarios/datas.js";
import { validarHorarios } from "../src/controladores/horarios.js";

test("cálculos monetários usam centavos sem arredondar preços de entrada", () => {
    assert.equal(decimal(centavos("0.10") + centavos("0.20")), "0.30");
    assert.equal(saldoDecimal(-1234), "-12.34");
    for (const valor of ["1.999", "-1", "1e3", "NaN", Infinity]) assert.throws(() => centavos(valor));
    assert.equal(percentual("100.00"), "100.00");
    assert.throws(() => percentual("100.01"));
    assert.equal(calcularComissao("35.50", "40.00"), "14.20");
    assert.equal(calcularComissao("0.01", "50.00"), "0.01");
    assert.equal(calcularComissao("9999999999.99", "100.00"), "9999999999.99");
});

test("intervalos sobrepostos não contam capacidade ou ocupação duas vezes", () => {
    assert.deepEqual(unirIntervalos([{ inicio: 1, fim: 5 }, { inicio: 4, fim: 8 }, { inicio: 8, fim: 10 }, { inicio: 20, fim: 21 }]),
        [{ inicio: 1, fim: 10 }, { inicio: 20, fim: 21 }]);
});

test("datas locais são convertidas para UTC e datas impossíveis são rejeitadas", () => {
    assert.equal(horarioParaUtc("2026-12-20", "09:30", "America/Sao_Paulo").toISOString(), "2026-12-20T12:30:00.000Z");
    assert.throws(() => validarData("2026-02-30"));
    assert.equal(validarData("2028-02-29"), "2028-02-29");
    assert.equal(horarioParaUtc("2026-12-20", "24:00", "America/Sao_Paulo").toISOString(), "2026-12-21T03:00:00.000Z");
});

test("horas inexistentes ou repetidas pelo horário de verão não geram reservas ambíguas", () => {
    assert.throws(() => horarioParaUtc("2026-03-29", "01:30", "Europe/London"), /não existe/);
    assert.throws(() => horarioParaUtc("2026-10-25", "01:30", "Europe/London"), /ambíguo/);
    assert.equal(inicioDia("2018-11-04", "America/Sao_Paulo").toISOString(), "2018-11-04T03:00:00.000Z");
});

test("reservas adjacentes não se sobrepõem e períodos semanais sobrepostos são recusados", () => {
    assert.equal(sobrepoe(10, 20, 20, 30), false);
    assert.equal(sobrepoe(10, 21, 20, 30), true);
    assert.throws(() => validarHorarios([{ diaSemana: 1, inicio: "09:00", fim: "12:00" }, { diaSemana: 1, inicio: "11:00", fim: "13:00" }]));
});
