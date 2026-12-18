import { solicitar } from "./api.js";
import { elemento, mostrarMensagem, moeda, confirmar } from "./interface.js";
import { iniciarPainel, gestao, campo, selecao, tabela, cartao, paginar, dialogoFormulario, aoEnviar, botaoAcao } from "./componentes.js";

const contexto = await iniciarPainel("Serviços", undefined, "Defina preços e durações para organizar seus atendimentos.");
if (contexto) {
    const { conteudo, mensagem, usuario } = contexto;
    const podeEditar = gestao.includes(usuario.perfil);
    const filtros = elemento("form", "filtros"); filtros.method = "post";
    filtros.append(campo("busca", "Pesquisar serviço", "search", { maxLength: 100 }), selecao("ativo", "Situação", [["true", "Ativos"], ["false", "Inativos"], ["", "Todos"]], "true"));
    const pesquisar = elemento("button", "botao botao-secundario", "Pesquisar"); pesquisar.type = "submit"; filtros.append(pesquisar);
    if (podeEditar) conteudo.append(botaoAcao("Novo serviço", () => editar(), mensagem, "botao botao-primario"));
    const lista = cartao("Catálogo de serviços", "espaco-acima"); const dados = elemento("div"); const paginas = elemento("div", "paginacao"); lista.append(dados, paginas);
    conteudo.append(filtros, lista);
    let paginaAtual = 1; let consulta = 0;
    async function carregar(pagina = 1) {
        const atual = ++consulta; const parametros = new URLSearchParams({ pagina, limite: 20 });
        for (const nome of ["busca", "ativo"]) if (filtros.elements[nome].value) parametros.set(nome, filtros.elements[nome].value);
        const resultado = await solicitar(`/servicos?${parametros}`); if (atual !== consulta) return; paginaAtual = pagina;
        tabela(dados, ["Serviço", "Descrição", "Preço", "Duração", "Situação", "Ações"], resultado.dados.map((servico) => {
            const acoes = elemento("div", "acoes-linha");
            if (podeEditar) acoes.append(botaoAcao("Editar", () => editar(servico), mensagem), botaoAcao(servico.ativo ? "Desativar" : "Reativar", async () => {
                if (!await confirmar("Alterar disponibilidade do serviço?", `${servico.nome}. Agendamentos anteriores mantêm seus preços e durações.`)) return;
                await solicitar(`/servicos/${servico.id}`, { metodo: "PUT", dados: { ativo: !servico.ativo } }); await carregar(paginaAtual);
            }, mensagem));
            return [servico.nome, servico.descricao, moeda(servico.preco), `${servico.duracao} min`, servico.ativo ? "Ativo" : "Inativo", acoes];
        }));
        paginar(paginas, resultado, carregar, mensagem);
    }
    function editar(servico = {}) {
        const janela = dialogoFormulario(servico.id ? "Editar serviço" : "Novo serviço");
        const { formulario, dialogo, salvar } = janela;
        formulario.append(campo("nome", "Nome", "text", { required: true, maxLength: 150, value: servico.nome ?? "" }),
            campo("descricao", "Descrição", "textarea", { maxLength: 2000, value: servico.descricao ?? "" }),
            campo("preco", "Preço (R$)", "number", { required: true, min: "0", max: "99999999.99", step: ".01", value: servico.preco ?? "" }),
            campo("duracao", "Duração em minutos", "number", { required: true, min: "5", max: "720", step: "1", value: servico.duracao ?? 30 }), salvar);
        aoEnviar(formulario, async () => {
            await solicitar(servico.id ? `/servicos/${servico.id}` : "/servicos", { metodo: servico.id ? "PUT" : "POST", dados: {
                nome: formulario.elements.nome.value, descricao: formulario.elements.descricao.value,
                preco: formulario.elements.preco.value, duracao: Number(formulario.elements.duracao.value)
            } });
            dialogo.close(); mostrarMensagem(mensagem, "Serviço salvo.", "sucesso");
            try { await carregar(paginaAtual); } catch (erro) { mostrarMensagem(mensagem, erro.message); }
        }, janela.mensagem, salvar);
        dialogo.showModal();
    }
    aoEnviar(filtros, () => carregar(), mensagem, pesquisar);
    try { await carregar(); } catch (erro) { mostrarMensagem(mensagem, erro.message); }
}
