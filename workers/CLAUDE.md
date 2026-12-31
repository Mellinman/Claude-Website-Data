# Workers

Three Workers behind parts of the site: `chess/`, `ucla-crowds/`, `ucla-rooms/`. **A push does not deploy them.** Upload through the Cloudflare API; the exact call and bindings are in each one's notes:

- `chess/`: `workers/chess/CLAUDE.md`
- `ucla-crowds/`: `docs/campus-tools.md`, "UCLA dining crowds"
- `ucla-rooms/`: `docs/campus-tools.md`, "UCLA open rooms"

`deneve-menu` (behind `/api/dining`) has no copy here. All of them are listed in `docs/cloudflare.md`.

After you upload a Worker, commit the same source here, so the copy and the live Worker match. Never write a secret in this repo: it is public.
