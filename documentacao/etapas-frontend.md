# Etapas do front-end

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
