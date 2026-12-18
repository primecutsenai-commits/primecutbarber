import { elemento, moeda, dataFormatada } from "./interface.js";
import { tabela } from "./componentes.js";

// O SVG permite desenhar valores positivos e estornos negativos sem bibliotecas.
export function graficoFaturamento(alvo, serie) {
    const largura = 720; const altura = 230;
    const valores = serie.map((item) => Number(item.valor));
    const maximo = Math.max(1, ...valores); const minimo = Math.min(0, ...valores);
    const escala = (valor) => 20 + (maximo - valor) / (maximo - minimo) * (altura - 50);
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("viewBox", `0 0 ${largura} ${altura}`);
    svg.setAttribute("role", "img"); svg.setAttribute("aria-label", "Faturamento diário. Valores disponíveis na tabela abaixo."); svg.classList.add("grafico");
    const eixo = document.createElementNS(svg.namespaceURI, "line");
    for (const [nome, valor] of Object.entries({ x1: 0, x2: largura, y1: escala(0), y2: escala(0), stroke: "#b4bcae" })) eixo.setAttribute(nome, valor);
    svg.append(eixo); const passo = largura / Math.max(serie.length, 1);
    serie.forEach((item, indice) => {
        const valor = Number(item.valor); const barra = document.createElementNS(svg.namespaceURI, "rect");
        for (const [nome, atributo] of Object.entries({ x: indice * passo + passo * .15, y: escala(Math.max(0, valor)), width: passo * .7,
            height: Math.max(1, Math.abs(escala(valor) - escala(0))), rx: 2, fill: valor < 0 ? "#b83f3f" : "#946936" })) barra.setAttribute(nome, atributo);
        const titulo = document.createElementNS(svg.namespaceURI, "title");
        titulo.textContent = `${dataFormatada(item.data)}: ${moeda(item.valor)}`; barra.append(titulo); svg.append(barra);
    });
    const detalhes = elemento("details", "dados-grafico"); detalhes.append(elemento("summary", "", "Consultar valores do gráfico"));
    const dados = elemento("div"); tabela(dados, ["Data", "Faturamento líquido"], serie.map((item) => [dataFormatada(item.data), moeda(item.valor)])); detalhes.append(dados);
    alvo.replaceChildren(svg, elemento("p", "grafico-legenda", serie.length ? `${dataFormatada(serie[0].data)} a ${dataFormatada(serie.at(-1).data)} · Valores líquidos em reais` : "Sem dados no período."), detalhes);
}
