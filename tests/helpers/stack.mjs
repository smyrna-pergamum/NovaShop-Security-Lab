// Spawns engine, target, gateway (and optionally the bot) on free ports.
import net from 'node:net';
import {spawn} from 'node:child_process';
import {mkdtempSync, rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';

const root = fileURLToPath(new URL('../..', import.meta.url));
export const KEY = 'test-internal-key';

function freePort() {
  return new Promise((resolve, reject) => {
    const server = net.createServer();
    server.listen(0, '127.0.0.1', () => {
      const {port} = server.address();
      server.close(() => resolve(port));
    });
    server.on('error', reject);
  });
}

async function waitFor(url, tries = 150) {
  for (let i = 0; i < tries; i++) {
    try {
      if ((await fetch(url)).ok) return;
    } catch {
      // still starting
    }
    await new Promise(resolve => setTimeout(resolve, 100));
  }
  throw new Error(`${url} did not become ready`);
}

export async function startStack({bot = false, env = {}} = {}) {
  const [gatewayPort, enginePort, targetPort] = [await freePort(), await freePort(), await freePort()];
  const dataDir = mkdtempSync(join(tmpdir(), 'novashop-test-'));
  const engineUrl = `http://127.0.0.1:${enginePort}`;
  const targetUrl = `http://127.0.0.1:${targetPort}`;
  const base = {...process.env, INTERNAL_KEY: KEY, DATA_DIR: dataDir, ENGINE_URL: engineUrl, TARGET_URL: targetUrl, IDLE_EXIT: '0', ...env};
  const children = [];
  const run = (script, port) => {
    const child = spawn(process.execPath, [script], {cwd: root, env: {...base, PORT: String(port ?? '')}, stdio: process.env.LAB_DEBUG ? 'inherit' : 'ignore'});
    children.push(child);
    return child;
  };
  run('server/engine.mjs', enginePort);
  await waitFor(`${engineUrl}/health`);
  run('server/target.mjs', targetPort);
  await waitFor(`${targetUrl}/health`);
  run('server/gateway.mjs', gatewayPort);
  await waitFor(`http://127.0.0.1:${gatewayPort}/health`);
  if (bot) run('server/bot.mjs');
  const stop = async () => {
    children.forEach(child => child.kill('SIGTERM'));
    await new Promise(resolve => setTimeout(resolve, 500));
    children.forEach(child => child.kill('SIGKILL'));
    rmSync(dataDir, {recursive: true, force: true});
  };
  return {url: `http://127.0.0.1:${gatewayPort}`, engineUrl, targetUrl, dataDir, stop};
}

/** Lab client used by tests: JSON in, {status, data} out. */
export function client(base) {
  let token = '';
  const call = async (path, data, method = data ? 'POST' : 'GET') => {
    const response = await fetch(base + path, {
      method,
      headers: {'content-type': 'application/json', 'x-lab-request': '1', ...(token ? {authorization: `Bearer ${token}`} : {})},
      body: data ? JSON.stringify(data) : undefined,
    });
    const raw = await response.text();
    let parsed = raw;
    try {
      parsed = JSON.parse(raw);
    } catch {
      // plain text (robots.txt, .env.bak)
    }
    return {status: response.status, data: parsed};
  };
  return {call, setToken: value => (token = value)};
}

export const findFlag = value => JSON.stringify(value).match(/FLAG\{[^}"]+\}/)?.[0];
