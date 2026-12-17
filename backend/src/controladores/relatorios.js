import { Op } from "sequelize";
import { exigir } from "../utilitarios/erros.js";
import { periodo, partesLocais } from "../utilitarios/datas.js";
import { assinaturaVigente } from "../servicos/empresa.js";
import { resumoFinanceiro, indicadoresAgenda, periodoMensal } from "../servicos/relatorios.js";

export function criarControladorRelatorios({ modelos }) {
    return {
        async financeiro(requisicao, resposta) {
            await assinaturaVigente(modelos, requisicao.usuario.barbeariaId, undefined, "financeiro");
            return resposta.json(await resumoFinanceiro(modelos, requisicao.barbearia, periodo(requisicao.query, requisicao.barbearia.fusoHorario)));
        },
        async relatorios(requisicao, resposta) {
            await assinaturaVigente(modelos, requisicao.usuario.barbeariaId, undefined, "relatorios");
            const intervalo = periodo(requisicao.query, requisicao.barbearia.fusoHorario);
            const [financeiro, agenda] = await Promise.all([resumoFinanceiro(modelos, requisicao.barbearia, intervalo), indicadoresAgenda(modelos, requisicao.barbearia, intervalo)]);
            return resposta.json({ financeiro, agenda });
        },
        async dashboard(requisicao, resposta) {
            const barbearia = requisicao.barbearia;
            const hoje = partesLocais(new Date(), barbearia.fusoHorario).data;
            const intervalo = periodo({ inicio: requisicao.query.inicio ?? `${hoje.slice(0, 7)}-01`, fim: requisicao.query.fim ?? hoje }, barbearia.fusoHorario);
            let barbeiroId;
            if (requisicao.usuario.perfil === "barbeiro") {
                const barbeiro = await modelos.Barbeiro.findOne({ where: { barbeariaId: barbearia.id, usuarioId: requisicao.usuario.id } });
                exigir(barbeiro, "Conta sem profissional vinculado.", 403);
                barbeiroId = barbeiro.id;
            }
            const dia = periodo({ inicio: hoje, fim: hoje }, barbearia.fusoHorario);
            const base = { barbeariaId: barbearia.id, ...(barbeiroId ? { barbeiroId } : {}) };
            const [agenda, agendamentosDia, proximos, clientes, novosClientes] = await Promise.all([
                indicadoresAgenda(modelos, barbearia, intervalo, barbeiroId),
                modelos.Agendamento.findAll({ where: { ...base, inicio: { [Op.gte]: dia.inicio, [Op.lt]: dia.fim } }, attributes: { exclude: ["tokenPublicoHash"] }, order: [["inicio", "ASC"]], limit: 100 }),
                modelos.Agendamento.findAll({ where: { ...base, inicio: { [Op.gte]: new Date() }, status: ["pendente", "confirmado"] }, attributes: { exclude: ["tokenPublicoHash"] }, order: [["inicio", "ASC"]], limit: 10 }),
                barbeiroId ? Promise.resolve(null) : modelos.Cliente.count({ where: { barbeariaId: barbearia.id } }),
                barbeiroId ? Promise.resolve(null) : modelos.Cliente.count({ where: { barbeariaId: barbearia.id, criadoEm: { [Op.gte]: intervalo.inicio, [Op.lt]: intervalo.fim } } })
            ]);
            let financeiro = null;
            if (["proprietario", "gerente"].includes(requisicao.usuario.perfil)) {
                const assinatura = await modelos.Assinatura.findOne({ where: { barbeariaId: barbearia.id } });
                const plano = assinatura ? await modelos.Plano.findByPk(assinatura.planoId) : null;
                if (plano?.funcionalidades.includes("financeiro")) {
                    const [selecionado, diario, mensal] = await Promise.all([
                        resumoFinanceiro(modelos, barbearia, intervalo), resumoFinanceiro(modelos, barbearia, dia), resumoFinanceiro(modelos, barbearia, periodoMensal(barbearia))
                    ]);
                    financeiro = { ...selecionado, faturamentoHoje: diario.receitasLiquidas, faturamentoMes: mensal.receitasLiquidas };
                }
            }
            return resposta.json({ periodo: { inicio: intervalo.dataInicio, fim: intervalo.dataFim }, agenda, clientesCadastrados: clientes, novosClientes,
                agendamentosDia, proximosAgendamentos: proximos, financeiro });
        }
    };
}
