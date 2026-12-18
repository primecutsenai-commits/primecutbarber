import { exigir } from "./erros.js";
const formatadores = new Map();

export function validarData(valor) {
    exigir(typeof valor === "string" && /^\d{4}-\d{2}-\d{2}$/.test(valor), "Informe a data no formato AAAA-MM-DD.");
    const data = new Date(`${valor}T12:00:00Z`);
    exigir(!Number.isNaN(data.getTime()) && data.toISOString().slice(0, 10) === valor, "Data inválida.");
    return valor;
}

export function minutos(hora, permitirMeiaNoite = false) {
    exigir(typeof hora === "string" && (/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(hora) || (permitirMeiaNoite && hora === "24:00")), "Informe um horário válido no formato HH:mm.");
    const [horas, minutos] = hora.split(":").map(Number);
    return horas * 60 + minutos;
}

export function horaDeMinutos(valor) {
    return `${String(Math.floor(valor / 60)).padStart(2, "0")}:${String(valor % 60).padStart(2, "0")}`;
}

export function partesLocais(instante, fuso) {
    if (!formatadores.has(fuso)) {
        if (formatadores.size > 600) formatadores.clear();
        formatadores.set(fuso, new Intl.DateTimeFormat("en-CA", {
            timeZone: fuso, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23"
        }));
    }
    const partes = formatadores.get(fuso).formatToParts(instante);
    const valores = Object.fromEntries(partes.map((parte) => [parte.type, parte.value]));
    return { data: `${valores.year}-${valores.month}-${valores.day}`, hora: `${valores.hour}:${valores.minute}`, segundo: valores.second };
}

export function somarDias(data, quantidade) {
    validarData(data);
    const instante = new Date(`${data}T12:00:00Z`);
    instante.setUTCDate(instante.getUTCDate() + quantidade);
    return instante.toISOString().slice(0, 10);
}

export function horarioParaUtc(data, hora, fuso, aceitarAmbiguo = false) {
    validarData(data);
    minutos(hora, true);
    if (hora === "24:00") return horarioParaUtc(somarDias(data, 1), "00:00", fuso, aceitarAmbiguo);
    const desejado = Date.parse(`${data}T${hora}:00Z`);
    let estimativa = desejado;
    for (let tentativa = 0; tentativa < 5; tentativa += 1) {
        const local = partesLocais(new Date(estimativa), fuso);
        const exibido = Date.parse(`${local.data}T${local.hora}:${local.segundo}Z`);
        const ajuste = desejado - exibido;
        estimativa += ajuste;
        if (ajuste === 0) break;
    }
    const local = partesLocais(new Date(estimativa), fuso);
    exigir(local.data === data && local.hora === hora, "Este horário não existe no fuso da barbearia.");
    // Horas repetidas em transições de verão são recusadas para evitar reservas ambíguas.
    let primeiro = estimativa;
    for (let deslocamento = -180; deslocamento <= 180; deslocamento += 15) {
        if (deslocamento === 0) continue;
        const alternativa = partesLocais(new Date(estimativa + deslocamento * 60000), fuso);
        if (alternativa.data === data && alternativa.hora === hora) {
            exigir(aceitarAmbiguo, "Este horário é ambíguo no fuso da barbearia.");
            primeiro = Math.min(primeiro, estimativa + deslocamento * 60000);
        }
    }
    return new Date(primeiro);
}

export function instante(valor, nome = "Data e hora") {
    exigir(typeof valor === "string" && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,3})?)?(?:Z|[+-]\d{2}:\d{2})$/.test(valor), `${nome} deve usar ISO 8601 com fuso horário.`);
    validarData(valor.slice(0, 10));
    const resultado = new Date(valor);
    exigir(!Number.isNaN(resultado.getTime()), `${nome} inválida.`);
    return resultado;
}

export function periodo(consulta, fuso) {
    const hoje = partesLocais(new Date(), fuso).data;
    const inicio = validarData(consulta.inicio ?? hoje);
    const fim = validarData(consulta.fim ?? inicio);
    const dias = (Date.parse(`${fim}T12:00Z`) - Date.parse(`${inicio}T12:00Z`)) / 86400000;
    exigir(dias >= 0 && dias <= 366, "O período deve ter no máximo 367 dias e o fim não pode anteceder o início.");
    return { inicio: inicioDia(inicio, fuso), fim: inicioDia(somarDias(fim, 1), fuso), dataInicio: inicio, dataFim: fim };
}

export function inicioDia(data, fuso) {
    // Em transições históricas, a meia-noite local pode não existir.
    for (let minuto = 0; minuto <= 180; minuto += 1) {
        try { return horarioParaUtc(data, horaDeMinutos(minuto), fuso, true); } catch { /* Procura o primeiro minuto válido. */ }
    }
    exigir(false, "Não foi possível determinar o início do dia no fuso informado.");
}

export function sobrepoe(inicio, fim, outroInicio, outroFim) {
    return inicio < outroFim && fim > outroInicio;
}
