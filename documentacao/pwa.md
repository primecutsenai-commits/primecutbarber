# PrimeCut como PWA

O PrimeCut pode ser instalado a partir de um navegador compatível e aberto em uma janela própria. O aplicativo instalado inicia em `/painel/index.html`; o controle de acesso existente encaminha quem não possui sessão para o login. A instalação não concede permissões nem cria uma conta.

## Arquivos

| Arquivo | Responsabilidade |
| --- | --- |
| `frontend/manifesto.webmanifest` | Nome, idioma, endereço inicial, apresentação, ícones e atalhos |
| `frontend/trabalhador-servico.js` | Tela de contingência e cache limitado de recursos públicos |
| `frontend/js/pwa.js` | Registro do trabalhador e opção de instalação |
| `frontend/sem-conexao.html`, `js/sem-conexao.js` | Orientação quando uma navegação falha e botão para tentar novamente |
| `frontend/css/pwa.css` | Apresentação da instalação e da tela sem conexão |
| `frontend/imagens/icone-180.png`, `icone-192.png`, `icone-512.png` | Ícones PNG baseados no símbolo existente, incluindo tela inicial Apple e formato adaptável |
| Páginas HTML | Metadados do aplicativo e carregamento do módulo comum |
| `frontend/servidor.js`, `preparar-publicacao.js`, `vercel.json` | Tipos de conteúdo, arquivos públicos e cabeçalhos necessários |

Não foram instaladas dependências. O código usa ES Modules, Web App Manifest, Service Worker e Cache API nativos.

## Instalar

Depois de publicar por HTTPS:

- **Chrome ou Edge:** abra o site, use **Instalar PrimeCut** ao final da página quando o navegador oferecer a instalação, ou a opção de instalar no próprio navegador.
- **Android:** use a opção de instalação disponibilizada pelo navegador compatível.
- **iPhone ou iPad:** abra o site no Safari, toque em Compartilhar e escolha **Adicionar à Tela de Início**. O botão do site apresenta essa orientação, sem simular um convite nativo.

O convite depende do navegador e de seus critérios. O botão não força uma instalação e deixa de aparecer no modo instalado. Um convite nativo recusado ou consumido depende de um novo evento do navegador para ser oferecido novamente.

Consulte [Critérios de instalação](https://web.dev/articles/install-criteria) e [Instalação de PWAs](https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps/Guides/Making_PWAs_installable).

## Conexão e privacidade

As páginas usam a rede. Quando a navegação falha por falta de conexão, o trabalhador apresenta uma tela genérica, com opção de tentar novamente no endereço original. Respostas HTTP como 401 e 404 são preservadas, sem serem substituídas por conteúdo antigo.

O cache `primecut-estatico-v1` contém somente oito recursos fixos: a página sem conexão, dois arquivos CSS, seu JavaScript, o símbolo SVG e os três ícones PNG. Esses arquivos não contêm informações de clientes ou usuários. Recursos desse conjunto consultam a rede primeiro e podem usar a cópia local quando a rede falha.

O trabalhador não intercepta a API, métodos diferentes de GET, requisições com cabeçalho Authorization ou outros domínios. Também não guarda recursos com parâmetros na URL. Páginas do painel, formulários de login e respostas da API não entram no cache do PWA. Sessões continuam usando o armazenamento já escolhido no login, sem mudanças nesta funcionalidade.

Consultar dados, confirmar reservas e salvar alterações exige conexão com a API. Não existe fila de gravações ou reenvio automático quando a rede volta. Se uma requisição foi interrompida depois de chegar ao servidor, confira o resultado no painel antes de reenviar.

Referência: [Service Workers](https://developer.mozilla.org/en-US/docs/Web/API/Service_Worker_API/Using_Service_Workers).

## Atualizações

O navegador registra o trabalhador como módulo, com escopo `/` e `updateViaCache: "none"`. O arquivo do trabalhador é servido com `Cache-Control: no-cache`; a Vercel também impede cache desse arquivo na CDN.

Uma versão nova aguarda o encerramento das abas que usam a anterior. Não há recarga forçada ou ativação imediata que interrompa um formulário. Ao alterar os recursos de contingência em uma nova versão, atualize o sufixo de `nomeCache` no trabalhador. Na ativação, ele remove somente caches antigos cujo nome começa com `primecut-estatico-`.

## Executar e verificar

Na raiz do projeto:

```powershell
cd frontend
npm.cmd run dev
```

Abra `http://localhost:5500`. O contexto `localhost` é aceito para desenvolvimento; em um domínio público, use HTTPS. O manifesto e a tela sem conexão podem ser verificados sem banco. As funcionalidades de gestão continuam dependendo do back-end normal.

No Chrome ou Edge:

1. Em **DevTools → Application → Manifest**, confira nome, ícones, escopo e endereço inicial.
2. Em **Service Workers**, confirme o registro de `/trabalhador-servico.js` no escopo `/`.
3. Aguarde a instalação do trabalhador e confira em **Cache Storage** os oito recursos públicos.
4. Ative **Offline** nas ferramentas e navegue para uma página do painel. Confira a tela de conexão e seus botões.
5. Restaure a rede e clique em **Tentar novamente** para carregar o endereço original.
6. Confira que chamadas `/api/v1` e páginas privadas não aparecem no Cache Storage.
7. Instale pelo navegador e confira a abertura em janela própria, o login e os atalhos conforme as permissões da conta.
8. Em um iPhone ou iPad real, confira o ícone e a abertura pela tela inicial.

Para conferir a saída da Vercel:

```powershell
npm.cmd run preparar:publicacao
```

O manifesto e o trabalhador são as únicas exceções JavaScript/manifesto na raiz da saída. Servidor local, preparador, arquivos de ambiente e configurações permanecem fora dos arquivos servidos.

## Verificação em 21/12/2026

- Sintaxe válida em 33 arquivos JavaScript do front-end.
- 10 verificações nativas de HTTP, publicação e comportamento do trabalhador com eventos e Cache API simulados, todas aprovadas.
- 7 verificações do módulo de instalação com DOM e eventos simulados, todas aprovadas.
- 65 arquivos públicos conferidos, 22 páginas com metadados e 277 referências HTML locais existentes.
- Tipos de conteúdo e dimensões PNG reais de 180, 192 e 512 pixels conferidos.
- Nenhuma operação de banco foi executada. Não foram recriadas pastas de testes nem instaladas bibliotecas.

Essas verificações não substituem uma instalação em navegador real. O acesso ao navegador retornou `The browser access host is unavailable`; instalação real, revisão visual e uso em dispositivos continuam pendentes. Esta alteração não publica o projeto nem configura a hospedagem da API ou do MySQL.
