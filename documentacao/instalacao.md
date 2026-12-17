# Instalação

Utilize Node.js 24 ou superior, npm, Git e MySQL 8 em execução. Na raiz do projeto, abra o PowerShell:

```powershell
cd backend
npm.cmd ci
Copy-Item .env.exemplo .env
```

Não substitua um `.env` existente ao copiar o exemplo. O arquivo é ignorado pelo Git.

| Variável | Padrão | Validação |
| --- | --- | --- |
| `PORTA` | `3000` | Inteiro de `1` a `65535` |
| `BANCO_HOST` | `127.0.0.1` | Texto não vazio |
| `BANCO_PORTA` | `3306` | Inteiro de `1` a `65535` |
| `BANCO_NOME` | Obrigatório | Letras, números e sublinhado |
| `BANCO_USUARIO` | Obrigatório | Texto não vazio |
| `BANCO_SENHA` | Obrigatório | Texto não vazio, preservado sem remover espaços |
| `BANCO_PERMITIR_CHAVE_LOCAL` | `false` | `true` ou `false`; `true` somente com host `127.0.0.1` ou `::1` |
| `BANCO_CERTIFICADO_CA` | Opcional | Caminho do certificado CA confiável para conexão TLS |
| `BANCO_TESTE_NOME` | Obrigatório em `test:banco` | Termina em `_teste`, diferente do banco principal |

O servidor resolve o `.env` relativo à pasta `backend/`, mesmo quando iniciado por `node backend/src/servidor.js` a partir da raiz. Variáveis já definidas no sistema prevalecem. Sem o arquivo, todas as variáveis obrigatórias devem existir no sistema. Erros de leitura, configuração inválida ou falhas do MySQL impedem a inicialização.

Preencha as credenciais localmente e siga [Banco de dados](banco-de-dados.md) para preparar os bancos. Depois, execute:

```powershell
npm.cmd run test:banco
npm.cmd run dev
```

Use `npm.cmd start` para executar sem Nodemon e `npm.cmd test` para rodar os testes. Encerre com `Ctrl+C`.

Se a porta estiver ocupada, encerre a outra instância ou configure outra porta. Não é necessário alterar a política de execução do PowerShell: `npm.cmd` substitui `npm.ps1`.

`npm.cmd test` não acessa o MySQL. `npm.cmd run test:banco` é uma integração real e usa o banco separado com o mesmo usuário e senha. O front-end e as migrações ainda não foram iniciados.

Preencha senhas apenas no `.env`. O `.env.exemplo` é versionado e deve permanecer sem credenciais. Coloque a senha entre aspas se contiver `#` ou espaços significativos.
