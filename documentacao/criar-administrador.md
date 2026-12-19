# Como criar o administrador da plataforma

O administrador controla as barbearias, os planos e as assinaturas do PrimeCut. Esse perfil é criado pelo terminal; o cadastro público cria somente proprietários de barbearias.

## 1. Preparar o ambiente

Você precisa de Node.js 24 ou superior, dependências do back-end instaladas, MySQL acessível e o arquivo `backend/.env` configurado para o banco correto.

Na raiz do projeto, abra um terminal PowerShell:

```powershell
cd C:\Users\Agenor\Desktop\primecut\backend
```

Se ainda não instalou as dependências, execute `npm.cmd ci`. Se o banco ainda não recebeu as migrações, execute `npm.cmd run migrar` com as credenciais de manutenção apropriadas. Consulte [Instalação](instalacao.md) e [Banco de dados](banco-de-dados.md).

O servidor HTTP não precisa estar ligado para criar a conta. O comando conecta diretamente ao MySQL configurado.

## 2. Informar os dados e criar a conta

Copie este bloco no PowerShell. Os dados serão solicitados na hora; a senha não aparece na tela nem fica escrita no histórico dos comandos.

```powershell
$env:ADMIN_NOME = Read-Host "Nome do administrador"
$env:ADMIN_EMAIL = Read-Host "E-mail do administrador"
$senhaAdministrador = Read-Host "Senha do administrador" -AsSecureString

try {
    $env:ADMIN_SENHA = [System.Net.NetworkCredential]::new("", $senhaAdministrador).Password
    npm.cmd run criar:administrador
} finally {
    Remove-Item Env:ADMIN_NOME, Env:ADMIN_EMAIL, Env:ADMIN_SENHA -ErrorAction SilentlyContinue
    $senhaAdministrador.Dispose()
    Remove-Variable senhaAdministrador -ErrorAction SilentlyContinue
}
```

A senha deve conter pelo menos dez caracteres, letras e números, com limite de 72 bytes em UTF-8. O e-mail precisa ser exclusivo entre todas as contas da plataforma.

A mensagem esperada é:

```text
Administrador da plataforma criado. Remova ADMIN_SENHA do ambiente após utilizar o comando.
```

O bloco já remove as variáveis temporárias ao terminar, inclusive em caso de falha.

## 3. Entrar na plataforma

Inicie o back-end com `npm.cmd run dev` em `backend/` e o front-end com o mesmo comando em `frontend/`.

Abra `http://localhost:5500/login.html` e informe o e-mail e a senha escolhidos. O sistema encaminha o administrador para `/painel/plataforma.html`.

O menu oferece Administração e Meu perfil. Não é necessário cadastrar ou vincular uma barbearia para essa conta.

## Problemas comuns

- **E-mail já cadastrado:** use outro e-mail ou entre na conta existente. O comando não sobrescreve usuários.
- **Erro de conexão:** confira MySQL, host, porta, nome do banco e credenciais no ambiente.
- **Tabelas ausentes:** aplique as migrações antes de criar o administrador.
- **Senha recusada:** confira tamanho, presença de letras e números e limite em bytes.
- **Entrou como proprietário:** esse e-mail pertence a uma conta criada pelo cadastro público; o comando não altera seu perfil.
- **Já existe um administrador demonstrativo:** seus acessos locais estão em `backend/.dados/acessos-demonstracao.json`. Consulte [Demonstração](demonstracao.md).

## Quando existir um ambiente publicado

Crie o administrador conectado ao banco de produção a partir de um terminal de manutenção autorizado. O comando usa as variáveis do terminal ou o `.env` local; ele não herda automaticamente as variáveis configuradas na Vercel.

Use as configurações de TLS exigidas pelo provedor MySQL. Não crie uma rota pública para cadastrar administradores e não mantenha `ADMIN_SENHA` nas variáveis permanentes da hospedagem. Nunca envie senhas ou arquivos `.env` ao GitHub.
