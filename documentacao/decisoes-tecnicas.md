# Decisões técnicas

- JavaScript com ES Modules e extensões `.js` nos imports locais. Código e documentação em português brasileiro.
- Node.js 24 como requisito inicial, alinhado ao ambiente de desenvolvimento utilizado.
- Express para a API, Dotenv para o ambiente e Nodemon apenas em desenvolvimento. A versão `0.2.0` adiciona somente Sequelize e MySQL2, previstos no `AGENTS.md`.
- Nodemon fixado em `3.1.11`, versão indicada pelo relatório do npm para evitar os avisos de segurança da dependência transitiva minimatch presente em `3.1.14`. A versão é registrada no manifesto e no arquivo de lock; atualizações futuras deverão repetir a auditoria e os testes.
- `node:test`, `node:assert` e `fetch` nativo permitem testar sem bibliotecas adicionais.
- Aplicativo separado do servidor para testar HTTP com porta temporária e encerrar a escuta ao final.
- Configurações HTTP e MySQL validadas antes de iniciar HTTP. O `.env` pode ser dispensado quando o sistema fornece todas as variáveis obrigatórias; não sobrescreve variáveis do sistema.
- Respostas de erro em JSON e limite inicial de 16 KB para leitura de JSON.
- Sequelize 6, versão estável documentada, com MySQL2 e uma instância por processo. UTC na sessão e `utf8mb4` para os dados. Nenhuma sincronização automática de esquema.
- Override restrito de `uuid` para `11.1.1` dentro do Sequelize: corrige o aviso [GHSA-w5hq-g745-h8pq](https://github.com/advisories/GHSA-w5hq-g745-h8pq) sem rebaixar o Sequelize para uma versão antiga. Um teste local verifica geração UUIDV1 e UUIDV4, os caminhos utilizados pelo Sequelize. Essa exceção deverá ser revista ao atualizar a biblioteca.
- Testes locais independentes do serviço MySQL; teste real de integração em comando separado, exigindo banco diferente do principal com sufixo `_teste`.
- TLS configurável com certificado CA confiável e verificação habilitada. A recuperação de chave RSA é desabilitada por padrão; uma opção explícita de desenvolvimento é aceita somente para endereços de loopback `127.0.0.1` e `::1`, conforme a mudança de autenticação do MySQL2. A configuração local validada usa essa opção.
- Modelos, migrações, autenticação e front-end serão implementados nas próximas funcionalidades.

Referências oficiais consultadas: [Express](https://expressjs.com/en/starter/installing/), [Dotenv](https://github.com/motdotla/dotenv#readme) e [Nodemon](https://github.com/remy/nodemon#readme).

Conexão: [Sequelize 6](https://sequelize.org/docs/v6/getting-started/), [pool de conexões](https://sequelize.org/docs/v6/other-topics/connection-pool/) e [MySQL2](https://sidorares.github.io/node-mysql2/docs).
