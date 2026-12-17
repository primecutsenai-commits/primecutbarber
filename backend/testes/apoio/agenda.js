import { partesLocais, somarDias } from "../../src/utilitarios/datas.js";

export async function prepararAgenda(contexto, conta) {
    const token = conta.token;
    async function criar(caminho, corpo) {
        const resultado = await contexto.requisitar(caminho, { metodo: "POST", corpo, token });
        if (resultado.status !== 201) throw new Error(`Falha ao preparar ${caminho}: ${resultado.status}`);
        return resultado.dados;
    }
    const cliente = await criar("/clientes", { nome: "Cliente da agenda", telefone: "11999990000" });
    const servico = await criar("/servicos", { nome: "Corte de teste", preco: "35.50", duracao: 30 });
    const barbeiro = await criar("/barbeiros", { nome: "Profissional da agenda", percentualComissao: "40.00", servicos: [servico.id] });
    const horarios = [];
    for (let diaSemana = 0; diaSemana <= 6; diaSemana += 1) {
        horarios.push({ diaSemana, inicio: "09:00", fim: "12:00" }, { diaSemana, inicio: "13:00", fim: "18:00" });
    }
    for (const caminho of ["/horarios-funcionamento", `/barbeiros/${barbeiro.id}/horarios`]) {
        const resultado = await contexto.requisitar(caminho, { metodo: "PUT", token, corpo: { horarios } });
        if (resultado.status !== 200) throw new Error(`Falha ao preparar ${caminho}: ${resultado.status}`);
    }
    const data = somarDias(partesLocais(new Date(), conta.barbearia.fusoHorario).data, 2);
    const dados = { clienteId: cliente.id, barbeiroId: barbeiro.id, servicos: [servico.id], data };
    const consulta = `data=${data}&barbeiroId=${barbeiro.id}&servicos=${servico.id}`;
    return { cliente, servico, barbeiro, data, dados, consulta, horarios, criar };
}
