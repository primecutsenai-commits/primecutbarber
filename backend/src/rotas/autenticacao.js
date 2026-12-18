import { Router } from "express";
import { criarControladorAutenticacao } from "../controladores/autenticacao.js";
import { criarAutenticacao } from "../intermediarios/autenticacao.js";
import { criarLimitador } from "../intermediarios/limites.js";

export function rotasAutenticacao(contexto) {
    const rotas = Router();
    const controlador = criarControladorAutenticacao(contexto);
    const autenticar = criarAutenticacao(contexto.modelos, contexto.seguranca);
    const porConta = (requisicao) => String(requisicao.body?.email ?? "").trim().toLowerCase();
    rotas.post("/cadastro", criarLimitador(10, 3600000), controlador.cadastrar);
    rotas.post("/login", criarLimitador(30, 900000), criarLimitador(8, 900000, porConta), controlador.entrar);
    rotas.post("/recuperar-senha", criarLimitador(5, 900000), criarLimitador(3, 3600000, porConta), controlador.solicitarRecuperacao);
    rotas.post("/redefinir-senha", criarLimitador(10, 900000), controlador.redefinirSenha);
    rotas.get("/perfil", autenticar, controlador.perfil);
    rotas.put("/perfil", autenticar, controlador.atualizarPerfil);
    rotas.put("/senha", autenticar, controlador.alterarSenha);
    rotas.post("/sair", autenticar, controlador.sair);
    return rotas;
}
