# Etapas do front-end

Este arquivo registra o histórico do desenvolvimento. As suítes automatizadas mencionadas abaixo foram removidas por solicitação; os caminhos e comandos antigos de testes não fazem parte da versão atual. Consulte o README para os comandos disponíveis.

## Revisão de acessibilidade das confirmações

O diálogo compartilhado de confirmação associa título e descrição por `aria-labelledby` e `aria-describedby`, para que tecnologias assistivas identifiquem a ação antes dos botões. Foram mantidos os diálogos nativos, o fechamento por teclado e os identificadores únicos. A sintaxe e os testes locais passaram; a revisão visual e com leitor de tela depende de uma sessão de navegador disponível.

## Administração da plataforma

`painel/plataforma.html` e `js/plataforma.js` oferecem pesquisa e paginação de barbearias, detalhes, ativação, troca de plano, situação e vigência da assinatura, além de criação, edição e disponibilidade dos planos. As datas são interpretadas no fuso da empresa. O login do administrador segue para essa página e seu menu oferece somente Administração e Meu perfil. O servidor continua sendo responsável por permissões, limites e datas válidas.

Quatro testes de integração Fetch/API verificam gestão de empresas, valores e recursos de planos, assinaturas com planos antigos inativos, suspensão, isolamento dos cadastros privados e revogação de sessões após desativar uma empresa. As ações não enviam cobranças externas.

## Agendamento público

`agendamento/index.html` apresenta a empresa, expediente, catálogo e profissionais habilitados. O formulário consulta a disponibilidade real, invalida escolhas antigas, exibe preço e duração calculados pela API e pede revisão antes de gravar. `agendamento/confirmacao.html` consulta e cancela a reserva usando seu código específico, guardado somente na sessão da aba e ausente da URL. Uma falha ao guardar a confirmação nunca reabre o formulário já gravado. Configurações oferece o link público atualizado após mudar o slug.

Há cinco testes de integração para catálogo, profissionais, intervalos, concorrência pela vaga, proteção da confirmação, valores históricos e cancelamento. Um teste local verifica armazenamento mínimo e rejeição de conteúdo inválido. Reagendamentos públicos podem ser tratados pela equipe no painel; a API também oferece sua rota específica.

## Minha assinatura

`painel/assinatura.html` e `js/assinatura.js` consultam assinatura e catálogo reais. Mostram mensalidade, recursos, limite de profissionais, início, vencimento e teste. Somente o proprietário pode cancelar, após confirmação que explica o bloqueio de novas operações. O gerente pode consultar. A integração verifica as duas permissões e o bloqueio de escrita após cancelar. Não há cobrança externa.

## Dashboard e navegação

O painel passa a ter menu lateral, versão compacta para celular e navegação conforme o perfil confirmado pela API. A consulta de conta foi movida para `painel/perfil.html`.

`js/componentes.js` reúne elementos simples de interface: campos, seleções, tabelas, diálogos e paginação. Cada página continua responsável por seus dados e eventos. Não há framework ou dependências novas.

`js/painel.js` consulta `/dashboard`, filtra por período e apresenta indicadores, serviços mais realizados, desempenho, agenda de hoje e próximos atendimentos. O financeiro aparece somente quando retornado pela API. `js/graficos.js` desenha faturamento em SVG, inclusive valores negativos, com uma tabela acessível dos valores.

Verificação: sintaxe JavaScript, testes locais e integração Fetch/API/MySQL. O teste do dashboard cobre uma conta do plano básico, que não recebe o financeiro. Para testar manualmente, entre na conta e abra `/painel/`, altere as datas e consulte “Meu perfil”.

## Clientes

`painel/clientes.html` e `js/clientes.js` permitem pesquisar, paginar, cadastrar, editar, desativar e reativar clientes. O histórico apresenta frequência, última visita e reservas paginadas. O acesso é restrito aos perfis de atendimento; a API valida novamente as permissões e a empresa.

O teste de integração exercita cadastro, busca, edição, desativação e histórico com o mesmo cliente Fetch usado pela tela, em banco separado. O apoio em `testes/apoio/contexto.js` inicia o proxy e remove os dados de teste ao encerrar.

## Serviços

`painel/servicos.html` e `js/servicos.js` apresentam catálogo, pesquisa, paginação e filtro de disponibilidade. Proprietário e gerente cadastram, editam, desativam e reativam serviços com preço decimal e duração entre 5 e 720 minutos. Os demais perfis consultam os dados. A integração verifica preço, duração inválida e mudança de ativação.

## Profissionais

`painel/barbeiros.html` e `js/barbeiros.js` oferecem cadastro, edição, foto por URL HTTPS, especialidades, percentual de comissão, serviços habilitados, desativação e histórico paginado. O proprietário pode vincular uma conta de barbeiro; o gerente preserva o vínculo existente. O barbeiro consulta somente seus próprios registros, conforme a API. A integração verifica habilitações, comissão e preservação do histórico.

## Disponibilidade

`painel/disponibilidade.html` e `js/disponibilidade.js` permitem consultar e substituir a semana da empresa ou de um profissional, com múltiplos períodos por dia e intervalos entre eles. A gestão cria bloqueios por período e folgas de dia inteiro e pode removê-los. Os horários são convertidos para UTC usando o fuso da empresa por `js/datas.js`, que rejeita datas impossíveis e horas inexistentes ou repetidas.

A integração verifica expediente, horários individuais, restrição ao expediente e vagas antes e depois de remover um bloqueio. Os testes locais verificam fusos e transições de horário de verão, além dos limites de semanas e meses do calendário.

## Agenda e agendamentos

`painel/agenda.html` oferece calendário diário, semanal e mensal; `painel/agendamentos.html` apresenta listagem paginada por período, profissional e situação. `js/agenda.js` reúne essas consultas e os detalhes de cada reserva. Ações são apresentadas conforme perfil, status e horário; a API continua validando todas as transições.

`js/reserva-manual.js` permite pesquisar um cliente, escolher serviços, profissional e data e consultar vagas. Mudanças nesses campos invalidam a seleção anterior. Totais e duração vêm da API. O mesmo formulário reagenda utilizando a consulta específica que preserva os itens históricos.

Os testes cobrem concorrência pela mesma vaga, formato das relações usadas pelas tabelas, orçamento histórico, liberação de horário, confirmação, bloqueio de início futuro, cancelamento, início e conclusão. A passagem do tempo é simulada somente nos registros do banco de testes. O gráfico de dashboard agora oferece links para abrir os detalhes das reservas.

## Financeiro

`painel/financeiro.html` e `js/financeiro.js` oferecem recebimentos e histórico por período e reserva. Gestão com recurso financeiro no plano consulta caixa, ticket, lucro, faturamento diário/semanal/mensal, despesas e estornos. Recepcionistas registram e consultam recebimentos, sem resumo gerencial ou estornos.

`js/recebimentos.js` guarda a operação pendente em sessão, por conta e empresa. Se a conexão falhar após gravar, o reenvio conserva a chave de idempotência, inclusive ao reabrir o formulário. O teste simula uma resposta perdida depois da gravação real e verifica um único pagamento. Também cobre saldo, estornos, despesas canceladas e conciliação do caixa. Não há gateway nem cobrança externa.

## Comissões

`painel/comissoes.html` e `js/comissoes.js` filtram comissões por período, profissional e situação. O barbeiro consulta somente as suas; a gestão pode registrar repasses já realizados. A confirmação explica que não há transferência de dinheiro. A integração verifica comissão histórica, repasse idempotente e seu efeito no lucro operacional.

## Relatórios

`painel/relatorios.html` e `js/relatorios.js` consultam caixa e agenda por período, exibem serviços e desempenho dos profissionais e geram três exportações CSV. O acesso exige gestão e o recurso de relatórios do plano. `js/exportacao.js` preserva acentos e aspas e impede interpretação de campos como fórmulas. Testes cobrem essa proteção e conciliação dos indicadores com a API real.

## Perfil

`js/perfil.js` permite alterar nome e e-mail e trocar senha. A mudança de e-mail exige senha atual; a troca de senha encerra as sessões. Uma senha atual incorreta não provoca saída automática do formulário. `js/validacoes.js` compartilha a confirmação e o limite de 72 bytes com cadastro e recuperação. Há testes locais de validação e integração de atualização e revogação da sessão.

## Configurações

`painel/configuracoes.html` e `js/configuracoes.js` editam dados comerciais, contatos, slug, logotipo HTTPS, descrição, fuso, cor pública e intervalo da agenda. O proprietário também cadastra usuários, altera os perfis permitidos e desativa ou reativa contas. O gerente acessa somente a configuração da empresa. A integração cobre os campos da tela e impede mudança do proprietário pela rota de usuários.

A tela explica o efeito da mudança de slug e do encerramento das sessões da equipe. O e-mail é alterado pela própria conta no perfil. Há estado de carregamento e orientação de nova tentativa para a consulta de usuários. A integração também verifica persistência após nova consulta, valores inválidos, login de conta inativa, reativação, revogação de token após edição, permissões de gerente e recepcionista e isolamento de outra empresa.
