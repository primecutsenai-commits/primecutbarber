# PrimeCut

Plataforma SaaS de gerenciamento de barbearias e agendamento online. O projeto combina um produto comercial com código didático em português brasileiro.

## Estado atual

A primeira funcionalidade entrega o servidor HTTP e a verificação de funcionamento da API. Banco de dados, autenticação e funcionalidades de negócio ainda não foram implementados.

## Planejamento

1. **Back-end:** API REST, MySQL e Sequelize, autenticação e isolamento por barbearia, cadastros, disponibilidade, agendamentos, financeiro, dashboard e assinaturas. Cada funcionalidade terá testes e documentação.
2. **Front-end:** após concluir, testar e documentar o back-end, criar a landing page, o painel administrativo e o agendamento público com HTML, CSS e JavaScript puro.

## Tecnologias e pré-requisitos

- Node.js 24 ou superior e npm.
- Git para versionamento.
- Express para HTTP, Dotenv para configuração e Nodemon para desenvolvimento.
- ES Modules e testes nativos com `node:test` e `node:assert`.
- MySQL e Sequelize serão adicionados na próxima funcionalidade; não são necessários para executar esta versão.

## Instalação e execução

No PowerShell, a partir da raiz:

```powershell
cd backend
npm.cmd ci
Copy-Item .env.exemplo .env
npm.cmd run dev
```

Copie o exemplo apenas se ainda não tiver um `.env`. Edite `PORTA` nesse arquivo se precisar trocar a porta padrão `3000`. O valor deve ser um inteiro entre `1` e `65535`. Variáveis fornecidas pelo sistema têm prioridade sobre o `.env`.

O uso de `npm.cmd` evita o bloqueio de `npm.ps1` em instalações do Windows. Em outros sistemas, use `npm` e copie o arquivo com o comando equivalente.

Para executar sem reinício automático:

```powershell
npm.cmd start
```

Encerre o servidor com `Ctrl+C`. O `.env` é opcional nesta etapa; sem ele, a porta será `3000`. Nunca versione credenciais.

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

## Estrutura

```text
primecut/
├── AGENTS.md
├── backend/
│   ├── src/
│   │   ├── configuracoes/ambiente.js
│   │   ├── rotas/saude.js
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
