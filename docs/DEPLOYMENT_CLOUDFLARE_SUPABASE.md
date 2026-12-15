# Free-Tier Deployment Guide: Cloudflare Pages + Supabase

This guide deploys **SMARTTECH** on free-tier infrastructure using **GitHub Free**, **Cloudflare Pages Free**, and **Supabase Free**.

## 1. Free-Tier Limits & Operational Caveats

- **Supabase Free Tier**:
  - 500 MB PostgreSQL database storage, 1 GB file storage, 5 GB egress/month, 50,000 monthly active users.
  - Free-tier projects **automatically pause after 7 days of inactivity** (waking takes ~30–60 seconds).
  - Point-in-Time Recovery (PITR) is not included on the free plan; perform manual logical exports (`pg_dump`) regularly.
- **Cloudflare Pages Free Tier**:
  - Static frontend hosting on Cloudflare's CDN (`*.pages.dev` subdomain or custom domain), 500 builds/month, 1 build at a time.
  - Subject to Cloudflare's fair-use and non-commercial/standard static site terms.
- **Zero Paid Services**: No paid payment gateway, paid SMS gateway, or paid analytics APIs are required.

## 2. Configure Supabase Auth URLs

In Supabase Dashboard -> **Authentication -> URL Configuration**:
- **Site URL**: `https://<your-project>.pages.dev`
- **Redirect URLs**: Add `https://<your-project>.pages.dev/*`, `https://<your-project>.pages.dev/reset-password`, `http://localhost:5173/*`, and `http://localhost:5173/reset-password`

Deploy the staff provisioning Edge Function on Supabase Free Tier:
```bash
supabase functions deploy admin-invite-staff
```

## 3. Deploy Frontend to Cloudflare Pages

1. Push this repository to a GitHub repository.
2. Log into Cloudflare Dashboard -> **Workers & Pages -> Create -> Pages -> Connect to Git**.
3. Select the repository and set:
   - **Production branch**: `main`
   - **Build command**: `npm run build`
   - **Build output directory**: `dist`
4. Add **Environment Variables** (Production & Preview):
   - `VITE_SUPABASE_URL` = `https://<your-project-ref>.supabase.co`
   - `VITE_SUPABASE_ANON_KEY` = `<your-supabase-anon-public-key>`
   - `VITE_DEFAULT_LOCALE` = `en`
5. **Never** add `SUPABASE_SERVICE_ROLE_KEY` or database passwords to Cloudflare Pages frontend build variables (`VITE_*`).
6. SPA routing fallback is handled automatically by `public/_redirects` (`/* /index.html 200`).

## 4. Verify After Deployment

- Confirm `/`, `/products`, `/services`, `/track-repair`, `/login`, and `/admin` load without 404 on hard refresh.
- Confirm the PWA manifest (`/manifest.webmanifest`) and service worker (`/sw.js`) register cleanly over HTTPS and offer installation on supported browsers.
