export function validarNovaSenha(senha, confirmacao) {
    if (senha !== confirmacao) throw new Error("As senhas precisam ser iguais.");
    if (new TextEncoder().encode(senha).length > 72) throw new Error("A senha deve ter no máximo 72 bytes. Reduza a quantidade de caracteres.");
    if (senha.length < 10 || !/[a-zA-Z]/.test(senha) || !/\d/.test(senha)) throw new Error("Use pelo menos dez caracteres, com letras e números.");
}
