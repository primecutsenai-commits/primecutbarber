import { describe, test, before, after } from "node:test";
import assert from "node:assert/strict";
import { prepararInterface } from "../apoio/contexto.js";
import { solicitar } from "../../js/api.js";
import { dataLocal, somarDias } from "../../js/interface.js";
import { instanteNoFuso } from "../../js/datas.js";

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

    test("serviço preserva decimal, valida duração e pode ser desativado e reativado", async () => {
        const servico = await solicitar("/servicos", { metodo: "POST", dados: { nome: "Corte da interface", preco: "39.90", duracao: 30, descricao: "Corte e acabamento" } });
        assert.equal(servico.preco, "39.90");
        await assert.rejects(solicitar(`/servicos/${servico.id}`, { metodo: "PUT", dados: { duracao: 3 } }), (erro) => erro.status === 400);
        await solicitar(`/servicos/${servico.id}`, { metodo: "PUT", dados: { preco: "42.50", ativo: false } });
        assert.equal((await solicitar("/servicos?ativo=false&busca=Corte")).dados[0].preco, "42.50");
        await solicitar(`/servicos/${servico.id}`, { metodo: "PUT", dados: { ativo: true } });
        assert.equal((await solicitar(`/servicos/${servico.id}`)).ativo, true);
    });

    test("profissional recebe habilitações e comissão e mantém seu histórico", async () => {
        const servico = await solicitar("/servicos", { metodo: "POST", dados: { nome: "Barba", preco: "25.00", duracao: 20 } });
        const profissional = await solicitar("/barbeiros", { metodo: "POST", dados: { nome: "Profissional da interface", percentualComissao: "35.50", especialidades: "Barba", servicos: [servico.id] } });
        const detalhes = await solicitar(`/barbeiros/${profissional.id}`);
        assert.deepEqual(detalhes.servicos, [servico.id]); assert.equal(detalhes.percentualComissao, "35.50");
        await solicitar(`/barbeiros/${profissional.id}`, { metodo: "PUT", dados: { servicos: [], ativo: false } });
        assert.deepEqual((await solicitar(`/barbeiros/${profissional.id}`)).servicos, []);
        assert.equal((await solicitar(`/barbeiros/${profissional.id}/historico?limite=10`)).total, 0);
    });

    test("expediente, horários individuais e bloqueios alteram as vagas no fuso correto", async () => {
        const servico = await solicitar("/servicos", { metodo: "POST", dados: { nome: "Corte para agenda", preco: "30.00", duracao: 30 } });
        const profissional = await solicitar("/barbeiros", { metodo: "POST", dados: { nome: "Profissional da agenda", servicos: [servico.id] } });
        const horarios = Array.from({ length: 7 }, (_, diaSemana) => ({ diaSemana, inicio: "08:00", fim: "18:00" }));
        await solicitar("/horarios-funcionamento", { metodo: "PUT", dados: { horarios } });
        await solicitar(`/barbeiros/${profissional.id}/horarios`, { metodo: "PUT", dados: { horarios } });
        await assert.rejects(solicitar(`/barbeiros/${profissional.id}/horarios`, { metodo: "PUT", dados: { horarios: [{ diaSemana: 1, inicio: "07:00", fim: "19:00" }] } }), (erro) => erro.status === 400);
        const fuso = contexto.conta.barbearia.fusoHorario; const data = somarDias(dataLocal(fuso), 1);
        const bloqueio = await solicitar("/bloqueios-agenda", { metodo: "POST", dados: { barbeiroId: profissional.id,
            inicio: instanteNoFuso(`${data}T10:00`, fuso), fim: instanteNoFuso(`${data}T11:00`, fuso), motivo: "Intervalo" } });
        const consulta = `/disponibilidade?data=${data}&barbeiroId=${profissional.id}&servicos=${servico.id}`;
        const vagas = await solicitar(consulta);
        assert.ok(vagas.horarios.some((item) => item.hora === "09:00"));
        assert.ok(!vagas.horarios.some((item) => item.hora === "10:00"));
        await solicitar(`/bloqueios-agenda/${bloqueio.id}`, { metodo: "DELETE" });
        assert.ok((await solicitar(consulta)).horarios.some((item) => item.hora === "10:00"));
    });
});
