export function acoesPermitidas(registro, perfil, agora = Date.now()) {
    const acoes = [];
    const atendimento = ["proprietario", "gerente", "recepcionista"].includes(perfil);
    const iniciado = new Date(registro.inicio).getTime() <= agora;
    if (registro.status === "pendente" && atendimento) acoes.push(["confirmar", "Confirmar"]);
    if (["pendente", "confirmado"].includes(registro.status)) {
        if (atendimento && !iniciado) acoes.push(["reagendar", "Reagendar"]);
        if (atendimento) acoes.push(["cancelar", "Cancelar"]);
        if (iniciado) acoes.push(["ausencia", "Registrar ausência"]);
    }
    if (registro.status === "confirmado" && iniciado) acoes.push(["iniciar", "Iniciar atendimento"]);
    if (registro.status === "em_atendimento") acoes.push(["concluir", "Concluir atendimento"]);
    return acoes;
}
