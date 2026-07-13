# Framer Viewer

A simple Next.js app that lets you map short, stable URLs to Framer (or any) preview pages — useful for sharing consistent preview links with QA testers without exposing the raw Framer URL.

## How it works

| Page | URL | Purpose |
|------|-----|---------|
| Admin | `/admin` | Add / delete rewrite rules |
| Viewer | `/<source>` | Full-screen iframe of the mapped destination |

## Getting started

```bash
npm install
npm run dev
```

Then open [http://localhost:3000/admin](http://localhost:3000/admin).

## Adding a rewrite

On the Admin page fill in:

- **Source path** — the path QA testers will visit, e.g. `/securingai`
- **Destination URL** — the real Framer URL, e.g. `https://orange-sheets-502305.framer.app/securingai`

Click **Add Rewrite**. The tester can now open `http://localhost:3000/securingai` and see the Framer page in a full-screen iframe.

Rewrites are persisted to `data/rewrites.json`:

```json
{
  "rewrites": [
    {
      "source": "/securingai",
      "destination": "https://orange-sheets-502305.framer.app/securingai"
    }
  ]
}
```

## Project structure

```
pages/
  index.js          → redirects to /admin
  admin.js          → admin UI
  [...slug].js      → viewer (full-screen iframe)
  api/
    rewrites.js     → REST API (GET / POST / DELETE)
data/
  rewrites.json     → persisted rewrite rules
```
