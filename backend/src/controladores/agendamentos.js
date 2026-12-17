import { Op } from "sequelize";
import * as validar from "../utilitarios/validacoes.js";
import { periodo } from "../utilitarios/datas.js";
import { exigir } from "../utilitarios/erros.js";
import { consultarDisponibilidade, disponibilidadeSegura } from "../servicos/disponibilidade.js";
import { salvarAgendamento, alterarStatus, resumoAgendamento, validarAcessoProfissional, itensPreservados } from "../servicos/agendamentos.js";
import { buscarRegistro } from "../servicos/empresa.js";

export function dadosConsultaDisponibilidade(consulta) {
    exigir(typeof consulta.servicos === "string", "Informe os serviços separados por vírgula.");
    return { data: consulta.data, barbeiroId: consulta.barbeiroId, servicos: consulta.servicos.split(",") };
}

export function criarControladorAgendamentos(contexto) {
    const { modelos } = contexto;
    const inclusoes = [
        { model: modelos.Cliente, attributes: ["id", "nome", "telefone"] },
        { model: modelos.Barbeiro, attributes: ["id", "nome", "foto"] },
        { model: modelos.AgendamentoServico, as: "itens", attributes: ["id", "servicoId", "nome", "preco", "duracao"] }
    ];

    return {
        async disponibilidade(requisicao, resposta) {
            const dados = dadosConsultaDisponibilidade(requisicao.query);
            await validarAcessoProfissional(modelos, requisicao.usuario, validar.inteiro(dados.barbeiroId, "Profissional"));
            const registro = requisicao.params.id ? await buscarRegistro(modelos.Agendamento, requisicao.params.id, requisicao.usuario.barbeariaId) : undefined;
            if (registro) await validarAcessoProfissional(modelos, requisicao.usuario, registro.barbeiroId);
            const itens = registro ? await itensPreservados(modelos, registro, dados.servicos) : undefined;
            return resposta.json(disponibilidadeSegura(await consultarDisponibilidade(contexto, requisicao.barbearia, dados, undefined, registro?.id, itens)));
        },
        async listar(requisicao, resposta) {
            const intervalo = periodo(requisicao.query, requisicao.barbearia.fusoHorario);
            const where = { barbeariaId: requisicao.usuario.barbeariaId, inicio: { [Op.gte]: intervalo.inicio, [Op.lt]: intervalo.fim } };
            if (requisicao.query.barbeiroId) where.barbeiroId = validar.inteiro(requisicao.query.barbeiroId, "Profissional");
            if (requisicao.query.clienteId) where.clienteId = validar.inteiro(requisicao.query.clienteId, "Cliente");
            if (requisicao.query.status) {
                exigir(["pendente", "confirmado", "em_atendimento", "concluido", "cancelado", "nao_compareceu"].includes(requisicao.query.status), "Status inválido.");
                where.status = requisicao.query.status;
            }
            if (requisicao.usuario.perfil === "barbeiro") {
                const barbeiro = await modelos.Barbeiro.findOne({ where: { barbeariaId: requisicao.usuario.barbeariaId, usuarioId: requisicao.usuario.id } });
                exigir(barbeiro, "Conta sem profissional vinculado.", 403);
                exigir(!where.barbeiroId || where.barbeiroId === barbeiro.id, "Você não tem acesso a este profissional.", 403);
                where.barbeiroId = barbeiro.id;
            }
            const { limit, offset, pagina, limite } = validar.paginacao(requisicao.query);
            const { rows, count } = await modelos.Agendamento.findAndCountAll({ where, include: inclusoes,
                attributes: { exclude: ["tokenPublicoHash"] }, distinct: true, limit, offset, order: [["inicio", "ASC"], ["id", "ASC"]] });
            return resposta.json({ dados: rows, total: count, pagina, limite });
        },
        async obter(requisicao, resposta) {
            const registro = await modelos.Agendamento.findOne({ where: { id: validar.inteiro(requisicao.params.id, "Agendamento"), barbeariaId: requisicao.usuario.barbeariaId },
                include: inclusoes, attributes: { exclude: ["tokenPublicoHash"] } });
            exigir(registro, "Agendamento não encontrado.", 404);
            await validarAcessoProfissional(modelos, requisicao.usuario, registro.barbeiroId);
            return resposta.json(registro);
        },
        async criar(requisicao, resposta) {
            const resultado = await salvarAgendamento(contexto, requisicao.usuario.barbeariaId, requisicao.body, { usuario: requisicao.usuario });
            return resposta.status(201).json(resumoAgendamento(resultado.agendamento));
        },
        async reagendar(requisicao, resposta) {
            const resultado = await salvarAgendamento(contexto, requisicao.usuario.barbeariaId, requisicao.body, { id: requisicao.params.id, usuario: requisicao.usuario });
            return resposta.json(resumoAgendamento(resultado.agendamento));
        },
        transicao(status) {
            return async (requisicao, resposta) => resposta.json(resumoAgendamento(await alterarStatus(contexto, requisicao.usuario.barbeariaId, requisicao.params.id, status, requisicao.usuario)));
        }
    };
}
