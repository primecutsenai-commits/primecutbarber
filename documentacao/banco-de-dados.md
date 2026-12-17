# Banco de dados

A versão `0.2.0` configura Sequelize 6 com o driver MySQL2. O MySQL deve estar em execução e os bancos já devem existir. Não há modelos, tabelas de negócio, migrações ou persistência implementados nesta etapa.

## Preparação local

Em uma conexão administrativa no MySQL Workbench ou no cliente MySQL, crie apenas os bancos que ainda não existirem:

```sql
CREATE DATABASE IF NOT EXISTS primecut
    CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE DATABASE IF NOT EXISTS primecut_teste
    CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
```

Se já houver bancos e usuário próprios para o projeto, utilize-os no `.env`. Para criar um novo usuário local, substitua a senha ilustrativa abaixo antes de executar. Não execute o comando de criação se o usuário já existir:

```sql
CREATE USER 'primecut'@'127.0.0.1'
    IDENTIFIED BY 'SUBSTITUA_POR_UMA_SENHA_FORTE';

GRANT SELECT, INSERT, UPDATE, DELETE ON primecut.*
    TO 'primecut'@'127.0.0.1';

GRANT SELECT, INSERT, UPDATE, DELETE ON primecut_teste.*
    TO 'primecut'@'127.0.0.1';
```

Use uma conta exclusiva da aplicação, sem privilégios globais. Os privilégios administrativos necessários às futuras migrações serão tratados nessa funcionalidade.

Copie `backend/.env.exemplo` para `backend/.env` se o arquivo ainda não existir. Preencha host, porta, nomes e credenciais. O `.env` é ignorado pelo Git e sua senha não deve ser enviada pelo chat nem adicionada à documentação.

## Comportamento da conexão

- A autenticação ocorre antes de abrir a porta HTTP.
- O pool tem no máximo cinco conexões por processo e libera conexões ociosas após dez segundos.
- A conexão tem limite de cinco segundos; a aquisição no pool, dez segundos. Não há repetição automática de consulta.
- A sessão usa UTC (`+00:00`) e codificação `utf8mb4`. As regras de fuso da barbearia serão implementadas no agendamento.
- Consultas SQL e erros brutos do driver não são enviados ao console ou à API.
- A inicialização não cria nem altera bancos ou tabelas. Não há uso de `sequelize.sync`.

## Autenticação e TLS

MySQL2 recente bloqueia a busca automática de chave RSA em conexões sem TLS. Isso pode gerar `PUBLIC_KEY_RETRIEVAL_NOT_ALLOWED` na primeira autenticação com `caching_sha2_password`.

Para um servidor com TLS, configure `BANCO_CERTIFICADO_CA` com o caminho absoluto do certificado CA obtido de uma fonte confiável. A verificação do certificado permanece habilitada.

Somente para o serviço local confiável, configure `BANCO_HOST=127.0.0.1` ou `::1` e `BANCO_PERMITIR_CHAVE_LOCAL=true` no `.env`. Essa opção autoriza buscar a chave RSA usada para proteger a senha na autenticação; não cifra todo o tráfego SQL. Por padrão ela está desabilitada e a aplicação rejeita sua ativação para outros hosts. Para conexões de rede, use TLS.

Essa configuração segue as [instruções oficiais de autenticação do MySQL2](https://sidorares.github.io/node-mysql2/docs/documentation/authentication-switch).

## Integração

A partir de `backend/`:

```powershell
npm.cmd run test:banco
```

O comando exige `BANCO_TESTE_NOME` diferente do banco principal e terminado em `_teste`. Autentica no MySQL, inicia a API em uma porta temporária, verifica `SELECT DATABASE(), 1` e consulta a rota de saúde HTTP, sem modificar dados. Ao terminar, encerra HTTP e as conexões MySQL. Se as credenciais ou o banco não estiverem disponíveis, o teste falha explicitamente.

`npm.cmd test` executa os testes locais sem acessar MySQL. Os testes de inicialização simulam somente a resposta da autenticação; não substituem o comando de integração real.

Os modelos deverão garantir isolamento por barbearia, integridade referencial e valores monetários em DECIMAL. Os testes que precisarem de persistência utilizarão um banco separado, nunca produção.
