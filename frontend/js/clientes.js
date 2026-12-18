import { solicitar } from "./api.js";
import { elemento, mostrarMensagem, confirmar, dataFormatada, selo } from "./interface.js";
import { iniciarPainel, atendimento, campo, selecao, tabela, cartao, paginar, dialogoFormulario, aoEnviar, botaoAcao } from "./componentes.js";

const contexto = await iniciarPainel("Clientes", atendimento, "Cadastre seus clientes e acompanhe o histórico de atendimento.");
if (contexto) {
    const { conteudo, mensagem, barbearia } = contexto;
    const filtros = elemento("form", "filtros"); filtros.method = "post";
    filtros.append(campo("busca", "Pesquisar nome, telefone ou e-mail", "search", { maxLength: 100 }), selecao("ativo", "Situação", [["true", "Ativos"], ["false", "Inativos"], ["", "Todos"]], "true"));
    const pesquisar = elemento("button", "botao botao-secundario", "Pesquisar"); pesquisar.type = "submit"; filtros.append(pesquisar);
    const novo = botaoAcao("Novo cliente", () => editar(), mensagem, "botao botao-primario");
    const barra = elemento("div", "barra-acoes"); barra.append(novo);
    const lista = cartao("Clientes cadastrados"); const dados = elemento("div"); const paginas = elemento("div", "paginacao"); lista.append(dados, paginas);
    conteudo.append(barra, filtros, lista);
    let paginaAtual = 1;
    let consulta = 0;

    async function carregar(pagina = 1) {
        const atual = ++consulta;
        const parametros = new URLSearchParams({ pagina, limite: 20 });
        for (const nome of ["busca", "ativo"]) if (filtros.elements[nome].value) parametros.set(nome, filtros.elements[nome].value);
        const resultado = await solicitar(`/clientes?${parametros}`);
        if (atual !== consulta) return;
        paginaAtual = pagina;
        tabela(dados, ["Nome", "Telefone", "E-mail", "Situação", "Ações"], resultado.dados.map((cliente) => {
            const acoes = elemento("div", "acoes-linha");
            acoes.append(botaoAcao("Editar", () => editar(cliente), mensagem), botaoAcao("Histórico", () => historico(cliente.id), mensagem),
                botaoAcao(cliente.ativo ? "Desativar" : "Reativar", async () => {
                    if (!await confirmar(cliente.ativo ? "Desativar cliente?" : "Reativar cliente?", `Cliente: ${cliente.nome}. O histórico será preservado.`)) return;
                    await solicitar(`/clientes/${cliente.id}`, { metodo: "PUT", dados: { ativo: !cliente.ativo } });
                    await carregar(paginaAtual);
                }, mensagem));
            return [cliente.nome, cliente.telefone, cliente.email, cliente.ativo ? "Ativo" : "Inativo", acoes];
        }));
        paginar(paginas, resultado, carregar, mensagem);
    }

    function editar(cliente = {}) {
        const janela = dialogoFormulario(cliente.id ? "Editar cliente" : "Novo cliente");
        const { formulario, dialogo, salvar } = janela;
        formulario.append(campo("nome", "Nome", "text", { required: true, maxLength: 150, value: cliente.nome ?? "", autoComplete: "name" }),
            campo("telefone", "Telefone com DDD", "tel", { required: true, maxLength: 25, value: cliente.telefone ?? "", autoComplete: "tel" }),
            campo("email", "E-mail (opcional)", "email", { maxLength: 150, value: cliente.email ?? "", autoComplete: "email" }),
            campo("observacoes", "Observações", "textarea", { maxLength: 2000, value: cliente.observacoes ?? "" }), salvar);
        aoEnviar(formulario, async () => {
            await solicitar(cliente.id ? `/clientes/${cliente.id}` : "/clientes", { metodo: cliente.id ? "PUT" : "POST", dados: {
                nome: formulario.elements.nome.value, telefone: formulario.elements.telefone.value,
                email: formulario.elements.email.value, observacoes: formulario.elements.observacoes.value
            } });
            dialogo.close(); mostrarMensagem(mensagem, "Cliente salvo.", "sucesso");
            try { await carregar(paginaAtual); } catch (erro) { mostrarMensagem(mensagem, erro.message); }
        }, janela.mensagem, salvar);
        dialogo.showModal();
    }

    async function historico(id) {
        const cliente = await solicitar(`/clientes/${id}`);
        const janela = dialogoFormulario(`Histórico de ${cliente.nome}`);
        janela.formulario.remove();
        const indicadores = cliente.indicadores;
        janela.dialogo.append(elemento("p", "", `${indicadores.atendimentosConcluidos} atendimentos concluídos · ${indicadores.atendimentosUltimos30Dias} nos últimos 30 dias`),
            elemento("p", "nota", `Último atendimento: ${dataFormatada(indicadores.ultimoAtendimento, barbearia.fusoHorario)} · Média entre visitas: ${indicadores.mediaDiasEntreVisitas ?? "—"} dias`));
        const registros = elemento("div"); const paginas = elemento("div", "paginacao"); janela.dialogo.append(registros, paginas);
        async function consultar(pagina = 1) {
            const resultado = await solicitar(`/clientes/${id}/historico?pagina=${pagina}&limite=10`);
            tabela(registros, ["Reserva", "Data", "Situação"], resultado.dados.map((item) => [`#${item.id}`, dataFormatada(item.inicio, barbearia.fusoHorario), selo(item.status)]));
            paginar(paginas, resultado, consultar, janela.mensagem);
        }
        janela.dialogo.showModal();
        try { await consultar(); } catch (erro) { mostrarMensagem(janela.mensagem, erro.message); }
    }
    aoEnviar(filtros, () => carregar(), mensagem, pesquisar);
    try { await carregar(); } catch (erro) { mostrarMensagem(mensagem, erro.message); }
}
