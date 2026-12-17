import { Sequelize } from "sequelize";
import mysql from "mysql2";
import { readFileSync } from "node:fs";

export function criarConexaoBanco(configuracao) {
    const opcoesDriver = {
        charset: "utf8mb4",
        connectTimeout: 5000,
        allowPublicKeyRetrieval: configuracao.permitirChaveLocal === true
    };

    if (configuracao.certificadoCa) {
        try {
            opcoesDriver.ssl = {
                ca: readFileSync(configuracao.certificadoCa),
                rejectUnauthorized: true
            };
        } catch {
            throw new Error("Não foi possível ler o certificado indicado em BANCO_CERTIFICADO_CA.");
        }
    }

    // A aplicação cria uma única instância; o Sequelize administra suas conexões.
    return new Sequelize(configuracao.nome, configuracao.usuario, configuracao.senha, {
        dialect: "mysql",
        dialectModule: mysql,
        host: configuracao.host,
        port: configuracao.porta,
        logging: false,
        timezone: "+00:00",
        dialectOptions: opcoesDriver,
        pool: {
            max: 5,
            min: 0,
            acquire: 10000,
            idle: 10000
        },
        retry: { max: 0 }
    });
}
