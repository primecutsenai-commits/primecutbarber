import { readdir } from "node:fs/promises";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

let quantidade = 0;

async function verificar(pasta) {
    for (const entrada of await readdir(pasta, { withFileTypes: true })) {
        const caminho = new URL(entrada.name + (entrada.isDirectory() ? "/" : ""), pasta);
        if (entrada.isDirectory()) await verificar(caminho);
        else if (entrada.name.endsWith(".js")) {
            const resultado = spawnSync(process.execPath, ["--check", fileURLToPath(caminho)], { encoding: "utf8", windowsHide: true });
            quantidade += 1;
            if (resultado.status !== 0) {
                console.error(`Sintaxe inválida em ${entrada.name}.`);
                process.exitCode = 1;
            }
        }
    }
}

for (const pasta of ["src/", "testes/", "migracoes/"]) await verificar(new URL(`../../${pasta}`, import.meta.url));
if (!process.exitCode) console.log(`${quantidade} arquivos JavaScript com sintaxe válida.`);
