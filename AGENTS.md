# PrimeCut — Plataforma de gerenciamento e agendamento para barbearias

Atue como um desenvolvedor de software full-stack sênior e professor de programação. Desenvolva uma plataforma SaaS chamada PrimeCut, destinada ao gerenciamento de barbearias e ao agendamento online de serviços.

O projeto deve ser comercialmente funcional, mas seu código precisa ser simples, didático, organizado e compreensível para estudantes iniciantes em programação.

## 1. Tecnologias obrigatórias

### Back-end

- JavaScript.
- Node.js.
- Express.
- Sequelize.
- MySQL.
- MySQL2.
- Nodemon.
- Dotenv.
- JWT para autenticação.
- Bcrypt para criptografia de senhas.

### Front-end

- HTML5.
- CSS3.
- JavaScript puro (Vanilla JavaScript).
- Fetch API para comunicação com o back-end.

### Controle de versão

- Git.
- GitHub.
- Conventional Commits.

Não utilizar React, Vue, Angular, Next.js, TypeScript, Tailwind, Bootstrap, jQuery, Prisma ou outras tecnologias desnecessárias.

Não instalar dependências adicionais sem apresentar uma justificativa técnica e solicitar autorização.

## 2. Padrão de importação e exportação

Utilizar exclusivamente ES Modules em todo o projeto.

Configurar o package.json com:

```json
{
    "type": "module"
}
```

Utilizar importações e exportações modernas:

```javascript
import express from "express";
import dotenv from "dotenv";
import { Sequelize } from "sequelize";

import Cliente from "../modelos/Cliente.js";

export default Cliente;
```

Para exportações nomeadas:

```javascript
export async function listarClientes(requisicao, resposta) {
    // Implementação da função
}
```

Não utilizar:

- require();
- module.exports;
- exports;
- CommonJS.

Incluir a extensão .js nas importações de arquivos locais do back-end.

## 3. Regras obrigatórias de programação

Todo o código criado deve estar em português brasileiro, exceto palavras reservadas da linguagem e métodos obrigatórios das bibliotecas.

Utilizar português nos seguintes elementos:

- Variáveis.
- Constantes.
- Funções.
- Classes.
- Arquivos.
- Pastas.
- Modelos.
- Tabelas.
- Colunas.
- Rotas da API.
- Comentários.
- Mensagens de erro.
- Mensagens de sucesso.
- Documentação.
- Descrições dos commits.

Utilizar nomes descritivos, sem abreviações desnecessárias.

Exemplo:

```javascript
import Cliente from "../modelos/Cliente.js";

// Lista os clientes pertencentes à barbearia autenticada
export async function listarClientes(requisicao, resposta) {
    try {
        const barbeariaId = requisicao.usuario.barbeariaId;

        const clientes = await Cliente.findAll({
            where: {
                barbeariaId: barbeariaId
            }
        });

        return resposta.status(200).json(clientes);

    } catch (erro) {
        console.error(erro);

        return resposta.status(500).json({
            mensagem: "Erro ao listar clientes."
        });
    }
}
```

Priorizar:

- Funções simples.
- Código explícito.
- Async/await.
- Try/catch.
- Indentação de quatro espaços.
- Separação de responsabilidades.
- Validação de dados.
- Legibilidade.
- Reutilização quando realmente necessária.
- Comentários explicativos em português.

Evitar abstrações complexas, programação excessivamente sofisticada, padrões de projeto desnecessários e arquitetura exagerada.

Não comentar linhas óbvias. Utilizar comentários para explicar responsabilidades, regras de negócio, relacionamentos e decisões importantes.

O objetivo é permitir que um estudante iniciante consiga compreender, modificar e manter o código.

## 4. Etapas de desenvolvimento

Dividir obrigatoriamente o desenvolvimento em duas grandes etapas:

1. Desenvolvimento completo do back-end.
2. Desenvolvimento completo do front-end.

Não iniciar a implementação do front-end antes de concluir, testar e documentar o back-end.

Desenvolver incrementalmente, uma funcionalidade por vez.

## 5. Estrutura inicial do projeto

```text
primecut/
├── backend/
│   ├── src/
│   │   ├── configuracoes/
│   │   │   └── banco.js
│   │   ├── modelos/
│   │   ├── controladores/
│   │   ├── rotas/
│   │   ├── intermediarios/
│   │   ├── servicos/
│   │   ├── utilitarios/
│   │   ├── aplicativo.js
│   │   └── servidor.js
│   ├── testes/
│   ├── migracoes/
│   ├── .env.exemplo
│   ├── package.json
│   └── package-lock.json
├── frontend/
├── documentacao/
├── .gitignore
└── README.md
```

Criar arquivos e pastas conforme a necessidade de cada funcionalidade, evitando estruturas vazias ou desnecessárias.

## 6. Etapa 1 — Back-end

Criar uma API REST utilizando Express, Sequelize e MySQL.

Utilizar a arquitetura MVC adaptada para uma API REST, separando modelos, controladores e rotas.

### 6.1. Banco de dados

Criar inicialmente as seguintes tabelas:

- barbearias
- usuarios
- barbeiros
- clientes
- servicos
- barbeiros_servicos
- horarios_funcionamento
- horarios_profissionais
- bloqueios_agenda
- agendamentos
- agendamentos_servicos
- pagamentos
- despesas
- comissoes
- planos
- assinaturas

Definir adequadamente:

- Chaves primárias.
- Chaves estrangeiras.
- Restrições.
- Índices.
- Campos obrigatórios.
- Valores padrões.
- Relacionamentos.
- Tipos de dados.
- Integridade referencial.

Utilizar DECIMAL para valores monetários.

Utilizar migrações versionadas para alterações no banco de dados.

Não utilizar sequelize.sync({ force: true }) ou sequelize.sync({ alter: true }) em produção.

### 6.2. Relacionamentos Sequelize

Utilizar os relacionamentos:

- hasOne
- belongsTo
- hasMany
- belongsToMany

Comentar cada relacionamento, explicando sua finalidade.

Manter a implementação dos relacionamentos organizada e evitar dependências circulares entre os modelos.

### 6.3. Sistema multiempresa

O PrimeCut deve permitir que várias barbearias utilizem a mesma plataforma.

Cada barbearia deverá possuir seus próprios:

- Usuários.
- Profissionais.
- Clientes.
- Serviços.
- Agendamentos.
- Horários.
- Configurações.
- Dados financeiros.
- Assinatura.

Uma barbearia nunca poderá acessar informações privadas de outra.

Garantir o isolamento dos dados em todas as consultas, alterações e exclusões.

Obter a identificação da barbearia autenticada pelo contexto de autenticação, e não confiar exclusivamente em identificadores enviados pelo cliente.

### 6.4. Autenticação e autorização

Implementar:

- Cadastro de barbearia.
- Cadastro do administrador.
- Login.
- Senhas protegidas com hash Bcrypt.
- Autenticação JWT.
- Expiração de tokens.
- Rotas protegidas.
- Controle de permissões.
- Alteração de senha.
- Recuperação de senha com tokens temporários.

Perfis de acesso:

- Administrador da plataforma.
- Proprietário da barbearia.
- Gerente.
- Barbeiro.
- Recepcionista.

O cliente deverá conseguir realizar agendamentos públicos sem obrigatoriamente criar uma conta.

### 6.5. Gerenciamento de barbearias

Permitir:

- Cadastro.
- Edição.
- Nome comercial.
- Logotipo.
- Endereço.
- Telefone.
- WhatsApp.
- Descrição.
- Horários de funcionamento.
- Identificador público exclusivo (slug).
- Personalização da página de agendamento.
- Ativação e desativação.

### 6.6. Gerenciamento de barbeiros

Implementar:

- Cadastro.
- Edição.
- Listagem.
- Desativação.
- Foto.
- Especialidades.
- Serviços realizados.
- Horários individuais.
- Intervalos.
- Folgas.
- Comissões.
- Histórico de atendimentos.

### 6.7. Gerenciamento de clientes

Implementar:

- Cadastro.
- Edição.
- Listagem.
- Pesquisa.
- Histórico de agendamentos.
- Histórico de atendimentos.
- Telefone.
- Observações.
- Indicadores de frequência.

### 6.8. Gerenciamento de serviços

Implementar:

- Cadastro.
- Edição.
- Listagem.
- Desativação.
- Nome.
- Descrição.
- Preço.
- Duração em minutos.
- Profissionais habilitados.
- Disponibilidade.

### 6.9. Sistema de agendamentos

Este será o módulo principal do PrimeCut.

Permitir:

- Seleção de um ou mais serviços.
- Seleção de profissional.
- Seleção de data.
- Consulta de horários disponíveis.
- Criação de agendamento.
- Confirmação.
- Reagendamento.
- Cancelamento.
- Início de atendimento.
- Finalização de atendimento.
- Registro de ausência.
- Agendamentos manuais pelo painel.
- Agendamentos públicos pelo cliente.

Status dos agendamentos:

- pendente
- confirmado
- em_atendimento
- concluido
- cancelado
- nao_compareceu

O cálculo de disponibilidade deverá considerar:

- Horário de funcionamento da barbearia.
- Horário individual do profissional.
- Duração total dos serviços.
- Intervalos.
- Folgas.
- Bloqueios.
- Agendamentos existentes.
- Serviços realizados pelo profissional.
- Datas e horários passados.
- Fuso horário da barbearia.

Impedir agendamentos simultâneos para o mesmo profissional.

Utilizar transações e mecanismos de bloqueio adequados no banco de dados para impedir conflitos em requisições concorrentes.

Preservar o preço e a duração dos serviços no momento do agendamento, evitando que alterações futuras modifiquem registros históricos.

### 6.10. Financeiro

Implementar:

- Registro de receitas.
- Registro de despesas.
- Pagamentos.
- Comissões.
- Faturamento diário.
- Faturamento semanal.
- Faturamento mensal.
- Ticket médio.
- Lucro operacional.
- Histórico financeiro.
- Filtros por período.

Formas de pagamento:

- Dinheiro.
- Pix.
- Cartão de crédito.
- Cartão de débito.

Não integrar inicialmente gateways de pagamento externos.

### 6.11. Dashboard

Disponibilizar endpoints para:

- Agendamentos do dia.
- Próximos agendamentos.
- Atendimentos concluídos.
- Agendamentos cancelados.
- Clientes cadastrados.
- Novos clientes.
- Faturamento diário.
- Faturamento mensal.
- Ticket médio.
- Taxa de ocupação.
- Serviços mais realizados.
- Desempenho dos profissionais.
- Evolução do faturamento.

### 6.12. Planos e assinaturas

Preparar o sistema para comercialização como SaaS.

Criar inicialmente três planos:

- Básico.
- Profissional.
- Premium.

Permitir configurar:

- Valor mensal.
- Limite de profissionais.
- Funcionalidades disponíveis.
- Período de teste.
- Data de vencimento.
- Status da assinatura.

Os valores e limites dos planos deverão ser configuráveis.

Não implementar cobrança recorrente real sem autorização.

### 6.13. Segurança

Implementar:

- Validação dos dados recebidos.
- Proteção de rotas privadas.
- Controle de permissões.
- Isolamento multiempresa.
- Hash seguro de senhas.
- Proteção contra SQL Injection.
- Proteção contra exposição de informações sensíveis.
- Limitação de tentativas de autenticação.
- Configuração segura de CORS, quando necessário.
- Tratamento adequado de erros.
- Validação das variáveis de ambiente.

Nunca enviar senhas, hashes, tokens internos ou informações sensíveis desnecessárias nas respostas da API.

Nunca adicionar arquivos .env ou credenciais ao GitHub.

### 6.14. Padronização da API

Utilizar o prefixo:

```text
/api/v1
```

Exemplos de rotas:

```text
POST   /api/v1/autenticacao/login

GET    /api/v1/clientes
POST   /api/v1/clientes
GET    /api/v1/clientes/:id
PUT    /api/v1/clientes/:id
DELETE /api/v1/clientes/:id

GET    /api/v1/barbeiros
GET    /api/v1/servicos
GET    /api/v1/agendamentos
GET    /api/v1/dashboard
GET    /api/v1/financeiro

GET    /api/v1/publico/:slug
GET    /api/v1/publico/:slug/servicos
GET    /api/v1/publico/:slug/barbeiros
GET    /api/v1/publico/:slug/disponibilidade
POST   /api/v1/publico/:slug/agendamentos
```

Utilizar corretamente os métodos HTTP e códigos de status.

### 6.15. Ordem de implementação do back-end

1. Inicialização do projeto.
2. Configuração do Git.
3. Configuração do Express.
4. Configuração do Nodemon.
5. Configuração do Sequelize.
6. Conexão com MySQL.
7. Criação das migrações e modelos.
8. Relacionamentos entre tabelas.
9. Cadastro de barbearias.
10. Cadastro de usuários.
11. Autenticação.
12. Autorização.
13. Gerenciamento de barbeiros.
14. Gerenciamento de clientes.
15. Gerenciamento de serviços.
16. Horários de funcionamento.
17. Disponibilidade dos profissionais.
18. Bloqueios de agenda.
19. Sistema de agendamentos.
20. Página pública por meio da API.
21. Financeiro.
22. Comissões.
23. Dashboard.
24. Planos e assinaturas.
25. Testes.
26. Revisão de segurança.
27. Documentação da API.

## 7. Etapa 2 — Front-end

Após a conclusão do back-end, desenvolver o front-end utilizando exclusivamente HTML, CSS e JavaScript puro.

Não utilizar frameworks, bibliotecas de componentes, bibliotecas de gráficos ou ferramentas de compilação.

Utilizar módulos JavaScript nativos:

```html
<script type="module" src="./js/principal.js"></script>
```

Utilizar Fetch API para consumir o back-end.

Criar componentes reutilizáveis de forma simples, sem desenvolver um framework próprio.

### 7.1. Identidade visual

Nome: PrimeCut.

Estilo:

- Premium.
- Moderno.
- Minimalista.
- Profissional.
- Elegante.
- Responsivo.
- Inspirado em plataformas SaaS comerciais.

Utilizar o seguinte projeto Figma como referência principal:

https://www.figma.com/design/8Zgkg44Qk21hgBilsWhPqd/Sem-t%C3%ADtulo?node-id=0-1

Caso não seja possível acessar o Figma, solicitar imagens de referência antes de afirmar que o layout foi reproduzido.

Paleta provisória:

```css
:root {
    --cor-fundo: #09090b;
    --cor-superficie: #18181b;
    --cor-cartao: #202024;
    --cor-primaria: #d4af37;
    --cor-texto: #fafafa;
    --cor-texto-secundario: #a1a1aa;
    --cor-borda: #27272a;
    --cor-sucesso: #22c55e;
    --cor-alerta: #f59e0b;
    --cor-erro: #ef4444;
}
```

Utilizar:

- CSS Grid.
- Flexbox.
- Variáveis CSS.
- Media queries.
- SVG para ícones.
- Transições suaves.
- Bordas discretas.
- Espaçamentos consistentes.
- Tipografia legível.
- Estados de carregamento.
- Estados vazios.
- Mensagens de erro.
- Acessibilidade.
- Navegação por teclado.

Evitar dependências de CDNs externas.

### 7.2. Landing page

Criar uma página comercial para apresentar e vender o PrimeCut.

Seções:

- Cabeçalho.
- Logotipo PrimeCut.
- Menu de navegação.
- Apresentação principal.
- Demonstração visual do dashboard.
- Benefícios.
- Funcionalidades.
- Como funciona.
- Planos e preços.
- Perguntas frequentes.
- Chamada para cadastro.
- Login.
- Rodapé.

Sugestão de título:

"Sua barbearia em outro nível."

Sugestão de subtítulo:

"Organize seus horários, gerencie sua equipe e transforme agendamentos em resultados com o PrimeCut."

Não utilizar depoimentos falsos ou estatísticas comerciais inventadas.

### 7.3. Plataforma de gerenciamento

Criar um painel administrativo responsivo com menu lateral.

Páginas:

- Dashboard.
- Agenda.
- Agendamentos.
- Clientes.
- Barbeiros.
- Serviços.
- Disponibilidade.
- Financeiro.
- Comissões.
- Relatórios.
- Configurações.
- Minha assinatura.
- Meu perfil.

O dashboard deverá apresentar:

- Cards de indicadores.
- Gráficos de faturamento.
- Agenda do dia.
- Próximos atendimentos.
- Serviços mais realizados.
- Desempenho dos profissionais.

Criar gráficos utilizando CSS, SVG ou Canvas nativo.

A agenda deverá possuir visualizações:

- Diária.
- Semanal.
- Mensal.

### 7.4. Página pública de agendamento

Cada barbearia deverá possuir uma página pública personalizada.

Exemplo:

```text
/agendamento/?barbearia=barbearia-imperial
```

A página deverá ser desenvolvida com prioridade para dispositivos móveis.

Fluxo:

1. Apresentação da barbearia.
2. Escolha dos serviços.
3. Escolha do profissional.
4. Escolha da data.
5. Escolha do horário disponível.
6. Identificação do cliente.
7. Resumo do agendamento.
8. Confirmação.

Apresentar preço total e duração estimada.

Consultar os horários disponíveis diretamente na API.

Não permitir que o front-end seja a única camada responsável por validar disponibilidade.

### 7.5. Estrutura do front-end

```text
frontend/
├── index.html
├── login.html
├── cadastro.html
├── painel/
│   ├── index.html
│   ├── agenda.html
│   ├── agendamentos.html
│   ├── clientes.html
│   ├── barbeiros.html
│   ├── servicos.html
│   ├── disponibilidade.html
│   ├── financeiro.html
│   ├── comissoes.html
│   ├── relatorios.html
│   ├── configuracoes.html
│   └── assinatura.html
├── agendamento/
│   ├── index.html
│   └── confirmacao.html
├── css/
│   ├── global.css
│   ├── componentes.css
│   ├── landing.css
│   ├── painel.css
│   └── agendamento.css
├── js/
│   ├── api.js
│   ├── autenticacao.js
│   ├── componentes.js
│   ├── painel.js
│   ├── agenda.js
│   ├── clientes.js
│   ├── barbeiros.js
│   ├── servicos.js
│   ├── financeiro.js
│   └── agendamento.js
└── imagens/
```

Adaptar a estrutura conforme a necessidade, sem criar complexidade desnecessária.

## 8. Git e GitHub

O projeto deverá ser versionado desde o primeiro arquivo.

Antes de iniciar, verificar se existe um repositório Git e um remoto configurado.

Caso não exista, criar o repositório local e solicitar as informações ou permissões necessárias para configurar o GitHub.

Utilizar Conventional Commits com mensagens em português.

Prefixos permitidos:

- feat: nova funcionalidade.
- fix: correção de erro.
- docs: documentação.
- refactor: reorganização de código.
- style: formatação de código.
- test: testes.
- chore: manutenção e configuração.
- perf: desempenho.
- ci: integração contínua.
- build: alterações de compilação ou dependências.

Exemplos:

```bash
git commit -m "chore: inicializar projeto PrimeCut"

git commit -m "feat(backend): configurar servidor Express"

git commit -m "feat(banco): configurar conexão com MySQL"

git commit -m "feat(modelos): criar modelo de barbearias"

git commit -m "feat(autenticacao): implementar login com JWT"

git commit -m "feat(clientes): implementar cadastro de clientes"

git commit -m "fix(agenda): impedir conflito de horários"

git commit -m "test(agenda): testar agendamentos simultâneos"

git commit -m "docs(api): documentar rotas de agendamentos"

git commit -m "feat(frontend): criar landing page do PrimeCut"
```

Regras obrigatórias:

- Realizar commits pequenos e atômicos.
- Criar um commit para cada funcionalidade concluída.
- Criar commits separados para correções.
- Testar antes de realizar commits.
- Verificar git status e git diff.
- Não agrupar funcionalidades independentes em um único commit.
- Não versionar credenciais.
- Não realizar push forçado.
- Não sobrescrever alterações existentes do usuário.
- Enviar os commits ao GitHub quando houver remoto configurado e autorização.
- Não afirmar que um commit ou push foi realizado sem verificar sua execução.

## 9. Documentação

Manter atualizados:

```text
README.md
documentacao/
├── arquitetura.md
├── banco-de-dados.md
├── api.md
├── instalacao.md
├── regras-de-negocio.md
├── progresso.md
└── decisoes-tecnicas.md
```

O README deverá explicar:

- Objetivo do projeto.
- Tecnologias utilizadas.
- Pré-requisitos.
- Instalação.
- Configuração do MySQL.
- Variáveis de ambiente.
- Execução do back-end.
- Execução do front-end.
- Estrutura de pastas.
- Funcionalidades.
- Exemplos de utilização.

Manter um arquivo de progresso com as funcionalidades pendentes, em desenvolvimento, concluídas e testadas.

## 10. Testes

Testar cada funcionalidade antes de considerá-la concluída.

Priorizar ferramentas nativas do Node.js, como node:test e node:assert.

Testar principalmente:

- Autenticação.
- Permissões.
- Cadastro.
- Edição.
- Exclusão.
- Validação.
- Isolamento entre barbearias.
- Disponibilidade.
- Conflitos de agendamento.
- Agendamentos concorrentes.
- Cancelamentos.
- Reagendamentos.
- Cálculos financeiros.

Utilizar um banco de dados separado para testes.

Nunca executar testes destrutivos no banco de produção.

## 11. Metodologia de trabalho

Para cada funcionalidade:

1. Analisar o código existente.
2. Explicar resumidamente o objetivo.
3. Identificar os arquivos necessários.
4. Implementar a funcionalidade.
5. Comentar as partes importantes.
6. Executar os testes.
7. Corrigir possíveis erros.
8. Atualizar a documentação.
9. Realizar o commit correspondente.
10. Enviar ao GitHub, quando autorizado.
11. Apresentar o resultado.

Não implementar todo o projeto de uma única vez.

Não avançar para uma nova funcionalidade enquanto a anterior apresentar erros conhecidos.

Ao concluir cada funcionalidade, apresentar:

- O que foi implementado.
- Arquivos criados.
- Arquivos modificados.
- Explicação resumida do código.
- Como testar.
- Resultado dos testes.
- Commit realizado.
- Próxima funcionalidade.

Caso encontre um impedimento, explique o problema e não invente resultados.

## 12. Restrições finais

- Não utilizar TypeScript.
- Não utilizar CommonJS.
- Não utilizar frameworks de front-end.
- Não utilizar Docker sem autorização.
- Não utilizar microsserviços.
- Não utilizar dependências desnecessárias.
- Não utilizar arquitetura excessivamente complexa.
- Não utilizar nomes em inglês quando houver uma alternativa clara em português.
- Não gerar código sem finalidade prática.
- Não ignorar erros.
- Não simular testes bem-sucedidos.
- Não expor credenciais.
- Não implementar funcionalidades fora do escopo sem autorização.

O PrimeCut deverá ser desenvolvido como um monólito modular simples, com uma API REST e um front-end independente.

Priorizar simplicidade, segurança, organização, desempenho e facilidade de manutenção.

## 13. Instrução inicial

Comece analisando o diretório atual e verificando o estado do repositório Git.

Apresente um planejamento resumido das duas etapas.

Em seguida, inicie exclusivamente a primeira funcionalidade do back-end:

- Inicializar a estrutura do PrimeCut.
- Configurar o package.json.
- Configurar ES Modules.
- Instalar Express e Dotenv.
- Instalar Nodemon como dependência de desenvolvimento.
- Criar o servidor inicial.
- Criar uma rota de verificação de funcionamento da API.
- Criar o .gitignore.
- Criar o .env.exemplo.
- Criar o README.md.
- Testar o funcionamento.
- Realizar os commits correspondentes.

Ao finalizar essa funcionalidade, apresente os resultados e aguarde minha autorização para avançar.

Lembre-se: o PrimeCut é simultaneamente um produto comercial e um projeto de aprendizado. A compreensão do código é tão importante quanto seu funcionamento.