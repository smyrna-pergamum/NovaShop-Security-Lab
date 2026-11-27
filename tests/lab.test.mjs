import {test} from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import net from 'node:net';
import {spawn} from 'node:child_process';
import {mkdirSync, rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';

const root = join(fileURLToPath(new URL('..', import.meta.url)));
const key = 'local-test-only';
const dataDir = join(tmpdir(), `novashop-lab-${process.pid}`);
const children = new Map();
let engine, target, gateway;
let enginePort, targetPort, gatewayPort;

function freePort() {
  return new Promise((res, rej) => {
    const s = net.createServer();
    s.listen(0, '127.0.0.1', () => {const p = s.address().port; s.close(() => res(p));});
    s.on('error', rej);
  });
}

function request(port, path, opts = {}) {
  return new Promise((resolve, reject) => {
    const req = http.request({host: '127.0.0.1', port, path, method: opts.method || 'GET', headers: opts.headers || {}}, res => {
      let data = '';
      res.on('data', c => data += c);
      res.on('end', () => resolve({status: res.statusCode || 0, headers: res.headers || {}, body: data}));
    });
    req.on('error', reject);
    if (opts.body) {req.setHeader('content-type', 'application/json'); req.end(JSON.stringify(opts.body));}
    else {req.end();}
  });
}

async function j(port, path, opts = {}) {
  const r = await request(port, path, opts);
  let body = {};
  try {body = JSON.parse(r.body);} catch {body = {raw: r.body};}
  return {status: r.status, body};
}

async function wait(port, path, tries = 150) {
  for (let i = 0; i < tries; i++) {
    try {if ((await j(port, path, {headers: {'x-internal-key': key}})).status === 200) return true;}
    catch {}
    await new Promise(r => setTimeout(r, 200));
  }
  return false;
}

function stopAll() {
  const kids = [...children.values()];
  for (const c of kids) {try {c.kill('SIGTERM');} catch {} }
  return new Promise(r => setTimeout(r, 1500)).then(() => {for (const c of kids) {try {c.kill('SIGKILL');} catch {} }});
}

test('lab stack security state and proxy flow', async () => {
  enginePort = await freePort(); targetPort = await freePort(); gatewayPort = await freePort();
  mkdirSync(dataDir, {recursive: true});
  const start = (name, args, extra) => {const c = spawn(process.execPath, args, {cwd: root, env: {...process.env, INTERNAL_KEY: key, DATA_DIR: dataDir, ...extra}, stdio: 'ignore'});children.set(name, c);return c;};
  engine = start('engine', ['server/engine.mjs'], {PORT: String(enginePort)});
  target = start('target', ['server/target.mjs'], {PORT: String(targetPort), ENGINE_URL: `http://127.0.0.1:${enginePort}`});
  gateway = start('gateway', ['server/gateway.mjs'], {PORT: String(gatewayPort), ENGINE_URL: `http://127.0.0.1:${enginePort}`, TARGET_URL: `http://127.0.0.1:${targetPort}`});
  const engineReady = await wait(enginePort, '/lab/state');
  const targetReady = await wait(targetPort, '/health');
  const gatewayReady = await wait(gatewayPort, '/lab/state');
  console.log('READY engine=' + engineReady + ' target=' + targetReady + ' gateway=' + gatewayReady);
  assert.ok(engineReady, 'engine did not become ready');
  assert.ok(targetReady, 'target did not become ready');
  assert.ok(gatewayReady, 'gateway did not become ready');
  try {
    const denied = await j(gatewayPort, '/lab/state');
    assert.equal(denied.status, 403);
    const ok = await j(gatewayPort, '/lab/state', {headers: {'x-internal-key': key}});
    assert.equal(ok.status, 200);
    assert.equal(ok.body.completed, 0);
    const reset = await j(gatewayPort, '/lab/reset', {method: 'POST', headers: {'x-internal-key': key, 'x-lab-request': '1'}, body: {}});
    assert.equal(reset.status, 200);
    const state = await j(gatewayPort, '/lab/state', {headers: {'x-internal-key': key}});
    assert.equal(state.body.completed, 0);
    const hint = await j(gatewayPort, '/lab/hint', {method: 'POST', headers: {'x-internal-key': key, 'x-lab-request': '1'}, body: {}});
    assert.equal(hint.status, 200);
    assert.equal(hint.body.hints[0], 1);
    const wrong = await j(gatewayPort, '/lab/flag', {method: 'POST', headers: {'x-internal-key': key, 'x-lab-request': '1'}, body: {flag: 'FLAG{synthetic}'}});
    assert.equal(wrong.status, 422);
    const fsmod = await import('node:fs/promises');
    const flagFile = JSON.parse(await fsmod.readFile(join(dataDir, 'state.json'), 'utf8'));
    const reset2 = await j(gatewayPort, '/lab/reset', {method: 'POST', headers: {'x-internal-key': key, 'x-lab-request': '1'}, body: {}});
    assert.equal(reset2.status, 200);
    const event = await j(gatewayPort, '/lab/event', {method: 'POST', headers: {'x-internal-key': key, 'x-lab-request': '1'}, body: {step: 1}});
    assert.equal(event.status, 200);
    const good = await j(gatewayPort, '/lab/flag', {method: 'POST', headers: {'x-internal-key': key, 'x-lab-request': '1'}, body: {flag: flagFile.flags[0]}});
    assert.equal(good.status, 200);
    const after = await j(gatewayPort, '/lab/state', {headers: {'x-internal-key': key}});
    assert.equal(after.body.completed, 1);
    const robots = await j(gatewayPort, '/robots.txt');
    assert.equal(robots.status, 200);
    assert.match(robots.body.raw, /User-agent: */);
    const backup = await j(gatewayPort, '/backup-config');
    assert.equal(backup.status, 200);
    assert.deepEqual(backup.body.files, ['.env.bak']);
    const unknown = await j(gatewayPort, '/lab/does-not-exist', {method: 'POST', headers: {'x-internal-key': key, 'x-lab-request': '1'}, body: {}});
    assert.equal(unknown.status, 404);
    const deniedVault = await j(targetPort, '/api/v1/vault-unlock', {method: 'POST', headers: {'x-internal-key': key, 'x-lab-request': '1'}, body: {password: 'summer2024'}});
    assert.equal(deniedVault.status, 401);
    const products = await j(gatewayPort, '/api/v1/products?category=tech');
    assert.equal(products.status, 200);
    assert.ok(Array.isArray(products.body.rows));
  } finally {
    await stopAll();
    rmSync(dataDir, {recursive: true, force: true});
  }
});
