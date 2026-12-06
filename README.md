# TONIA · Allenamento & Alimentazione

Personal web app for Tonia: create workout plans and nutrition plans in a few taps, then download them as PDF or image or send them on WhatsApp. Italian interface, mobile first, private.

## What it does

| Area | Features |
| --- | --- |
| **Home** | "Ciao, Tonia!", two big actions (Crea scheda / Crea piano), latest plans |
| **Allenamenti** | Plan name, optional client, goal, duration and notes · days Lun–Dom or custom names (Giorno 1, Allenamento A) · exercises with sets, reps, weight, rest, notes · drag or ⋯ to reorder, duplicate, superset, replace · copy a day · exercise library with 10 categories, favourites, recents and **+ Aggiungi nuovo esercizio** inside the editor |
| **Alimentazione** | Whole week or one typical day · meals you can rename, reorder, add and remove · library foods, **free text** ("Verdure a scelta") or **+ Aggiungi nuovo alimento** · quantity + unit (g, ml, pz, porzione, cucchiaio, q.b.…) · alternatives, notes, preparation · optional calories/macros · copy a meal or a day to other days |
| **Every plan** | Autosave · Salva · Modifica · Duplica · Salva come modello / Usa modello · Elimina (with confirmation) · Anteprima · Scarica PDF · Scarica immagine · Condividi su WhatsApp |
| **Impostazioni** | Tonia's name and contacts (printed on PDFs), default sets/reps/rest, her exercises and foods, backup (JSON), logout |

Clients don't need an account: they receive the PDF or image.

## Run locally

```bash
npm install
npm run dev
```

Open http://localhost:3000. In development, without `TONIA_PASSWORD`, the password is `tonia-dev` and data is saved in `.data/tonia.json`.

## Put it online (Vercel + Supabase)

1. **Supabase**: create a project (EU region) → SQL Editor → run `supabase/migrations/20261206000000_tonia.sql`. Nothing else to configure: the built-in exercise and food libraries ship with the app.
2. **Vercel** → Project → Settings → Environment Variables:

   | Variable | Value |
   | --- | --- |
   | `TONIA_PASSWORD` | Tonia's password (8+ characters) |
   | `AUTH_SECRET` | 32+ random characters (`openssl rand -base64 32`) |
   | `SUPABASE_URL` | Supabase → Project Settings → API → Project URL |
   | `SUPABASE_SERVICE_ROLE_KEY` | same page, `service_role` key |

3. Redeploy. Without `TONIA_PASSWORD` and `AUTH_SECRET` the production site stays locked and the login page says what is missing.

> Without Supabase the app saves to a local file, which **does not persist on Vercel**. Settings shows a warning in that case.

On the phone: open the site in Safari/Chrome → Share → **Add to Home Screen** for a full-screen app icon.

## Security

- One password, compared in constant time; failed attempts are rate-limited (8 per 15 minutes per IP).
- Session: HMAC-signed, `httpOnly`, `SameSite=Lax` cookie (30 days). It is verified **on the server** for every page, server action, export and backup, not only in the browser.
- Data: one Supabase table with Row Level Security on, no policies and no privileges for the public roles. Only the server reaches it with the service role key.
- `X-Frame-Options: DENY`, `noindex`, no referrer leaks.

## Project structure

```
src/app/(app)/          pages: home, allenamenti, alimentazione, impostazioni (protected)
src/app/login           login
src/app/api/export      PDF / PNG / JPG of a plan (GET saved, POST current editor state)
src/app/api/backup      JSON backup
src/components/         shell, home, plans (lists, share, preview), workouts, nutrition, settings, ui
src/lib/data            store.ts (Supabase / local file), repo.ts (plans, libraries), seed/library.ts
src/lib/domain          types, constants, validation (zod), workout and nutrition helpers
src/lib/pdf             PDF (react-pdf) and image (next/og + sharp) renderers
src/lib/auth            password + signed session
supabase/migrations     database (one table)
```

Scripts: `npm run dev` · `npm run build` · `npm run lint` · `npm run typecheck`.
