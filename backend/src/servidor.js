import dotenv from "dotenv";
import aplicativo from "./aplicativo.js";
import { obterPorta } from "./configuracoes/ambiente.js";

// Resolve o .env a partir deste arquivo, independentemente do diretório do terminal.
const configuracao = dotenv.config({ path: new URL("../.env", import.meta.url), quiet: true });

try {
    // O .env é opcional quando as variáveis já são fornecidas pelo sistema.
    if (configuracao.error && configuracao.error.code !== "ENOENT") {
        throw new Error("Não foi possível ler o arquivo de configuração .env.");
    }

    const porta = obterPorta(process.env.PORTA);
    const servidor = aplicativo.listen(porta, () => {
        console.log(`API PrimeCut disponível em http://localhost:${porta}/api/v1/saude`);
    });

    servidor.on("error", (erro) => {
        if (erro.code === "EADDRINUSE") {
            console.error(`Não foi possível iniciar a API: a porta ${porta} já está em uso.`);
        } else {
            console.error("Não foi possível iniciar o servidor HTTP.");
        }

        process.exitCode = 1;
    });
} catch (erro) {
    console.error(`Não foi possível iniciar a API: ${erro.message}`);
    process.exitCode = 1;
}
