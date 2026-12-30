// Builds public/chess-media/app.html (goes live with a push) and dist/worker.js (uploaded with the Cloudflare API).
import { build, transform } from 'esbuild';
import { readFileSync as r, writeFileSync as w } from 'node:fs';
process.chdir(import.meta.dirname);
const css = (await transform(r('style.css', 'utf8'), { loader: 'css', minify: true })).code.trim();
const js = (await transform(r('app.js', 'utf8'), { minify: true, minifyIdentifiers: false, charset: 'utf8' })).code.trim();
w('../../public/chess-media/app.html', r('page.html', 'utf8').replace('/*CSS*/', () => css).replace('/*JS*/', () => js));
await build({ entryPoints: ['worker.js'], outfile: 'dist/worker.js', bundle: true, format: 'esm', minify: true, charset: 'utf8', external: ['cloudflare:workers'], loader: { '.html': 'text', '.txt': 'text' } });
console.log('worker', r('dist/worker.js').length, 'bytes');
