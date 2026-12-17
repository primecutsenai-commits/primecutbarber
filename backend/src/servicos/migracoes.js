import { DataTypes as Tipos, QueryTypes } from "sequelize";
import { aplicar } from "../../migracoes/001-estrutura-inicial.js";

export async function executarMigracoes(banco) {
    // O bloqueio fica em uma conexão dedicada; DDL no MySQL faz commit implícito.
    const conexao = await banco.connectionManager.getConnection({ type: "WRITE" });
    const chave = `primecut_migracoes_${banco.config.database}`.slice(0, 64);

    try {
        const [registros] = await conexao.promise().query("SELECT GET_LOCK(?, 10) AS obtido", [chave]);
        if (Number(registros[0].obtido) !== 1) {
            throw new Error("Outra execução de migrações está em andamento.");
        }

        const interfaceBanco = banco.getQueryInterface();
        await interfaceBanco.createTable("migracoes", {
            nome: { type: Tipos.STRING(150), primaryKey: true },
            estado: { type: Tipos.STRING(20), allowNull: false },
            aplicadoEm: { type: Tipos.DATE, allowNull: true }
        });
        const nome = "001-estrutura-inicial";
        const existentes = await banco.query("SELECT estado FROM migracoes WHERE nome = ?", {
            replacements: [nome], type: QueryTypes.SELECT
        });

        if (existentes[0]?.estado === "concluida") {
            return;
        }
        if (existentes.length) {
            throw new Error("A migração inicial está incompleta. Consulte documentacao/banco-de-dados.md antes de tentar novamente.");
        }

        await banco.query("INSERT INTO migracoes (nome, estado) VALUES (?, ?)", { replacements: [nome, "em_andamento"] });
        await aplicar(interfaceBanco);
        await banco.query("UPDATE migracoes SET estado = ?, aplicadoEm = ? WHERE nome = ?", {
            replacements: ["concluida", new Date(), nome]
        });
    } finally {
        try {
            await conexao.promise().query("SELECT RELEASE_LOCK(?)", [chave]);
        } finally {
            await banco.connectionManager.releaseConnection(conexao);
        }
    }
}
