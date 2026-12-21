# Hospedagem do PrimeCut

## O que está preparado

O front-end possui configuração Vercel e gera somente arquivos públicos em `.publicacao/`. A API aceita a variável `PORT` da hospedagem. Não é necessário instalar bibliotecas adicionais, usar Docker ou mudar o banco para PostgreSQL.

A preparação local não cria contas nos provedores. Ainda faltam o serviço Node.js, o MySQL, o transporte de recuperação e seus endereços reais. O administrador será criado somente depois de configurar o banco de produção.

## Contas e custos

Uma opção compatível com o código atual é usar Vercel para as páginas e Render para executar um único processo Node.js. O MySQL fica em um provedor de banco gerenciado, acessível com TLS e certificado CA.

| Parte | Opção para avaliar | Observações |
| --- | --- | --- |
| Site | Vercel | O plano Hobby é destinado a uso pessoal ou não comercial. Para vender o SaaS, escolha um plano que permita uso comercial. |
| API | Render, serviço web Node.js pago | Serviços sempre ativos começam em US$ 7/mês. O serviço gratuito é adequado a demonstrações: suspende após inatividade e não oferece o comando de pré-implantação usado no modelo. |
| MySQL para demonstração | Aiven Developer | US$ 5/mês na consulta de 21/12/2026; sem alta disponibilidade e sem SLA. O provedor o destina a desenvolvimento, testes e projetos pessoais. Não há criação de MySQL gratuito nesse provedor. |
| MySQL para uma publicação inicial | DigitalOcean Managed MySQL | Nó único a partir de US$ 15/mês na consulta de 21/12/2026; avalie backups, restauração e disponibilidade antes de atender clientes. Alta disponibilidade exige configuração e custo adicionais. |
| Recuperação de senha | Webhook HTTPS autenticado com entrega de e-mail | Deve implementar o contrato existente da API. Uma URL genérica de API de e-mail não substitui esse webhook. |

Preços em dólares, sujeitos ao plano, consumo, impostos e alterações do provedor. Eles não incluem domínio, e-mail, plano comercial da Vercel ou tráfego excedente. Não foi feita assinatura nem cobrança.

Fontes: [Vercel: planos](https://vercel.com/docs/plans), [uso do Hobby](https://vercel.com/legal/terms), [Render: Node.js](https://render.com/hosting/nodejs), [limites gratuitos do Render](https://render.com/docs/free), [Aiven: MySQL Developer](https://aiven.io/free-mysql-database-retired) e [DigitalOcean: preço do MySQL](https://docs.digitalocean.com/products/databases/mysql/details/pricing/).

## 1. Preparar o MySQL

No provedor escolhido:

1. Crie um serviço **MySQL**, versão 8.0.16 ou superior, e um banco chamado `primecut`.
2. Crie um usuário exclusivo para a aplicação, com acesso somente a esse banco. As permissões de manutenção necessárias às migrações estão em [Banco de dados](banco-de-dados.md).
3. Anote host, porta, nome do banco e usuário. Coloque a senha diretamente no painel da hospedagem da API; não a envie pelo chat nem pelo Git.
4. Baixe o certificado CA usado pelo provedor. A conexão da aplicação mantém a validação TLS ativa.
5. Configure as regras de rede para permitir a conexão da hospedagem da API ao MySQL. Quando disponíveis, use os endereços de saída informados pelo serviço Node.js.
6. Ative os backups previstos no plano e confira como restaurá-los antes de receber dados reais.

Não exponha o MySQL do computador pessoal para substituir o banco hospedado. Os dados locais não são transferidos por um push no GitHub.

## 2. Preparar a API no Render

Crie uma conta no [Render](https://render.com/) e conecte o repositório `primecutsenai-commits/primecutbarber`. Para um **Web Service**, os campos são:

| Campo | Valor |
| --- | --- |
| Runtime | `Node` |
| Branch | `main` |
| Root Directory | `backend` |
| Build Command | `npm ci --omit=dev` |
| Pre-Deploy Command | `npm run migrar` |
| Start Command | `npm start` |
| Health Check Path | `/api/v1/saude` |
| Quantidade de instâncias | `1` |
| Auto-Deploy | Desativado durante a configuração inicial |

O comando de pré-implantação requer serviço pago. As migrações modificam somente o banco indicado nas variáveis; confira o destino e tenha backup antes de liberar a execução. Não coloque migrações no comando de instalação de pacotes.

O [modelo de Blueprint](render.yaml.exemplo) contém esses campos, sem credenciais. Ele declara um plano pago e não é carregado automaticamente, porque fica na documentação com extensão `.exemplo`. Só importe uma cópia como `render.yaml` se decidir usar essa opção e conferir o custo no painel.

O primeiro deploy depende de todas as variáveis e do certificado estarem disponíveis. Uma implantação iniciada antes disso deve falhar na validação; complete o ambiente antes de tentar novamente.

No painel **Environment**, configure:

| Variável | Valor |
| --- | --- |
| `NODE_VERSION` | `24` |
| `NODE_ENV` | `production` |
| `BANCO_HOST` | Host real do MySQL |
| `BANCO_PORTA` | Porta informada pelo provedor |
| `BANCO_NOME` | `primecut`, ou o nome efetivamente criado |
| `BANCO_USUARIO` | Usuário exclusivo do banco |
| `BANCO_SENHA` | Senha cadastrada diretamente no painel |
| `BANCO_CERTIFICADO_CA` | `/etc/secrets/mysql-ca.pem` |
| `BANCO_PERMITIR_CHAVE_LOCAL` | `false` |
| `JWT_CHAVE` | Chave aleatória exclusiva de produção, com ao menos 32 bytes |
| `JWT_EXPIRACAO_SEGUNDOS` | `3600` |
| `ORIGENS_PERMITIDAS` | Origem HTTPS exata do site Vercel, sem barra final |
| `RECUPERACAO_WEBHOOK_URL` | Endpoint HTTPS real do serviço de recuperação |
| `RECUPERACAO_WEBHOOK_CHAVE` | Chave compartilhada com esse serviço, com ao menos 32 caracteres |

Não fixe `PORT`: o Render fornece esse valor. Não copie a chave JWT local para o ambiente de produção.

Ainda em **Environment**, adicione o certificado CA como **Secret File**, com nome `mysql-ca.pem`. Ele fica disponível em `/etc/secrets/mysql-ca.pem`. Não basta colocar o texto do certificado na variável que espera um caminho.

Referências: [Express no Render](https://render.com/docs/deploy-node-express-app), [comandos de implantação](https://render.com/docs/deploys), [variáveis e arquivos secretos](https://render.com/docs/configure-environment-variables) e [versão do Node.js](https://render.com/docs/node-version).

## 3. Configurar recuperação de senha

O back-end já envia `POST` ao webhook com `destinatario`, `token` e `validadeMinutos`. O serviço precisa validar o cabeçalho Bearer, entregar a mensagem ao titular e responder com HTTP 2xx em até dez segundos. O contrato completo está em [Instalação](instalacao.md#recuperação-de-senha).

Esse serviço ainda não foi escolhido nem configurado. A API recusa iniciar com `NODE_ENV=production` sem esse transporte. Para usar diretamente um provedor como Resend ou outro serviço de e-mail, será necessário integrar o contrato desse provedor antes da publicação. Não configure uma URL fictícia nem habilite a caixa local em produção.

## 4. Criar o administrador

Após as migrações, abra o terminal de manutenção do serviço, no diretório `backend/`:

```bash
export ADMIN_NOME='primecutsenai'
export ADMIN_EMAIL='primecutsenai@gmail.com'
read -r -s -p 'Senha do administrador: ' ADMIN_SENHA
echo
export ADMIN_SENHA
npm run criar:administrador
unset ADMIN_NOME ADMIN_EMAIL ADMIN_SENHA
```

A leitura protegida do Bash evita colocar a senha no histórico do terminal. Execute esse bloco como uma operação única, conferindo o resultado do comando. Não mantenha as variáveis `ADMIN_*` na configuração permanente do serviço. O comando recusa e-mail já cadastrado; não redefina nem substitua uma conta existente sem conferir a situação.

O login utiliza `primecutsenai@gmail.com`, e o perfil `administrador_plataforma` abre `/painel/plataforma.html`. A conta de produção ainda não foi criada nesta preparação. O procedimento local equivalente está em [Como criar o administrador](criar-administrador.md).

## 5. Conectar o site

Crie a conta Vercel, selecione a equipe correta e importe o repositório com **Root Directory** igual a `frontend`. Os demais campos estão em `frontend/vercel.json`.

Quando o endereço HTTPS da API estiver definido, configure o rewrite de `/api/v1/:caminho*` para o mesmo caminho nessa API. Cadastre a origem real do site no CORS do back-end. Para usar uma prévia da Vercel, autorize aquela origem exata; não use curingas.

Mantenha a publicação funcional pendente enquanto faltar o rewrite. O site pode carregar suas páginas sem API, mas login, planos e agendamentos não funcionarão.

## 6. Validar antes de abrir ao público

Confira saúde HTTP 200, login administrativo, criação de barbearia, permissões, isolamento entre empresas, reserva pública, conflito de horário, cancelamento, valores financeiros e recuperação real de senha. Faça a revisão em celular e por teclado. Use registros controlados de validação, sem copiar os dados fictícios locais para a produção.

A verificação local desta preparação conferiu o empacotamento estático e a porta de hospedagem. Nenhuma conexão com banco de produção, entrega real de e-mail ou implantação completa foi validada.
