import { Router } from "express";
import { criarControladorPublico } from "../controladores/publico.js";
import { criarLimitador } from "../intermediarios/limites.js";
import { exigir } from "../utilitarios/erros.js";
import { slug } from "../utilitarios/validacoes.js";
import { assinaturaVigente } from "../servicos/empresa.js";

export function rotasPublicas(contexto) {
    const rotas = Router();
    const controlador = criarControladorPublico(contexto);
    rotas.get("/planos", async (requisicao, resposta) => resposta.json(await contexto.modelos.Plano.findAll({ where: { ativo: true },
        attributes: ["id", "nome", "valorMensal", "limiteProfissionais", "diasTeste", "funcionalidades"], order: [["valorMensal", "ASC"]] })));
    rotas.use("/publico/:slug", criarLimitador(120, 60000), async (requisicao, resposta, proximo) => {
        const barbearia = await contexto.modelos.Barbearia.findOne({ where: { slug: slug(requisicao.params.slug), ativo: true } });
        exigir(barbearia, "Barbearia não encontrada.", 404);
        await assinaturaVigente(contexto.modelos, barbearia.id, undefined, "agenda");
        requisicao.barbeariaPublica = barbearia;
        proximo();
    });
    rotas.get("/publico/:slug", controlador.apresentar);
    rotas.get("/publico/:slug/servicos", controlador.servicos);
    rotas.get("/publico/:slug/barbeiros", controlador.barbeiros);
    rotas.get("/publico/:slug/disponibilidade", controlador.disponibilidade);
    rotas.post("/publico/:slug/agendamentos", criarLimitador(10, 3600000), controlador.criarAgendamento);
    rotas.get("/publico/:slug/agendamentos/:id", controlador.obterAgendamento);
    rotas.get("/publico/:slug/agendamentos/:id/disponibilidade", controlador.disponibilidade);
    rotas.post("/publico/:slug/agendamentos/:id/cancelar", controlador.cancelar);
    rotas.put("/publico/:slug/agendamentos/:id/reagendar", controlador.reagendar);
    return rotas;
}
