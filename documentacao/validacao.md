# Histórico de validação e roteiro atual

Os resultados automáticos abaixo pertencem à execução de 19/12/2026, anterior à remoção das suítes. Por solicitação do usuário, os arquivos e comandos de testes foram retirados. Os resultados históricos não representam uma suíte disponível na versão atual.

## Resultados automáticos

| Verificação | Resultado |
| --- | --- |
| Sintaxe do back-end | 60 arquivos JavaScript válidos |
| Testes locais do back-end | 28 aprovados |
| Integração do back-end no MySQL separado | 49 aprovados |
| Sintaxe do front-end | 44 arquivos JavaScript válidos |
| Testes locais do front-end | 21 aprovados |
| Integração Fetch/proxy/API/MySQL do front-end | 34 aprovados |
| Demonstração no banco local | Seis logins e 58 verificações HTTP aprovados |
| Repetição da criação da demonstração | Sem duplicação ou redefinição dos cadastros |
| Proteção do arquivo de acessos | Ignorado pelo Git; fora das pastas públicas |

Total: **132 testes automatizados aprovados**, sem falhas, cancelamentos ou testes ignorados. As 58 verificações HTTP da demonstração são adicionais e não entram nesse total.

## Verificações atuais

Após a remoção: 43 arquivos JavaScript do back-end e 29 do front-end com sintaxe válida. Doze verificações HTTP confirmaram saúde, catálogo de planos, páginas e os seis logins demonstrativos. A antiga opção `--teste` da migração foi recusada antes de conectar ao banco. Nenhuma suíte foi recriada ou executada nesta etapa.

Em `backend/`, execute `npm.cmd run verificar` para conferir a sintaxe do código e das migrações. Para o front-end, utilize `node --check` nos arquivos JavaScript. Com os servidores ligados, consulte `/api/v1/saude` e siga o roteiro em [Front-end](frontend.md). Nenhum banco local foi removido com as suítes.

## O que foi exercitado

- Autenticação, permissões, isolamento multiempresa e revogação de sessões.
- Cadastros, horários, pausas, bloqueios, concorrência pela vaga e transições de atendimento.
- Pagamentos, reenvio idempotente, estornos, despesas, comissões e conciliação de relatórios.
- Consulta e cancelamento da assinatura conforme perfil.
- Criação e edição de planos, troca e vigência de assinatura, suspensão e ativação de empresas.
- Catálogo público, profissionais habilitados, disponibilidade, múltiplos serviços e valores históricos.
- Reserva pública sem conta, confirmação com código próprio e cancelamento que libera a vaga.
- Recursos HTML/CSS/JS servidos, importações locais e bloqueio de arquivos internos.
- Senhas individuais da demonstração, recusa em produção e execução repetida sem sobrescrita.

O teste HTTP no banco local iniciou servidores temporários, leu o arquivo privado de acessos e verificou os seis logins e suas consultas permitidas. Nenhuma senha foi impressa. Os servidores dessa verificação foram encerrados.

## Revisão visual e de acessibilidade

A revisão de código acrescentou nome e descrição acessíveis aos diálogos de confirmação. Foram preservados rótulos associados, identificadores únicos, estados de carregamento e erro, HTML semântico, foco visível, layout responsivo e respeito à redução de movimento. A sintaxe e os recursos publicados foram verificados automaticamente.

**A interação no navegador e a revisão visual completa não foram concluídas nesta execução.** Duas tentativas de acesso retornaram `The browser access host is unavailable`; a conexão nativa também estava indisponível. Os testes Fetch não executam o DOM e não comprovam aparência, foco ou interação dos formulários.

O Figma também não ficou acessível. Não foi afirmada reprodução da referência. Para comparar o layout, é necessário acesso ao arquivo ou imagens de referência.

Quando a conexão do navegador estiver disponível, revisar:

1. Landing page, cadastro, login, recuperação e redefinição.
2. Todas as páginas do painel como proprietário e gerente; restrições de recepção e barbeiro.
3. Assinatura: consulta e confirmação do cancelamento em empresa descartável.
4. Administração: empresas, filtros, paginação, planos, vigência e ativação em cadastros descartáveis.
5. Fluxo público: múltiplos serviços, profissionais, ausência de vagas, revisão, confirmação, recarga e cancelamento.
6. Teclado: Tab, Shift+Tab, Enter e Escape, retorno de foco e leitura dos diálogos.
7. Larguras de celular, tablet e computador; zoom de 200%; tabelas e menu móvel.
8. Console do navegador, erros de rede e conexões lentas.

## Fora desta execução

Não houve publicação, configuração de domínio, cobrança externa ou push ao GitHub. A preparação operacional para produção permanece uma etapa posterior.
