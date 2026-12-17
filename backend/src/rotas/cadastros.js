import { Router } from "express";
import { criarAutenticacao, exigirEmpresa, permitir } from "../intermediarios/autenticacao.js";
import { criarControladorCadastros } from "../controladores/cadastros.js";
import { criarControladorHorarios } from "../controladores/horarios.js";

export function rotasCadastros(contexto) {
    const rotas = Router();
    const cadastros = criarControladorCadastros(contexto);
    const horarios = criarControladorHorarios(contexto);
    const gestao = permitir("proprietario", "gerente");
    const atendimento = permitir("proprietario", "gerente", "recepcionista");
    const proprietario = permitir("proprietario");
    rotas.use(["/barbearia", "/usuarios", "/clientes", "/servicos", "/barbeiros", "/horarios-funcionamento", "/bloqueios-agenda"],
        criarAutenticacao(contexto.modelos, contexto.seguranca), exigirEmpresa);
    rotas.get("/barbearia", cadastros.obterBarbearia);
    rotas.put("/barbearia", gestao, cadastros.atualizarBarbearia);
    rotas.get("/usuarios", proprietario, cadastros.listarUsuarios);
    rotas.post("/usuarios", proprietario, cadastros.criarUsuario);
    rotas.put("/usuarios/:id", proprietario, cadastros.atualizarUsuario);
    rotas.delete("/usuarios/:id", proprietario, (requisicao, resposta) => {
        requisicao.body = { ativo: false }; return cadastros.atualizarUsuario(requisicao, resposta);
    });
    rotas.get("/clientes", atendimento, cadastros.listarClientes);
    rotas.post("/clientes", atendimento, cadastros.criarCliente);
    rotas.get("/clientes/:id", atendimento, cadastros.obterCliente);
    rotas.put("/clientes/:id", atendimento, cadastros.atualizarCliente);
    rotas.delete("/clientes/:id", atendimento, (requisicao, resposta) => {
        requisicao.body = { ativo: false }; return cadastros.atualizarCliente(requisicao, resposta);
    });
    rotas.get("/clientes/:id/historico", atendimento, cadastros.historicoCliente);
    rotas.get("/servicos", cadastros.listarServicos);
    rotas.post("/servicos", gestao, cadastros.criarServico);
    rotas.get("/servicos/:id", cadastros.obterServico);
    rotas.put("/servicos/:id", gestao, cadastros.atualizarServico);
    rotas.delete("/servicos/:id", gestao, (requisicao, resposta) => {
        requisicao.body = { ativo: false }; return cadastros.atualizarServico(requisicao, resposta);
    });
    rotas.get("/barbeiros", cadastros.listarBarbeiros);
    rotas.post("/barbeiros", gestao, cadastros.criarBarbeiro);
    rotas.get("/barbeiros/:id", cadastros.obterBarbeiro);
    rotas.put("/barbeiros/:id", gestao, cadastros.atualizarBarbeiro);
    rotas.delete("/barbeiros/:id", gestao, (requisicao, resposta) => {
        requisicao.body = { ativo: false }; return cadastros.atualizarBarbeiro(requisicao, resposta);
    });
    rotas.get("/barbeiros/:id/historico", cadastros.historicoBarbeiro);
    rotas.get("/horarios-funcionamento", horarios.listarFuncionamento);
    rotas.put("/horarios-funcionamento", gestao, horarios.salvarFuncionamento);
    rotas.get("/barbeiros/:id/horarios", horarios.listarProfissional);
    rotas.put("/barbeiros/:id/horarios", gestao, horarios.salvarProfissional);
    rotas.get("/bloqueios-agenda", horarios.listarBloqueios);
    rotas.post("/bloqueios-agenda", gestao, horarios.criarBloqueio);
    rotas.delete("/bloqueios-agenda/:id", gestao, horarios.excluirBloqueio);
    return rotas;
}
