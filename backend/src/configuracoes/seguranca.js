import { exigir } from "../utilitarios/erros.js";

export function obterSeguranca(variaveis = process.env) {
    exigir(typeof variaveis.JWT_CHAVE === "string" && Buffer.byteLength(variaveis.JWT_CHAVE) >= 32,
        "Configure JWT_CHAVE com pelo menos 32 bytes.");
    const expiracao = Number(variaveis.JWT_EXPIRACAO_SEGUNDOS ?? 3600);
    exigir(Number.isInteger(expiracao) && expiracao >= 300 && expiracao <= 86400, "JWT_EXPIRACAO_SEGUNDOS deve estar entre 300 e 86400.");
    const origens = (variaveis.ORIGENS_PERMITIDAS ?? "").split(",").map((origem) => origem.trim()).filter(Boolean);
    for (const origem of origens) {
        let endereco;
        try { endereco = new URL(origem); } catch { exigir(false, "ORIGENS_PERMITIDAS contém uma origem inválida."); }
        exigir(["http:", "https:"].includes(endereco.protocol) && endereco.origin === origem, "Informe origens CORS completas, sem caminhos ou curingas.");
    }
    const producao = variaveis.NODE_ENV === "production";
    exigir(["development", "test", "production"].includes(variaveis.NODE_ENV ?? "development"), "NODE_ENV deve ser development, test ou production.");
    if (variaveis.RECUPERACAO_WEBHOOK_URL || variaveis.RECUPERACAO_WEBHOOK_CHAVE) {
        let endereco;
        try { endereco = new URL(variaveis.RECUPERACAO_WEBHOOK_URL); } catch { exigir(false, "Configure uma URL HTTPS válida para recuperação."); }
        exigir(endereco.protocol === "https:" && !endereco.username && !endereco.password, "O transporte de recuperação exige HTTPS sem credenciais na URL.");
        exigir(typeof variaveis.RECUPERACAO_WEBHOOK_CHAVE === "string" && variaveis.RECUPERACAO_WEBHOOK_CHAVE.length >= 32, "Configure RECUPERACAO_WEBHOOK_CHAVE com pelo menos 32 caracteres.");
    }
    if (producao) {
        exigir(["127.0.0.1", "::1"].includes(variaveis.BANCO_HOST ?? "127.0.0.1") || Boolean(variaveis.BANCO_CERTIFICADO_CA),
            "Conexões MySQL de rede exigem certificado CA e TLS em produção.");
        exigir(Boolean(variaveis.RECUPERACAO_WEBHOOK_URL && variaveis.RECUPERACAO_WEBHOOK_CHAVE),
            "Configure o transporte de recuperação de senha antes de iniciar em produção.");
    }
    return { chave: variaveis.JWT_CHAVE, expiracao, origens, producao };
}
