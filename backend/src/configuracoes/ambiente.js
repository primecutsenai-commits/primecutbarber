export function obterPorta(valor = "3000") {
    if (!/^\d+$/.test(valor)) {
        throw new Error("PORTA deve ser um número inteiro entre 1 e 65535.");
    }

    const porta = Number(valor);

    if (!Number.isInteger(porta) || porta < 1 || porta > 65535) {
        throw new Error("PORTA deve ser um número inteiro entre 1 e 65535.");
    }

    return porta;
}
