import { test } from "node:test";
import assert from "node:assert/strict";
import { QueryTypes } from "sequelize";
import { carregarAmbiente, obterConfiguracaoBancoTeste } from "../../src/configuracoes/ambiente.js";
import { criarConexaoBanco } from "../../src/configuracoes/banco.js";
import aplicativo from "../../src/aplicativo.js";
import { iniciarServidor } from "../../src/servicos/inicializacao.js";

test("autentica no banco separado, consulta o MySQL e inicia a API", async () => {
    carregarAmbiente();
    const configuracao = obterConfiguracaoBancoTeste();
    const banco = criarConexaoBanco(configuracao);
    let servidor;

    try {
        servidor = await iniciarServidor(aplicativo, banco, 0);
        const registros = await banco.query("SELECT DATABASE() AS banco, 1 AS resultado", {
            type: QueryTypes.SELECT
        });

        assert.equal(registros[0].banco, configuracao.nome);
        assert.equal(registros[0].resultado, 1);

        const resposta = await fetch(`http://127.0.0.1:${servidor.address().port}/api/v1/saude`);
        assert.equal(resposta.status, 200);
        assert.deepEqual(await resposta.json(), { mensagem: "API PrimeCut em funcionamento." });
    } catch {
        // O relatório de testes também não deve imprimir os erros brutos do driver.
        assert.fail("Falha na integração MySQL. Confira o banco de testes e as credenciais do .env.");
    } finally {
        if (servidor) {
            await new Promise((resolver, rejeitar) => {
                servidor.close((erro) => erro ? rejeitar(erro) : resolver());
            });
        }

        await banco.close();
    }
});
