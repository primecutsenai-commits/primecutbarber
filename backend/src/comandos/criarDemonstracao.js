import { mkdir, readFile, writeFile } from "node:fs/promises";
import { randomBytes } from "node:crypto";
import { carregarAmbiente, obterConfiguracaoBanco } from "../configuracoes/ambiente.js";
import { criarConexaoBanco } from "../configuracoes/banco.js";
import { criarModelos } from "../modelos/index.js";
import { verificarMigracoes } from "../servicos/migracoes.js";
import { contasDemonstracao, criarDemonstracao, validarAmbienteDemonstracao } from "../servicos/demonstracao.js";
import { ErroAplicacao } from "../utilitarios/erros.js";

let banco;
try {
    carregarAmbiente();
    validarAmbienteDemonstracao();
    banco = criarConexaoBanco(obterConfiguracaoBanco());
    await verificarMigracoes(banco);
    const modelos = criarModelos(banco);
    const pasta = new URL("../../.dados/", import.meta.url);
    const arquivo = new URL("acessos-demonstracao.json", pasta);
    await mkdir(pasta, { recursive: true });
    let acessos;
    try {
        acessos = JSON.parse(await readFile(arquivo, "utf8"));
    } catch (erro) {
        if (erro.code !== "ENOENT") throw new Error("O arquivo privado de acessos está inválido. Preserve-o e verifique seu conteúdo.");
        if (await modelos.Barbearia.count({ where: { slug: "primecut-demonstracao" } })) {
            throw new Error("O arquivo privado de acessos não foi encontrado para a demonstração existente. Use a recuperação de senha; os cadastros serão preservados.");
        }
        acessos = { criadoEm: new Date().toISOString(), contas: contasDemonstracao.map((conta) => ({
            ...conta, senha: `Pc9!${randomBytes(12).toString("base64url")}`
        })) };
        // O arquivo é privado e não é sobrescrito quando a demonstração já existe.
        await writeFile(arquivo, JSON.stringify(acessos, null, 4) + "\n", { flag: "wx", mode: 0o600 });
    }
    const resultado = await criarDemonstracao({ banco, modelos }, acessos.contas);
    console.log(resultado.criada ? "Demonstração criada com barbearia, seis contas, oito clientes, dois barbeiros, serviços, agenda e financeiro." : "A demonstração já existe. Os cadastros, senhas e alterações foram preservados.");
    console.log("Acessos privados: backend/.dados/acessos-demonstracao.json");
    console.log(`Agendamento público: http://localhost:5500/agendamento/?barbearia=${resultado.slug}`);
} catch (erro) {
    console.error(erro instanceof ErroAplicacao || erro.message.startsWith("O arquivo privado")
        ? erro.message : "Não foi possível criar a demonstração. Confira o ambiente local, as migrações e possíveis cadastros com os e-mails demonstrativos.");
    process.exitCode = 1;
} finally {
    if (banco) await banco.close();
}
