import { solicitar, guardarSessao, limparSessao } from "./api.js";
import { mostrarMensagem, executarBotao, moeda, elemento } from "./interface.js";

const formulario = document.querySelector("#formulario-acesso");
const mensagem = document.querySelector("#mensagem-acesso");
const pagina = document.body.dataset.pagina;

document.querySelectorAll("[data-mostrar-senha]").forEach((botao) => botao.addEventListener("click", () => {
    const campo = document.getElementById(botao.dataset.mostrarSenha);
    const mostrar = campo.type === "password";
    campo.type = mostrar ? "text" : "password"; botao.setAttribute("aria-label", mostrar ? "Ocultar senha" : "Mostrar senha"); botao.setAttribute("aria-pressed", String(mostrar));
}));

function validarNovaSenha(senha, confirmacao) {
    if (senha !== confirmacao) throw new Error("As senhas precisam ser iguais.");
    if (new TextEncoder().encode(senha).length > 72) throw new Error("A senha deve ter no máximo 72 bytes. Reduza a quantidade de caracteres.");
    if (senha.length < 10 || !/[a-zA-Z]/.test(senha) || !/\d/.test(senha)) throw new Error("Use pelo menos dez caracteres, com letras e números.");
}

if (pagina === "cadastro") {
    const nomeEmpresa = formulario.elements.nomeBarbearia;
    const slug = formulario.elements.slug;
    let slugAlterado = false;
    slug.addEventListener("input", () => { slugAlterado = true; });
    nomeEmpresa.addEventListener("input", () => {
        if (!slugAlterado) slug.value = nomeEmpresa.value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 100).replace(/^-|-$/g, "");
    });
    const selecao = formulario.elements.planoId;
    const enviar = formulario.querySelector('[type="submit"]');
    enviar.disabled = true;
    async function carregarPlanos() {
        enviar.disabled = true;
        selecao.disabled = true;
        mostrarMensagem(mensagem, "");
        document.querySelector("#tentar-planos").hidden = true;
        try {
            const planos = await solicitar("/planos", { autenticar: false });
            selecao.replaceChildren();
            for (const plano of planos) {
                const opcao = elemento("option", "", `${plano.nome} · ${moeda(plano.valorMensal)}/mês${plano.diasTeste ? ` · ${plano.diasTeste} dias de teste` : ""}`);
                opcao.value = plano.id;
                selecao.append(opcao);
            }
            const preferido = new URLSearchParams(location.search).get("plano");
            if (planos.some((plano) => String(plano.id) === preferido)) selecao.value = preferido;
            if (!planos.length) throw new Error("Os planos estão indisponíveis no momento. Tente novamente mais tarde.");
            enviar.disabled = false;
            selecao.disabled = false;
        } catch (erro) {
            mostrarMensagem(mensagem, erro.message);
            document.querySelector("#tentar-planos").hidden = false;
        }
    }
    document.querySelector("#tentar-planos").addEventListener("click", carregarPlanos);
    carregarPlanos();
}

if (pagina === "redefinir") {
    const parametros = new URLSearchParams(location.search);
    const token = parametros.get("token");
    if (token) { formulario.elements.token.value = token; history.replaceState(null, "", location.pathname); }
}

formulario.addEventListener("submit", async (evento) => {
    evento.preventDefault(); mostrarMensagem(mensagem, "");
    const dados = new FormData(formulario);
    await executarBotao(formulario.querySelector('[type="submit"]'), async () => {
        if (pagina === "login") {
            const resultado = await solicitar("/autenticacao/login", { metodo: "POST", autenticar: false, dados: { email: dados.get("email"), senha: dados.get("senha") } });
            guardarSessao(resultado.token, resultado.usuario, dados.get("manter") === "on");
            location.assign("/painel/index.html");
        } else if (pagina === "cadastro") {
            validarNovaSenha(dados.get("senha"), dados.get("confirmacao"));
            const resultado = await solicitar("/autenticacao/cadastro", { metodo: "POST", autenticar: false, dados: {
                barbearia: { nome: dados.get("nomeBarbearia"), slug: dados.get("slug"), fusoHorario: dados.get("fusoHorario"), ...(dados.get("telefone") ? { telefone: dados.get("telefone") } : {}) },
                proprietario: { nome: dados.get("nome"), email: dados.get("email"), senha: dados.get("senha") }, planoId: Number(dados.get("planoId"))
            } });
            // O cadastro já foi salvo: uma falha de armazenamento não deve permitir enviá-lo novamente.
            try {
                guardarSessao(resultado.token, resultado.usuario);
                location.assign("/painel/index.html");
            } catch {
                formulario.hidden = true;
                document.querySelector("#voltar-login").hidden = false;
                mostrarMensagem(mensagem, "Conta criada. Permita o armazenamento deste site no navegador e entre com seu e-mail e senha.", "aviso");
            }
        } else if (pagina === "recuperar") {
            const resultado = await solicitar("/autenticacao/recuperar-senha", { metodo: "POST", autenticar: false, dados: { email: dados.get("email") } });
            mostrarMensagem(mensagem, resultado.mensagem, "sucesso"); formulario.reset();
        } else if (pagina === "redefinir") {
            validarNovaSenha(dados.get("novaSenha"), dados.get("confirmacao"));
            await solicitar("/autenticacao/redefinir-senha", { metodo: "POST", autenticar: false, dados: { token: dados.get("token"), novaSenha: dados.get("novaSenha") } });
            limparSessao();
            mostrarMensagem(mensagem, "Senha redefinida. Você já pode entrar com a nova senha.", "sucesso"); formulario.reset();
            formulario.hidden = true; document.querySelector("#voltar-login").hidden = false;
        }
    }, mensagem);
});
