#!/bin/bash
# Publica a API no Google Cloud Run (executar no Cloud Shell, dentro da pasta do projeto).
#
# Uso:
#   export GEMINI_API_KEY=sua_chave      # necessário apenas no primeiro deploy
#   bash deploy.sh
set -e

export PROJECT_ID=$(gcloud config get-value project)
export REGION=${REGION:-southamerica-east1}
export SERVICE=${SERVICE:-api-financas}
export DATABASE=${DATABASE:-financas-db}
export GEMINI_MODEL=${GEMINI_MODEL:-gemini-2.5-flash}
export SECRET=gemini-api-key
export SA_NAME=api-financas-sa
export SA_EMAIL=$SA_NAME@$PROJECT_ID.iam.gserviceaccount.com
export IMAGE=$REGION-docker.pkg.dev/$PROJECT_ID/cloud-run-source-deploy/$SERVICE

echo "Projeto: $PROJECT_ID | Região: $REGION | Serviço: $SERVICE | Banco: $DATABASE"

# 1. Habilitar as APIs
gcloud services enable run.googleapis.com cloudbuild.googleapis.com \
  artifactregistry.googleapis.com firestore.googleapis.com secretmanager.googleapis.com

# 2. Criar o banco Firestore (se ainda não existir)
if ! gcloud firestore databases describe --database=$DATABASE >/dev/null 2>&1; then
  gcloud firestore databases create --location=$REGION --database=$DATABASE
fi

# 3. Guardar a chave do Gemini no Secret Manager
if ! gcloud secrets describe $SECRET >/dev/null 2>&1; then
  if [ -z "$GEMINI_API_KEY" ]; then
    read -s -p "Cole a GEMINI_API_KEY: " GEMINI_API_KEY; echo
  fi
  printf "%s" "$GEMINI_API_KEY" | gcloud secrets create $SECRET --replication-policy=automatic --data-file=-
elif [ -n "$GEMINI_API_KEY" ]; then
  # Chave informada novamente: grava uma nova versão do segredo
  printf "%s" "$GEMINI_API_KEY" | gcloud secrets versions add $SECRET --data-file=-
fi

# 4. Conta de serviço do Cloud Run com permissão no Firestore e no segredo
if ! gcloud iam service-accounts describe $SA_EMAIL >/dev/null 2>&1; then
  gcloud iam service-accounts create $SA_NAME --display-name="Cloud Run - API Financas"
fi
gcloud projects add-iam-policy-binding $PROJECT_ID \
  --member=serviceAccount:$SA_EMAIL --role=roles/datastore.user --condition=None >/dev/null
gcloud secrets add-iam-policy-binding $SECRET \
  --member=serviceAccount:$SA_EMAIL --role=roles/secretmanager.secretAccessor >/dev/null

# 5. Repositório de artefatos para a imagem do container
if ! gcloud artifacts repositories describe cloud-run-source-deploy --location=$REGION >/dev/null 2>&1; then
  gcloud artifacts repositories create cloud-run-source-deploy --repository-format=docker \
    --location=$REGION --description="Repositorio Docker para Cloud Run"
fi

# 6. Criar a imagem
gcloud builds submit --tag $IMAGE

# 7. Deploy no Cloud Run
gcloud run deploy $SERVICE \
  --image $IMAGE \
  --region $REGION \
  --allow-unauthenticated \
  --service-account $SA_EMAIL \
  --set-env-vars FIRESTORE_DATABASE=$DATABASE,GEMINI_MODEL=$GEMINI_MODEL \
  --set-secrets GEMINI_API_KEY=$SECRET:latest

URL=$(gcloud run services describe $SERVICE --region $REGION --format='value(status.url)')
echo
echo "API publicada em: $URL"
echo "Teste: curl $URL/api/ia/teste"
