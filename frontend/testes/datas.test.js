import { test } from "node:test";
import assert from "node:assert/strict";
import { instanteNoFuso, periodoCalendario, partesNoFuso } from "../js/datas.js";

test("converte o horário da barbearia sem depender do fuso do computador", () => {
    assert.equal(instanteNoFuso("2027-01-04T09:00", "America/Manaus"), "2027-01-04T13:00:00.000Z");
    assert.equal(instanteNoFuso("2027-01-04T09:00", "America/Sao_Paulo"), "2027-01-04T12:00:00.000Z");
    assert.equal(partesNoFuso(new Date("2027-01-04T13:00Z"), "America/Manaus"), "2027-01-04T09:00");
});
test("rejeita datas impossíveis, horas inexistentes e ambíguas", () => {
    assert.throws(() => instanteNoFuso("2027-02-30T09:00", "America/Sao_Paulo"), /Data inválida/);
    assert.throws(() => instanteNoFuso("2027-03-14T02:30", "America/New_York"), /não existe/);
    assert.throws(() => instanteNoFuso("2027-11-07T01:30", "America/New_York"), /ambíguo/);
});
test("calendário alinha semanas e meses sem perder dias nas viradas de ano", () => {
    assert.deepEqual(periodoCalendario("2027-01-01", "dia").dias, ["2027-01-01"]);
    const semana = periodoCalendario("2027-01-01", "semana");
    assert.equal(semana.inicio, "2026-12-28"); assert.equal(semana.fim, "2027-01-03"); assert.equal(semana.dias.length, 7);
    const mes = periodoCalendario("2028-02-15", "mes");
    assert.ok(mes.dias.includes("2028-02-29")); assert.equal(mes.dias.length % 7, 0);
});
