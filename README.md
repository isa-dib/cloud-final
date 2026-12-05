# AV-ICL-03 – API de Finanças Pessoais (Google Cloud)

API REST para gerenciamento de receitas e despesas pessoais com:

- **Node.js 22 + Express**: backend e endpoints REST
- **Firebase Firestore** (`@google-cloud/firestore`): persistência das movimentações
- **Google Gemini** (`@google/genai`): classificação de descrições em linguagem natural e análise financeira
- **Google Cloud Run**: publicação (imagem gerada com `gcloud builds submit`), com a chave do Gemini no **Secret Manager**

## Estrutura

```
app.js                  Servidor Express e registro das rotas
gemini.js               Integração com o Gemini (gerarConteudo / gerarJSON)
firestore.js            Acesso ao Firestore (coleção "movimentacoes")
validacao.js            Validação de movimentações, categorias e período (mes/ano)
calculos.js             Saldo, totais e agrupamento por categoria (feitos no backend)
routes/movimentacoes.js CRUD /api/movimentacoes
routes/financeiro.js    /api/financeiro/saldo | resumo | categorias
routes/ia.js            /api/ia/classificar | analisar | teste
listar-modelos.js       Lista os modelos Gemini disponíveis para a sua chave
Dockerfile              Imagem do container para o Cloud Run
deploy.sh               Script de publicação (Cloud Shell)
postman_collection.json Coleção para testes no Postman/Insomnia
```

## Modelo de dados

Coleção `movimentacoes` no Firestore:

| Campo        | Tipo   | Observação                                                                                         |
|--------------|--------|----------------------------------------------------------------------------------------------------|
| id           | string | gerado pelo Firestore                                                                              |
| descricao    | string | obrigatório, até 200 caracteres                                                                    |
| tipo         | string | `RECEITA` ou `DESPESA`                                                                             |
| valor        | number | maior que zero, 2 casas decimais                                                                   |
| categoria    | string | `ALIMENTACAO`, `TRANSPORTE`, `MORADIA`, `SAUDE`, `EDUCACAO`, `LAZER`, `SALARIO`, `INVESTIMENTOS`, `OUTROS` |
| data         | string | `AAAA-MM-DD` (se omitida, usa a data de hoje no fuso de Brasília)                                  |
| criadoEm / atualizadoEm | string | ISO 8601                                                                               |

Tipo e categoria são normalizados: `"despesa"` vira `DESPESA` e `"Alimentação"` vira `ALIMENTACAO`.

## Execução local

```bash
npm install
cp .env.example .env        # preencha GEMINI_API_KEY, GEMINI_MODEL, FIRESTORE_DATABASE, GOOGLE_CLOUD_PROJECT
npm run modelos             # (opcional) lista os modelos Gemini disponíveis
gcloud auth application-default login   # credenciais para o Firestore
npm start
```

A chave do Gemini é criada em https://aistudio.google.com/apikey. O arquivo `.env` está no `.gitignore` e não vai para o repositório.

## Publicação no Cloud Run

No **Cloud Shell**, com o projeto selecionado (`gcloud config set project SEU_PROJETO`) e o faturamento vinculado:

```bash
git clone <este-repositorio> && cd <pasta>
export GEMINI_API_KEY=sua_chave
bash deploy.sh
```

O script executa os passos vistos em aula:

1. Habilita as APIs: `run`, `cloudbuild`, `artifactregistry`, `firestore`, `secretmanager`
2. Cria o banco Firestore `financas-db` em `southamerica-east1`
3. Grava a chave no **Secret Manager** (segredo `gemini-api-key`)
4. Cria a conta de serviço `api-financas-sa` com os papéis `roles/datastore.user` (acesso ao Firestore) e `roles/secretmanager.secretAccessor` (leitura do segredo)
5. Cria o repositório `cloud-run-source-deploy` no Artifact Registry
6. Gera a imagem com `gcloud builds submit --tag ...`
7. Publica com `gcloud run deploy ... --allow-unauthenticated --service-account ... --set-env-vars FIRESTORE_DATABASE=...,GEMINI_MODEL=... --set-secrets GEMINI_API_KEY=gemini-api-key:latest`

Para mudar o padrão, defina antes as variáveis `REGION`, `SERVICE`, `DATABASE` ou `GEMINI_MODEL`. No final o script imprime a URL pública.

## Endpoints

Nos exemplos abaixo, `URL` é a URL do Cloud Run (ou `http://localhost:8080`).

### Movimentações

```bash
# Cadastrar
curl -X POST $URL/api/movimentacoes -H "Content-Type: application/json" \
  -d '{"descricao":"Salário","tipo":"RECEITA","valor":5000,"categoria":"SALARIO","data":"2026-12-05"}'

# Listar (filtros opcionais: mes, ano, tipo, categoria)
curl "$URL/api/movimentacoes?mes=12&ano=2026&tipo=DESPESA"

# Consultar, atualizar (um ou mais campos) e excluir
curl $URL/api/movimentacoes/ID
curl -X PUT $URL/api/movimentacoes/ID -H "Content-Type: application/json" -d '{"valor":1900}'
curl -X DELETE $URL/api/movimentacoes/ID
```

Respostas: `201` ao criar, `400` quando os dados são inválidos (lista os erros em `detalhes`), `404` para um ID inexistente e `204` ao excluir.

### Consultas financeiras

Todos aceitam o filtro opcional `?mes=12&ano=2026` ou `?ano=2026`. Sem filtro, consideram todas as movimentações.

```bash
curl $URL/api/financeiro/saldo
# {"periodo":"todas as movimentações","saldo":3069.8}

curl "$URL/api/financeiro/resumo?mes=12&ano=2026"
# {"periodo":"12/2026","totalReceitas":5000,"totalDespesas":1900.2,"saldo":3099.8,"quantidadeReceitas":1,"quantidadeDespesas":2}

curl "$URL/api/financeiro/categorias?mes=12&ano=2026"
# {"periodo":"12/2026","totalDespesas":1900.2,"categorias":[{"categoria":"MORADIA","total":1900,"quantidade":1,"percentual":99.99}, ...]}
```

Os valores são somados em centavos para evitar erros de arredondamento (por exemplo, 0,1 + 0,2).

### Inteligência artificial (Gemini)

**Teste de integração** (Etapa 5): `GET /api/ia/teste`

**Classificação**: `POST /api/ia/classificar`

```bash
curl -X POST $URL/api/ia/classificar -H "Content-Type: application/json" \
  -d '{"descricao":"Paguei 120 reais em uma pizzaria ontem"}'
# {"tipo":"DESPESA","valor":120,"categoria":"ALIMENTACAO","descricao":"Pagamento em pizzaria","data":"2026-12-03"}
```

- A data de hoje é enviada no prompt, então termos como "ontem" são convertidos em data.
- A resposta do Gemini é validada (tipo, valor, categoria e data) antes de ser devolvida. Se for inválida, a API responde `422` com os erros e a resposta bruta do modelo.
- A movimentação não é cadastrada. Para cadastrar diretamente, envie `"salvar": true`; a API então responde `201` com o registro criado.

**Análise**: `GET /api/ia/analisar?mes=12&ano=2026`

Fluxo: consulta o Firestore → filtra o período → calcula receitas, despesas, saldo e percentual comprometido → agrupa as despesas por categoria → seleciona as 5 maiores despesas → envia esse resumo ao Gemini → valida e devolve a análise.

```json
{
  "analise": "Em 12/2026 suas despesas somaram R$ 2.020,20, 40,4% das receitas...",
  "recomendacoes": ["...", "..."],
  "dados": { "periodo": "12/2026", "totalReceitas": 5000, "totalDespesas": 2020.2, "saldo": 2979.8, "despesasPorCategoria": [...], "maioresDespesas": [...] }
}
```

O Gemini só interpreta os números: o prompt proíbe que ele recalcule ou invente valores, e o campo `dados` mostra os números exatos que foram enviados a ele. Se o período não tiver movimentações, a API responde sem chamar o modelo.

Quando o Gemini falha ou fica indisponível, os endpoints de IA respondem `502`.
