import { test } from "node:test";
import assert from "node:assert/strict";
import express from "express";
import { once } from "node:events";
import { iniciarServidor } from "../src/servicos/inicializacao.js";

async function fecharServidor(servidor) {
    await new Promise((resolver, rejeitar) => {
        servidor.close((erro) => erro ? rejeitar(erro) : resolver());
    });
}

test("a API só começa a escutar depois de autenticar o banco", async () => {
    let confirmarAutenticacao;
    let escutas = 0;
    const autenticacao = new Promise((resolver) => { confirmarAutenticacao = resolver; });
    const aplicativo = {
        listen(porta) {
            escutas += 1;
            return express().listen(porta);
        }
    };
    const banco = { authenticate: () => autenticacao };
    const inicializacao = iniciarServidor(aplicativo, banco, 0);

    assert.equal(escutas, 0);
    confirmarAutenticacao();
    const servidor = await inicializacao;

    try {
        assert.equal(escutas, 1);
        assert.equal(servidor.listening, true);
    } finally {
        await fecharServidor(servidor);
    }
});

test("uma falha do MySQL impede a escuta e oculta detalhes do driver", async () => {
    const banco = {
        async authenticate() {
            throw new Error("detalhe interno e senha_ficticia");
        }
    };
    const aplicativo = { listen: () => assert.fail("HTTP não deve iniciar sem MySQL.") };

    await assert.rejects(iniciarServidor(aplicativo, banco, 0), {
        message: "Não foi possível conectar ao MySQL. Verifique o serviço, o banco e as credenciais."
    });
});

test("uma porta HTTP ocupada recebe uma mensagem clara", async () => {
    const ocupado = express().listen(0);
    await once(ocupado, "listening");
    const porta = ocupado.address().port;

    try {
        await assert.rejects(iniciarServidor(express(), { authenticate: async () => {} }, porta), {
            message: `A porta ${porta} já está em uso.`
        });
    } finally {
        await fecharServidor(ocupado);
    }
});
