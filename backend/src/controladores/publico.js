import { Op } from "sequelize";
import * as validar from "../utilitarios/validacoes.js";
import { dadosConsultaDisponibilidade } from "./agendamentos.js";
import { consultarDisponibilidade, disponibilidadeSegura } from "../servicos/disponibilidade.js";
import { salvarAgendamento, resumoPublico, validarTokenPublico, alterarStatus, itensPreservados } from "../servicos/agendamentos.js";

export function criarControladorPublico(contexto) {
    const { modelos } = contexto;
    return {
        async apresentar(requisicao, resposta) {
            const barbearia = requisicao.barbeariaPublica;
            const horarios = await modelos.HorarioFuncionamento.findAll({ where: { barbeariaId: barbearia.id }, attributes: ["diaSemana", "inicio", "fim"], order: [["diaSemana", "ASC"], ["inicio", "ASC"]] });
            const { id, nome, slug, logotipo, endereco, telefone, whatsapp, descricao, fusoHorario, corPrimaria } = barbearia;
            return resposta.json({ id, nome, slug, logotipo, endereco, telefone, whatsapp, descricao, fusoHorario, corPrimaria, horarios });
        },
        async servicos(requisicao, resposta) {
            const { pagina, limite, limit, offset } = validar.paginacao(requisicao.query);
            const resultado = await modelos.Servico.findAndCountAll({ where: { barbeariaId: requisicao.barbeariaPublica.id, ativo: true },
                attributes: ["id", "nome", "descricao", "preco", "duracao"], limit, offset, order: [["nome", "ASC"]] });
            return resposta.json({ dados: resultado.rows, total: resultado.count, pagina, limite });
        },
        async barbeiros(requisicao, resposta) {
            const where = { barbeariaId: requisicao.barbeariaPublica.id, ativo: true };
            if (requisicao.query.servicos) {
                const ids = validar.listaIds(String(requisicao.query.servicos).split(","));
                const vinculos = await modelos.BarbeiroServico.findAll({ where: { barbeariaId: where.barbeariaId, servicoId: ids }, attributes: ["barbeiroId", "servicoId"] });
                const quantidades = new Map();
                for (const vinculo of vinculos) quantidades.set(vinculo.barbeiroId, (quantidades.get(vinculo.barbeiroId) ?? 0) + 1);
                where.id = { [Op.in]: [...quantidades].filter(([, quantidade]) => quantidade === ids.length).map(([id]) => id) };
            }
            const { pagina, limite, limit, offset } = validar.paginacao(requisicao.query);
            const resultado = await modelos.Barbeiro.findAndCountAll({ where, attributes: ["id", "nome", "foto", "especialidades"], limit, offset, order: [["nome", "ASC"]] });
            return resposta.json({ dados: resultado.rows, total: resultado.count, pagina, limite });
        },
        async disponibilidade(requisicao, resposta) {
            const dados = dadosConsultaDisponibilidade(requisicao.query);
            const registro = requisicao.params.id ? await validarTokenPublico(modelos, requisicao.barbeariaPublica.id, requisicao.params.id, requisicao.get("Authorization")) : undefined;
            const itens = registro ? await itensPreservados(modelos, registro, dados.servicos) : undefined;
            return resposta.json(disponibilidadeSegura(await consultarDisponibilidade(contexto, requisicao.barbeariaPublica, dados, undefined, registro?.id, itens)));
        },
        async criarAgendamento(requisicao, resposta) {
            const resultado = await salvarAgendamento(contexto, requisicao.barbeariaPublica.id, requisicao.body, { origem: "publico" });
            return resposta.status(201).json({ ...resumoPublico(resultado.agendamento), tokenAgendamento: resultado.tokenAgendamento });
        },
        async obterAgendamento(requisicao, resposta) {
            const registro = await validarTokenPublico(modelos, requisicao.barbeariaPublica.id, requisicao.params.id, requisicao.get("Authorization"));
            const itens = await modelos.AgendamentoServico.findAll({ where: { barbeariaId: requisicao.barbeariaPublica.id, agendamentoId: registro.id }, attributes: ["nome", "preco", "duracao"] });
            return resposta.json({ ...resumoPublico(registro), servicos: itens });
        },
        async cancelar(requisicao, resposta) {
            const registro = await alterarStatus(contexto, requisicao.barbeariaPublica.id, requisicao.params.id, "cancelado", undefined, requisicao.get("Authorization") ?? "");
            return resposta.json(resumoPublico(registro));
        },
        async reagendar(requisicao, resposta) {
            const resultado = await salvarAgendamento(contexto, requisicao.barbeariaPublica.id, requisicao.body,
                { origem: "publico", id: requisicao.params.id, autorizacaoPublica: requisicao.get("Authorization") ?? "" });
            return resposta.json(resumoPublico(resultado.agendamento));
        }
    };
}
