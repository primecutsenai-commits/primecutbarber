# Etapas do front-end

## Dashboard e navegação

O painel passa a ter menu lateral, versão compacta para celular e navegação conforme o perfil confirmado pela API. A consulta de conta foi movida para `painel/perfil.html`.

`js/componentes.js` reúne elementos simples de interface: campos, seleções, tabelas, diálogos e paginação. Cada página continua responsável por seus dados e eventos. Não há framework ou dependências novas.

`js/painel.js` consulta `/dashboard`, filtra por período e apresenta indicadores, serviços mais realizados, desempenho, agenda de hoje e próximos atendimentos. O financeiro aparece somente quando retornado pela API. `js/graficos.js` desenha faturamento em SVG, inclusive valores negativos, com uma tabela acessível dos valores.

Verificação: sintaxe JavaScript, testes locais e integração Fetch/API/MySQL. O teste do dashboard cobre uma conta do plano básico, que não recebe o financeiro. Para testar manualmente, entre na conta e abra `/painel/`, altere as datas e consulte “Meu perfil”.
