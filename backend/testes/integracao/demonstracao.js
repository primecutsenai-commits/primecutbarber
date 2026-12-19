import { test } from "node:test";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { prepararTeste } from "../apoio/contexto.js";
import { contasDemonstracao, criarDemonstracao } from "../../src/servicos/demonstracao.js";

test("demonstração cria dados coerentes, permite login e preserva alterações ao repetir", async () => {
    const contexto = await prepararTeste();
    const contas = contasDemonstracao.map((conta) => ({ ...conta, senha: `Teste9!${randomBytes(12).toString("hex")}` }));
    try {
        await assert.rejects(criarDemonstracao(contexto, contas, "production"), /desenvolvimento ou testes/);
        assert.equal(await contexto.modelos.Barbearia.count({ where: { slug: "primecut-demonstracao" } }), 0);
        const resultado = await criarDemonstracao(contexto, contas, "test");
        contexto.empresas.push(resultado.barbeariaId);
        contexto.planosExtras.push(resultado.planoId);
        const administrador = await contexto.modelos.Usuario.findOne({ where: { email: contas[0].email } });
        contexto.usuariosExtras.push(administrador.id);
        const where = { barbeariaId: resultado.barbeariaId };
        assert.equal(await contexto.modelos.Cliente.count({ where }), 8);
        assert.equal(await contexto.modelos.Barbeiro.count({ where }), 2);
        assert.equal(await contexto.modelos.Servico.count({ where }), 4);
        assert.equal(await contexto.modelos.Agendamento.count({ where }), 16);
        assert.equal(await contexto.modelos.Pagamento.count({ where }), 8);
        assert.equal(await contexto.modelos.Comissao.count({ where }), 8);
        assert.equal(await contexto.modelos.Despesa.count({ where }), 2);
        for (const conta of contas) {
            const acesso = await contexto.requisitar("/autenticacao/login", { metodo: "POST", corpo: { email: conta.email, senha: conta.senha } });
            assert.equal(acesso.status, 200);
            assert.equal(acesso.dados.usuario.perfil, conta.perfil);
            assert.equal(acesso.dados.usuario.senhaHash, undefined);
        }
        const publico = await contexto.requisitar(`/publico/${resultado.slug}`);
        assert.equal(publico.status, 200);
        assert.match(publico.dados.descricao, /fictícia/);
        const profissionais = await contexto.modelos.Barbeiro.findAll({ where });
        for (const profissional of profissionais) {
            const reservas = await contexto.modelos.Agendamento.findAll({ where: { ...where, barbeiroId: profissional.id, status: ["pendente", "confirmado", "concluido"] }, order: [["inicio", "ASC"]] });
            for (let indice = 1; indice < reservas.length; indice += 1) assert.ok(reservas[indice].inicio >= reservas[indice - 1].fim);
        }
        await contexto.modelos.Barbearia.update({ nome: "Nome alterado pelo usuário" }, { where: { id: resultado.barbeariaId } });
        const repeticao = await criarDemonstracao(contexto, contas, "test");
        assert.equal(repeticao.criada, false);
        assert.equal(await contexto.modelos.Agendamento.count({ where }), 16);
        assert.equal((await contexto.modelos.Barbearia.findByPk(resultado.barbeariaId)).nome, "Nome alterado pelo usuário");
        assert.equal((await contexto.modelos.Usuario.findByPk(administrador.id)).senhaHash, administrador.senhaHash);
    } finally { await contexto.encerrar(); }
});
