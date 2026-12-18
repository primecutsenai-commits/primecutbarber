const chaveSessao = "primecut.sessao";

export function obterSessao() {
    for (const nome of ["sessionStorage", "localStorage"]) {
        try {
            const valor = globalThis[nome]?.getItem(chaveSessao);
            if (valor) {
                const sessao = JSON.parse(valor);
                if (typeof sessao?.token === "string" && sessao.token && sessao.usuario && typeof sessao.usuario === "object") return sessao;
            }
        } catch { /* Navegadores podem bloquear armazenamento ou conter uma sessão antiga. */ }
    }
    return null;
}

export function limparSessao() {
    for (const nome of ["sessionStorage", "localStorage"]) {
        try { globalThis[nome]?.removeItem(chaveSessao); } catch { /* Continua sem persistência. */ }
    }
}

export function guardarSessao(token, usuario, manter = false) {
    limparSessao();
    try {
        const armazenamento = globalThis[manter ? "localStorage" : "sessionStorage"];
        armazenamento.setItem(chaveSessao, JSON.stringify({ token, usuario }));
    }
    catch { throw new Error("Permita o armazenamento deste site no navegador para entrar na plataforma."); }
}

export class ErroApi extends Error {
    constructor(mensagem, status) { super(mensagem); this.status = status; }
}

export async function solicitar(caminho, { metodo = "GET", dados, autenticar = true, cabecalhos = {}, sinal, invalidarSessao = true } = {}) {
    if (typeof caminho !== "string" || !caminho.startsWith("/") || caminho.startsWith("//")) throw new Error("Caminho de API inválido.");
    const sessao = autenticar ? obterSessao() : null;
    let resposta;
    try {
        resposta = await fetch(`/api/v1${caminho}`, {
            method: metodo, credentials: "omit", signal: sinal ?? AbortSignal.timeout(15000),
            headers: { Accept: "application/json", ...(dados === undefined ? {} : { "Content-Type": "application/json" }),
                ...(sessao ? { Authorization: `Bearer ${sessao.token}` } : {}), ...cabecalhos },
            body: dados === undefined ? undefined : JSON.stringify(dados)
        });
    } catch (erro) {
        if (erro.name === "AbortError") throw erro;
        if (erro.name === "TimeoutError") throw new ErroApi("O serviço demorou para responder. Tente novamente.", 0);
        throw new ErroApi("Não foi possível conectar. Confira sua conexão e tente novamente.", 0);
    }
    if (resposta.status === 401 && sessao && invalidarSessao) {
        limparSessao();
        globalThis.dispatchEvent?.(new Event("sessao-expirada"));
    }
    if (resposta.status === 204) return null;
    let conteudo;
    try { conteudo = await resposta.json(); } catch { throw new ErroApi("O serviço retornou uma resposta inesperada. Tente novamente.", resposta.status); }
    if (!resposta.ok) {
        throw new ErroApi(typeof conteudo?.mensagem === "string" ? conteudo.mensagem : "Não foi possível concluir a operação.", resposta.status);
    }
    return conteudo;
}

export async function listarTodos(caminho, consulta = {}) {
    const registros = [];
    for (let pagina = 1; pagina <= 100; pagina += 1) {
        const parametros = new URLSearchParams({ ...consulta, pagina, limite: 100 });
        const resultado = await solicitar(`${caminho}?${parametros}`);
        registros.push(...resultado.dados);
        if (registros.length >= resultado.total || !resultado.dados.length) return registros;
    }
    throw new Error("Há muitos registros. Refine os filtros para continuar.");
}
