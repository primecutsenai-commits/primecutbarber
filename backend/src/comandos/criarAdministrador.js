import bcrypt from "bcrypt";
import { carregarAmbiente, obterConfiguracaoBanco } from "../configuracoes/ambiente.js";
import { criarConexaoBanco } from "../configuracoes/banco.js";
import { criarModelos } from "../modelos/index.js";
import * as validar from "../utilitarios/validacoes.js";

carregarAmbiente();
const banco = criarConexaoBanco(obterConfiguracaoBanco());

try {
    const nome = validar.texto(process.env.ADMIN_NOME, "ADMIN_NOME");
    const email = validar.email(process.env.ADMIN_EMAIL);
    const senhaHash = await bcrypt.hash(validar.senha(process.env.ADMIN_SENHA), 12);
    const modelos = criarModelos(banco);
    await modelos.Usuario.create({ nome, email, senhaHash, perfil: "administrador_plataforma", barbeariaId: null });
    console.log("Administrador da plataforma criado. Remova ADMIN_SENHA do ambiente após utilizar o comando.");
} catch {
    console.error("Não foi possível criar o administrador. Verifique as variáveis ADMIN_NOME, ADMIN_EMAIL e ADMIN_SENHA, a conexão e a exclusividade do e-mail.");
    process.exitCode = 1;
} finally { await banco.close(); }
