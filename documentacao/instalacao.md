# Instalação

Utilize Node.js 24 ou superior, npm e Git. Na raiz do projeto, abra o PowerShell:

```powershell
cd backend
npm.cmd ci
Copy-Item .env.exemplo .env
npm.cmd run dev
```

Não substitua um `.env` existente ao copiar o exemplo. O arquivo é ignorado pelo Git.

| Variável | Padrão | Validação |
| --- | --- | --- |
| `PORTA` | `3000` | Inteiro de `1` a `65535` |

O servidor resolve o `.env` relativo à pasta `backend/`, mesmo quando iniciado por `node backend/src/servidor.js` a partir da raiz. Variáveis já definidas no sistema prevalecem. A ausência do arquivo utiliza o valor padrão; erros de leitura e portas inválidas impedem a inicialização.

Use `npm.cmd start` para executar sem Nodemon e `npm.cmd test` para rodar os testes. Encerre com `Ctrl+C`.

Se a porta estiver ocupada, encerre a outra instância ou configure outra porta. Não é necessário alterar a política de execução do PowerShell: `npm.cmd` substitui `npm.ps1`.

MySQL, migrações e configuração de credenciais de banco serão documentados na próxima funcionalidade. O front-end ainda não foi iniciado.
