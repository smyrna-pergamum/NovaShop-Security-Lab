// Starts the local NovaShop Security Lab stack: gateway, engine, target and bot.
// Usage: npm run lab
import {spawn} from 'node:child_process';
import {mkdirSync} from 'node:fs';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
const root = join(fileURLToPath(new URL('.', import.meta.url)), '..');
const key = process.env.INTERNAL_KEY || 'local-test-only';
const dataDir = process.env.DATA_DIR || join(root, '.sessions');
mkdirSync(dataDir, {recursive: true});
const children = new Map();
function start(name, args, extra = {}) {
  const child = spawn(process.execPath, args, {cwd: root, env: {...process.env, INTERNAL_KEY: key, DATA_DIR: dataDir, ...extra}, stdio: 'inherit'});
  children.set(name, child);
  child.on('exit', code => {children.delete(name); if (code !== 0 && children.size > 0){console.error(`${name} exited with ${code}`);shutdown(1);}});
  return child;
}
function shutdown(code = 0) {
  for (const child of children.values()) {try {child.kill('SIGTERM');} catch {}}
  setTimeout(() => process.exit(code), 1500).unref?.();
}
process.on('SIGINT', () => shutdown());
process.on('SIGTERM', () => shutdown());
const engine = start('engine', ['server/engine.mjs'], {PORT: '4101'});
const target = start('target', ['server/target.mjs'], {PORT: '4102', ENGINE_URL: 'http://127.0.0.1:4101'});
const gateway = start('gateway', ['server/gateway.mjs'], {PORT: '4100', ENGINE_URL: 'http://127.0.0.1:4101', TARGET_URL: 'http://127.0.0.1:4102'});
start('bot', ['server/bot.mjs'], {TARGET_URL: 'http://127.0.0.1:4102'});
async function ready(port, path = '/lab/state') {try {const r = await fetch(`http://127.0.0.1:${port}${path}`, {headers: {'x-internal-key': key}}); return r.ok;} catch {return false;}}
async function waitFor(port, tries = 100) {for (let i = 0; i < tries; i++) {if (await ready(port)) return true; await new Promise(r => setTimeout(r, 200));} return false;}
if (!(await waitFor(4100))) {console.error('NovaShop Security Lab did not become ready');shutdown(1);process.exit(1);}
console.log('NovaShop Security Lab is running. Gateway: http://127.0.0.1:4100');
console.log('Open http://127.0.0.1:4100 and start the training.');
await new Promise(() => {});
