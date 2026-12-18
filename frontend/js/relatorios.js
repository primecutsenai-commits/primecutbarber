import { solicitar } from "./api.js";
import { elemento, dataLocal, moeda, mostrarMensagem, botao } from "./interface.js";
import { iniciarPainel, gestao, cartao, indicador, tabela, filtrosPeriodo, validarPeriodo, aoEnviar } from "./componentes.js";
import { graficoFaturamento } from "./graficos.js";
import { baixarCsv } from "./exportacao.js";

const contexto = await iniciarPainel("Relatórios", gestao, "Compare os resultados do período e exporte os dados para sua análise.");
if (contexto) {
    const { conteudo, mensagem, barbearia } = contexto; const hoje = dataLocal(barbearia.fusoHorario);
    const filtros = elemento("form", "filtros"); filtros.method = "post"; filtrosPeriodo(filtros, `${hoje.slice(0, 7)}-01`, hoje);
    const consultar = elemento("button", "botao botao-secundario", "Gerar relatório"); consultar.type = "submit"; filtros.append(consultar);
    const resultado = elemento("div"); conteudo.append(filtros, resultado);
    async function carregar() {
        const periodo = validarPeriodo(filtros); const dados = await solicitar(`/relatorios?${new URLSearchParams(periodo)}`);
        const indicadores = elemento("div", "grade-indicadores");
        indicadores.append(indicador("Atendimentos concluídos", dados.agenda.atendimentosConcluidos), indicador("Cancelamentos", dados.agenda.agendamentosCancelados),
            indicador("Ausências", dados.agenda.ausencias), indicador("Ocupação", `${dados.agenda.taxaOcupacao}%`), indicador("Receita líquida", moeda(dados.financeiro.receitasLiquidas)),
            indicador("Lucro operacional", moeda(dados.financeiro.lucroOperacional)), indicador("Ticket médio", moeda(dados.financeiro.ticketMedio)));
        const faturamento = cartao("Evolução do faturamento"); const grafico = elemento("div"); graficoFaturamento(grafico, dados.financeiro.faturamentoDiario); faturamento.append(grafico);
        const servicos = cartao("Serviços realizados", "espaco-acima"); const dadosServicos = elemento("div");
        const linhasServicos = dados.agenda.servicosMaisRealizados.map((item) => [item.nome, item.quantidade, item.valor]);
        tabela(dadosServicos, ["Serviço", "Quantidade", "Valor dos serviços"], linhasServicos.map(([nome, quantidade, valor]) => [nome, quantidade, moeda(valor)])); servicos.append(dadosServicos);
        const profissionais = cartao("Desempenho dos profissionais", "espaco-acima"); const dadosProfissionais = elemento("div");
        const receitas = new Map(dados.financeiro.faturamentoProfissionais.map((item) => [item.barbeiroId, item.valor]));
        const linhasProfissionais = dados.agenda.desempenhoProfissionais.map((item) => [item.nome, item.agendamentos, item.concluidos, item.cancelados, item.valorServicosConcluidos, receitas.get(item.barbeiroId) ?? "0.00"]);
        tabela(dadosProfissionais, ["Profissional", "Reservas", "Concluídos", "Cancelados", "Serviços concluídos", "Recebimentos líquidos"], linhasProfissionais.map((linha) => [...linha.slice(0, 4), moeda(linha[4]), moeda(linha[5])])); profissionais.append(dadosProfissionais);
        const exportacoes = elemento("div", "barra-acoes");
        exportacoes.append(botao("Exportar faturamento CSV", () => baixarCsv(`faturamento-${periodo.inicio}-${periodo.fim}.csv`, ["Data", "Receita líquida"], dados.financeiro.faturamentoDiario.map((item) => [item.data, item.valor]))),
            botao("Exportar serviços CSV", () => baixarCsv(`servicos-${periodo.inicio}-${periodo.fim}.csv`, ["Serviço", "Quantidade", "Valor dos serviços"], linhasServicos)),
            botao("Exportar profissionais CSV", () => baixarCsv(`profissionais-${periodo.inicio}-${periodo.fim}.csv`, ["Profissional", "Reservas", "Concluídos", "Cancelados", "Serviços concluídos", "Recebimentos líquidos"], linhasProfissionais)));
        resultado.replaceChildren(exportacoes, indicadores, faturamento, servicos, profissionais,
            elemento("p", "nota espaco-acima", "A agenda considera a data marcada. O financeiro considera a data de cada recebimento, estorno, despesa e repasse."));
    }
    aoEnviar(filtros, carregar, mensagem, consultar);
    try { await carregar(); } catch (erro) { mostrarMensagem(mensagem, erro.message); }
}
