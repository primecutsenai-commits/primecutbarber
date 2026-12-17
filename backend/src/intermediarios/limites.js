import { createHash } from "node:crypto";

export function criarLimitador(limite, janelaMs, identificar = (requisicao) => requisicao.ip) {
    const tentativas = new Map();

    return (requisicao, resposta, proximo) => {
        const agora = Date.now();
        // As chaves são hashes; a memória não guarda e-mails ou tokens em texto puro.
        const chave = createHash("sha256").update(String(identificar(requisicao))).digest("hex");
        for (const [identificador, registro] of tentativas) {
            if (registro.fim <= agora) tentativas.delete(identificador);
        }
        if (!tentativas.has(chave)) {
            if (tentativas.size >= 10000) {
                return resposta.status(429).json({ mensagem: "Muitas solicitações. Tente novamente mais tarde." });
            }
            tentativas.set(chave, { quantidade: 0, fim: agora + janelaMs });
        }
        const registro = tentativas.get(chave);
        registro.quantidade += 1;
        if (registro.quantidade > limite) {
            resposta.set("Retry-After", String(Math.ceil((registro.fim - agora) / 1000)));
            return resposta.status(429).json({ mensagem: "Muitas solicitações. Tente novamente mais tarde." });
        }
        proximo();
    };
}
