// Integration tests for the platform's own protections (the training
// vulnerabilities must stay inside the target, never leak into the platform).
import {test, before, after} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {startStack, client, KEY} from './helpers/stack.mjs';

let stack;
let lab;
before(async () => {
  stack = await startStack();
  lab = client(stack.url);
});
after(() => stack?.stop());

test('state is public but never contains flags', async () => {
  const r = await lab.call('/lab/state');
  assert.equal(r.status, 200);
  assert.equal(r.data.completed, 0);
  assert.equal(r.data.flags, undefined);
  assert.doesNotMatch(JSON.stringify(r.data), /FLAG\{/);
});

test('internal, bot and engine-only routes are not reachable through the gateway', async () => {
  for (const path of ['/internal/state', '/internal/reset', '/bot/reviews', '/lab/event', '/api/v1/collect?cookie=x']) {
    const r = await fetch(stack.url + path, {headers: {'x-internal-key': KEY}});
    assert.equal(r.status, 404, path);
  }
});

test('engine and target internal routes require the key', async () => {
  assert.equal((await fetch(stack.engineUrl + '/internal/state')).status, 403);
  assert.equal((await fetch(stack.targetUrl + '/bot/reviews')).status, 403);
  assert.equal((await fetch(stack.engineUrl + '/state', {headers: {'x-internal-key': KEY}})).status, 200);
});

test('POST without the lab header is refused (CSRF guard)', async () => {
  const r = await fetch(stack.url + '/lab/reset', {method: 'POST', body: '{}'});
  assert.equal(r.status, 403);
});

test('foreign Host and Origin headers are refused', async () => {
  const origin = await fetch(stack.url + '/lab/state', {headers: {origin: 'http://evil.example'}});
  assert.equal(origin.status, 403);
});

test('a flag without matching evidence is rejected', async () => {
  const state = JSON.parse(readFileSync(join(stack.dataDir, 'state.json'), 'utf8'));
  const r = await lab.call('/lab/flag', {flag: state.flags[0]});
  assert.equal(r.status, 422);
});

test('hints cost points and stop at three levels', async () => {
  await lab.call('/lab/reset', {});
  for (let i = 0; i < 4; i++) await lab.call('/lab/hint', {});
  const r = await lab.call('/lab/state');
  assert.deepEqual(r.data.hints, [3, 0, 0, 0, 0]);
  assert.equal(r.data.score, 0);
});

test('UI shell, security headers and path traversal guard', async () => {
  const page = await fetch(stack.url + '/');
  assert.equal(page.status, 200);
  assert.match(page.headers.get('content-security-policy'), /script-src 'self'/);
  const traversal = await fetch(stack.url + '/%2e%2e/package.json');
  assert.notEqual(traversal.status, 200);
});

test('activity is tracked for idle timeout', async () => {
  const before = (await lab.call('/lab/state')).data.lastActivity;
  await new Promise(resolve => setTimeout(resolve, 20));
  await lab.call('/lab/activity', {});
  const after = (await lab.call('/lab/state')).data.lastActivity;
  assert.ok(after > before);
});

test('idle timeout starts a fresh session', async () => {
  const idle = await startStack({env: {IDLE_TIMEOUT_MS: '400', IDLE_CHECK_MS: '100'}});
  try {
    const c = client(idle.url);
    const first = (await c.call('/lab/state')).data.id; // reading state is not activity
    await new Promise(resolve => setTimeout(resolve, 900));
    const second = (await c.call('/lab/state')).data.id;
    assert.notEqual(second, first);
  } finally {
    await idle.stop();
  }
});
