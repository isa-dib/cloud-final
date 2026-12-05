# AV-ICL-03 – Resultado dos testes e comandos (Windows)

Teste do código deste repositório contra o enunciado `AV-ICL-03-GoogleCloud.md`, executado em 05/12/2026.
Os comandos abaixo são para **Windows (PowerShell)**. O `deploy.sh` é um script bash e roda no **Cloud Shell**.

## Resultado

| Requisito do enunciado | Resultado |
|---|---|
| 3.1 CRUD `/api/movimentacoes` (POST, GET, GET `:id`, PUT, DELETE) com dados no Firestore | OK. Retornos 201, 200, 404, 400 e 204 corretos; dados persistidos (GET confirma após POST e PUT) |
| 3.2 `/api/financeiro/saldo`, `/resumo`, `/categorias` | OK. Cálculo no backend, somando em centavos (0,1 + 0,2 = 0,3) |
| 3.3 `POST /api/ia/classificar` | OK. Não cadastra; valida tipo, valor e categoria; `salvar: true` é opcional |
| 3.3 `GET /api/ia/analisar?mes=&ano=` | OK. Os totais enviados ao Gemini são os calculados pelo backend; devolve `analise` e `recomendacoes` |
| 4. `gemini.js` com `gerarConteudo` e rota `GET /api/ia/teste` | OK |
| 5. Cloud Run, variáveis, Secret Manager, permissão no Firestore e teste na URL pública | OK |

- **Teste local:** 44 de 44 passaram, com Firestore e Gemini simulados.
- **Teste na URL pública:** 29 de 29 passaram. Os 6 registros criados pelo teste foram apagados.

## Publicação testada

- Projeto: `av-03-ssa-18-05`, região `southamerica-east1`
- URL: `https://api-financas-5aevrqia6q-rj.a.run.app`
- Serviço Cloud Run: `api-financas`
- Firestore: banco `financas-db`
- Variáveis: `FIRESTORE_DATABASE=financas-db`, `GEMINI_MODEL=gemini-3.5-flash-lite`
- Segredo: `GEMINI_API_KEY` vem do Secret Manager (`gemini-api-key:latest`)
- Conta de serviço: `api-financas-sa`, com `roles/datastore.user` e `roles/secretmanager.secretAccessor`

## Pontos de atenção

1. **Modelo padrão desatualizado.** O `deploy.sh` e o `.env.example` usam `gemini-2.5-flash`, que já não está disponível para contas novas (erro 404). No teste foi usado `gemini-3.5-flash-lite`. Rode `npm run modelos` para ver os modelos da sua chave.
2. **Chave de API.** Use uma chave criada em https://aistudio.google.com/apikey. Chaves com outro formato podem ser recusadas pelo endpoint do Gemini.
3. **Faturamento.** O projeto precisa de uma conta de faturamento **aberta** vinculada, senão o `deploy.sh` falha logo no passo 1.
4. **API pública.** O serviço foi publicado com `--allow-unauthenticated`, como pede o enunciado. Qualquer pessoa com a URL pode gravar no Firestore e gerar chamadas ao Gemini. Depois da avaliação, exclua o serviço.

## Comandos (Windows / PowerShell)

### Executar localmente

```powershell
npm install
copy .env.example .env
notepad .env
npm run modelos
gcloud auth application-default login
npm start
```

### Testar os endpoints

```powershell
$URL = "https://api-financas-5aevrqia6q-rj.a.run.app"   # ou http://localhost:8080

# GET simples
Invoke-RestMethod "$URL/api/ia/teste"
Invoke-RestMethod "$URL/api/financeiro/saldo"
Invoke-RestMethod "$URL/api/financeiro/resumo?mes=12&ano=2026"
Invoke-RestMethod "$URL/api/ia/analisar?mes=12&ano=2026"

# POST com acentos: envie o corpo em bytes UTF-8
$json = '{"descricao":"Salário","tipo":"RECEITA","valor":5000,"categoria":"SALARIO","data":"2026-12-05"}'
Invoke-RestMethod -Method Post -Uri "$URL/api/movimentacoes" -ContentType "application/json; charset=utf-8" -Body ([Text.Encoding]::UTF8.GetBytes($json))

$json = '{"descricao":"Paguei R$ 150,00 em um restaurante ontem"}'
Invoke-RestMethod -Method Post -Uri "$URL/api/ia/classificar" -ContentType "application/json; charset=utf-8" -Body ([Text.Encoding]::UTF8.GetBytes($json))

# PUT e DELETE (troque ID pelo id retornado no POST)
$json = '{"valor":1900}'
Invoke-RestMethod -Method Put -Uri "$URL/api/movimentacoes/ID" -ContentType "application/json" -Body $json
Invoke-RestMethod -Method Delete -Uri "$URL/api/movimentacoes/ID"
```

### Publicar no Cloud Run

O `deploy.sh` é bash e usa `gcloud` do Linux. Duas formas no Windows:

```powershell
# Opção 1 (recomendada): abra o Cloud Shell no navegador e rode lá
start https://shell.cloud.google.com/?project=SEU_PROJETO

# Opção 2: Git Bash instalado, dentro da pasta do projeto
bash deploy.sh
```

No Cloud Shell: `gcloud config set project SEU_PROJETO`, depois `bash deploy.sh`. Quando ele pedir `GEMINI_API_KEY`, cole a chave (a entrada fica oculta).

### Trocar o modelo do Gemini no serviço publicado

```powershell
gcloud run services update api-financas --region southamerica-east1 --update-env-vars GEMINI_MODEL=gemini-3.5-flash-lite
```

### Trocar a chave do Gemini (nova versão do segredo)

```powershell
$k = Read-Host "Cole a chave"
[IO.File]::WriteAllText("$PWD\chave.txt", $k)
gcloud secrets versions add gemini-api-key --data-file=chave.txt
Remove-Item chave.txt

# Nova revisão para ler a versão nova do segredo
gcloud run services update api-financas --region southamerica-east1 --update-env-vars RECARGA_SEGREDO=$([DateTimeOffset]::UtcNow.ToUnixTimeSeconds())
```

Não use `echo` para gravar a chave: no PowerShell ele acrescenta quebra de linha e pode mudar a codificação, e a chave fica inválida.

### Remover tudo depois da avaliação

```powershell
gcloud run services delete api-financas --region southamerica-east1
gcloud secrets delete gemini-api-key
gcloud firestore databases delete --database=financas-db
```
