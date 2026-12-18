import { DataTypes as Tipos, QueryTypes } from "sequelize";
import { aplicar as aplicarInicial } from "../../migracoes/001-estrutura-inicial.js";
import { aplicar as aplicarFinanceiro } from "../../migracoes/002-estornos-financeiros.js";
import { aplicar as aplicarPrecisao } from "../../migracoes/003-precisao-datas.js";

const migracoes = [
    { nome: "001-estrutura-inicial", aplicar: aplicarInicial },
    { nome: "002-estornos-financeiros", aplicar: aplicarFinanceiro },
    { nome: "003-precisao-datas", aplicar: aplicarPrecisao }
];

export async function verificarMigracoes(banco) {
    let registros;
    try { registros = await banco.query("SELECT nome, estado FROM migracoes", { type: QueryTypes.SELECT }); }
    catch { throw new Error("Execute npm run migrar antes de iniciar a API."); }
    const esperadas = new Set(migracoes.map((migracao) => migracao.nome));
    if (registros.some((registro) => !esperadas.has(registro.nome))
        || migracoes.some((migracao) => !registros.some((registro) => registro.nome === migracao.nome && registro.estado === "concluida"))) {
        throw new Error("As migrações estão pendentes, incompletas ou incompatíveis com esta versão. Confira o histórico antes de iniciar a API.");
    }
}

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
        for (const migracao of migracoes) {
            const existentes = await banco.query("SELECT estado FROM migracoes WHERE nome = ?", {
                replacements: [migracao.nome], type: QueryTypes.SELECT
            });
            if (existentes[0]?.estado === "concluida") continue;
            if (existentes.length) {
                throw new Error("Uma migração está incompleta. Consulte documentacao/banco-de-dados.md antes de tentar novamente.");
            }
            await banco.query("INSERT INTO migracoes (nome, estado) VALUES (?, ?)", { replacements: [migracao.nome, "em_andamento"] });
            await migracao.aplicar(interfaceBanco);
            await banco.query("UPDATE migracoes SET estado = ?, aplicadoEm = ? WHERE nome = ?", {
                replacements: ["concluida", new Date(), migracao.nome]
            });
        }
    } finally {
        try {
            await conexao.promise().query("SELECT RELEASE_LOCK(?)", [chave]);
        } finally {
            await banco.connectionManager.releaseConnection(conexao);
        }
    }
}
