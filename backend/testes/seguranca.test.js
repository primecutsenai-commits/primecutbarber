import { test } from "node:test";
import assert from "node:assert/strict";
import { obterSeguranca } from "../src/configuracoes/seguranca.js";
import { verificarMigracoes } from "../src/servicos/migracoes.js";
import { iniciarServidor } from "../src/servicos/inicializacao.js";
import { senha, objeto } from "../src/utilitarios/validacoes.js";

const chaveFicticia = "chave_exclusiva_de_teste_sem_uso_real_123456789";

test("configuração rejeita chave curta, origem curinga e ambiente desconhecido", () => {
    assert.throws(() => obterSeguranca({ JWT_CHAVE: "curta" }));
    assert.throws(() => obterSeguranca({ JWT_CHAVE: chaveFicticia, ORIGENS_PERMITIDAS: "*" }));
    assert.throws(() => obterSeguranca({ JWT_CHAVE: chaveFicticia, NODE_ENV: "prod" }));
    assert.deepEqual(obterSeguranca({ JWT_CHAVE: chaveFicticia, ORIGENS_PERMITIDAS: "http://localhost:5500,https://exemplo.com" }).origens,
        ["http://localhost:5500", "https://exemplo.com"]);
});

test("produção exige transporte HTTPS autenticado para recuperação", () => {
    const base = { JWT_CHAVE: chaveFicticia, NODE_ENV: "production" };
    assert.throws(() => obterSeguranca(base));
    assert.throws(() => obterSeguranca({ ...base, RECUPERACAO_WEBHOOK_URL: "http://exemplo.com", RECUPERACAO_WEBHOOK_CHAVE: chaveFicticia }));
    assert.throws(() => obterSeguranca({ ...base, RECUPERACAO_WEBHOOK_URL: "https://exemplo.com", RECUPERACAO_WEBHOOK_CHAVE: "curta" }));
    assert.throws(() => obterSeguranca({ ...base, BANCO_HOST: "mysql.exemplo.com", RECUPERACAO_WEBHOOK_URL: "https://exemplo.com", RECUPERACAO_WEBHOOK_CHAVE: chaveFicticia }), /TLS/);
    assert.equal(obterSeguranca({ ...base, RECUPERACAO_WEBHOOK_URL: "https://exemplo.com", RECUPERACAO_WEBHOOK_CHAVE: chaveFicticia }).producao, true);
});

test("senha respeita o limite em bytes do Bcrypt e preserva espaços", () => {
    assert.equal(senha("  Senha_com_espacos_123  "), "  Senha_com_espacos_123  ");
    assert.throws(() => senha("á".repeat(36) + "1A"));
    assert.throws(() => senha("sem_numeros"));
    assert.throws(() => objeto(JSON.parse('{"nome":"teste","__proto__":{"administrador":true}}'), ["nome"]));
});

test("esquema ausente ou incompatível não permite iniciar o servidor", async () => {
    await assert.rejects(verificarMigracoes({ query: async () => [] }), /migrações/);
    await assert.rejects(verificarMigracoes({ query: async () => { throw new Error("detalhe privado"); } }), /npm run migrar/);
    const registros = ["001-estrutura-inicial", "002-estornos-financeiros", "003-precisao-datas"].map((nome) => ({ nome, estado: "concluida" }));
    await verificarMigracoes({ query: async () => registros });
    await assert.rejects(verificarMigracoes({ query: async () => [...registros, { nome: "versao_futura", estado: "concluida" }] }), /incompatíveis/);
    await assert.rejects(iniciarServidor({ listen: () => assert.fail("Não deve abrir HTTP com esquema inválido.") },
        { authenticate: async () => {} }, 0, async () => { throw new Error("Esquema incompleto"); }), /Esquema incompleto/);
});
