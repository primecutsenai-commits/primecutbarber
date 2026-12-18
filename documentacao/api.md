# API PrimeCut — versão 1.0.0

Base local: `http://localhost:3000/api/v1`. Todos os caminhos abaixo são relativos a `/api/v1`. Envie JSON com `Content-Type: application/json`. IDs de exemplos são ilustrativos; utilize os IDs retornados pela sua instalação.

## Convenções

Rotas privadas recebem `Authorization: Bearer <JWT>`. O token não concede acesso a uma empresa indicada no corpo: a empresa é obtida da conta autenticada no banco.

Rotas de gestão de reserva pública recebem `Authorization: Agendamento <tokenAgendamento>`. Esse token é diferente do JWT e é fornecido somente ao criar a reserva pública.

Valores monetários são retornados como textos decimais, por exemplo `"35.50"`. Envie até duas casas decimais, sem vírgula. Datas de agenda usam `AAAA-MM-DD` e horas `HH:mm` no fuso da barbearia. Instantes de bloqueios, pagamentos e assinaturas utilizam ISO 8601 com `Z` ou deslocamento de fuso. Os instantes retornados usam UTC.

Listagens paginadas retornam:

```json
{
    "dados": [],
    "total": 0,
    "pagina": 1,
    "limite": 20
}
```

Use `pagina` a partir de 1 e `limite` entre 1 e 100. Cadastros aceitam `busca` e `ativo=true|false`. Sem filtro de ativação, a listagem administrativa inclui ativos e inativos. Os históricos aceitam paginação, sem filtro de ativação.

Os filtros `inicio` e `fim` são datas locais inclusivas, com diferença máxima de 366 dias. Agenda, bloqueios, pagamentos, despesas, comissões e financeiro usam hoje como padrão. O dashboard usa o início do mês até hoje. Históricos de clientes e profissionais não exigem período.

Perfis citados nas tabelas:

- **Equipe:** proprietário, gerente, recepcionista e barbeiro da empresa.
- **Gestão:** proprietário e gerente.
- **Atendimento:** proprietário, gerente e recepcionista.
- **Próprio:** barbeiro limitado ao profissional vinculado à sua conta.
- **Plataforma:** administrador da plataforma, criado por comando local.

## Saúde e catálogo

| Método | Caminho | Acesso | Resultado |
| --- | --- | --- | --- |
| GET | `/saude` | Público | Estado da resposta HTTP |
| GET | `/planos` | Público | Array de planos ativos, preços, limites, teste e funcionalidades |

A saúde retorna `{ "mensagem": "API PrimeCut em funcionamento." }`. A inicialização verifica a conexão e as migrações antes de abrir HTTP, mas essa rota não consulta o banco a cada chamada.

## Autenticação e conta

| Método | Caminho | Acesso | Corpo ou finalidade |
| --- | --- | --- | --- |
| POST | `/autenticacao/cadastro` | Público | Empresa, proprietário e plano opcional |
| POST | `/autenticacao/login` | Público | `email`, `senha` |
| POST | `/autenticacao/recuperar-senha` | Público | `email`; resposta genérica HTTP 202 |
| POST | `/autenticacao/redefinir-senha` | Público | `token`, `novaSenha` |
| GET | `/autenticacao/perfil` | Autenticado | Campos seguros da conta |
| PUT | `/autenticacao/perfil` | Autenticado | `nome`, `email`, `senhaAtual` |
| PUT | `/autenticacao/senha` | Autenticado | `senhaAtual`, `novaSenha` |
| POST | `/autenticacao/sair` | Autenticado | Revogar todas as sessões da conta |

### Cadastro

```json
{
    "barbearia": {
        "nome": "Barbearia Imperial",
        "slug": "barbearia-imperial",
        "telefone": "11999990000",
        "fusoHorario": "America/Sao_Paulo"
    },
    "proprietario": {
        "nome": "Nome do titular",
        "email": "titular@exemplo.com",
        "senha": "SUBSTITUA_POR_SUA_SENHA_123"
    },
    "planoId": 3
}
```

Consulte `/planos` para selecionar o ID. Sem `planoId`, é utilizado o plano ativo de menor valor. Nome e slug da empresa e nome, e-mail e senha do proprietário são obrigatórios. O cadastro transacional cria empresa, conta e assinatura. Retorna HTTP 201 com `barbearia`, `usuario` e `token`.

O slug aceita de 3 a 100 caracteres, com letras minúsculas, números e hífens. E-mails de usuários são exclusivos na plataforma. A senha precisa ter ao menos dez caracteres, letras e números e no máximo 72 bytes. Campos de privilégios enviados pelo cliente são rejeitados.

### Login e senha

O login retorna `token`, `expiraEmSegundos` e `usuario`, sem hash ou versão interna da sessão. Para alterar e-mail é necessário informar `senhaAtual`. Trocar ou recuperar senha e sair invalidam os tokens anteriores; faça novo login.

O token de recuperação vale trinta minutos e só pode ser usado uma vez. A solicitação nunca retorna o token ou confirma a existência da conta. Consulte o transporte de desenvolvimento e produção em [Instalação](instalacao.md).

### Limites

Cadastro: 10 solicitações por IP/hora. Login: 30 por IP em quinze minutos e 8 por e-mail no mesmo intervalo. Recuperação: 5 por IP em quinze minutos e 3 por e-mail/hora. Redefinição: 10 por IP em quinze minutos. HTTP 429 inclui `Retry-After`.

## Empresa e usuários

| Método | Caminho | Acesso | Campos |
| --- | --- | --- | --- |
| GET | `/barbearia` | Equipe | Configuração da empresa autenticada |
| PUT | `/barbearia` | Gestão | `nome`, `slug`, `logotipo`, `endereco`, `telefone`, `whatsapp`, `descricao`, `fusoHorario`, `corPrimaria`, `intervaloAgenda` |
| GET | `/usuarios` | Proprietário | Lista paginada, busca por nome/e-mail |
| POST | `/usuarios` | Proprietário | `nome`, `email`, `senha`, `perfil` |
| PUT | `/usuarios/:id` | Proprietário | `nome`, `perfil`, `ativo` |
| DELETE | `/usuarios/:id` | Proprietário | Desativar conta |

Os perfis atribuíveis são `gerente`, `barbeiro` e `recepcionista`. A conta do proprietário é alterada pela rota de perfil. Desvincule um profissional antes de mudar o perfil de sua conta.

Imagens são URLs HTTPS. A cor utiliza `#RRGGBB`; o intervalo de agenda aceita de cinco a sessenta minutos. Ativação da empresa é administrada pela plataforma.

## Clientes

| Método | Caminho | Acesso | Finalidade |
| --- | --- | --- | --- |
| GET | `/clientes` | Atendimento | Paginar e pesquisar nome, telefone ou e-mail |
| POST | `/clientes` | Atendimento | Criar |
| GET | `/clientes/:id` | Atendimento | Detalhes e indicadores de frequência |
| PUT | `/clientes/:id` | Atendimento | Editar |
| DELETE | `/clientes/:id` | Atendimento | Desativar, preservando histórico |
| GET | `/clientes/:id/historico` | Atendimento | Agendamentos do cliente |

Criação exige `nome` e `telefone`. Campos opcionais: `email`, `observacoes` e `ativo`. Edição aceita os mesmos campos, sem exigir os não alterados. O telefone é normalizado e deve conter de 10 a 15 dígitos com DDD.

Exemplo:

```json
{
    "nome": "Nome do cliente",
    "telefone": "11999990001",
    "email": "cliente@exemplo.com",
    "observacoes": "Preferências de atendimento"
}
```

## Serviços e profissionais

| Método | Caminho | Acesso | Finalidade |
| --- | --- | --- | --- |
| GET | `/servicos` | Equipe | Lista paginada e pesquisa |
| POST | `/servicos` | Gestão | Criar serviço |
| GET | `/servicos/:id` | Equipe | Detalhes |
| PUT | `/servicos/:id` | Gestão | Editar |
| DELETE | `/servicos/:id` | Gestão | Desativar |
| GET | `/barbeiros` | Equipe; barbeiro próprio | Lista paginada |
| POST | `/barbeiros` | Gestão | Criar profissional |
| GET | `/barbeiros/:id` | Equipe; barbeiro próprio | Detalhes e serviços habilitados |
| PUT | `/barbeiros/:id` | Gestão | Editar e substituir habilitações |
| DELETE | `/barbeiros/:id` | Gestão | Desativar quando não houver reservas futuras ativas |
| GET | `/barbeiros/:id/historico` | Equipe; barbeiro próprio | Histórico de agendamentos |

Serviço exige `nome`, `preco` e `duracao` em minutos, entre 5 e 720. Aceita também `descricao` e `ativo`.

```json
{ "nome": "Corte", "preco": "35.50", "duracao": 30 }
```

Profissional exige `nome`. Campos opcionais: `foto`, `especialidades`, `percentualComissao`, `usuarioId`, `servicos` e `ativo`. Percentual entre zero e cem; até cem serviços, sem repetição. Enviar `servicos: []` remove as habilitações atuais. A conta vinculada precisa ter perfil de barbeiro e pertencer à empresa.

```json
{
    "nome": "Nome do profissional",
    "especialidades": "Cortes e barba",
    "percentualComissao": "40.00",
    "servicos": [1, 2]
}
```

## Horários, intervalos e folgas

| Método | Caminho | Acesso | Finalidade |
| --- | --- | --- | --- |
| GET | `/horarios-funcionamento` | Equipe | Períodos semanais da empresa |
| PUT | `/horarios-funcionamento` | Gestão | Substituir a semana |
| GET | `/barbeiros/:id/horarios` | Equipe; barbeiro próprio | Períodos individuais |
| PUT | `/barbeiros/:id/horarios` | Gestão | Substituir a semana individual |
| GET | `/bloqueios-agenda` | Equipe; barbeiro próprio | Paginar por período e `barbeiroId` |
| POST | `/bloqueios-agenda` | Gestão | Criar indisponibilidade |
| DELETE | `/bloqueios-agenda/:id` | Gestão | Remover bloqueio; HTTP 204 |

Substituição de horários, de zero a 42 períodos:

```json
{
    "horarios": [
        { "diaSemana": 1, "inicio": "09:00", "fim": "12:00" },
        { "diaSemana": 1, "inicio": "13:00", "fim": "18:00" }
    ]
}
```

Domingo é 0 e sábado é 6. Períodos não podem se sobrepor; o fim pode ser `24:00`. Cada período deve ter pelo menos cinco minutos. Os intervalos representam pausas e a lista vazia fecha a semana. O horário individual deve caber no expediente.

Bloqueios exigem `barbeiroId`, `inicio`, `fim`; `motivo` é opcional. Instantes devem incluir fuso. O fim deve estar no futuro, após o início, e a duração máxima é de 366 dias. Não é permitido encobrir agendamentos ativos.

```json
{
    "barbeiroId": 1,
    "inicio": "2027-01-04T12:00:00-03:00",
    "fim": "2027-01-04T13:00:00-03:00",
    "motivo": "Indisponibilidade"
}
```

## Disponibilidade e agenda privada

| Método | Caminho | Acesso | Finalidade |
| --- | --- | --- | --- |
| GET | `/disponibilidade` | Equipe; barbeiro próprio | Vagas por data, profissional e serviços |
| GET | `/agendamentos` | Equipe; barbeiro próprio | Paginar por período, `barbeiroId`, `clienteId`, `status` |
| POST | `/agendamentos` | Atendimento | Reserva manual |
| GET | `/agendamentos/:id` | Equipe; barbeiro próprio | Detalhes, cliente, profissional e itens históricos |
| GET | `/agendamentos/:id/disponibilidade` | Equipe; barbeiro próprio | Vagas para reagendamento com orçamento preservado |
| PUT | `/agendamentos/:id/reagendar` | Atendimento | Mudar data, hora, serviços ou profissional |
| POST | `/agendamentos/:id/confirmar` | Atendimento | Confirmar |
| POST | `/agendamentos/:id/cancelar` | Atendimento | Cancelar |
| POST | `/agendamentos/:id/iniciar` | Equipe; barbeiro próprio | Iniciar após o horário marcado |
| POST | `/agendamentos/:id/concluir` | Equipe; barbeiro próprio | Concluir e gerar comissão única |
| POST | `/agendamentos/:id/ausencia` | Equipe; barbeiro próprio | Registrar ausência após o horário marcado |

Consulta:

```text
GET /api/v1/disponibilidade?data=2027-01-04&barbeiroId=1&servicos=1,2
```

Retorna `data`, `fusoHorario`, `barbeiro`, `servicos`, `precoTotal`, `duracaoTotal` e `horarios`, cada um com `hora`, `inicio` e `fim`. Não retorna reservas ou bloqueios de outras pessoas.

Criação:

```json
{
    "clienteId": 1,
    "barbeiroId": 1,
    "servicos": [1, 2],
    "data": "2027-01-04",
    "hora": "09:00",
    "observacoes": "Informação do atendimento"
}
```

As vagas cobrem hoje e os próximos 180 dias. A reserva começa pendente. O servidor verifica novamente a vaga na transação; uma disputa por horário retorna 409.

Reagendamento recebe os mesmos campos, sem `clienteId`. Com os mesmos serviços preserva os preços e durações originais. Cancelamento, ausência e reagendamento exigem estornar previamente os pagamentos ativos.

Consulte o diagrama de estados em [Regras de negócio](regras-de-negocio.md). Estados terminais não podem ser reabertos.

## Agenda pública

| Método | Caminho | Autenticação |
| --- | --- | --- |
| GET | `/publico/:slug` | Não exige conta |
| GET | `/publico/:slug/servicos` | Não exige conta; lista paginada |
| GET | `/publico/:slug/barbeiros` | Não exige conta; lista paginada, filtro opcional `servicos=1,2` |
| GET | `/publico/:slug/disponibilidade` | Não exige conta; mesmos parâmetros de disponibilidade |
| POST | `/publico/:slug/agendamentos` | Não exige conta |
| GET | `/publico/:slug/agendamentos/:id` | Token da reserva |
| GET | `/publico/:slug/agendamentos/:id/disponibilidade` | Token da reserva |
| PUT | `/publico/:slug/agendamentos/:id/reagendar` | Token da reserva |
| POST | `/publico/:slug/agendamentos/:id/cancelar` | Token da reserva |

Criação pública:

```json
{
    "barbeiroId": 1,
    "servicos": [1],
    "data": "2027-01-04",
    "hora": "09:00",
    "cliente": {
        "nome": "Nome do cliente",
        "telefone": "11999990001",
        "email": "cliente@exemplo.com"
    }
}
```

O e-mail é opcional. A resposta HTTP 201 contém resumo, totais e `tokenAgendamento`. Guarde esse token para gerenciar a reserva. Ele não deve ser colocado na URL. Cabeçalho de gestão:

```text
Authorization: Agendamento <tokenAgendamento>
```

Reagendamento usa `barbeiroId`, `servicos`, `data`, `hora` e observações opcionais, sem dados de cliente. O cancelamento online deve ocorrer antes do início. Informações privadas do cliente não são retornadas.

Empresa desativada não aparece publicamente. Assinatura fora da vigência bloqueia a agenda pública. Há limite de 120 requisições por IP/minuto e de 10 criações por IP/hora.

## Pagamentos, despesas e comissões

| Método | Caminho | Acesso | Finalidade |
| --- | --- | --- | --- |
| GET | `/pagamentos` | Atendimento | Paginar por período; filtro opcional `agendamentoId` |
| POST | `/pagamentos` | Atendimento | Recebimento parcial ou integral |
| POST | `/pagamentos/:id/estornar` | Gestão | Estornar com `motivo` |
| GET | `/despesas` | Gestão, plano financeiro | Paginar por período |
| POST | `/despesas` | Gestão, plano financeiro | Registrar despesa paga |
| PUT | `/despesas/:id` | Gestão, plano financeiro | Corrigir `descricao` e `categoria` |
| DELETE | `/despesas/:id` | Gestão, plano financeiro | Cancelar com `motivo`, sem apagar |
| GET | `/comissoes` | Gestão ou barbeiro próprio, plano financeiro | Paginar por período; filtros `status`, `barbeiroId` |
| POST | `/comissoes/:id/pagar` | Gestão, plano financeiro | Registrar o repasse de forma idempotente |

Todo recebimento exige uma chave exclusiva no cabeçalho:

```text
Idempotency-Key: <identificador-unico-do-lancamento>
```

A chave aceita de 8 a 100 caracteres: letras, números, hífen e sublinhado. Reenvio idêntico retorna HTTP 200 e o mesmo registro; criação retorna 201; conflito de conteúdo ou saldo retorna 409.

```json
{
    "agendamentoId": 1,
    "valor": "35.50",
    "forma": "pix"
}
```

Formas: `dinheiro`, `pix`, `cartao_credito`, `cartao_debito`. `recebidoEm` é opcional, tem padrão atual e não pode estar no futuro.

Despesa exige `descricao`, `categoria` e `valor` positivo. `pagoEm` é opcional e não pode estar no futuro. Para corrigir valor ou data, cancele com motivo e registre outro lançamento. Motivos de estorno e cancelamento devem ter de 3 a 500 caracteres.

## Dashboard e relatórios

| Método | Caminho | Acesso | Resultado |
| --- | --- | --- | --- |
| GET | `/dashboard` | Equipe; barbeiro próprio | Agenda, clientes, próximos atendimentos, ocupação e indicadores |
| GET | `/financeiro` | Gestão, plano financeiro | Caixa e faturamento por período |
| GET | `/relatorios` | Gestão, plano de relatórios | Resumo financeiro e indicadores de agenda |

Todos aceitam `inicio` e `fim`. No dashboard, o financeiro geral é `null` para recepção, barbeiro ou plano sem financeiro. Contadores de clientes também são `null` para barbeiro.

O financeiro retorna `receitasBrutas`, `estornos`, `receitasLiquidas`, `despesasBrutas`, `cancelamentosDespesas`, `despesasLiquidas`, `comissoesPagas`, `lucroOperacional`, `atendimentosComRecebimento`, `ticketMedio` e séries de faturamento diário, semanal, mensal e por profissional.

O dashboard inclui `agendamentosDia` com até cem registros, `proximosAgendamentos` com até dez, clientes e novos clientes, serviços mais realizados e desempenho dos profissionais. Indicadores de agenda são calculados pela data marcada; indicadores financeiros, pela data de cada evento de caixa.

Consulte as definições de caixa, ticket e ocupação nas [Regras de negócio](regras-de-negocio.md). Os limites por IP/minuto são: financeiro 30, dashboard 30 e relatórios 20.

## Assinatura e plataforma

| Método | Caminho | Acesso | Campos ou finalidade |
| --- | --- | --- | --- |
| GET | `/assinatura` | Gestão | Assinatura e plano da empresa |
| POST | `/assinatura/cancelar` | Proprietário | Cancelar |
| GET | `/plataforma/barbearias` | Plataforma | Paginar; filtros `busca`, `ativo` |
| GET | `/plataforma/barbearias/:id` | Plataforma | Empresa e assinatura |
| PUT | `/plataforma/barbearias/:id` | Plataforma | `ativo` |
| PUT | `/plataforma/barbearias/:id/assinatura` | Plataforma | `planoId`, `status`, `inicio`, `vencimento` |
| GET | `/plataforma/planos` | Plataforma | Array de planos, incluindo inativos |
| POST | `/plataforma/planos` | Plataforma | Criar plano |
| PUT | `/plataforma/planos/:id` | Plataforma | Editar plano |
| DELETE | `/plataforma/planos/:id` | Plataforma | Retirar plano da vitrine |

Plano exige `nome`, `valorMensal`, `limiteProfissionais` e `funcionalidades`; `diasTeste` tem padrão 14 e `ativo` tem padrão verdadeiro. Limites: até 500 profissionais e de zero a noventa dias de teste.

```json
{
    "nome": "Nome do plano",
    "valorMensal": "99.90",
    "limiteProfissionais": 5,
    "diasTeste": 14,
    "funcionalidades": ["agenda", "clientes", "financeiro", "relatorios"]
}
```

Agenda e clientes são obrigatórios; relatórios exigem financeiro. A assinatura admite `teste`, `ativa`, `suspensa` ou `cancelada`. Para ficar vigente, o início precisa estar no passado ou presente e o vencimento no futuro. Trocar para um plano menor exige respeitar sua cota.

Não há chamadas a gateway, geração de cobrança ou renovação automática.

## Erros e respostas

| Código | Significado |
| --- | --- |
| 200 | Consulta, alteração ou repetição idempotente bem-sucedida |
| 201 | Registro criado |
| 202 | Solicitação de recuperação aceita com resposta genérica |
| 204 | Bloqueio removido ou preflight CORS |
| 400 | Dados inválidos, campos não permitidos ou restrição do cadastro |
| 401 | Autenticação ausente, inválida, expirada ou revogada |
| 403 | Permissão, origem, plano ou vigência insuficientes |
| 404 | Recurso não encontrado ou pertencente a outra empresa |
| 409 | Duplicidade, vaga ocupada, saldo insuficiente ou transição incompatível |
| 413 | JSON acima de 16 KB |
| 415 | Formato de requisição não suportado |
| 429 | Limite de requisições atingido |
| 500 | Erro interno sem detalhes privados |

Formato de erro:

```json
{ "mensagem": "Descrição em português." }
```

Campos desconhecidos nos corpos de cadastro e alteração são rejeitados. Cadastros não retornam hashes de senha ou recuperação, e reservas não expõem o hash do token público.
