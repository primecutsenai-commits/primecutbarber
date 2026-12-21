# Front-end — página comercial, acesso e painel

## Escopo concluído

- Página comercial com funcionalidades, demonstração identificada como ilustrativa, perguntas frequentes e planos carregados da API.
- Cadastro de barbearia e proprietário, escolha de plano, sugestão de slug e validação de confirmação de senha.
- Login com sessão temporária ou persistente por escolha explícita.
- Solicitação de recuperação e redefinição com código temporário, validação de senha e mensagem de conclusão.
- Entrada protegida “Minha conta”, consultando perfil e barbearia reais, com saída e tratamento de sessão inválida.
- Estados de carregamento, falha, nova tentativa de planos e mensagens de sucesso, sem bibliotecas adicionais.
- Dashboard com indicadores, agenda e gráfico SVG; navegação comum conforme o perfil.
- Clientes, serviços, profissionais, horários, bloqueios e folgas.
- Agenda diária, semanal e mensal, reservas manuais, reagendamento e transições de atendimento.
- Recebimentos, despesas, estornos, comissões e relatórios com exportação CSV.
- Edição do perfil e troca de senha.
- Configurações comerciais e de personalização da barbearia; administração dos usuários pelo proprietário.
- Consulta de assinatura, catálogo de planos e cancelamento pelo proprietário.
- Agendamento público com catálogo, profissionais habilitados, disponibilidade, revisão, confirmação e cancelamento.
- Administração da plataforma: barbearias, ativação, planos e assinaturas.
- PWA com manifesto, ícones, opção de instalação e tela de indisponibilidade, sem cache de dados da API. Instalação em navegador real ainda pendente; consulte [PWA](pwa.md).

O administrador da plataforma entra em `painel/plataforma.html`, com menu próprio e acesso ao perfil. A demonstração local inclui todos os perfis e uma barbearia fictícia; consulte [Demonstração](demonstracao.md). Os detalhes dos módulos estão em [Etapas do front-end](etapas-frontend.md). A revisão visual completa depende de uma conexão de navegador disponível, conforme [Validação](validacao.md).

## Arquivos

| Arquivos | Responsabilidade |
| --- | --- |
| `frontend/index.html`, `css/landing.css`, `js/principal.js` | Página comercial e planos |
| `frontend/login.html`, `cadastro.html`, `recuperar-senha.html`, `redefinir-senha.html` | Formulários de acesso |
| `frontend/css/acesso.css`, `js/autenticacao.js` | Apresentação e envio dos formulários |
| `frontend/js/api.js` | Fetch, armazenamento da sessão e erros |
| `frontend/js/interface.js`, `css/global.css`, `imagens/` | Elementos visuais compartilhados |
| `frontend/painel/index.html`, `css/painel.css`, `js/painel.js`, `js/componentes.js` | Dashboard, navegação por perfil e componentes compartilhados |
| `frontend/painel/perfil.html`, `js/perfil.js` | Dados da conta e alteração de senha |
| `frontend/painel/configuracoes.html`, `js/configuracoes.js` | Dados da barbearia e usuários da equipe |
| `frontend/painel/assinatura.html`, `js/assinatura.js` | Plano, recursos, vigência e cancelamento |
| `frontend/painel/plataforma.html`, `js/plataforma.js` | Administração da plataforma |
| `frontend/agendamento/`, `css/agendamento.css`, `js/agendamento.js`, `js/confirmacao.js`, `js/publico.js` | Fluxo público, confirmação e código da reserva |
| Demais páginas de `frontend/painel/` e seus módulos em `js/` | Cadastros, agenda e gestão financeira |
| `frontend/servidor.js`, `package.json` | Execução local e proxy da API |

## Executar e verificar

Inicie o back-end com `npm.cmd run dev` em `backend/` e o front-end com o mesmo comando em `frontend/`. Abra `http://localhost:5500`. Não há pacotes para instalar no front-end.

As suítes automatizadas foram removidas por solicitação. Para conferir o código sem executar operações de negócio, utilize `node --check` nos arquivos JavaScript e `npm.cmd run verificar` no back-end. Os resultados anteriores constam no [Histórico de validação](validacao.md).

## Roteiro manual

1. Abra a página inicial e confirme que os planos correspondem ao catálogo da API.
2. Crie uma conta com um e-mail de teste exclusivo. Confirme que senhas diferentes impedem o envio.
3. Confira nome, e-mail e perfil em “Meu perfil” e a barbearia no menu do painel.
4. Saia e use o botão Voltar do navegador: os dados da conta devem permanecer ocultos e o login deve reaparecer.
5. Entre novamente, teste “Mostrar senha” e a escolha “Manter conectado”. A expiração do token continua sendo determinada pela API.
6. Solicite recuperação. Em desenvolvimento, consulte o arquivo do destinatário em `backend/.dados/recuperacao/` e cole o código na tela de redefinição. Confirme a nova senha e tente reutilizar o código; a segunda utilização deve falhar.
7. Interrompa a API e confira a mensagem de conexão e as opções de nova tentativa.
8. Como proprietário, abra `/painel/configuracoes.html`, altere os dados da empresa e recarregue para conferir a persistência. Mudar o identificador público altera o endereço de agendamento.
9. Cadastre uma conta da equipe, edite seu nome e perfil, desative e reative. A edição encerra suas sessões anteriores; contas inativas não conseguem entrar. O e-mail é alterado pela própria conta em “Meu perfil”.
10. Entre como gerente: a tela deve oferecer os dados da empresa, sem administração de usuários. Recepcionistas e barbeiros não podem acessar Configurações.
11. Consulte Minha assinatura; teste cancelamento somente em uma empresa descartável.
12. Entre com o administrador demonstrativo e revise Administração, empresas, planos e assinaturas. Faça mudanças em registros descartáveis.
13. Abra a página pública pelo link em Configurações e conclua uma reserva fictícia. Confira preço, duração, confirmação e cancelamento.
14. Revise as telas em celular e a navegação por teclado.

As verificações anteriores à remoção das suítes estão registradas em [Validação](validacao.md). A interação no navegador não foi concluída nesta sessão por indisponibilidade do host de controle.

No Chrome, foram confirmados login, consulta da conta, saída e retorno sem sessão pelo histórico. A revisão visual foi interrompida pelo usuário antes de cobrir todas as páginas e tamanhos. Não foi afirmada reprodução do Figma; a comparação com a referência e a revisão completa em dispositivos móveis permanecem pendentes.
