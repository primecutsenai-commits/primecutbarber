import { solicitar } from "./api.js";
import { elemento, icone, link, moeda } from "./interface.js";

const alternar = document.querySelector("[data-alternar-menu]");
const menu = document.querySelector("#menu-site");
function fecharMenu() { menu.classList.remove("aberto"); alternar.setAttribute("aria-expanded", "false"); }
alternar.addEventListener("click", () => { const aberto = menu.classList.toggle("aberto"); alternar.setAttribute("aria-expanded", String(aberto)); });
menu.querySelectorAll("a").forEach((ancora) => ancora.addEventListener("click", fecharMenu));
document.addEventListener("keydown", (evento) => { if (evento.key === "Escape") fecharMenu(); });
document.querySelector("#ano").textContent = new Date().getFullYear();

const nomesFuncionalidades = { agenda: "Agenda e agendamento online", clientes: "Cadastro e histórico de clientes", financeiro: "Financeiro e comissões", relatorios: "Relatórios e desempenho" };
const lista = document.querySelector("#lista-planos");

async function carregarPlanos() {
    lista.replaceChildren(elemento("p", "planos-estado carregando", "Carregando os planos disponíveis…"));
    try {
        const planos = await solicitar("/planos", { autenticar: false });
        if (!planos.length) { lista.replaceChildren(elemento("p", "planos-estado", "Os planos estão sendo atualizados. Fale com a nossa equipe.")); return; }
        lista.replaceChildren();
        for (const plano of planos) {
            const destaque = plano.nome.toLowerCase().includes("profissional");
            const cartao = elemento("article", `plano${destaque ? " plano-destaque" : ""}`);
            if (destaque) cartao.append(elemento("span", "plano-etiqueta", "PARA O DIA A DIA DA EQUIPE"));
            cartao.append(elemento("h3", "", plano.nome), elemento("p", "plano-descricao", `Até ${plano.limiteProfissionais} ${plano.limiteProfissionais === 1 ? "profissional" : "profissionais"}`));
            const preco = elemento("p", "plano-preco", moeda(plano.valorMensal));
            preco.append(elemento("span", "", " /mês"));
            cartao.append(preco, elemento("p", "plano-teste", plano.diasTeste ? `${plano.diasTeste} dias para conhecer a plataforma` : "Ativação com a nossa equipe"));
            const recursos = elemento("ul");
            for (const nome of plano.funcionalidades) { const item = elemento("li"); item.append(icone("check"), elemento("span", "", nomesFuncionalidades[nome] ?? nome)); recursos.append(item); }
            cartao.append(recursos, link(plano.diasTeste ? "Começar meu teste" : "Escolher plano", `/cadastro.html?plano=${encodeURIComponent(plano.id)}`, `botao ${destaque ? "botao-primario" : "botao-secundario"}`));
            lista.append(cartao);
        }
    } catch {
        const estado = elemento("div", "planos-estado");
        const tentar = elemento("button", "botao botao-secundario", "Tentar novamente"); tentar.type = "button"; tentar.addEventListener("click", carregarPlanos);
        estado.append(elemento("p", "texto-secundario", "Não foi possível carregar os planos agora."), tentar); lista.replaceChildren(estado);
    }
}
carregarPlanos();
