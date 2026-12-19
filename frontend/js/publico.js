import { solicitar } from "./api.js";

// O catálogo e a reserva pública não usam a sessão privada do painel.
export function solicitarPublico(slug, caminho = "", opcoes = {}) {
    return solicitar(`/publico/${encodeURIComponent(slug)}${caminho}`, { ...opcoes, autenticar: false });
}

export async function listarCatalogoPublico(slug, caminho, consulta = {}) {
    const registros = [];
    for (let pagina = 1; pagina <= 100; pagina += 1) {
        const parametros = new URLSearchParams({ ...consulta, pagina, limite: 100 });
        const resultado = await solicitarPublico(slug, `${caminho}?${parametros}`);
        registros.push(...resultado.dados);
        if (registros.length >= resultado.total || !resultado.dados.length) return registros;
    }
    throw new Error("O catálogo é muito extenso. Entre em contato com a barbearia.");
}

export function guardarReservaPublica(slug, reserva) {
    sessionStorage.setItem("primecut.reserva-publica", JSON.stringify({
        slug, id: reserva.id, token: reserva.tokenAgendamento
    }));
}

export function obterReservaPublica() {
    try {
        const reserva = JSON.parse(sessionStorage.getItem("primecut.reserva-publica"));
        if (reserva && /^[a-z0-9]+(-[a-z0-9]+)*$/.test(reserva.slug)
            && Number.isInteger(reserva.id) && reserva.id > 0 && /^[a-f0-9]{64}$/.test(reserva.token)) return reserva;
    } catch { /* A confirmação continua acessível apenas na sessão que guardou a reserva. */ }
    return null;
}
