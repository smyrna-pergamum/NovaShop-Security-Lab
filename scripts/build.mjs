import {build} from 'esbuild';
import {mkdir,cp,writeFile} from 'node:fs/promises';
await mkdir('dist',{recursive:true});
await build({entryPoints:['web/app.jsx'],bundle:true,minify:true,outfile:'dist/app.js',loader:{'.woff2':'file'},assetNames:'assets/[name]-[hash]'});
await cp('web/index.html','dist/index.html');
await cp('web/assets','dist/assets',{recursive:true});
await writeFile('dist/_headers','/*\n  X-Content-Type-Options: nosniff\n  Referrer-Policy: no-referrer\n  Content-Security-Policy: default-src \'self\'; script-src \'self\'; style-src \'self\' \'unsafe-inline\'; img-src \'self\' data:; connect-src \'self\'; object-src \'none\'; base-uri \'self\'; frame-ancestors \'none\'\n');
console.log('Built dist/');
