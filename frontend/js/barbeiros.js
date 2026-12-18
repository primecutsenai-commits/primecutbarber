import { solicitar, listarTodos } from "./api.js";
import { elemento, mostrarMensagem, confirmar, dataFormatada, moeda, selo } from "./interface.js";
import { iniciarPainel, gestao, campo, selecao, tabela, cartao, paginar, dialogoFormulario, aoEnviar, botaoAcao, caixasSelecao } from "./componentes.js";

const contexto = await iniciarPainel("Profissionais", undefined, "Organize sua equipe, os serviços realizados e as comissões.");
if (contexto) {
    const { conteudo, mensagem, usuario, barbearia } = contexto; const podeEditar = gestao.includes(usuario.perfil);
    const filtros = elemento("form", "filtros"); filtros.method = "post";
    filtros.append(campo("busca", "Pesquisar profissional", "search", { maxLength: 100 }), selecao("ativo", "Situação", [["true", "Ativos"], ["false", "Inativos"], ["", "Todos"]], "true"));
    const pesquisar = elemento("button", "botao botao-secundario", "Pesquisar"); pesquisar.type = "submit"; filtros.append(pesquisar);
    if (podeEditar) conteudo.append(botaoAcao("Novo profissional", () => editar(), mensagem, "botao botao-primario"));
    const lista = cartao("Equipe", "espaco-acima"); const dados = elemento("div"); const paginas = elemento("div", "paginacao"); lista.append(dados, paginas); conteudo.append(filtros, lista);
    let paginaAtual = 1; let consulta = 0;
    async function carregar(pagina = 1) {
        const atual = ++consulta; const parametros = new URLSearchParams({ pagina, limite: 20 });
        for (const nome of ["busca", "ativo"]) if (filtros.elements[nome].value) parametros.set(nome, filtros.elements[nome].value);
        const resultado = await solicitar(`/barbeiros?${parametros}`); if (atual !== consulta) return; paginaAtual = pagina;
        tabela(dados, ["Profissional", "Especialidades", "Comissão", "Situação", "Ações"], resultado.dados.map((profissional) => {
            const acoes = elemento("div", "acoes-linha");
            if (podeEditar) acoes.append(botaoAcao("Editar", () => editar(profissional.id), mensagem), botaoAcao(profissional.ativo ? "Desativar" : "Reativar", async () => {
                if (!await confirmar("Alterar disponibilidade do profissional?", `${profissional.nome}. Para desativar, reagende ou cancele as reservas futuras ativas.`)) return;
                await solicitar(`/barbeiros/${profissional.id}`, { metodo: "PUT", dados: { ativo: !profissional.ativo } }); await carregar(paginaAtual);
            }, mensagem));
            acoes.append(botaoAcao("Histórico", () => historico(profissional), mensagem));
            return [profissional.nome, profissional.especialidades, `${profissional.percentualComissao}%`, profissional.ativo ? "Ativo" : "Inativo", acoes];
        })); paginar(paginas, resultado, carregar, mensagem);
    }

    async function editar(id) {
        const [profissional, servicos, usuarios] = await Promise.all([
            id ? solicitar(`/barbeiros/${id}`) : Promise.resolve({}), listarTodos("/servicos", { ativo: true }),
            usuario.perfil === "proprietario" ? listarTodos("/usuarios", { ativo: true }) : Promise.resolve([])
        ]);
        const janela = dialogoFormulario(id ? "Editar profissional" : "Novo profissional"); const { formulario, dialogo, salvar } = janela;
        formulario.append(campo("nome", "Nome", "text", { required: true, maxLength: 150, value: profissional.nome ?? "" }),
            campo("foto", "Endereço HTTPS da foto (opcional)", "url", { maxLength: 500, pattern: "https://.*", value: profissional.foto ?? "" }),
            campo("especialidades", "Especialidades", "textarea", { maxLength: 500, value: profissional.especialidades ?? "" }),
            campo("percentualComissao", "Comissão (%)", "number", { required: true, min: "0", max: "100", step: ".01", value: profissional.percentualComissao ?? "0" }));
        if (usuario.perfil === "proprietario") {
            const opcoes = [["", "Sem conta vinculada"], ...usuarios.filter((conta) => conta.perfil === "barbeiro").map((conta) => [conta.id, `${conta.nome} · ${conta.email}`])];
            if (profissional.usuarioId && !opcoes.some(([chave]) => String(chave) === String(profissional.usuarioId))) opcoes.push([profissional.usuarioId, `Conta vinculada #${profissional.usuarioId} (inativa)`]);
            formulario.append(selecao("usuarioId", "Conta de acesso", opcoes, profissional.usuarioId ?? ""));
        }
        formulario.append(caixasSelecao("servicos", "Serviços habilitados", servicos.map((servico) => [servico.id, `${servico.nome} · ${moeda(servico.preco)}`]), profissional.servicos),
            elemento("p", "nota", "Selecione os serviços ativos realizados por este profissional. Serviços inativos não serão mantidos na habilitação."), salvar);
        aoEnviar(formulario, async () => {
            const dados = { nome: formulario.elements.nome.value, foto: formulario.elements.foto.value, especialidades: formulario.elements.especialidades.value,
                percentualComissao: formulario.elements.percentualComissao.value, servicos: new FormData(formulario).getAll("servicos").map(Number) };
            const conta = formulario.elements.usuarioId;
            if (conta && String(profissional.usuarioId ?? "") !== conta.value) dados.usuarioId = conta.value ? Number(conta.value) : null;
            await solicitar(id ? `/barbeiros/${id}` : "/barbeiros", { metodo: id ? "PUT" : "POST", dados });
            dialogo.close(); mostrarMensagem(mensagem, "Profissional salvo.", "sucesso");
            try { await carregar(paginaAtual); } catch (erro) { mostrarMensagem(mensagem, erro.message); }
        }, janela.mensagem, salvar); dialogo.showModal();
    }

    async function historico(profissional) {
        const janela = dialogoFormulario(`Atendimentos de ${profissional.nome}`); janela.formulario.remove();
        const registros = elemento("div"); const paginas = elemento("div", "paginacao"); janela.dialogo.append(registros, paginas); janela.dialogo.showModal();
        async function consultar(pagina = 1) {
            const resultado = await solicitar(`/barbeiros/${profissional.id}/historico?pagina=${pagina}&limite=10`);
            tabela(registros, ["Reserva", "Data", "Situação", "Total"], resultado.dados.map((item) => [`#${item.id}`, dataFormatada(item.inicio, barbearia.fusoHorario), selo(item.status), moeda(item.precoTotal)]));
            paginar(paginas, resultado, consultar, janela.mensagem);
        }
        try { await consultar(); } catch (erro) { mostrarMensagem(janela.mensagem, erro.message); }
    }
    aoEnviar(filtros, () => carregar(), mensagem, pesquisar);
    try { await carregar(); } catch (erro) { mostrarMensagem(mensagem, erro.message); }
}
