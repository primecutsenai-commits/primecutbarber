import dotenv from "dotenv";

export function carregarAmbiente() {
    // O caminho fixo permite iniciar a API a partir da raiz ou de backend/.
    const resultado = dotenv.config({ path: new URL("../../.env", import.meta.url), quiet: true });

    if (resultado.error && resultado.error.code !== "ENOENT") {
        throw new Error("Não foi possível ler o arquivo de configuração .env.");
    }
}

function validarPorta(valor, nome) {
    if (!/^\d+$/.test(valor)) {
        throw new Error(`${nome} deve ser um número inteiro entre 1 e 65535.`);
    }

    const porta = Number(valor);

    if (!Number.isInteger(porta) || porta < 1 || porta > 65535) {
        throw new Error(`${nome} deve ser um número inteiro entre 1 e 65535.`);
    }

    return porta;
}

export function obterPorta(valor = "3000") {
    return validarPorta(valor, "PORTA");
}

export function obterConfiguracaoBanco(variaveis = process.env) {
    for (const nome of ["BANCO_NOME", "BANCO_USUARIO", "BANCO_SENHA"]) {
        if (typeof variaveis[nome] !== "string" || variaveis[nome].trim() === "") {
            throw new Error(`Configure a variável ${nome} antes de iniciar a API.`);
        }
    }

    const host = variaveis.BANCO_HOST ?? "127.0.0.1";

    if (typeof host !== "string" || host.trim() === "") {
        throw new Error("BANCO_HOST não pode estar vazio.");
    }

    if (!/^[a-zA-Z0-9_]+$/.test(variaveis.BANCO_NOME)) {
        throw new Error("BANCO_NOME deve conter somente letras, números e sublinhado.");
    }

    const permitirChaveLocal = variaveis.BANCO_PERMITIR_CHAVE_LOCAL ?? "false";

    if (!["true", "false"].includes(permitirChaveLocal)) {
        throw new Error("BANCO_PERMITIR_CHAVE_LOCAL deve ser true ou false.");
    }

    if (permitirChaveLocal === "true" && !["127.0.0.1", "::1"].includes(host)) {
        throw new Error("A recuperação de chave local só é permitida em 127.0.0.1 ou ::1.");
    }

    return {
        host: host,
        porta: validarPorta(variaveis.BANCO_PORTA ?? "3306", "BANCO_PORTA"),
        nome: variaveis.BANCO_NOME,
        usuario: variaveis.BANCO_USUARIO,
        senha: variaveis.BANCO_SENHA,
        permitirChaveLocal: permitirChaveLocal === "true",
        certificadoCa: variaveis.BANCO_CERTIFICADO_CA || undefined
    };
}

export function obterConfiguracaoBancoTeste(variaveis = process.env) {
    const nome = variaveis.BANCO_TESTE_NOME;

    // O comando de integração nunca reutiliza silenciosamente o banco principal.
    if (typeof nome !== "string" || !nome.endsWith("_teste") || nome === variaveis.BANCO_NOME) {
        throw new Error("BANCO_TESTE_NOME deve terminar em _teste e ser diferente de BANCO_NOME.");
    }

    return obterConfiguracaoBanco({ ...variaveis, BANCO_NOME: nome });
}
