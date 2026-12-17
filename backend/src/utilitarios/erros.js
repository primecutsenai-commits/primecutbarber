export class ErroAplicacao extends Error {
    constructor(codigo, mensagem) {
        super(mensagem);
        this.codigo = codigo;
    }
}

export function exigir(condicao, mensagem, codigo = 400) {
    if (!condicao) throw new ErroAplicacao(codigo, mensagem);
}
