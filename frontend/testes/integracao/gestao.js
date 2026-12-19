import { describe, test, before, after } from "node:test";
import assert from "node:assert/strict";
import { prepararInterface } from "../apoio/contexto.js";
import { solicitar } from "../../js/api.js";
import { randomUUID } from "node:crypto";
import { dataLocal, somarDias } from "../../js/interface.js";
import { instanteNoFuso } from "../../js/datas.js";

describe("operações do painel pelo cliente Fetch e proxy", () => {
    let contexto;
    before(async () => { contexto = await prepararInterface(); });
    after(async () => { if (contexto) await contexto.encerrarInterface(); });

    function solicitarComo(token, caminho, opcoes = {}) {
        // Mantém a sessão do proprietário enquanto verifica outra conta pelo mesmo proxy.
        return solicitar(caminho, { ...opcoes, autenticar: false, cabecalhos: { Authorization: `Bearer ${token}` } });
    }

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

    test("configurações são persistidas e valores inválidos preservam os dados anteriores", async () => {
        const dados = {
            nome: "Barbearia personalizada", slug: `personalizada-${randomUUID()}`,
            telefone: "11955554444", whatsapp: "11955554444", descricao: "Atendimento com horário marcado",
            endereco: "Endereço de teste", logotipo: "https://exemplo.com/logo.svg",
            corPrimaria: "#805a31", fusoHorario: "America/Manaus", intervaloAgenda: 15
        };
        await solicitar("/barbearia", { metodo: "PUT", dados });
        const empresa = await solicitar("/barbearia");
        for (const [nome, valor] of Object.entries(dados)) assert.equal(empresa[nome], valor, nome);

        for (const invalido of [{ fusoHorario: "Fuso/Inexistente" }, { intervaloAgenda: 1 }, { corPrimaria: "vermelho" }, { logotipo: "http://exemplo.com/logo.svg" }]) {
            await assert.rejects(solicitar("/barbearia", { metodo: "PUT", dados: invalido }), (erro) => erro.status === 400);
        }
        assert.equal((await solicitar("/barbearia")).intervaloAgenda, 15);
    });

    test("usuários permitem edição, desativação e reativação com revogação das sessões", async () => {
        const email = `recepcao-${randomUUID()}@exemplo.com`;
        const senha = "Senha_equipe_123!";
        const conta = await solicitar("/usuarios", { metodo: "POST", dados: { nome: "Recepção", email, senha, perfil: "recepcionista" } });
        assert.equal(conta.senhaHash, undefined);
        const acesso = await solicitar("/autenticacao/login", { metodo: "POST", autenticar: false, dados: { email, senha } });
        await solicitar(`/usuarios/${conta.id}`, { metodo: "PUT", dados: { nome: "Gerência", perfil: "gerente" } });
        await assert.rejects(solicitarComo(acesso.token, "/autenticacao/perfil"), (erro) => erro.status === 401);
        await solicitar(`/usuarios/${conta.id}`, { metodo: "PUT", dados: { ativo: false } });
        const inativos = await solicitar("/usuarios?ativo=false&busca=Gerência");
        assert.equal(inativos.dados[0].id, conta.id); assert.equal(inativos.dados[0].perfil, "gerente");
        await assert.rejects(solicitar("/autenticacao/login", { metodo: "POST", autenticar: false, dados: { email, senha } }), (erro) => erro.status === 401);
        await solicitar(`/usuarios/${conta.id}`, { metodo: "PUT", dados: { ativo: true } });
        assert.equal((await solicitar("/autenticacao/login", { metodo: "POST", autenticar: false, dados: { email, senha } })).usuario.id, conta.id);
        await assert.rejects(solicitar(`/usuarios/${contexto.conta.usuario.id}`, { metodo: "PUT", dados: { perfil: "gerente" } }), (erro) => erro.status === 403);
    });

    test("configurações respeitam os perfis e usuários de outra empresa permanecem isolados", async () => {
        const senha = "Senha_equipe_123!";
        for (const perfil of ["gerente", "recepcionista"]) {
            const email = `${perfil}-${randomUUID()}@exemplo.com`;
            await solicitar("/usuarios", { metodo: "POST", dados: { nome: perfil, email, senha, perfil } });
            const acesso = await solicitar("/autenticacao/login", { metodo: "POST", autenticar: false, dados: { email, senha } });
            const alteracao = solicitarComo(acesso.token, "/barbearia", { metodo: "PUT", dados: { descricao: "Configuração pela gerência" } });
            if (perfil === "gerente") {
                assert.equal((await alteracao).descricao, "Configuração pela gerência");
            } else {
                await assert.rejects(alteracao, (erro) => erro.status === 403);
            }
            await assert.rejects(solicitarComo(acesso.token, "/usuarios"), (erro) => erro.status === 403);
            await assert.rejects(solicitarComo(acesso.token, "/usuarios", {
                metodo: "POST", dados: { nome: "Sem permissão", email: `negado-${randomUUID()}@exemplo.com`, senha, perfil: "barbeiro" }
            }), (erro) => erro.status === 403);
        }

        const identificador = `outra-${randomUUID()}`;
        const planos = await solicitar("/planos", { autenticar: false });
        const outraEmpresa = await solicitar("/autenticacao/cadastro", { metodo: "POST", autenticar: false, dados: {
            barbearia: { nome: "Outra barbearia", slug: identificador },
            proprietario: { nome: "Outro titular", email: `${identificador}@exemplo.com`, senha }, planoId: planos[0].id
        } });
        contexto.empresas.push(outraEmpresa.barbearia.id);
        await assert.rejects(solicitar(`/usuarios/${outraEmpresa.usuario.id}`, { metodo: "PUT", dados: { ativo: false } }), (erro) => erro.status === 404);
        assert.equal((await solicitarComo(outraEmpresa.token, "/autenticacao/perfil")).id, outraEmpresa.usuario.id);
    });
});
