# PestCare: pest control service platform (India)

Booking, dispatch and billing for a pest control business serving homes and commercial clients.

| Who | What they get |
|---|---|
| **Customers** (web, mobile-friendly) | Browse services, instant quote by BHK / sq ft, pick date and slot, Google Maps address search, OTP login, pay by UPI/cards (Razorpay) or after service, track status, download GST invoice, rate the service |
| **Businesses** | Instant AMC (Annual Maintenance Contract) quote, pay online, all visits scheduled automatically, invoice with their GSTIN |
| **Office / admin** | Dashboard, dispatch board, nearest-technician suggestions, phone bookings, AMC management (negotiated price, offline payment, renewals), technicians, services and pricing, GST invoice register with CSV export for GSTR-1, notification log |
| **Technicians** (phone, installable PWA) | Today's jobs, one-tap route for the day in Google Maps, call/WhatsApp customer, start job, before/after photos, chemicals used, customer signature, record cash/UPI collected |

Automatic WhatsApp (Meta Cloud API) or SMS (MSG91) messages: booking confirmed, technician assigned, technician started, job completed, payment received, visit reminder the day before, AMC activated, AMC renewal due.

## Brand colours

Defined once as CSS variables at the top of `frontend/src/styles.css`.

| Colour | HEX | Used for |
|---|---|---|
| Deep Blue | `#0D47A1` | Header, logo, navigation, titles |
| Forest Green | `#2E7D32` | Icons, secondary buttons, prices, highlights |
| Saffron Orange | `#F57C00` | Call-to-action buttons, important links |
| Warm Gray | `#5D6D7E` | Body text, borders, secondary elements |
| White | `#FFFFFF` | Backgrounds, cards |

## Tech stack

- **Backend:** Java 21, Spring Boot 3.4, Spring Security (JWT), Spring Data JPA, Flyway, PostgreSQL, OpenPDF
- **Frontend:** React 18 + TypeScript + Vite, React Router
- **GCP:** Cloud Run (API), Cloud SQL for PostgreSQL, Cloud Storage (photos/signatures), Secret Manager, Cloud Scheduler (daily reminders), Firebase Hosting (frontend, proxies `/api` to Cloud Run), Cloud Build, Artifact Registry. Region `asia-south1` (Mumbai).

```
backend/    Spring Boot API        (com.pestcare.{user,catalog,booking,amc,payment,invoice,notification,technician,storage,dashboard})
frontend/   React app              (pages/customer, pages/admin, pages/tech)
deploy/     gcp-setup.sh, cloudbuild.yaml
```

## Run locally

**Option A: everything in Docker**

```bash
docker compose up --build
```
Open http://localhost:3000. Admin: **Staff login** with `9999999999` / `Admin@123`.

**Option B: for development**

```bash
# 1. Database
docker compose up -d db

# 2. API (http://localhost:8080)
cd backend && mvn spring-boot:run

# 3. Web (http://localhost:5173, proxies /api to 8080)
cd frontend && cp .env.example .env && npm install && npm run dev
```

In dev mode (`DEV_MODE=true`, the default):
- The OTP is shown on screen and logged, so no SMS provider is needed.
- Without Razorpay keys, a "Simulate successful payment" button replaces checkout.
- Without WhatsApp/MSG91 keys, messages are written to the log and the `notification_logs` table (visible under Admin › Dashboard › View sent notifications).

**Try the full flow:** log in as a customer with any mobile number and book a service, then pay. Log in as admin, add a technician under *Technicians* and assign the booking from *Bookings*. Log in as the technician (in a private window), start the job, add a photo, sign and complete it. The customer can now download the GST invoice.

Tests: `cd backend && mvn verify` (unit tests plus an end-to-end flow on H2).

## Configuration

All settings are environment variables (see `backend/src/main/resources/application.yml`).

| Variable | Purpose |
|---|---|
| `DB_URL`, `DB_USER`, `DB_PASSWORD` | PostgreSQL connection |
| `JWT_SECRET` | 32+ character secret. **Required in production.** |
| `DEV_MODE` | `false` in production (hides OTP, disables mock payments) |
| `ADMIN_PHONE`, `ADMIN_PASSWORD` | First admin account, created on an empty database |
| `COMPANY_NAME`, `COMPANY_GSTIN`, `COMPANY_ADDRESS`, `COMPANY_STATE`, `COMPANY_STATE_CODE`, `COMPANY_PHONE`, `COMPANY_EMAIL`, `INVOICE_PREFIX` | Printed on GST invoices. `COMPANY_STATE` decides CGST+SGST (same state) vs IGST |
| `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET` | Razorpay (use `rzp_test_` keys first) |
| `WHATSAPP_PHONE_NUMBER_ID`, `WHATSAPP_ACCESS_TOKEN`, `WHATSAPP_TEMPLATE_LANG` | Meta WhatsApp Cloud API |
| `MSG91_AUTH_KEY`, `MSG91_OTP_TEMPLATE_ID`, `MSG91_FLOW_TEMPLATE_ID` | MSG91 SMS (DLT-registered templates) |
| `STORAGE_PROVIDER` (`local`/`gcs`), `GCS_BUCKET` | Where photos and signatures go |
| `CORS_ORIGINS`, `PUBLIC_BASE_URL` | Frontend URL(s) |
| `JOBS_TOKEN`, `JOBS_IN_PROCESS` | Daily job auth token; `true` to run it in-process instead of via Cloud Scheduler |
| `VITE_GOOGLE_MAPS_API_KEY` (frontend build) | Maps JavaScript API + Places API (New) + Geocoding API. Restrict by HTTP referrer |

### Razorpay
1. Create an account at razorpay.com and finish KYC. Test keys work right away.
2. Put the key id and secret in Secret Manager (`pestcare-razorpay-key-id`, `pestcare-razorpay-key-secret`).
3. Dashboard › Webhooks: URL `https://<your-domain>/api/payments/webhook`, events `payment.captured` and `order.paid`, and save the secret as `pestcare-razorpay-webhook-secret`. The webhook confirms payments even if the customer closes the browser.

UPI, cards, netbanking and wallets all appear in Razorpay Checkout automatically.

### WhatsApp templates
In Meta Business Manager, create and get approval for these **utility** templates. Body variables must be in this order (see `NotificationEvent.java` for the suggested text):

| Template | Variables |
|---|---|
| `pc_booking_confirmed` | name, service, booking no, date, slot |
| `pc_technician_assigned` | name, technician, technician phone, booking no, date, slot |
| `pc_job_assigned` | booking no, service, area, date, slot |
| `pc_technician_started` | name, service, booking no |
| `pc_job_completed` | name, service, booking no, warranty days, rating link |
| `pc_payment_received` | amount, for, invoice no |
| `pc_visit_reminder` | service, booking no, date, slot |
| `pc_amc_activated` | name, contract no, start, end, visits |
| `pc_amc_renewal_due` | name, contract no, end date |

SMS (MSG91) is the fallback. Indian SMS requires DLT registration of your sender ID and templates. Customer OTPs always go by SMS (`MSG91_OTP_TEMPLATE_ID`).

## Deploy to Google Cloud

```bash
# One time: APIs, Cloud SQL, bucket, service account, secrets
PROJECT_ID=your-project ./deploy/gcp-setup.sh

# Every release (or connect a Cloud Build trigger to the main branch)
gcloud builds submit --config deploy/cloudbuild.yaml \
  --substitutions=_SQL_INSTANCE=your-project:asia-south1:pestcare-db,_BUCKET=your-project-pestcare-files,_CORS_ORIGINS=https://your-project.web.app,_PUBLIC_BASE_URL=https://your-project.web.app,_COMPANY_GSTIN=29XXXXX0000X1Z5,_COMPANY_STATE=Karnataka,_COMPANY_STATE_CODE=29
```

Set the variables that aren't secrets (WhatsApp phone number id, MSG91 template ids, company address and so on) with:
```bash
gcloud run services update pestcare-api --region asia-south1 \
  --update-env-vars WHATSAPP_PHONE_NUMBER_ID=...,MSG91_OTP_TEMPLATE_ID=...,COMPANY_ADDRESS="..."
```

### Deploy the frontend (Firebase Hosting)
```bash
npm install -g firebase-tools
cd frontend
firebase login && firebase use --add your-project
VITE_GOOGLE_MAPS_API_KEY=... npm run build
firebase deploy --only hosting
```
`firebase.json` sends `/api/**` to the `pestcare-api` Cloud Run service, so the site and API share one domain and no CORS setup is needed. Add your own domain (e.g. `pestcare.in`) in the Firebase console.

### Daily job
`gcp-setup.sh` prints the Cloud Scheduler command. It calls `POST /api/internal/jobs/daily` at 7:00 IST to send next-day visit reminders and AMC renewal reminders, and to expire finished contracts.

### Rough monthly cost to start
Cloud Run scales to zero; Cloud SQL `db-f1-micro` is the main fixed cost (a few hundred to about ₹1,000/month), plus storage and Maps usage. Cloud SQL backups are on (21:30 UTC, 3 AM IST).

## Before going live

- [ ] Set real company details and GSTIN; check a sample invoice with your CA (SAC 998531 is used for pest control)
- [ ] Change the admin password (`ADMIN_PHONE` / `pestcare-admin-password`)
- [ ] `DEV_MODE=false`, real `JWT_SECRET` (the setup script does both)
- [ ] Razorpay live keys + webhook
- [ ] WhatsApp templates approved; MSG91 DLT templates approved
- [ ] Google Maps key restricted to your domain
- [ ] Privacy policy and terms pages (DPDP Act 2023): you store customer phone numbers and addresses

## Ideas for the next version

Technician live location, customer-side refund flow through the Razorpay API, a stock register for chemicals, per-visit service report PDFs for AMC clients (food audits ask for these), a Hindi/regional language UI, and a native app wrapper (Capacitor) for the technician PWA.
