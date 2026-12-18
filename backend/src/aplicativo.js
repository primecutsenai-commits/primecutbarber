import express from "express";
import rotasSaude from "./rotas/saude.js";
import { rotasAutenticacao } from "./rotas/autenticacao.js";
import { ErroAplicacao } from "./utilitarios/erros.js";
import { rotasCadastros } from "./rotas/cadastros.js";
import { rotasAgendamentos } from "./rotas/agendamentos.js";
import { rotasPublicas } from "./rotas/publico.js";
import { rotasFinanceiras } from "./rotas/financeiro.js";
import { rotasPlataforma } from "./rotas/plataforma.js";

export function criarAplicativo(contexto) {
    const aplicativo = express();
    aplicativo.disable("x-powered-by");
    aplicativo.set("query parser", "simple");
    aplicativo.set("json escape", true);
    aplicativo.use((requisicao, resposta, proximo) => {
        resposta.set({ "X-Content-Type-Options": "nosniff", "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" });
        const origem = requisicao.get("Origin");
        if (origem) {
            const propriaOrigem = `${requisicao.protocol}://${requisicao.get("host")}`;
            if (origem !== propriaOrigem && !contexto?.seguranca.origens.includes(origem)) {
                return resposta.status(403).json({ mensagem: "Origem não permitida." });
            }
            resposta.vary("Origin");
            resposta.set("Access-Control-Allow-Origin", origem);
            resposta.set("Access-Control-Allow-Headers", "Authorization, Content-Type, Idempotency-Key");
            resposta.set("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS");
        }
        if (requisicao.method === "OPTIONS") return resposta.sendStatus(204);
        proximo();
    });
    aplicativo.use(express.json({ limit: "16kb" }));
    aplicativo.use("/api/v1", rotasSaude);
    if (contexto) {
        aplicativo.use("/api/v1", rotasPublicas(contexto));
        aplicativo.use("/api/v1/autenticacao", rotasAutenticacao(contexto));
        aplicativo.use("/api/v1", rotasCadastros(contexto));
        aplicativo.use("/api/v1", rotasAgendamentos(contexto));
        aplicativo.use("/api/v1", rotasFinanceiras(contexto));
        aplicativo.use("/api/v1", rotasPlataforma(contexto));
    }
    aplicativo.use((requisicao, resposta) => resposta.status(404).json({ mensagem: "Rota não encontrada." }));
    aplicativo.use((erro, requisicao, resposta, proximo) => {
        if (resposta.headersSent) return proximo(erro);
        if (erro instanceof ErroAplicacao) return resposta.status(erro.codigo).json({ mensagem: erro.message });
        if (erro.type === "entity.parse.failed") {
            return resposta.status(400).json({ mensagem: "O corpo da requisição deve conter um JSON válido." });
        }
        if (erro.type === "entity.too.large") {
            return resposta.status(413).json({ mensagem: "O corpo da requisição excede o limite de 16 KB." });
        }
        if (erro.name === "SequelizeUniqueConstraintError") {
            return resposta.status(409).json({ mensagem: "Já existe um registro com esses dados exclusivos." });
        }
        if (["SequelizeValidationError", "SequelizeForeignKeyConstraintError"].includes(erro.name)
            || erro.original?.code === "ER_CHECK_CONSTRAINT_VIOLATED") {
            return resposta.status(400).json({ mensagem: "Os dados informados violam as regras do cadastro." });
        }
        if ([400, 415].includes(erro.status)) {
            return resposta.status(erro.status).json({ mensagem: "Formato de requisição não suportado." });
        }
        console.error("Falha interna ao processar uma requisição.");
        return resposta.status(500).json({ mensagem: "Erro interno do servidor." });
    });
    return aplicativo;
}

// Sem contexto, os testes HTTP podem verificar a saúde sem acessar o banco.
export default criarAplicativo();
