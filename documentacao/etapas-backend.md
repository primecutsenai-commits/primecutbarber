# Etapas da conclusão do back-end

Este arquivo registra o histórico do desenvolvimento. As suítes automatizadas mencionadas abaixo foram removidas por solicitação; os caminhos e comandos antigos de testes não fazem parte da versão atual. Consulte o README para os comandos disponíveis.

O usuário autorizou concluir todo o back-end sem pausas entre funcionalidades. O front-end permanece fora desta etapa.

1. Migrações versionadas, modelos e integridade entre empresas.
2. Cadastro de barbearia, usuários, autenticação, permissões e recuperação de senha.
3. Cadastros de clientes, profissionais, serviços e configuração da agenda.
4. Disponibilidade, agendamento privado e público, transições e proteção concorrente.
5. Pagamentos, despesas, comissões, relatórios e dashboard.
6. Administração da plataforma, planos, assinaturas, revisão de segurança e documentação final.

Cada etapa terá testes no banco separado e commit próprio. Nenhum teste destrutivo será executado no banco principal.

## Etapa 1 validada

As 17 tabelas de domínio, incluindo recuperação de senha, foram criadas por migração independente dos modelos. A tabela `migracoes` registra a execução e um bloqueio do MySQL impede dois executores simultâneos. Em caso de DDL parcial, o registro permanece `em_andamento` para exigir reparo explícito, sem repetir alterações silenciosamente.

Os testes confirmaram a execução repetida sem alterações, a rejeição de vínculos entre empresas e a rejeição de preço negativo. Resultado desta etapa: 19 testes locais e 2 testes de integração passando.

## Etapa 2 validada

Cadastro transacional cria empresa, proprietário e assinatura de teste. Login utiliza Bcrypt e JWT com emissor, público e algoritmo fixos. A autorização consulta a conta e a empresa no banco; trocar ou recuperar a senha e sair revogam as sessões anteriores. Campos de privilégio enviados pelo cliente são rejeitados.

Recuperação gera um token aleatório de 32 bytes, armazena somente SHA-256, expira em 30 minutos e permite um único uso. A API retorna a mesma mensagem para e-mails existentes e desconhecidos. Em desenvolvimento, o transporte padrão grava a entrega em `backend/.dados/recuperacao/`, ignorada pelo Git. Em produção é obrigatório configurar um webhook HTTPS com chave para entregar a mensagem ao titular. Os testes usam um transporte em memória e não enviam mensagens reais.

As tentativas de cadastro, login e recuperação têm limites por IP e conta. CORS aceita apenas a própria origem e as origens configuradas. A conta administrativa da plataforma é criada por comando local, sem senha padrão ou cadastro público privilegiado.

Resultado: 19 testes locais e 9 testes de integração passando. A próxima etapa implementa os cadastros e a configuração da agenda.

## Etapa 3 validada

Clientes, serviços, profissionais e usuários possuem validação explícita, paginação e isolamento por empresa. As exclusões de cadastros desativam os registros para preservar o histórico. Os vínculos de contas e serviços são validados antes de salvar. O limite de profissionais é protegido pelo bloqueio da empresa, inclusive em criações concorrentes.

Horários de funcionamento e profissionais aceitam múltiplos períodos semanais sem sobreposição. Bloqueios e folgas usam intervalos com fuso explícito e não podem cobrir agendamentos ativos sem prévio reagendamento ou cancelamento. Os perfis de recepção e barbeiro possuem acesso restrito.

As verificações desta etapa cobrem cadastro, edição, pesquisa, desativação, leitura e alterações entre empresas, tentativas de atribuição de empresa, permissões, concorrência no limite do plano e intervalos da agenda.

## Etapa 4 validada

Disponibilidade usa o fuso IANA da empresa, expediente, períodos profissionais, serviços habilitados, duração, intervalos, bloqueios, reservas existentes e limite de 180 dias para novas reservas. Horários inexistentes ou ambíguos por mudança de fuso são rejeitados. Períodos financeiros também consideram dias históricos cuja meia-noite não existiu.

Criação e reagendamento bloqueiam a linha da empresa antes de consultar disponibilidade, serializando as alterações da agenda da mesma barbearia. A disputa simultânea por uma vaga foi testada: uma requisição criou a reserva e a outra recebeu 409. Este bloqueio simples favorece integridade; empresas diferentes continuam independentes.

Preço, nome e duração ficam copiados nos itens. Reagendar com os mesmos serviços preserva os valores originais; trocar os serviços recalcula o orçamento. A comissão usa o percentual registrado ao reservar, atualizado apenas quando muda o profissional ou a composição de serviços.

O fluxo inclui confirmação, início, conclusão, cancelamento, ausência e reagendamento. Início e ausência não são permitidos antes do horário marcado. Reservas públicas dispensam conta e retornam um token de gestão que deve ser guardado pelo cliente. O token é enviado no cabeçalho `Authorization: Agendamento <token>`; no banco fica apenas seu hash. Os dados públicos não expõem telefone, observações internas ou identidade do cliente.

Os testes verificam períodos, concorrência, bloqueios, histórico de preços, reagendamento, cancelamento público com autenticação própria, acesso à agenda do profissional, transições, comissão única e assinatura vencida.

## Etapa 5 validada

Pagamentos permitem valores parciais com saldo protegido por transação e chave de idempotência obrigatória. Reenvios do mesmo lançamento retornam o registro existente; reutilizar a chave com outro conteúdo gera conflito. Estornos não excluem pagamentos. Despesas têm cancelamento com motivo, mantendo o lançamento original. Concluir o atendimento gera uma única comissão, que pode ser marcada como paga de forma idempotente.

Os relatórios usam regime de caixa: recebimentos entram na data de recebimento, estornos na data da devolução, despesas na data do pagamento, cancelamentos de despesas na data da correção e comissões na data do repasse. Um estorno posterior não apaga a receita do período original. O lucro operacional desconta despesas líquidas e comissões pagas. O ticket médio considera saldos positivos por atendimento no período; devoluções de períodos anteriores afetam o caixa sem criar tickets negativos.

O dashboard reúne agenda do dia, próximos atendimentos, clientes, faturamento diário e mensal, serviços mais realizados e desempenho. A ocupação utiliza os horários atuais, desconta pausas e bloqueios sem contar sobreposições duas vezes. Não representa uma reconstrução histórica de horários que já foram alterados. Recepção e barbeiro não recebem o resumo financeiro geral; os planos também controlam acesso aos relatórios.

As migrações 002 e 003 acrescentam estornos e precisão de milissegundos. A migração 001 permanece imutável. Os testes financeiros cobrem concorrência, saldo, reenvios, estornos entre períodos, caixa negativo, despesas, comissão única e paga, cálculos em centavos, ocupação e permissões.

## Etapa 6 — administração validada

O administrador da plataforma pode cadastrar e editar planos, configurar mensalidade, limites, teste e funcionalidades, renovar ou suspender assinaturas e ativar ou desativar empresas. Não há cobrança externa ou renovação automática. Os proprietários consultam e cancelam sua assinatura; não podem aumentar seus próprios limites ou alterar vencimentos.

Desativar ou reativar a empresa revoga todos os tokens anteriores. Desativar um plano retira-o da vitrine sem remover assinaturas existentes. Reduzir o limite de um plano preserva profissionais já cadastrados, mas bloqueia novas ativações enquanto o total estiver acima do novo limite; a troca explícita de assinatura para um plano menor exige desativar profissionais antes.

Os testes confirmam separação entre administrador e usuários de empresa, configuração dos planos, suspensão e renovação, cotas, revogação de sessões, retirada de planos da vitrine e cancelamento sem cobrança externa.

## Revisão final validada — versão 1.0.0

- 57 arquivos JavaScript com sintaxe válida.
- 28 testes locais e 48 testes de integração aprovados no banco separado.
- Auditoria npm sem vulnerabilidades reportadas.
- Tokens adulterados, algoritmos e emissores incorretos rejeitados.
- Recuperação expirada e uso concorrente de tokens testados.
- Rollback de cadastro duplicado sem empresa órfã.
- Entrada de senha com espaços preservada e limite de bytes do Bcrypt respeitado.
- Consultas com conteúdo de tentativa de SQL injection não ampliam o escopo.
- Validação de esquema antes da escuta HTTP e encerramento controlado de HTTP/MySQL.

O back-end previsto foi implementado. A configuração de produção inclui domínio/origens, HTTPS, TLS para MySQL de rede e transporte real de recuperação. O front-end não foi iniciado. Não há integração de cobrança recorrente ou gateway de pagamentos, conforme o escopo original.
