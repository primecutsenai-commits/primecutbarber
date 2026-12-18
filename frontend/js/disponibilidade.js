import { solicitar, listarTodos } from "./api.js";
import { elemento, mostrarMensagem, confirmar, dataLocal, somarDias, dataFormatada } from "./interface.js";
import { instanteNoFuso } from "./datas.js";
import { iniciarPainel, gestao, campo, selecao, cartao, tabela, filtrosPeriodo, validarPeriodo, aoEnviar, botaoAcao, dialogoFormulario, paginar } from "./componentes.js";

const diasSemana = [[0, "Domingo"], [1, "Segunda-feira"], [2, "Terça-feira"], [3, "Quarta-feira"], [4, "Quinta-feira"], [5, "Sexta-feira"], [6, "Sábado"]];
const contexto = await iniciarPainel("Disponibilidade", undefined, "Configure períodos de trabalho, pausas e folgas da equipe.");
if (contexto) {
    const { conteudo, mensagem, usuario, barbearia } = contexto;
    const podeEditar = gestao.includes(usuario.perfil); const hoje = dataLocal(barbearia.fusoHorario);
    try {
        const profissionais = await listarTodos("/barbeiros"); const nomes = new Map(profissionais.map((item) => [item.id, item.nome]));
        const expediente = cartao("Horários semanais");
        const escolha = elemento("form", "filtros"); escolha.method = "post";
        escolha.append(selecao("destino", "Horários de", [["empresa", "Barbearia"], ...profissionais.map((item) => [item.id, item.nome])]));
        const semana = elemento("form", "formulario"); semana.method = "post";
        const periodos = elemento("fieldset", "editor-horarios"); periodos.append(elemento("legend", "apenas-leitor", "Períodos semanais"));
        const linhas = elemento("div", "lista-horarios"); periodos.append(linhas); semana.append(periodos);
        const salvar = elemento("button", "botao botao-primario", "Salvar semana"); salvar.type = "submit";
        if (podeEditar) semana.append(botaoAcao("Adicionar período", () => adicionarPeriodo(), mensagem), salvar);
        expediente.append(escolha, elemento("p", "nota", `Fuso: ${barbearia.fusoHorario}. Divida o expediente em períodos para representar intervalos. Sem períodos, a semana fica fechada. O fim aceita 24:00.`), semana);
        conteudo.append(expediente);
        let sequencia = 0; let carregamento = 0;
        function adicionarPeriodo(registro = { diaSemana: 1, inicio: "09:00", fim: "18:00" }) {
            if (linhas.children.length >= 42) throw new Error("O limite é de 42 períodos por semana.");
            const indice = ++sequencia; const linha = elemento("div", "linha-horario");
            linha.append(selecao(`dia-${indice}`, "Dia", diasSemana, registro.diaSemana), campo(`inicio-${indice}`, "Início", "time", { required: true, value: registro.inicio }),
                campo(`fim-${indice}`, "Fim", "text", { required: true, pattern: "([01][0-9]|2[0-3]):[0-5][0-9]|24:00", placeholder: "HH:mm", value: registro.fim }));
            if (podeEditar) linha.append(botaoAcao("Remover", () => linha.remove(), mensagem));
            linhas.append(linha);
        }
        async function carregarSemana() {
            const atual = ++carregamento; salvar.disabled = true; periodos.disabled = true; linhas.replaceChildren();
            let carregado = false;
            const destino = escolha.elements.destino.value;
            try {
                const registros = await solicitar(destino === "empresa" ? "/horarios-funcionamento" : `/barbeiros/${destino}/horarios`);
                if (atual !== carregamento) return;
                registros.forEach(adicionarPeriodo); carregado = true;
            } finally { if (atual === carregamento) { salvar.disabled = !carregado; periodos.disabled = !podeEditar || !carregado; } }
        }
        escolha.elements.destino.addEventListener("change", async () => {
            try { await carregarSemana(); } catch (erro) { mostrarMensagem(mensagem, erro.message); }
        });
        aoEnviar(semana, async () => {
            const horarios = [...linhas.children].map((linha) => ({ diaSemana: Number(linha.querySelector("select").value), inicio: linha.querySelector('input[type="time"]').value, fim: linha.querySelector('input[type="text"]').value }));
            if (!horarios.length && !await confirmar("Fechar a semana?", "Sem períodos cadastrados não haverá disponibilidade para novos agendamentos.")) return;
            const destino = escolha.elements.destino.value;
            await solicitar(destino === "empresa" ? "/horarios-funcionamento" : `/barbeiros/${destino}/horarios`, { metodo: "PUT", dados: { horarios } });
            mostrarMensagem(mensagem, "Horários salvos.", "sucesso");
        }, mensagem, salvar);

        const bloqueios = cartao("Bloqueios e folgas", "espaco-acima");
        const filtros = elemento("form", "filtros"); filtros.method = "post"; filtrosPeriodo(filtros, hoje, somarDias(hoje, 30));
        filtros.append(selecao("barbeiroId", "Profissional", [["", "Todos"], ...profissionais.map((item) => [item.id, item.nome])]));
        const buscar = elemento("button", "botao botao-secundario", "Consultar"); buscar.type = "submit"; filtros.append(buscar);
        const registros = elemento("div"); const paginas = elemento("div", "paginacao");
        if (podeEditar) bloqueios.append(botaoAcao("Novo bloqueio ou folga", novoBloqueio, mensagem, "botao botao-primario"));
        bloqueios.append(filtros, registros, paginas); conteudo.append(bloqueios);
        async function carregarBloqueios(pagina = 1) {
            const parametros = new URLSearchParams({ ...validarPeriodo(filtros), pagina, limite: 20 });
            if (filtros.elements.barbeiroId.value) parametros.set("barbeiroId", filtros.elements.barbeiroId.value);
            const resultado = await solicitar(`/bloqueios-agenda?${parametros}`);
            tabela(registros, ["Profissional", "Início", "Fim", "Motivo", "Ações"], resultado.dados.map((item) => [nomes.get(item.barbeiroId) ?? `#${item.barbeiroId}`, dataFormatada(item.inicio, barbearia.fusoHorario),
                dataFormatada(item.fim, barbearia.fusoHorario), item.motivo, podeEditar ? botaoAcao("Remover", async () => {
                    if (!await confirmar("Remover bloqueio?", "O período ficará novamente sujeito à disponibilidade da agenda.")) return;
                    await solicitar(`/bloqueios-agenda/${item.id}`, { metodo: "DELETE" }); await carregarBloqueios(pagina);
                }, mensagem) : "—"])); paginar(paginas, resultado, carregarBloqueios, mensagem);
        }
        function novoBloqueio() {
            if (!profissionais.length) throw new Error("Cadastre um profissional antes de criar bloqueios.");
            const janela = dialogoFormulario("Novo bloqueio ou folga"); const { formulario, dialogo, salvar } = janela;
            formulario.append(selecao("barbeiroId", "Profissional", profissionais.map((item) => [item.id, item.nome])), selecao("tipo", "Tipo", [["periodo", "Período ou intervalo"], ["folga", "Folga de dia inteiro"]]),
                campo("data", "Dia da folga", "date", { value: hoje, disabled: true }), campo("inicio", "Início", "datetime-local", { required: true }), campo("fim", "Fim", "datetime-local", { required: true }),
                campo("motivo", "Motivo", "textarea", { maxLength: 500 }), elemento("p", "nota", `Todos os horários usam o fuso ${barbearia.fusoHorario}.`), salvar);
            formulario.elements.data.closest(".campo").hidden = true;
            formulario.elements.tipo.addEventListener("change", () => {
                const folga = formulario.elements.tipo.value === "folga";
                for (const nome of ["inicio", "fim"]) { formulario.elements[nome].disabled = folga; formulario.elements[nome].closest(".campo").hidden = folga; }
                formulario.elements.data.disabled = !folga; formulario.elements.data.required = folga; formulario.elements.data.closest(".campo").hidden = !folga;
            });
            aoEnviar(formulario, async () => {
                const folga = formulario.elements.tipo.value === "folga"; const data = formulario.elements.data.value;
                await solicitar("/bloqueios-agenda", { metodo: "POST", dados: { barbeiroId: Number(formulario.elements.barbeiroId.value), motivo: formulario.elements.motivo.value,
                    inicio: instanteNoFuso(folga ? `${data}T00:00` : formulario.elements.inicio.value, barbearia.fusoHorario),
                    fim: instanteNoFuso(folga ? `${somarDias(data, 1)}T00:00` : formulario.elements.fim.value, barbearia.fusoHorario) } });
                dialogo.close(); mostrarMensagem(mensagem, "Bloqueio salvo.", "sucesso");
                try { await carregarBloqueios(); } catch (erro) { mostrarMensagem(mensagem, erro.message); }
            }, janela.mensagem, salvar); dialogo.showModal();
        }
        aoEnviar(filtros, () => carregarBloqueios(), mensagem, buscar);
        await carregarSemana(); await carregarBloqueios();
    } catch (erro) { mostrarMensagem(mensagem, erro.message); }
}
