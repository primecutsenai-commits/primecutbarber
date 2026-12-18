import { solicitar } from "./api.js";
import { elemento, dataLocal, dataFormatada, moeda, selo, mostrarMensagem, link } from "./interface.js";
import { iniciarPainel, cartao, indicador, tabela, filtrosPeriodo, validarPeriodo, aoEnviar } from "./componentes.js";
import { graficoFaturamento } from "./graficos.js";

const contexto = await iniciarPainel("Dashboard", undefined, "Acompanhe sua agenda e os resultados da barbearia.");
if (contexto) {
    const { conteudo, mensagem, barbearia } = contexto;
    const hoje = dataLocal(barbearia.fusoHorario);
    const formulario = elemento("form", "filtros"); formulario.method = "post";
    filtrosPeriodo(formulario, `${hoje.slice(0, 7)}-01`, hoje);
    const atualizar = elemento("button", "botao botao-secundario", "Atualizar"); atualizar.type = "submit"; formulario.append(atualizar);
    const resultado = elemento("div"); conteudo.append(formulario, resultado);

    async function carregar() {
        const parametros = new URLSearchParams(validarPeriodo(formulario));
        const dados = await solicitar(`/dashboard?${parametros}`);
        resultado.replaceChildren(); const indicadores = elemento("div", "grade-indicadores");
        indicadores.append(indicador("Agendamentos", dados.agenda.agendamentos, "No período selecionado"), indicador("Concluídos", dados.agenda.atendimentosConcluidos),
            indicador("Cancelados", dados.agenda.agendamentosCancelados), indicador("Taxa de ocupação", `${dados.agenda.taxaOcupacao}%`));
        if (dados.clientesCadastrados !== null) indicadores.append(indicador("Clientes cadastrados", dados.clientesCadastrados), indicador("Novos clientes", dados.novosClientes));
        if (dados.financeiro) indicadores.append(indicador("Faturamento hoje", moeda(dados.financeiro.faturamentoHoje)), indicador("Faturamento mensal", moeda(dados.financeiro.faturamentoMes)),
            indicador("Ticket médio", moeda(dados.financeiro.ticketMedio), "Recebimentos no período"), indicador("Lucro operacional", moeda(dados.financeiro.lucroOperacional)));
        resultado.append(indicadores);
        if (dados.financeiro) { const financeiro = cartao("Evolução do faturamento"); const grafico = elemento("div"); graficoFaturamento(grafico, dados.financeiro.faturamentoDiario); financeiro.append(grafico); resultado.append(financeiro); }
        const grade = elemento("div", "grade-painel espaco-acima"); const nomes = new Map(dados.agenda.desempenhoProfissionais.map((item) => [item.barbeiroId, item.nome]));
        for (const [titulo, registros] of [["Agenda de hoje · até 100 reservas", dados.agendamentosDia], ["Próximos atendimentos · até 10 reservas", dados.proximosAgendamentos]]) {
            const secao = cartao(titulo); const lista = elemento("div");
            tabela(lista, ["Agendamento", "Horário", "Profissional", "Situação"], registros.map((item) => [link(`#${item.id}`, `/painel/agendamentos.html?id=${item.id}`, "link-texto"), dataFormatada(item.inicio, barbearia.fusoHorario), nomes.get(item.barbeiroId) ?? `#${item.barbeiroId}`, selo(item.status)]), "Nenhum agendamento para exibir.");
            secao.append(lista); grade.append(secao);
        }
        const servicos = cartao("Serviços mais realizados"); const listaServicos = elemento("div");
        tabela(listaServicos, ["Serviço", "Quantidade", "Valor dos serviços"], dados.agenda.servicosMaisRealizados.map((item) => [item.nome, item.quantidade, moeda(item.valor)])); servicos.append(listaServicos);
        const profissionais = cartao("Desempenho dos profissionais"); const listaProfissionais = elemento("div");
        tabela(listaProfissionais, ["Profissional", "Reservas", "Concluídos", "Cancelados"], dados.agenda.desempenhoProfissionais.map((item) => [item.nome, item.agendamentos, item.concluidos, item.cancelados])); profissionais.append(listaProfissionais);
        grade.append(servicos, profissionais); resultado.append(grade);
    }
    aoEnviar(formulario, carregar, mensagem, atualizar);
    try { await carregar(); } catch (erro) { mostrarMensagem(mensagem, erro.message); }
}
