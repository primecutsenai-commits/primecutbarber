# Front-end — página comercial e acesso

## Escopo concluído

- Página comercial com funcionalidades, demonstração identificada como ilustrativa, perguntas frequentes e planos carregados da API.
- Cadastro de barbearia e proprietário, escolha de plano, sugestão de slug e validação de confirmação de senha.
- Login com sessão temporária ou persistente por escolha explícita.
- Solicitação de recuperação e redefinição com código temporário, validação de senha e mensagem de conclusão.
- Entrada protegida “Minha conta”, consultando perfil e barbearia reais, com saída e tratamento de sessão inválida.
- Estados de carregamento, falha, nova tentativa de planos e mensagens de sucesso, sem bibliotecas adicionais.

O dashboard e os módulos de gestão ainda não foram implementados no front-end. A página de conta também atende o administrador da plataforma, mostrando seu perfil sem consultar uma barbearia inexistente.

## Arquivos

| Arquivos | Responsabilidade |
| --- | --- |
| `frontend/index.html`, `css/landing.css`, `js/principal.js` | Página comercial e planos |
| `frontend/login.html`, `cadastro.html`, `recuperar-senha.html`, `redefinir-senha.html` | Formulários de acesso |
| `frontend/css/acesso.css`, `js/autenticacao.js` | Apresentação e envio dos formulários |
| `frontend/js/api.js` | Fetch, armazenamento da sessão e erros |
| `frontend/js/interface.js`, `css/global.css`, `imagens/` | Elementos visuais compartilhados |
| `frontend/painel/index.html`, `css/painel.css`, `js/painel.js` | Consulta da conta autenticada e saída |
| `frontend/servidor.js`, `package.json` | Execução local e proxy da API |
| `frontend/testes/` | Testes locais e integração real |
| `backend/testes/apoio/contexto.js` | Expõe o endereço temporário para a integração do proxy |

## Executar e testar

Inicie o back-end com `npm.cmd run dev` em `backend/` e o front-end com o mesmo comando em `frontend/`. Abra `http://localhost:5500`. Não há pacotes para instalar no front-end.

Em `frontend/`:

```powershell
npm.cmd test
npm.cmd run test:banco
```

O primeiro comando executa 12 testes de armazenamento de sessão, erros, requisições, recursos públicos e proxy. O segundo executa cinco testes com o cliente Fetch, API e MySQL reais: cadastro, login, consulta da conta, recuperação, redefinição, uso único do código e saída. A integração exige as dependências do back-end e `BANCO_TESTE_NOME` separado, terminado em `_teste`. Os servidores temporários e os dados criados são encerrados e removidos no final. Não são enviados e-mails reais.

## Roteiro manual

1. Abra a página inicial e confirme que os planos correspondem ao catálogo da API.
2. Crie uma conta com um e-mail de teste exclusivo. Confirme que senhas diferentes impedem o envio.
3. Confira nome, e-mail, perfil e barbearia em “Minha conta”.
4. Saia e use o botão Voltar do navegador: os dados da conta devem permanecer ocultos e o login deve reaparecer.
5. Entre novamente, teste “Mostrar senha” e a escolha “Manter conectado”. A expiração do token continua sendo determinada pela API.
6. Solicite recuperação. Em desenvolvimento, consulte o arquivo do destinatário em `backend/.dados/recuperacao/` e cole o código na tela de redefinição. Confirme a nova senha e tente reutilizar o código; a segunda utilização deve falhar.
7. Interrompa a API e confira a mensagem de conexão e as opções de nova tentativa.
8. Revise as telas em celular e a navegação por teclado.

Na verificação de 18/12/2026 passaram os 12 testes locais e os cinco testes de integração do front-end, além dos 28 locais e 48 de integração do back-end. A sintaxe dos nove arquivos JavaScript do front-end foi verificada com `node --check`.

No Chrome, foram confirmados login, consulta da conta, saída e retorno sem sessão pelo histórico. A revisão visual foi interrompida pelo usuário antes de cobrir todas as páginas e tamanhos. Não foi afirmada reprodução do Figma; a comparação com a referência e a revisão completa em dispositivos móveis permanecem pendentes.
