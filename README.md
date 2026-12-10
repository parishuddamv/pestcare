# PestCare: pest control service platform (India)

Booking, dispatch and billing for a pest control business serving homes and commercial clients.

| Who | What they get |
|---|---|
| **Customers** (web, mobile-friendly) | Browse services, instant quote by BHK / sq ft, pick date and slot, Google Maps address search, OTP login, pay by UPI/cards (Razorpay) or after service, track status, download GST invoice, rate the service |
| **Businesses** | Instant AMC (Annual Maintenance Contract) quote, pay online, all visits scheduled automatically, invoice with their GSTIN |
| **Office / admin** | Dashboard, dispatch board, nearest-technician suggestions, phone bookings, AMC management (negotiated price, offline payment, renewals), technicians, services and pricing, GST invoice register with CSV export for GSTR-1, notification log |
| **Technicians** (phone, installable PWA) | Check in/out, today's jobs, one-tap route for the day, "On my way" (customer gets a live tracking link), before/after photos, chemical quantities from their stock, customer signature, cash/UPI collected, leave requests, own performance |
| **Business clients** (`/portal`) | Company account with several sites and colleagues, contracts per site, visit history, downloadable service certificates and AMC certificates for audits |
| **Website** (Bengaluru) | Home, services, pages per pest (cockroach, termite, mosquito, rodent…), AMC plans, Pest Tips blog, About, Contact & Book, free-inspection requests, WhatsApp/call buttons |

### Staff roles

| Role | Can use |
|---|---|
| Admin | Everything, including staff accounts, salaries and expenses |
| Manager | Bookings, dispatch, live map, AMC, business clients, inventory, services, blog, leave approval |
| Dispatcher | Bookings, enquiries, customers, live map (telecaller) |
| Accountant | GST invoices, expenses, profit & loss, payouts |
| Technician | Field app only |

### Who signs in where, and what they can do

| Who | Signs in at | With | Can do |
|---|---|---|---|
| Customer | `app…/login` (Customer Login button on the website) | Mobile number + OTP | Own bookings, payments, invoices, AMC contracts, profile; cancel or reschedule own bookings |
| Business client owner | `app…/login` | OTP | Everything a customer can for all company sites, plus company details and members |
| Business client member | `app…/login` | OTP | Book and view visits for company sites, add sites |
| Office staff (Admin, Manager, Dispatcher, Accountant) | `app…/staff` | Phone + password | Only the office screens their role allows (table above); the menu hides the rest |
| Technician | `app…/staff` | Phone + password | Field app: assigned jobs, attendance, leave, stock |

Rules the server enforces on every request:
- Staff numbers cannot sign in with customer OTP; they must use their password.
- The role and active status are read from the database on each request, so a role change or deactivation
  applies immediately (no waiting for the 72-hour login to expire).
- Customers only see their own (or their company's) bookings, contracts and invoices; technicians only their assigned jobs.
- Cancelling or rescheduling a booking needs the customer or an office role with dispatch access; technicians
  and accountants can view a booking but not change it.
- Opening a page your role does not allow shows "You don't have access to this page" instead of a blank redirect.
These rules are covered by `backend/src/test/java/com/pestcare/AccessControlTest.java`.

### Office modules
- **Attendance & leave:** daily board (on duty / on leave / absent), monthly report, leave approval. Sundays are weekly off.
- **Performance & payouts:** jobs, ratings, on-time starts and cash held per technician; net pay = salary + jobs × incentive − unpaid leave; paying records a salary expense.
- **Live map:** technicians' positions (shared only while checked in) and today's jobs on a Bengaluru map.
- **Inventory:** stock in (purchases become expenses), issue/return to technicians, usage recorded per job, low-stock alerts on the dashboard and by WhatsApp.
- **Expenses & profit and loss:** revenue from invoices vs expenses, GST payable (output − input), revenue by service, area and technician, 12-month chart, CSV export.
- **Blog:** write and publish Pest Tips articles (simple markdown).

Automatic WhatsApp (Meta Cloud API) or SMS (MSG91) messages: booking confirmed, technician assigned, technician started, job completed, payment received, visit reminder the day before, AMC activated, AMC renewal due.

## Brand colours

Defined once as CSS variables at the top of `frontend/src/styles.css`.

| Colour | HEX | Used for |
|---|---|---|
| Navy | `#183153` | Header, logo, navigation, titles |
| Forest Green | `#2E7D32` | Icons, secondary buttons, prices, highlights |
| Orange | `#F28C28` | Call-to-action buttons, important links |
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

## Two front ends: website and app portal

The React code builds into two separately deployable sites:

| Build | Command | Output | Domain | Contains |
|---|---|---|---|---|
| Public website | `npm run build:site` | `dist-site/` | `www.yourdomain.com` | Marketing pages, service pages, AMC plans, Pest Tips, contact and inspection requests. **No login anywhere.** Indexed by search engines (robots.txt, sitemap.xml, social preview image). |
| App portal | `npm run build:app` | `dist-app/` | `app.yourdomain.com` | Customer login (OTP), staff login, online booking and payment, AMC quotes, customer accounts, business portal, office screens, technician app. Hidden from search engines (`noindex`). |

Each build needs to know the other's address at build time:

```bash
VITE_APP_URL=https://app.yourdomain.com  VITE_SITE_URL=https://www.yourdomain.com  npm run build:site
VITE_SITE_URL=https://www.yourdomain.com npm run build:app
```

How the two connect:
- "Book Online" and plan buttons on the website open `app.yourdomain.com/book/...`; "Instant online quote" opens `app.yourdomain.com/amc-quote`.
- Any app URL typed on the website (e.g. `www…/login`, `www…/admin`) forwards to the app subdomain, so old links keep working.
- On the app, website URLs forward back to `www`, and the logo returns to the website.
- Both call the same API at `/api` on their own domain, so no cross-site cookies or CORS are involved.
- Set the backend's `PUBLIC_BASE_URL` to `https://app.yourdomain.com`: WhatsApp/SMS links (live tracking, rating) open the app.

`npm run build` (no mode) still produces one combined site in `dist/`, handy for a single-domain setup or local development.

## Run locally

**Option A: everything in Docker**

```bash
docker compose up --build
```
- Website: http://localhost:3000
- App and login: http://localhost:3001. Admin: **Staff login** with `9999999999` / `Admin@123`.

**Option B: for development**

```bash
# 1. Database
docker compose up -d db

# 2. API (http://localhost:8080)
cd backend && mvn spring-boot:run

# 3. Web (http://localhost:5173, website and app together; proxies /api to 8080)
cd frontend && cp .env.example .env && npm install && npm run dev
# Login is at http://localhost:5173/login. To try the split setup instead:
#   VITE_APP_URL=http://localhost:5174 npm run dev:site     (website on 5173)
#   VITE_SITE_URL=http://localhost:5173 npm run dev:app     (app on 5174)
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
| `SITE_REGION`, `SITE_CITIES` | City shown on the website (default Bengaluru) and the localities you serve |
| `SITE_WHATSAPP`, `SITE_HOURS` | WhatsApp number for chat buttons, opening hours |
| `SITE_ALERT_PHONE` | Office mobile that gets a WhatsApp/SMS for each new enquiry and low-stock alerts |
| `SITE_CERTIFICATIONS` | Comma-separated, e.g. `ISO 9001:2015 Certified`. Shown on About; leave empty until you hold them |
| `SITE_FACEBOOK`, `SITE_INSTAGRAM`, `SITE_YOUTUBE` | Social links in the footer (hidden when empty) |
| `SITE_HOMES_SERVED_BASE` | Customers served before this app, added to the live "trusted by" count |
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
| `pc_enquiry_received` | name, company, reference |
| `pc_new_enquiry` (to office) | name, phone, area, pest |
| `pc_technician_on_the_way` | name, technician, booking no, tracking link |
| `pc_leave_decided` (to staff) | name, dates, approved/rejected |
| `pc_low_stock` (to office) | count, item names |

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

### Deploy the two front ends (Firebase Hosting, two sites)
```bash
npm install -g firebase-tools
cd frontend
firebase login && firebase use --add your-project

# one time: create a second Hosting site for the app and map both targets
firebase hosting:sites:create your-project-app
firebase target:apply hosting site your-project          # default site -> www
firebase target:apply hosting app  your-project-app      # second site  -> app

# every release
export VITE_GOOGLE_MAPS_API_KEY=...
VITE_APP_URL=https://app.yourdomain.com VITE_SITE_URL=https://www.yourdomain.com npm run build:site
VITE_SITE_URL=https://www.yourdomain.com npm run build:app
firebase deploy --only hosting
```
Then in the Firebase console add the custom domain `www.yourdomain.com` to the `site` target and `app.yourdomain.com` to the
`app` target, and create the DNS records it shows. Both sites send `/api/**` to the `pestcare-api` Cloud Run service.
Deploy the API with `_CORS_ORIGINS=https://www.yourdomain.com,https://app.yourdomain.com` and
`_PUBLIC_BASE_URL=https://app.yourdomain.com`.

Prefer containers? `frontend/Dockerfile` takes `--build-arg APP_MODE=site|app` plus `VITE_APP_URL` / `VITE_SITE_URL`,
and serves the build with nginx (proxying `/api` to `BACKEND_URL`); deploy each image as its own Cloud Run service and
map the subdomains to them.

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

### Images
The website uses photos from `frontend/public/images/site/photos/`: `hero-home`, `team`, one per service
(`services/<slug>`) and one per blog category (`blog/<category>`). Each photo is a 1280×720 WebP plus a 640px
`-640.webp` copy; the browser picks the smaller one on phones and in cards.

To change a photo, replace both files keeping the names (16:9, export as WebP at about 78% quality), or set a
**Photo URL** on a service (Admin › Services) or a **Cover image** on an article (Admin › Blog).
If a photo is missing, the brand illustration in `public/images/site/` (SVG, made by `npm run illustrations`) is shown instead.
`public/images/og-image.jpg` is the preview shown when the site is shared on WhatsApp or social media.
Photos are served as AVIF with a WebP fallback; when you replace a photo, also save an `.avif` copy
(both sizes) or delete the old `.avif` files so the new WebP is used.

### Performance notes
- Every page except the home page is loaded on demand, so website visitors never download staff screens.
- Public data (services, blog, reviews, config) is fetched once and cached for 5 minutes in the browser.
- The heading font is self-hosted (`@fontsource/poppins`) with a size-matched fallback, so text does not jump.
- nginx and Firebase send long cache headers for `/assets` (1 year) and `/images` (30 days), and gzip text.
- Glass effects use cheap translucent gradients; real blur is used only on the header and dialogs.

### Commercial and residential pages
`/commercial-pest-control` (industries, what's included, programme, AMC, site-survey form) and
`/residential-pest-control`. Industries and commercial services are edited in
`frontend/src/pages/site/commercialData.tsx`. Survey requests arrive in Admin › Enquiries as
"Commercial – <industry>".

### Reviews and claims
Testimonials and ratings on the website come only from real customer ratings (4★+ with written feedback). Nothing is shown
until customers rate completed jobs. Certifications appear only when set in `SITE_CERTIFICATIONS`.

## Ideas for the next version

Technician live location, customer-side refund flow through the Razorpay API, a stock register for chemicals, per-visit service report PDFs for AMC clients (food audits ask for these), a Hindi/regional language UI, and a native app wrapper (Capacitor) for the technician PWA.
