#!/usr/bin/env bash
# One-time Google Cloud setup for PestCare. Read through before running; it creates billable resources.
# Region asia-south1 (Mumbai) keeps data in India and latency low.
#
# Usage: PROJECT_ID=my-project ./deploy/gcp-setup.sh
set -euo pipefail

: "${PROJECT_ID:?Set PROJECT_ID}"
REGION="${REGION:-asia-south1}"
SQL_INSTANCE="${SQL_INSTANCE:-pestcare-db}"
DB_NAME=pestcare
DB_USER=pestcare
BUCKET="${BUCKET:-${PROJECT_ID}-pestcare-files}"
SA_NAME=pestcare-api
SA="${SA_NAME}@${PROJECT_ID}.iam.gserviceaccount.com"

gcloud config set project "$PROJECT_ID"

echo "== Enabling APIs"
gcloud services enable run.googleapis.com sqladmin.googleapis.com artifactregistry.googleapis.com \
  cloudbuild.googleapis.com secretmanager.googleapis.com cloudscheduler.googleapis.com storage.googleapis.com

echo "== Artifact Registry"
gcloud artifacts repositories create pestcare --repository-format=docker --location="$REGION" || true

echo "== Cloud SQL (PostgreSQL 16). db-f1-micro is fine to start; move to db-custom-1-3840 as you grow."
gcloud sql instances create "$SQL_INSTANCE" --database-version=POSTGRES_16 --region="$REGION" \
  --tier=db-f1-micro --storage-auto-increase --backup-start-time=21:30 || true
gcloud sql databases create "$DB_NAME" --instance="$SQL_INSTANCE" || true
DB_PASSWORD="$(openssl rand -base64 24 | tr -d '/+=')"
gcloud sql users create "$DB_USER" --instance="$SQL_INSTANCE" --password="$DB_PASSWORD" || \
  gcloud sql users set-password "$DB_USER" --instance="$SQL_INSTANCE" --password="$DB_PASSWORD"

echo "== Private bucket for job photos and signatures"
gcloud storage buckets create "gs://${BUCKET}" --location="$REGION" --uniform-bucket-level-access \
  --public-access-prevention || true

echo "== Service account for the API"
gcloud iam service-accounts create "$SA_NAME" --display-name="PestCare API" || true
gcloud projects add-iam-policy-binding "$PROJECT_ID" --member="serviceAccount:${SA}" --role=roles/cloudsql.client --condition=None
gcloud projects add-iam-policy-binding "$PROJECT_ID" --member="serviceAccount:${SA}" --role=roles/secretmanager.secretAccessor --condition=None
gcloud storage buckets add-iam-policy-binding "gs://${BUCKET}" --member="serviceAccount:${SA}" --role=roles/storage.objectAdmin

echo "== Secrets (edit the Razorpay / WhatsApp / MSG91 ones later in Secret Manager)"
create_secret() { # name value
  if gcloud secrets describe "$1" >/dev/null 2>&1; then
    printf '%s' "$2" | gcloud secrets versions add "$1" --data-file=-
  else
    printf '%s' "$2" | gcloud secrets create "$1" --data-file=- --replication-policy=automatic
  fi
}
create_secret pestcare-db-password "$DB_PASSWORD"
create_secret pestcare-jwt-secret "$(openssl rand -base64 48)"
create_secret pestcare-jobs-token "$(openssl rand -hex 24)"
create_secret pestcare-admin-password "$(openssl rand -base64 12 | tr -d '/+=')"
for s in pestcare-razorpay-key-id pestcare-razorpay-key-secret pestcare-razorpay-webhook-secret \
         pestcare-whatsapp-token pestcare-msg91-key; do
  gcloud secrets describe "$s" >/dev/null 2>&1 || printf 'unset' | gcloud secrets create "$s" --data-file=- --replication-policy=automatic
done

# Cloud Build needs to deploy to Cloud Run as the API service account
PROJECT_NUMBER="$(gcloud projects describe "$PROJECT_ID" --format='value(projectNumber)')"
CB_SA="${PROJECT_NUMBER}@cloudbuild.gserviceaccount.com"
gcloud projects add-iam-policy-binding "$PROJECT_ID" --member="serviceAccount:${CB_SA}" --role=roles/run.admin --condition=None
gcloud iam service-accounts add-iam-policy-binding "$SA" --member="serviceAccount:${CB_SA}" --role=roles/iam.serviceAccountUser

cat <<EOF

Done. Next:
  1. Deploy:   gcloud builds submit --config deploy/cloudbuild.yaml \\
                 --substitutions=_REGION=${REGION},_SQL_INSTANCE=${PROJECT_ID}:${REGION}:${SQL_INSTANCE},_BUCKET=${BUCKET}
  2. Frontend: see README "Deploy the frontend" (Firebase Hosting, proxies /api to Cloud Run).
  3. Daily reminders job (after first deploy):
       API_URL=\$(gcloud run services describe pestcare-api --region ${REGION} --format='value(status.url)')
       gcloud scheduler jobs create http pestcare-daily --location=${REGION} --schedule="0 7 * * *" \\
         --time-zone="Asia/Kolkata" --http-method=POST --uri="\$API_URL/api/internal/jobs/daily" \\
         --headers="X-Job-Token=\$(gcloud secrets versions access latest --secret=pestcare-jobs-token)"
  4. Admin login: phone in ADMIN_PHONE (default 9999999999), password:
       gcloud secrets versions access latest --secret=pestcare-admin-password
EOF
