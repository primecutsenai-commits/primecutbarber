import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { carregarAmbiente, obterConfiguracaoBancoTeste } from "../../src/configuracoes/ambiente.js";
import { criarConexaoBanco } from "../../src/configuracoes/banco.js";
import { criarModelos } from "../../src/modelos/index.js";
import { executarMigracoes } from "../../src/servicos/migracoes.js";

test("as migrações são idempotentes e o banco rejeita vínculos entre empresas", async () => {
    carregarAmbiente();
    const banco = criarConexaoBanco(obterConfiguracaoBancoTeste());
    let transacao;

    try {
        await executarMigracoes(banco);
        await executarMigracoes(banco);
        const modelos = criarModelos(banco);
        transacao = await banco.transaction();
        const opcoes = { transaction: transacao };
        const primeira = await modelos.Barbearia.create({ nome: "Teste esquema A", slug: randomUUID() }, opcoes);
        const segunda = await modelos.Barbearia.create({ nome: "Teste esquema B", slug: randomUUID() }, opcoes);
        const barbeiro = await modelos.Barbeiro.create({ barbeariaId: primeira.id, nome: "Profissional" }, opcoes);
        const servico = await modelos.Servico.create({ barbeariaId: segunda.id, nome: "Corte", preco: "25.00", duracao: 30 }, opcoes);

        await assert.rejects(modelos.BarbeiroServico.create({
            barbeariaId: primeira.id, barbeiroId: barbeiro.id, servicoId: servico.id
        }, opcoes), { name: "SequelizeForeignKeyConstraintError" });

        await assert.rejects(modelos.Servico.create({
            barbeariaId: primeira.id, nome: "Inválido", preco: "-1.00", duracao: 30
        }, opcoes));
        assert.equal(await modelos.Plano.count(), 3);
    } finally {
        if (transacao) await transacao.rollback();
        await banco.close();
    }
});
