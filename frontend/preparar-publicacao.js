import { copyFile, mkdir, readdir, rm } from "node:fs/promises";
import { dirname, extname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const pastaFrontend = fileURLToPath(new URL(".", import.meta.url));
const pastaPublicacao = resolve(pastaFrontend, ".publicacao");
const pastasPublicas = ["css", "js", "imagens", "painel", "agendamento"];
const arquivosPublicos = ["manifesto.webmanifest", "trabalhador-servico.js"];
const extensoesPublicas = [".html", ".css", ".js", ".svg", ".png", ".jpg", ".jpeg", ".webp", ".ico", ".woff", ".woff2"];
let quantidade = 0;

async function copiarPastaPublica(origem, destino, somentePaginas = false) {
    await mkdir(destino, { recursive: true });

    for (const entrada of await readdir(origem, { withFileTypes: true })) {
        if (entrada.name.startsWith(".")) continue;
        const caminhoOrigem = resolve(origem, entrada.name);
        const caminhoDestino = resolve(destino, entrada.name);

        if (entrada.isDirectory() && (!somentePaginas || pastasPublicas.includes(entrada.name))) {
            await copiarPastaPublica(caminhoOrigem, caminhoDestino);
        } else if (entrada.isFile()) {
            const extensao = extname(entrada.name).toLowerCase();
            if (somentePaginas ? extensao !== ".html" && !arquivosPublicos.includes(entrada.name) : !extensoesPublicas.includes(extensao)) continue;
            await copyFile(caminhoOrigem, caminhoDestino);
            quantidade += 1;
        }
        // Links simbólicos não são copiados para evitar arquivos externos à pasta pública.
    }
}

try {
    // Remove somente a saída gerada nesta pasta; os arquivos-fonte são preservados.
    if (dirname(pastaPublicacao) !== resolve(pastaFrontend)) {
        throw new Error("A pasta de publicação deve ficar dentro do front-end.");
    }
    await rm(pastaPublicacao, { recursive: true, force: true });
    await copiarPastaPublica(pastaFrontend, pastaPublicacao, true);
    console.log(`Publicação preparada: ${quantidade} arquivos públicos em frontend/.publicacao.`);
} catch {
    console.error("Não foi possível preparar a publicação. Verifique os arquivos e as permissões do front-end.");
    process.exitCode = 1;
}
