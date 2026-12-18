import { prepararTeste } from "../../../backend/testes/apoio/contexto.js";
import { criarServidorFrontend } from "../../servidor.js";
import { guardarSessao } from "../../js/api.js";

export async function prepararInterface() {
    const contexto = await prepararTeste();
    const originais = new Map();
    let servidor;
    try {
        const conta = await contexto.cadastrar();
        servidor = criarServidorFrontend(contexto.endereco.replace(/\/api\/v1$/, ""));
        await new Promise((resolver) => servidor.listen(0, "127.0.0.1", resolver));
        const origem = `http://127.0.0.1:${servidor.address().port}`;
        for (const nome of ["fetch", "sessionStorage", "localStorage"]) originais.set(nome, Object.getOwnPropertyDescriptor(globalThis, nome));
        for (const nome of ["sessionStorage", "localStorage"]) {
            const registros = new Map();
            Object.defineProperty(globalThis, nome, { configurable: true, value: {
                getItem: (chave) => registros.get(chave) ?? null, setItem: (chave, valor) => registros.set(chave, valor), removeItem: (chave) => registros.delete(chave)
            } });
        }
        const fetchOriginal = originais.get("fetch").value;
        globalThis.fetch = (caminho, opcoes) => fetchOriginal(new URL(caminho, origem), { ...opcoes, headers: { ...opcoes?.headers, Origin: origem } });
        guardarSessao(conta.token, conta.usuario);
        async function encerrarInterface() {
            for (const [nome, descritor] of originais) { if (descritor) Object.defineProperty(globalThis, nome, descritor); else delete globalThis[nome]; }
            try { await new Promise((resolver) => servidor.close(resolver)); } finally { await contexto.encerrar(); }
        }
        return { ...contexto, conta, encerrarInterface };
    } catch (erro) {
        if (servidor) await new Promise((resolver) => servidor.close(resolver));
        await contexto.encerrar(); throw erro;
    }
}
