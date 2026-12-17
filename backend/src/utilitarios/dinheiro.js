import { exigir } from "./erros.js";

export function centavos(valor, nome = "Valor", permitirZero = true) {
    exigir(typeof valor === "string" || typeof valor === "number", `${nome} deve ser um valor decimal.`);
    const texto = String(valor);
    exigir(/^\d{1,10}(\.\d{1,2})?$/.test(texto), `${nome} deve ter até duas casas decimais e não pode ser negativo.`);
    const [inteiros, fracao = ""] = texto.split(".");
    const resultado = Number(inteiros) * 100 + Number(fracao.padEnd(2, "0"));
    exigir(resultado <= 999999999999 && (permitirZero || resultado > 0), `${nome} está fora do intervalo permitido.`);
    return resultado;
}

export function decimal(valor) {
    exigir(Number.isSafeInteger(valor) && valor >= 0, "Valor monetário fora do limite.");
    return `${Math.floor(valor / 100)}.${String(valor % 100).padStart(2, "0")}`;
}

export function saldoDecimal(valor) {
    exigir(Number.isSafeInteger(valor), "Saldo monetário fora do limite.");
    return `${valor < 0 ? "-" : ""}${decimal(Math.abs(valor))}`;
}

export function percentual(valor) {
    const pontos = centavos(valor, "Percentual");
    exigir(pontos <= 10000, "O percentual deve estar entre 0 e 100.");
    return decimal(pontos);
}

export function calcularComissao(valor, taxa) {
    const resultado = (BigInt(centavos(valor)) * BigInt(centavos(percentual(taxa))) + 5000n) / 10000n;
    return decimal(Number(resultado));
}
