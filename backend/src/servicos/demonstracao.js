import bcrypt from "bcrypt";
import { exigir } from "../utilitarios/erros.js";
import * as validar from "../utilitarios/validacoes.js";
import { partesLocais, somarDias, horarioParaUtc } from "../utilitarios/datas.js";
import { calcularComissao } from "../utilitarios/dinheiro.js";

export const contasDemonstracao = [
    { nome: "Administrador de demonstração", email: "administrador@primecut.test", perfil: "administrador_plataforma" },
    { nome: "Mariana — proprietária", email: "proprietario@primecut.test", perfil: "proprietario" },
    { nome: "Ricardo — gerente", email: "gerente@primecut.test", perfil: "gerente" },
    { nome: "Ana — recepção", email: "recepcao@primecut.test", perfil: "recepcionista" },
    { nome: "Lucas — barbeiro", email: "lucas@primecut.test", perfil: "barbeiro" },
    { nome: "Rafael — barbeiro", email: "rafael@primecut.test", perfil: "barbeiro" }
];

export function validarAmbienteDemonstracao(ambiente = process.env.NODE_ENV) {
    exigir(ambiente === undefined || ["development", "test"].includes(ambiente),
        "A demonstração só pode ser criada em desenvolvimento ou testes.");
}

export async function criarDemonstracao({ banco, modelos }, contas, ambiente = process.env.NODE_ENV) {
    validarAmbienteDemonstracao(ambiente);
    exigir(Array.isArray(contas) && contas.length === contasDemonstracao.length, "Arquivo de acessos da demonstração inválido.");
    for (const [indice, definicao] of contasDemonstracao.entries()) {
        const conta = contas[indice];
        exigir(conta?.email === definicao.email && conta.perfil === definicao.perfil, "Os acessos não correspondem às contas demonstrativas.");
        validar.senha(conta.senha);
    }

    return banco.transaction(async (transacao) => {
        const existente = await modelos.Barbearia.findOne({ where: { slug: "primecut-demonstracao" }, transaction: transacao });
        if (existente) {
            // Nunca redefine senhas, renova assinaturas ou altera dados usados pelo usuário.
            const usuarios = await modelos.Usuario.findAll({ where: { email: contas.map((conta) => conta.email) }, transaction: transacao });
            exigir(usuarios.length === contas.length && usuarios.every((usuario) => {
                const definicao = contas.find((conta) => conta.email === usuario.email);
                return usuario.perfil === definicao.perfil && usuario.barbeariaId === (usuario.perfil === "administrador_plataforma" ? null : existente.id);
            }), "Já existe um cadastro com o identificador da demonstração. Nenhum dado foi alterado.");
            return { barbeariaId: existente.id, criada: false, slug: existente.slug };
        }
        const colisoes = await modelos.Usuario.count({ where: { email: contas.map((conta) => conta.email) }, transaction: transacao });
        exigir(colisoes === 0, "Um e-mail demonstrativo já está cadastrado. Nenhuma conta será sobrescrita.");

        const plano = await modelos.Plano.create({
            nome: "Demonstração local", valorMensal: "99.90", limiteProfissionais: 5,
            funcionalidades: ["agenda", "clientes", "financeiro", "relatorios"], diasTeste: 30, ativo: false
        }, { transaction: transacao });
        const barbearia = await modelos.Barbearia.create({
            nome: "Barbearia PrimeCut Demonstração", slug: "primecut-demonstracao",
            endereco: "Rua de Exemplo, 100 — endereço fictício", telefone: "11900001000", whatsapp: "11900001000",
            descricao: "Barbearia fictícia para conhecer e testar o PrimeCut. Nenhum atendimento real é realizado.",
            fusoHorario: "America/Sao_Paulo", corPrimaria: "#946936", intervaloAgenda: 15
        }, { transaction: transacao });
        const barbeariaId = barbearia.id;
        const agora = new Date();
        await modelos.Assinatura.create({
            barbeariaId, planoId: plano.id, status: "ativa", inicio: agora,
            vencimento: new Date(agora.getTime() + 30 * 86400000)
        }, { transaction: transacao });
        const usuarios = [];
        for (const conta of contas) {
            usuarios.push(await modelos.Usuario.create({
                nome: conta.nome, email: conta.email, perfil: conta.perfil,
                barbeariaId: conta.perfil === "administrador_plataforma" ? null : barbeariaId,
                senhaHash: await bcrypt.hash(conta.senha, 12)
            }, { transaction: transacao }));
        }
        const servicos = await modelos.Servico.bulkCreate([
            { nome: "Corte clássico", preco: "45.00", duracao: 30 },
            { nome: "Barba e acabamento", preco: "30.00", duracao: 20 },
            { nome: "Acabamento", preco: "20.00", duracao: 15 },
            { nome: "Tratamento capilar", preco: "60.00", duracao: 40 }
        ].map((servico) => ({ ...servico, barbeariaId, descricao: "Serviço fictício de demonstração." })), { transaction: transacao });
        const profissionais = [];
        for (const [indice, usuario] of usuarios.filter((conta) => conta.perfil === "barbeiro").entries()) {
            const barbeiro = await modelos.Barbeiro.create({
                barbeariaId, usuarioId: usuario.id, nome: usuario.nome.split(" — ")[0],
                especialidades: indice === 0 ? "Cortes clássicos e barba" : "Cortes modernos e tratamento capilar",
                percentualComissao: indice === 0 ? "40.00" : "35.00"
            }, { transaction: transacao });
            profissionais.push(barbeiro);
            await modelos.BarbeiroServico.bulkCreate(servicos.map((servico) => ({
                barbeariaId, barbeiroId: barbeiro.id, servicoId: servico.id
            })), { transaction: transacao });
        }
        const horarios = [];
        for (let diaSemana = 1; diaSemana <= 6; diaSemana += 1) {
            horarios.push({ diaSemana, inicio: "09:00", fim: "12:00" }, { diaSemana, inicio: "13:00", fim: "18:00" });
        }
        await modelos.HorarioFuncionamento.bulkCreate(horarios.map((horario) => ({ ...horario, barbeariaId })), { transaction: transacao });
        for (const barbeiro of profissionais) {
            await modelos.HorarioProfissional.bulkCreate(horarios.map((horario) => ({
                ...horario, barbeariaId, barbeiroId: barbeiro.id
            })), { transaction: transacao });
        }
        const nomesClientes = ["João Almeida", "Pedro Santos", "Carlos Oliveira", "Felipe Costa", "Bruno Lima", "André Souza", "Diego Rocha", "Gustavo Martins"];
        const clientes = await modelos.Cliente.bulkCreate(nomesClientes.map((nome, indice) => ({
            barbeariaId, nome, telefone: `1190000200${indice}`, email: `cliente${indice + 1}@primecut.test`,
            observacoes: "Cliente fictício de demonstração."
        })), { transaction: transacao });
        const hoje = partesLocais(agora, barbearia.fusoHorario).data;
        async function criarAtendimento(data, hora, indice, status) {
            const servico = servicos[indice % servicos.length];
            const barbeiro = profissionais[indice % profissionais.length];
            const inicio = horarioParaUtc(data, hora, barbearia.fusoHorario);
            const fim = new Date(inicio.getTime() + servico.duracao * 60000);
            const concluido = status === "concluido";
            const agendamento = await modelos.Agendamento.create({
                barbeariaId, barbeiroId: barbeiro.id, clienteId: clientes[indice % clientes.length].id,
                inicio, fim, status, origem: "painel", precoTotal: servico.preco, duracaoTotal: servico.duracao,
                percentualComissao: barbeiro.percentualComissao, observacoes: "Atendimento fictício de demonstração.",
                iniciadoEm: concluido ? inicio : null, concluidoEm: concluido ? fim : null
            }, { transaction: transacao });
            await modelos.AgendamentoServico.create({
                barbeariaId, agendamentoId: agendamento.id, servicoId: servico.id,
                nome: servico.nome, preco: servico.preco, duracao: servico.duracao
            }, { transaction: transacao });
            if (concluido) {
                await modelos.Pagamento.create({
                    barbeariaId, agendamentoId: agendamento.id, valor: servico.preco,
                    forma: ["pix", "dinheiro", "cartao_credito", "cartao_debito"][indice % 4],
                    recebidoEm: fim, chaveIdempotencia: `demonstracao-${agendamento.id}`
                }, { transaction: transacao });
                await modelos.Comissao.create({
                    barbeariaId, agendamentoId: agendamento.id, barbeiroId: barbeiro.id,
                    percentual: barbeiro.percentualComissao, valor: calcularComissao(servico.preco, barbeiro.percentualComissao),
                    status: indice % 3 === 0 ? "paga" : "pendente", pagaEm: indice % 3 === 0 ? fim : null
                }, { transaction: transacao });
            }
        }
        let passado = hoje;
        for (let indice = 0; indice < 10; indice += 1) {
            do { passado = somarDias(passado, -1); } while (new Date(`${passado}T12:00Z`).getUTCDay() === 0);
            await criarAtendimento(passado, "10:00", indice, indice === 8 ? "cancelado" : indice === 9 ? "nao_compareceu" : "concluido");
        }
        let futuro = hoje;
        for (let indice = 0; indice < 3; indice += 1) {
            do { futuro = somarDias(futuro, 1); } while (new Date(`${futuro}T12:00Z`).getUTCDay() === 0);
            await criarAtendimento(futuro, "10:00", indice, "confirmado");
            await criarAtendimento(futuro, "14:00", indice + 3, "pendente");
        }
        await modelos.BloqueioAgenda.create({
            barbeariaId, barbeiroId: profissionais[0].id,
            inicio: horarioParaUtc(futuro, "16:00", barbearia.fusoHorario),
            fim: horarioParaUtc(futuro, "17:00", barbearia.fusoHorario), motivo: "Treinamento fictício da equipe."
        }, { transaction: transacao });
        await modelos.Despesa.bulkCreate([
            { barbeariaId, descricao: "Produtos — demonstração", categoria: "Materiais", valor: "80.00", pagoEm: horarioParaUtc(passado, "15:00", barbearia.fusoHorario) },
            { barbeariaId, descricao: "Manutenção — demonstração", categoria: "Manutenção", valor: "50.00", pagoEm: horarioParaUtc(passado, "15:30", barbearia.fusoHorario) }
        ], { transaction: transacao });
        return { barbeariaId, criada: true, slug: barbearia.slug, planoId: plano.id };
    });
}
