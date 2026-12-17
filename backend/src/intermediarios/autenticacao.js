import jwt from "jsonwebtoken";
import { ErroAplicacao, exigir } from "../utilitarios/erros.js";

export function criarAutenticacao(modelos, seguranca) {
    return async (requisicao, resposta, proximo) => {
        const cabecalho = requisicao.get("Authorization") ?? "";
        exigir(/^Bearer [^\s]+$/.test(cabecalho), "Autenticação necessária.", 401);
        let conteudo;
        try {
            conteudo = jwt.verify(cabecalho.slice(7), seguranca.chave, {
                algorithms: ["HS256"], issuer: "primecut", audience: "primecut-api"
            });
        } catch {
            throw new ErroAplicacao(401, "Sessão inválida ou expirada.");
        }
        const usuario = await modelos.Usuario.findByPk(conteudo.sub);
        exigir(usuario?.ativo && usuario.versaoToken === conteudo.versao, "Sessão inválida ou expirada.", 401);
        if (usuario.barbeariaId) {
            const barbearia = await modelos.Barbearia.findByPk(usuario.barbeariaId);
            exigir(barbearia?.ativo, "Sessão inválida ou expirada.", 401);
            requisicao.barbearia = barbearia;
        }
        requisicao.usuario = usuario;
        proximo();
    };
}

export function permitir(...perfis) {
    return (requisicao, resposta, proximo) => {
        exigir(perfis.includes(requisicao.usuario.perfil), "Você não tem permissão para esta operação.", 403);
        proximo();
    };
}

export function exigirEmpresa(requisicao, resposta, proximo) {
    exigir(Boolean(requisicao.usuario.barbeariaId), "Esta rota exige um usuário de barbearia.", 403);
    proximo();
}

export function usuarioSeguro(usuario) {
    return { id: usuario.id, barbeariaId: usuario.barbeariaId, nome: usuario.nome, email: usuario.email, perfil: usuario.perfil, ativo: usuario.ativo };
}
