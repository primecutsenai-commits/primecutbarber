# Banco de dados e migrações

A versão 1.0.0 utiliza MySQL 8.0.16 ou superior, Sequelize 6 e MySQL2. As tabelas usam InnoDB, `utf8mb4`, integridade referencial e datas UTC com precisão de milissegundos.

## Preparar os bancos

Em uma conexão administrativa do MySQL, crie os bancos que ainda não existirem:

```sql
CREATE DATABASE IF NOT EXISTS primecut
    CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE DATABASE IF NOT EXISTS primecut_teste
    CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
```

Utilize um usuário exclusivo da aplicação. Para criar um novo usuário local, substitua a senha ilustrativa antes de executar e não repita a criação de um usuário existente:

```sql
CREATE USER 'primecut'@'127.0.0.1'
    IDENTIFIED BY 'SUBSTITUA_POR_UMA_SENHA_FORTE';

GRANT SELECT, INSERT, UPDATE, DELETE ON primecut.*
    TO 'primecut'@'127.0.0.1';

GRANT SELECT, INSERT, UPDATE, DELETE ON primecut_teste.*
    TO 'primecut'@'127.0.0.1';
```

Esses privilégios atendem à execução da API. As migrações também precisam criar e alterar tabelas, índices e restrições. Execute-as com uma conta de manutenção autorizada para esses comandos nos bancos do projeto, sem conceder privilégios globais à conta da aplicação. O ambiente do terminal pode fornecer temporariamente as credenciais de manutenção, pois tem prioridade sobre o `.env`.

Os testes de integração aplicam as migrações no banco separado quando necessário e precisam das permissões correspondentes nesse banco. Não forneça credenciais de produção aos testes.

## Migrações versionadas

Na pasta `backend/`:

```powershell
npm.cmd run migrar
npm.cmd run migrar:teste
```

| Migração | Alteração |
| --- | --- |
| `001-estrutura-inicial` | Entidades, índices, vínculos entre empresas, restrições e planos iniciais |
| `002-estornos-financeiros` | Estornos de pagamentos e cancelamentos de despesas |
| `003-precisao-datas` | Datas com precisão de milissegundos |

A tabela `migracoes` registra o nome, o estado e a data de conclusão. Um bloqueio `GET_LOCK` mantido em conexão dedicada impede executores concorrentes. Repetir o comando com o histórico concluído não repete as alterações.

O MySQL faz commit implícito em operações DDL. Por isso, uma execução interrompida permanece `em_andamento`, em vez de indicar sucesso ou tentar desfazer alterações automaticamente. Se isso acontecer:

1. Preserve uma cópia do banco e examine o erro, os privilégios e as alterações já aplicadas.
2. Compare a estrutura com o arquivo da migração.
3. Restaure uma cópia anterior ou conclua explicitamente a alteração faltante, com uma conta de manutenção.
4. Atualize o histórico somente depois de confirmar que toda a migração foi aplicada.

Não apague marcadores ou tabelas para tentar corrigir produção. Não há comando automático de reversão exposto. As funções de reversão presentes nos arquivos removem estrutura e podem perder dados; destinam-se a manutenção controlada de bancos isolados.

A API não usa `sequelize.sync` e não altera o esquema na inicialização. Ela recusa iniciar com migrações ausentes, incompletas ou incompatíveis com a versão.

## Entidades

| Tabela | Finalidade |
| --- | --- |
| `barbearias` | Identificação, slug, contatos, fuso, personalização e ativação |
| `usuarios` | Conta, hash da senha, perfil e versão das sessões |
| `barbeiros` | Profissional, conta opcional, especialidades e percentual de comissão |
| `clientes` | Contatos, observações e ativação |
| `servicos` | Catálogo, preço, duração e ativação |
| `barbeiros_servicos` | Habilitação de profissionais por serviço |
| `horarios_funcionamento` | Períodos semanais da empresa |
| `horarios_profissionais` | Períodos semanais de cada profissional |
| `bloqueios_agenda` | Pausas, folgas e indisponibilidades datadas |
| `agendamentos` | Cliente, profissional, intervalo, estado e totais históricos |
| `agendamentos_servicos` | Nome, preço e duração copiados na reserva |
| `pagamentos` | Recebimentos, chave de idempotência e eventual estorno |
| `despesas` | Saídas de caixa e eventual cancelamento |
| `comissoes` | Comissão única por atendimento e data do repasse |
| `planos` | Mensalidade, limite, funcionalidades e dias de teste |
| `assinaturas` | Plano, período e estado da assinatura da empresa |
| `recuperacoes_senha` | Hash de token temporário, expiração e consumo |
| `migracoes` | Histórico técnico do esquema |

## Integridade

Valores monetários usam DECIMAL(12,2), e percentuais usam DECIMAL(5,2). A aplicação calcula em centavos; o arredondamento da comissão utiliza inteiros. Restrições CHECK rejeitam valores negativos, percentuais inválidos e períodos inconsistentes.

E-mails de usuários e slugs são exclusivos na plataforma. Telefones de clientes são exclusivos dentro da barbearia. Vínculos compostos com `barbeariaId` impedem relacionar registros de empresas diferentes. Exclusões físicas de registros referenciados são restringidas; a API desativa cadastros para preservar o histórico.

## Conexão e TLS

Uma instância Sequelize por processo administra até cinco conexões. O tempo de conexão é de cinco segundos, a aquisição no pool é de dez segundos e conexões ociosas são liberadas após dez segundos.

Para TLS, informe em `BANCO_CERTIFICADO_CA` o caminho absoluto de um certificado CA confiável. A verificação do certificado permanece habilitada.

Para MySQL local confiável em `127.0.0.1` ou `::1`, a opção explícita `BANCO_PERMITIR_CHAVE_LOCAL=true` permite recuperar a chave RSA na autenticação inicial. Ela é desabilitada por padrão e rejeitada para outros hosts. Não cifra todo o tráfego SQL. Em produção, conexões de rede exigem TLS.

Veja as [instruções de autenticação do MySQL2](https://sidorares.github.io/node-mysql2/docs/documentation/authentication-switch).

## Testes de integração

`npm.cmd run test:banco` exige um banco diferente do principal e terminado em `_teste`. Os testes executam migrações, criam registros temporários, exercitam os endpoints e removem esses registros. Não são apenas consultas de leitura. O comando nunca deve apontar para produção ou para um banco com dados importantes.
