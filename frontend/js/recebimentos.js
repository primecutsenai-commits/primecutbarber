import { solicitar } from "./api.js";

function chavePendente(usuario) { return `primecut.recebimento.${usuario.barbeariaId}.${usuario.id}`; }

export function obterRecebimentoPendente(usuario) {
    try {
        const valor = sessionStorage.getItem(chavePendente(usuario));
        if (!valor) return null;
        const registro = JSON.parse(valor);
        if (typeof registro.chave === "string" && registro.dados && typeof registro.dados === "object") return registro;
        throw new Error();
    } catch { throw new Error("Não foi possível consultar o recebimento pendente neste navegador. Verifique o armazenamento antes de continuar."); }
}

export async function registrarRecebimento(usuario, dados) {
    let pendente = obterRecebimentoPendente(usuario);
    if (pendente && JSON.stringify(pendente.dados) !== JSON.stringify(dados)) throw new Error("Existe um recebimento sem confirmação. Reenvie os dados anteriores antes de registrar outro.");
    if (!pendente) {
        pendente = { chave: crypto.randomUUID(), dados };
        try { sessionStorage.setItem(chavePendente(usuario), JSON.stringify(pendente)); }
        catch { throw new Error("Permita o armazenamento do site para registrar o recebimento com segurança."); }
    }
    try {
        const resultado = await solicitar("/pagamentos", { metodo: "POST", dados: pendente.dados, cabecalhos: { "Idempotency-Key": pendente.chave } });
        sessionStorage.removeItem(chavePendente(usuario));
        return resultado;
    } catch (erro) {
        // Falhas de rede ou do serviço preservam a mesma operação para uma nova tentativa.
        if ([400, 403, 404, 409, 413, 415, 429].includes(erro.status)) sessionStorage.removeItem(chavePendente(usuario));
        throw erro;
    }
}
