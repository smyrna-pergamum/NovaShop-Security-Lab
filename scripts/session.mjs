// Starts the NovaShop lab without Docker: engine, target, gateway and bot.
// Usage: npm run lab   (open http://127.0.0.1:4100)
import {spawn} from 'node:child_process';
import {mkdirSync} from 'node:fs';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';

const root = join(fileURLToPath(new URL('.', import.meta.url)), '..');
const port = Number(process.env.PORT || 4100);
const ports = {gateway: port, engine: port + 1, target: port + 2};
const urls = {engine: `http://127.0.0.1:${ports.engine}`, target: `http://127.0.0.1:${ports.target}`};
const env = {
  ...process.env,
  INTERNAL_KEY: process.env.INTERNAL_KEY || 'local-test-only',
  DATA_DIR: process.env.DATA_DIR || join(root, '.sessions'),
};
mkdirSync(env.DATA_DIR, {recursive: true});

const children = new Map();
let stopping = false;

function start(name, script, extra, {optional = false} = {}) {
  const child = spawn(process.execPath, [script], {cwd: root, env: {...env, ...extra}, stdio: 'inherit'});
  children.set(name, child);
  child.on('exit', code => {
    children.delete(name);
    if (stopping) return;
    if (optional) {
      console.warn(`[lab] ${name} stopped (code ${code}). Run "npx playwright install chromium" to enable step 4.`);
      return;
    }
    console.error(`[lab] ${name} exited with code ${code}; stopping the lab`);
    shutdown(1);
  });
}

function shutdown(code = 0) {
  stopping = true;
  children.forEach(child => child.kill('SIGTERM'));
  setTimeout(() => process.exit(code), 1500).unref();
}
process.on('SIGINT', () => shutdown());
process.on('SIGTERM', () => shutdown());

async function waitForGateway(tries = 100) {
  for (let i = 0; i < tries; i++) {
    try {
      const r = await fetch(`http://127.0.0.1:${port}/lab/state`);
      if (r.ok) return true;
    } catch {
      // not up yet
    }
    await new Promise(resolve => setTimeout(resolve, 200));
  }
  return false;
}

start('engine', 'server/engine.mjs', {PORT: String(ports.engine), TARGET_URL: urls.target});
start('target', 'server/target.mjs', {PORT: String(ports.target), ENGINE_URL: urls.engine});
start('gateway', 'server/gateway.mjs', {PORT: String(port), ...{ENGINE_URL: urls.engine, TARGET_URL: urls.target}});
start('bot', 'server/bot.mjs', {TARGET_URL: urls.target, ENGINE_URL: urls.engine}, {optional: true});

if (!(await waitForGateway())) {
  console.error('[lab] NovaShop Security Lab did not become ready');
  shutdown(1);
} else {
  console.log(`[lab] NovaShop Security Lab is running: http://127.0.0.1:${port}`);
}
