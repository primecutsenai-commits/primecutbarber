# Decisões técnicas

## PWA e conexão

O aplicativo usa manifesto e trabalhador nativos, registrados como ES Modules. O cache aceita somente os oito recursos públicos necessários à tela de indisponibilidade. A navegação usa rede sem guardar páginas; a API, gravações, URLs com parâmetros de recursos e requisições com Authorization ficam fora da interceptação. Não há sincronização de operações em segundo plano.

A instalação inicia no painel e preserva as validações de sessão e permissão. A versão nova do trabalhador aguarda o encerramento das abas anteriores, evitando interromper formulários. Não há dependências novas. Os ícones PNG derivam do símbolo existente. Os resultados das verificações e os limites de validação estão em [PWA](pwa.md).

## Preparação da publicação estática

A Vercel recebe somente a saída `.publicacao/` do front-end. Um script nativo copia as páginas e os recursos públicos sem compilar nem modificar código, evitando expor arquivos de desenvolvimento ao usar a raiz como saída estática. Não foram adicionadas dependências. Os cabeçalhos mantêm a política de conteúdo local e desabilitam cache para a API.

O encaminhamento de `/api/v1` depende do endereço HTTPS real do back-end. A API mantém o modelo atual de um processo Node.js persistente, com MySQL externo e TLS; `PORT` fornecida pela hospedagem tem prioridade sobre `PORTA`. Esta preparação não transforma o back-end em funções da Vercel nem cria serviços pagos.

## Demonstração e validação das telas finais

O comando demonstrativo cria dados em uma transação e gera senhas individuais em arquivo privado ignorado pelo Git. Não há senha fixa no código nem redefinição silenciosa de contas existentes. O plano demonstrativo é inativo para novos cadastros, preservando os três planos comerciais da vitrine. O comando recusa produção. As suítes automatizadas foram removidas posteriormente por solicitação.

Assinatura, administração e agendamento público reutilizam as rotas existentes. O código público da reserva permanece na sessão da aba, sem aparecer na URL; uma falha ao guardar a confirmação não permite reenviar o formulário já salvo. A revisão automatizada é documentada separadamente da interação real no navegador, que ficou bloqueada pela indisponibilidade do host de controle.

## Organização e dependências

O projeto usa JavaScript com ES Modules, imports locais com extensão .js e nomes em português. Node.js 24 é o requisito de execução. A arquitetura é um monólito modular com modelos, controladores, rotas e serviços simples.

As dependências diretas são apenas as previstas: Express, Sequelize, MySQL2, Dotenv, Jsonwebtoken e Bcrypt; Nodemon é usado somente em desenvolvimento. Verificação de sintaxe, validação, datas e HTTP de saída usam recursos nativos do Node.js, sem dependências adicionais.

Os modelos são definidos antes dos relacionamentos. A tabela intermediária de serviços dos profissionais e as cópias de itens dos agendamentos têm responsabilidades diferentes: habilitação atual e preservação histórica.

## Banco e concorrência

- Uma instância Sequelize por processo, pool de até cinco conexões e sessão UTC.
- Migrações independentes dos modelos, com histórico e bloqueio dedicado no MySQL.
- DDL parcial permanece marcado como incompleto; não há sincronização ou reversão automática.
- Chaves compostas reforçam o isolamento entre empresas no banco.
- Alterações bloqueiam a linha da empresa antes de consultar disponibilidade ou saldo. A serialização por barbearia é uma escolha explícita de simplicidade e integridade.
- Dinheiro é armazenado em DECIMAL e calculado em centavos. A comissão usa inteiros para evitar imprecisão no produto entre valor e percentual.
- Datas usam milissegundos para que reenvios idempotentes preservem os mesmos valores.

## Segurança

JWT usa HS256, emissor e público fixos e expiração configurável. A conta e sua versão de sessão são verificadas no banco em cada chamada. Senhas usam Bcrypt com custo 12 e limite de 72 bytes. Não há senhas padrão.

Tokens de recuperação e de gestão pública têm 32 bytes aleatórios. O banco mantém apenas SHA-256. Recuperação expira em trinta minutos e é consumida sob bloqueio da conta.

O transporte de recuperação é substituível: caixa local ignorada pelo Git em desenvolvimento e webhook HTTPS autenticado em produção. Esse contrato permite conectar um serviço de entrega sem introduzir uma dependência de e-mail no projeto. Nenhum serviço externo de e-mail foi configurado ou mensagem real enviada nos testes.

CORS utiliza origens exatas. O corpo JSON tem limite de 16 KB, mensagens não expõem SQL ou detalhes do driver e consultas usam Sequelize ou parâmetros. Limites de requisição ficam em memória, adequados a um único processo; várias réplicas exigiriam armazenamento compartilhado.

TLS mantém verificação de certificado. A recuperação automática de chave RSA é opcional e aceita somente em loopback; conexões MySQL de rede exigem TLS em produção.

## Compatibilidade

Nodemon está fixado em 3.1.11 após a auditoria inicial da cadeia minimatch. O override de uuid para 11.1.1 dentro do Sequelize corrige o aviso [GHSA-w5hq-g745-h8pq](https://github.com/advisories/GHSA-w5hq-g745-h8pq) e possui teste de compatibilidade com UUIDV1 e UUIDV4. Essas escolhas devem ser reavaliadas ao atualizar as bibliotecas.

O arquivo de lock registra as versões instaladas. A auditoria final da versão 1.0.0 não reportou vulnerabilidades; atualizações futuras precisam repetir testes e auditoria.

## Testes e limites de escopo

Testes locais não dependem de MySQL. Integração roda em banco explicitamente separado, cria dados temporários e cobre HTTP real, integridade, concorrência, finanças e permissões.

Fotos e logotipos são URLs HTTPS. Não há upload ou serviço de arquivos. Não há cobrança recorrente, gateway ou publicação nesta etapa. A interface está em desenvolvimento, começando pelas páginas comercial e de acesso.

## Primeiro bloco do front-end

HTML, CSS e JavaScript puro com módulos nativos e Fetch, sem dependências adicionais ou compilação. O visual existente foi preservado, com ajuste de contraste dos botões; ainda não há validação de fidelidade ao Figma.

O JWT fica em `sessionStorage` por padrão e em `localStorage` somente quando a pessoa marca “Manter conectado”. Senhas e códigos de recuperação não são persistidos nesses armazenamentos. Armazenar JWT no navegador exige prevenir injeção de scripts: os dados da API entram por `textContent`, os scripts são locais e o servidor aplica uma política de conteúdo restritiva. A API continua responsável pela validade, pelo perfil e pelo isolamento dos dados.

O painel inicial consulta apenas perfil e barbearia. Não cria menus para páginas ainda inexistentes. Ao sair, chama a rota existente que revoga todas as sessões da conta; uma falha de rede permite tentar novamente. HTTP 401 privado remove a sessão local e retorna ao login. Recuperação aceita um código digitado ou o parâmetro `token`, removido da URL após a leitura.

O proxy de desenvolvimento permite Fetch na mesma origem sem adicionar bibliotecas nem alterar CORS da API. A exposição pública futura exige configurar um servidor HTTPS para os arquivos e o encaminhamento da API.

Referências: [Sequelize 6](https://sequelize.org/docs/v6/getting-started/), [transações](https://sequelize.org/docs/v6/other-topics/transactions/), [MySQL2](https://sidorares.github.io/node-mysql2/docs/documentation/authentication-switch), [JWT](https://github.com/auth0/node-jsonwebtoken) e [Bcrypt](https://github.com/kelektiv/node.bcrypt.js).
