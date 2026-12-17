import { Op } from "sequelize";
import * as validar from "../utilitarios/validacoes.js";
import { exigir } from "../utilitarios/erros.js";
import { centavos, decimal } from "../utilitarios/dinheiro.js";
import { instante, periodo } from "../utilitarios/datas.js";
import { alterarEmpresa, buscarRegistro, assinaturaVigente } from "../servicos/empresa.js";

export function criarControladorFinanceiro(contexto) {
    const { modelos } = contexto;
    const empresa = (requisicao) => requisicao.usuario.barbeariaId;

    async function listar(Modelo, requisicao, campoData, condicao = {}) {
        const intervalo = periodo(requisicao.query, requisicao.barbearia.fusoHorario);
        const where = { barbeariaId: empresa(requisicao), [campoData]: { [Op.gte]: intervalo.inicio, [Op.lt]: intervalo.fim }, ...condicao };
        const { limit, offset, pagina, limite } = validar.paginacao(requisicao.query);
        const { rows, count } = await Modelo.findAndCountAll({ where, limit, offset, order: [[campoData, "DESC"], ["id", "DESC"]] });
        return { dados: rows, total: count, pagina, limite };
    }

    return {
        async listarPagamentos(requisicao, resposta) {
            const condicao = requisicao.query.agendamentoId ? { agendamentoId: validar.inteiro(requisicao.query.agendamentoId, "Agendamento") } : {};
            return resposta.json(await listar(modelos.Pagamento, requisicao, "recebidoEm", condicao));
        },
        async registrarPagamento(requisicao, resposta) {
            const dados = validar.objeto(requisicao.body, ["agendamentoId", "valor", "forma", "recebidoEm"]);
            const chave = validar.texto(requisicao.get("Idempotency-Key"), "Idempotency-Key", 8, 100);
            exigir(/^[a-zA-Z0-9_-]+$/.test(chave), "Idempotency-Key aceita letras, números, hífen e sublinhado.");
            const valor = decimal(centavos(dados.valor, "Valor", false));
            exigir(["dinheiro", "pix", "cartao_credito", "cartao_debito"].includes(dados.forma), "Forma de pagamento inválida.");
            const recebidoEm = dados.recebidoEm ? instante(dados.recebidoEm, "Recebimento") : new Date();
            exigir(recebidoEm <= new Date(), "O recebimento não pode estar no futuro.");
            const resultado = await alterarEmpresa(contexto, empresa(requisicao), async ({ transacao }) => {
                const existente = await modelos.Pagamento.findOne({ where: { barbeariaId: empresa(requisicao), chaveIdempotencia: chave }, transaction: transacao });
                if (existente) {
                    exigir(existente.agendamentoId === validar.inteiro(dados.agendamentoId, "Agendamento") && existente.valor === valor && existente.forma === dados.forma
                        && (!dados.recebidoEm || existente.recebidoEm.getTime() === recebidoEm.getTime()), "A chave de idempotência já foi usada para outro pagamento.", 409);
                    return { registro: existente, repetido: true };
                }
                const agendamento = await buscarRegistro(modelos.Agendamento, dados.agendamentoId, empresa(requisicao), { transaction: transacao, lock: transacao.LOCK.UPDATE });
                exigir(["confirmado", "em_atendimento", "concluido"].includes(agendamento.status), "Confirme o agendamento antes de receber o pagamento.", 409);
                const pagamentos = await modelos.Pagamento.findAll({ where: { barbeariaId: empresa(requisicao), agendamentoId: agendamento.id, estornadoEm: null }, transaction: transacao });
                const recebido = pagamentos.reduce((total, pagamento) => total + centavos(pagamento.valor), 0);
                exigir(recebido + centavos(valor) <= centavos(agendamento.precoTotal), "O valor ultrapassa o saldo do agendamento.", 409);
                const registro = await modelos.Pagamento.create({ barbeariaId: empresa(requisicao), agendamentoId: agendamento.id, valor,
                    forma: dados.forma, recebidoEm, chaveIdempotencia: chave }, { transaction: transacao });
                return { registro, repetido: false };
            });
            return resposta.status(resultado.repetido ? 200 : 201).json(resultado.registro);
        },
        async estornarPagamento(requisicao, resposta) {
            const dados = validar.objeto(requisicao.body, ["motivo"]);
            const motivo = validar.texto(dados.motivo, "Motivo do estorno", 3, 500);
            const registro = await alterarEmpresa(contexto, empresa(requisicao), async ({ transacao }) => {
                const pagamento = await buscarRegistro(modelos.Pagamento, requisicao.params.id, empresa(requisicao), { transaction: transacao, lock: transacao.LOCK.UPDATE });
                if (pagamento.estornadoEm) return pagamento;
                return pagamento.update({ estornadoEm: new Date(), motivoEstorno: motivo }, { transaction: transacao });
            });
            return resposta.json(registro);
        },
        async listarDespesas(requisicao, resposta) {
            await assinaturaVigente(modelos, empresa(requisicao), undefined, "financeiro");
            return resposta.json(await listar(modelos.Despesa, requisicao, "pagoEm"));
        },
        async registrarDespesa(requisicao, resposta) {
            const dados = validar.objeto(requisicao.body, ["descricao", "categoria", "valor", "pagoEm"]);
            const pagoEm = dados.pagoEm ? instante(dados.pagoEm, "Pagamento da despesa") : new Date();
            exigir(pagoEm <= new Date(), "A data de pagamento da despesa não pode estar no futuro.");
            const valores = { descricao: validar.texto(dados.descricao, "Descrição", 3, 500), categoria: validar.texto(dados.categoria, "Categoria", 1, 100), valor: decimal(centavos(dados.valor, "Valor", false)), pagoEm };
            const registro = await alterarEmpresa(contexto, empresa(requisicao), ({ transacao }) => modelos.Despesa.create({ ...valores, barbeariaId: empresa(requisicao) }, { transaction: transacao }), "financeiro");
            return resposta.status(201).json(registro);
        },
        async atualizarDespesa(requisicao, resposta) {
            const dados = validar.objeto(requisicao.body, ["descricao", "categoria"]);
            const valores = {};
            if (dados.descricao !== undefined) valores.descricao = validar.texto(dados.descricao, "Descrição", 3, 500);
            if (dados.categoria !== undefined) valores.categoria = validar.texto(dados.categoria, "Categoria", 1, 100);
            const registro = await alterarEmpresa(contexto, empresa(requisicao), async ({ transacao }) => {
                const despesa = await buscarRegistro(modelos.Despesa, requisicao.params.id, empresa(requisicao), { transaction: transacao });
                exigir(!despesa.canceladaEm, "A despesa já foi cancelada.", 409);
                return despesa.update(valores, { transaction: transacao });
            }, "financeiro");
            return resposta.json(registro);
        },
        async cancelarDespesa(requisicao, resposta) {
            const dados = validar.objeto(requisicao.body, ["motivo"]);
            const motivo = validar.texto(dados.motivo, "Motivo", 3, 500);
            const registro = await alterarEmpresa(contexto, empresa(requisicao), async ({ transacao }) => {
                const despesa = await buscarRegistro(modelos.Despesa, requisicao.params.id, empresa(requisicao), { transaction: transacao });
                if (despesa.canceladaEm) return despesa;
                return despesa.update({ canceladaEm: new Date(), motivoCancelamento: motivo }, { transaction: transacao });
            }, "financeiro");
            return resposta.json(registro);
        },
        async listarComissoes(requisicao, resposta) {
            await assinaturaVigente(modelos, empresa(requisicao), undefined, "financeiro");
            const where = { barbeariaId: empresa(requisicao) };
            if (requisicao.query.status) {
                exigir(["pendente", "paga"].includes(requisicao.query.status), "Status de comissão inválido.");
                where.status = requisicao.query.status;
            }
            if (requisicao.query.barbeiroId) where.barbeiroId = validar.inteiro(requisicao.query.barbeiroId, "Profissional");
            if (requisicao.usuario.perfil === "barbeiro") {
                const barbeiro = await modelos.Barbeiro.findOne({ where: { barbeariaId: empresa(requisicao), usuarioId: requisicao.usuario.id } });
                exigir(barbeiro, "Conta sem profissional vinculado.", 403);
                exigir(!where.barbeiroId || where.barbeiroId === barbeiro.id, "Acesso não permitido.", 403);
                where.barbeiroId = barbeiro.id;
            }
            const intervalo = periodo(requisicao.query, requisicao.barbearia.fusoHorario);
            where.criadoEm = { [Op.gte]: intervalo.inicio, [Op.lt]: intervalo.fim };
            const { limit, offset, pagina, limite } = validar.paginacao(requisicao.query);
            const { rows, count } = await modelos.Comissao.findAndCountAll({ where, limit, offset, order: [["criadoEm", "DESC"]] });
            return resposta.json({ dados: rows, total: count, pagina, limite });
        },
        async pagarComissao(requisicao, resposta) {
            const registro = await alterarEmpresa(contexto, empresa(requisicao), async ({ transacao }) => {
                const comissao = await buscarRegistro(modelos.Comissao, requisicao.params.id, empresa(requisicao), { transaction: transacao, lock: transacao.LOCK.UPDATE });
                if (comissao.status === "paga") return comissao;
                return comissao.update({ status: "paga", pagaEm: new Date() }, { transaction: transacao });
            }, "financeiro");
            return resposta.json(registro);
        }
    };
}
