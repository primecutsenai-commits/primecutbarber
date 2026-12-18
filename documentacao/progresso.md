# Progresso do PrimeCut

## Back-end 1.0.0 — implementado e testado

| Módulo | Situação |
| --- | --- |
| Servidor Express, ambiente e ES Modules | Concluído |
| Sequelize, MySQL e três migrações versionadas | Concluído |
| Modelos, relacionamentos e integridade entre empresas | Concluído |
| Cadastro de barbearia, proprietário e usuários | Concluído |
| Login JWT, permissões, perfil, senha e recuperação temporária | Concluído |
| Clientes, profissionais, serviços e desativação | Concluído |
| Horários, intervalos, bloqueios e folgas | Concluído |
| Disponibilidade e agendamento privado/público | Concluído |
| Proteção concorrente, transições e preços históricos | Concluído |
| Pagamentos, estornos, despesas e comissões | Concluído |
| Dashboard, ocupação e relatórios | Concluído |
| Planos, assinaturas e administração da plataforma | Concluído |
| Revisão de segurança e documentação | Concluído |

## Validação da versão

- 57 arquivos JavaScript com sintaxe válida.
- 28 testes locais aprovados.
- 48 testes de integração aprovados no MySQL separado.
- Nenhum teste ignorado ou falhando nessa verificação.
- Auditoria npm sem vulnerabilidades reportadas.
- Inicialização real pela raiz: saúde HTTP 200, planos HTTP 200 e recurso privado sem token HTTP 401.
- Encerramento controlado de HTTP e MySQL confirmado.
- Migrações aplicadas no banco principal e no banco de testes, sem sincronização automática.

O comando reproduzível é `npm.cmd run test:completo`, executado em `backend/`. Os testes de integração escrevem somente em banco dedicado. Os resultados não significam publicação ou configuração de um provedor de e-mail.

## Histórico

As funcionalidades foram desenvolvidas e registradas por etapas. O histórico detalhado de decisões e verificações está em [Etapas do back-end](etapas-backend.md). Consulte os commits com `git log --oneline`.

## Próximas etapas

1. Desenvolver o front-end em HTML, CSS e JavaScript puro, conforme o AGENTS.md.
2. Configurar domínio, HTTPS, origens e transporte real de recuperação quando houver publicação.
3. Manter os commits sincronizados com o remoto `origin`: `https://github.com/primecutsenai-commits/primecutbarber.git`.
4. Avaliar gateway ou cobrança recorrente apenas se forem solicitados posteriormente.

Nenhum front-end ou gateway foi implementado nesta etapa. As credenciais locais e a caixa de recuperação permanecem fora do Git.
