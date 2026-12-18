import { solicitar, listarTodos } from "./api.js";
import { elemento, dataLocal, dataFormatada, moeda, mostrarMensagem, confirmar, selo, link } from "./interface.js";
import { iniciarPainel, gestao, selecao, cartao, tabela, paginar, filtrosPeriodo, validarPeriodo, aoEnviar, botaoAcao } from "./componentes.js";

const contexto = await iniciarPainel("Comissões", [...gestao, "barbeiro"], "Consulte comissões geradas nos atendimentos e registre os repasses realizados.");
if (contexto) {
    const { conteudo, mensagem, usuario, barbearia } = contexto; const hoje = dataLocal(barbearia.fusoHorario);
    try {
        const profissionais = await listarTodos("/barbeiros"); const nomes = new Map(profissionais.map((item) => [item.id, item.nome]));
        const filtros = elemento("form", "filtros"); filtros.method = "post"; filtrosPeriodo(filtros, `${hoje.slice(0, 7)}-01`, hoje);
        filtros.append(selecao("barbeiroId", "Profissional", [["", "Todos"], ...profissionais.map((item) => [item.id, item.nome])]), selecao("status", "Situação", [["", "Todas"], ["pendente", "Pendente"], ["paga", "Paga"]]));
        const consultar = elemento("button", "botao botao-secundario", "Consultar"); consultar.type = "submit"; filtros.append(consultar);
        const lista = cartao("Histórico de comissões"); const dados = elemento("div"); const paginas = elemento("div", "paginacao"); lista.append(dados, paginas); conteudo.append(filtros, lista);
        async function carregar(pagina = 1) {
            const parametros = new URLSearchParams({ ...validarPeriodo(filtros), pagina, limite: 20 });
            for (const nome of ["barbeiroId", "status"]) if (filtros.elements[nome].value) parametros.set(nome, filtros.elements[nome].value);
            const resultado = await solicitar(`/comissoes?${parametros}`);
            tabela(dados, ["Profissional", "Reserva", "Gerada em", "Percentual", "Valor", "Situação", "Repasse", "Ações"], resultado.dados.map((item) => [nomes.get(item.barbeiroId) ?? `#${item.barbeiroId}`,
                link(`#${item.agendamentoId}`, `/painel/agendamentos.html?id=${item.agendamentoId}`, "link-texto"), dataFormatada(item.criadoEm, barbearia.fusoHorario), `${item.percentual}%`, moeda(item.valor), selo(item.status),
                dataFormatada(item.pagaEm, barbearia.fusoHorario), gestao.includes(usuario.perfil) && item.status === "pendente" ? botaoAcao("Registrar repasse", async () => {
                    if (!await confirmar("Registrar repasse?", `Confirme que ${moeda(item.valor)} já foram pagos ao profissional. Esta ação registra o repasse, sem transferir dinheiro.`)) return;
                    await solicitar(`/comissoes/${item.id}/pagar`, { metodo: "POST" }); mostrarMensagem(mensagem, "Repasse registrado.", "sucesso"); await carregar(pagina);
                }, mensagem) : "—"])); paginar(paginas, resultado, carregar, mensagem);
        }
        aoEnviar(filtros, () => carregar(), mensagem, consultar); await carregar();
    } catch (erro) { mostrarMensagem(mensagem, erro.message); }
}
