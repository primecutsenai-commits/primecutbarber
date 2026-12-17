import { Op } from "sequelize";
import * as validar from "../utilitarios/validacoes.js";
import { exigir } from "../utilitarios/erros.js";
import { centavos, decimal } from "../utilitarios/dinheiro.js";
import { instante } from "../utilitarios/datas.js";

export function criarControladorPlataforma({ banco, modelos }) {
    const incluirAssinatura = [{ model: modelos.Assinatura, include: [{ model: modelos.Plano }] }];

    function dadosPlano(dados, criacao = false) {
        validar.objeto(dados, ["nome", "valorMensal", "limiteProfissionais", "funcionalidades", "diasTeste", "ativo"]);
        const resultado = {};
        if (criacao || dados.nome !== undefined) resultado.nome = validar.texto(dados.nome, "Nome do plano", 3, 60);
        if (criacao || dados.valorMensal !== undefined) resultado.valorMensal = decimal(centavos(dados.valorMensal, "Mensalidade"));
        if (criacao || dados.limiteProfissionais !== undefined) resultado.limiteProfissionais = validar.inteiro(dados.limiteProfissionais, "Limite de profissionais", 1, 500);
        if (criacao || dados.funcionalidades !== undefined) {
            const funcionalidades = dados.funcionalidades;
            exigir(Array.isArray(funcionalidades) && funcionalidades.length <= 4 && funcionalidades.every((item) => ["agenda", "clientes", "financeiro", "relatorios"].includes(item))
                && new Set(funcionalidades).size === funcionalidades.length, "Lista de funcionalidades inválida.");
            exigir(funcionalidades.includes("agenda") && funcionalidades.includes("clientes"), "Os planos devem incluir agenda e clientes.");
            exigir(!funcionalidades.includes("relatorios") || funcionalidades.includes("financeiro"), "Relatórios exigem também a funcionalidade financeira.");
            resultado.funcionalidades = funcionalidades;
        }
        if (criacao || dados.diasTeste !== undefined) resultado.diasTeste = validar.inteiro(dados.diasTeste ?? 14, "Dias de teste", 0, 90);
        if (dados.ativo !== undefined) resultado.ativo = validar.booleano(dados.ativo, "Ativo");
        return resultado;
    }

    async function localizarEmpresa(id, transacao) {
        const barbearia = await modelos.Barbearia.findByPk(validar.inteiro(id, "Barbearia"), { transaction: transacao, ...(transacao ? { lock: transacao.LOCK.UPDATE } : {}) });
        exigir(barbearia, "Barbearia não encontrada.", 404);
        return barbearia;
    }

    return {
        async minhaAssinatura(requisicao, resposta) {
            const assinatura = await modelos.Assinatura.findOne({ where: { barbeariaId: requisicao.usuario.barbeariaId }, include: [{ model: modelos.Plano }] });
            exigir(assinatura, "Assinatura não encontrada.", 404);
            return resposta.json(assinatura);
        },
        async cancelarAssinatura(requisicao, resposta) {
            const assinatura = await banco.transaction(async (transacao) => {
                await localizarEmpresa(requisicao.usuario.barbeariaId, transacao);
                const registro = await modelos.Assinatura.findOne({ where: { barbeariaId: requisicao.usuario.barbeariaId }, transaction: transacao });
                exigir(registro, "Assinatura não encontrada.", 404);
                return registro.update({ status: "cancelada" }, { transaction: transacao });
            });
            return resposta.json(assinatura);
        },
        async listarBarbearias(requisicao, resposta) {
            const { limit, offset, pagina, limite } = validar.paginacao(requisicao.query);
            const where = {};
            if (requisicao.query.busca) where.nome = { [Op.like]: `%${validar.texto(requisicao.query.busca, "Busca", 1, 100).replace(/[\\%_]/g, "\\$&")}%` };
            if (requisicao.query.ativo !== undefined) {
                exigir(["true", "false"].includes(requisicao.query.ativo), "Ativo deve ser true ou false.");
                where.ativo = requisicao.query.ativo === "true";
            }
            const { rows, count } = await modelos.Barbearia.findAndCountAll({ where, include: incluirAssinatura, distinct: true, limit, offset, order: [["id", "ASC"]] });
            return resposta.json({ dados: rows, total: count, pagina, limite });
        },
        async obterBarbearia(requisicao, resposta) {
            const registro = await modelos.Barbearia.findByPk(validar.inteiro(requisicao.params.id, "Barbearia"), { include: incluirAssinatura });
            exigir(registro, "Barbearia não encontrada.", 404);
            return resposta.json(registro);
        },
        async definirAtivacao(requisicao, resposta) {
            validar.objeto(requisicao.body, ["ativo"]);
            const ativo = validar.booleano(requisicao.body.ativo, "Ativo");
            const registro = await banco.transaction(async (transacao) => {
                const barbearia = await localizarEmpresa(requisicao.params.id, transacao);
                if (barbearia.ativo !== ativo) {
                    await modelos.Usuario.increment("versaoToken", { where: { barbeariaId: barbearia.id }, transaction: transacao });
                    await barbearia.update({ ativo }, { transaction: transacao });
                }
                return barbearia;
            });
            return resposta.json(registro);
        },
        async configurarAssinatura(requisicao, resposta) {
            const dados = validar.objeto(requisicao.body, ["planoId", "status", "inicio", "vencimento"]);
            const registro = await banco.transaction(async (transacao) => {
                const barbearia = await localizarEmpresa(requisicao.params.id, transacao);
                const assinatura = await modelos.Assinatura.findOne({ where: { barbeariaId: barbearia.id }, transaction: transacao });
                exigir(assinatura, "Assinatura não encontrada.", 404);
                const valores = {};
                if (dados.planoId !== undefined) {
                    const plano = await modelos.Plano.findOne({ where: { id: validar.inteiro(dados.planoId, "Plano"), ativo: true }, transaction: transacao });
                    exigir(plano, "Plano indisponível.", 404);
                    const quantidade = await modelos.Barbeiro.count({ where: { barbeariaId: barbearia.id, ativo: true }, transaction: transacao });
                    exigir(quantidade <= plano.limiteProfissionais, "Desative profissionais antes de reduzir o plano.", 409);
                    valores.planoId = plano.id;
                }
                if (dados.status !== undefined) {
                    exigir(["teste", "ativa", "suspensa", "cancelada"].includes(dados.status), "Status de assinatura inválido.");
                    valores.status = dados.status;
                }
                if (dados.inicio !== undefined) valores.inicio = instante(dados.inicio, "Início");
                if (dados.vencimento !== undefined) valores.vencimento = instante(dados.vencimento, "Vencimento");
                const inicio = valores.inicio ?? assinatura.inicio;
                const vencimento = valores.vencimento ?? assinatura.vencimento;
                const status = valores.status ?? assinatura.status;
                exigir(vencimento > inicio, "O vencimento deve ocorrer após o início.");
                if (["ativa", "teste"].includes(status)) exigir(inicio <= new Date() && vencimento > new Date(), "Uma assinatura vigente deve começar no passado ou presente e vencer no futuro.");
                return assinatura.update(valores, { transaction: transacao });
            });
            return resposta.json(registro);
        },
        async listarPlanos(requisicao, resposta) {
            return resposta.json(await modelos.Plano.findAll({ order: [["id", "ASC"]] }));
        },
        async criarPlano(requisicao, resposta) {
            return resposta.status(201).json(await modelos.Plano.create(dadosPlano(requisicao.body, true)));
        },
        async atualizarPlano(requisicao, resposta) {
            const plano = await modelos.Plano.findByPk(validar.inteiro(requisicao.params.id, "Plano"));
            exigir(plano, "Plano não encontrado.", 404);
            return resposta.json(await plano.update(dadosPlano(requisicao.body)));
        }
    };
}
