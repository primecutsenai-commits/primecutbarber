import { exigir } from "./erros.js";

export function objeto(dados, permitidos) {
    exigir(dados && typeof dados === "object" && !Array.isArray(dados), "Envie um objeto JSON válido.");
    exigir(Object.keys(dados).every((campo) => permitidos.includes(campo)), "Há campos não permitidos na requisição.");
    return dados;
}

export function texto(valor, nome, minimo = 1, maximo = 150) {
    exigir(typeof valor === "string", `${nome} deve ser um texto.`);
    const resultado = valor.trim();
    exigir(resultado.length >= minimo && resultado.length <= maximo, `${nome} deve ter entre ${minimo} e ${maximo} caracteres.`);
    return resultado;
}

export function opcional(valor, nome, maximo = 500) {
    if (valor === null || valor === undefined || valor === "") return null;
    return texto(valor, nome, 1, maximo);
}

export function inteiro(valor, nome, minimo = 1, maximo = 4294967295) {
    exigir(typeof valor === "number" || (typeof valor === "string" && /^\d+$/.test(valor)), `${nome} deve ser um número inteiro.`);
    const numero = Number(valor);
    exigir(Number.isSafeInteger(numero) && numero >= minimo && numero <= maximo, `${nome} deve estar entre ${minimo} e ${maximo}.`);
    return numero;
}

export function booleano(valor, nome) {
    exigir(typeof valor === "boolean", `${nome} deve ser verdadeiro ou falso.`);
    return valor;
}

export function email(valor) {
    const resultado = texto(valor, "E-mail", 5, 254).toLowerCase();
    exigir(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(resultado), "Informe um e-mail válido.");
    return resultado;
}

export function telefone(valor) {
    const resultado = texto(valor, "Telefone", 8, 25).replace(/[\s()+.-]/g, "");
    exigir(/^\d{10,15}$/.test(resultado), "O telefone deve conter de 10 a 15 dígitos, incluindo o DDD.");
    return resultado;
}

export function senha(valor) {
    exigir(typeof valor === "string" && valor.length >= 10 && Buffer.byteLength(valor, "utf8") <= 72,
        "A senha deve ter pelo menos 10 caracteres e no máximo 72 bytes.");
    exigir(/[a-zA-Z]/.test(valor) && /\d/.test(valor), "A senha deve conter letras e números.");
    return valor;
}

export function slug(valor) {
    const resultado = texto(valor, "Identificador público", 3, 100).toLowerCase();
    exigir(/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(resultado), "O identificador público aceita letras minúsculas, números e hífens.");
    return resultado;
}

export function urlImagem(valor) {
    if (valor === null || valor === "") return null;
    const resultado = texto(valor, "URL da imagem", 8, 500);
    let endereco;
    try { endereco = new URL(resultado); } catch { exigir(false, "Informe uma URL de imagem válida."); }
    exigir(endereco.protocol === "https:", "A imagem deve utilizar uma URL HTTPS.");
    exigir(!endereco.username && !endereco.password, "A URL não pode conter credenciais.");
    return resultado;
}

export function listaIds(valor, nome = "Serviços") {
    exigir(Array.isArray(valor) && valor.length >= 1 && valor.length <= 10, `${nome} deve conter de 1 a 10 identificadores.`);
    const resultado = valor.map((item) => inteiro(item, nome));
    exigir(new Set(resultado).size === resultado.length, `${nome} não pode conter identificadores repetidos.`);
    return resultado;
}

export function paginacao(consulta) {
    const pagina = inteiro(consulta.pagina ?? 1, "Página", 1, 100000);
    const limite = inteiro(consulta.limite ?? 20, "Limite", 1, 100);
    return { limit: limite, offset: (pagina - 1) * limite, pagina, limite };
}
