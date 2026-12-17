# API — versão 1

Endereço local padrão: `http://localhost:3000/api/v1`.

## Verificação de funcionamento

`GET /api/v1/saude`

Rota pública, sem corpo ou parâmetros obrigatórios. Responde com HTTP `200` e `Content-Type: application/json`:

```json
{
    "mensagem": "API PrimeCut em funcionamento."
}
```

Esta resposta confirma o funcionamento HTTP. Na versão `0.2.0`, o processo autentica no MySQL antes de abrir HTTP. A rota não executa uma nova consulta a cada chamada e não detecta uma queda posterior do banco, nem representa a disponibilidade das funcionalidades futuras.

## Erros

| Código | Situação | Mensagem |
| --- | --- | --- |
| `400` | JSON malformado em requisição com `Content-Type: application/json` | `O corpo da requisição deve conter um JSON válido.` |
| `404` | Caminho ou método não registrado | `Rota não encontrada.` |
| `413` | Corpo JSON maior que 16 KB | `O corpo da requisição excede o limite de 16 KB.` |
| `500` | Erro interno inesperado | `Erro interno do servidor.` |

As respostas de erro usam o objeto `{ "mensagem": "..." }` sem pilhas de execução ou detalhes internos. O limite de corpo poderá ser revisto por funcionalidade quando houver necessidade.
