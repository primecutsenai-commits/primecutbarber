import { Op } from "sequelize";
import { centavos, decimal, saldoDecimal } from "../utilitarios/dinheiro.js";
import { partesLocais, periodo, somarDias, horarioParaUtc } from "../utilitarios/datas.js";

const entre = (intervalo) => ({ [Op.gte]: intervalo.inicio, [Op.lt]: intervalo.fim });
const somarValores = (registros) => registros.reduce((total, registro) => total + centavos(registro.valor), 0);

export async function resumoFinanceiro(modelos, barbearia, intervalo) {
    const base = { barbeariaId: barbearia.id };
    const [pagamentos, estornos, despesas, cancelamentos, comissoes] = await Promise.all([
        modelos.Pagamento.findAll({ where: { ...base, recebidoEm: entre(intervalo) } }),
        modelos.Pagamento.findAll({ where: { ...base, estornadoEm: entre(intervalo) } }),
        modelos.Despesa.findAll({ where: { ...base, pagoEm: entre(intervalo) } }),
        modelos.Despesa.findAll({ where: { ...base, canceladaEm: entre(intervalo) } }),
        modelos.Comissao.findAll({ where: { ...base, status: "paga", pagaEm: entre(intervalo) } })
    ]);
    const receitas = somarValores(pagamentos);
    const devolucoes = somarValores(estornos);
    const gastos = somarValores(despesas);
    const gastosCancelados = somarValores(cancelamentos);
    const comissoesPagas = somarValores(comissoes);
    const receitasLiquidas = receitas - devolucoes;
    const despesasLiquidas = gastos - gastosCancelados;
    const saldosAtendimentos = new Map();
    for (const [registros, sinal] of [[pagamentos, 1], [estornos, -1]]) {
        for (const registro of registros) saldosAtendimentos.set(registro.agendamentoId, (saldosAtendimentos.get(registro.agendamentoId) ?? 0) + sinal * centavos(registro.valor));
    }
    const recebimentosPositivos = [...saldosAtendimentos.values()].filter((valor) => valor > 0);
    const atendimentos = recebimentosPositivos.length;
    const porDia = new Map();
    for (let data = intervalo.dataInicio; data <= intervalo.dataFim; data = somarDias(data, 1)) porDia.set(data, 0);
    const porProfissional = new Map();
    const ids = [...new Set([...pagamentos, ...estornos].map((pagamento) => pagamento.agendamentoId))];
    const agendamentos = ids.length ? await modelos.Agendamento.findAll({ where: { barbeariaId: barbearia.id, id: ids }, attributes: ["id", "barbeiroId"] }) : [];
    const profissionais = new Map(agendamentos.map((registro) => [registro.id, registro.barbeiroId]));
    for (const [registros, campo, sinal] of [[pagamentos, "recebidoEm", 1], [estornos, "estornadoEm", -1]]) {
        for (const registro of registros) {
            const data = partesLocais(registro[campo], barbearia.fusoHorario).data;
            const valor = centavos(registro.valor) * sinal;
            porDia.set(data, (porDia.get(data) ?? 0) + valor);
            const barbeiroId = profissionais.get(registro.agendamentoId);
            porProfissional.set(barbeiroId, (porProfissional.get(barbeiroId) ?? 0) + valor);
        }
    }
    const semanas = new Map();
    const meses = new Map();
    for (const [data, valor] of porDia) {
        const diaSemana = new Date(`${data}T12:00Z`).getUTCDay();
        const segunda = somarDias(data, -(diaSemana + 6) % 7);
        semanas.set(segunda, (semanas.get(segunda) ?? 0) + valor);
        const mes = data.slice(0, 7);
        meses.set(mes, (meses.get(mes) ?? 0) + valor);
    }
    return {
        periodo: { inicio: intervalo.dataInicio, fim: intervalo.dataFim },
        receitasBrutas: decimal(receitas), estornos: decimal(devolucoes), receitasLiquidas: saldoDecimal(receitasLiquidas),
        despesasBrutas: decimal(gastos), cancelamentosDespesas: decimal(gastosCancelados), despesasLiquidas: saldoDecimal(despesasLiquidas),
        comissoesPagas: decimal(comissoesPagas), lucroOperacional: saldoDecimal(receitasLiquidas - despesasLiquidas - comissoesPagas),
        atendimentosComRecebimento: atendimentos, ticketMedio: atendimentos ? decimal(Math.round(recebimentosPositivos.reduce((total, valor) => total + valor, 0) / atendimentos)) : "0.00",
        faturamentoDiario: [...porDia].map(([data, valor]) => ({ data, valor: saldoDecimal(valor) })),
        faturamentoSemanal: [...semanas].map(([semana, valor]) => ({ semana, valor: saldoDecimal(valor) })),
        faturamentoMensal: [...meses].map(([mes, valor]) => ({ mes, valor: saldoDecimal(valor) })),
        faturamentoProfissionais: [...porProfissional].map(([barbeiroId, valor]) => ({ barbeiroId, valor: saldoDecimal(valor) }))
    };
}

export function unirIntervalos(intervalos) {
    const ordenados = intervalos.map((intervalo) => ({ inicio: Number(intervalo.inicio), fim: Number(intervalo.fim) }))
        .filter((intervalo) => intervalo.fim > intervalo.inicio).sort((primeiro, segundo) => primeiro.inicio - segundo.inicio);
    const resultado = [];
    for (const intervalo of ordenados) {
        const ultimo = resultado.at(-1);
        if (ultimo && intervalo.inicio <= ultimo.fim) ultimo.fim = Math.max(ultimo.fim, intervalo.fim);
        else resultado.push(intervalo);
    }
    return resultado;
}

function descontarBloqueios(intervalos, bloqueios) {
    let resultado = unirIntervalos(intervalos);
    for (const bloqueio of unirIntervalos(bloqueios)) {
        resultado = resultado.flatMap((intervalo) => {
            if (bloqueio.fim <= intervalo.inicio || bloqueio.inicio >= intervalo.fim) return [intervalo];
            const partes = [];
            if (bloqueio.inicio > intervalo.inicio) partes.push({ inicio: intervalo.inicio, fim: bloqueio.inicio });
            if (bloqueio.fim < intervalo.fim) partes.push({ inicio: bloqueio.fim, fim: intervalo.fim });
            return partes;
        });
    }
    return resultado;
}

export async function ocupacaoAgenda(modelos, barbearia, intervalo, barbeiroId) {
    const base = { barbeariaId: barbearia.id };
    const profissionais = await modelos.Barbeiro.findAll({ where: { ...base, ativo: true, ...(barbeiroId ? { id: barbeiroId } : {}) } });
    const [funcionamento, horarios, bloqueios, reservas] = await Promise.all([
        modelos.HorarioFuncionamento.findAll({ where: base }),
        modelos.HorarioProfissional.findAll({ where: base }),
        modelos.BloqueioAgenda.findAll({ where: { ...base, inicio: { [Op.lt]: intervalo.fim }, fim: { [Op.gt]: intervalo.inicio } } }),
        modelos.Agendamento.findAll({ where: { ...base, status: { [Op.notIn]: ["cancelado", "nao_compareceu"] }, inicio: { [Op.lt]: intervalo.fim }, fim: { [Op.gt]: intervalo.inicio } } })
    ]);
    let capacidade = 0;
    let reservado = 0;
    for (let data = intervalo.dataInicio; data <= intervalo.dataFim; data = somarDias(data, 1)) {
        const diaSemana = new Date(`${data}T12:00Z`).getUTCDay();
        for (const profissional of profissionais) {
            const intervalos = [];
            for (const horario of horarios.filter((registro) => registro.barbeiroId === profissional.id && registro.diaSemana === diaSemana)) {
                for (const expediente of funcionamento.filter((registro) => registro.diaSemana === diaSemana)) {
                    const inicio = horario.inicio > expediente.inicio ? horario.inicio : expediente.inicio;
                    const fim = horario.fim < expediente.fim ? horario.fim : expediente.fim;
                    if (inicio >= fim) continue;
                    try { intervalos.push({ inicio: horarioParaUtc(data, inicio, barbearia.fusoHorario), fim: horarioParaUtc(data, fim, barbearia.fusoHorario) }); } catch { /* Transições de fuso não geram capacidade inválida. */ }
                }
            }
            const disponiveis = descontarBloqueios(intervalos, bloqueios.filter((registro) => registro.barbeiroId === profissional.id));
            const ocupados = unirIntervalos(reservas.filter((registro) => registro.barbeiroId === profissional.id));
            for (const disponivel of disponiveis) {
                capacidade += disponivel.fim - disponivel.inicio;
                for (const ocupado of ocupados) reservado += Math.max(0, Math.min(disponivel.fim, ocupado.fim) - Math.max(disponivel.inicio, ocupado.inicio));
            }
        }
    }
    return { minutosDisponiveis: capacidade / 60000, minutosReservados: reservado / 60000,
        taxaOcupacao: capacidade ? Math.round(reservado / capacidade * 10000) / 100 : 0 };
}

export async function indicadoresAgenda(modelos, barbearia, intervalo, barbeiroId) {
    const where = { barbeariaId: barbearia.id, inicio: entre(intervalo), ...(barbeiroId ? { barbeiroId } : {}) };
    const agendamentos = await modelos.Agendamento.findAll({ where, attributes: ["id", "barbeiroId", "status", "duracaoTotal", "precoTotal"] });
    const concluidos = agendamentos.filter((registro) => registro.status === "concluido");
    const itens = concluidos.length ? await modelos.AgendamentoServico.findAll({ where: { barbeariaId: barbearia.id, agendamentoId: concluidos.map((registro) => registro.id) } }) : [];
    const servicos = new Map();
    for (const item of itens) {
        const registro = servicos.get(item.servicoId) ?? { servicoId: item.servicoId, nome: item.nome, quantidade: 0, valor: 0 };
        registro.quantidade += 1;
        registro.valor += centavos(item.preco);
        servicos.set(item.servicoId, registro);
    }
    const profissionais = await modelos.Barbeiro.findAll({ where: { barbeariaId: barbearia.id, ...(barbeiroId ? { id: barbeiroId } : {}) }, attributes: ["id", "nome"] });
    const desempenho = profissionais.map((profissional) => {
        const registros = agendamentos.filter((registro) => registro.barbeiroId === profissional.id);
        const finalizados = registros.filter((registro) => registro.status === "concluido");
        return { barbeiroId: profissional.id, nome: profissional.nome, agendamentos: registros.length,
            concluidos: finalizados.length, cancelados: registros.filter((registro) => registro.status === "cancelado").length,
            valorServicosConcluidos: decimal(finalizados.reduce((total, registro) => total + centavos(registro.precoTotal), 0)) };
    });
    return {
        agendamentos: agendamentos.length, atendimentosConcluidos: concluidos.length,
        agendamentosCancelados: agendamentos.filter((registro) => registro.status === "cancelado").length,
        ausencias: agendamentos.filter((registro) => registro.status === "nao_compareceu").length,
        servicosMaisRealizados: [...servicos.values()].sort((primeiro, segundo) => segundo.quantidade - primeiro.quantidade).map((registro) => ({ ...registro, valor: decimal(registro.valor) })),
        desempenhoProfissionais: desempenho,
        ...(await ocupacaoAgenda(modelos, barbearia, intervalo, barbeiroId))
    };
}

export function periodoMensal(barbearia) {
    const hoje = partesLocais(new Date(), barbearia.fusoHorario).data;
    return periodo({ inicio: `${hoje.slice(0, 7)}-01`, fim: hoje }, barbearia.fusoHorario);
}
