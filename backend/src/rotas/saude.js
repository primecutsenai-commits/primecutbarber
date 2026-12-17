import { Router } from "express";

const rotasSaude = Router();

// Confirma que a API responde; a conexão com o banco será implementada depois.
rotasSaude.get("/saude", (requisicao, resposta) => {
    return resposta.status(200).json({
        mensagem: "API PrimeCut em funcionamento."
    });
});

export default rotasSaude;
