import { test } from "node:test";
import assert from "node:assert/strict";
import { DataTypes } from "sequelize";
import { criarConexaoBanco } from "../src/configuracoes/banco.js";

test("um certificado CA inacessível impede a conexão sem expor o caminho", () => {
    assert.throws(() => criarConexaoBanco({
        nome: "banco_ficticio_teste", usuario: "usuario_ficticio", senha: "senha_ficticia",
        host: "127.0.0.1", porta: 3306, certificadoCa: "arquivo-inexistente-para-teste.pem"
    }), { message: "Não foi possível ler o certificado indicado em BANCO_CERTIFICADO_CA." });
});

test("o Sequelize continua gerando UUIDs com a dependência transitiva corrigida", async () => {
    const banco = criarConexaoBanco({
        nome: "banco_ficticio_teste", usuario: "usuario_ficticio", senha: "senha_ficticia",
        host: "127.0.0.1", porta: 3306
    });

    try {
        // build não abre conexão nem cria tabelas; verifica a compatibilidade do override.
        for (const versao of [DataTypes.UUIDV1, DataTypes.UUIDV4]) {
            const Exemplo = banco.define("Exemplo", {
                identificador: { type: DataTypes.UUID, defaultValue: versao }
            });
            const registro = Exemplo.build();

            assert.match(registro.identificador, /^[0-9a-f]{8}-[0-9a-f]{4}-[14][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i);
        }
    } finally {
        await banco.close();
    }
});
