# jaredmellinger.com: notes for Claude

Read this before you change the site, then read the one file below that covers your area. Keep both true when you change how something works.

## The short version

- **Source of truth:** this repo, `Mellinman/Claude-Website-Data` on GitHub, branch `main`. Every file the site serves is in `public/`.
- **Hosting:** Cloudflare Worker `claude-website-data`, static files only.
- **Going live:** push to `main`. Cloudflare deploys it in about a minute. Any other branch gets a preview link and doesn't touch the live site.
- **Undo:** `git revert <commit>` and push.
- **Before every push:** `python3 tools/site.py check` (a few seconds). Fix what it reports.
- **After a push to `main`:** wait 90 seconds, then load the live page with `?v=2` on the end. Look at phone width too: Jared mostly uses his iPhone.
- **This repo is public.** Never commit a password, key or student ID.

Jared works from Claude chats, not from his own computer.

## Where the details are

| You are changing | Read first |
|---|---|
| Which page is which, or where a file lives | `docs/pages.md` |
| The `/tools` page or its cards | `docs/tools-page.md` |
| A calculator (`/beam`, `/units`, `/keys`, ...) | `docs/engineering-tools.md` |
| `/weld`, `/rods`, `/workmanship`, `/fits`, `/gdt` | `docs/shop-tools.md` |
| `/courses`, `/dining`, `/crowds`, `/rooms`, `/study`, `/sheets`, `/crunch`, `/grade`, `/swipes` | `docs/campus-tools.md` |
| The go-kart game (`/kart`) | `tools/kart/CLAUDE.md` |
| The drone simulator (`/drone-sim`) | `tools/drone-sim/CLAUDE.md`, and `tools/drone-sim/MAPS.md` for a map |
| Chess (`/chess`) | `workers/chess/CLAUDE.md` |
| A Worker, a route, DNS or anything on Cloudflare | `docs/cloudflare.md`, `workers/CLAUDE.md` |

## Files you must not edit by hand

| File | Edit this instead |
|---|---|
| `public/kart.html` | `tools/kart/index.html`, then `python3 tools/kart/tosite.py` |
| `public/drone-sim.html` | `tools/drone-sim/*.js` and `shell.html`, then `python3 tools/drone-sim/build.py` |
| `public/chess-media/app.html` | `workers/chess/`, then `npm test` there |
| `<header class="hd">` in any page | `NAV` in `tools/site.py`, then `python3 tools/site.py nav` |
| `public/study-data/sets.json` | `tools/add_study_set.py` |
| `public/sheets-data/sheets.json` | `tools/add_sheet.py` |

Data files that you do edit by hand: `public/courses-data/*.json`, `public/rooms-data/rooms.json`, and `public/js/ucla-terms.js` (quarter dates, add next year's each summer).

## How the pages are built

Plain HTML, one file per page, no build step and no framework. A page holds its own text, its own script and only the CSS that is unique to it. `public/gokart.html` is served at `/gokart`.

### Styles

Load order matters: later files override earlier ones, and the page's own `<style>` comes last.

| Page type | Stylesheets |
|---|---|
| Home, About, 404, `/onewheel`, `/weld`, `/rods`, `/workmanship` | `site.css` |
| Projects (`/gokart`, `/baja`, `/drones`, `/spline`, `/amradio`, `/metalwork`) | `site.css`, `project.css` |
| `/tools`, `/simulators`, larger tools (`/courses`, `/study`, `/rooms`, `/gdt`, `/fits`, ...) | `site.css`, `tool.css` |
| The 39 calculators | `site.css`, `tool.css`, `calc.css`, plus `/js/tool.js` |

- **A site-wide style change** goes in `public/css/site.css`. Colours are variables at the top (`--bg`, `--ink`, `--acc`, `--line`, ...). Older page-only rules still have the colours typed as hex, so also run `grep -rn "#B4410C" public/*.html` when you change one.
- **Don't add `calc.css` to a larger tool page.** Those pages have their own versions of `.btn`, `.seg`, `.chip`, `.in` and `.fl`.
- `/onewheel` also has `onewheel.css`, with generated class names (`.s6`, `.s7`, ...). Find a rule there by its value.
- Fonts: Inter (body), Space Grotesk (headings), IBM Plex Mono (labels), from Google Fonts.
- Look: content width 1080px, 24px side padding, white cards with a 12px radius, small uppercase mono labels in the accent colour.

### Scripts

- `public/js/tool.js` gives the calculators `$`, `esc`, `num`, `numFrac`, `frac`, `sig`, `load` and `save`. Don't declare those names again in a page that loads it: the page's script would stop with an error.
- Each tool saves its inputs in localStorage under `<page>.v1`. Keep the key when you edit a page, or visitors lose what they saved.
- `const` tables near the top of a page's script hold its data. The docs name them.

## Common jobs

**Edit text or a number:** `grep -rn "the text" public/*.html tools/ workers/`, change it, check, push.

**Change the nav or the name in the header:** `NAV` in `tools/site.py`, then `python3 tools/site.py nav`. The name links to `/about`; Projects is the way home.

**Add a calculator:**
1. Copy `public/units.html` to `public/<name>.html`. Change the title, description, content, script and storage key.
2. Keep `noindex`, the About section (Features, Design decisions) and the footer line: engineering and shop tools say "For reference only", UCLA tools say "Not affiliated with UCLA".
3. Add a card to `#moreTools` in `public/tools.html` and raise the count on the "More tools" card.
4. Add it to `docs/pages.md` and `docs/engineering-tools.md`.

**Add a project:**
1. Copy `public/amradio.html` to `public/yourproject.html`. Change the text, `<title>`, description and `og:` tags. Add `yourproject` to `PROJECTS` in `tools/site.py`.
2. Put photos in `public/yourproject-media/` (JPEG, about 1600px on the long side), with a 1200x630 `share-card.jpg`. Videos are `.mp4` under 25 MB with a `-poster.jpg` beside them.
3. Copy an `<a class="card-link">` card in `public/index.html`: link, cover, title, one line, three chips. The "Check out the tools" card stays last.
4. Add it to `docs/pages.md`.

**Remove a project:** delete its HTML and media folder, its card in `index.html`, its name in `tools/site.py` and its line in `docs/pages.md`.

**Replace a photo:** keep the file name. For a `share-card.jpg`, use a new name, because messaging apps cache it.

**Hide a tool:** delete its card from `tools.html`; the page keeps working at its address. Add its name to `hidden` in `tools/site.py`.

Add a line to `docs/changelog.md` for anything a visitor would notice.
