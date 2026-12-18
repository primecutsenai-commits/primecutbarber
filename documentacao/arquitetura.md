# Arquitetura

O PrimeCut é um monólito modular: uma API REST Express utiliza Sequelize e MySQL. O front-end independente consome a API por Fetch, sem compartilhar código de interface com o servidor.

## Responsabilidades

| Pasta ou arquivo | Responsabilidade |
| --- | --- |
| `src/aplicativo.js` | Criar Express, configurar HTTP/CORS, montar rotas e tratar erros |
| `src/servidor.js` | Carregar ambiente, criar banco/modelos, verificar esquema, iniciar e encerrar |
| `src/configuracoes/` | Validar ambiente, segurança e opções do MySQL |
| `src/modelos/` | Definir atributos e relacionamentos das entidades |
| `src/rotas/` | Declarar caminhos, métodos e permissões |
| `src/controladores/` | Validar entradas e produzir respostas HTTP |
| `src/intermediarios/` | Autenticar, autorizar e limitar requisições |
| `src/servicos/` | Coordenar regras transacionais, agenda, relatórios e recuperação |
| `src/utilitarios/` | Validar valores e tratar datas, dinheiro e erros |
| `src/comandos/` | Executar migrações, criar administrador e verificar sintaxe |
| `migracoes/` | Registrar alterações imutáveis do esquema |
| `testes/` | Testes locais e integração em banco separado |

As definições dos modelos ficam centralizadas e os relacionamentos são configurados depois que todos foram criados, evitando importações circulares. As migrações possuem cópias independentes do esquema e não importam modelos atuais.

## Fluxo de uma reserva

```mermaid
flowchart LR
    A[Requisição] --> B[Validação e autorização]
    B --> C[Transação MySQL]
    C --> D[Bloquear empresa]
    D --> E[Validar assinatura e disponibilidade]
    E --> F[Gravar reserva e itens históricos]
    F --> G[Commit e resposta]
```

A identidade da empresa vem do usuário autenticado. No fluxo público, o slug localiza uma empresa ativa e o serviço volta a verificá-la sob bloqueio. A chave composta de cada vínculo reforça no banco o isolamento que a API aplica nas consultas.

O bloqueio da empresa serializa alterações de agenda e cotas dessa barbearia. As empresas continuam independentes. Essa escolha simplifica a prevenção de conflitos concorrentes, com menor paralelismo dentro de uma mesma empresa.

## HTTP e execução

`criarAplicativo(contexto)` recebe banco, modelos e segurança. A instância sem contexto atende apenas saúde, permitindo testar HTTP sem banco. A execução real monta todos os módulos.

A inicialização valida ambiente, autentica no MySQL e confere se as três migrações desta versão foram concluídas. Só então a porta HTTP é aberta. SIGINT e SIGTERM encerram a escuta, aguardam as requisições e liberam o pool; conexões HTTP restantes são encerradas após trinta segundos.

A rota de saúde verifica resposta HTTP. Ela não consulta o banco a cada chamada nem substitui monitoramento de disponibilidade contínua do MySQL.

## Testes

Testes locais cobrem validação, dinheiro, datas, segurança e inicialização. A integração sobe uma API real em uma porta temporária e utiliza o MySQL separado. O transporte de recuperação é substituído por uma função em memória, sem enviar mensagens.

Os testes criam empresas com identificadores aleatórios e removem somente seus próprios registros, respeitando as chaves estrangeiras. O teste do esquema também utiliza rollback para os registros temporários.

## Interface e acesso

As páginas HTML carregam CSS e módulos JavaScript nativos. `frontend/js/api.js` centraliza Fetch, o token de sessão e os erros HTTP; `autenticacao.js` conecta os quatro formulários aos endpoints existentes. `principal.js` carrega os planos reais na página comercial. `painel.js` consulta o perfil na API antes de mostrar a conta, sem confiar no perfil armazenado no navegador para conceder acesso.

O servidor `frontend/servidor.js` usa apenas HTTP, HTTPS e arquivos do Node.js. Em desenvolvimento, publica uma lista restrita de recursos e encaminha `/api/v1` à API local. Nenhuma regra de negócio ou conexão com MySQL é executada por ele. Sua configuração não é um servidor de produção.

A integração do front-end reutiliza o contexto MySQL de testes do back-end e seu endereço temporário. Ela exercita o mesmo cliente Fetch das telas passando pelo proxy, com entrega de recuperação em memória. Testes locais cobrem armazenamento, expiração, erros e restrição de arquivos públicos.
