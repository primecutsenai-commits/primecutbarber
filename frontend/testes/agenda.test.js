import { test } from "node:test";
import assert from "node:assert/strict";
import { acoesPermitidas } from "../js/regras-agenda.js";

test("ações da reserva respeitam perfil, horário e estados terminais", () => {
    const agora = Date.parse("2027-01-04T12:00Z");
    const futura = { inicio: "2027-01-05T12:00Z", status: "pendente" };
    assert.deepEqual(acoesPermitidas(futura, "recepcionista", agora).map(([acao]) => acao), ["confirmar", "reagendar", "cancelar"]);
    assert.deepEqual(acoesPermitidas(futura, "barbeiro", agora), []);
    const presente = { inicio: "2027-01-04T11:00Z", status: "confirmado" };
    assert.deepEqual(acoesPermitidas(presente, "barbeiro", agora).map(([acao]) => acao), ["ausencia", "iniciar"]);
    for (const status of ["concluido", "cancelado", "nao_compareceu"]) assert.deepEqual(acoesPermitidas({ ...futura, status }, "proprietario", agora), []);
});
