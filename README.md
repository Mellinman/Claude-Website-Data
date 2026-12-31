# jaredmellinger.com

The source for [jaredmellinger.com](https://jaredmellinger.com). Every file the site serves lives in `public/`.

**Updating the site from a Claude chat?** See [`CLAUDE.md`](CLAUDE.md). It says how the site is built and which file in `docs/` covers each part.

## How changes go live

1. Edit files in `public/` (on GitHub, or locally).
2. Commit and push to `main`.
3. Cloudflare picks up the push and deploys it automatically (Workers Builds runs `npx wrangler deploy`). It's live in about a minute.

Every commit is a saved version. To undo a change, revert that commit on GitHub and the previous version goes back up. Pushing to any other branch makes a preview link instead of changing the live site, so you can try things first.

## Where it's hosted

Cloudflare Worker `claude-website-data` (static files only) serves jaredmellinger.com and www.jaredmellinger.com. The older Cloudflare Pages project `jaredmellinger` and the `gokart-media` Worker/repo aren't used by the live site.

## Layout

```
public/            everything the site serves; public/gokart.html is /gokart
  css/             shared styles: site.css, tool.css, calc.css, project.css
  js/              shared scripts: tool.js (calculator helpers), ucla-terms.js (quarter dates)
  <name>-media/    photos and videos for a page
tools/             site.py (nav and checks), the game sources, scripts that add study sets and equation sheets
workers/           source of the separate Workers behind /chess, /api/dining, /api/crowds and /api/rooms
docs/              notes for each area, page map, change log
wrangler.jsonc     deploy settings
```

The full page list is in [`docs/pages.md`](docs/pages.md).

A site-wide style change goes in `public/css/site.css`. To change the nav, edit `NAV` in `tools/site.py` and run `python3 tools/site.py nav`. Before you push, run `python3 tools/site.py check`.

## Adding a project

To add a project, make a new branch in the Claude-Website-Data repo. Copy an existing page like `public/amradio.html` to `public/yourproject.html` and rewrite the text. Put its photos in a new `public/yourproject-media/` folder and point the `<img>` tags at `/yourproject-media/photo.jpg`. Then add a card for it to the projects grid in `public/index.html`, copying one of the existing `<a class="card-link">` blocks. Add its name to `PROJECTS` in `tools/site.py` and `docs/pages.md`.

Commit and push the branch, and Cloudflare gives you a preview link where you can check everything without touching the live site. When it looks right, merge the branch into `main` (or push straight to `main` for small edits). It goes live at jaredmellinger.com/yourproject in about a minute, and if anything breaks you can revert that commit on GitHub.

Keep everything in this one repo, with no more separate media repos or workers that patch pages, and keep each video under 25 MB because Cloudflare won't serve larger files.


## Preview locally

```
npx wrangler dev
```

Then open http://localhost:8787.
