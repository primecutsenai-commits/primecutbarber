import { carregarAmbiente, obterConfiguracaoBanco } from "../configuracoes/ambiente.js";
import { criarConexaoBanco } from "../configuracoes/banco.js";
import { executarMigracoes } from "../servicos/migracoes.js";

let banco;

try {
    // Recusa opções antigas antes de conectar para não migrar outro banco por engano.
    if (process.argv.length > 2) throw new Error("OPCAO_INVALIDA");
    carregarAmbiente();
    banco = criarConexaoBanco(obterConfiguracaoBanco());
    await banco.authenticate();
    await executarMigracoes(banco);
    console.log("Migrações concluídas.");
} catch (erro) {
    console.error(erro.message === "OPCAO_INVALIDA"
        ? "Este comando não aceita opções. Use npm run migrar para o banco configurado no ambiente."
        : "Não foi possível executar as migrações. Confira a conexão, os privilégios e o estado da tabela migracoes.");
    process.exitCode = 1;
} finally {
    if (banco) await banco.close();
}
