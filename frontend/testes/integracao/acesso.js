import { describe, test, before, after } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { prepararTeste } from "../../../backend/testes/apoio/contexto.js";
import { criarServidorFrontend } from "../../servidor.js";
import { solicitar, guardarSessao, obterSessao } from "../../js/api.js";

describe("acesso pelo cliente Fetch e proxy com MySQL de testes", () => {
    let contexto;
    let servidor;
    let conta;
    let tokenRecuperacao;
    const identificador = `interface-${randomUUID()}`;
    const email = `${identificador}@exemplo.com`;
    const senhaInicial = "Senha_ficticia_123!";
    const novaSenha = "Nova_senha_ficticia_456!";
    const originais = new Map();

    before(async () => {
        contexto = await prepararTeste();
        servidor = criarServidorFrontend(contexto.endereco.replace(/\/api\/v1$/, ""));
        await new Promise((resolver) => servidor.listen(0, "127.0.0.1", resolver));
        const origem = `http://127.0.0.1:${servidor.address().port}`;
        for (const nome of ["fetch", "sessionStorage", "localStorage"]) {
            originais.set(nome, Object.getOwnPropertyDescriptor(globalThis, nome));
        }
        for (const nome of ["sessionStorage", "localStorage"]) {
            const valores = new Map();
            Object.defineProperty(globalThis, nome, { configurable: true, value: {
                getItem: (chave) => valores.get(chave) ?? null,
                setItem: (chave, valor) => valores.set(chave, valor),
                removeItem: (chave) => valores.delete(chave)
            } });
        }
        const fetchOriginal = originais.get("fetch").value;
        // No Node, completa a URL relativa e reproduz o cabeçalho Origin enviado pelo navegador.
        globalThis.fetch = (caminho, opcoes) => fetchOriginal(new URL(caminho, origem), {
            ...opcoes, headers: { ...opcoes.headers, Origin: origem }
        });
    });

    after(async () => {
        for (const [nome, descritor] of originais) {
            if (descritor) Object.defineProperty(globalThis, nome, descritor);
            else delete globalThis[nome];
        }
        try {
            if (servidor) await new Promise((resolver) => servidor.close(resolver));
        } finally {
            if (contexto) await contexto.encerrar();
        }
    });

    test("carrega os planos reais e cadastra a conta com os campos usados pelo formulário", async () => {
        const planos = await solicitar("/planos", { autenticar: false });
        assert.ok(planos.length > 0);
        conta = await solicitar("/autenticacao/cadastro", { metodo: "POST", autenticar: false, dados: {
            barbearia: { nome: "Barbearia da interface", slug: identificador, fusoHorario: "America/Manaus" },
            proprietario: { nome: "Titular da interface", email, senha: senhaInicial }, planoId: planos[0].id
        } });
        contexto.empresas.push(conta.barbearia.id);
        assert.equal(conta.usuario.perfil, "proprietario");
        assert.equal(conta.usuario.senhaHash, undefined);
        guardarSessao(conta.token, conta.usuario);
    });

    test("login inválido é exibível sem apagar a sessão e o login válido permite consultar a conta", async () => {
        await assert.rejects(solicitar("/autenticacao/login", { metodo: "POST", autenticar: false,
            dados: { email, senha: "Incorreta_123!" } }), (erro) => erro.status === 401);
        assert.ok(obterSessao());
        const resultado = await solicitar("/autenticacao/login", { metodo: "POST", autenticar: false,
            dados: { email, senha: senhaInicial } });
        guardarSessao(resultado.token, resultado.usuario, true);
        assert.equal((await solicitar("/autenticacao/perfil")).id, conta.usuario.id);
        const barbearia = await solicitar("/barbearia");
        assert.equal(barbearia.id, conta.barbearia.id);
        assert.equal(barbearia.fusoHorario, "America/Manaus");
    });

    test("dashboard respeita período, perfil e recursos do plano", async () => {
        const dados = await solicitar("/dashboard");
        assert.equal(dados.agenda.agendamentos, 0);
        assert.equal(dados.clientesCadastrados, 0);
        assert.deepEqual(dados.agendamentosDia, []);
        assert.equal(dados.financeiro, null);
        assert.match(dados.periodo.inicio, /^\d{4}-\d{2}-01$/);
    });

    test("recuperação não expõe o código na resposta e a redefinição revoga a sessão anterior", async () => {
        const resultado = await solicitar("/autenticacao/recuperar-senha", { metodo: "POST", autenticar: false, dados: { email } });
        assert.equal(resultado.token, undefined);
        assert.equal(contexto.entregas.length, 1);
        tokenRecuperacao = contexto.entregas[0].token;
        await solicitar("/autenticacao/redefinir-senha", { metodo: "POST", autenticar: false,
            dados: { token: tokenRecuperacao, novaSenha } });
        await assert.rejects(solicitar("/autenticacao/perfil"), (erro) => erro.status === 401);
        assert.equal(obterSessao(), null);
    });

    test("código usado não é aceito novamente e a nova senha permite entrar", async () => {
        await assert.rejects(solicitar("/autenticacao/redefinir-senha", { metodo: "POST", autenticar: false,
            dados: { token: tokenRecuperacao, novaSenha } }), /inválido ou expirado/);
        const resultado = await solicitar("/autenticacao/login", { metodo: "POST", autenticar: false,
            dados: { email, senha: novaSenha } });
        guardarSessao(resultado.token, resultado.usuario);
        assert.equal((await solicitar("/autenticacao/perfil")).id, conta.usuario.id);
    });

    test("a saída revoga o token no servidor e o próximo acesso limpa o armazenamento", async () => {
        await solicitar("/autenticacao/sair", { metodo: "POST" });
        await assert.rejects(solicitar("/autenticacao/perfil"), (erro) => erro.status === 401);
        assert.equal(obterSessao(), null);
    });

    test("perfil e senha podem ser atualizados, preservando sessão após senha atual incorreta", async () => {
        const login = await solicitar("/autenticacao/login", { metodo: "POST", autenticar: false, dados: { email, senha: novaSenha } });
        guardarSessao(login.token, login.usuario);
        await assert.rejects(solicitar("/autenticacao/perfil", { metodo: "PUT", invalidarSessao: false, dados: { email: `novo-${email}`, senhaAtual: "Incorreta_123" } }), (erro) => erro.status === 401);
        assert.ok(obterSessao());
        const perfil = await solicitar("/autenticacao/perfil", { metodo: "PUT", dados: { nome: "Titular atualizado", email: `novo-${email}`, senhaAtual: novaSenha }, invalidarSessao: false });
        assert.equal(perfil.nome, "Titular atualizado");
        await solicitar("/autenticacao/senha", { metodo: "PUT", dados: { senhaAtual: novaSenha, novaSenha: "Senha_final_789!" }, invalidarSessao: false });
        await assert.rejects(solicitar("/autenticacao/perfil"), (erro) => erro.status === 401);
    });
});
