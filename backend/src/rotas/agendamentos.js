import { Router } from "express";
import { criarAutenticacao, exigirEmpresa, permitir } from "../intermediarios/autenticacao.js";
import { criarControladorAgendamentos } from "../controladores/agendamentos.js";

export function rotasAgendamentos(contexto) {
    const rotas = Router();
    const controlador = criarControladorAgendamentos(contexto);
    const atendimento = permitir("proprietario", "gerente", "recepcionista");
    rotas.use(["/agendamentos", "/disponibilidade"], criarAutenticacao(contexto.modelos, contexto.seguranca), exigirEmpresa);
    rotas.get("/disponibilidade", controlador.disponibilidade);
    rotas.get("/agendamentos", controlador.listar);
    rotas.post("/agendamentos", atendimento, controlador.criar);
    rotas.get("/agendamentos/:id", controlador.obter);
    rotas.get("/agendamentos/:id/disponibilidade", controlador.disponibilidade);
    rotas.put("/agendamentos/:id/reagendar", atendimento, controlador.reagendar);
    rotas.post("/agendamentos/:id/confirmar", atendimento, controlador.transicao("confirmado"));
    rotas.post("/agendamentos/:id/cancelar", atendimento, controlador.transicao("cancelado"));
    rotas.post("/agendamentos/:id/iniciar", controlador.transicao("em_atendimento"));
    rotas.post("/agendamentos/:id/concluir", controlador.transicao("concluido"));
    rotas.post("/agendamentos/:id/ausencia", controlador.transicao("nao_compareceu"));
    return rotas;
}
