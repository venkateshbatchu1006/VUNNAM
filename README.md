# Vunnam Hospitals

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

Deploy the API separately as a persistent, single-instance Node service. The current Excel store writes to the local filesystem, so use a durable mounted disk and set `DATA_DIRECTORY` to its mount path. Do not run multiple API instances against this workbook; use a database-backed store before scaling or handling production patient data.

Set these backend environment variables in the API host, not in Git:

- `NODE_ENV=production`
- `JWT_SECRET` to a unique random value of at least 32 characters
- `ADMIN_EMAIL` and `ADMIN_PASSWORD` (at least 12 characters)
- `CLIENT_URL` to the exact public frontend origin
- `PUBLIC_API_URL` to the public API origin
- `DATA_DIRECTORY` to the durable disk mount path

Set `VITE_API_URL` to the API origin in the frontend host before its production build. For staff sign-in, use frontend and API hostnames under the same custom domain (for example, `www.example.com` and `api.example.com`) or provide a same-origin API proxy; the authentication cookie is `SameSite=Strict`. Hosting frontend and API on unrelated default domains will prevent browser sign-in cookies from working. Never commit `.env` files or real credentials.

## Search visibility

The homepage metadata, social-sharing tags, hospital structured data, and canonical URL are included in the frontend build. The Vite build also creates `sitemap.xml` and adds its absolute URL to `robots.txt` when it can resolve the production origin from `VITE_SITE_URL` or Vercel's `VERCEL_PROJECT_PRODUCTION_URL`. In Vercel, enable system environment variables or set `VITE_SITE_URL` to the exact HTTPS production domain. Without a domain, local builds intentionally omit the sitemap rather than publish an invented URL. The public `robots.txt` allows crawling; the staff and not-found pages set `noindex`.

The header/footer branding and metadata use “VUNNAM HOSPITAL – PIDUGURALLA”. Structured data only includes the available locality, state, map coordinates, and configured phone/email; add a street address or opening hours only after hospital management verifies them.

After the production domain is live:

1. Add the exact HTTPS site URL as a URL-prefix property in [Google Search Console](https://search.google.com/search-console), or add the domain property if you control its DNS.
2. Verify ownership with the Search Console HTML tag/file or a DNS TXT record. Keep verification tokens private; do not commit them.
3. Open **Sitemaps** and submit `https://<your-production-domain>/sitemap.xml`.
4. Use **URL inspection** for the homepage and select **Request indexing**.
5. Recheck URL inspection and the **Pages** and **Sitemaps** reports for crawl/index status. A submitted sitemap or indexing request does not guarantee indexing or ranking.