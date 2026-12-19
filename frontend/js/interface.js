export const nomesStatus = { pendente: "Aguardando confirmação", confirmado: "Confirmado", em_atendimento: "Em atendimento", concluido: "Concluído",
    cancelado: "Cancelado", nao_compareceu: "Não compareceu", ativa: "Ativa", teste: "Em teste", suspensa: "Suspensa", cancelada: "Cancelada", paga: "Paga" };
export const nomesPerfis = { proprietario: "Proprietário", gerente: "Gerente", recepcionista: "Recepcionista", barbeiro: "Barbeiro", administrador_plataforma: "Administrador" };

export function elemento(tipo, classe, conteudo) {
    const resultado = document.createElement(tipo);
    if (classe) resultado.className = classe;
    if (conteudo !== undefined && conteudo !== null) resultado.textContent = String(conteudo);
    return resultado;
}

export function icone(nome) {
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.classList.add("icone"); svg.setAttribute("aria-hidden", "true");
    const uso = document.createElementNS("http://www.w3.org/2000/svg", "use");
    uso.setAttribute("href", `/imagens/icones.svg#${nome}`); svg.append(uso); return svg;
}

export function moeda(valor) { return Number(valor ?? 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" }); }
export function dataLocal(fuso = "America/Sao_Paulo", instante = new Date()) {
    const partes = new Intl.DateTimeFormat("en-CA", { timeZone: fuso, year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(instante);
    const valores = Object.fromEntries(partes.map((parte) => [parte.type, parte.value]));
    return `${valores.year}-${valores.month}-${valores.day}`;
}
export function somarDias(data, quantidade) { const instante = new Date(`${data}T12:00Z`); instante.setUTCDate(instante.getUTCDate() + quantidade); return instante.toISOString().slice(0, 10); }
export function dataFormatada(valor, fuso = "America/Sao_Paulo", incluirHora = true) {
    if (!valor) return "—";
    const data = valor.length === 10 ? new Date(`${valor}T12:00:00Z`) : new Date(valor);
    return new Intl.DateTimeFormat("pt-BR", { timeZone: valor.length === 10 ? "UTC" : fuso, day: "2-digit", month: "short", year: "numeric", ...(incluirHora && valor.length !== 10 ? { hour: "2-digit", minute: "2-digit" } : {}) }).format(data);
}
export function horaFormatada(valor, fuso = "America/Sao_Paulo") { return new Intl.DateTimeFormat("pt-BR", { timeZone: fuso, hour: "2-digit", minute: "2-digit" }).format(new Date(valor)); }

export function mostrarMensagem(alvo, mensagem, tipo = "erro") {
    alvo.hidden = !mensagem;
    alvo.textContent = mensagem ?? "";
    alvo.className = `mensagem${tipo === "sucesso" ? " mensagem-sucesso" : tipo === "aviso" ? " mensagem-aviso" : ""}`;
    alvo.setAttribute("role", tipo === "erro" ? "alert" : "status");
}

export function selo(status) { return elemento("span", `selo selo-${status}`, nomesStatus[status] ?? status); }
export function botao(texto, acao, classe = "botao botao-secundario botao-pequeno") {
    const resultado = elemento("button", classe, texto); resultado.type = "button";
    if (acao) resultado.addEventListener("click", acao); return resultado;
}
export function link(texto, destino, classe = "botao botao-secundario") { const resultado = elemento("a", classe, texto); resultado.href = destino; return resultado; }

export function estadoVazio(alvo, titulo, descricao, simbolo = "agenda") {
    const estado = elemento("div", "estado-vazio");
    estado.append(icone(simbolo), elemento("h3", "", titulo), elemento("p", "", descricao)); alvo.replaceChildren(estado);
}
export function carregando(alvo, texto = "Carregando…") { alvo.replaceChildren(elemento("p", "carregando", texto)); }
export async function executarBotao(botao, acao, mensagem) {
    const conteudo = [...botao.childNodes];
    botao.disabled = true; botao.textContent = "Aguarde…";
    try { return await acao(); } catch (erro) { if (mensagem) mostrarMensagem(mensagem, erro.message); else throw erro; }
    finally { botao.disabled = false; botao.replaceChildren(...conteudo); }
}

export function prepararDialogo(dialogo) {
    dialogo.querySelectorAll("[data-fechar-dialogo]").forEach((botao) => botao.addEventListener("click", () => dialogo.close()));
    dialogo.addEventListener("click", (evento) => { if (evento.target === dialogo) {
        const caixa = dialogo.getBoundingClientRect();
        if (evento.clientX < caixa.left || evento.clientX > caixa.right || evento.clientY < caixa.top || evento.clientY > caixa.bottom) dialogo.close();
    } });
}

export async function confirmar(titulo, descricao, textoAcao = "Confirmar") {
    const dialogo = elemento("dialog");
    const cabecalho = elemento("h2", "", titulo);
    const mensagem = elemento("p", "texto-secundario", descricao);
    cabecalho.id = `confirmacao-titulo-${crypto.randomUUID()}`;
    mensagem.id = `confirmacao-descricao-${crypto.randomUUID()}`;
    dialogo.setAttribute("aria-labelledby", cabecalho.id);
    dialogo.setAttribute("aria-describedby", mensagem.id);
    const acoes = elemento("div", "acoes-formulario");
    const cancelar = botao("Voltar", () => dialogo.close("cancelar"));
    const confirmar = botao(textoAcao, () => dialogo.close("confirmar"), "botao botao-primario");
    acoes.append(cancelar, confirmar); dialogo.append(cabecalho, mensagem, acoes); document.body.append(dialogo);
    const resultado = new Promise((resolver) => dialogo.addEventListener("close", () => { const confirmado = dialogo.returnValue === "confirmar"; dialogo.remove(); resolver(confirmado); }, { once: true }));
    dialogo.showModal(); return resultado;
}
