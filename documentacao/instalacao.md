# Instalação e configuração

## Pré-requisitos

- Node.js 24 ou superior e npm.
- MySQL 8.0.16 ou superior, com suporte a restrições CHECK.
- Git.
- Banco MySQL da aplicação criado e acessível.

Execute na raiz:

```powershell
cd backend
npm.cmd ci
if (!(Test-Path .env)) { Copy-Item .env.exemplo .env }
```

Não substitua um `.env` existente. Preencha valores reais apenas nesse arquivo, nunca no exemplo versionado. Variáveis fornecidas pelo sistema têm prioridade sobre o arquivo.

## Variáveis

| Nome | Padrão ou exigência |
| --- | --- |
| `PORT` | Porta fornecida pela hospedagem; tem prioridade sobre `PORTA` |
| `PORTA` | `3000`; inteiro entre 1 e 65535; utilizada quando `PORT` não estiver definida |
| `BANCO_HOST` | `127.0.0.1` |
| `BANCO_PORTA` | `3306`; inteiro entre 1 e 65535 |
| `BANCO_NOME` | Obrigatório; letras, números e sublinhado |
| `BANCO_USUARIO` | Obrigatório |
| `BANCO_SENHA` | Obrigatório, não vazio |
| `BANCO_PERMITIR_CHAVE_LOCAL` | `false`; aceita `true` somente em `127.0.0.1` ou `::1` |
| `BANCO_CERTIFICADO_CA` | Caminho do certificado CA confiável para TLS |
| `JWT_CHAVE` | Obrigatório; ao menos 32 bytes; use uma chave aleatória |
| `JWT_EXPIRACAO_SEGUNDOS` | `3600`; de 300 a 86400 |
| `NODE_ENV` | `development`, `test` ou `production`; padrão `development` |
| `ORIGENS_PERMITIDAS` | Origens completas separadas por vírgula, sem caminhos ou curingas |
| `RECUPERACAO_WEBHOOK_URL` | Transporte HTTPS de recuperação; obrigatório em produção |
| `RECUPERACAO_WEBHOOK_CHAVE` | Ao menos 32 caracteres quando o transporte for configurado |
| `ADMIN_NOME`, `ADMIN_EMAIL`, `ADMIN_SENHA` | Apenas para o comando de criação do administrador |

Para gerar uma chave, execute localmente e copie o resultado para `JWT_CHAVE` no `.env`:

```powershell
node --input-type=module -e "import { randomBytes } from 'node:crypto'; console.log(randomBytes(48).toString('base64url'))"
```

Mantenha esse resultado privado. A chave local desta instalação já foi gerada sem versionar seu valor. Não a gere novamente sem intenção de invalidar as sessões.

Coloque senhas entre aspas no `.env` se contiverem `#` ou espaços significativos. A aplicação não remove espaços de senhas.

## Banco e execução

Prepare os bancos e os privilégios conforme [Banco de dados](banco-de-dados.md). Na pasta `backend/`:

```powershell
npm.cmd run migrar
npm.cmd run dev
```

O servidor autentica no MySQL e verifica o histórico de migrações antes de abrir HTTP. Não executa migrações automaticamente. Para executar normalmente, use `npm.cmd start`. Encerre com `Ctrl+C`.

O `.env` é resolvido em `backend/`, mesmo quando o servidor é iniciado da raiz com `node backend/src/servidor.js`.

## Administrador da plataforma

Siga o guia [Como criar o administrador](criar-administrador.md), que explica pré-requisitos, comando, senha, acesso e problemas comuns.

Para experimentar todos os perfis com dados fictícios, execute `npm.cmd run criar:demonstracao` em `backend/`. As senhas individuais ficam somente em `backend/.dados/acessos-demonstracao.json`. O comando recusa produção e preserva dados existentes quando repetido. Consulte [Demonstração local](demonstracao.md).

Não há cadastro público desse perfil. Informe temporariamente as variáveis `ADMIN_*` no `.env` ou no ambiente do terminal e execute:

```powershell
npm.cmd run criar:administrador
```

A senha precisa ter ao menos dez caracteres, letras e números e até 72 bytes. O e-mail deve ser exclusivo. Remova `ADMIN_SENHA` após criar a conta. O login utiliza a mesma rota de autenticação; o administrador segue para `/painel/plataforma.html`, onde gerencia empresas, planos e assinaturas.

## Recuperação de senha

Em desenvolvimento, a entrega fica em `backend/.dados/recuperacao/`, fora do Git. Leia o arquivo local correspondente ao destinatário para obter o token e cole-o em `http://localhost:5500/redefinir-senha.html`. Também é possível chamar diretamente a rota de redefinição. A API nunca retorna esse token na solicitação de recuperação.

Em produção, o webhook recebe `POST` com:

```json
{
    "destinatario": "titular@exemplo.com",
    "token": "<token_temporario>",
    "validadeMinutos": 30
}
```

O cabeçalho é `Authorization: Bearer <RECUPERACAO_WEBHOOK_CHAVE>`. O serviço configurado deve validar essa chave, entregar a mensagem ao titular e retornar HTTP 2xx. A chamada tem limite de dez segundos e não segue redirecionamentos. Uma falha de entrega é registrada sem dados privados; a resposta HTTP continua genérica para impedir enumeração de contas.

## Produção

Consulte [Preparação para publicar na Vercel](publicacao-vercel.md) para os diretórios, a conexão com a API e as configurações ainda necessárias antes de publicar.

Use `NODE_ENV=production`, transporte real de recuperação e HTTPS na publicação da API. Configure as origens exatas do front-end em `ORIGENS_PERMITIDAS`. Para MySQL fora dos endereços de loopback, configure o certificado CA: a inicialização rejeita conexão de rede sem TLS em produção.

Os limites de requisição são mantidos na memória de um processo Node.js. A implementação atual deve ser operada como um único processo da API; várias réplicas exigiriam um armazenamento compartilhado desses limites.

## Verificação e problemas comuns

Execute `npm.cmd run verificar` em `backend/` para conferir a sintaxe. Com a API em execução, consulte `/api/v1/saude`. As suítes automatizadas e suas configurações foram removidas; bancos e registros locais existentes foram preservados.

- Porta ocupada: encerre a instância conflitante ou altere `PORTA`.
- Erro de conexão: confira serviço MySQL, usuário, senha, banco e permissões.
- Autenticação RSA local: utilize a opção restrita a loopback descrita no documento do banco.
- Migração incompleta: preserve o banco e siga o procedimento de recuperação documentado.
- PowerShell bloqueando `npm.ps1`: utilize `npm.cmd`, sem alterar a política de execução.

## Front-end local

Com a API em execução, abra outro terminal na raiz:

```powershell
cd frontend
npm.cmd run dev
```

Abra `http://localhost:5500`. O front-end usa somente recursos nativos, sem instalação de pacotes. O servidor é exclusivo para desenvolvimento e escuta em loopback. Ele encaminha chamadas `/api/v1` para a API local, preservando origem, método, token e corpo. As credenciais MySQL e a chave JWT ficam exclusivamente no back-end.

Para alterar as portas no PowerShell:

```powershell
$env:PORTA_FRONTEND = "5501"
$env:ENDERECO_API = "http://127.0.0.1:3001"
npm.cmd run dev
```

`ENDERECO_API` aceita somente HTTP ou HTTPS em loopback. Use o mesmo endereço do front-end durante o fluxo: `localhost` e `127.0.0.1` possuem armazenamentos de sessão diferentes. Encerre com `Ctrl+C`.

Consulte [Front-end](frontend.md) para o roteiro de verificação manual e as limitações desta etapa.
