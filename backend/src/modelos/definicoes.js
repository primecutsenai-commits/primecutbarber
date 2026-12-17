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
        criadoEm: { type: Tipos.DATE(3), allowNull: false },
        atualizadoEm: { type: Tipos.DATE(3), allowNull: false }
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
            ...empresa(), barbeiroId: referencia("barbeiros"), inicio: { type: Tipos.DATE(3), allowNull: false },
            fim: { type: Tipos.DATE(3), allowNull: false }, motivo: texto(500, false)
        },
        agendamentos: {
            ...empresa(), barbeiroId: referencia("barbeiros"), clienteId: referencia("clientes"),
            inicio: { type: Tipos.DATE(3), allowNull: false }, fim: { type: Tipos.DATE(3), allowNull: false },
            status: { type: Tipos.ENUM("pendente", "confirmado", "em_atendimento", "concluido", "cancelado", "nao_compareceu"), allowNull: false, defaultValue: "pendente" },
            origem: { type: Tipos.ENUM("painel", "publico"), allowNull: false }, precoTotal: dinheiro(), duracaoTotal: numero(),
            percentualComissao: { type: Tipos.DECIMAL(5, 2), allowNull: false, defaultValue: "0.00" },
            observacoes: texto(2000, false), tokenPublicoHash: texto(64, false),
            iniciadoEm: { type: Tipos.DATE(3), allowNull: true }, concluidoEm: { type: Tipos.DATE(3), allowNull: true }
        },
        agendamentos_servicos: {
            ...empresa(), agendamentoId: referencia("agendamentos"), servicoId: referencia("servicos"),
            nome: texto(), preco: dinheiro(), duracao: numero()
        },
        pagamentos: {
            ...empresa(), agendamentoId: referencia("agendamentos"), valor: dinheiro(),
            forma: { type: Tipos.ENUM("dinheiro", "pix", "cartao_credito", "cartao_debito"), allowNull: false },
            recebidoEm: { type: Tipos.DATE(3), allowNull: false }, chaveIdempotencia: texto(100),
            estornadoEm: { type: Tipos.DATE(3), allowNull: true }, motivoEstorno: texto(500, false)
        },
        despesas: {
            ...empresa(), descricao: texto(500), categoria: texto(100), valor: dinheiro(),
            pagoEm: { type: Tipos.DATE(3), allowNull: false },
            canceladaEm: { type: Tipos.DATE(3), allowNull: true }, motivoCancelamento: texto(500, false)
        },
        comissoes: {
            ...empresa(), agendamentoId: referencia("agendamentos"), barbeiroId: referencia("barbeiros"),
            percentual: { type: Tipos.DECIMAL(5, 2), allowNull: false }, valor: dinheiro(),
            status: { type: Tipos.ENUM("pendente", "paga"), allowNull: false, defaultValue: "pendente" },
            pagaEm: { type: Tipos.DATE(3), allowNull: true }
        },
        assinaturas: {
            ...empresa(), planoId: referencia("planos"),
            status: { type: Tipos.ENUM("teste", "ativa", "suspensa", "cancelada"), allowNull: false, defaultValue: "teste" },
            inicio: { type: Tipos.DATE(3), allowNull: false }, vencimento: { type: Tipos.DATE(3), allowNull: false }
        },
        recuperacoes_senha: {
            ...base(), usuarioId: referencia("usuarios"), tokenHash: texto(64),
            expiraEm: { type: Tipos.DATE(3), allowNull: false }, usadoEm: { type: Tipos.DATE(3), allowNull: true }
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
