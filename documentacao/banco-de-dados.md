# Banco de dados

O banco ainda não foi implementado. Esta versão funciona sem MySQL e não persiste dados.

A próxima funcionalidade configurará Sequelize e MySQL com o driver MySQL2, variáveis de ambiente validadas e instruções de instalação. As alterações de esquema serão feitas por migrações versionadas.

Os modelos deverão garantir isolamento por barbearia, integridade referencial e valores monetários em DECIMAL. Os testes que precisarem de persistência utilizarão um banco separado, nunca produção.
