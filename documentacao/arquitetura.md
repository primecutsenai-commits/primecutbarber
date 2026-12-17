# Arquitetura

O PrimeCut será um monólito modular com API REST e front-end independente. A versão `0.2.0` contém a inicialização HTTP e a conexão MySQL.

- `backend/src/aplicativo.js`: configura Express, leitura de JSON, rotas e respostas de erro.
- `backend/src/rotas/saude.js`: disponibiliza a verificação de funcionamento em `/api/v1/saude`.
- `backend/src/configuracoes/ambiente.js`: carrega o `.env` de `backend/` e valida as variáveis HTTP, MySQL e de integração.
- `backend/src/configuracoes/banco.js`: cria a instância Sequelize com o driver MySQL2 e um pool limitado a cinco conexões.
- `backend/src/servicos/inicializacao.js`: autentica o banco antes de abrir HTTP e converte falhas em mensagens sem detalhes internos.
- `backend/src/servidor.js`: coordena inicialização e encerramento HTTP/MySQL, inclusive quando a porta está ocupada.
- `backend/testes/`: testes locais de configuração, HTTP e inicialização; `integracao/conexao.js` testa o MySQL separadamente.

O aplicativo é exportado sem abrir uma porta. Assim, os testes podem iniciar e encerrar um servidor isolado. O servidor é responsável pela execução real.

O processo cria uma única instância de Sequelize. Erros de autenticação impedem o início HTTP e liberam o pool. Os sinais SIGINT e SIGTERM encerram a escuta, aguardam as requisições e liberam as conexões. Não há criação automática de esquema nem uso de `sync`.

Nas próximas funcionalidades, modelos, controladores e rotas seguirão MVC adaptado para API. Não foram criadas pastas vazias nem camadas sem responsabilidade prática.
