import { DataTypes as Tipos } from "sequelize";

export async function aplicar(interfaceBanco) {
    await interfaceBanco.addColumn("pagamentos", "estornadoEm", { type: Tipos.DATE, allowNull: true });
    await interfaceBanco.addColumn("pagamentos", "motivoEstorno", { type: Tipos.STRING(500), allowNull: true });
    await interfaceBanco.addColumn("despesas", "canceladaEm", { type: Tipos.DATE, allowNull: true });
    await interfaceBanco.addColumn("despesas", "motivoCancelamento", { type: Tipos.STRING(500), allowNull: true });
}

export async function desfazer(interfaceBanco) {
    for (const campo of ["estornadoEm", "motivoEstorno"]) await interfaceBanco.removeColumn("pagamentos", campo);
    for (const campo of ["canceladaEm", "motivoCancelamento"]) await interfaceBanco.removeColumn("despesas", campo);
}
