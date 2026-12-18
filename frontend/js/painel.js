import { solicitar, obterSessao, limparSessao } from "./api.js";
import { executarBotao, mostrarMensagem, nomesPerfis } from "./interface.js";

const mensagem = document.querySelector("#mensagem-painel");
const dadosConta = document.querySelector("#dados-conta");
const carregamento = document.querySelector("#carregamento");
const tentarNovamente = document.querySelector("#tentar-novamente");
const sair = document.querySelector("#sair");
let verificando = false;

function voltarLogin() {
    dadosConta.hidden = true;
    location.replace("/login.html");
}

async function carregarConta() {
    if (verificando) return;
    if (!obterSessao()) {
        voltarLogin();
        return;
    }
    verificando = true;
    dadosConta.hidden = true;
    carregamento.hidden = false;
    tentarNovamente.hidden = true;
    mostrarMensagem(mensagem, "");
    try {
        // O perfil retornado pela API determina o acesso; o armazenamento local não concede permissões.
        const usuario = await solicitar("/autenticacao/perfil");
        sair.hidden = false;
        document.querySelector("#nome-usuario").textContent = usuario.nome;
        document.querySelector("#email-usuario").textContent = usuario.email;
        document.querySelector("#perfil-usuario").textContent = nomesPerfis[usuario.perfil] ?? usuario.perfil;
        document.querySelector("#titulo-painel").textContent = `Olá, ${usuario.nome}.`;
        const cartaoBarbearia = document.querySelector("#cartao-barbearia");
        cartaoBarbearia.hidden = true;
        if (usuario.barbeariaId) {
            const barbearia = await solicitar("/barbearia");
            document.querySelector("#nome-barbearia").textContent = barbearia.nome;
            document.querySelector("#telefone-barbearia").textContent = barbearia.telefone || "Não informado";
            document.querySelector("#fuso-barbearia").textContent = barbearia.fusoHorario;
            cartaoBarbearia.hidden = false;
        }
        dadosConta.hidden = false;
    } catch (erro) {
        if (erro.status !== 401) {
            mostrarMensagem(mensagem, erro.message);
            tentarNovamente.hidden = false;
        }
    } finally {
        carregamento.hidden = true;
        verificando = false;
    }
}

sair.addEventListener("click", async () => {
    await executarBotao(sair, async () => {
        await solicitar("/autenticacao/sair", { metodo: "POST" });
        limparSessao();
        voltarLogin();
    }, mensagem);
});
tentarNovamente.addEventListener("click", carregarConta);
globalThis.addEventListener("sessao-expirada", voltarLogin);
globalThis.addEventListener("storage", () => {
    if (!obterSessao()) voltarLogin();
    else carregarConta();
});
// Uma página restaurada pelo botão Voltar precisa revalidar a sessão antes de exibir dados.
globalThis.addEventListener("pagehide", () => { dadosConta.hidden = true; });
globalThis.addEventListener("pageshow", (evento) => { if (evento.persisted) carregarConta(); });
carregarConta();
