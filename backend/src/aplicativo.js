import express from "express";
import rotasSaude from "./rotas/saude.js";

const aplicativo = express();

aplicativo.disable("x-powered-by");
aplicativo.use(express.json({ limit: "16kb" }));
aplicativo.use("/api/v1", rotasSaude);

aplicativo.use((requisicao, resposta) => {
    return resposta.status(404).json({ mensagem: "Rota não encontrada." });
});

// O Express reconhece o tratamento de erros pelos quatro parâmetros.
aplicativo.use((erro, requisicao, resposta, proximo) => {
    if (erro.type === "entity.parse.failed") {
        return resposta.status(400).json({ mensagem: "O corpo da requisição deve conter um JSON válido." });
    }

    if (erro.type === "entity.too.large") {
        return resposta.status(413).json({ mensagem: "O corpo da requisição excede o limite de 16 KB." });
    }

    return resposta.status(500).json({ mensagem: "Erro interno do servidor." });
});

// Separar o aplicativo da escuta HTTP permite testá-lo em uma porta temporária.
export default aplicativo;
