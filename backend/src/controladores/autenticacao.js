import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import { randomBytes, createHash } from "node:crypto";
import { Op } from "sequelize";
import * as validar from "../utilitarios/validacoes.js";
import { exigir } from "../utilitarios/erros.js";
import { usuarioSeguro } from "../intermediarios/autenticacao.js";
import { entregarRecuperacao } from "../servicos/recuperacao.js";

export function criarControladorAutenticacao({ banco, modelos, seguranca, enviarRecuperacao = entregarRecuperacao }) {
    const hashInexistente = bcrypt.hashSync(randomBytes(32).toString("hex"), 12);
    const resumoHash = (token) => createHash("sha256").update(token).digest("hex");
    const emitir = (usuario) => jwt.sign({ versao: usuario.versaoToken }, seguranca.chave, {
        algorithm: "HS256", expiresIn: seguranca.expiracao, subject: String(usuario.id), issuer: "primecut", audience: "primecut-api"
    });

    return {
        async cadastrar(requisicao, resposta) {
            const dados = validar.objeto(requisicao.body, ["barbearia", "proprietario", "planoId"]);
            validar.objeto(dados.barbearia, ["nome", "slug", "telefone", "fusoHorario"]);
            validar.objeto(dados.proprietario, ["nome", "email", "senha"]);
            const nome = validar.texto(dados.barbearia.nome, "Nome da barbearia");
            const identificador = validar.slug(dados.barbearia.slug);
            const nomeUsuario = validar.texto(dados.proprietario.nome, "Nome do proprietário");
            const email = validar.email(dados.proprietario.email);
            const senhaHash = await bcrypt.hash(validar.senha(dados.proprietario.senha), 12);
            const fusoHorario = validar.texto(dados.barbearia.fusoHorario ?? "America/Sao_Paulo", "Fuso horário", 1, 80);
            try { new Intl.DateTimeFormat("pt-BR", { timeZone: fusoHorario }); } catch { exigir(false, "Fuso horário inválido."); }
            const resultado = await banco.transaction(async (transacao) => {
                const plano = dados.planoId
                    ? await modelos.Plano.findOne({ where: { id: validar.inteiro(dados.planoId, "Plano"), ativo: true }, transaction: transacao })
                    : await modelos.Plano.findOne({ where: { ativo: true }, order: [["valorMensal", "ASC"]], transaction: transacao });
                exigir(plano, "Plano indisponível.", 404);
                const barbearia = await modelos.Barbearia.create({ nome, slug: identificador, fusoHorario,
                    telefone: dados.barbearia.telefone ? validar.telefone(dados.barbearia.telefone) : null }, { transaction: transacao });
                const usuario = await modelos.Usuario.create({ barbeariaId: barbearia.id, nome: nomeUsuario, email,
                    senhaHash, perfil: "proprietario" }, { transaction: transacao });
                const inicio = new Date();
                await modelos.Assinatura.create({ barbeariaId: barbearia.id, planoId: plano.id,
                    status: plano.diasTeste > 0 ? "teste" : "suspensa", inicio,
                    vencimento: new Date(inicio.getTime() + Math.max(plano.diasTeste, 1) * 86400000) }, { transaction: transacao });
                return { barbearia, usuario };
            });
            return resposta.status(201).json({ barbearia: resultado.barbearia, usuario: usuarioSeguro(resultado.usuario), token: emitir(resultado.usuario) });
        },

        async entrar(requisicao, resposta) {
            validar.objeto(requisicao.body, ["email", "senha"]);
            const email = validar.email(requisicao.body.email);
            const senha = requisicao.body.senha;
            exigir(typeof senha === "string" && senha.length > 0 && Buffer.byteLength(senha) <= 72, "Informe uma senha válida.");
            const usuario = await modelos.Usuario.findOne({ where: { email } });
            const confere = await bcrypt.compare(senha, usuario?.senhaHash ?? hashInexistente);
            exigir(confere && usuario?.ativo, "E-mail ou senha inválidos.", 401);
            if (usuario.barbeariaId) {
                const barbearia = await modelos.Barbearia.findByPk(usuario.barbeariaId);
                exigir(barbearia?.ativo, "E-mail ou senha inválidos.", 401);
            }
            return resposta.json({ token: emitir(usuario), expiraEmSegundos: seguranca.expiracao, usuario: usuarioSeguro(usuario) });
        },

        async perfil(requisicao, resposta) {
            return resposta.json(usuarioSeguro(requisicao.usuario));
        },

        async atualizarPerfil(requisicao, resposta) {
            const dados = validar.objeto(requisicao.body, ["nome", "email", "senhaAtual"]);
            await banco.transaction(async (transacao) => {
                const usuario = await modelos.Usuario.findByPk(requisicao.usuario.id, { transaction: transacao, lock: transacao.LOCK.UPDATE });
                if (dados.nome !== undefined) usuario.nome = validar.texto(dados.nome, "Nome");
                if (dados.email !== undefined) {
                    exigir(typeof dados.senhaAtual === "string" && await bcrypt.compare(dados.senhaAtual, usuario.senhaHash), "Senha atual inválida.", 401);
                    usuario.email = validar.email(dados.email);
                }
                await usuario.save({ transaction: transacao });
            });
            return resposta.json(usuarioSeguro(await modelos.Usuario.findByPk(requisicao.usuario.id)));
        },

        async alterarSenha(requisicao, resposta) {
            const dados = validar.objeto(requisicao.body, ["senhaAtual", "novaSenha"]);
            const novaSenhaHash = await bcrypt.hash(validar.senha(dados.novaSenha), 12);
            await banco.transaction(async (transacao) => {
                const usuario = await modelos.Usuario.findByPk(requisicao.usuario.id, { transaction: transacao, lock: transacao.LOCK.UPDATE });
                exigir(typeof dados.senhaAtual === "string" && await bcrypt.compare(dados.senhaAtual, usuario.senhaHash), "Senha atual inválida.", 401);
                await usuario.update({ senhaHash: novaSenhaHash, versaoToken: usuario.versaoToken + 1 }, { transaction: transacao });
                await modelos.RecuperacaoSenha.update({ usadoEm: new Date() }, { where: { usuarioId: usuario.id, usadoEm: null }, transaction: transacao });
            });
            return resposta.json({ mensagem: "Senha alterada. Entre novamente para iniciar uma sessão." });
        },

        async sair(requisicao, resposta) {
            await modelos.Usuario.increment("versaoToken", { where: { id: requisicao.usuario.id } });
            return resposta.json({ mensagem: "Sessões encerradas." });
        },

        async solicitarRecuperacao(requisicao, resposta) {
            validar.objeto(requisicao.body, ["email"]);
            const email = validar.email(requisicao.body.email);
            const usuario = await modelos.Usuario.findOne({ where: { email, ativo: true } });
            if (usuario) {
                const token = randomBytes(32).toString("hex");
                await banco.transaction(async (transacao) => {
                    await modelos.Usuario.findByPk(usuario.id, { transaction: transacao, lock: transacao.LOCK.UPDATE });
                    await modelos.RecuperacaoSenha.update({ usadoEm: new Date() }, { where: { usuarioId: usuario.id, usadoEm: null }, transaction: transacao });
                    await modelos.RecuperacaoSenha.create({ usuarioId: usuario.id, tokenHash: resumoHash(token), expiraEm: new Date(Date.now() + 1800000) }, { transaction: transacao });
                });
                try { await enviarRecuperacao(email, token); } catch {
                    // A resposta permanece igual para impedir enumeração de contas.
                    console.error("Não foi possível entregar uma solicitação de recuperação de senha.");
                }
            }
            return resposta.status(202).json({ mensagem: "Se a conta existir, as instruções de recuperação serão encaminhadas." });
        },

        async redefinirSenha(requisicao, resposta) {
            const dados = validar.objeto(requisicao.body, ["token", "novaSenha"]);
            exigir(typeof dados.token === "string" && /^[a-f0-9]{64}$/.test(dados.token), "Token inválido ou expirado.", 400);
            const senhaHash = await bcrypt.hash(validar.senha(dados.novaSenha), 12);
            const tokenHash = resumoHash(dados.token);
            const encontrado = await modelos.RecuperacaoSenha.findOne({ where: { tokenHash } });
            exigir(encontrado, "Token inválido ou expirado.");
            await banco.transaction(async (transacao) => {
                const usuario = await modelos.Usuario.findByPk(encontrado.usuarioId, { transaction: transacao, lock: transacao.LOCK.UPDATE });
                const recuperacao = await modelos.RecuperacaoSenha.findOne({ where: { tokenHash, usadoEm: null, expiraEm: { [Op.gt]: new Date() } }, transaction: transacao, lock: transacao.LOCK.UPDATE });
                exigir(recuperacao && usuario?.ativo, "Token inválido ou expirado.");
                await usuario.update({ senhaHash, versaoToken: usuario.versaoToken + 1 }, { transaction: transacao });
                await modelos.RecuperacaoSenha.update({ usadoEm: new Date() }, { where: { usuarioId: usuario.id, usadoEm: null }, transaction: transacao });
            });
            return resposta.json({ mensagem: "Senha redefinida. Entre novamente." });
        }
    };
}
