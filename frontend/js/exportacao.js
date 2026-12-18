export function gerarCsv(titulos, linhas) {
    function celula(valor) {
        let texto = String(valor ?? "");
        // Impede que nomes e descrições sejam interpretados como fórmulas por planilhas.
        if (/^\s*[=+\-@]/u.test(texto)) texto = `'${texto}`;
        return `"${texto.replaceAll('"', '""')}"`;
    }
    return "\ufeff" + [titulos, ...linhas].map((linha) => linha.map(celula).join(";")).join("\r\n");
}

export function baixarCsv(nome, titulos, linhas) {
    const endereco = URL.createObjectURL(new Blob([gerarCsv(titulos, linhas)], { type: "text/csv;charset=utf-8" }));
    const ancora = document.createElement("a"); ancora.href = endereco; ancora.download = nome; document.body.append(ancora); ancora.click(); ancora.remove();
    setTimeout(() => URL.revokeObjectURL(endereco), 1000);
}
