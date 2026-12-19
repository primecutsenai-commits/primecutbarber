import { solicitar, obterSessao, limparSessao } from "./api.js";
import { elemento, icone, botao, link, executarBotao, nomesPerfis, mostrarMensagem } from "./interface.js";

const equipe = ["proprietario", "gerente", "recepcionista", "barbeiro"];
export const gestao = ["proprietario", "gerente"];
export const atendimento = ["proprietario", "gerente", "recepcionista"];
const paginas = [
    ["plataforma", "Administração", "configuracoes", ["administrador_plataforma"]],
    ["index", "Dashboard", "painel", equipe],
    ["agenda", "Agenda", "agenda", equipe],
    ["agendamentos", "Agendamentos", "relogio", equipe],
    ["clientes", "Clientes", "pessoas", atendimento],
    ["servicos", "Serviços", "tesoura", equipe],
    ["barbeiros", "Profissionais", "pessoas", equipe],
    ["disponibilidade", "Disponibilidade", "relogio", equipe],
    ["financeiro", "Financeiro", "carteira", atendimento],
    ["comissoes", "Comissões", "carteira", [...gestao, "barbeiro"]],
    ["relatorios", "Relatórios", "grafico", gestao],
    ["configuracoes", "Configurações", "configuracoes", gestao],
    ["assinatura", "Minha assinatura", "carteira", gestao],
    ["perfil", "Meu perfil", "usuario", [...equipe, "administrador_plataforma"]]
];

export async function iniciarPainel(titulo, perfis = equipe, descricao = "") {
    const conteudo = document.querySelector("#conteudo");
    const aviso = document.querySelector("#aviso-inicial");
    function voltarLogin() { conteudo.hidden = true; location.replace("/login.html"); }
    if (!obterSessao()) { voltarLogin(); return null; }
    globalThis.addEventListener("sessao-expirada", voltarLogin);
    globalThis.addEventListener("storage", (evento) => {
        if (evento.key === "primecut.sessao") { conteudo.hidden = true; location.reload(); }
    });
    globalThis.addEventListener("pagehide", () => { conteudo.hidden = true; });
    globalThis.addEventListener("pageshow", (evento) => { if (evento.persisted) location.reload(); });
    try {
        const usuario = await solicitar("/autenticacao/perfil");
        if (usuario.perfil === "administrador_plataforma" && titulo === "Dashboard") {
            location.replace("/painel/plataforma.html"); return null;
        }
        if (!perfis.includes(usuario.perfil)) throw new Error("Seu perfil não permite acessar esta página.");
        const barbearia = usuario.barbeariaId ? await solicitar("/barbearia") : null;
        const lateral = elemento("aside", "menu-painel");
        const marca = link("PrimeCut", "/painel/", "marca marca-clara marca-nome");
        const navegacao = elemento("nav");
        navegacao.id = "navegacao-painel"; navegacao.setAttribute("aria-label", "Menu do painel");
        for (const [arquivo, nome, simbolo, permitidos] of paginas) {
            if (!permitidos.includes(usuario.perfil)) continue;
            const item = link("", `/painel/${arquivo}.html`, "item-menu");
            item.append(icone(simbolo), elemento("span", "", nome));
            if (location.pathname.endsWith(`/${arquivo}.html`) || (arquivo === "index" && location.pathname.endsWith("/painel/"))) item.setAttribute("aria-current", "page");
            navegacao.append(item);
        }
        lateral.append(marca, elemento("p", "empresa-menu", barbearia?.nome ?? "Administração da plataforma"), navegacao);
        const cabecalho = elemento("header", "cabecalho-painel");
        const alternar = botao("Menu", () => {
            const aberto = document.body.classList.toggle("menu-aberto"); alternar.setAttribute("aria-expanded", String(aberto));
        }, "botao botao-secundario alternar-painel");
        alternar.setAttribute("aria-controls", "navegacao-painel"); alternar.setAttribute("aria-expanded", "false");
        document.addEventListener("keydown", (evento) => {
            if (evento.key === "Escape") { document.body.classList.remove("menu-aberto"); alternar.setAttribute("aria-expanded", "false"); }
        });
        cabecalho.append(alternar, elemento("span", "identidade-painel", `${usuario.nome} · ${nomesPerfis[usuario.perfil]}`));
        const mensagem = elemento("div", "mensagem"); mensagem.hidden = true; mensagem.id = "mensagem-painel";
        const sair = botao("Sair", async () => {
            await executarBotao(sair, async () => { await solicitar("/autenticacao/sair", { metodo: "POST" }); limparSessao(); voltarLogin(); }, mensagem);
        });
        sair.title = "Encerra suas sessões em todos os dispositivos"; cabecalho.append(sair);
        const introducao = elemento("div", "introducao-painel");
        introducao.append(elemento("span", "sobretitulo", barbearia?.nome ?? "PrimeCut"), elemento("h1", "", titulo));
        if (descricao) introducao.append(elemento("p", "texto-secundario", descricao));
        conteudo.prepend(introducao, mensagem); document.body.prepend(lateral, cabecalho);
        document.body.classList.add("pagina-painel"); aviso.remove(); conteudo.hidden = false;
        return { usuario, barbearia, conteudo, mensagem };
    } catch (erro) {
        if (erro.status !== 401) aviso.replaceChildren(elemento("p", "mensagem", erro.message), botao("Tentar novamente", () => location.reload()), link("Meu perfil", "/painel/perfil.html"));
        return null;
    }
}

export function campo(nome, rotulo, tipo = "text", propriedades = {}) {
    const grupo = elemento("div", "campo"); const etiqueta = elemento("label", "", rotulo);
    const entrada = elemento(tipo === "textarea" ? "textarea" : "input");
    entrada.id = `${nome}-${crypto.randomUUID()}`; entrada.name = nome; if (tipo !== "textarea") entrada.type = tipo;
    Object.assign(entrada, propriedades); etiqueta.htmlFor = entrada.id; grupo.append(etiqueta, entrada); return grupo;
}

export function preencherOpcoes(entrada, opcoes, valor = "") {
    entrada.replaceChildren();
    for (const [chave, texto] of opcoes) { const opcao = elemento("option", "", texto); opcao.value = chave; entrada.append(opcao); }
    entrada.value = String(valor); if (entrada.selectedIndex < 0) entrada.selectedIndex = 0;
}

export function selecao(nome, rotulo, opcoes, valor = "") {
    const grupo = elemento("div", "campo"); const etiqueta = elemento("label", "", rotulo); const entrada = elemento("select");
    entrada.id = `${nome}-${crypto.randomUUID()}`; entrada.name = nome; etiqueta.htmlFor = entrada.id; preencherOpcoes(entrada, opcoes, valor);
    grupo.append(etiqueta, entrada); return grupo;
}

export function tabela(alvo, titulos, linhas, vazio = "Nenhum registro encontrado.") {
    if (!linhas.length) { alvo.replaceChildren(elemento("p", "estado-vazio", vazio)); return; }
    const rolagem = elemento("div", "tabela-rolagem"); rolagem.tabIndex = 0;
    rolagem.setAttribute("role", "region"); rolagem.setAttribute("aria-label", titulos.join(", "));
    const tabela = elemento("table"); const cabecalho = elemento("thead"); const linhaCabecalho = elemento("tr");
    for (const titulo of titulos) { const celula = elemento("th", "", titulo); celula.scope = "col"; linhaCabecalho.append(celula); }
    cabecalho.append(linhaCabecalho); const corpo = elemento("tbody");
    for (const valores of linhas) {
        const linha = elemento("tr");
        for (const valor of valores) { const celula = elemento("td"); if (valor instanceof Node) celula.append(valor); else celula.textContent = valor ?? "—"; linha.append(celula); }
        corpo.append(linha);
    }
    tabela.append(cabecalho, corpo); rolagem.append(tabela); alvo.replaceChildren(rolagem);
}

export function cartao(titulo, classe = "") {
    const secao = elemento("section", `cartao ${classe}`); secao.append(elemento("h2", "", titulo)); return secao;
}

export function indicador(titulo, valor, nota = "") {
    const cartao = elemento("article", "cartao indicador");
    cartao.append(elemento("span", "texto-secundario", titulo), elemento("strong", "", valor));
    if (nota) cartao.append(elemento("small", "texto-secundario", nota)); return cartao;
}

export function dialogoFormulario(titulo) {
    const dialogo = elemento("dialog"); const formulario = elemento("form", "formulario"); formulario.method = "post";
    const cabecalho = elemento("div", "cabecalho-dialogo"); const tituloElemento = elemento("h2", "", titulo);
    tituloElemento.id = `dialogo-${crypto.randomUUID()}`; dialogo.setAttribute("aria-labelledby", tituloElemento.id);
    cabecalho.append(tituloElemento, botao("Fechar", () => dialogo.close()));
    const mensagem = elemento("div", "mensagem"); mensagem.hidden = true;
    const salvar = elemento("button", "botao botao-primario", "Salvar"); salvar.type = "submit";
    dialogo.append(cabecalho, mensagem, formulario); document.body.append(dialogo);
    dialogo.addEventListener("close", () => dialogo.remove(), { once: true }); return { dialogo, formulario, mensagem, salvar };
}

export function aoEnviar(formulario, acao, mensagem, salvar) {
    formulario.addEventListener("submit", async (evento) => {
        evento.preventDefault(); if (salvar.disabled) return;
        mostrarMensagem(mensagem, ""); await executarBotao(salvar, acao, mensagem);
    });
}

export function botaoAcao(texto, acao, mensagem, classe) {
    const resultado = botao(texto, async () => executarBotao(resultado, acao, mensagem), classe); return resultado;
}

export function paginar(alvo, resultado, carregar, mensagem) {
    const paginas = Math.max(1, Math.ceil(resultado.total / resultado.limite));
    const anterior = botaoAcao("Anterior", () => carregar(resultado.pagina - 1), mensagem);
    const proximo = botaoAcao("Próxima", () => carregar(resultado.pagina + 1), mensagem);
    anterior.disabled = resultado.pagina <= 1; proximo.disabled = resultado.pagina >= paginas;
    alvo.replaceChildren(anterior, elemento("span", "texto-secundario", `Página ${resultado.pagina} de ${paginas} · ${resultado.total} registros`), proximo);
}

export function filtrosPeriodo(formulario, inicio, fim) {
    formulario.append(campo("inicio", "De", "date", { required: true, value: inicio }), campo("fim", "Até", "date", { required: true, value: fim }));
}

export function validarPeriodo(formulario) {
    const inicio = formulario.elements.inicio.value; const fim = formulario.elements.fim.value;
    if (!inicio || !fim || inicio > fim) throw new Error("Informe um período com a data final igual ou posterior à inicial.");
    if ((new Date(fim) - new Date(inicio)) / 86400000 > 366) throw new Error("Consulte um período de até 366 dias.");
    return { inicio, fim };
}

export function caixasSelecao(nome, titulo, opcoes, selecionados = []) {
    const grupo = elemento("fieldset", "grupo-checkbox"); grupo.append(elemento("legend", "", titulo));
    for (const [valor, texto] of opcoes) {
        const etiqueta = elemento("label"); const entrada = elemento("input");
        entrada.type = "checkbox"; entrada.name = nome; entrada.value = valor;
        entrada.checked = selecionados.map(String).includes(String(valor));
        etiqueta.append(entrada, elemento("span", "", texto)); grupo.append(etiqueta);
    }
    if (!opcoes.length) grupo.append(elemento("p", "nota", "Nenhuma opção disponível."));
    return grupo;
}

export function pedirMotivo(titulo, descricao) {
    const janela = dialogoFormulario(titulo);
    janela.formulario.append(elemento("p", "nota", descricao), campo("motivo", "Motivo", "textarea", { required: true, minLength: 3, maxLength: 500 }), janela.salvar);
    janela.salvar.textContent = "Confirmar";
    return new Promise((resolver) => {
        let motivo = null;
        janela.formulario.addEventListener("submit", (evento) => { evento.preventDefault(); motivo = janela.formulario.elements.motivo.value; janela.dialogo.close(); });
        janela.dialogo.addEventListener("close", () => resolver(motivo), { once: true }); janela.dialogo.showModal();
    });
}
