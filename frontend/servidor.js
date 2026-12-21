import http from "node:http";
import https from "node:https";
import { readFile, realpath } from "node:fs/promises";
import { resolve, extname, sep } from "node:path";
import { fileURLToPath } from "node:url";

const pastaFrontend = fileURLToPath(new URL("./", import.meta.url));
const tipos = { ".html": "text/html; charset=utf-8", ".css": "text/css; charset=utf-8", ".js": "text/javascript; charset=utf-8",
    ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg", ".webp": "image/webp", ".woff2": "font/woff2",
    ".webmanifest": "application/manifest+json; charset=utf-8" };

export function criarServidorFrontend(enderecoApi = "http://127.0.0.1:3000") {
    const api = new URL(enderecoApi);
    if (!["http:", "https:"].includes(api.protocol) || !["127.0.0.1", "localhost", "[::1]"].includes(api.hostname) || api.username || api.password) {
        throw new Error("O servidor de desenvolvimento aceita somente uma API local HTTP ou HTTPS.");
    }

    return http.createServer(async (requisicao, resposta) => {
        resposta.setHeader("X-Content-Type-Options", "nosniff");
        resposta.setHeader("Referrer-Policy", "no-referrer");
        const host = requisicao.headers.host ?? "";
        if (!/^(localhost|127\.0\.0\.1|\[::1\])(?::\d+)?$/.test(host)) {
            resposta.writeHead(403); return resposta.end("Endereço não permitido.");
        }
        if (!requisicao.url.startsWith("/") || requisicao.url.startsWith("//")) {
            resposta.writeHead(400); return resposta.end("Endereço inválido.");
        }

        if (/^\/api\/v1(?:\/|\?|$)/.test(requisicao.url)) {
            // Preserva o host público do proxy para a verificação de mesma origem da API.
            const transporte = api.protocol === "https:" ? https : http;
            const encaminhamento = transporte.request({ hostname: api.hostname.replace(/^\[|\]$/g, ""), port: api.port,
                method: requisicao.method, path: requisicao.url, headers: { ...requisicao.headers } }, (retorno) => {
                resposta.writeHead(retorno.statusCode, retorno.headers);
                retorno.on("error", () => resposta.destroy());
                retorno.pipe(resposta);
            });
            encaminhamento.setTimeout(15000, () => encaminhamento.destroy());
            encaminhamento.on("error", () => {
                if (!resposta.headersSent) resposta.writeHead(503, { "Content-Type": "application/json; charset=utf-8" });
                resposta.end(JSON.stringify({ mensagem: "Não foi possível conectar ao serviço. Tente novamente em instantes." }));
            });
            requisicao.on("aborted", () => encaminhamento.destroy());
            requisicao.pipe(encaminhamento);
            return;
        }
        if (!["GET", "HEAD"].includes(requisicao.method)) {
            resposta.writeHead(405, { Allow: "GET, HEAD" }); return resposta.end();
        }

        try {
            const endereco = new URL(requisicao.url, "http://localhost");
            let caminho = decodeURIComponent(endereco.pathname);
            if (caminho.includes("\\") || caminho.includes("\0")) throw new Error("Endereço inválido.");
            if (caminho.endsWith("/")) caminho += "index.html";
            const nome = caminho.slice(1);
            const pastaPermitida = /^(css|js|imagens|painel|agendamento)\//.test(nome);
            const paginaPermitida = /^[a-z-]+\.html$/.test(nome);
            const recursoAplicativo = ["manifesto.webmanifest", "trabalhador-servico.js"].includes(nome);
            if ((!pastaPermitida && !paginaPermitida && !recursoAplicativo) || !tipos[extname(nome)]) throw new Error("Arquivo não público.");
            const arquivo = await realpath(resolve(pastaFrontend, nome));
            if (!arquivo.startsWith(pastaFrontend.endsWith(sep) ? pastaFrontend : pastaFrontend + sep)) throw new Error("Caminho inválido.");
            const conteudo = await readFile(arquivo);
            resposta.writeHead(200, { "Content-Type": tipos[extname(nome)], "Cache-Control": "no-cache",
                "Content-Security-Policy": "default-src 'self'; script-src 'self'; worker-src 'self'; manifest-src 'self'; style-src 'self'; img-src 'self' https: data:; connect-src 'self'; font-src 'self'; object-src 'none'; base-uri 'self'; frame-ancestors 'none'; form-action 'self'" });
            resposta.end(requisicao.method === "HEAD" ? undefined : conteudo);
        } catch {
            resposta.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
            resposta.end("Página não encontrada.");
        }
    });
}

// Importar este arquivo nos testes não inicia um servidor automaticamente.
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
    const porta = Number(process.env.PORTA_FRONTEND ?? 5500);
    if (!Number.isInteger(porta) || porta < 1 || porta > 65535) throw new Error("PORTA_FRONTEND deve estar entre 1 e 65535.");
    const servidor = criarServidorFrontend(process.env.ENDERECO_API ?? "http://127.0.0.1:3000");
    servidor.on("error", () => { console.error("Não foi possível iniciar o front-end. Verifique a porta configurada."); process.exitCode = 1; });
    servidor.listen(porta, "127.0.0.1", () => console.log(`PrimeCut disponível em http://localhost:${porta}`));
}
