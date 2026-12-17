# Progresso do PrimeCut

## Primeira funcionalidade — servidor inicial

### Implementado

- Estrutura inicial criada apenas com arquivos necessários.
- API Express com ES Modules e rota `GET /api/v1/saude`.
- Dotenv, porta padrão e validação da variável `PORTA`.
- Scripts de execução, desenvolvimento com Nodemon e testes nativos.
- Respostas JSON para rota inexistente, corpo inválido e limite excedido.
- `.gitignore`, exemplo de ambiente e documentação inicial.
- Repositório Git local com branch `main`.

### Verificação

- Oito testes automatizados passaram: configuração padrão, portas válidas e inválidas, saúde da API, rota inexistente, método não registrado, JSON inválido e corpo acima do limite.
- Inicialização real executada a partir da raiz com porta configurada: HTTP `200` e JSON esperado.
- Reinício automático do Nodemon após alteração de arquivo monitorado: confirmado com nova resposta HTTP `200`.
- Inicialização com porta inválida: encerrada com código `1` e mensagem de validação.
- Auditoria da instalação final: nenhuma vulnerabilidade reportada, após fixar o Nodemon em `3.1.11`.

## Segunda funcionalidade — Sequelize e MySQL (0.2.0)

### Implementado

- Sequelize 6 e MySQL2 instalados.
- Validação das variáveis de conexão e do banco separado de testes.
- Instância Sequelize com pool de até cinco conexões, UTC e `utf8mb4`.
- Autenticação obrigatória antes da escuta HTTP, com mensagens sem detalhes do driver.
- Encerramento HTTP e liberação das conexões em SIGINT/SIGTERM e em falhas de inicialização.
- Comando de integração `npm run test:banco`, com consulta somente de leitura.
- Exemplo de ambiente e instruções de preparação do banco atualizados.

### Verificação

- 19 testes locais passaram, sem acessar banco de dados: validação de ambiente, proteção do banco de testes, HTTP, ordem de inicialização, falha de autenticação, porta ocupada, restrição da recuperação de chave ao loopback, certificado CA inacessível e compatibilidade UUID do Sequelize.
- Auditoria após atualização da dependência transitiva uuid: nenhuma vulnerabilidade reportada.
- MySQL80 foi encontrado ativo na porta local 3306.
- Integração real passou: autenticação no banco separado, consulta de leitura com confirmação do banco ativo e resposta HTTP `200` da API.
- Banco separado de testes criado vazio após identificar sua ausência, sem alterar tabelas ou dados do principal.
- Inicialização real pela raiz com o banco principal e resposta HTTP `200`: confirmada.
- Credenciais configuradas apenas em `backend/.env`, ignorado pelo Git. O exemplo permanece sem senha.
- Autenticação RSA local configurada explicitamente no `.env`, restrita ao loopback. TLS com CA confiável disponível para conexões de rede.

## Situação

- Primeira funcionalidade concluída e testada. Os identificadores dos commits podem ser consultados com `git log --oneline`.
- Segunda funcionalidade concluída e testada. Consulte os commits com `git log --oneline`.

## Pendências

1. Criar migrações, modelos e relacionamentos.
2. Implementar cadastros de barbearias e usuários, autenticação e permissões.
3. Implementar profissionais, clientes, serviços, horários e bloqueios.
4. Implementar disponibilidade e agendamentos com proteção contra concorrência.
5. Implementar financeiro, comissões, dashboard, planos e assinaturas.
6. Concluir testes e revisão de segurança do back-end.
7. Desenvolver o front-end após concluir o back-end.

O usuário informou que ainda não existe repositório no GitHub. Sua criação e o envio dos commits estão pendentes.

As migrações e os modelos ainda não foram iniciados.
