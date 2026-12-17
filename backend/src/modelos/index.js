import { DataTypes as Tipos } from "sequelize";
import { definirTabelas, indicesTabelas } from "./definicoes.js";

export function criarModelos(banco) {
    const tabelas = definirTabelas(Tipos);
    const nomes = {
        Plano: "planos", Barbearia: "barbearias", Usuario: "usuarios", Barbeiro: "barbeiros", Cliente: "clientes",
        Servico: "servicos", BarbeiroServico: "barbeiros_servicos", HorarioFuncionamento: "horarios_funcionamento",
        HorarioProfissional: "horarios_profissionais", BloqueioAgenda: "bloqueios_agenda", Agendamento: "agendamentos",
        AgendamentoServico: "agendamentos_servicos", Pagamento: "pagamentos", Despesa: "despesas",
        Comissao: "comissoes", Assinatura: "assinaturas", RecuperacaoSenha: "recuperacoes_senha"
    };
    const modelos = {};

    for (const [nome, tabela] of Object.entries(nomes)) {
        modelos[nome] = banco.define(nome, tabelas[tabela], {
            tableName: tabela, createdAt: "criadoEm", updatedAt: "atualizadoEm",
            indexes: indicesTabelas[tabela] ?? []
        });
    }

    // Uma barbearia reúne seus registros; cada registro pertence a uma empresa.
    for (const nome of ["Usuario", "Barbeiro", "Cliente", "Servico", "HorarioFuncionamento", "HorarioProfissional", "BloqueioAgenda", "Agendamento", "Pagamento", "Despesa", "Comissao"]) {
        modelos.Barbearia.hasMany(modelos[nome], { foreignKey: "barbeariaId", constraints: false });
        modelos[nome].belongsTo(modelos.Barbearia, { foreignKey: "barbeariaId", constraints: false });
    }

    // Cada empresa possui uma assinatura, associada a um plano configurável.
    modelos.Barbearia.hasOne(modelos.Assinatura, { foreignKey: "barbeariaId", constraints: false });
    modelos.Assinatura.belongsTo(modelos.Barbearia, { foreignKey: "barbeariaId", constraints: false });
    modelos.Plano.hasMany(modelos.Assinatura, { foreignKey: "planoId", constraints: false });
    modelos.Assinatura.belongsTo(modelos.Plano, { foreignKey: "planoId", constraints: false });

    // O vínculo opcional liga um profissional à sua conta de acesso.
    modelos.Usuario.hasOne(modelos.Barbeiro, { foreignKey: "usuarioId", constraints: false });
    modelos.Barbeiro.belongsTo(modelos.Usuario, { foreignKey: "usuarioId", constraints: false });

    // A tabela intermediária indica quais serviços o profissional está habilitado a executar.
    modelos.Barbeiro.belongsToMany(modelos.Servico, { through: modelos.BarbeiroServico, foreignKey: "barbeiroId", otherKey: "servicoId", constraints: false });
    modelos.Servico.belongsToMany(modelos.Barbeiro, { through: modelos.BarbeiroServico, foreignKey: "servicoId", otherKey: "barbeiroId", constraints: false });

    // Cliente e profissional mantêm todo o histórico dos respectivos agendamentos.
    modelos.Cliente.hasMany(modelos.Agendamento, { foreignKey: "clienteId", constraints: false });
    modelos.Agendamento.belongsTo(modelos.Cliente, { foreignKey: "clienteId", constraints: false });
    modelos.Barbeiro.hasMany(modelos.Agendamento, { foreignKey: "barbeiroId", constraints: false });
    modelos.Agendamento.belongsTo(modelos.Barbeiro, { foreignKey: "barbeiroId", constraints: false });

    // Os itens preservam nome, preço e duração no instante da reserva.
    modelos.Agendamento.hasMany(modelos.AgendamentoServico, { foreignKey: "agendamentoId", as: "itens", constraints: false });
    modelos.AgendamentoServico.belongsTo(modelos.Agendamento, { foreignKey: "agendamentoId", constraints: false });
    modelos.AgendamentoServico.belongsTo(modelos.Servico, { foreignKey: "servicoId", constraints: false });

    // Um atendimento pode ter pagamentos parciais e uma única comissão.
    modelos.Agendamento.hasMany(modelos.Pagamento, { foreignKey: "agendamentoId", constraints: false });
    modelos.Pagamento.belongsTo(modelos.Agendamento, { foreignKey: "agendamentoId", constraints: false });
    modelos.Agendamento.hasOne(modelos.Comissao, { foreignKey: "agendamentoId", constraints: false });
    modelos.Comissao.belongsTo(modelos.Agendamento, { foreignKey: "agendamentoId", constraints: false });
    modelos.Comissao.belongsTo(modelos.Barbeiro, { foreignKey: "barbeiroId", constraints: false });

    // Tokens temporários pertencem à conta, sem expor o hash em respostas públicas.
    modelos.Usuario.hasMany(modelos.RecuperacaoSenha, { foreignKey: "usuarioId", constraints: false });
    modelos.RecuperacaoSenha.belongsTo(modelos.Usuario, { foreignKey: "usuarioId", constraints: false });
    return modelos;
}
