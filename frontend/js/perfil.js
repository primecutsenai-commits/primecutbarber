import { solicitar, limparSessao } from "./api.js";
import { elemento, nomesPerfis, mostrarMensagem } from "./interface.js";
import { validarNovaSenha } from "./validacoes.js";
import { iniciarPainel, cartao, campo, aoEnviar } from "./componentes.js";

const contexto = await iniciarPainel("Meu perfil", ["proprietario", "gerente", "recepcionista", "barbeiro", "administrador_plataforma"], "Atualize seus dados de acesso e sua senha.");
if (contexto) {
    const { usuario, conteudo, mensagem } = contexto;
    const grade = elemento("div", "grade-conta");
    const dados = cartao("Dados da conta"); const formulario = elemento("form", "formulario"); formulario.method = "post";
    formulario.append(elemento("p", "nota", `Perfil: ${nomesPerfis[usuario.perfil]}`), campo("nome", "Nome", "text", { required: true, maxLength: 150, value: usuario.nome, autoComplete: "name" }),
        campo("email", "E-mail", "email", { required: true, maxLength: 150, value: usuario.email, autoComplete: "username" }),
        campo("senhaAtualPerfil", "Senha atual (necessária para alterar o e-mail)", "password", { autoComplete: "current-password" }));
    const salvar = elemento("button", "botao botao-primario", "Salvar dados"); salvar.type = "submit"; formulario.append(salvar); dados.append(formulario);
    formulario.elements.email.addEventListener("input", () => { formulario.elements.senhaAtualPerfil.required = formulario.elements.email.value.trim().toLowerCase() !== usuario.email; });
    aoEnviar(formulario, async () => {
        const envio = { nome: formulario.elements.nome.value };
        if (formulario.elements.email.value.trim().toLowerCase() !== usuario.email) { envio.email = formulario.elements.email.value; envio.senhaAtual = formulario.elements.senhaAtualPerfil.value; }
        const resultado = await solicitar("/autenticacao/perfil", { metodo: "PUT", dados: envio, invalidarSessao: false });
        usuario.nome = resultado.nome; usuario.email = resultado.email; formulario.elements.senhaAtualPerfil.value = ""; formulario.elements.senhaAtualPerfil.required = false;
        document.querySelector(".identidade-painel").textContent = `${usuario.nome} · ${nomesPerfis[usuario.perfil]}`;
        mostrarMensagem(mensagem, "Dados atualizados.", "sucesso");
    }, mensagem, salvar);
    const senha = cartao("Alterar senha"); const formularioSenha = elemento("form", "formulario"); formularioSenha.method = "post";
    formularioSenha.append(campo("senhaAtual", "Senha atual", "password", { required: true, autoComplete: "current-password" }),
        campo("novaSenha", "Nova senha", "password", { required: true, minLength: 10, autoComplete: "new-password" }), campo("confirmacao", "Confirmar nova senha", "password", { required: true, minLength: 10, autoComplete: "new-password" }),
        elemento("p", "nota", "Use pelo menos dez caracteres, com letras e números. Alterar a senha encerra todas as sessões da conta."));
    const alterar = elemento("button", "botao botao-primario", "Alterar senha"); alterar.type = "submit"; formularioSenha.append(alterar); senha.append(formularioSenha);
    aoEnviar(formularioSenha, async () => {
        validarNovaSenha(formularioSenha.elements.novaSenha.value, formularioSenha.elements.confirmacao.value);
        await solicitar("/autenticacao/senha", { metodo: "PUT", invalidarSessao: false, dados: { senhaAtual: formularioSenha.elements.senhaAtual.value, novaSenha: formularioSenha.elements.novaSenha.value } });
        formularioSenha.reset(); limparSessao(); location.replace("/login.html?sessao=renovar");
    }, mensagem, alterar);
    grade.append(dados, senha); conteudo.append(grade);
}
