import bcrypt from "bcrypt";
import { Op } from "sequelize";
import * as validar from "../utilitarios/validacoes.js";
import { centavos, decimal, percentual } from "../utilitarios/dinheiro.js";
import { exigir } from "../utilitarios/erros.js";
import { buscarRegistro, alterarEmpresa, listarRegistros } from "../servicos/empresa.js";
import { usuarioSeguro } from "../intermediarios/autenticacao.js";

export function criarControladorCadastros(contexto) {
    const { modelos } = contexto;
    const empresa = (requisicao) => requisicao.usuario.barbeariaId;

    function dadosCliente(dados, criacao = false) {
        validar.objeto(dados, ["nome", "telefone", "email", "observacoes", "ativo"]);
        const resultado = {};
        if (criacao || dados.nome !== undefined) resultado.nome = validar.texto(dados.nome, "Nome");
        if (criacao || dados.telefone !== undefined) resultado.telefone = validar.telefone(dados.telefone);
        if (dados.email !== undefined) resultado.email = dados.email ? validar.email(dados.email) : null;
        if (dados.observacoes !== undefined) resultado.observacoes = validar.opcional(dados.observacoes, "Observações", 2000);
        if (dados.ativo !== undefined) resultado.ativo = validar.booleano(dados.ativo, "Ativo");
        return resultado;
    }

    function dadosServico(dados, criacao = false) {
        validar.objeto(dados, ["nome", "descricao", "preco", "duracao", "ativo"]);
        const resultado = {};
        if (criacao || dados.nome !== undefined) resultado.nome = validar.texto(dados.nome, "Nome");
        if (criacao || dados.preco !== undefined) resultado.preco = decimal(centavos(dados.preco, "Preço"));
        if (criacao || dados.duracao !== undefined) resultado.duracao = validar.inteiro(dados.duracao, "Duração", 5, 720);
        if (dados.descricao !== undefined) resultado.descricao = validar.opcional(dados.descricao, "Descrição", 2000);
        if (dados.ativo !== undefined) resultado.ativo = validar.booleano(dados.ativo, "Ativo");
        return resultado;
    }

    async function validarVinculos(dados, barbeariaId, transacao) {
        if (dados.usuarioId !== undefined && dados.usuarioId !== null) {
            const usuario = await buscarRegistro(modelos.Usuario, dados.usuarioId, barbeariaId, { transaction: transacao });
            exigir(usuario.perfil === "barbeiro" && usuario.ativo, "Vincule uma conta ativa com perfil de barbeiro.");
        }
        if (dados.servicos !== undefined) {
            exigir(Array.isArray(dados.servicos) && dados.servicos.length <= 100, "Informe até 100 serviços.");
            const ids = dados.servicos.map((id) => validar.inteiro(id, "Serviço"));
            exigir(new Set(ids).size === ids.length, "Os serviços não podem se repetir.");
            const quantidade = await modelos.Servico.count({ where: { id: ids, barbeariaId, ativo: true }, transaction: transacao });
            exigir(quantidade === ids.length, "Há serviços indisponíveis ou de outra barbearia.", 404);
            return ids;
        }
        return undefined;
    }

    async function salvarBarbeiro(requisicao, criacao) {
        const dados = validar.objeto(requisicao.body, ["nome", "foto", "especialidades", "percentualComissao", "usuarioId", "servicos", "ativo"]);
        const valores = {};
        if (criacao || dados.nome !== undefined) valores.nome = validar.texto(dados.nome, "Nome");
        if (dados.foto !== undefined) valores.foto = validar.urlImagem(dados.foto);
        if (dados.especialidades !== undefined) valores.especialidades = validar.opcional(dados.especialidades, "Especialidades");
        if (dados.percentualComissao !== undefined) valores.percentualComissao = percentual(dados.percentualComissao);
        if (dados.usuarioId !== undefined) valores.usuarioId = dados.usuarioId === null ? null : validar.inteiro(dados.usuarioId, "Usuário");
        if (dados.ativo !== undefined) valores.ativo = validar.booleano(dados.ativo, "Ativo");

        return alterarEmpresa(contexto, empresa(requisicao), async ({ transacao, plano }) => {
            const ids = await validarVinculos(dados, empresa(requisicao), transacao);
            const barbeiro = criacao ? null : await buscarRegistro(modelos.Barbeiro, requisicao.params.id, empresa(requisicao), { transaction: transacao });
            if ((criacao && valores.ativo !== false) || (barbeiro && !barbeiro.ativo && valores.ativo === true)) {
                const quantidade = await modelos.Barbeiro.count({ where: { barbeariaId: empresa(requisicao), ativo: true }, transaction: transacao });
                exigir(quantidade < plano.limiteProfissionais, "O limite de profissionais do plano foi atingido.", 409);
            }
            if (barbeiro && valores.ativo === false) {
                const futuros = await modelos.Agendamento.count({ where: { barbeariaId: empresa(requisicao), barbeiroId: barbeiro.id,
                    fim: { [Op.gt]: new Date() }, status: ["pendente", "confirmado", "em_atendimento"] }, transaction: transacao });
                exigir(futuros === 0, "Reagende ou cancele os atendimentos futuros antes de desativar o profissional.", 409);
            }
            const salvo = criacao
                ? await modelos.Barbeiro.create({ ...valores, barbeariaId: empresa(requisicao) }, { transaction: transacao })
                : await barbeiro.update(valores, { transaction: transacao });
            if (ids !== undefined) {
                await modelos.BarbeiroServico.destroy({ where: { barbeariaId: empresa(requisicao), barbeiroId: salvo.id }, transaction: transacao });
                await modelos.BarbeiroServico.bulkCreate(ids.map((servicoId) => ({ barbeariaId: empresa(requisicao), barbeiroId: salvo.id, servicoId })), { transaction: transacao });
            }
            return salvo;
        });
    }

    return {
        async obterBarbearia(requisicao, resposta) { return resposta.json(requisicao.barbearia); },
        async atualizarBarbearia(requisicao, resposta) {
            const dados = validar.objeto(requisicao.body, ["nome", "slug", "logotipo", "endereco", "telefone", "whatsapp", "descricao", "fusoHorario", "corPrimaria", "intervaloAgenda"]);
            const valores = {};
            if (dados.nome !== undefined) valores.nome = validar.texto(dados.nome, "Nome");
            if (dados.slug !== undefined) valores.slug = validar.slug(dados.slug);
            if (dados.logotipo !== undefined) valores.logotipo = validar.urlImagem(dados.logotipo);
            for (const campo of ["endereco", "descricao"]) if (dados[campo] !== undefined) valores[campo] = validar.opcional(dados[campo], campo, campo === "descricao" ? 2000 : 500);
            for (const campo of ["telefone", "whatsapp"]) if (dados[campo] !== undefined) valores[campo] = dados[campo] ? validar.telefone(dados[campo]) : null;
            if (dados.fusoHorario !== undefined) {
                valores.fusoHorario = validar.texto(dados.fusoHorario, "Fuso horário", 1, 80);
                try { new Intl.DateTimeFormat("pt-BR", { timeZone: valores.fusoHorario }); } catch { exigir(false, "Fuso horário inválido."); }
            }
            if (dados.corPrimaria !== undefined) {
                exigir(typeof dados.corPrimaria === "string" && /^#[a-fA-F0-9]{6}$/.test(dados.corPrimaria), "Informe uma cor hexadecimal com seis dígitos.");
                valores.corPrimaria = dados.corPrimaria;
            }
            if (dados.intervaloAgenda !== undefined) valores.intervaloAgenda = validar.inteiro(dados.intervaloAgenda, "Intervalo da agenda", 5, 60);
            const registro = await alterarEmpresa(contexto, empresa(requisicao), ({ barbearia, transacao }) => barbearia.update(valores, { transaction: transacao }));
            return resposta.json(registro);
        },
        async listarClientes(requisicao, resposta) { return resposta.json(await listarRegistros(modelos.Cliente, requisicao, {}, ["nome", "telefone", "email"])); },
        async criarCliente(requisicao, resposta) {
            const valores = dadosCliente(requisicao.body, true);
            const registro = await alterarEmpresa(contexto, empresa(requisicao), ({ transacao }) => modelos.Cliente.create({ ...valores, barbeariaId: empresa(requisicao) }, { transaction: transacao }));
            return resposta.status(201).json(registro);
        },
        async obterCliente(requisicao, resposta) {
            const cliente = await buscarRegistro(modelos.Cliente, requisicao.params.id, empresa(requisicao));
            const condicao = { barbeariaId: empresa(requisicao), clienteId: cliente.id, status: "concluido" };
            const atendimentos = await modelos.Agendamento.count({ where: condicao });
            const ultimo = await modelos.Agendamento.max("inicio", { where: condicao });
            const primeiro = await modelos.Agendamento.min("inicio", { where: condicao });
            const recentes = await modelos.Agendamento.count({ where: { ...condicao, inicio: { [Op.gte]: new Date(Date.now() - 30 * 86400000) } } });
            return resposta.json({ ...cliente.toJSON(), indicadores: { atendimentosConcluidos: atendimentos, ultimoAtendimento: ultimo || null,
                atendimentosUltimos30Dias: recentes, diasDesdeUltimoAtendimento: ultimo ? Math.max(0, Math.floor((Date.now() - new Date(ultimo).getTime()) / 86400000)) : null,
                mediaDiasEntreVisitas: atendimentos > 1 ? Math.round((new Date(ultimo) - new Date(primeiro)) / 86400000 / (atendimentos - 1) * 100) / 100 : null } });
        },
        async atualizarCliente(requisicao, resposta) {
            const valores = dadosCliente(requisicao.body);
            const registro = await alterarEmpresa(contexto, empresa(requisicao), async ({ transacao }) => {
                const cliente = await buscarRegistro(modelos.Cliente, requisicao.params.id, empresa(requisicao), { transaction: transacao });
                return cliente.update(valores, { transaction: transacao });
            });
            return resposta.json(registro);
        },
        async historicoCliente(requisicao, resposta) {
            await buscarRegistro(modelos.Cliente, requisicao.params.id, empresa(requisicao));
            return resposta.json(await listarRegistros(modelos.Agendamento, requisicao, { clienteId: Number(requisicao.params.id) }, []));
        },
        async listarServicos(requisicao, resposta) { return resposta.json(await listarRegistros(modelos.Servico, requisicao)); },
        async criarServico(requisicao, resposta) {
            const valores = dadosServico(requisicao.body, true);
            return resposta.status(201).json(await alterarEmpresa(contexto, empresa(requisicao), ({ transacao }) => modelos.Servico.create({ ...valores, barbeariaId: empresa(requisicao) }, { transaction: transacao })));
        },
        async obterServico(requisicao, resposta) { return resposta.json(await buscarRegistro(modelos.Servico, requisicao.params.id, empresa(requisicao))); },
        async atualizarServico(requisicao, resposta) {
            const valores = dadosServico(requisicao.body);
            const registro = await alterarEmpresa(contexto, empresa(requisicao), async ({ transacao }) => {
                const servico = await buscarRegistro(modelos.Servico, requisicao.params.id, empresa(requisicao), { transaction: transacao });
                return servico.update(valores, { transaction: transacao });
            });
            return resposta.json(registro);
        },
        async listarBarbeiros(requisicao, resposta) {
            const condicao = requisicao.usuario.perfil === "barbeiro" ? { usuarioId: requisicao.usuario.id } : {};
            return resposta.json(await listarRegistros(modelos.Barbeiro, requisicao, condicao));
        },
        async criarBarbeiro(requisicao, resposta) { return resposta.status(201).json(await salvarBarbeiro(requisicao, true)); },
        async obterBarbeiro(requisicao, resposta) {
            const barbeiro = await buscarRegistro(modelos.Barbeiro, requisicao.params.id, empresa(requisicao));
            exigir(requisicao.usuario.perfil !== "barbeiro" || barbeiro.usuarioId === requisicao.usuario.id, "Você não tem acesso a este profissional.", 403);
            const vinculos = await modelos.BarbeiroServico.findAll({ where: { barbeariaId: empresa(requisicao), barbeiroId: barbeiro.id }, attributes: ["servicoId"] });
            return resposta.json({ ...barbeiro.toJSON(), servicos: vinculos.map((vinculo) => vinculo.servicoId) });
        },
        async atualizarBarbeiro(requisicao, resposta) { return resposta.json(await salvarBarbeiro(requisicao, false)); },
        async historicoBarbeiro(requisicao, resposta) {
            const barbeiro = await buscarRegistro(modelos.Barbeiro, requisicao.params.id, empresa(requisicao));
            exigir(requisicao.usuario.perfil !== "barbeiro" || barbeiro.usuarioId === requisicao.usuario.id, "Você não tem acesso a este profissional.", 403);
            return resposta.json(await listarRegistros(modelos.Agendamento, requisicao, { barbeiroId: barbeiro.id }, []));
        },
        async listarUsuarios(requisicao, resposta) {
            const resultado = await listarRegistros(modelos.Usuario, requisicao, {}, ["nome", "email"]);
            return resposta.json({ ...resultado, dados: resultado.dados.map(usuarioSeguro) });
        },
        async criarUsuario(requisicao, resposta) {
            const dados = validar.objeto(requisicao.body, ["nome", "email", "senha", "perfil"]);
            exigir(["gerente", "barbeiro", "recepcionista"].includes(dados.perfil), "Perfil não permitido.");
            const valores = { nome: validar.texto(dados.nome, "Nome"), email: validar.email(dados.email), senhaHash: await bcrypt.hash(validar.senha(dados.senha), 12), perfil: dados.perfil };
            const usuario = await alterarEmpresa(contexto, empresa(requisicao), ({ transacao }) => modelos.Usuario.create({ ...valores, barbeariaId: empresa(requisicao) }, { transaction: transacao }));
            return resposta.status(201).json(usuarioSeguro(usuario));
        },
        async atualizarUsuario(requisicao, resposta) {
            const dados = validar.objeto(requisicao.body, ["nome", "perfil", "ativo"]);
            const valores = {};
            if (dados.nome !== undefined) valores.nome = validar.texto(dados.nome, "Nome");
            if (dados.perfil !== undefined) {
                exigir(["gerente", "barbeiro", "recepcionista"].includes(dados.perfil), "Perfil não permitido.");
                valores.perfil = dados.perfil;
            }
            if (dados.ativo !== undefined) valores.ativo = validar.booleano(dados.ativo, "Ativo");
            const usuario = await alterarEmpresa(contexto, empresa(requisicao), async ({ transacao }) => {
                const registro = await buscarRegistro(modelos.Usuario, requisicao.params.id, empresa(requisicao), { transaction: transacao, lock: transacao.LOCK.UPDATE });
                exigir(registro.perfil !== "proprietario" && registro.id !== requisicao.usuario.id, "O proprietário deve alterar sua conta pela rota de perfil.", 403);
                const vinculo = await modelos.Barbeiro.findOne({ where: { barbeariaId: empresa(requisicao), usuarioId: registro.id }, transaction: transacao });
                exigir(!vinculo || valores.perfil === undefined || valores.perfil === "barbeiro", "Desvincule o profissional antes de alterar o perfil.", 409);
                return registro.update({ ...valores, versaoToken: registro.versaoToken + 1 }, { transaction: transacao });
            });
            return resposta.json(usuarioSeguro(usuario));
        }
    };
}
