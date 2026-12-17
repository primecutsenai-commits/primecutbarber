import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { prepararTeste } from "../apoio/contexto.js";

test("cadastros isolados, permissões, limites do plano e horários", async (etapa) => {
    const contexto = await prepararTeste();
    const { requisitar, modelos } = contexto;
    try {
        const primeira = await contexto.cadastrar();
        const segunda = await contexto.cadastrar();
        const token = primeira.token;
        let cliente;
        let servico;
        let profissional;

        await etapa.test("cria, pesquisa, edita e desativa clientes sem excluir o registro", async () => {
            const resultado = await requisitar("/clientes", { metodo: "POST", token, corpo: { nome: "Cliente inicial", telefone: "11999990001", observacoes: "Anotação privada" } });
            assert.equal(resultado.status, 201);
            cliente = resultado.dados;
            assert.equal((await requisitar(`/clientes/${cliente.id}`, { metodo: "PUT", token, corpo: { nome: "Cliente atualizado" } })).status, 200);
            const pesquisa = await requisitar("/clientes?busca=atualizado", { token });
            assert.equal(pesquisa.dados.total, 1);
            assert.equal((await requisitar(`/clientes/${cliente.id}`, { metodo: "DELETE", token })).status, 200);
            assert.equal((await modelos.Cliente.findByPk(cliente.id)).ativo, false);
            assert.equal((await requisitar(`/clientes/${cliente.id}`, { metodo: "PUT", token, corpo: { ativo: true } })).status, 200);
        });

        await etapa.test("outra barbearia não lê nem modifica o cliente e não injeta empresa no corpo", async () => {
            for (const metodo of ["GET", "PUT", "DELETE"]) {
                const resultado = await requisitar(`/clientes/${cliente.id}`, { metodo, token: segunda.token, ...(metodo === "PUT" ? { corpo: { nome: "Tentativa" } } : {}) });
                assert.equal(resultado.status, 404);
            }
            assert.equal((await requisitar("/clientes", { token: segunda.token })).dados.total, 0);
            assert.equal((await requisitar("/clientes", { metodo: "POST", token, corpo: { nome: "Inválido", telefone: "11999990002", barbeariaId: segunda.barbearia.id } })).status, 400);
        });

        await etapa.test("preços e durações são validados e serviços não cruzam empresas", async () => {
            assert.equal((await requisitar("/servicos", { metodo: "POST", token, corpo: { nome: "Inválido", preco: "10.999", duracao: 30 } })).status, 400);
            const resultado = await requisitar("/servicos", { metodo: "POST", token, corpo: { nome: "Corte", preco: "35.50", duracao: 30 } });
            assert.equal(resultado.status, 201);
            servico = resultado.dados;
            assert.equal((await requisitar(`/servicos/${servico.id}`, { token: segunda.token })).status, 404);
        });

        await etapa.test("a criação concorrente respeita o limite de profissionais do plano", async () => {
            const plano = await modelos.Plano.findOne({ where: { nome: "Básico" } });
            await modelos.Assinatura.update({ planoId: plano.id }, { where: { barbeariaId: primeira.barbearia.id } });
            const resultados = await Promise.all([1, 2, 3].map((indice) => requisitar("/barbeiros", { metodo: "POST", token,
                corpo: { nome: `Profissional ${indice}`, percentualComissao: "40.00", servicos: [servico.id] } })));
            assert.equal(resultados.filter((resultado) => resultado.status === 201).length, 2);
            assert.equal(resultados.filter((resultado) => resultado.status === 409).length, 1);
            profissional = resultados.find((resultado) => resultado.status === 201).dados;
            const premium = await modelos.Plano.findOne({ where: { nome: "Premium" } });
            await modelos.Assinatura.update({ planoId: premium.id }, { where: { barbeariaId: primeira.barbearia.id } });
            const estranho = await requisitar("/barbeiros", { metodo: "POST", token: segunda.token, corpo: { nome: "Outro", servicos: [servico.id] } });
            assert.equal(estranho.status, 404);
        });

        await etapa.test("recepcionista gerencia clientes e não altera serviços ou usuários", async () => {
            const email = `${randomUUID()}@exemplo.com`;
            const usuario = await requisitar("/usuarios", { metodo: "POST", token, corpo: { nome: "Recepção", email, senha: contexto.senha, perfil: "recepcionista" } });
            assert.equal(usuario.status, 201);
            assert.equal(usuario.dados.senhaHash, undefined);
            const login = await requisitar("/autenticacao/login", { metodo: "POST", corpo: { email, senha: contexto.senha } });
            const acesso = login.dados.token;
            assert.equal((await requisitar("/clientes", { token: acesso })).status, 200);
            assert.equal((await requisitar("/servicos", { metodo: "POST", token: acesso, corpo: { nome: "Proibido", preco: "5.00", duracao: 15 } })).status, 403);
            assert.equal((await requisitar("/usuarios", { token: acesso })).status, 403);
        });

        await etapa.test("intervalos representam pausas e não podem se sobrepor", async () => {
            const horarios = [{ diaSemana: 1, inicio: "09:00", fim: "12:00" }, { diaSemana: 1, inicio: "13:00", fim: "18:00" }];
            assert.equal((await requisitar("/horarios-funcionamento", { metodo: "PUT", token, corpo: { horarios } })).status, 200);
            assert.equal((await requisitar(`/barbeiros/${profissional.id}/horarios`, { metodo: "PUT", token, corpo: { horarios } })).status, 200);
            const invalidos = [...horarios, { diaSemana: 1, inicio: "11:00", fim: "14:00" }];
            assert.equal((await requisitar("/horarios-funcionamento", { metodo: "PUT", token, corpo: { horarios: invalidos } })).status, 400);
            assert.equal((await requisitar(`/barbeiros/${profissional.id}/horarios`, { token: segunda.token })).status, 404);
        });
    } finally { await contexto.encerrar(); }
});
