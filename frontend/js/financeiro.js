import { solicitar } from "./api.js";
import { elemento, dataLocal, dataFormatada, moeda, mostrarMensagem, link } from "./interface.js";
import { instanteNoFuso } from "./datas.js";
import { registrarRecebimento, obterRecebimentoPendente } from "./recebimentos.js";
import { iniciarPainel, atendimento, gestao, campo, selecao, cartao, indicador, tabela, paginar, filtrosPeriodo, validarPeriodo, aoEnviar, botaoAcao, dialogoFormulario, pedirMotivo } from "./componentes.js";
import { graficoFaturamento } from "./graficos.js";

export const formasPagamento = [["dinheiro", "Dinheiro"], ["pix", "Pix"], ["cartao_credito", "Cartão de crédito"], ["cartao_debito", "Cartão de débito"]];
const contexto = await iniciarPainel("Financeiro", atendimento, "Registre recebimentos, acompanhe o caixa e mantenha o histórico financeiro.");
if (contexto) {
    const { conteudo, mensagem, usuario, barbearia } = contexto; const podeGerir = gestao.includes(usuario.perfil); const hoje = dataLocal(barbearia.fusoHorario);
    const filtros = elemento("form", "filtros"); filtros.method = "post"; filtrosPeriodo(filtros, `${hoje.slice(0, 7)}-01`, hoje);
    filtros.append(campo("agendamentoId", "Filtrar recebimentos por reserva", "number", { min: "1", step: "1", value: new URLSearchParams(location.search).get("agendamento") ?? "" }));
    const consultar = elemento("button", "botao botao-secundario", "Consultar"); consultar.type = "submit"; filtros.append(consultar);
    const barra = elemento("div", "barra-acoes"); barra.append(botaoAcao("Registrar recebimento", () => receber(), mensagem, "botao botao-primario"));
    const resumo = elemento("div"); const pagamentos = cartao("Histórico de recebimentos"); const listaPagamentos = elemento("div"); const paginasPagamentos = elemento("div", "paginacao"); pagamentos.append(listaPagamentos, paginasPagamentos);
    conteudo.append(barra, filtros, resumo, pagamentos);
    let possuiFinanceiro = false;
    let despesas; let listaDespesas; let paginasDespesas;
    async function carregarPagamentos(pagina = 1) {
        const parametros = new URLSearchParams({ ...validarPeriodo(filtros), pagina, limite: 20 });
        if (filtros.elements.agendamentoId.value) parametros.set("agendamentoId", filtros.elements.agendamentoId.value);
        const resultado = await solicitar(`/pagamentos?${parametros}`);
        tabela(listaPagamentos, ["Reserva", "Recebido em", "Valor", "Forma", "Situação", "Ações"], resultado.dados.map((item) => [link(`#${item.agendamentoId}`, `/painel/agendamentos.html?id=${item.agendamentoId}`, "link-texto"), dataFormatada(item.recebidoEm, barbearia.fusoHorario), moeda(item.valor),
            new Map(formasPagamento).get(item.forma), item.estornadoEm ? `Estornado: ${item.motivoEstorno}` : "Recebido", podeGerir && !item.estornadoEm ? botaoAcao("Estornar", async () => {
                const motivo = await pedirMotivo("Estornar recebimento", "Registre o motivo da devolução. O lançamento original será preservado."); if (!motivo) return;
                await solicitar(`/pagamentos/${item.id}/estornar`, { metodo: "POST", dados: { motivo } }); await carregarTudo();
            }, mensagem) : "—"])); paginar(paginasPagamentos, resultado, carregarPagamentos, mensagem);
    }
    async function carregarResumo() {
        if (!possuiFinanceiro) return;
        const dados = await solicitar(`/financeiro?${new URLSearchParams(validarPeriodo(filtros))}`);
        const indicadores = elemento("div", "grade-indicadores");
        for (const [titulo, chave] of [["Receitas brutas", "receitasBrutas"], ["Estornos", "estornos"], ["Receita líquida", "receitasLiquidas"], ["Despesas líquidas", "despesasLiquidas"], ["Comissões pagas", "comissoesPagas"], ["Lucro operacional", "lucroOperacional"], ["Ticket médio", "ticketMedio"]]) indicadores.append(indicador(titulo, moeda(dados[chave])));
        const grafico = cartao("Faturamento diário"); const desenho = elemento("div"); graficoFaturamento(desenho, dados.faturamentoDiario); grafico.append(desenho);
        const series = cartao("Faturamento por semana e mês"); const semanal = elemento("div"); const mensal = elemento("div");
        tabela(semanal, ["Semana iniciada em", "Faturamento"], dados.faturamentoSemanal.map((item) => [dataFormatada(item.semana), moeda(item.valor)]));
        tabela(mensal, ["Mês", "Faturamento"], dados.faturamentoMensal.map((item) => [item.mes, moeda(item.valor)])); series.append(semanal, mensal);
        resumo.replaceChildren(indicadores, grafico, series);
    }
    async function carregarDespesas(pagina = 1) {
        if (!possuiFinanceiro) return;
        const resultado = await solicitar(`/despesas?${new URLSearchParams({ ...validarPeriodo(filtros), pagina, limite: 20 })}`);
        tabela(listaDespesas, ["Descrição", "Categoria", "Pago em", "Valor", "Situação", "Ações"], resultado.dados.map((item) => {
            const acoes = elemento("div", "acoes-linha");
            if (!item.canceladaEm) acoes.append(botaoAcao("Editar", () => editarDespesa(item), mensagem), botaoAcao("Cancelar", async () => {
                const motivo = await pedirMotivo("Cancelar despesa", "Para corrigir valor ou data, cancele e registre outro lançamento."); if (!motivo) return;
                await solicitar(`/despesas/${item.id}`, { metodo: "DELETE", dados: { motivo } }); await carregarTudo();
            }, mensagem));
            return [item.descricao, item.categoria, dataFormatada(item.pagoEm, barbearia.fusoHorario), moeda(item.valor), item.canceladaEm ? `Cancelada: ${item.motivoCancelamento}` : "Paga", acoes];
        })); paginar(paginasDespesas, resultado, carregarDespesas, mensagem);
    }
    async function carregarTudo() { await Promise.all([carregarPagamentos(), carregarResumo(), carregarDespesas()]); }
    function receber() {
        const pendente = obterRecebimentoPendente(usuario);
        const dados = pendente?.dados ?? {};
        const janela = dialogoFormulario(pendente ? "Confirmar recebimento pendente" : "Registrar recebimento"); const { formulario, dialogo, salvar } = janela;
        formulario.append(campo("agendamentoId", "Número do agendamento", "number", { required: true, min: "1", step: "1", readOnly: Boolean(pendente), value: dados.agendamentoId ?? filtros.elements.agendamentoId.value }),
            campo("valor", "Valor recebido (R$)", "number", { required: true, min: ".01", max: "9999999999.99", step: ".01", readOnly: Boolean(pendente), value: dados.valor ?? "" }),
            selecao("forma", "Forma de pagamento", formasPagamento, dados.forma ?? "pix"),
            campo("recebidoEm", "Data e hora (vazio para agora)", "datetime-local", { disabled: Boolean(pendente) }),
            elemento("p", "nota", pendente ? "Reenvie o recebimento anterior para consultar sua confirmação. O mesmo recebimento será registrado uma única vez." : "O agendamento precisa estar confirmado, em atendimento ou concluído. O valor não pode exceder seu saldo."), salvar);
        formulario.elements.forma.disabled = Boolean(pendente);
        aoEnviar(formulario, async () => {
            const envio = pendente?.dados ?? { agendamentoId: Number(formulario.elements.agendamentoId.value), valor: formulario.elements.valor.value, forma: formulario.elements.forma.value,
                ...(formulario.elements.recebidoEm.value ? { recebidoEm: instanteNoFuso(formulario.elements.recebidoEm.value, barbearia.fusoHorario) } : {}) };
            await registrarRecebimento(usuario, envio); dialogo.close(); mostrarMensagem(mensagem, "Recebimento registrado.", "sucesso");
            try { await carregarTudo(); } catch (erro) { mostrarMensagem(mensagem, erro.message); }
        }, janela.mensagem, salvar); dialogo.showModal();
    }
    function editarDespesa(despesa = {}) {
        const janela = dialogoFormulario(despesa.id ? "Editar despesa" : "Registrar despesa"); const { formulario, dialogo, salvar } = janela;
        formulario.append(campo("descricao", "Descrição", "text", { required: true, minLength: 3, maxLength: 500, value: despesa.descricao ?? "" }), campo("categoria", "Categoria", "text", { required: true, maxLength: 100, value: despesa.categoria ?? "" }));
        if (!despesa.id) formulario.append(campo("valor", "Valor (R$)", "number", { required: true, min: ".01", max: "9999999999.99", step: ".01" }), campo("pagoEm", "Pago em (vazio para agora)", "datetime-local"));
        else formulario.append(elemento("p", "nota", `Valor: ${moeda(despesa.valor)}. Para alterar valor ou data, cancele o lançamento e registre outro.`));
        formulario.append(salvar);
        aoEnviar(formulario, async () => {
            const dados = { descricao: formulario.elements.descricao.value, categoria: formulario.elements.categoria.value };
            if (!despesa.id) { dados.valor = formulario.elements.valor.value; if (formulario.elements.pagoEm.value) dados.pagoEm = instanteNoFuso(formulario.elements.pagoEm.value, barbearia.fusoHorario); }
            await solicitar(despesa.id ? `/despesas/${despesa.id}` : "/despesas", { metodo: despesa.id ? "PUT" : "POST", dados });
            dialogo.close(); mostrarMensagem(mensagem, "Despesa salva.", "sucesso");
            try { await carregarTudo(); } catch (erro) { mostrarMensagem(mensagem, erro.message); }
        }, janela.mensagem, salvar); dialogo.showModal();
    }
    aoEnviar(filtros, carregarTudo, mensagem, consultar);
    try {
        if (podeGerir) {
            const assinatura = await solicitar("/assinatura"); possuiFinanceiro = assinatura.Plano?.funcionalidades.includes("financeiro");
            if (possuiFinanceiro) {
                despesas = cartao("Despesas", "espaco-acima"); listaDespesas = elemento("div"); paginasDespesas = elemento("div", "paginacao"); despesas.append(listaDespesas, paginasDespesas); conteudo.append(despesas);
                barra.append(botaoAcao("Registrar despesa", () => editarDespesa(), mensagem, "botao botao-secundario"));
            } else resumo.append(elemento("p", "mensagem mensagem-aviso", "Seu plano oferece registro de recebimentos. Consulte sua assinatura para os demais recursos financeiros."));
        }
        await carregarTudo();
    } catch (erro) { mostrarMensagem(mensagem, erro.message); }
}
