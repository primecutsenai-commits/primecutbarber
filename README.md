# PrimeCut

Plataforma SaaS de gerenciamento e agendamento para barbearias, desenvolvida em JavaScript com código em português brasileiro.

## Versão 1.0.0 — back-end

A API oferece cadastro de empresas e usuários, autenticação JWT, permissões, clientes, profissionais, serviços, agenda privada e pública, financeiro, comissões, dashboard, planos e assinaturas. Os dados de cada barbearia são isolados nas consultas e nos relacionamentos do banco.

O front-end usa HTML, CSS e JavaScript puro e inclui página comercial, acesso, dashboard, cadastros, agenda, financeiro, comissões, relatórios, perfil, configurações, assinatura, agendamento público e administração da plataforma. A validação automatizada foi concluída; a revisão visual completa permanece pendente por indisponibilidade da conexão do navegador.

## Tecnologias

Node.js 24 ou superior, Express, Sequelize 6, MySQL 8.0.16 ou superior, MySQL2, Dotenv, JWT, Bcrypt e Nodemon em desenvolvimento. O projeto usa ES Modules. Os testes usam ferramentas nativas do Node.js.

## Executar localmente

No PowerShell, a partir da raiz:

```powershell
cd backend
npm.cmd ci
if (!(Test-Path .env)) { Copy-Item .env.exemplo .env }
```

Preencha as credenciais MySQL e a chave JWT no `backend/.env`, mantendo o arquivo fora do Git. Crie previamente os bancos principal e de testes. Consulte [Instalação](documentacao/instalacao.md) para os campos obrigatórios e [Banco de dados](documentacao/banco-de-dados.md) para permissões e migrações.

Depois de configurar:

```powershell
npm.cmd run migrar
npm.cmd run dev
```

Para executar sem Nodemon, use `npm.cmd start`. Para encerrar, pressione `Ctrl+C`: o servidor termina as requisições e libera as conexões MySQL.

O uso de `npm.cmd` evita o bloqueio de `npm.ps1` no Windows. Em outros sistemas, utilize `npm` e o comando equivalente para copiar o exemplo.

## Executar o front-end

Mantenha o back-end em execução. Em outro terminal, a partir da raiz:

```powershell
cd frontend
npm.cmd run dev
```

Abra `http://localhost:5500`. Não é necessário instalar dependências no front-end. Seu servidor local entrega os arquivos e encaminha `/api/v1` para `http://127.0.0.1:3000`, permitindo usar Fetch na mesma origem. Não abra os arquivos por `file://`.

Crie uma conta em `/cadastro.html` ou entre em `/login.html`. Após autenticar, `/painel/index.html` apresenta o dashboard e a navegação conforme seu perfil. Proprietários e gerentes acessam `/painel/configuracoes.html` para editar a barbearia; somente proprietários administram os usuários da equipe. Consulte [Front-end e validação](documentacao/frontend.md).

## Verificar a API

Com o servidor aberto, em outro terminal:

```powershell
Invoke-RestMethod http://localhost:3000/api/v1/saude
```

A resposta esperada é HTTP `200`:

```json
{ "mensagem": "API PrimeCut em funcionamento." }
```

O catálogo inicial de planos está disponível em `GET /api/v1/planos`. O cadastro da primeira barbearia utiliza `POST /api/v1/autenticacao/cadastro`. Os exemplos e o catálogo completo estão em [API](documentacao/api.md).

Não existe uma senha administrativa padrão. Para criar o administrador da plataforma, configure temporariamente `ADMIN_NOME`, `ADMIN_EMAIL` e `ADMIN_SENHA` no ambiente local e execute `npm.cmd run criar:administrador`. Remova a senha do ambiente após utilizar o comando.

## Experimentar com dados demonstrativos

Em `backend/`, execute `npm.cmd run criar:demonstracao`. O comando recusa produção e cria uma barbearia fictícia com oito clientes, dois barbeiros, serviços, horários, agendamentos e financeiro. Inclui seis contas: administrador da plataforma, proprietário, gerente, recepção e dois barbeiros. A repetição preserva as alterações existentes.

Consulte os e-mails e as senhas iniciais no arquivo privado `backend/.dados/acessos-demonstracao.json`, ignorado pelo Git. Entre em `http://localhost:5500/login.html`; o administrador segue para `/painel/plataforma.html`. A página pública está em `http://localhost:5500/agendamento/?barbearia=primecut-demonstracao`. Consulte [Demonstração local](documentacao/demonstracao.md).

## Testes

Com `BANCO_TESTE_NOME` configurado para um banco separado terminado em `_teste`:

```powershell
npm.cmd run test:completo
```

Comandos individuais:

| Comando | Finalidade |
| --- | --- |
| `npm.cmd run verificar` | Verificar a sintaxe dos arquivos JavaScript |
| `npm.cmd test` | Testes locais, sem acessar MySQL |
| `npm.cmd run test:banco` | Migrações e testes de integração no banco separado |
| `npm.cmd run migrar:teste` | Aplicar somente as migrações no banco separado |

A verificação de 19/12/2026 passou com 28 testes locais, 49 testes de integração e 60 arquivos JavaScript do back-end com sintaxe válida. Os testes de integração criam e removem seus próprios dados no banco de testes; nunca devem apontar para produção.

No front-end, execute `npm.cmd test` para os 21 testes locais e `npm.cmd run test:banco` para os 34 testes do cliente Fetch com API e MySQL reais, aprovados em 19/12/2026. Os 44 arquivos JavaScript do front-end passaram na verificação de sintaxe. A integração reutiliza o ambiente de testes do back-end, exige suas dependências instaladas e `BANCO_TESTE_NOME` configurado. Os seis logins demonstrativos também passaram em 58 verificações HTTP locais. Os testes Fetch não executam o DOM; a revisão visual completa permanece pendente. Consulte [Validação](documentacao/validacao.md).

## Estrutura

```text
primecut/
├── AGENTS.md
├── backend/
│   ├── migracoes/
│   ├── src/
│   │   ├── comandos/
│   │   ├── configuracoes/
│   │   ├── controladores/
│   │   ├── intermediarios/
│   │   ├── modelos/
│   │   ├── rotas/
│   │   ├── servicos/
│   │   ├── utilitarios/
│   │   ├── aplicativo.js
│   │   └── servidor.js
│   ├── testes/
│   ├── .env.exemplo
│   ├── package.json
│   └── package-lock.json
├── frontend/
│   ├── css/
│   ├── imagens/
│   ├── js/
│   ├── painel/
│   ├── testes/
│   ├── index.html
│   ├── login.html
│   ├── cadastro.html
│   ├── recuperar-senha.html
│   ├── redefinir-senha.html
│   ├── servidor.js
│   └── package.json
└── documentacao/
```

## Documentação

- [Instalação e ambiente](documentacao/instalacao.md)
- [Catálogo da API e exemplos](documentacao/api.md)
- [Arquitetura](documentacao/arquitetura.md)
- [Banco e migrações](documentacao/banco-de-dados.md)
- [Regras de negócio e permissões](documentacao/regras-de-negocio.md)
- [Decisões técnicas](documentacao/decisoes-tecnicas.md)
- [Progresso](documentacao/progresso.md)
- [Etapas e validações](documentacao/etapas-backend.md)
- [Front-end e validação](documentacao/frontend.md)
- [Demonstração local e acessos](documentacao/demonstracao.md)
- [Resultados e limites da validação](documentacao/validacao.md)

## Operação

A recuperação de senha grava uma entrega local em `backend/.dados/recuperacao/` durante desenvolvimento. Em produção, é obrigatório configurar um transporte HTTPS que entregue o token ao titular. MySQL de rede exige TLS em produção. A publicação também requer domínio, HTTPS e origens CORS apropriadas.

Pagamentos e assinaturas são registros administrativos: não há gateway externo ou cobrança recorrente automática. Fotos e logotipos são URLs HTTPS; não há armazenamento de arquivos enviado pela API.

O repositório está na branch `main`, com o remoto `origin` configurado para [primecutsenai-commits/primecutbarber](https://github.com/primecutsenai-commits/primecutbarber). Os próximos commits deste projeto utilizam o e-mail `primecutsenai@gmail.com`. Não há implantação da aplicação.
