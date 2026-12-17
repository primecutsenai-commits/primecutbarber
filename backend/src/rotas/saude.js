import { Router } from "express";

const rotasSaude = Router();

// Confirma a resposta HTTP; não executa uma consulta ao banco a cada chamada.
rotasSaude.get("/saude", (requisicao, resposta) => {
    return resposta.status(200).json({
        mensagem: "API PrimeCut em funcionamento."
    });
});

export default rotasSaude;
