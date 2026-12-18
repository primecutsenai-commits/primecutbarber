import { describe, test, before, after } from "node:test";
import assert from "node:assert/strict";
import { prepararInterface } from "../apoio/contexto.js";
import { solicitar } from "../../js/api.js";

describe("operações do painel pelo cliente Fetch e proxy", () => {
    let contexto;
    before(async () => { contexto = await prepararInterface(); });
    after(async () => { if (contexto) await contexto.encerrarInterface(); });

    test("cliente é cadastrado, pesquisado, alterado e desativado preservando histórico", async () => {
        const cliente = await solicitar("/clientes", { metodo: "POST", dados: { nome: "Cliente da interface", telefone: "11988887777", email: "cliente@exemplo.com", observacoes: "Preferência de corte" } });
        const encontrados = await solicitar("/clientes?busca=Cliente&ativo=true&pagina=1&limite=20");
        assert.equal(encontrados.dados[0].id, cliente.id);
        await solicitar(`/clientes/${cliente.id}`, { metodo: "PUT", dados: { nome: "Cliente atualizado", ativo: false } });
        const salvo = await solicitar(`/clientes/${cliente.id}`);
        assert.equal(salvo.nome, "Cliente atualizado"); assert.equal(salvo.ativo, false);
        assert.equal(salvo.indicadores.atendimentosConcluidos, 0);
        assert.equal((await solicitar(`/clientes/${cliente.id}/historico?pagina=1&limite=10`)).total, 0);
    });
});
