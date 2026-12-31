# Cloudflare

## What's on Cloudflare, and what to leave alone

| Thing | What it is | Status |
|---|---|---|
| Worker `claude-website-data` | Serves jaredmellinger.com and www.jaredmellinger.com through zone routes `jaredmellinger.com/*` and `www.jaredmellinger.com/*`. Also at claude-website-data.jaredmellinger00.workers.dev | **Live.** Deployed from this repo |
| Zone `jaredmellinger.com` | DNS and routes for the domain | Live |
| Pages project `jaredmellinger` | An **older** copy of the site (only 5 pages). The domain is still listed on it, but the Worker routes take over, so it serves nothing on jaredmellinger.com | **Stale.** Don't deploy to it or edit it |
| Worker `gokart-media` / repo `Mellinman/gokart-media` | Older experiment for hosting go-kart media. The site doesn't use it: its media is in `public/gokart-media/` | Unused |
| Worker `ucla-rooms` | Serves `/api/rooms` (zone routes `jaredmellinger.com/api/rooms*` and `www.jaredmellinger.com/api/rooms*`), KV namespace `ucla-rooms`, crons `*/4 * * * *` and `13 9 * * *`. Source copy in `workers/ucla-rooms/` | **Live.** Deployed through the Cloudflare API, not by pushes |
| Worker `ucla-crowds` | Serves `/api/crowds` (zone routes `jaredmellinger.com/api/crowds*` and `www.jaredmellinger.com/api/crowds*`), D1 database `ucla-crowds`, cron `*/5 * * * *`. Source copy in `workers/ucla-crowds/` | **Live.** Deployed through the Cloudflare API, not by pushes |
| Worker `chess` | Serves `/chess` (zone routes `jaredmellinger.com/chess`, `/chess/*` and the same two on www), Durable Object class `Game`, secret `PASSWORD`, service binding `SITE` to `claude-website-data`. Source in `workers/chess/` | **Live.** Deployed through the Cloudflare API, not by pushes (the page itself is in `public/`, see "Chess") |
| Worker `deneve-menu` | Serves `/api/dining` and `/api/deneve` for /dining and Jared's phone widget, KV namespace `deneve-menu` (binding `MENU`), cron `7 * * * *`. **Its source is only on Cloudflare**, not in this repo | **Live.** Deployed through the Cloudflare API, not by pushes |
| Repo `Mellinman/pintpack-medi` | Older media repo for the Onewheel page | Unused by the site |

The Worker's version list includes versions 8–10 from Dec 17, 2026, labeled "temp source view / temp test (not deployed)". They were never deployed and can be ignored.

Don't upload assets to the Worker by hand through the API or dashboard. The next push to `main` overwrites anything that isn't in this repo.

## Confirming a deploy

- Cloudflare → Workers → `claude-website-data` → Deployments, or `GET /accounts/{account}/workers/scripts/claude-website-data/deployments`. A new one should appear within a minute or two of a push. It doesn't record the commit message, so match it by time.
- Local preview, if a machine has Node: `npx wrangler dev` serves the site at http://localhost:8787.
- Keep everything in this one repo: no separate media repos, and no Workers that patch pages.
