import { solicitar } from "./api.js";
import { elemento, moeda, selo, dataFormatada, mostrarMensagem, confirmar, link } from "./interface.js";
import { partesNoFuso, instanteNoFuso } from "./datas.js";
import { iniciarPainel, cartao, campo, selecao, tabela, paginar, aoEnviar, botaoAcao, dialogoFormulario, caixasSelecao } from "./componentes.js";

const contexto = await iniciarPainel("Administração da plataforma", ["administrador_plataforma"], "Gerencie empresas, planos e períodos de acesso ao PrimeCut.");
const recursos = [["agenda", "Agenda"], ["clientes", "Clientes"], ["financeiro", "Financeiro"], ["relatorios", "Relatórios"]];

if (contexto) {
    const { conteudo, mensagem } = contexto;
    const empresas = cartao("Barbearias");
    const filtros = elemento("form", "filtros");
    filtros.method = "post";
    filtros.append(campo("busca", "Pesquisar barbearia", "search", { maxLength: 100 }),
        selecao("ativo", "Situação da empresa", [["", "Todas"], ["true", "Ativas"], ["false", "Inativas"]]));
    const buscar = elemento("button", "botao botao-secundario", "Pesquisar");
    buscar.type = "submit";
    filtros.append(buscar);
    const listaEmpresas = elemento("div");
    const paginas = elemento("div", "paginacao");
    empresas.append(filtros, listaEmpresas, paginas);
    const catalogo = cartao("Planos", "espaco-acima");
    const listaPlanos = elemento("div");
    catalogo.append(elemento("p", "nota", "Alterações de valores e recursos afetam as assinaturas vinculadas. Nenhuma ação realiza cobrança ou transferência de dinheiro."),
        botaoAcao("Novo plano", () => editarPlano(), mensagem, "botao botao-primario"),
        botaoAcao("Atualizar planos", carregarPlanos, mensagem), listaPlanos);
    conteudo.append(empresas, catalogo);
    let paginaAtual = 1;
    let planos = [];

    async function carregarEmpresas(pagina = 1) {
        const parametros = new URLSearchParams({ pagina, limite: 20 });
        for (const nome of ["busca", "ativo"]) if (filtros.elements[nome].value) parametros.set(nome, filtros.elements[nome].value);
        const resultado = await solicitar(`/plataforma/barbearias?${parametros}`);
        paginaAtual = pagina;
        tabela(listaEmpresas, ["Barbearia", "Situação", "Plano", "Assinatura", "Vencimento", "Ações"], resultado.dados.map((empresa) => {
            const assinatura = empresa.Assinatura;
            const acoes = elemento("div", "acoes-linha");
            acoes.append(botaoAcao("Detalhes e assinatura", () => editarAssinatura(empresa.id), mensagem),
                botaoAcao(empresa.ativo ? "Desativar empresa" : "Reativar empresa", () => alterarAtivacao(empresa), mensagem));
            return [empresa.nome, empresa.ativo ? "Ativa" : "Inativa", assinatura?.Plano?.nome ?? "Sem plano",
                assinatura ? selo(assinatura.status) : "Sem assinatura",
                dataFormatada(assinatura?.vencimento, empresa.fusoHorario), acoes];
        }));
        paginar(paginas, resultado, carregarEmpresas, mensagem);
    }

    async function alterarAtivacao(empresa) {
        const descricao = empresa.ativo
            ? `${empresa.nome}: o acesso da equipe e o agendamento público serão interrompidos. As sessões atuais serão encerradas.`
            : `${empresa.nome}: o acesso será restabelecido conforme a validade da assinatura. A equipe precisará entrar novamente.`;
        if (!await confirmar("Alterar situação da barbearia?", descricao)) return;
        await solicitar(`/plataforma/barbearias/${empresa.id}`, { metodo: "PUT", dados: { ativo: !empresa.ativo } });
        mostrarMensagem(mensagem, "Situação da barbearia atualizada.", "sucesso");
        await carregarEmpresas(paginaAtual);
    }

    async function editarAssinatura(id) {
        const [empresa, catalogoAtual] = await Promise.all([
            solicitar(`/plataforma/barbearias/${id}`), solicitar("/plataforma/planos")
        ]);
        const assinatura = empresa.Assinatura;
        const janela = dialogoFormulario(empresa.nome);
        const { formulario, dialogo, salvar } = janela;
        formulario.append(elemento("p", "nota", `Identificador: ${empresa.slug}. Contato: ${empresa.telefone ?? "Não informado"}.`),
            link("Abrir página pública", `/agendamento/?barbearia=${encodeURIComponent(empresa.slug)}`, "link-texto"));
        if (!assinatura) {
            formulario.append(elemento("p", "mensagem", "Esta empresa não possui assinatura. Verifique a integridade do cadastro."));
            dialogo.showModal();
            return;
        }
        const opcoes = catalogoAtual.filter((plano) => plano.ativo || plano.id === assinatura.planoId);
        formulario.append(
            selecao("planoId", "Plano contratado", opcoes.map((plano) => [plano.id, `${plano.nome}${plano.ativo ? "" : " (inativo para novos cadastros)"}`]), assinatura.planoId),
            selecao("status", "Situação da assinatura", [["teste", "Em teste"], ["ativa", "Ativa"], ["suspensa", "Suspensa"], ["cancelada", "Cancelada"]], assinatura.status),
            elemento("p", "nota", `Datas no fuso da empresa: ${empresa.fusoHorario}. Assinaturas ativas ou em teste precisam estar vigentes. Reduzir o plano exige respeitar o limite de profissionais.`),
            campo("inicio", "Início do período", "datetime-local", { required: true, value: partesNoFuso(new Date(assinatura.inicio), empresa.fusoHorario) }),
            campo("vencimento", "Vencimento", "datetime-local", { required: true, value: partesNoFuso(new Date(assinatura.vencimento), empresa.fusoHorario) }),
            salvar
        );
        aoEnviar(formulario, async () => {
            const dados = {
                status: formulario.elements.status.value,
                inicio: instanteNoFuso(formulario.elements.inicio.value, empresa.fusoHorario),
                vencimento: instanteNoFuso(formulario.elements.vencimento.value, empresa.fusoHorario)
            };
            const planoId = Number(formulario.elements.planoId.value);
            // Planos antigos inativos permanecem contratados; só enviamos uma troca efetiva.
            if (planoId !== assinatura.planoId) dados.planoId = planoId;
            if (dados.vencimento <= dados.inicio) throw new Error("O vencimento deve ocorrer após o início.");
            await solicitar(`/plataforma/barbearias/${id}/assinatura`, { metodo: "PUT", dados });
            dialogo.close();
            mostrarMensagem(mensagem, "Assinatura atualizada.", "sucesso");
            try { await carregarEmpresas(paginaAtual); } catch (erro) { mostrarMensagem(mensagem, erro.message); }
        }, janela.mensagem, salvar);
        dialogo.showModal();
    }

    async function carregarPlanos() {
        planos = await solicitar("/plataforma/planos");
        tabela(listaPlanos, ["Plano", "Mensalidade", "Profissionais", "Teste", "Recursos", "Situação", "Ações"], planos.map((plano) => {
            const acoes = elemento("div", "acoes-linha");
            acoes.append(botaoAcao("Editar plano", () => editarPlano(plano), mensagem),
                botaoAcao(plano.ativo ? "Desativar plano" : "Reativar plano", async () => {
                    if (!await confirmar("Alterar disponibilidade do plano?", `${plano.nome}. Assinaturas existentes serão preservadas; a disponibilidade para novos cadastros será alterada.`)) return;
                    await solicitar(`/plataforma/planos/${plano.id}`, { metodo: "PUT", dados: { ativo: !plano.ativo } });
                    await carregarPlanos();
                }, mensagem));
            return [plano.nome, moeda(plano.valorMensal), plano.limiteProfissionais, `${plano.diasTeste} dias`,
                plano.funcionalidades.map((nome) => recursos.find(([chave]) => chave === nome)?.[1] ?? nome).join(", "),
                plano.ativo ? "Ativo" : "Inativo", acoes];
        }));
    }

    function editarPlano(plano = {}) {
        const janela = dialogoFormulario(plano.id ? "Editar plano" : "Novo plano");
        const { formulario, dialogo, salvar } = janela;
        formulario.append(
            campo("nomePlano", "Nome do plano", "text", { required: true, minLength: 3, maxLength: 60, value: plano.nome ?? "" }),
            campo("valorMensal", "Mensalidade (R$)", "text", { required: true, inputMode: "decimal", maxLength: 13, pattern: "[0-9]+([.,][0-9]{1,2})?", value: plano.valorMensal ?? "0.00" }),
            campo("limiteProfissionais", "Limite de profissionais ativos", "number", { required: true, min: 1, max: 500, step: 1, value: plano.limiteProfissionais ?? 1 }),
            campo("diasTeste", "Dias de teste", "number", { required: true, min: 0, max: 90, step: 1, value: plano.diasTeste ?? 14 }),
            caixasSelecao("funcionalidades", "Funcionalidades", recursos, plano.funcionalidades ?? ["agenda", "clientes"]),
            elemento("p", "nota", "Agenda e clientes são obrigatórios. Relatórios também exigem financeiro. Ao editar um plano, os novos valores e recursos valem para todas as empresas vinculadas."),
            salvar
        );
        aoEnviar(formulario, async () => {
            const dados = {
                nome: formulario.elements.nomePlano.value,
                valorMensal: formulario.elements.valorMensal.value.replace(",", "."),
                limiteProfissionais: Number(formulario.elements.limiteProfissionais.value),
                diasTeste: Number(formulario.elements.diasTeste.value),
                funcionalidades: new FormData(formulario).getAll("funcionalidades")
            };
            await solicitar(plano.id ? `/plataforma/planos/${plano.id}` : "/plataforma/planos", { metodo: plano.id ? "PUT" : "POST", dados });
            dialogo.close();
            mostrarMensagem(mensagem, "Plano salvo.", "sucesso");
            try { await Promise.all([carregarPlanos(), carregarEmpresas(paginaAtual)]); } catch (erro) { mostrarMensagem(mensagem, erro.message); }
        }, janela.mensagem, salvar);
        dialogo.showModal();
    }

    aoEnviar(filtros, () => carregarEmpresas(), mensagem, buscar);
    try { await Promise.all([carregarEmpresas(), carregarPlanos()]); } catch (erro) { mostrarMensagem(mensagem, erro.message); }
}
