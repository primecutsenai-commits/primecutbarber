# Arquitetura

O PrimeCut será um monólito modular com API REST e front-end independente. A implementação atual contém apenas a inicialização HTTP.

- `backend/src/aplicativo.js`: configura Express, leitura de JSON, rotas e respostas de erro.
- `backend/src/rotas/saude.js`: disponibiliza a verificação de funcionamento em `/api/v1/saude`.
- `backend/src/configuracoes/ambiente.js`: valida a porta de execução.
- `backend/src/servidor.js`: carrega o `.env` de `backend/`, inicia a escuta HTTP e trata falhas de inicialização.
- `backend/testes/`: testes de configuração e comportamento HTTP.

O aplicativo é exportado sem abrir uma porta. Assim, os testes podem iniciar e encerrar um servidor isolado. O servidor é responsável pela execução real.

Nas próximas funcionalidades, modelos, controladores e rotas seguirão MVC adaptado para API. Não foram criadas pastas vazias nem camadas sem responsabilidade prática.
