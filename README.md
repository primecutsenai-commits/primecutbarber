# PrimeCut

Plataforma SaaS de gerenciamento de barbearias e agendamento online. O projeto combina um produto comercial com código didático em português brasileiro.

## Estado atual

A versão `0.2.0` adiciona a configuração de Sequelize e MySQL2. A API só começa a escutar após autenticar no MySQL. A conexão real foi validada no ambiente local, com 19 testes locais e 1 teste de integração passando.

Modelos, migrações, autenticação e funcionalidades de negócio ainda não foram implementados.

## Planejamento

1. **Back-end:** API REST, MySQL e Sequelize, autenticação e isolamento por barbearia, cadastros, disponibilidade, agendamentos, financeiro, dashboard e assinaturas. Cada funcionalidade terá testes e documentação.
2. **Front-end:** após concluir, testar e documentar o back-end, criar a landing page, o painel administrativo e o agendamento público com HTML, CSS e JavaScript puro.

## Tecnologias e pré-requisitos

- Node.js 24 ou superior e npm.
- Git para versionamento.
- Express para HTTP, Dotenv para configuração e Nodemon para desenvolvimento.
- MySQL 8, Sequelize 6 e MySQL2 para conexão com o banco.
- ES Modules e testes nativos com `node:test` e `node:assert`.

## Instalação e execução

No PowerShell, a partir da raiz:

```powershell
cd backend
npm.cmd ci
Copy-Item .env.exemplo .env
```

Copie o exemplo apenas se ainda não tiver um `.env`. Preencha `BANCO_NOME`, `BANCO_USUARIO` e `BANCO_SENHA` antes de iniciar. `BANCO_HOST` tem padrão `127.0.0.1`; `BANCO_PORTA`, `3306`. Veja [como preparar o MySQL](documentacao/banco-de-dados.md).

Edite `PORTA` para trocar a porta HTTP padrão `3000`. Ambas as portas devem ser inteiros entre `1` e `65535`. Variáveis fornecidas pelo sistema têm prioridade sobre o `.env`; senhas são preservadas sem remoção de espaços.

Para o MySQL local confiável em `127.0.0.1` ou `::1`, pode ser necessário definir `BANCO_PERMITIR_CHAVE_LOCAL=true` no `.env`, permitindo a autenticação RSA da primeira conexão. A opção é desabilitada no exemplo e rejeitada para outros hosts. Para TLS, configure `BANCO_CERTIFICADO_CA` com o caminho do certificado CA confiável. Veja os detalhes na documentação de banco.

Depois de configurar o banco:

```powershell
npm.cmd run dev
```

O uso de `npm.cmd` evita o bloqueio de `npm.ps1` em instalações do Windows. Em outros sistemas, use `npm` e copie o arquivo com o comando equivalente.

Para executar sem reinício automático:

```powershell
npm.cmd start
```

Encerre o servidor com `Ctrl+C`; as conexões MySQL são liberadas após o encerramento HTTP. O `.env` pode ser dispensado quando todas as variáveis obrigatórias forem fornecidas pelo sistema. Nunca versione credenciais.

## Verificação e testes

Com o servidor em execução, em outro terminal:

```powershell
Invoke-RestMethod http://localhost:3000/api/v1/saude
```

Resposta HTTP `200`:

```json
{
    "mensagem": "API PrimeCut em funcionamento."
}
```

A partir de `backend/`, execute os testes automatizados:

```powershell
npm.cmd test
```

Os testes HTTP utilizam uma porta temporária local, sem depender de um servidor iniciado manualmente e sem acessar banco de dados.

Para verificar a conexão real, configure também `BANCO_TESTE_NOME` com um banco diferente do principal e cujo nome termine em `_teste`:

```powershell
npm.cmd run test:banco
```

Esse comando autentica e executa somente uma consulta `SELECT`. Ele falha quando não há configuração ou conexão válida, sem simular sucesso. Os dois bancos devem existir previamente; a API não cria ou altera tabelas automaticamente.

## Estrutura

```text
primecut/
├── AGENTS.md
├── backend/
│   ├── src/
│   │   ├── configuracoes/
│   │   │   ├── ambiente.js
│   │   │   └── banco.js
│   │   ├── rotas/saude.js
│   │   ├── servicos/inicializacao.js
│   │   ├── aplicativo.js
│   │   └── servidor.js
│   ├── testes/
│   ├── .env.exemplo
│   ├── package.json
│   └── package-lock.json
├── documentacao/
├── .gitattributes
├── .gitignore
└── README.md
```

O front-end ainda não possui arquivos nem comando de execução. As pastas das próximas funcionalidades serão criadas quando necessárias.

## Documentação

- [Instalação](documentacao/instalacao.md)
- [Arquitetura](documentacao/arquitetura.md)
- [API](documentacao/api.md)
- [Banco de dados](documentacao/banco-de-dados.md)
- [Regras de negócio](documentacao/regras-de-negocio.md)
- [Decisões técnicas](documentacao/decisoes-tecnicas.md)
- [Progresso](documentacao/progresso.md)

O versionamento começa localmente na branch `main`. A criação do repositório remoto e o envio ao GitHub estão pendentes.
