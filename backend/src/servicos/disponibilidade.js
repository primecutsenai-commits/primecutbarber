import { Op } from "sequelize";
import { buscarRegistro, assinaturaVigente } from "./empresa.js";
import { exigir } from "../utilitarios/erros.js";
import { inteiro, listaIds } from "../utilitarios/validacoes.js";
import { validarData, partesLocais, somarDias, minutos, horaDeMinutos, horarioParaUtc, inicioDia, sobrepoe } from "../utilitarios/datas.js";
import { centavos, decimal } from "../utilitarios/dinheiro.js";

export async function consultarDisponibilidade({ modelos }, barbearia, dados, transacao, ignorarId, itensPreservados) {
    const data = validarData(dados.data);
    const hoje = partesLocais(new Date(), barbearia.fusoHorario).data;
    exigir(data >= hoje && data <= somarDias(hoje, 180), "Consulte datas entre hoje e os próximos 180 dias.");
    await assinaturaVigente(modelos, barbearia.id, transacao, "agenda");
    const barbeiro = await buscarRegistro(modelos.Barbeiro, inteiro(dados.barbeiroId, "Profissional"), barbearia.id, { transaction: transacao });
    exigir(barbeiro.ativo, "Profissional indisponível.", 404);
    const ids = listaIds(dados.servicos);
    const servicos = await modelos.Servico.findAll({ where: { id: ids, barbeariaId: barbearia.id, ativo: true }, transaction: transacao });
    exigir(servicos.length === ids.length, "Há serviços indisponíveis.", 404);
    const habilitacoes = await modelos.BarbeiroServico.count({ where: { barbeariaId: barbearia.id, barbeiroId: barbeiro.id, servicoId: ids }, transaction: transacao });
    exigir(habilitacoes === ids.length, "O profissional não realiza todos os serviços selecionados.");
    const itens = itensPreservados ?? servicos.map((servico) => ({ id: servico.id, nome: servico.nome, preco: servico.preco, duracao: servico.duracao }));
    const duracaoTotal = itens.reduce((total, servico) => total + servico.duracao, 0);
    exigir(duracaoTotal <= 720, "A duração total não pode ultrapassar 12 horas.");
    const precoTotal = decimal(itens.reduce((total, servico) => total + centavos(servico.preco), 0));
    centavos(precoTotal, "Preço total");
    const diaSemana = new Date(`${data}T12:00Z`).getUTCDay();
    const condicao = { barbeariaId: barbearia.id, diaSemana };
    const funcionamento = await modelos.HorarioFuncionamento.findAll({ where: condicao, transaction: transacao });
    const periodos = await modelos.HorarioProfissional.findAll({ where: { ...condicao, barbeiroId: barbeiro.id }, transaction: transacao });
    const inicio = inicioDia(data, barbearia.fusoHorario);
    const fim = inicioDia(somarDias(data, 1), barbearia.fusoHorario);
    const intervalo = { barbeariaId: barbearia.id, barbeiroId: barbeiro.id, inicio: { [Op.lt]: fim }, fim: { [Op.gt]: inicio } };
    const bloqueios = await modelos.BloqueioAgenda.findAll({ where: intervalo, transaction: transacao });
    const agendamentos = await modelos.Agendamento.findAll({ where: { ...intervalo,
        status: { [Op.notIn]: ["cancelado", "nao_compareceu"] }, ...(ignorarId ? { id: { [Op.ne]: ignorarId } } : {}) }, transaction: transacao });
    const horarios = new Map();
    for (const periodo of periodos) {
        for (const expediente of funcionamento) {
            const inicioMinutos = Math.max(minutos(periodo.inicio), minutos(expediente.inicio));
            const fimMinutos = Math.min(minutos(periodo.fim, true), minutos(expediente.fim, true));
            const primeiro = Math.ceil(inicioMinutos / barbearia.intervaloAgenda) * barbearia.intervaloAgenda;
            for (let minuto = primeiro; minuto + duracaoTotal <= fimMinutos; minuto += barbearia.intervaloAgenda) {
                const hora = horaDeMinutos(minuto);
                let inicioReserva;
                let fimReserva;
                try {
                    inicioReserva = horarioParaUtc(data, hora, barbearia.fusoHorario);
                    fimReserva = horarioParaUtc(data, horaDeMinutos(minuto + duracaoTotal), barbearia.fusoHorario);
                } catch { continue; }
                if (inicioReserva <= new Date() || fimReserva - inicioReserva !== duracaoTotal * 60000) continue;
                const ocupado = [...bloqueios, ...agendamentos].some((registro) => sobrepoe(inicioReserva, fimReserva, registro.inicio, registro.fim));
                if (!ocupado) horarios.set(hora, { hora, inicio: inicioReserva, fim: fimReserva });
            }
        }
    }
    return { data, fusoHorario: barbearia.fusoHorario, barbeiro: { id: barbeiro.id, nome: barbeiro.nome },
        servicos: itens,
        precoTotal, duracaoTotal, percentualComissao: barbeiro.percentualComissao,
        horarios: [...horarios.values()].sort((primeiro, segundo) => primeiro.hora.localeCompare(segundo.hora)) };
}

export function disponibilidadeSegura(disponibilidade) {
    const { percentualComissao, ...resultado } = disponibilidade;
    return resultado;
}
