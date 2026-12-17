import { randomBytes, randomUUID } from "node:crypto";
import { Op } from "sequelize";
import { carregarAmbiente, obterConfiguracaoBancoTeste } from "../../src/configuracoes/ambiente.js";
import { criarConexaoBanco } from "../../src/configuracoes/banco.js";
import { criarModelos } from "../../src/modelos/index.js";
import { executarMigracoes } from "../../src/servicos/migracoes.js";
import { criarAplicativo } from "../../src/aplicativo.js";
import { iniciarServidor } from "../../src/servicos/inicializacao.js";

export async function prepararTeste() {
    carregarAmbiente();
    const banco = criarConexaoBanco(obterConfiguracaoBancoTeste());
    await executarMigracoes(banco);
    const modelos = criarModelos(banco);
    const entregas = [];
    const seguranca = { chave: randomBytes(48).toString("base64url"), expiracao: 3600, origens: [], producao: false };
    const aplicativo = criarAplicativo({ banco, modelos, seguranca,
        enviarRecuperacao: async (email, token) => { entregas.push({ email, token }); } });
    const servidor = await iniciarServidor(aplicativo, banco, 0);
    const endereco = `http://127.0.0.1:${servidor.address().port}/api/v1`;
    const empresas = [];
    const usuariosExtras = [];
    const planosExtras = [];
    const senha = "Senha_ficticia_123!";

    async function requisitar(caminho, { metodo = "GET", corpo, token, cabecalhos = {} } = {}) {
        const resposta = await fetch(endereco + caminho, {
            method: metodo,
            headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}), ...cabecalhos },
            body: corpo === undefined ? undefined : JSON.stringify(corpo)
        });
        const dados = resposta.status === 204 ? null : await resposta.json();
        if (resposta.status === 201 && caminho === "/autenticacao/cadastro") empresas.push(dados.barbearia.id);
        return { status: resposta.status, dados, resposta };
    }

    async function cadastrar() {
        const identificador = `teste-${randomUUID()}`;
        const plano = await modelos.Plano.findOne({ where: { nome: "Premium" } });
        const resultado = await requisitar("/autenticacao/cadastro", { metodo: "POST", corpo: {
            barbearia: { nome: "Barbearia de teste", slug: identificador },
            proprietario: { nome: "Titular", email: `${identificador}@exemplo.com`, senha }, planoId: plano.id
        } });
        if (resultado.status !== 201) throw new Error(`Falha no cadastro de teste: ${resultado.status}`);
        return { ...resultado.dados, senha };
    }

    async function encerrar() {
        await new Promise((resolver) => servidor.close(resolver));
        try {
            const condicao = { barbeariaId: { [Op.in]: empresas } };
            const usuarios = await modelos.Usuario.findAll({ where: condicao, attributes: ["id"] });
            const ids = [...usuarios.map((usuario) => usuario.id), ...usuariosExtras];
            if (ids.length) await modelos.RecuperacaoSenha.destroy({ where: { usuarioId: ids } });
            for (const nome of ["Comissao", "Pagamento", "AgendamentoServico", "Agendamento", "BloqueioAgenda", "HorarioProfissional", "HorarioFuncionamento", "BarbeiroServico", "Assinatura", "Cliente", "Servico", "Barbeiro", "Usuario"]) {
                if (empresas.length) await modelos[nome].destroy({ where: condicao });
            }
            if (empresas.length) await modelos.Barbearia.destroy({ where: { id: empresas } });
            if (usuariosExtras.length) await modelos.Usuario.destroy({ where: { id: usuariosExtras } });
            if (planosExtras.length) await modelos.Plano.destroy({ where: { id: planosExtras } });
        } finally { await banco.close(); }
    }

    return { banco, modelos, seguranca, entregas, requisitar, cadastrar, encerrar, empresas, usuariosExtras, planosExtras, senha };
}
