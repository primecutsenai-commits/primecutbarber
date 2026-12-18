import { solicitar, listarTodos } from "./api.js";
import { elemento, moeda, dataLocal, somarDias, mostrarMensagem } from "./interface.js";
import { partesNoFuso } from "./datas.js";
import { campo, selecao, preencherOpcoes, caixasSelecao, dialogoFormulario, botaoAcao } from "./componentes.js";

export async function abrirReservaManual(contexto, aoSalvar, id) {
    const [registro, servicos, profissionais] = await Promise.all([
        id ? solicitar(`/agendamentos/${id}`) : Promise.resolve(null), listarTodos("/servicos", { ativo: true }), listarTodos("/barbeiros", { ativo: true })
    ]);
    if (!servicos.length || !profissionais.length) throw new Error("Cadastre serviços e profissionais ativos antes de agendar.");
    const janela = dialogoFormulario(id ? `Reagendar #${id}` : "Novo agendamento"); const { formulario, dialogo, salvar } = janela;
    const campos = elemento("fieldset", "campos-reserva"); const fuso = contexto.barbearia.fusoHorario;
    const hoje = dataLocal(fuso); const dataInicial = registro ? partesNoFuso(new Date(registro.inicio), fuso).slice(0, 10) : hoje;
    if (!id) {
        campos.append(campo("buscaCliente", "Pesquisar cliente", "search", { maxLength: 100 }),
            botaoAcao("Buscar clientes", buscarClientes, janela.mensagem), selecao("clienteId", "Cliente", [["", "Pesquise e selecione o cliente"]]));
    } else campos.append(elemento("p", "nota", `Cliente: ${registro.Cliente?.nome ?? `#${registro.clienteId}`}. Com os mesmos serviços, os preços e durações originais são preservados.`));
    campos.append(caixasSelecao("servicos", "Escolha de 1 a 10 serviços", servicos.map((item) => [item.id, `${item.nome} · ${moeda(item.preco)} · ${item.duracao} min`]), registro?.itens.map((item) => item.servicoId)),
        selecao("barbeiroId", "Profissional", profissionais.map((item) => [item.id, item.nome]), registro?.barbeiroId),
        campo("data", "Data", "date", { required: true, min: hoje, max: somarDias(hoje, 180), value: dataInicial }));
    const consultar = botaoAcao("Consultar horários", consultarVagas, janela.mensagem); campos.append(consultar);
    const resumo = elemento("p", "nota", "Consulte os horários para obter o total e a duração.");
    campos.append(resumo, selecao("hora", "Horário disponível", [["", "Consulte os horários"]]), campo("observacoes", "Observações", "textarea", { maxLength: 2000, value: registro?.observacoes ?? "" }));
    formulario.append(campos, salvar); salvar.textContent = id ? "Salvar reagendamento" : "Criar agendamento"; salvar.disabled = true;
    if (!id) formulario.elements.clienteId.required = true;
    formulario.elements.hora.required = true; formulario.elements.hora.disabled = true;
    let disponibilidade = null; let consulta = 0; let enviando = false;
    function dadosConsulta() {
        const ids = new FormData(formulario).getAll("servicos").map(Number);
        if (ids.length < 1 || ids.length > 10) throw new Error("Selecione de um a dez serviços.");
        if (!formulario.elements.data.value) throw new Error("Informe a data desejada.");
        return { servicos: ids.join(","), data: formulario.elements.data.value, barbeiroId: formulario.elements.barbeiroId.value };
    }
    function invalidar() {
        consulta += 1; disponibilidade = null; salvar.disabled = true;
        preencherOpcoes(formulario.elements.hora, [["", "Consulte os horários"]]); formulario.elements.hora.disabled = true;
        resumo.textContent = "Consulte novamente os horários após alterar os serviços, o profissional ou a data.";
    }
    campos.addEventListener("change", (evento) => { if (["servicos", "barbeiroId", "data"].includes(evento.target.name)) invalidar(); });
    formulario.elements.hora.addEventListener("change", () => { salvar.disabled = !disponibilidade || !formulario.elements.hora.value; });
    async function buscarClientes() {
        const parametros = new URLSearchParams({ busca: formulario.elements.buscaCliente.value, ativo: true, limite: 20 });
        const resultado = await solicitar(`/clientes?${parametros}`);
        preencherOpcoes(formulario.elements.clienteId, [["", "Selecione o cliente"], ...resultado.dados.map((cliente) => [cliente.id, `${cliente.nome} · ${cliente.telefone}`])]);
        if (!resultado.dados.length) throw new Error("Nenhum cliente encontrado. Cadastre o cliente na página Clientes e tente novamente.");
    }
    async function consultarVagas() {
        invalidar(); const parametros = new URLSearchParams(dadosConsulta()); const atual = consulta;
        const resultado = await solicitar(id ? `/agendamentos/${id}/disponibilidade?${parametros}` : `/disponibilidade?${parametros}`);
        if (atual !== consulta || !dialogo.open) return;
        disponibilidade = resultado;
        preencherOpcoes(formulario.elements.hora, [["", resultado.horarios.length ? "Selecione um horário" : "Sem horários nesta data"], ...resultado.horarios.map((item) => [item.hora, item.hora])]);
        formulario.elements.hora.disabled = !resultado.horarios.length;
        resumo.textContent = `${moeda(resultado.precoTotal)} · ${resultado.duracaoTotal} minutos · ${resultado.fusoHorario}`;
    }
    formulario.addEventListener("submit", async (evento) => {
        evento.preventDefault(); if (enviando) return;
        mostrarMensagem(janela.mensagem, "");
        try {
            if (!disponibilidade || !disponibilidade.horarios.some((item) => item.hora === formulario.elements.hora.value)) throw new Error("Consulte a disponibilidade e selecione um horário.");
            const dados = { barbeiroId: Number(formulario.elements.barbeiroId.value), servicos: new FormData(formulario).getAll("servicos").map(Number),
                data: formulario.elements.data.value, hora: formulario.elements.hora.value, observacoes: formulario.elements.observacoes.value };
            if (!id) dados.clienteId = Number(formulario.elements.clienteId.value);
            enviando = true; campos.disabled = true; salvar.disabled = true;
            await solicitar(id ? `/agendamentos/${id}/reagendar` : "/agendamentos", { metodo: id ? "PUT" : "POST", dados });
            dialogo.close(); mostrarMensagem(contexto.mensagem, id ? "Agendamento reagendado." : "Agendamento criado.", "sucesso");
            try { await aoSalvar(); } catch (erro) { mostrarMensagem(contexto.mensagem, erro.message); }
        } catch (erro) {
            if (erro.status === 409) invalidar(); mostrarMensagem(janela.mensagem, erro.message);
        } finally { enviando = false; campos.disabled = false; salvar.disabled = !disponibilidade || !formulario.elements.hora.value; }
    });
    dialogo.showModal();
    if (!id) { try { await buscarClientes(); } catch (erro) { mostrarMensagem(janela.mensagem, erro.message); } }
}
