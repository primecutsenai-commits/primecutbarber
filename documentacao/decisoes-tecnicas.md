# Decisões técnicas

- JavaScript com ES Modules e extensões `.js` nos imports locais. Código e documentação em português brasileiro.
- Node.js 24 como requisito inicial, alinhado ao ambiente de desenvolvimento utilizado.
- Express para a API, Dotenv para o ambiente e Nodemon apenas em desenvolvimento. Nenhuma outra dependência direta foi adicionada.
- Nodemon fixado em `3.1.11`, versão indicada pelo relatório do npm para evitar os avisos de segurança da dependência transitiva minimatch presente em `3.1.14`. A versão é registrada no manifesto e no arquivo de lock; atualizações futuras deverão repetir a auditoria e os testes.
- `node:test`, `node:assert` e `fetch` nativo permitem testar sem bibliotecas adicionais.
- Aplicativo separado do servidor para testar HTTP com porta temporária e encerrar a escuta ao final.
- Configuração de porta validada antes de iniciar HTTP. O `.env` é opcional nesta etapa e não sobrescreve variáveis do sistema.
- Respostas de erro em JSON e limite inicial de 16 KB para leitura de JSON.
- MySQL, autenticação e front-end serão implementados nas etapas previstas, sem antecipar código sem uso.

Referências oficiais consultadas: [Express](https://expressjs.com/en/starter/installing/), [Dotenv](https://github.com/motdotla/dotenv#readme) e [Nodemon](https://github.com/remy/nodemon#readme).
