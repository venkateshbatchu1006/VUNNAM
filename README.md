# VUNNAM HOSPITAL – PIDUGURALLA

## Local development

1. Copy `backend/.env.example` to `backend/.env` and set a private `JWT_SECRET`, `ADMIN_EMAIL`, and `ADMIN_PASSWORD`.
2. Install backend dependencies and initialize the local admin/directories with `npm install` and `npm run seed` from `backend`.
3. Start the API with `npm start` from `backend`.
4. Install frontend dependencies and run `npm run dev` from `frontend`.

The staff dashboard is at `http://localhost:5173/admin`. There is no default admin account. Keep `.env` files private and never use example values as production credentials.

Without `DATABASE_URL`, local development uses the Excel workbook at `backend/data/hospital-data.xlsx`; existing CSV files are imported on first workbook initialization and retained. With `DATABASE_URL`, the API uses PostgreSQL. Production startup requires PostgreSQL and will fail rather than silently fall back to ephemeral file storage.

The existing patient name, age, gender, phone, email, and patient ID are fields on appointment records. This application has no separate patient-account or general-user API, so the SQL migration keeps those fields on appointments instead of inventing new account tables. Admin accounts remain required by the existing sign-in flow.

## Free deployment architecture

- **Frontend:** the existing React/Vite site on Vercel.
- **API:** the existing Express app on a Render Free Web Service.
- **Database:** Supabase Free PostgreSQL. Render Free has no durable local disk; do not use its filesystem for application records.
- **Browser API requests:** Vercel's `/api/*` serverless proxy forwards to the configured Render API origin. This keeps the browser request same-origin and preserves the existing `HttpOnly`, `Secure`, `SameSite=Strict` admin cookie. Do not point the browser directly at a cross-site `*.onrender.com` API.

Free services can sleep, start slowly, and have usage or storage limits. Render Free services spin down after 15 minutes without traffic and can take about a minute to wake; Supabase Free may pause inactive projects. Free-tier hosting has not been assessed for clinical privacy, availability, backup, or regulatory requirements; use synthetic data until the hospital approves the hosting and data-processing arrangements.

## Supabase setup

1. Create a Supabase project and keep its database password private.
2. In **SQL Editor**, run [`backend/migrations/001_initial_schema.sql`](./backend/migrations/001_initial_schema.sql). It creates the `vunnam_private` schema and tables for departments, doctors, appointments, messages, and admins. Row-level security is enabled and the Supabase API roles are not granted table access; the backend connects directly with the PostgreSQL connection string.
3. In **Storage**, create a public bucket named `doctor-photos`. Doctor profile images are public by design; writes use the server-only service-role key. Do not expose that key to the browser or add it to a `VITE_` variable.
4. In **Connect**, copy the PostgreSQL **Session pooler** connection string and ensure it uses TLS (`sslmode=require`). Use that value as `DATABASE_URL` in Render. Do not put it in a `VITE_` variable, the frontend, Git, or chat.
5. Do not run `npm run seed` against a live database: it adds preset departments/doctors as well as an admin. For a new empty database, create the initial admin using the bootstrap procedure below, then enter management-approved directory records through the admin UI.

### Optional existing Excel data migration

The migration is opt-in and does not run during deployment. First review and authorize the records for transfer, stop writes to the source workbook, and create a protected backup. Apply the SQL migration above, set `DATA_DIRECTORY` to the directory containing the existing workbook and `DATABASE_URL` to the intended Supabase database, then run from `backend`:

```powershell
$env:MIGRATE_EXCEL_TO_POSTGRES = 'true'
npm run data:migrate-postgres
```

The command requires an empty target and imports all five existing collections in one PostgreSQL transaction. It refuses to overwrite a non-empty target, reports counts only, and leaves the source workbook untouched. It does not import unreviewed local CSVs separately. If migration fails, the transaction is rolled back; inspect the error without sharing database or patient data. Do not run the migration against a production database until the source, target, backup, and transfer are authorized.

Existing files in `backend/uploads` are not copied by the workbook migration. If any doctor photos there must be retained, back them up and transfer them to the approved `doctor-photos` bucket before relying on their old URLs. New production uploads go directly to Supabase Storage; the service's local disk is used only for development.

## Render setup

Use the repository Blueprint in `render.yaml` or create a **Free Web Service** with root directory `backend`, build command `npm ci`, and start command `npm start`. The API listens on Render's `PORT`, binds to `0.0.0.0`, and serves both `/health` and `/api/health`.

Configure these values in Render's protected environment settings:

- `NODE_ENV=production`
- `DATABASE_URL`: Supabase Session pooler connection string with TLS required
- `SUPABASE_URL`: the Supabase project HTTPS origin
- `SUPABASE_SERVICE_ROLE_KEY`: server-only Supabase service-role key, stored only in Render
- `SUPABASE_STORAGE_BUCKET=doctor-photos`
- `JWT_SECRET`: unique random value of at least 32 characters
- `CLIENT_URL=https://vunnam-hospital-piduguralla.vercel.app`
- `ADMIN_EMAIL` and `ADMIN_PASSWORD`: set only when creating the first admin; use a unique password of 16–200 characters

The Blueprint marks `DATABASE_URL`, Supabase settings, and admin credentials as dashboard-supplied values; it contains no secrets or persistent disk configuration.

### Initial admin

After applying the SQL migration and setting `DATABASE_URL`, set the initial admin credentials in Render's protected settings, temporarily change the service Start Command to `npm run admin:bootstrap`, and deploy. The server creates one superadmin only if the database has no admins and then continues serving. Confirm the safe startup message, restore Start Command to `npm start`, remove `ADMIN_EMAIL` and `ADMIN_PASSWORD` from Render, and redeploy. If an admin already exists (including one imported from Excel), bootstrap skips it without changing the account.

## Vercel setup

Keep the existing project root and build settings in `vercel.json`: install `npm --prefix frontend ci`, build `npm --prefix frontend run build`, output `frontend/dist`. The existing `/admin` SPA rewrite remains in place. The root `api/[...path].js` function proxies `/api/*` to Render and forwards the admin cookie.

Set these Vercel project environment variables for the Production environment:

- `VITE_API_URL=/api` (a public build-time setting; requests stay same-origin)
- `API_PROXY_URL`: the exact Render API HTTPS origin, without a path or credentials (server-side only)
- `VITE_SITE_URL=https://vunnam-hospital-piduguralla.vercel.app`

Do not set `SUPABASE_SERVICE_ROLE_KEY`, `DATABASE_URL`, or any other server-side credential in Vercel's `VITE_` variables.

After setting them, redeploy the frontend. Set Render's `CLIENT_URL` to the same Vercel origin. The API's credentialed CORS allowlist remains restricted to that exact origin; do not loosen cookie or CORS settings to work around a misconfigured proxy.

## Local checks and deployment verification

```powershell
Set-Location backend
npm ci
npm test
npm start
```

In another terminal:

```powershell
Set-Location frontend
npm ci
npm run build
```

After both services and Supabase are configured, set the actual public origins and run the read-only production check from `backend`:

```powershell
$env:SITE_URL = 'https://vunnam-hospital-piduguralla.vercel.app'
$env:API_URL = $env:SITE_URL
$env:PUBLIC_API_URL = 'https://<actual-render-service>.onrender.com'
$env:VITE_API_URL = '/api'
$env:CLIENT_URL = $env:SITE_URL
npm run validate:production
```

`PUBLIC_API_URL` here is only for the read-only validator to check Render directly. The validator performs GET requests only. It checks frontend links, Render/database health, the Vercel API proxy, public department/doctor response fields, CORS configuration, and unauthenticated admin rejection. It does not attempt admin login, submit appointments, or exercise destructive CRUD. Appointment submission and successful admin/CRUD flows must be verified manually in a non-production environment with synthetic data; do not submit test records to the live hospital site. A passing build or source test is not proof of a successful live deployment.

Keep the Excel backup/restore scripts for local workbooks only; they do not back up PostgreSQL. Use Supabase's available backup/export options and maintain an approved protected backup before any authorized data migration. Never log patient data, passwords, tokens, or database connection strings.

## Search visibility

The official site is `https://vunnam-hospital-piduguralla.vercel.app/`. The build emits the canonical URL, Open Graph/Twitter metadata, Hospital JSON-LD, `sitemap.xml`, and the sitemap directive in `robots.txt`. The staff and not-found pages are `noindex`. The sitemap lists the homepage because the public site is a single page with in-page sections.

To register the site with Google Search Console, verify the production property using its exact HTML tag/file or a DNS TXT record, submit `https://vunnam-hospital-piduguralla.vercel.app/sitemap.xml`, and request homepage indexing. Keep verification tokens private; submission does not guarantee indexing or ranking.
