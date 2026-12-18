# Regras de negócio

## Empresas e permissões

A empresa de uma requisição privada vem do usuário consultado no banco após validar o JWT. Identificadores de empresa enviados no corpo não são aceitos como autorização.

| Perfil | Acesso |
| --- | --- |
| Administrador da plataforma | Planos, assinaturas e ativação de empresas; não utiliza rotas de uma barbearia |
| Proprietário | Gestão da empresa, equipe, usuários, clientes, agenda e financeiro do plano |
| Gerente | Cadastros, horários, agenda e financeiro do plano; não administra usuários ou a plataforma |
| Recepcionista | Clientes, agenda e recebimentos; sem resumo financeiro geral, despesas ou estornos |
| Barbeiro | Próprio profissional, agenda e comissões; consulta catálogo e dados da empresa |

O proprietário altera sua própria conta pela rota de perfil. Usuários comuns não podem atribuir a si mesmos o perfil de administrador ou proprietário. Uma conta de barbeiro deve estar vinculada ao profissional para acessar sua agenda.

Desativar ou reativar uma empresa revoga suas sessões anteriores. Contas desativadas não autenticam. Alterar ou recuperar senha e sair revogam todas as sessões daquela conta.

## Cadastros

Cadastros de clientes, serviços, profissionais e usuários são desativados, preservando os registros. Para desativar um profissional com atendimentos futuros ativos, é necessário reagendar ou cancelar antes.

Fotos e logotipos utilizam URLs HTTPS. Telefones são normalizados para dígitos. Não existe upload de arquivos nesta versão.

O histórico do cliente inclui quantidade de atendimentos concluídos, último atendimento, atendimentos nos últimos trinta dias e média de dias entre visitas, quando há dados suficientes.

## Disponibilidade e horários

- Dia da semana vai de 0, domingo, a 6, sábado.
- Cada dia pode ter vários períodos; pausas são intervalos entre eles.
- Períodos sobrepostos são rejeitados e períodos adjacentes são unidos.
- O horário individual precisa caber no expediente no momento da configuração.
- Alterar horários não cancela automaticamente reservas já feitas.
- Folgas e indisponibilidades específicas são bloqueios com início e fim.
- Bloqueios não podem encobrir agendamentos ativos sem reagendamento ou cancelamento prévio.

Novas reservas consideram o fuso IANA da empresa, todos os serviços selecionados, as habilitações do profissional, a duração total, o expediente, períodos profissionais, bloqueios e outras reservas. Consultas aceitam hoje e os próximos 180 dias. O intervalo de início das vagas é configurável entre cinco e sessenta minutos.

O total de serviços deve estar entre um e dez, sem repetição, e a duração somada não pode exceder doze horas. Horários passados, inexistentes ou ambíguos em transições de fuso não são oferecidos.

As alterações obtêm um bloqueio da empresa no MySQL antes de consultar disponibilidade. Esse bloqueio também protege cotas de profissionais e operações financeiras da mesma empresa.

## Estados de agendamento

```mermaid
stateDiagram-v2
    pendente --> confirmado
    pendente --> cancelado
    pendente --> nao_compareceu
    confirmado --> em_atendimento
    confirmado --> cancelado
    confirmado --> nao_compareceu
    em_atendimento --> concluido
```

Estados concluído, cancelado e ausência são terminais. Repetir uma ação que já produziu o mesmo estado não duplica seus efeitos.

Início de atendimento e ausência exigem que o horário marcado tenha chegado. Concluir exige atendimento iniciado. O barbeiro executa início, conclusão e ausência somente na própria agenda. Criação manual, confirmação, cancelamento e reagendamento pertencem ao proprietário, gerente e recepção.

Reagendar exige reserva futura pendente ou confirmada. Com os mesmos serviços, os preços e durações históricos são preservados; trocar serviços produz um novo orçamento. Mudar de profissional ou de composição dos serviços atualiza o percentual de comissão da reserva.

## Agendamento público

Não exige conta do cliente. O telefone identifica um cliente dentro da barbearia; uma reserva pública não sobrescreve seu nome, e-mail ou observações privadas já registrados. Um cliente desativado deve entrar em contato com a barbearia.

O cliente recebe um token aleatório de gestão da reserva. Apenas seu hash é salvo. Consultar, cancelar ou reagendar a reserva pública exige esse token no cabeçalho Authorization. Cancelamento online ocorre antes do início. Dados privados do cliente não são retornados por essas rotas.

## Financeiro

Recebimentos podem ser parciais, mas nunca ultrapassar o total da reserva. A reserva deve estar confirmada, em atendimento ou concluída. Cada lançamento exige Idempotency-Key: repetir a mesma chave e conteúdo retorna o registro já salvo; conteúdo diferente gera conflito.

Pagamentos não são excluídos. O estorno registra momento e motivo. Para cancelar, registrar ausência ou reagendar uma reserva com pagamentos, é necessário estornar todos os recebimentos ativos.

Despesas registram saídas já pagas. Descrição e categoria podem ser corrigidas; para corrigir valor ou data, cancele o lançamento com motivo e registre outro. O cancelamento mantém o histórico.

Concluir um atendimento cria uma comissão única com o valor e percentual históricos. O arredondamento é para o centavo mais próximo, com metade arredondada para cima. Marcar a comissão como paga é idempotente.

## Relatórios

O regime é de caixa. Recebimentos entram na data do recebimento; estornos, na devolução; despesas, no pagamento; cancelamentos de despesas, na correção; comissões, no repasse.

Lucro operacional = receitas líquidas − despesas líquidas − comissões pagas. Os relatórios podem apresentar valores negativos. O ticket médio considera o saldo positivo de cada atendimento no período; devoluções de períodos anteriores afetam o caixa sem criar tickets negativos.

A ocupação divide minutos reservados pelos minutos disponíveis dos profissionais ativos, descontando pausas e bloqueios. Usa a configuração atual dos horários, não uma reconstrução de configurações anteriores. Cancelamentos e ausências não ocupam vagas.

## Planos e assinaturas

Os planos iniciais são Básico, Profissional e Premium. Preços, limites, teste e funcionalidades são configuráveis pela plataforma. Os preços iniciais são parâmetros administrativos, não cobranças automáticas.

Cadastro inicia teste quando o plano oferece dias de teste; planos sem teste iniciam suspensos até ativação administrativa. A assinatura deve estar ativa ou em teste e dentro do período para novas alterações da empresa e reservas públicas.

O proprietário consulta e cancela sua assinatura. Ativação, renovação, plano e vencimento são administrados pela plataforma. A troca para um plano menor exige respeitar a cota; reduzir a configuração de um plano preserva profissionais existentes e impede novas ativações acima do limite.

Desativar um plano retira-o da vitrine sem apagar assinaturas. Não há integração de gateway ou cobrança recorrente real.
