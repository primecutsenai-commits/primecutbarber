# Demonstração local

A demonstração é exclusiva para desenvolvimento. Execute em `backend/`:

```powershell
npm.cmd run criar:demonstracao
```

O comando verifica as migrações, recusa produção e cria os dados em uma transação. Repetir a execução preserva cadastros, senhas e alterações; não renova a assinatura nem repõe dados que o usuário modificou.

## Dados incluídos

- Barbearia **PrimeCut Demonstração**, identificador `primecut-demonstracao`.
- Administrador da plataforma, proprietário, gerente, recepcionista e dois barbeiros vinculados às suas contas.
- Oito clientes fictícios, quatro serviços e habilitações dos profissionais.
- Expediente de segunda a sábado, das 9h às 12h e das 13h às 18h; domingo fechado.
- Dez agendamentos históricos, seis futuros e um bloqueio de treinamento.
- Oito atendimentos concluídos com pagamentos e comissões; duas despesas fictícias.
- Assinatura ativa por 30 dias em plano demonstrativo, indisponível para novos cadastros na página comercial.

Nenhum atendimento, pagamento, cobrança ou transferência é real.

## Acessos

As seis contas recebem senhas aleatórias individuais. Os nomes, perfis, e-mails e senhas ficam em:

`backend/.dados/acessos-demonstracao.json`

Esse arquivo é privado, ignorado pelo Git e não servido pelo front-end. Abra-o localmente para consultar os acessos. Entre em `http://localhost:5500/login.html`. O administrador segue para Administração; as contas de barbearia seguem para o painel conforme suas permissões.

O arquivo registra as senhas iniciais. Se alterar alguma senha pelo sistema, utilize a nova senha. Caso o arquivo seja perdido, use a recuperação de senha; o comando não redefine contas existentes.

A página pública está em:

`http://localhost:5500/agendamento/?barbearia=primecut-demonstracao`

## Validação

O teste de integração `backend/testes/integracao/demonstracao.js` utiliza somente o banco separado. Verifica criação, seis logins, contagens, agenda sem sobreposição, acesso público, recusa em produção e repetição sem sobrescrever alterações. Os dados desse teste são removidos ao final. Os dados demonstrativos criados pelo comando no ambiente local permanecem disponíveis para uso manual.
