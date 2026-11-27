import {test} from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';

async function request(host, port, path, opts = {}) {
  return new Promise((resolve, reject) => {
    const req = http.request({hostname: host, port, path, method: opts.method || 'GET', headers: opts.headers || {}}, res => {
      let data = '';
      res.on('data', c => data += c);
      res.on('end', () => resolve({status: res.statusCode || 0, body: data}));
    });
    req.on('error', reject);
    if (opts.body) {req.setHeader('content-type', 'application/json'); req.end(JSON.stringify(opts.body));}
    else {req.end();}
  });
}

test('docker e2e: gateway exposes lab state behind internal key', async () => {
  const denied = await request('localhost', 4100, '/lab/state');
  assert.equal(denied.status, 403);
  const ok = await request('localhost', 4100, '/lab/state', {headers: {'x-internal-key': 'local-test-only'}});
  assert.equal(ok.status, 200);
});

test('docker e2e: robots.txt is served by gateway', async () => {
  const r = await request('localhost', 4100, '/robots.txt');
  assert.equal(r.status, 200);
});
