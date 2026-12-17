import { Router } from "express";
import { criarAutenticacao, exigirEmpresa, permitir } from "../intermediarios/autenticacao.js";
import { criarControladorPlataforma } from "../controladores/plataforma.js";

export function rotasPlataforma(contexto) {
    const rotas = Router();
    const controlador = criarControladorPlataforma(contexto);
    const autenticar = criarAutenticacao(contexto.modelos, contexto.seguranca);
    rotas.get("/assinatura", autenticar, exigirEmpresa, permitir("proprietario", "gerente"), controlador.minhaAssinatura);
    rotas.post("/assinatura/cancelar", autenticar, exigirEmpresa, permitir("proprietario"), controlador.cancelarAssinatura);
    rotas.use("/plataforma", autenticar, permitir("administrador_plataforma"));
    rotas.get("/plataforma/barbearias", controlador.listarBarbearias);
    rotas.get("/plataforma/barbearias/:id", controlador.obterBarbearia);
    rotas.put("/plataforma/barbearias/:id", controlador.definirAtivacao);
    rotas.put("/plataforma/barbearias/:id/assinatura", controlador.configurarAssinatura);
    rotas.get("/plataforma/planos", controlador.listarPlanos);
    rotas.post("/plataforma/planos", controlador.criarPlano);
    rotas.put("/plataforma/planos/:id", controlador.atualizarPlano);
    rotas.delete("/plataforma/planos/:id", (requisicao, resposta) => {
        requisicao.body = { ativo: false }; return controlador.atualizarPlano(requisicao, resposta);
    });
    return rotas;
}
