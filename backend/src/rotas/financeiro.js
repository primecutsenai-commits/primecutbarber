import { Router } from "express";
import { criarAutenticacao, exigirEmpresa, permitir } from "../intermediarios/autenticacao.js";
import { criarLimitador } from "../intermediarios/limites.js";
import { criarControladorFinanceiro } from "../controladores/financeiro.js";
import { criarControladorRelatorios } from "../controladores/relatorios.js";

export function rotasFinanceiras(contexto) {
    const rotas = Router();
    const financeiro = criarControladorFinanceiro(contexto);
    const relatorios = criarControladorRelatorios(contexto);
    const gestao = permitir("proprietario", "gerente");
    const atendimento = permitir("proprietario", "gerente", "recepcionista");
    rotas.use(["/financeiro", "/pagamentos", "/despesas", "/comissoes", "/dashboard", "/relatorios"],
        criarAutenticacao(contexto.modelos, contexto.seguranca), exigirEmpresa);
    rotas.get("/pagamentos", atendimento, financeiro.listarPagamentos);
    rotas.post("/pagamentos", atendimento, financeiro.registrarPagamento);
    rotas.post("/pagamentos/:id/estornar", gestao, financeiro.estornarPagamento);
    rotas.get("/despesas", gestao, financeiro.listarDespesas);
    rotas.post("/despesas", gestao, financeiro.registrarDespesa);
    rotas.put("/despesas/:id", gestao, financeiro.atualizarDespesa);
    rotas.delete("/despesas/:id", gestao, financeiro.cancelarDespesa);
    rotas.get("/comissoes", permitir("proprietario", "gerente", "barbeiro"), financeiro.listarComissoes);
    rotas.post("/comissoes/:id/pagar", gestao, financeiro.pagarComissao);
    rotas.get("/financeiro", gestao, criarLimitador(30, 60000), relatorios.financeiro);
    rotas.get("/relatorios", gestao, criarLimitador(20, 60000), relatorios.relatorios);
    rotas.get("/dashboard", criarLimitador(30, 60000), relatorios.dashboard);
    return rotas;
}
