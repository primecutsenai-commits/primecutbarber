import { randomBytes, createHash, timingSafeEqual } from "node:crypto";
import { alterarEmpresa, buscarRegistro } from "./empresa.js";
import { consultarDisponibilidade } from "./disponibilidade.js";
import { exigir } from "../utilitarios/erros.js";
import * as validar from "../utilitarios/validacoes.js";
import { calcularComissao } from "../utilitarios/dinheiro.js";

export function resumoAgendamento(registro) {
    const dados = registro.toJSON ? registro.toJSON() : registro;
    const { tokenPublicoHash, ...resultado } = dados;
    return resultado;
}

export function resumoPublico(registro) {
    return { id: registro.id, inicio: registro.inicio, fim: registro.fim, status: registro.status,
        precoTotal: registro.precoTotal, duracaoTotal: registro.duracaoTotal, barbeiroId: registro.barbeiroId };
}

export async function validarAcessoProfissional(modelos, usuario, barbeiroId, transacao) {
    if (usuario.perfil !== "barbeiro") return;
    const barbeiro = await modelos.Barbeiro.findOne({ where: { barbeariaId: usuario.barbeariaId, usuarioId: usuario.id }, transaction: transacao });
    exigir(barbeiro?.id === barbeiroId, "Você não tem acesso a este agendamento.", 403);
}

export async function validarTokenPublico(modelos, barbeariaId, id, cabecalho, transacao) {
    exigir(typeof cabecalho === "string" && /^Agendamento [a-f0-9]{64}$/.test(cabecalho), "Agendamento não encontrado.", 404);
    const registro = await buscarRegistro(modelos.Agendamento, id, barbeariaId, { transaction: transacao });
    const recebido = createHash("sha256").update(cabecalho.slice(12)).digest("hex");
    exigir(registro.tokenPublicoHash && timingSafeEqual(Buffer.from(recebido), Buffer.from(registro.tokenPublicoHash)), "Agendamento não encontrado.", 404);
    return registro;
}

export async function itensPreservados(modelos, registro, servicos, transacao) {
    const ids = validar.listaIds(servicos);
    const itens = await modelos.AgendamentoServico.findAll({ where: { barbeariaId: registro.barbeariaId, agendamentoId: registro.id }, transaction: transacao });
    if (itens.length !== ids.length || !itens.every((item) => ids.includes(item.servicoId))) return undefined;
    return itens.map((item) => ({ id: item.servicoId, nome: item.nome, preco: item.preco, duracao: item.duracao }));
}

export async function salvarAgendamento(contexto, barbeariaId, dados, { origem = "painel", id, usuario, autorizacaoPublica } = {}) {
    const { modelos } = contexto;
    validar.objeto(dados, id ? ["barbeiroId", "servicos", "data", "hora", "observacoes"]
        : origem === "publico" ? ["barbeiroId", "servicos", "data", "hora", "cliente", "observacoes"]
            : ["barbeiroId", "servicos", "data", "hora", "clienteId", "observacoes"]);
    return alterarEmpresa(contexto, barbeariaId, async ({ transacao, barbearia }) => {
        let existente;
        if (id) {
            existente = origem === "publico"
                ? await validarTokenPublico(modelos, barbeariaId, id, autorizacaoPublica, transacao)
                : await buscarRegistro(modelos.Agendamento, id, barbeariaId, { transaction: transacao });
            if (usuario) await validarAcessoProfissional(modelos, usuario, existente.barbeiroId, transacao);
            exigir(["pendente", "confirmado"].includes(existente.status) && existente.inicio > new Date(), "Somente reservas futuras pendentes ou confirmadas podem ser reagendadas.", 409);
            const pagamentos = await modelos.Pagamento.count({ where: { barbeariaId, agendamentoId: existente.id, estornadoEm: null }, transaction: transacao });
            exigir(pagamentos === 0, "Estorne os pagamentos antes de reagendar.", 409);
        }
        const preservados = existente ? await itensPreservados(modelos, existente, dados.servicos, transacao) : undefined;
        const disponibilidade = await consultarDisponibilidade(contexto, barbearia, dados, transacao, existente?.id, preservados);
        const horario = disponibilidade.horarios.find((registro) => registro.hora === dados.hora);
        exigir(horario, "O horário não está mais disponível. Consulte a agenda novamente.", 409);
        let clienteId = existente?.clienteId;
        if (!existente && origem === "publico") {
            const cliente = validar.objeto(dados.cliente, ["nome", "telefone", "email"]);
            const nome = validar.texto(cliente.nome, "Nome do cliente");
            const telefone = validar.telefone(cliente.telefone);
            const email = cliente.email ? validar.email(cliente.email) : null;
            const encontrado = await modelos.Cliente.findOne({ where: { barbeariaId, telefone }, transaction: transacao });
            exigir(!encontrado || encontrado.ativo, "Não foi possível concluir a reserva. Entre em contato com a barbearia.", 409);
            clienteId = encontrado?.id ?? (await modelos.Cliente.create({ barbeariaId, nome, telefone, email }, { transaction: transacao })).id;
        } else if (!existente) {
            const cliente = await buscarRegistro(modelos.Cliente, dados.clienteId, barbeariaId, { transaction: transacao });
            exigir(cliente.ativo, "Cliente desativado.", 409);
            clienteId = cliente.id;
        }
        const token = !existente && origem === "publico" ? randomBytes(32).toString("hex") : undefined;
        const valores = { barbeiroId: disponibilidade.barbeiro.id, inicio: horario.inicio, fim: horario.fim,
            precoTotal: disponibilidade.precoTotal, duracaoTotal: disponibilidade.duracaoTotal,
            percentualComissao: existente && preservados && existente.barbeiroId === disponibilidade.barbeiro.id ? existente.percentualComissao : disponibilidade.percentualComissao,
            observacoes: dados.observacoes === undefined && existente ? existente.observacoes : validar.opcional(dados.observacoes, "Observações", 2000) };
        const registro = existente
            ? await existente.update(valores, { transaction: transacao })
            : await modelos.Agendamento.create({ ...valores, barbeariaId, clienteId, origem,
                tokenPublicoHash: token ? createHash("sha256").update(token).digest("hex") : null }, { transaction: transacao });
        if (existente) await modelos.AgendamentoServico.destroy({ where: { barbeariaId, agendamentoId: registro.id }, transaction: transacao });
        await modelos.AgendamentoServico.bulkCreate(disponibilidade.servicos.map((servico) => ({ barbeariaId, agendamentoId: registro.id,
            servicoId: servico.id, nome: servico.nome, preco: servico.preco, duracao: servico.duracao })), { transaction: transacao });
        return { agendamento: registro, tokenAgendamento: token };
    }, "agenda");
}

const transicoes = {
    pendente: ["confirmado", "cancelado", "nao_compareceu"],
    confirmado: ["em_atendimento", "cancelado", "nao_compareceu"],
    em_atendimento: ["concluido"], concluido: [], cancelado: [], nao_compareceu: []
};

export async function alterarStatus(contexto, barbeariaId, id, status, usuario, autorizacaoPublica) {
    const { modelos } = contexto;
    const publico = autorizacaoPublica !== undefined;
    return alterarEmpresa(contexto, barbeariaId, async ({ transacao }) => {
        const registro = publico
            ? await validarTokenPublico(modelos, barbeariaId, id, autorizacaoPublica, transacao)
            : await buscarRegistro(modelos.Agendamento, id, barbeariaId, { transaction: transacao, lock: transacao.LOCK.UPDATE });
        if (usuario) await validarAcessoProfissional(modelos, usuario, registro.barbeiroId, transacao);
        if (usuario?.perfil === "barbeiro") exigir(["em_atendimento", "concluido", "nao_compareceu"].includes(status), "Você não tem permissão para esta transição.", 403);
        if (registro.status === status) return registro;
        exigir(transicoes[registro.status].includes(status), "Transição de agendamento não permitida.", 409);
        if (publico) exigir(status === "cancelado" && registro.inicio > new Date(), "O cancelamento online deve ocorrer antes do início.", 409);
        if (["em_atendimento", "nao_compareceu"].includes(status)) exigir(registro.inicio <= new Date(), "O horário de início ainda não chegou.", 409);
        if (status === "cancelado" || status === "nao_compareceu") {
            const pagamentos = await modelos.Pagamento.count({ where: { barbeariaId, agendamentoId: registro.id, estornadoEm: null }, transaction: transacao });
            exigir(pagamentos === 0, "Estorne os pagamentos antes de cancelar ou registrar ausência.", 409);
        }
        await registro.update({ status,
            ...(status === "em_atendimento" ? { iniciadoEm: new Date() } : {}),
            ...(status === "concluido" ? { concluidoEm: new Date() } : {}) }, { transaction: transacao });
        if (status === "concluido") {
            await modelos.Comissao.create({ barbeariaId, agendamentoId: registro.id, barbeiroId: registro.barbeiroId,
                percentual: registro.percentualComissao, valor: calcularComissao(registro.precoTotal, registro.percentualComissao) }, { transaction: transacao });
        }
        return registro;
    });
}
