# jaredmellinger.com

The source for [jaredmellinger.com](https://jaredmellinger.com). Every file the site serves lives in `public/`.

**Updating the site from a Claude chat?** See [`CLAUDE.md`](CLAUDE.md). It has the full map of the site, how pages are styled, what's on Cloudflare and what to leave alone.

## How changes go live

1. Edit files in `public/` (on GitHub, or locally).
2. Commit and push to `main`.
3. Cloudflare picks up the push and deploys it automatically (Workers Builds runs `npx wrangler deploy`). It's live in about a minute.

Every commit is a saved version. To undo a change, revert that commit on GitHub and the previous version goes back up. Pushing to any other branch makes a preview link instead of changing the live site, so you can try things first.

## Where it's hosted

Cloudflare Worker `claude-website-data` (static files only) serves jaredmellinger.com and www.jaredmellinger.com. The older Cloudflare Pages project `jaredmellinger` and the `gokart-media` Worker/repo aren't used by the live site.

## Layout

```
public/
  index.html        homepage (project cards)
  about.html        /about
  simulators.html   /simulators
  gokart.html       /gokart
  onewheel.html     /onewheel  (+ onewheel.css)
  baja.html         /baja
  amradio.html      /amradio
  metalwork.html    /metalwork
  drones.html       /drones
  spline.html       /spline
  sheets.html       /sheets (equation sheets by class; files in sheets/, list in sheets-data/sheets.json, added with tools/add_sheet.py)
  study.html        /study  (flashcards; sets in study-data/sets.json, added with tools/add_study_set.py)
  404.html          shown for pages that don't exist
  gokart-media/     go-kart photos and videos
  onewheel-media/   Onewheel battery photo
  baja-media/       Baja gearbox test photos
  amradio-media/    AM radio photos and schematics
  metalwork-media/  metalwork photos
  drones-media/     drone photos, flight video and camera mount render
  spline-media/     driveshaft spline test CAD, load cell photo and drawings
wrangler.jsonc      deploy settings (Cloudflare Worker "claude-website-data", static files only)
```

Pages are served without `.html`: `public/gokart.html` is `/gokart`.

Each page carries its own CSS in a `<style>` block (Onewheel uses `onewheel.css`), so a site-wide style change has to be made in every HTML file.

## Adding a project

To add a project, make a new branch in the Claude-Website-Data repo. Copy an existing page like `public/amradio.html` to `public/yourproject.html` and rewrite the text. Put its photos in a new `public/yourproject-media/` folder and point the `<img>` tags at `/yourproject-media/photo.jpg`. Then add a card for it to the projects grid in `public/index.html`, copying one of the existing `<a class="card-link">` blocks.

Commit and push the branch, and Cloudflare gives you a preview link where you can check everything without touching the live site. When it looks right, merge the branch into `main` (or push straight to `main` for small edits). It goes live at jaredmellinger.com/yourproject in about a minute, and if anything breaks you can revert that commit on GitHub.

Keep everything in this one repo, with no more separate media repos or workers that patch pages, and keep each video under 25 MB because Cloudflare won't serve larger files.


## Preview locally

```
npx wrangler dev
```

Then open http://localhost:8787.
