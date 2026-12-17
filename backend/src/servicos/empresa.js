import { exigir } from "../utilitarios/erros.js";
import { inteiro, paginacao, texto } from "../utilitarios/validacoes.js";
import { Op } from "sequelize";

export async function buscarRegistro(Modelo, id, barbeariaId, opcoes = {}) {
    const registro = await Modelo.findOne({ where: { id: inteiro(id, "Identificador"), barbeariaId }, ...opcoes });
    exigir(registro, "Registro não encontrado.", 404);
    return registro;
}

export async function assinaturaVigente(modelos, barbeariaId, transacao, funcionalidade) {
    const assinatura = await modelos.Assinatura.findOne({ where: { barbeariaId }, transaction: transacao });
    exigir(assinatura && ["ativa", "teste"].includes(assinatura.status) && assinatura.inicio <= new Date() && assinatura.vencimento > new Date(),
        "A assinatura está suspensa, cancelada ou vencida. Consulte o proprietário.", 403);
    const plano = await modelos.Plano.findByPk(assinatura.planoId, { transaction: transacao });
    exigir(plano, "Plano da assinatura não encontrado.", 403);
    if (funcionalidade) exigir(plano.funcionalidades.includes(funcionalidade), "O plano atual não inclui esta funcionalidade.", 403);
    return { assinatura, plano };
}

export async function alterarEmpresa({ banco, modelos }, barbeariaId, operacao, funcionalidade) {
    return banco.transaction(async (transacao) => {
        // Toda alteração de agenda obtém este bloqueio antes de consultar disponibilidade.
        const barbearia = await modelos.Barbearia.findByPk(barbeariaId, { transaction: transacao, lock: transacao.LOCK.UPDATE });
        exigir(barbearia?.ativo, "Barbearia indisponível.", 404);
        const { plano, assinatura } = await assinaturaVigente(modelos, barbeariaId, transacao, funcionalidade);
        return operacao({ transacao, barbearia, plano, assinatura });
    });
}

export async function listarRegistros(Modelo, requisicao, condicao = {}, camposBusca = ["nome"]) {
    const { pagina, limite, limit, offset } = paginacao(requisicao.query);
    const where = { barbeariaId: requisicao.usuario.barbeariaId, ...condicao };
    if (requisicao.query.ativo !== undefined) {
        exigir(Boolean(Modelo.rawAttributes.ativo), "Este recurso não aceita o filtro ativo.");
        exigir(["true", "false"].includes(requisicao.query.ativo), "O filtro ativo deve ser true ou false.");
        where.ativo = requisicao.query.ativo === "true";
    }
    if (requisicao.query.busca) {
        const busca = texto(requisicao.query.busca, "Pesquisa", 1, 100).replace(/[\\%_]/g, "\\$&");
        where[Op.or] = camposBusca.map((campo) => ({ [campo]: { [Op.like]: `%${busca}%` } }));
    }
    const { rows, count } = await Modelo.findAndCountAll({ where, limit, offset, order: [["id", "ASC"]],
        attributes: { exclude: ["senhaHash", "versaoToken", "tokenHash", "tokenPublicoHash"] } });
    return { dados: rows, total: count, pagina, limite };
}
