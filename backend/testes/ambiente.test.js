import { test } from "node:test";
import assert from "node:assert/strict";
import { obterPorta, obterConfiguracaoBanco, obterConfiguracaoBancoTeste } from "../src/configuracoes/ambiente.js";

test("usa a porta 3000 quando PORTA não é informada", () => {
    assert.equal(obterPorta(), 3000);
});

test("aceita uma porta configurada e os limites válidos", () => {
    assert.equal(obterPorta("4000"), 4000);
    assert.equal(obterPorta("1"), 1);
    assert.equal(obterPorta("65535"), 65535);
});

test("rejeita portas inválidas antes de abrir o servidor", () => {
    const valoresInvalidos = ["", "abc", "3000abc", "3e3", "3.5", " 3000 ", "0", "-1", "65536"];

    for (const valor of valoresInvalidos) {
        assert.throws(() => obterPorta(valor), {
            message: "PORTA deve ser um número inteiro entre 1 e 65535."
        });
    }
});

const variaveisValidas = {
    BANCO_NOME: "primecut",
    BANCO_USUARIO: "usuario_exemplo",
    BANCO_SENHA: "senha_ficticia_para_teste",
    BANCO_TESTE_NOME: "primecut_teste"
};

test("a recuperação da chave exige opção explícita e endereço de loopback", () => {
    assert.equal(obterConfiguracaoBanco(variaveisValidas).permitirChaveLocal, false);
    assert.equal(obterConfiguracaoBanco({
        ...variaveisValidas, BANCO_PERMITIR_CHAVE_LOCAL: "true"
    }).permitirChaveLocal, true);

    for (const host of ["localhost", "192.168.1.10", "servidor.exemplo"]) {
        assert.throws(() => obterConfiguracaoBanco({
            ...variaveisValidas, BANCO_HOST: host, BANCO_PERMITIR_CHAVE_LOCAL: "true"
        }), /127.0.0.1 ou ::1/);
    }

    assert.throws(() => obterConfiguracaoBanco({
        ...variaveisValidas, BANCO_PERMITIR_CHAVE_LOCAL: "sim"
    }), /true ou false/);
});

test("configura o banco com host e porta locais por padrão", () => {
    const configuracao = obterConfiguracaoBanco(variaveisValidas);

    assert.equal(configuracao.host, "127.0.0.1");
    assert.equal(configuracao.porta, 3306);
    assert.equal(configuracao.nome, "primecut");
});

test("preserva a senha e aceita host e porta configurados", () => {
    const configuracao = obterConfiguracaoBanco({
        ...variaveisValidas,
        BANCO_HOST: "servidor-interno",
        BANCO_PORTA: "3307",
        BANCO_SENHA: " senha com espaços "
    });

    assert.equal(configuracao.host, "servidor-interno");
    assert.equal(configuracao.porta, 3307);
    assert.equal(configuracao.senha, " senha com espaços ");
});

test("rejeita credenciais ausentes sem imprimir seus valores", () => {
    for (const nome of ["BANCO_NOME", "BANCO_USUARIO", "BANCO_SENHA"]) {
        for (const valor of [undefined, "", "   "]) {
            assert.throws(() => obterConfiguracaoBanco({ ...variaveisValidas, [nome]: valor }), {
                message: `Configure a variável ${nome} antes de iniciar a API.`
            });
        }
    }
});

test("rejeita host vazio, nome inválido e porta inválida do banco", () => {
    assert.throws(() => obterConfiguracaoBanco({ ...variaveisValidas, BANCO_HOST: "" }), /BANCO_HOST/);
    assert.throws(() => obterConfiguracaoBanco({ ...variaveisValidas, BANCO_NOME: "banco inválido" }), /BANCO_NOME/);

    for (const porta of ["", "0", "65536", "3306abc", "3.5"]) {
        assert.throws(() => obterConfiguracaoBanco({ ...variaveisValidas, BANCO_PORTA: porta }), /BANCO_PORTA/);
    }
});

test("o teste de integração exige um banco explicitamente separado", () => {
    assert.equal(obterConfiguracaoBancoTeste(variaveisValidas).nome, "primecut_teste");

    for (const nome of [undefined, "", "primecut", "producao"]) {
        assert.throws(() => obterConfiguracaoBancoTeste({ ...variaveisValidas, BANCO_TESTE_NOME: nome }), /BANCO_TESTE_NOME/);
    }

    assert.throws(() => obterConfiguracaoBancoTeste({
        ...variaveisValidas, BANCO_NOME: "primecut_teste"
    }), /diferente de BANCO_NOME/);
});
