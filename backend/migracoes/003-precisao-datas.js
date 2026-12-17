import { DataTypes as Tipos } from "sequelize";

const tabelas = ["planos", "barbearias", "usuarios", "barbeiros", "clientes", "servicos", "barbeiros_servicos",
    "horarios_funcionamento", "horarios_profissionais", "bloqueios_agenda", "agendamentos", "agendamentos_servicos",
    "pagamentos", "despesas", "comissoes", "assinaturas", "recuperacoes_senha"];
const obrigatorias = {
    bloqueios_agenda: ["inicio", "fim"], agendamentos: ["inicio", "fim"], pagamentos: ["recebidoEm"],
    despesas: ["pagoEm"], assinaturas: ["inicio", "vencimento"], recuperacoes_senha: ["expiraEm"]
};
const opcionais = {
    agendamentos: ["iniciadoEm", "concluidoEm"], pagamentos: ["estornadoEm"], despesas: ["canceladaEm"],
    comissoes: ["pagaEm"], recuperacoes_senha: ["usadoEm"]
};

async function ajustar(interfaceBanco, precisao) {
    for (const tabela of tabelas) {
        for (const campo of ["criadoEm", "atualizadoEm", ...(obrigatorias[tabela] ?? [])]) {
            await interfaceBanco.changeColumn(tabela, campo, { type: Tipos.DATE(precisao), allowNull: false });
        }
        for (const campo of opcionais[tabela] ?? []) {
            await interfaceBanco.changeColumn(tabela, campo, { type: Tipos.DATE(precisao), allowNull: true });
        }
    }
}

export async function aplicar(interfaceBanco) { await ajustar(interfaceBanco, 3); }
export async function desfazer(interfaceBanco) { await ajustar(interfaceBanco, 0); }
