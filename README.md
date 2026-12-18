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
  gokart.html       /gokart
  onewheel.html     /onewheel  (+ onewheel.css)
  baja.html         /baja
  amradio.html      /amradio
  metalwork.html    /metalwork
  drones.html       /drones
  404.html          shown for pages that don't exist
  gokart-media/     go-kart photos and videos
  onewheel-media/   Onewheel battery photo
  baja-media/       Baja gearbox test photos
  amradio-media/    AM radio photos and schematics
  metalwork-media/  metalwork photos
  drones-media/     drone photos, flight video and camera mount render
wrangler.jsonc      deploy settings (Cloudflare Worker "claude-website-data", static files only)
```

Pages are served without `.html`: `public/gokart.html` is `/gokart`.

Each page carries its own CSS in a `<style>` block (Onewheel uses `onewheel.css`), so a site-wide style change has to be made in every HTML file.

## Adding a project

1. Copy an existing project page (e.g. `public/amradio.html`) to `public/newproject.html` and edit it.
2. Put its photos in a new folder like `public/newproject-media/`.
3. Add a card for it in `public/index.html`.
4. Commit and push.

## Preview locally

```
npx wrangler dev
```

Then open http://localhost:8787.
