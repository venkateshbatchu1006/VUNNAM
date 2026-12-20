# VUNNAM HOSPITAL – PIDUGURALLA

## Run locally

1. Install dependencies with `npm install` in `backend` and `frontend`.
2. Set `JWT_SECRET`, `ADMIN_EMAIL`, and `ADMIN_PASSWORD` in `backend/.env`.
3. Run `npm run seed` in `backend` once to create the initial admin, departments, and doctor profiles.
4. Start the API with `npm start` in `backend`.
5. Start the website with `npm run dev` in `frontend`.

The staff dashboard is available at `http://localhost:5173/admin` or from the **Staff login** link in the footer. Sign in with the `ADMIN_EMAIL` and `ADMIN_PASSWORD` configured in `backend/.env`; there is no default admin account.

To reset forgotten admin credentials, set `ADMIN_EMAIL` and a new `ADMIN_PASSWORD` of at least 12 characters in `backend/.env`, then run `npm run admin:reset-password` from `backend`. The command updates the matching account, or renames the sole active admin if the email changed, and never displays the password.

The API stores all records in `backend/data/hospital-data.xlsx`, with separate `Enquiries`, `Appointments`, `Departments`, `Doctors`, and `Admin Accounts` worksheets. On first startup, existing CSV records in `backend/data/` are imported into the workbook; those CSV files remain as backups. Set `DATA_DIRECTORY` in `backend/.env` to choose another local folder.

This workbook storage is intended for a single-user local setup, not concurrent or production hospital use. Close the workbook before submitting forms or making admin changes, and keep it private: it contains patient contact and appointment details. Make regular backups of the data folder.

## Deployment

The root `vercel.json` deploys the React frontend only and rewrites `/admin` to the SPA entry point. It does not deploy the Express API. Configure `VITE_API_URL` in the frontend hosting provider to the deployed API origin; if it is omitted, production requests use the same origin and will only work when the API is served or proxied there. The development fallback to `localhost:4000` is disabled in production.

To publish the frontend, import the existing `venkateshbatchu1006/VUNNAM` repository into Vercel, use `main` as the production branch, and name the Vercel project `vunnam-hospital-piduguralla`. The existing root `vercel.json` supplies the frontend install, build, output, `/admin` rewrite, and noindex response header. The repository itself cannot confirm that a Vercel project or GitHub integration has been connected.

The root `render.yaml` is a Render Blueprint for the existing API. It sets the Node runtime, `backend` root, `npm ci`/`npm start`, `/api/health`, one instance, and a persistent disk at `/var/data`. It selects Render's smallest listed paid web plan and the nearest listed region (Singapore); confirm the region meets applicable patient-data residency requirements before deployment. Render disks are not available on free web services, and disk-backed deploys briefly stop the old instance before starting the new one.

The Blueprint generates `JWT_SECRET` through Render and prompts for `CLIENT_URL`, `ADMIN_EMAIL`, and `ADMIN_PASSWORD`; no credential values are stored in the repository. After Render assigns the actual service URL, add `PUBLIC_API_URL` in the Render dashboard as that exact HTTPS origin. Do not invent a URL or put credentials in `render.yaml`, `.env.example`, or Git. Use the actual Vercel site origin as `CLIENT_URL` only if that is the selected frontend origin.

The live Vercel frontend currently has no API host configured, so `/api/health`, `/api/departments`, and `/api/doctors` return 404 there. The Express route implementations already match the frontend paths. Once the actual API URL exists, configure Vercel Production `VITE_API_URL` to that HTTPS origin and redeploy. The backend validates HTTPS `CLIENT_URL` and requires a 32-character production `JWT_SECRET`.

The workbook is not in the repository: `backend/data/` is Git-ignored. A local scan found populated appointment, enquiry, and admin-account records, so treat the local workbook and CSVs as sensitive. Do not upload that workbook to Render or commit it. The new API's persistent disk starts empty and must only be initialized with data that has been reviewed and authorized for production; the project does not automatically migrate private records.

Excel writes are serialized within one Node process and saved through a temporary workbook followed by an atomic rename. This is not a multi-process lock: keep the API at one instance. A new Render disk must start empty. Do not run `npm run seed` against production; it inserts preset department and doctor profiles as well as an admin. For a future authorized migration, first review and approve the records and target region, stop the source service, create a protected backup outside the repository, encrypt it using an approved encrypted volume/tool before transfer, use an approved encrypted channel, validate the target workbook and record counts without logging records, retain the untouched source and backup for rollback, and verify persistence after a controlled restart. Never delete or overwrite the source workbook as part of this procedure.

Before any authorized storage operation, stop the API and create a backup in a protected, encrypted volume outside the repository. Set `BACKUP_DIRECTORY` to that location and run `npm run data:backup` from `backend`. The script validates and hash-checks the copy but **does not encrypt it**; use an encrypted volume or encrypt the backup separately before transfer. To restore, keep the service stopped and run `npm run data:restore -- "<backup-file>" --confirm-overwrite`; restore validates the workbook and automatically backs up the active copy first. Keep an additional encrypted backup off the service disk; no off-site backup automation is configured by this project.

Set these backend environment variables in the API host, not in Git:

- `NODE_ENV=production`
- `JWT_SECRET` to a unique random value of at least 32 characters
- `ADMIN_EMAIL` and `ADMIN_PASSWORD` (at least 16 characters for first-admin bootstrap)
- `CLIENT_URL` to the exact public frontend origin
- `PUBLIC_API_URL` to the public API origin
- `DATA_DIRECTORY` to the durable disk mount path

### First production admin

The existing `npm run seed` command is not an admin-only operation: it also inserts predefined departments and doctor profiles. Do not use it to create the production admin.

Use the dedicated `npm run admin:bootstrap` command only as the Render service's temporary **Start Command**, not from a second shell process while the API is running. It starts the server in one process, initializes the configured workbook, and—before opening the HTTP listener—creates one superadmin only when the workbook has no admin accounts. It hashes the password with bcrypt and does not create departments or doctors. If an admin already exists, it skips without changing any account.

1. Confirm the new service uses its empty persistent disk at `/var/data`, has `DATA_DIRECTORY=/var/data`, a generated `JWT_SECRET`, and one instance. Do not transfer the local workbook.
2. Set `ADMIN_EMAIL` and a unique password of 16–200 characters in Render's protected environment settings. Optionally set `ADMIN_NAME`. Never paste credentials into Git or logs.
3. Change the Render service Start Command to `npm run admin:bootstrap` and deploy. Render's disk-backed deployment stops the prior instance before starting this one, so bootstrap does not race the API writer. The command keeps serving the API after bootstrap.
4. Confirm the safe startup log says the admin was created. Restore the Start Command to `npm start`, remove `ADMIN_EMAIL`, `ADMIN_PASSWORD`, and `ADMIN_NAME` from Render after account creation, and redeploy. The stored password hash remains; regular startup does not need these values.

Do not invoke this command as a one-off/shell process against a live disk-backed service. If any admin account is already present, the command refuses to add another. This procedure has not been run against production.

For staff sign-in, the recommended direct-API layout is an owned frontend hostname and API hostname under the same registrable domain (for example, `www.example.com` and `api.example.com`). Set `CLIENT_URL` to the exact frontend origin, and set both `VITE_API_URL` and `PUBLIC_API_URL` to the actual API origin. The existing cookie remains `HttpOnly`, `SameSite=Strict`, and `Secure` in production. The supplied Vercel `*.vercel.app` and Render `*.onrender.com` hostnames are cross-site and will not support this cookie flow. A same-origin proxy is an alternative: add a Vercel `/api/*` rewrite to the actual API origin, keep `CLIENT_URL` on the public frontend origin, and confirm the proxy forwards request cookies and response `Set-Cookie` headers. The current Vercel configuration does not provide this proxy. Do not weaken cookie attributes or assume an example custom domain is owned or available.

Run the read-only production check from PowerShell after deployment, using the real origins (not placeholders):

```powershell
$env:SITE_URL = 'https://www.example.com'
$env:API_URL = 'https://api.example.com'
$env:PUBLIC_API_URL = 'https://api.example.com'
$env:VITE_API_URL = 'https://api.example.com'
$env:CLIENT_URL = 'https://www.example.com'
$env:COOKIE_SITE_DOMAIN = 'example.com'
npm --prefix backend run validate:production
```

The script performs GET requests only. Copy the actual production origins from the Render and Vercel dashboards into these variables before running it. It checks the homepage title, same-origin links, health/departments/doctors JSON, CORS, an allowlist of public directory fields, unauthenticated admin rejection, declared origins, cookie/security source policy, and same-site host compatibility. It does not submit login credentials or create appointments. It cannot verify dashboard values independently; browser console errors still require a separate browser inspection. Never commit `.env` files or real credentials.

After deployment, verify `https://<api-host>/api/health`, `/api/departments`, and `/api/doctors` return HTTP 200 with JSON. The public endpoints return only department and doctor records; appointment, enquiry, and admin routes remain protected by the existing authentication middleware.

### Monitoring and reliability

- Monitor Render deploy/startup logs, service health, request/error rates, and persistent-disk usage from the dashboard. Application logs contain only error name/code/status, not request bodies, passwords, tokens, or record contents.
- `/api/health` returns 200 only when the initialized workbook file is readable and writable. This confirms process/storage-path access, **not** that Render mounted a persistent disk; verify the disk mount in Render and perform a controlled restart/persistence test before accepting real data.
- Alert on failed deploys, repeated restarts, `/api/health` returning 503, rising 4xx/5xx rates, and disk usage approaching capacity. Keep the service at one instance.
- Confirm Render's available disk snapshots in its dashboard, and maintain a separate encrypted off-service backup. The repository backup script does not schedule, encrypt, or upload backups.

## Search visibility

The official production URL is `https://vunnam-hospital-piduguralla.vercel.app/`. The build emits that canonical URL, Open Graph/Twitter URLs, Hospital JSON-LD, `sitemap.xml`, and the matching sitemap directive in `robots.txt`. Set `VITE_SITE_URL` in the Vercel project to `https://vunnam-hospital-piduguralla.vercel.app`; if a stale environment value or Vercel system domain differs, the build warns and keeps the official URL. The sitemap lists the homepage only because the public site is a single page with in-page sections. The staff and not-found pages are `noindex`; robots allows the staff route to be crawled so search engines can see its noindex directive.

The header, footer, homepage metadata, and visible content use “VUNNAM HOSPITAL – PIDUGURALLA”. Structured data includes the available locality, state, map coordinates, and configured phone/email; no street address or opening hours are supplied. A comment in `frontend/index.html` marks where to insert the exact Google Search Console verification meta tag after Google provides it. Do not publish a placeholder token.

After deploying the current build to the production domain:

1. Add `https://vunnam-hospital-piduguralla.vercel.app/` as a URL-prefix property in [Google Search Console](https://search.google.com/search-console), or add the domain property if you control its DNS.
2. Verify ownership with the Search Console HTML tag/file or a DNS TXT record. Keep verification tokens private; do not commit them.
3. If using the HTML tag method, add Google's exact `google-site-verification` meta tag at the documented location in `frontend/index.html`, deploy, and complete verification.
4. Open **Sitemaps** and submit `https://vunnam-hospital-piduguralla.vercel.app/sitemap.xml`.
5. Use **URL inspection** for the homepage and select **Request indexing**.
6. Recheck URL inspection and the **Pages** and **Sitemaps** reports for crawl/index status. A submitted sitemap or indexing request does not guarantee indexing or ranking.
## Deploying everything on Vercel with MongoDB Atlas

This is an alternative to the Render setup above and needs only Vercel plus a free MongoDB Atlas cluster. `api/index.js` runs the same Express app as a Vercel Function at `/api/*` on the same domain, so the staff cookie (`HttpOnly`, `SameSite=Strict`, `Secure`) works without changing any cookie settings. `vercel.json` rewrites `/api/*` to that function and every other path to the SPA, so `/admin` opens on a direct visit.

Storage is chosen at startup: `DATA_STORE=mongodb` uses MongoDB (`backend/storage/mongoStore.js`); anything else keeps the Excel workbook used locally and on Render. Doctor photos uploaded in cloud mode are stored in MongoDB and served from `/api/uploads/:id`.

1. Create an Atlas cluster and a database user. Under Network Access allow `0.0.0.0/0` (Vercel's IPs change). Copy the connection string.
2. In Vercel → Settings → Environment Variables (Production) add:
   - `DATA_STORE=mongodb`
   - `MONGODB_URI` (the Atlas string) and `MONGODB_DB=vunnam`
   - `JWT_SECRET` (random, 32+ characters)
   - `CLIENT_URL` (the exact public site origin, for example `https://vunnam.vercel.app`)
   - First deploy only: `ADMIN_BOOTSTRAP_ON_START=true`, `ADMIN_EMAIL`, `ADMIN_PASSWORD` (16+ characters) and optionally `SEED_DEFAULT_CONTENT=true`
3. Deploy, then open `/api/health`. It should return `{"status":"ok","storage":"mongodb"}`. That first request creates the admin only if none exists (the same bootstrap rules as `npm run admin:bootstrap`) and, if enabled, adds the starter departments and doctor profiles (only the ones that are missing).
4. Delete `ADMIN_BOOTSTRAP_ON_START`, `ADMIN_EMAIL`, `ADMIN_PASSWORD` and `SEED_DEFAULT_CONTENT` from Vercel and redeploy. The stored password hash stays in the database.
5. Sign in at `/admin` and book a test appointment from the home page.

No patient records are migrated: the Atlas database starts empty. `SEED_DEFAULT_CONTENT` only adds the public departments and doctor profiles, never private data. The `data:backup`, `data:restore` and `admin:reset-password` commands work on the Excel workbook only; use Atlas backups for the cloud database.
