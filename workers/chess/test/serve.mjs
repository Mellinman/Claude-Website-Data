// Runs the Worker locally on port 8799 (password "test"), with public/ standing in for the site.
import { Miniflare } from 'miniflare';
import { readFileSync } from 'node:fs';
const at = p => new URL(p, import.meta.url);
export const mf = new Miniflare({
  port: 8799, modules: true, script: readFileSync(at('../dist/worker.js'), 'utf8'), compatibilityDate: '2026-04-07',
  durableObjects: { GAMES: { className: 'Game', useSQLite: true } }, bindings: { PASSWORD: 'test' },
  serviceBindings: { SITE: () => new Response(readFileSync(at('../../../public/chess-media/app.html'), 'utf8')) },
});
await mf.ready;
