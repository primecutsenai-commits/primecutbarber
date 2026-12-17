# Regras de negócio

As regras completas estão no `AGENTS.md`. Os módulos de negócio ainda estão pendentes.

- Cada barbearia terá dados isolados, com identificação obtida do contexto de autenticação.
- O agendamento público deverá permitir clientes sem conta.
- A disponibilidade considerará serviços, duração, profissional, expediente, intervalos, bloqueios e fuso horário.
- A criação e o reagendamento deverão impedir conflitos concorrentes no banco.
- Preço e duração dos serviços serão preservados no histórico do agendamento.
- Planos terão preços e limites configuráveis; a cobrança recorrente real depende de autorização.

Na versão inicial, a única rota é a verificação de funcionamento HTTP, que não acessa dados privados.
