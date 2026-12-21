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
| Install Command | Vazio; o front-end não possui dependências |
| Build Command | `npm run preparar:publicacao` |
| Output Directory | `.publicacao` |

A Vercel pode servir HTML, CSS e JavaScript diretamente. Consulte [Configuração de build](https://vercel.com/docs/builds/configure-a-build).

O arquivo `frontend/vercel.json` já define os comandos e a pasta de saída. O campo **Root Directory** precisa ser definido como `frontend` na criação do projeto; ele não faz parte do `vercel.json`.

O comando de preparação usa somente recursos nativos do Node.js para copiar as páginas HTML e os recursos públicos. Não compila nem modifica o código, não instala pacotes e não inicia o servidor local. A pasta `.publicacao/` é gerada novamente em cada execução e fica fora do Git.

Somente páginas da raiz, `manifesto.webmanifest`, `trabalhador-servico.js` e recursos de `css/`, `js/`, `imagens/`, `painel/` e `agendamento/` entram na saída. Arquivos ocultos, links simbólicos e extensões não públicas são descartados. `servidor.js`, `preparar-publicacao.js`, `package.json`, `vercel.json` e arquivos `.env` da raiz não são publicados. Mantenha credenciais sempre fora das pastas de recursos públicos.

O [PWA](pwa.md) inclui manifesto, ícones e tela de indisponibilidade. Os cabeçalhos permitem o trabalhador e o manifesto somente na própria origem. O trabalhador deve continuar na raiz, para controlar o escopo `/`, e ser publicado sem cache prolongado. Não encaminhe suas requisições para a API nem para uma página HTML.

Para preparar e conferir localmente:

```powershell
cd frontend
npm.cmd run preparar:publicacao
Get-ChildItem -Force .publicacao
```

Os cabeçalhos de segurança da Vercel preservam a política de conteúdo usada no servidor local. Respostas de `/api/v1` são configuradas sem cache de navegador ou CDN. Consulte [Configuração do projeto](https://vercel.com/docs/project-configuration/vercel-json) e [Rewrites](https://vercel.com/docs/routing/rewrites).

## Conectar a API

O cliente Fetch utiliza caminhos relativos com prefixo `/api/v1`. Uma publicação apenas das páginas não disponibiliza esses endpoints.

Defina primeiro o endereço HTTPS público do back-end. Depois configure o encaminhamento de `/api/v1/:caminho*` para o mesmo prefixo nesse endereço, utilizando uma regra de rewrite da Vercel. O navegador pode continuar usando as URLs relativas atuais. Consulte [Rewrites para origens externas](https://vercel.com/docs/routing/rewrites).

O endereço da API ainda não foi fornecido. Por isso, esta preparação não adiciona um rewrite apontando para localhost ou para um domínio fictício.

Assim que a API existir, inclua a regra `rewrites` no `frontend/vercel.json`, mantendo `/api/v1/:caminho*` tanto na origem quanto no destino HTTPS real. Configure também a origem exata do site em `ORIGENS_PERMITIDAS` no back-end. O segredo JWT e a senha MySQL nunca são variáveis do front-end.

A API atual foi organizada para um processo Node.js persistente: o servidor abre a porta após validar o banco, gerencia um pool MySQL e mantém os limites de requisição em memória. Para publicá-la também como funções na Vercel, será necessário revisar a entrada da aplicação, o ciclo de conexões e os limites compartilhados entre instâncias. Essa adaptação não foi executada nesta etapa.

## Banco e variáveis

O MySQL local do computador não fica acessível automaticamente ao ambiente publicado. Prepare um banco de produção acessível pelo back-end, com TLS e certificado CA conforme exigido pelo projeto.

O roteiro de contas, hospedagem da API e banco está em [Hospedagem de produção](hospedagem-producao.md).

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

O administrador solicitado terá nome `primecutsenai` e e-mail `primecutsenai@gmail.com`. Sua criação no banco de produção depende de esse banco existir e ter as migrações aplicadas. A senha não faz parte dos arquivos de publicação. Uma conta criada no MySQL local não aparece automaticamente no banco hospedado.

## Integração com GitHub

Depois que um projeto estiver conectado, pushes podem disparar publicações automáticas conforme a branch e as configurações da Vercel. Consulte [Integração Git](https://vercel.com/docs/git).

## Situação em 21/12/2026

Configuração estática e empacotamento implementados; saída conferida com 56 arquivos públicos, 28 scripts com sintaxe válida e 184 referências HTML locais existentes. A repetição da preparação removeu um arquivo obsoleto gerado para verificação, preservando os arquivos-fonte.

A integração Vercel respondeu à consulta de equipes. Nenhum projeto desse repositório foi encontrado na equipe consultada. A conta definitiva ainda deve ser identificada antes de criar o projeto. Não foram contratados serviços, criados recursos externos, aplicadas migrações de produção ou publicadas páginas nesta preparação.

Pendências externas: hospedagem da API, MySQL com certificado CA, serviço de recuperação, URL real para o rewrite e confirmação da conta Vercel. A verificação local não substitui uma implantação de prévia nem a revisão visual.
