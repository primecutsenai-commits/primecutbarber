import { carregarAmbiente, obterConfiguracaoBanco, obterConfiguracaoBancoTeste } from "../configuracoes/ambiente.js";
import { criarConexaoBanco } from "../configuracoes/banco.js";
import { executarMigracoes } from "../servicos/migracoes.js";

carregarAmbiente();
const configuracao = process.argv.includes("--teste") ? obterConfiguracaoBancoTeste() : obterConfiguracaoBanco();
const banco = criarConexaoBanco(configuracao);

try {
    await banco.authenticate();
    await executarMigracoes(banco);
    console.log("Migrações concluídas.");
} catch {
    console.error("Não foi possível executar as migrações. Confira a conexão, os privilégios e o estado da tabela migracoes.");
    process.exitCode = 1;
} finally {
    await banco.close();
}
