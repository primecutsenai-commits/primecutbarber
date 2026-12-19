import { solicitar } from "./api.js";
import { elemento, moeda, dataFormatada, selo, confirmar, mostrarMensagem } from "./interface.js";
import { iniciarPainel, gestao, cartao, botaoAcao } from "./componentes.js";

const nomesRecursos = { agenda: "Agenda", clientes: "Clientes", financeiro: "Financeiro", relatorios: "Relatórios" };
const contexto = await iniciarPainel("Minha assinatura", gestao, "Consulte seu plano, limites e período de acesso.");

if (contexto) {
    const { conteudo, mensagem, usuario, barbearia } = contexto;
    const atual = cartao("Assinatura atual");
    const catalogo = cartao("Planos disponíveis", "espaco-acima");
    conteudo.append(atual, catalogo);

    async function carregar() {
        const [assinatura, planos] = await Promise.all([
            solicitar("/assinatura"), solicitar("/planos", { autenticar: false })
        ]);
        const plano = assinatura.Plano;
        const dados = elemento("dl", "detalhes-assinatura");
        const vencida = new Date(assinatura.vencimento) <= new Date();
        const informacoes = [
            ["Plano", plano.nome],
            ["Mensalidade", moeda(plano.valorMensal)],
            ["Limite de profissionais ativos", plano.limiteProfissionais],
            ["Recursos", plano.funcionalidades.map((nome) => nomesRecursos[nome]).join(", ")],
            ["Início", dataFormatada(assinatura.inicio, barbearia.fusoHorario)],
            ["Vencimento", dataFormatada(assinatura.vencimento, barbearia.fusoHorario)],
            ["Período de teste configurado no plano", `${plano.diasTeste} dias`]
        ];
        for (const [titulo, valor] of informacoes) {
            dados.append(elemento("dt", "", titulo), elemento("dd", "", valor));
        }
        atual.replaceChildren(elemento("h2", "", "Assinatura atual"), selo(assinatura.status), dados);
        if (vencida) atual.append(elemento("p", "mensagem mensagem-aviso", "O período de acesso venceu. Solicite a renovação à administração da plataforma."));
        atual.append(elemento("p", "nota", "Alterações de plano e renovação são realizadas pela administração da plataforma. Não há cobrança automática."));
        if (usuario.perfil === "proprietario" && assinatura.status !== "cancelada") {
            atual.append(botaoAcao("Cancelar assinatura", async () => {
                if (!await confirmar("Cancelar assinatura?", "O cancelamento impede novos agendamentos e alterações de gestão. O histórico permanece disponível. Para reativar, contate a administração.", "Cancelar assinatura")) return;
                await solicitar("/assinatura/cancelar", { metodo: "POST" });
                mostrarMensagem(mensagem, "Assinatura cancelada.", "sucesso");
                await carregar();
            }, mensagem, "botao botao-perigo"));
        }
        const grade = elemento("div", "grade-indicadores");
        for (const opcao of planos) {
            const item = cartao(opcao.nome);
            item.append(elemento("p", "", `${moeda(opcao.valorMensal)} / mês`),
                elemento("p", "", `Até ${opcao.limiteProfissionais} profissionais ativos`),
                elemento("p", "nota", opcao.funcionalidades.map((nome) => nomesRecursos[nome]).join(" · ")),
                elemento("p", "nota", `${opcao.diasTeste} dias de teste no cadastro`));
            if (opcao.id === plano.id) item.append(elemento("strong", "", "Seu plano"));
            grade.append(item);
        }
        catalogo.replaceChildren(elemento("h2", "", "Planos disponíveis"), grade);
        if (!planos.length) catalogo.append(elemento("p", "estado-vazio", "Nenhum plano disponível para novos cadastros."));
    }
    try { await carregar(); } catch (erro) {
        mostrarMensagem(mensagem, erro.message);
        atual.append(botaoAcao("Tentar novamente", carregar, mensagem));
    }
}
