import { elemento, moeda, dataLocal, somarDias, mostrarMensagem, botao, confirmar, executarBotao, dataFormatada } from "./interface.js";
import { campo, selecao, preencherOpcoes, caixasSelecao, cartao } from "./componentes.js";
import { solicitarPublico, listarCatalogoPublico, guardarReservaPublica } from "./publico.js";

const mensagem = document.querySelector("#mensagem");
const apresentacao = document.querySelector("#apresentacao");
const alvo = document.querySelector("#reserva");
const slug = new URLSearchParams(location.search).get("barbearia");

async function iniciar() {
    if (!slug || !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug)) {
        throw new Error("Use o link de agendamento fornecido pela sua barbearia.");
    }
    const [barbearia, servicos] = await Promise.all([
        solicitarPublico(slug), listarCatalogoPublico(slug, "/servicos")
    ]);
    const cabecalho = elemento("section", "apresentacao-barbearia");
    if (barbearia.logotipo) {
        const imagem = elemento("img", "logotipo-barbearia");
        imagem.src = barbearia.logotipo;
        imagem.alt = `Logotipo de ${barbearia.nome}`;
        cabecalho.append(imagem);
    }
    cabecalho.append(elemento("span", "sobretitulo", "Reserve seu próximo atendimento"),
        elemento("h1", "", barbearia.nome), elemento("p", "texto-secundario", barbearia.descricao ?? "Escolha seu serviço e encontre o melhor horário."));
    for (const valor of [barbearia.endereco, barbearia.telefone ? `Telefone: ${barbearia.telefone}` : "", barbearia.whatsapp ? `WhatsApp: ${barbearia.whatsapp}` : ""]) {
        if (valor) cabecalho.append(elemento("p", "nota", valor));
    }
    const expediente = elemento("details");
    expediente.append(elemento("summary", "", "Horários de funcionamento"));
    const dias = ["Domingo", "Segunda-feira", "Terça-feira", "Quarta-feira", "Quinta-feira", "Sexta-feira", "Sábado"];
    for (const horario of barbearia.horarios) expediente.append(elemento("p", "nota", `${dias[horario.diaSemana]}: ${horario.inicio} às ${horario.fim}`));
    if (!barbearia.horarios.length) expediente.append(elemento("p", "nota", "Expediente ainda não informado."));
    cabecalho.append(expediente);
    apresentacao.replaceChildren(cabecalho);
    document.title = `Agendar · ${barbearia.nome}`;
    // A cor vem da API validada; escolhemos o texto com maior contraste.
    const canais = barbearia.corPrimaria.slice(1).match(/../g).map((canal) => {
        const valor = parseInt(canal, 16) / 255;
        return valor <= 0.04045 ? valor / 12.92 : ((valor + 0.055) / 1.055) ** 2.4;
    });
    const luminancia = canais[0] * 0.2126 + canais[1] * 0.7152 + canais[2] * 0.0722;
    document.documentElement.style.setProperty("--cor-publica", barbearia.corPrimaria);
    document.documentElement.style.setProperty("--texto-publico", luminancia > 0.179 ? "#000" : "#fff");
    if (!servicos.length) {
        alvo.replaceChildren(elemento("p", "estado-vazio", "A barbearia ainda não disponibilizou serviços para agendamento."));
        return;
    }

    const formulario = elemento("form", "formulario");
    formulario.method = "post";
    const campos = elemento("fieldset", "campos-reserva");
    campos.append(elemento("legend", "apenas-leitor", "Dados do agendamento"));
    const escolha = cartao("1. Serviços");
    escolha.append(caixasSelecao("servicos", "Escolha de 1 a 10 serviços", servicos.map((servico) => [
        servico.id, `${servico.nome} · ${moeda(servico.preco)} · ${servico.duracao} min`
    ])));
    const horario = cartao("2. Profissional, data e horário");
    const hoje = dataLocal(barbearia.fusoHorario);
    horario.append(selecao("barbeiroId", "Profissional", [["", "Escolha os serviços primeiro"]]),
        campo("data", "Data", "date", { required: true, min: hoje, max: somarDias(hoje, 180), value: hoje }),
        elemento("p", "nota", `Horários no fuso ${barbearia.fusoHorario}.`));
    const consultar = botao("Consultar horários", () => executarBotao(consultar, consultarVagas, mensagem), "botao botao-secundario");
    const resumo = elemento("p", "resumo-reserva", "Consulte os horários para conhecer o preço total e a duração.");
    resumo.setAttribute("role", "status");
    horario.append(consultar, resumo, selecao("hora", "Horário disponível", [["", "Consulte os horários"]]));
    const identificacao = cartao("3. Seus dados");
    const dadosCliente = elemento("div", "formulario");
    dadosCliente.append(
        campo("nome", "Seu nome", "text", { required: true, maxLength: 150, autoComplete: "name" }),
        campo("telefone", "Telefone com DDD", "tel", { required: true, maxLength: 25, autoComplete: "tel" }),
        campo("email", "E-mail (opcional)", "email", { maxLength: 254, autoComplete: "email" }),
        campo("observacoes", "Observações (opcional)", "textarea", { maxLength: 2000 })
    );
    identificacao.append(dadosCliente, elemento("p", "nota", "Seus dados serão usados pela barbearia para organizar este atendimento."));
    const revisar = elemento("button", "botao botao-primario", "Revisar agendamento");
    revisar.type = "submit";
    revisar.disabled = true;
    campos.append(escolha, horario, identificacao, revisar);
    formulario.append(campos);
    alvo.replaceChildren(formulario);
    formulario.elements.barbeiroId.required = true;
    formulario.elements.hora.required = true;
    formulario.elements.hora.disabled = true;

    let disponibilidade = null;
    let versao = 0;
    let consultaProfissionais = 0;
    let enviando = false;
    function idsServicos() { return new FormData(formulario).getAll("servicos").map(Number); }
    function invalidar() {
        versao += 1;
        disponibilidade = null;
        revisar.disabled = true;
        preencherOpcoes(formulario.elements.hora, [["", "Consulte os horários"]]);
        formulario.elements.hora.disabled = true;
        resumo.textContent = "Consulte novamente após escolher os serviços, o profissional ou a data.";
    }
    async function carregarProfissionais() {
        invalidar();
        const atual = ++consultaProfissionais;
        const ids = idsServicos();
        preencherOpcoes(formulario.elements.barbeiroId, [["", "Carregando profissionais…"]]);
        if (!ids.length || ids.length > 10) {
            preencherOpcoes(formulario.elements.barbeiroId, [["", "Escolha de 1 a 10 serviços"]]);
            return;
        }
        const profissionais = await listarCatalogoPublico(slug, "/barbeiros", { servicos: ids.join(",") });
        if (atual !== consultaProfissionais) return;
        preencherOpcoes(formulario.elements.barbeiroId, [
            ["", profissionais.length ? "Escolha o profissional" : "Nenhum profissional atende esses serviços"],
            ...profissionais.map((profissional) => [profissional.id, profissional.nome])
        ]);
    }
    campos.addEventListener("change", async (evento) => {
        if (evento.target.name === "servicos") {
            try { await carregarProfissionais(); } catch (erro) { mostrarMensagem(mensagem, erro.message); }
        } else if (["barbeiroId", "data"].includes(evento.target.name)) invalidar();
        if (evento.target.name === "hora") revisar.disabled = !disponibilidade || !evento.target.value;
    });

    async function consultarVagas() {
        mostrarMensagem(mensagem, "");
        invalidar();
        const atual = versao;
        const ids = idsServicos();
        if (ids.length < 1 || ids.length > 10 || !formulario.elements.barbeiroId.value || !formulario.elements.data.value) {
            throw new Error("Escolha de 1 a 10 serviços, um profissional e a data.");
        }
        const parametros = new URLSearchParams({
            servicos: ids.join(","), barbeiroId: formulario.elements.barbeiroId.value, data: formulario.elements.data.value
        });
        const resultado = await solicitarPublico(slug, `/disponibilidade?${parametros}`);
        if (atual !== versao) return;
        disponibilidade = resultado;
        preencherOpcoes(formulario.elements.hora, [
            ["", resultado.horarios.length ? "Escolha o horário" : "Sem horários nesta data"],
            ...resultado.horarios.map((item) => [item.hora, item.hora])
        ]);
        formulario.elements.hora.disabled = !resultado.horarios.length;
        resumo.textContent = `${resultado.servicos.map((item) => item.nome).join(" + ")} · ${moeda(resultado.precoTotal)} · ${resultado.duracaoTotal} minutos.${resultado.horarios.length ? "" : " Escolha outra data ou profissional."}`;
    }

    formulario.addEventListener("submit", async (evento) => {
        evento.preventDefault();
        if (enviando || !disponibilidade) return;
        const hora = formulario.elements.hora.value;
        if (!disponibilidade.horarios.some((item) => item.hora === hora)) return;
        const dados = {
            servicos: idsServicos(), barbeiroId: Number(formulario.elements.barbeiroId.value),
            data: formulario.elements.data.value, hora,
            cliente: { nome: formulario.elements.nome.value, telefone: formulario.elements.telefone.value, email: formulario.elements.email.value },
            observacoes: formulario.elements.observacoes.value
        };
        enviando = true;
        campos.disabled = true;
        try {
            const descricao = `${dados.cliente.nome}: ${disponibilidade.servicos.map((item) => item.nome).join(" + ")} com ${disponibilidade.barbeiro.nome}, em ${dataFormatada(dados.data, barbearia.fusoHorario, false)} às ${hora}. Total de ${moeda(disponibilidade.precoTotal)} e ${disponibilidade.duracaoTotal} minutos. Telefone: ${dados.cliente.telefone}.`;
            if (!await confirmar("4. Confira seu agendamento", descricao, "Confirmar agendamento")) return;
            const reserva = await solicitarPublico(slug, "/agendamentos", { metodo: "POST", dados });
            // Depois da gravação, uma falha do navegador nunca reabre o envio.
            formulario.remove();
            alvo.replaceChildren(elemento("h2", "", "Agendamento registrado"),
                elemento("p", "mensagem mensagem-sucesso", `Reserva #${reserva.id} · ${dataFormatada(reserva.inicio, barbearia.fusoHorario)} · ${moeda(reserva.precoTotal)}.`));
            try {
                guardarReservaPublica(slug, reserva);
                location.assign("/agendamento/confirmacao.html");
            } catch {
                alvo.append(elemento("p", "nota", "Sua reserva foi registrada. Anote o número acima e fale com a barbearia se precisar alterar. O navegador não permitiu guardar a confirmação."));
            }
        } catch (erro) {
            if (erro.status === 409) invalidar();
            mostrarMensagem(mensagem, erro.message);
            mensagem.scrollIntoView({ block: "center" });
        } finally {
            enviando = false;
            campos.disabled = false;
            revisar.disabled = !disponibilidade || !formulario.elements.hora.value;
        }
    });
}

try { await iniciar(); } catch (erro) {
    apresentacao.replaceChildren(elemento("h1", "", "Agendamento online"));
    mostrarMensagem(mensagem, erro.message);
    alvo.replaceChildren(botao("Tentar novamente", () => location.reload()));
}
