import { mkdir, writeFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import { exigir } from "../utilitarios/erros.js";

export async function entregarRecuperacao(destinatario, token) {
    const endereco = process.env.RECUPERACAO_WEBHOOK_URL;
    if (endereco) {
        const url = new URL(endereco);
        exigir(url.protocol === "https:" && !url.username && !url.password, "Configure um webhook HTTPS válido para recuperação.");
        const resposta = await fetch(url, {
            method: "POST", redirect: "error", signal: AbortSignal.timeout(10000),
            headers: { "Content-Type": "application/json", Authorization: `Bearer ${process.env.RECUPERACAO_WEBHOOK_CHAVE}` },
            body: JSON.stringify({ destinatario, token, validadeMinutos: 30 })
        });
        exigir(resposta.ok, "O transporte de recuperação está indisponível.", 503);
        return;
    }

    exigir(process.env.NODE_ENV !== "production", "Configure o transporte de recuperação.", 503);
    // Caixa de saída apenas para desenvolvimento, ignorada pelo Git e fora das respostas HTTP.
    const pasta = new URL("../../.dados/recuperacao/", import.meta.url);
    await mkdir(pasta, { recursive: true });
    await writeFile(new URL(`${randomUUID()}.json`, pasta), JSON.stringify({ destinatario, token, validadeMinutos: 30 }), { mode: 0o600 });
}
