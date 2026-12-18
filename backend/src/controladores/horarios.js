import { Op } from "sequelize";
import * as validar from "../utilitarios/validacoes.js";
import { minutos, instante, periodo } from "../utilitarios/datas.js";
import { exigir } from "../utilitarios/erros.js";
import { alterarEmpresa, buscarRegistro } from "../servicos/empresa.js";

export function validarHorarios(dados) {
    exigir(Array.isArray(dados) && dados.length <= 42, "Informe até 42 períodos semanais.");
    const horarios = dados.map((registro) => {
        validar.objeto(registro, ["diaSemana", "inicio", "fim"]);
        const diaSemana = validar.inteiro(registro.diaSemana, "Dia da semana", 0, 6);
        const inicio = minutos(registro.inicio);
        const fim = minutos(registro.fim, true);
        exigir(fim - inicio >= 5, "O fim de cada período deve ser pelo menos cinco minutos após o início.");
        return { diaSemana, inicio: registro.inicio, fim: registro.fim };
    }).sort((primeiro, segundo) => primeiro.diaSemana - segundo.diaSemana || primeiro.inicio.localeCompare(segundo.inicio));
    for (let indice = 1; indice < horarios.length; indice += 1) {
        const anterior = horarios[indice - 1];
        const atual = horarios[indice];
        exigir(anterior.diaSemana !== atual.diaSemana || anterior.fim <= atual.inicio, "Os períodos de um mesmo dia não podem se sobrepor.");
    }
    const normalizados = [];
    for (const horario of horarios) {
        const anterior = normalizados.at(-1);
        if (anterior && anterior.diaSemana === horario.diaSemana && anterior.fim === horario.inicio) anterior.fim = horario.fim;
        else normalizados.push({ ...horario });
    }
    return normalizados;
}

export function criarControladorHorarios(contexto) {
    const { modelos } = contexto;

    async function profissional(requisicao, transacao) {
        const barbeiro = await buscarRegistro(modelos.Barbeiro, requisicao.params.id, requisicao.usuario.barbeariaId, { transaction: transacao });
        exigir(requisicao.usuario.perfil !== "barbeiro" || barbeiro.usuarioId === requisicao.usuario.id, "Você não tem acesso a este profissional.", 403);
        return barbeiro;
    }

    return {
        async listarFuncionamento(requisicao, resposta) {
            return resposta.json(await modelos.HorarioFuncionamento.findAll({ where: { barbeariaId: requisicao.usuario.barbeariaId }, order: [["diaSemana", "ASC"], ["inicio", "ASC"]] }));
        },
        async salvarFuncionamento(requisicao, resposta) {
            validar.objeto(requisicao.body, ["horarios"]);
            const horarios = validarHorarios(requisicao.body.horarios);
            const registros = await alterarEmpresa(contexto, requisicao.usuario.barbeariaId, async ({ transacao }) => {
                await modelos.HorarioFuncionamento.destroy({ where: { barbeariaId: requisicao.usuario.barbeariaId }, transaction: transacao });
                return modelos.HorarioFuncionamento.bulkCreate(horarios.map((horario) => ({ ...horario, barbeariaId: requisicao.usuario.barbeariaId })), { transaction: transacao });
            });
            return resposta.json(registros);
        },
        async listarProfissional(requisicao, resposta) {
            const barbeiro = await profissional(requisicao);
            return resposta.json(await modelos.HorarioProfissional.findAll({ where: { barbeariaId: requisicao.usuario.barbeariaId, barbeiroId: barbeiro.id }, order: [["diaSemana", "ASC"], ["inicio", "ASC"]] }));
        },
        async salvarProfissional(requisicao, resposta) {
            validar.objeto(requisicao.body, ["horarios"]);
            const horarios = validarHorarios(requisicao.body.horarios);
            const registros = await alterarEmpresa(contexto, requisicao.usuario.barbeariaId, async ({ transacao }) => {
                const barbeiro = await profissional(requisicao, transacao);
                const funcionamento = await modelos.HorarioFuncionamento.findAll({ where: { barbeariaId: requisicao.usuario.barbeariaId }, transaction: transacao });
                for (const horario of horarios) {
                    exigir(funcionamento.some((periodo) => periodo.diaSemana === horario.diaSemana && periodo.inicio <= horario.inicio && periodo.fim >= horario.fim),
                        "O horário profissional deve estar dentro de um período de funcionamento da barbearia.");
                }
                await modelos.HorarioProfissional.destroy({ where: { barbeariaId: requisicao.usuario.barbeariaId, barbeiroId: barbeiro.id }, transaction: transacao });
                return modelos.HorarioProfissional.bulkCreate(horarios.map((horario) => ({ ...horario, barbeariaId: requisicao.usuario.barbeariaId, barbeiroId: barbeiro.id })), { transaction: transacao });
            });
            return resposta.json(registros);
        },
        async listarBloqueios(requisicao, resposta) {
            const intervalo = periodo(requisicao.query, requisicao.barbearia.fusoHorario);
            const where = { barbeariaId: requisicao.usuario.barbeariaId, inicio: { [Op.lt]: intervalo.fim }, fim: { [Op.gt]: intervalo.inicio } };
            if (requisicao.query.barbeiroId) where.barbeiroId = validar.inteiro(requisicao.query.barbeiroId, "Profissional");
            if (requisicao.usuario.perfil === "barbeiro") {
                const barbeiro = await modelos.Barbeiro.findOne({ where: { barbeariaId: requisicao.usuario.barbeariaId, usuarioId: requisicao.usuario.id } });
                exigir(barbeiro, "Conta sem profissional vinculado.", 403);
                exigir(!where.barbeiroId || where.barbeiroId === barbeiro.id, "Você não tem acesso a este profissional.", 403);
                where.barbeiroId = barbeiro.id;
            }
            const { limit, offset, pagina, limite } = validar.paginacao(requisicao.query);
            const { rows, count } = await modelos.BloqueioAgenda.findAndCountAll({ where, limit, offset, order: [["inicio", "ASC"]] });
            return resposta.json({ dados: rows, total: count, pagina, limite });
        },
        async criarBloqueio(requisicao, resposta) {
            const dados = validar.objeto(requisicao.body, ["barbeiroId", "inicio", "fim", "motivo"]);
            const inicio = instante(dados.inicio, "Início");
            const fim = instante(dados.fim, "Fim");
            exigir(fim > inicio && fim > new Date() && fim - inicio <= 366 * 86400000, "Informe um bloqueio de até 366 dias, com fim no futuro e após o início.");
            const registro = await alterarEmpresa(contexto, requisicao.usuario.barbeariaId, async ({ transacao }) => {
                const barbeiro = await buscarRegistro(modelos.Barbeiro, dados.barbeiroId, requisicao.usuario.barbeariaId, { transaction: transacao });
                const conflitos = await modelos.Agendamento.count({ where: { barbeariaId: requisicao.usuario.barbeariaId, barbeiroId: barbeiro.id,
                    status: ["pendente", "confirmado", "em_atendimento"], inicio: { [Op.lt]: fim }, fim: { [Op.gt]: inicio } }, transaction: transacao });
                exigir(conflitos === 0, "Reagende ou cancele os agendamentos antes de bloquear esse período.", 409);
                return modelos.BloqueioAgenda.create({ barbeariaId: requisicao.usuario.barbeariaId, barbeiroId: barbeiro.id, inicio, fim,
                    motivo: validar.opcional(dados.motivo, "Motivo") }, { transaction: transacao });
            });
            return resposta.status(201).json(registro);
        },
        async excluirBloqueio(requisicao, resposta) {
            await alterarEmpresa(contexto, requisicao.usuario.barbeariaId, async ({ transacao }) => {
                const registro = await buscarRegistro(modelos.BloqueioAgenda, requisicao.params.id, requisicao.usuario.barbeariaId, { transaction: transacao });
                await registro.destroy({ transaction: transacao });
            });
            return resposta.status(204).end();
        }
    };
}
