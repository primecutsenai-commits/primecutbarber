import { once } from "node:events";

export async function iniciarServidor(aplicativo, banco, porta, validarEstrutura) {
    try {
        await banco.authenticate();
    } catch {
        // Erros do driver podem conter credenciais ou detalhes internos do MySQL.
        throw new Error("Não foi possível conectar ao MySQL. Verifique o serviço, o banco e as credenciais.");
    }
    if (validarEstrutura) await validarEstrutura();

    const servidor = aplicativo.listen(porta);
    servidor.requestTimeout = 15000;
    servidor.headersTimeout = 10000;
    servidor.keepAliveTimeout = 5000;

    try {
        await once(servidor, "listening");
    } catch (erro) {
        if (erro.code === "EADDRINUSE") {
            throw new Error(`A porta ${porta} já está em uso.`);
        }

        throw new Error("Não foi possível iniciar o servidor HTTP.");
    }

    return servidor;
}
