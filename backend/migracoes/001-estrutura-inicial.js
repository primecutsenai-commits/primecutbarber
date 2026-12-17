import { DataTypes as Tipos } from "sequelize";

// A migração inicial mantém sua própria cópia deste esquema, preservando o histórico.
export function definirTabelas(Tipos) {
    const identificador = () => ({ type: Tipos.INTEGER.UNSIGNED, primaryKey: true, autoIncrement: true });
    const texto = (tamanho = 150, obrigatorio = true) => ({ type: Tipos.STRING(tamanho), allowNull: !obrigatorio });
    const numero = (padrao = 0) => ({ type: Tipos.INTEGER.UNSIGNED, allowNull: false, defaultValue: padrao });
    const dinheiro = (padrao = "0.00") => ({ type: Tipos.DECIMAL(12, 2), allowNull: false, defaultValue: padrao });
    const ativo = () => ({ type: Tipos.BOOLEAN, allowNull: false, defaultValue: true });
    const referencia = (tabela, opcional = false) => ({
        type: Tipos.INTEGER.UNSIGNED, allowNull: opcional,
        references: { model: tabela, key: "id" }, onDelete: "RESTRICT", onUpdate: "RESTRICT"
    });
    const datas = () => ({
        criadoEm: { type: Tipos.DATE, allowNull: false },
        atualizadoEm: { type: Tipos.DATE, allowNull: false }
    });
    const base = () => ({ id: identificador(), ...datas() });
    const empresa = () => ({ ...base(), barbeariaId: referencia("barbearias") });

    return {
        planos: {
            ...base(), nome: texto(60), valorMensal: dinheiro(), limiteProfissionais: numero(1),
            funcionalidades: { type: Tipos.JSON, allowNull: false }, diasTeste: numero(14), ativo: ativo()
        },
        barbearias: {
            ...base(), nome: texto(), slug: texto(100), logotipo: texto(500, false), endereco: texto(500, false),
            telefone: texto(25, false), whatsapp: texto(25, false), descricao: texto(2000, false),
            fusoHorario: { ...texto(80), defaultValue: "America/Sao_Paulo" },
            corPrimaria: { ...texto(7), defaultValue: "#d4af37" }, intervaloAgenda: numero(15), ativo: ativo()
        },
        usuarios: {
            ...base(), barbeariaId: referencia("barbearias", true), nome: texto(), email: texto(254),
            senhaHash: texto(100),
            perfil: { type: Tipos.ENUM("administrador_plataforma", "proprietario", "gerente", "barbeiro", "recepcionista"), allowNull: false },
            versaoToken: numero(), ativo: ativo()
        },
        barbeiros: {
            ...empresa(), usuarioId: referencia("usuarios", true), nome: texto(), foto: texto(500, false),
            especialidades: texto(500, false), percentualComissao: { type: Tipos.DECIMAL(5, 2), allowNull: false, defaultValue: "0.00" }, ativo: ativo()
        },
        clientes: {
            ...empresa(), nome: texto(), telefone: texto(25), email: texto(254, false), observacoes: texto(2000, false), ativo: ativo()
        },
        servicos: {
            ...empresa(), nome: texto(), descricao: texto(2000, false), preco: dinheiro(), duracao: numero(30), ativo: ativo()
        },
        barbeiros_servicos: {
            ...empresa(), barbeiroId: referencia("barbeiros"), servicoId: referencia("servicos")
        },
        horarios_funcionamento: {
            ...empresa(), diaSemana: numero(), inicio: texto(5), fim: texto(5)
        },
        horarios_profissionais: {
            ...empresa(), barbeiroId: referencia("barbeiros"), diaSemana: numero(), inicio: texto(5), fim: texto(5)
        },
        bloqueios_agenda: {
            ...empresa(), barbeiroId: referencia("barbeiros"), inicio: { type: Tipos.DATE, allowNull: false },
            fim: { type: Tipos.DATE, allowNull: false }, motivo: texto(500, false)
        },
        agendamentos: {
            ...empresa(), barbeiroId: referencia("barbeiros"), clienteId: referencia("clientes"),
            inicio: { type: Tipos.DATE, allowNull: false }, fim: { type: Tipos.DATE, allowNull: false },
            status: { type: Tipos.ENUM("pendente", "confirmado", "em_atendimento", "concluido", "cancelado", "nao_compareceu"), allowNull: false, defaultValue: "pendente" },
            origem: { type: Tipos.ENUM("painel", "publico"), allowNull: false }, precoTotal: dinheiro(), duracaoTotal: numero(),
            percentualComissao: { type: Tipos.DECIMAL(5, 2), allowNull: false, defaultValue: "0.00" },
            observacoes: texto(2000, false), tokenPublicoHash: texto(64, false),
            iniciadoEm: { type: Tipos.DATE, allowNull: true }, concluidoEm: { type: Tipos.DATE, allowNull: true }
        },
        agendamentos_servicos: {
            ...empresa(), agendamentoId: referencia("agendamentos"), servicoId: referencia("servicos"),
            nome: texto(), preco: dinheiro(), duracao: numero()
        },
        pagamentos: {
            ...empresa(), agendamentoId: referencia("agendamentos"), valor: dinheiro(),
            forma: { type: Tipos.ENUM("dinheiro", "pix", "cartao_credito", "cartao_debito"), allowNull: false },
            recebidoEm: { type: Tipos.DATE, allowNull: false }, chaveIdempotencia: texto(100)
        },
        despesas: {
            ...empresa(), descricao: texto(500), categoria: texto(100), valor: dinheiro(),
            pagoEm: { type: Tipos.DATE, allowNull: false }
        },
        comissoes: {
            ...empresa(), agendamentoId: referencia("agendamentos"), barbeiroId: referencia("barbeiros"),
            percentual: { type: Tipos.DECIMAL(5, 2), allowNull: false }, valor: dinheiro(),
            status: { type: Tipos.ENUM("pendente", "paga"), allowNull: false, defaultValue: "pendente" },
            pagaEm: { type: Tipos.DATE, allowNull: true }
        },
        assinaturas: {
            ...empresa(), planoId: referencia("planos"),
            status: { type: Tipos.ENUM("teste", "ativa", "suspensa", "cancelada"), allowNull: false, defaultValue: "teste" },
            inicio: { type: Tipos.DATE, allowNull: false }, vencimento: { type: Tipos.DATE, allowNull: false }
        },
        recuperacoes_senha: {
            ...base(), usuarioId: referencia("usuarios"), tokenHash: texto(64),
            expiraEm: { type: Tipos.DATE, allowNull: false }, usadoEm: { type: Tipos.DATE, allowNull: true }
        }
    };
}

export const indicesTabelas = {
    planos: [{ unique: true, fields: ["nome"] }],
    barbearias: [{ unique: true, fields: ["slug"] }],
    usuarios: [{ unique: true, fields: ["email"] }, { unique: true, fields: ["barbeariaId", "id"] }],
    barbeiros: [{ unique: true, fields: ["barbeariaId", "id"] }, { unique: true, fields: ["usuarioId"] }],
    clientes: [{ unique: true, fields: ["barbeariaId", "id"] }, { unique: true, fields: ["barbeariaId", "telefone"] }],
    servicos: [{ unique: true, fields: ["barbeariaId", "id"] }],
    barbeiros_servicos: [{ unique: true, fields: ["barbeiroId", "servicoId"] }],
    horarios_funcionamento: [{ unique: true, fields: ["barbeariaId", "diaSemana", "inicio"] }],
    horarios_profissionais: [{ unique: true, fields: ["barbeiroId", "diaSemana", "inicio"] }],
    bloqueios_agenda: [{ fields: ["barbeariaId", "barbeiroId", "inicio", "fim"] }],
    agendamentos: [{ unique: true, fields: ["barbeariaId", "id"] }, { fields: ["barbeariaId", "barbeiroId", "inicio", "fim"] }, { fields: ["barbeariaId", "status", "inicio"] }],
    agendamentos_servicos: [{ unique: true, fields: ["agendamentoId", "servicoId"] }],
    pagamentos: [{ unique: true, fields: ["barbeariaId", "chaveIdempotencia"] }, { fields: ["barbeariaId", "recebidoEm"] }],
    despesas: [{ fields: ["barbeariaId", "pagoEm"] }],
    comissoes: [{ unique: true, fields: ["agendamentoId"] }, { fields: ["barbeariaId", "status"] }],
    assinaturas: [{ unique: true, fields: ["barbeariaId"] }],
    recuperacoes_senha: [{ unique: true, fields: ["tokenHash"] }, { fields: ["usuarioId", "expiraEm"] }]
};

// As chaves compostas impedem vínculos entre empresas também no banco de dados.
export const vinculosEmpresa = [
    ["barbeiros", "usuarioId", "usuarios"],
    ["barbeiros_servicos", "barbeiroId", "barbeiros"], ["barbeiros_servicos", "servicoId", "servicos"],
    ["horarios_profissionais", "barbeiroId", "barbeiros"], ["bloqueios_agenda", "barbeiroId", "barbeiros"],
    ["agendamentos", "barbeiroId", "barbeiros"], ["agendamentos", "clienteId", "clientes"],
    ["agendamentos_servicos", "agendamentoId", "agendamentos"], ["agendamentos_servicos", "servicoId", "servicos"],
    ["pagamentos", "agendamentoId", "agendamentos"],
    ["comissoes", "agendamentoId", "agendamentos"], ["comissoes", "barbeiroId", "barbeiros"]
];


export async function aplicar(interfaceBanco) {
    const tabelas = definirTabelas(Tipos);
    const existentes = await interfaceBanco.showAllTables();
    if (Object.keys(tabelas).some((nome) => existentes.includes(nome))) {
        throw new Error("Existem tabelas sem o registro desta migração. Preserve os dados antes de corrigir o histórico.");
    }
    for (const [nome, atributos] of Object.entries(tabelas)) {
        await interfaceBanco.createTable(nome, atributos, { charset: "utf8mb4", collate: "utf8mb4_unicode_ci", engine: "InnoDB" });
        for (const [indice, opcoes] of (indicesTabelas[nome] ?? []).entries()) {
            await interfaceBanco.addIndex(nome, { ...opcoes, name: `indice_${nome}_${indice}` });
        }
    }
    for (const [tabela, coluna, destino] of vinculosEmpresa) {
        await interfaceBanco.addConstraint(tabela, {
            fields: ["barbeariaId", coluna], type: "foreign key",
            name: `empresa_${tabela}_${coluna}`,
            references: { table: destino, fields: ["barbeariaId", "id"] },
            onDelete: "RESTRICT", onUpdate: "RESTRICT"
        });
    }
    const verificacoes = [
        ["usuarios", "perfil_empresa", "(perfil = 'administrador_plataforma' AND barbeariaId IS NULL) OR (perfil <> 'administrador_plataforma' AND barbeariaId IS NOT NULL)"],
        ["barbearias", "intervalo", "intervaloAgenda BETWEEN 5 AND 60"],
        ["barbeiros", "percentual", "percentualComissao BETWEEN 0 AND 100"],
        ["servicos", "valores", "preco >= 0 AND duracao BETWEEN 5 AND 720"],
        ["horarios_funcionamento", "intervalo", "diaSemana BETWEEN 0 AND 6 AND inicio < fim"],
        ["horarios_profissionais", "intervalo", "diaSemana BETWEEN 0 AND 6 AND inicio < fim"],
        ["bloqueios_agenda", "intervalo", "inicio < fim"],
        ["agendamentos", "intervalo", "inicio < fim AND precoTotal >= 0 AND duracaoTotal > 0"],
        ["agendamentos_servicos", "valores", "preco >= 0 AND duracao > 0"],
        ["pagamentos", "valor", "valor > 0"], ["despesas", "valor", "valor > 0"],
        ["comissoes", "valores", "valor >= 0 AND percentual BETWEEN 0 AND 100"],
        ["planos", "valores", "valorMensal >= 0 AND limiteProfissionais > 0"],
        ["assinaturas", "periodo", "inicio < vencimento"]
    ];
    for (const [tabela, nome, expressao] of verificacoes) {
        await interfaceBanco.sequelize.query(`ALTER TABLE \`${tabela}\` ADD CONSTRAINT \`verificar_${tabela}_${nome}\` CHECK (${expressao})`);
    }
    const agora = new Date();
    await interfaceBanco.bulkInsert("planos", [
        { nome: "Básico", valorMensal: "49.90", limiteProfissionais: 2, diasTeste: 14, funcionalidades: JSON.stringify(["agenda", "clientes"]), ativo: true, criadoEm: agora, atualizadoEm: agora },
        { nome: "Profissional", valorMensal: "99.90", limiteProfissionais: 5, diasTeste: 14, funcionalidades: JSON.stringify(["agenda", "clientes", "financeiro", "relatorios"]), ativo: true, criadoEm: agora, atualizadoEm: agora },
        { nome: "Premium", valorMensal: "149.90", limiteProfissionais: 20, diasTeste: 14, funcionalidades: JSON.stringify(["agenda", "clientes", "financeiro", "relatorios"]), ativo: true, criadoEm: agora, atualizadoEm: agora }
    ]);
}

export async function desfazer(interfaceBanco) {
    // A reversão remove dados. Utilize apenas em banco isolado e com cópia de segurança.
    const tabelas = Object.keys(definirTabelas(Tipos)).reverse();
    for (const tabela of tabelas) await interfaceBanco.dropTable(tabela);
}
