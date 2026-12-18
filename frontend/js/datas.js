import { somarDias } from "./interface.js";

export function partesNoFuso(instante, fuso) {
    const partes = new Intl.DateTimeFormat("en-CA", { timeZone: fuso, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(instante);
    const valores = Object.fromEntries(partes.map((parte) => [parte.type, parte.value]));
    return `${valores.year}-${valores.month}-${valores.day}T${valores.hour}:${valores.minute}`;
}

export function instanteNoFuso(valor, fuso) {
    if (!/^\d{4}-\d{2}-\d{2}T(?:[01]\d|2[0-3]):[0-5]\d$/.test(valor)) throw new Error("Informe uma data e um horário válidos.");
    const desejado = Date.parse(`${valor}:00Z`);
    if (!Number.isFinite(desejado) || new Date(desejado).toISOString().slice(0, 16) !== valor) throw new Error("Data inválida.");
    let estimativa = desejado;
    for (let tentativa = 0; tentativa < 5; tentativa += 1) {
        const exibido = Date.parse(`${partesNoFuso(new Date(estimativa), fuso)}:00Z`);
        const ajuste = desejado - exibido; estimativa += ajuste; if (!ajuste) break;
    }
    if (partesNoFuso(new Date(estimativa), fuso) !== valor) throw new Error("Este horário não existe no fuso da barbearia.");
    for (let deslocamento = -180; deslocamento <= 180; deslocamento += 15) {
        if (deslocamento && partesNoFuso(new Date(estimativa + deslocamento * 60000), fuso) === valor) throw new Error("Este horário é ambíguo no fuso da barbearia. Escolha outro horário.");
    }
    return new Date(estimativa).toISOString();
}

export function periodoCalendario(data, visao) {
    const referencia = new Date(`${data}T12:00:00Z`);
    if (!Number.isFinite(referencia.getTime()) || referencia.toISOString().slice(0, 10) !== data) throw new Error("Data inválida.");
    if (visao === "dia") return { inicio: data, fim: data, dias: [data] };
    let inicio; let fim;
    if (visao === "semana") {
        inicio = somarDias(data, -((referencia.getUTCDay() + 6) % 7)); fim = somarDias(inicio, 6);
    } else if (visao === "mes") {
        const primeiro = `${data.slice(0, 7)}-01`;
        const ultimo = new Date(Date.UTC(referencia.getUTCFullYear(), referencia.getUTCMonth() + 1, 0, 12)).toISOString().slice(0, 10);
        inicio = somarDias(primeiro, -((new Date(`${primeiro}T12:00Z`).getUTCDay() + 6) % 7));
        fim = somarDias(ultimo, 6 - ((new Date(`${ultimo}T12:00Z`).getUTCDay() + 6) % 7));
    } else throw new Error("Visualização inválida.");
    const dias = []; for (let dia = inicio; dia <= fim; dia = somarDias(dia, 1)) dias.push(dia);
    return { inicio, fim, dias };
}
