import { criarAplicativo } from "./aplicativo.js";
import { carregarAmbiente, obterPorta, obterConfiguracaoBanco } from "./configuracoes/ambiente.js";
import { criarConexaoBanco } from "./configuracoes/banco.js";
import { iniciarServidor } from "./servicos/inicializacao.js";
import { criarModelos } from "./modelos/index.js";
import { obterSeguranca } from "./configuracoes/seguranca.js";
import { verificarMigracoes } from "./servicos/migracoes.js";

let banco;

try {
    carregarAmbiente();
    // Hospedagens costumam fornecer PORT; PORTA continua disponível no ambiente local.
    const porta = obterPorta(process.env.PORT ?? process.env.PORTA);
    const seguranca = obterSeguranca();
    banco = criarConexaoBanco(obterConfiguracaoBanco());
    const modelos = criarModelos(banco);
    const aplicativo = criarAplicativo({ banco, modelos, seguranca });
    const servidor = await iniciarServidor(aplicativo, banco, porta, () => verificarMigracoes(banco));
    console.log(`API PrimeCut disponível em http://localhost:${porta}/api/v1/saude`);

    let encerrando = false;

    async function encerrar() {
        if (encerrando) {
            return;
        }

        encerrando = true;
        const limiteEncerramento = setTimeout(() => servidor.closeAllConnections(), 30000);
        limiteEncerramento.unref();

        // Termina as requisições em andamento antes de liberar as conexões MySQL.
        servidor.close(async () => {
            clearTimeout(limiteEncerramento);
            try {
                await banco.close();
                console.log("API PrimeCut encerrada.");
            } catch {
                console.error("Não foi possível encerrar as conexões MySQL.");
                process.exitCode = 1;
            }
        });
    }

    process.on("SIGINT", encerrar);
    process.on("SIGTERM", encerrar);
} catch (erro) {
    console.error(`Não foi possível iniciar a API: ${erro.message}`);
    process.exitCode = 1;

    if (banco) {
        try {
            await banco.close();
        } catch {
            console.error("Não foi possível encerrar as conexões MySQL.");
        }
    }
}
