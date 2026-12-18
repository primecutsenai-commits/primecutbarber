import { solicitar, listarTodos } from "./api.js";
import { elemento, dataLocal, dataFormatada, horaFormatada, somarDias, moeda, selo, mostrarMensagem, confirmar, nomesStatus } from "./interface.js";
import { periodoCalendario } from "./datas.js";
import { acoesPermitidas } from "./regras-agenda.js";
import { abrirReservaManual } from "./reserva-manual.js";
import { iniciarPainel, atendimento, campo, selecao, cartao, tabela, paginar, filtrosPeriodo, validarPeriodo, aoEnviar, botaoAcao, dialogoFormulario } from "./componentes.js";

const calendario = document.body.dataset.pagina === "agenda";
const contexto = await iniciarPainel(calendario ? "Agenda" : "Agendamentos", undefined, "Consulte reservas, acompanhe os atendimentos e organize seu dia.");
if (contexto) {
    const { conteudo, mensagem, usuario, barbearia } = contexto; const hoje = dataLocal(barbearia.fusoHorario);
    try {
        const profissionais = await listarTodos("/barbeiros");
        const filtros = elemento("form", "filtros"); filtros.method = "post";
        if (calendario) filtros.append(campo("referencia", "Data", "date", { required: true, value: hoje }), selecao("visao", "Visualização", [["dia", "Diária"], ["semana", "Semanal"], ["mes", "Mensal"]]));
        else filtrosPeriodo(filtros, hoje, hoje);
        filtros.append(selecao("barbeiroId", "Profissional", [["", "Todos"], ...profissionais.map((item) => [item.id, item.nome])]),
            selecao("status", "Situação", [["", "Todas"], ...Object.entries(nomesStatus).filter(([chave]) => ["pendente", "confirmado", "em_atendimento", "concluido", "cancelado", "nao_compareceu"].includes(chave))]));
        const atualizar = elemento("button", "botao botao-secundario", "Consultar"); atualizar.type = "submit"; filtros.append(atualizar);
        const barra = elemento("div", "barra-acoes");
        if (atendimento.includes(usuario.perfil)) barra.append(botaoAcao("Novo agendamento", () => abrirReservaManual(contexto, () => carregar(paginaAtual)), mensagem, "botao botao-primario"));
        if (calendario) {
            const navegacao = elemento("div", "acoes-linha");
            for (const [texto, deslocamento] of [["Anterior", -1], ["Hoje", 0], ["Próximo", 1]]) navegacao.append(botaoAcao(texto, async () => {
                const data = filtros.elements.referencia.value || hoje; const visao = filtros.elements.visao.value;
                if (!deslocamento) filtros.elements.referencia.value = hoje;
                else if (visao === "mes") { const instante = new Date(`${data}T12:00Z`); filtros.elements.referencia.value = new Date(Date.UTC(instante.getUTCFullYear(), instante.getUTCMonth() + deslocamento, 1, 12)).toISOString().slice(0, 10); }
                else filtros.elements.referencia.value = somarDias(data, deslocamento * (visao === "semana" ? 7 : 1));
                await carregar();
            }, mensagem)); barra.append(navegacao);
        }
        const lista = cartao(calendario ? "Calendário de atendimentos" : "Reservas"); const dados = elemento("div"); const paginas = elemento("div", "paginacao"); lista.append(dados, paginas);
        conteudo.append(barra, filtros, lista); let paginaAtual = 1; let consulta = 0;
        async function carregar(pagina = 1) {
            const atual = ++consulta;
            const intervalo = calendario ? periodoCalendario(filtros.elements.referencia.value, filtros.elements.visao.value) : validarPeriodo(filtros);
            const parametros = { inicio: intervalo.inicio, fim: intervalo.fim };
            for (const nome of ["barbeiroId", "status"]) if (filtros.elements[nome].value) parametros[nome] = filtros.elements[nome].value;
            if (calendario) {
                const registros = await listarTodos("/agendamentos", parametros); if (atual !== consulta) return;
                const rolagem = elemento("div", "calendario-rolagem"); rolagem.tabIndex = 0; rolagem.setAttribute("aria-label", "Calendário de agendamentos");
                const grade = elemento("div", `calendario calendario-${filtros.elements.visao.value}`);
                for (const dia of intervalo.dias) {
                    const coluna = elemento("section", `dia-calendario${dia === hoje ? " dia-atual" : ""}`);
                    const titulo = new Intl.DateTimeFormat("pt-BR", { timeZone: "UTC", weekday: "short", day: "2-digit", month: "2-digit" }).format(new Date(`${dia}T12:00Z`));
                    coluna.append(elemento("h3", "", titulo));
                    const reservas = registros.filter((item) => dataLocal(barbearia.fusoHorario, new Date(item.inicio)) === dia);
                    for (const reserva of reservas) {
                        const item = botaoAcao("", () => detalhar(reserva.id), mensagem, `reserva-calendario reserva-${reserva.status}`);
                        item.append(elemento("strong", "", `${horaFormatada(reserva.inicio, barbearia.fusoHorario)} · ${reserva.Cliente?.nome ?? `#${reserva.id}`}`),
                            elemento("span", "", reserva.Barbeiro?.nome ?? `Profissional #${reserva.barbeiroId}`), selo(reserva.status)); coluna.append(item);
                    }
                    if (!reservas.length) coluna.append(elemento("p", "nota", "Sem reservas")); grade.append(coluna);
                }
                rolagem.append(grade); dados.replaceChildren(rolagem); paginas.replaceChildren();
            } else {
                const resultado = await solicitar(`/agendamentos?${new URLSearchParams({ ...parametros, pagina, limite: 20 })}`); if (atual !== consulta) return; paginaAtual = pagina;
                tabela(dados, ["Reserva", "Data", "Cliente", "Profissional", "Serviços", "Total", "Situação", "Ações"], resultado.dados.map((item) => [`#${item.id}`, dataFormatada(item.inicio, barbearia.fusoHorario),
                    item.Cliente?.nome, item.Barbeiro?.nome, item.itens.map((servico) => servico.nome).join(", "), moeda(item.precoTotal), selo(item.status), botaoAcao("Abrir", () => detalhar(item.id), mensagem)]));
                paginar(paginas, resultado, carregar, mensagem);
            }
        }
        async function detalhar(id) {
            const registro = await solicitar(`/agendamentos/${id}`); const janela = dialogoFormulario(`Agendamento #${id}`); janela.formulario.remove();
            janela.dialogo.append(selo(registro.status), elemento("p", "espaco-acima", `${registro.Cliente?.nome ?? "Cliente"} · ${registro.Cliente?.telefone ?? ""}`),
                elemento("p", "", `Profissional: ${registro.Barbeiro?.nome ?? registro.barbeiroId}`), elemento("p", "", `${dataFormatada(registro.inicio, barbearia.fusoHorario)} · ${registro.duracaoTotal} minutos · ${moeda(registro.precoTotal)}`));
            const itens = elemento("div"); tabela(itens, ["Serviço", "Preço na reserva", "Minutos"], registro.itens.map((item) => [item.nome, moeda(item.preco), item.duracao])); janela.dialogo.append(itens);
            if (registro.observacoes) janela.dialogo.append(elemento("p", "espaco-acima", registro.observacoes));
            const acoes = elemento("div", "acoes-formulario");
            for (const [acao, texto] of acoesPermitidas(registro, usuario.perfil)) acoes.append(botaoAcao(texto, async () => {
                if (acao === "reagendar") {
                    try { await abrirReservaManual(contexto, () => carregar(paginaAtual), id); janela.dialogo.close(); } catch (erro) { mostrarMensagem(janela.mensagem, erro.message); } return;
                }
                if (!await confirmar(`${texto}?`, acao === "concluir" ? "A conclusão gera a comissão deste atendimento." : "A alteração será aplicada ao agendamento. Cancelamentos e ausências exigem estorno prévio dos pagamentos.")) return;
                await solicitar(`/agendamentos/${id}/${acao}`, { metodo: "POST" }); janela.dialogo.close();
                mostrarMensagem(mensagem, "Agendamento atualizado.", "sucesso");
                try { await carregar(paginaAtual); } catch (erro) { mostrarMensagem(mensagem, erro.message); }
            }, janela.mensagem));
            janela.dialogo.append(acoes); janela.dialogo.showModal();
        }
        aoEnviar(filtros, () => carregar(), mensagem, atualizar); await carregar();
        const abrirId = new URLSearchParams(location.search).get("id"); if (abrirId && /^\d+$/.test(abrirId)) await detalhar(abrirId);
    } catch (erro) { mostrarMensagem(mensagem, erro.message); }
}
