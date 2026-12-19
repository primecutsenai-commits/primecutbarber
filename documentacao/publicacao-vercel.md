# Preparação para publicar na Vercel

O repositório contém uma API Node.js/Express com MySQL e um front-end estático em HTML, CSS e JavaScript. O envio ao GitHub prepara o código-fonte; não cria, por si só, a configuração de produção.

## Front-end

Ao importar o repositório na Vercel, a configuração do front-end é:

| Campo | Valor |
| --- | --- |
| Repositório | `primecutsenai-commits/primecutbarber` |
| Branch de produção | `main` |
| Root Directory | `frontend` |
| Framework Preset | `Other` |
| Build Command | Vazio; não há compilação |
| Output Directory | `.` |

A Vercel pode servir HTML, CSS e JavaScript diretamente. Consulte [Configuração de build](https://vercel.com/docs/builds/configure-a-build).

O arquivo `frontend/servidor.js` continua sendo apenas o servidor local. Não é o processo que deve ser iniciado para hospedar as páginas estáticas na Vercel. Antes da publicação, confira os arquivos incluídos na saída e exclua arquivos de desenvolvimento que não precisam ser públicos.

## Conectar a API

O cliente Fetch utiliza caminhos relativos com prefixo `/api/v1`. Uma publicação apenas das páginas não disponibiliza esses endpoints.

Defina primeiro o endereço HTTPS público do back-end. Depois configure o encaminhamento de `/api/v1/:caminho*` para o mesmo prefixo nesse endereço, utilizando uma regra de rewrite da Vercel. O navegador pode continuar usando as URLs relativas atuais. Consulte [Rewrites para origens externas](https://vercel.com/docs/routing/rewrites).

O endereço da API ainda não foi fornecido. Por isso, esta preparação não adiciona um rewrite apontando para localhost ou para um domínio fictício.

A API atual foi organizada para um processo Node.js persistente: o servidor abre a porta após validar o banco, gerencia um pool MySQL e mantém os limites de requisição em memória. Para publicá-la também como funções na Vercel, será necessário revisar a entrada da aplicação, o ciclo de conexões e os limites compartilhados entre instâncias. Essa adaptação não foi executada nesta etapa.

## Banco e variáveis

O MySQL local do computador não fica acessível automaticamente ao ambiente publicado. Prepare um banco de produção acessível pelo back-end, com TLS e certificado CA conforme exigido pelo projeto.

Configure no ambiente do back-end:

- `NODE_ENV=production`.
- `BANCO_HOST`, `BANCO_PORTA`, `BANCO_NOME`, `BANCO_USUARIO`, `BANCO_SENHA` e `BANCO_CERTIFICADO_CA`.
- `JWT_CHAVE` e `JWT_EXPIRACAO_SEGUNDOS`.
- `ORIGENS_PERMITIDAS` com o endereço exato do front-end publicado.
- `RECUPERACAO_WEBHOOK_URL` e `RECUPERACAO_WEBHOOK_CHAVE` para entrega real de recuperação de senha.

As credenciais do banco e a chave JWT pertencem ao back-end. Nunca coloque esses valores no JavaScript servido ao navegador ou no GitHub. A pasta `.vercel/`, os arquivos `.env` e os acessos demonstrativos locais são ignorados pelo Git.

## Sequência antes da publicação

1. Definir a hospedagem da API e o MySQL de produção.
2. Configurar variáveis, TLS e transporte de recuperação.
3. Aplicar as migrações no banco correto por um terminal de manutenção autorizado.
4. Criar o administrador seguindo [Como criar o administrador](criar-administrador.md).
5. Configurar o front-end e o encaminhamento da API na Vercel.
6. Conferir uma publicação de prévia: login, permissões, cadastros, disponibilidade, reserva pública e recuperação.
7. Revisar celular, teclado e comparação visual antes de promover para produção.

Os dados demonstrativos locais não são enviados ao banco de produção.

## Integração com GitHub

Depois que um projeto estiver conectado, pushes podem disparar publicações automáticas conforme a branch e as configurações da Vercel. Consulte [Integração Git](https://vercel.com/docs/git).

Esta etapa organiza o repositório e envia os commits solicitados. Não executa importação de projeto, configuração de domínio, migrações de produção ou comando de implantação.
