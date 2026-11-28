// Builds the frontend bundles into dist/.
//   node scripts/build.mjs           local / Docker (assets referenced from root)
//   PAGES=1 node scripts/build.mjs   GitHub Pages (relative asset refs + 404.html)
//
// Two apps are built from the same components:
//   index.html  -> app.js   : the full security lab (shop + training panel)
//   shop.html   -> shop.js   : the storefront on its own, no training (100% shop)
import {build} from 'esbuild';
import {mkdir, cp, readFile, writeFile} from 'node:fs/promises';

const pages = process.env.PAGES === '1';
const CSP = "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: https://picsum.photos https://fastly.picsum.photos; connect-src 'self'; object-src 'none'; base-uri 'self'; frame-ancestors 'none'";

await mkdir('dist', {recursive: true});

await build({
  entryPoints: {app: 'web/app.jsx', shop: 'web/shop.jsx'},
  bundle: true,
  minify: true,
  format: 'esm',
  splitting: true,
  outdir: 'dist',
  loader: {'.woff2': 'file'},
  assetNames: 'assets/[name]-[hash]',
});

// On Pages the site lives under /<repo>/, so asset refs must be relative.
async function emitHtml(src, dest) {
  let html = await readFile(src, 'utf8');
  if (pages) html = html.replace(/(href|src)="\/([^"]+)"/g, '$1="$2"');
  await writeFile(`dist/${dest}`, html);
}
await emitHtml('web/index.html', 'index.html');
await emitHtml('web/shop.html', 'shop.html');

await cp('web/assets', 'dist/assets', {recursive: true});
await writeFile('dist/_headers', `/*\n  X-Content-Type-Options: nosniff\n  Referrer-Policy: no-referrer\n  Content-Security-Policy: ${CSP}\n`);

if (pages) {
  // GitHub Pages serves 404.html for unknown paths; fall back to the lab shell.
  await cp('dist/index.html', 'dist/404.html');
  await writeFile('dist/.nojekyll', '');
}

console.log(`Built dist/ (${pages ? 'GitHub Pages' : 'local/Docker'})`);
