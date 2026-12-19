import { solicitar } from "./api.js";
import { elemento, mostrarMensagem, confirmar, nomesPerfis, carregando, link } from "./interface.js";
import { validarNovaSenha } from "./validacoes.js";
import { iniciarPainel, gestao, campo, selecao, cartao, tabela, paginar, aoEnviar, botaoAcao, dialogoFormulario } from "./componentes.js";

const contexto = await iniciarPainel("Configurações", gestao, "Personalize sua barbearia e organize o acesso da equipe.");
if (contexto) {
    const { conteudo, mensagem, usuario, barbearia } = contexto;
    const empresa = cartao("Dados e personalização da barbearia");
    const paginaPublica = link("Abrir página pública de agendamento", `/agendamento/?barbearia=${encodeURIComponent(barbearia.slug)}`, "link-texto");
    paginaPublica.target = "_blank";
    paginaPublica.rel = "noopener";
    empresa.append(paginaPublica);
    const formulario = elemento("form", "formulario");
    formulario.method = "post";
    formulario.append(campo("nome", "Nome comercial", "text", { required: true, maxLength: 150, value: barbearia.nome }),
        campo("slug", "Identificador público", "text", { required: true, minLength: 3, maxLength: 100, pattern: "[a-z0-9]+(-[a-z0-9]+)*", value: barbearia.slug }),
        elemento("p", "nota", "Ao alterar o identificador público, o endereço usado pelos clientes para agendar também muda."),
        campo("logotipo", "Endereço HTTPS do logotipo", "url", { maxLength: 500, pattern: "https://.*", value: barbearia.logotipo ?? "" }),
        campo("endereco", "Endereço", "textarea", { maxLength: 500, value: barbearia.endereco ?? "" }),
        campo("telefone", "Telefone com DDD", "tel", { maxLength: 25, value: barbearia.telefone ?? "" }), campo("whatsapp", "WhatsApp com DDD", "tel", { maxLength: 25, value: barbearia.whatsapp ?? "" }),
        campo("descricao", "Descrição da barbearia", "textarea", { maxLength: 2000, value: barbearia.descricao ?? "" }));
    const fusos = [["America/Sao_Paulo", "Brasília"], ["America/Manaus", "Manaus"], ["America/Rio_Branco", "Rio Branco"], ["America/Noronha", "Fernando de Noronha"]];
    // Preserva um fuso válido já configurado que não esteja nas opções brasileiras.
    if (!fusos.some(([fuso]) => fuso === barbearia.fusoHorario)) fusos.push([barbearia.fusoHorario, barbearia.fusoHorario]);
    formulario.append(selecao("fusoHorario", "Fuso horário", fusos, barbearia.fusoHorario), campo("corPrimaria", "Cor da página de agendamento", "color", { value: barbearia.corPrimaria }),
        campo("intervaloAgenda", "Intervalo entre opções de horário (minutos)", "number", { required: true, min: "5", max: "60", step: "1", value: barbearia.intervaloAgenda }));
    const salvar = elemento("button", "botao botao-primario", "Salvar configurações"); salvar.type = "submit"; formulario.append(salvar); empresa.append(formulario); conteudo.append(empresa);
    aoEnviar(formulario, async () => {
        const dados = {};
        for (const nome of ["nome", "slug", "logotipo", "endereco", "telefone", "whatsapp", "descricao", "fusoHorario", "corPrimaria"]) dados[nome] = formulario.elements[nome].value;
        dados.intervaloAgenda = Number(formulario.elements.intervaloAgenda.value);
        const resultado = await solicitar("/barbearia", { metodo: "PUT", dados });
        Object.assign(barbearia, resultado);
        paginaPublica.href = `/agendamento/?barbearia=${encodeURIComponent(barbearia.slug)}`;
        document.querySelector(".empresa-menu").textContent = barbearia.nome;
        document.querySelector(".introducao-painel .sobretitulo").textContent = barbearia.nome;
        mostrarMensagem(mensagem, "Configurações salvas.", "sucesso");
    }, mensagem, salvar);

    // O gerente configura a empresa; somente o proprietário administra as contas.
    if (usuario.perfil === "proprietario") {
        const usuarios = cartao("Usuários da equipe", "espaco-acima"); const filtros = elemento("form", "filtros"); filtros.method = "post";
        filtros.append(campo("busca", "Pesquisar nome ou e-mail", "search", { maxLength: 100 }), selecao("ativo", "Situação", [["true", "Ativos"], ["false", "Inativos"], ["", "Todos"]], "true"));
        const buscar = elemento("button", "botao botao-secundario", "Pesquisar"); buscar.type = "submit"; filtros.append(buscar);
        usuarios.append(botaoAcao("Novo usuário", () => editarUsuario(), mensagem, "botao botao-primario"), elemento("p", "nota", "O perfil define as permissões. Para acesso do profissional à própria agenda, vincule sua conta na página Profissionais."), filtros);
        const dadosUsuarios = elemento("div"); const paginas = elemento("div", "paginacao"); usuarios.append(dadosUsuarios, paginas); conteudo.append(usuarios);
        let paginaAtual = 1;
        async function carregarUsuarios(pagina = 1) {
            const parametros = new URLSearchParams({ pagina, limite: 20 });
            for (const nome of ["busca", "ativo"]) if (filtros.elements[nome].value) parametros.set(nome, filtros.elements[nome].value);
            const resultado = await solicitar(`/usuarios?${parametros}`); paginaAtual = pagina;
            tabela(dadosUsuarios, ["Nome", "E-mail", "Perfil", "Situação", "Ações"], resultado.dados.map((conta) => {
                const acoes = elemento("div", "acoes-linha");
                if (conta.perfil !== "proprietario" && conta.id !== usuario.id) {
                    acoes.append(
                        botaoAcao("Editar", () => editarUsuario(conta), mensagem),
                        botaoAcao(conta.ativo ? "Desativar" : "Reativar", () => alterarAcesso(conta), mensagem)
                    );
                }
                return [conta.nome, conta.email, nomesPerfis[conta.perfil], conta.ativo ? "Ativo" : "Inativo", acoes];
            })); paginar(paginas, resultado, carregarUsuarios, mensagem);
        }
        async function alterarAcesso(conta) {
            const confirmado = await confirmar("Alterar acesso do usuário?", `${conta.nome}. A mudança encerra as sessões atuais dessa conta.`);
            if (!confirmado) return;

            await solicitar(`/usuarios/${conta.id}`, { metodo: "PUT", dados: { ativo: !conta.ativo } });
            await carregarUsuarios(paginaAtual);
        }

        function editarUsuario(conta = {}) {
            const janela = dialogoFormulario(conta.id ? "Editar usuário" : "Novo usuário"); const { formulario, dialogo, salvar } = janela;
            formulario.append(campo("nomeUsuario", "Nome", "text", { required: true, maxLength: 150, value: conta.nome ?? "" }), campo("emailUsuario", "E-mail", "email", { required: true, maxLength: 150, value: conta.email ?? "", readOnly: Boolean(conta.id) }),
                selecao("perfil", "Perfil de acesso", [["gerente", "Gerente"], ["recepcionista", "Recepcionista"], ["barbeiro", "Barbeiro"]], conta.perfil ?? "recepcionista"));
            if (conta.id) {
                formulario.append(elemento("p", "nota", "Salvar encerra as sessões atuais dessa conta. O e-mail é alterado pelo próprio usuário em Meu perfil."));
            } else {
                formulario.append(
                    campo("senha", "Senha inicial", "password", { required: true, minLength: 10, autoComplete: "new-password" }),
                    campo("confirmacao", "Confirmar senha inicial", "password", { required: true, minLength: 10, autoComplete: "new-password" }),
                    elemento("p", "nota", "Use pelo menos 10 caracteres, com letras e números, até o limite de 72 bytes.")
                );
            }
            formulario.append(salvar);
            aoEnviar(formulario, async () => {
                const dados = { nome: formulario.elements.nomeUsuario.value, perfil: formulario.elements.perfil.value };
                if (!conta.id) {
                    validarNovaSenha(formulario.elements.senha.value, formulario.elements.confirmacao.value);
                    dados.email = formulario.elements.emailUsuario.value;
                    dados.senha = formulario.elements.senha.value;
                }
                await solicitar(conta.id ? `/usuarios/${conta.id}` : "/usuarios", { metodo: conta.id ? "PUT" : "POST", dados });
                formulario.reset(); dialogo.close(); mostrarMensagem(mensagem, "Usuário salvo.", "sucesso");
                try { await carregarUsuarios(paginaAtual); } catch (erro) { mostrarMensagem(mensagem, erro.message); }
            }, janela.mensagem, salvar); dialogo.showModal();
        }
        aoEnviar(filtros, () => carregarUsuarios(), mensagem, buscar);
        carregando(dadosUsuarios, "Carregando usuários…");
        try {
            await carregarUsuarios();
        } catch (erro) {
            dadosUsuarios.replaceChildren(elemento("p", "estado-vazio", "Não foi possível carregar os usuários. Use Pesquisar para tentar novamente."));
            mostrarMensagem(mensagem, erro.message);
        }
    }
}
