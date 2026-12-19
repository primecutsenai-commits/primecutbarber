import { solicitarPublico, obterReservaPublica } from "./publico.js";
import { elemento, moeda, dataFormatada, selo, link, mostrarMensagem, confirmar } from "./interface.js";
import { cartao, botaoAcao } from "./componentes.js";

const mensagem = document.querySelector("#mensagem");
const alvo = document.querySelector("#confirmacao");
const reserva = obterReservaPublica();

async function carregar() {
    if (!reserva) {
        alvo.replaceChildren(elemento("p", "estado-vazio", "Nenhuma confirmação está guardada nesta aba. Use o link da sua barbearia para agendar."));
        return;
    }
    const opcoes = { cabecalhos: { Authorization: `Agendamento ${reserva.token}` } };
    const [barbearia, registro] = await Promise.all([
        solicitarPublico(reserva.slug),
        solicitarPublico(reserva.slug, `/agendamentos/${reserva.id}`, opcoes)
    ]);
    const resumo = cartao(`Reserva #${registro.id} · ${barbearia.nome}`);
    resumo.append(selo(registro.status), elemento("p", "espaco-acima", dataFormatada(registro.inicio, barbearia.fusoHorario)),
        elemento("p", "", registro.servicos.map((item) => item.nome).join(" + ")),
        elemento("p", "", `${moeda(registro.precoTotal)} · ${registro.duracaoTotal} minutos`),
        elemento("p", "nota", `Horários no fuso ${barbearia.fusoHorario}. Guarde o número da reserva. Esta consulta fica disponível nesta aba enquanto a sessão do navegador for mantida.`));
    if (barbearia.endereco) resumo.append(elemento("p", "", barbearia.endereco));
    if (barbearia.telefone || barbearia.whatsapp) resumo.append(elemento("p", "", `Contato: ${barbearia.whatsapp ?? barbearia.telefone}`));
    if (["pendente", "confirmado"].includes(registro.status) && new Date(registro.inicio) > new Date()) {
        resumo.append(botaoAcao("Cancelar agendamento", async () => {
            if (!await confirmar("Cancelar este agendamento?", "O horário será liberado para outros clientes.", "Cancelar agendamento")) return;
            await solicitarPublico(reserva.slug, `/agendamentos/${reserva.id}/cancelar`, { ...opcoes, metodo: "POST" });
            mostrarMensagem(mensagem, "Agendamento cancelado.", "sucesso");
            await carregar();
        }, mensagem, "botao botao-perigo"));
    }
    resumo.append(link("Novo agendamento", `/agendamento/?barbearia=${encodeURIComponent(reserva.slug)}`, "botao botao-secundario"));
    alvo.replaceChildren(resumo);
}
try { await carregar(); } catch (erro) {
    mostrarMensagem(mensagem, erro.message);
    alvo.replaceChildren(botaoAcao("Tentar novamente", carregar, mensagem));
}
