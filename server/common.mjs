// Shared helpers for the NovaShop lab services (engine, target, gateway).
import http from 'node:http';
import {randomBytes, createHmac, timingSafeEqual} from 'node:crypto';

export const secret = process.env.INTERNAL_KEY || 'local-test-only';
const MAX_BODY_BYTES = 16 * 1024;

export const token = () => randomBytes(18).toString('hex');

export function json(res, status, data) {
  res.writeHead(status, {'content-type': 'application/json', 'cache-control': 'no-store'});
  res.end(JSON.stringify(data));
}

export function text(res, status, data, type = 'text/plain; charset=utf-8') {
  res.writeHead(status, {'content-type': type, 'cache-control': 'no-store'});
  res.end(data);
}

/** Constant-time string comparison. */
export function equal(a, b) {
  const x = Buffer.from(String(a));
  const y = Buffer.from(String(b));
  return x.length === y.length && timingSafeEqual(x, y);
}

export const hasInternalKey = req => equal(req.headers['x-internal-key'] || '', secret);

export async function body(req) {
  let raw = '';
  for await (const chunk of req) {
    raw += chunk;
    if (raw.length > MAX_BODY_BYTES) throw new Error('Body too large');
  }
  if (!raw) return {};
  const parsed = JSON.parse(raw);
  return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
}

export function serve(name, handler, port) {
  const server = http.createServer(async (req, res) => {
    try {
      await handler(req, res, new URL(req.url, 'http://lab'));
    } catch (error) {
      if (process.env.LAB_DEBUG) console.error(`[${name}]`, error);
      if (!res.headersSent) json(res, 400, {error: 'invalid_request'});
      else res.end();
    }
  });
  server.listen(port, '0.0.0.0', () => console.log(`[${name}] listening on ${port}`));
  return server;
}

/** Calls an internal service with the shared key. Returns parsed JSON. */
export async function internal(base, path, data) {
  const response = await fetch(base + path, {
    method: data ? 'POST' : 'GET',
    headers: {'x-internal-key': secret, 'content-type': 'application/json'},
    body: data ? JSON.stringify(data) : undefined,
    signal: AbortSignal.timeout(5000),
  });
  if (!response.ok) throw new Error(`${path} returned ${response.status}`);
  return response.json();
}

export const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

/** Retries fn until it resolves or attempts run out (used while siblings start). */
export async function retry(fn, attempts = 60, delay = 500) {
  for (let i = 1; ; i++) {
    try {
      return await fn();
    } catch (error) {
      if (i >= attempts) throw error;
      await sleep(delay);
    }
  }
}

/**
 * Exits the process once the engine has been unreachable for several checks.
 * In Docker the engine stops itself after the idle timeout; siblings follow it,
 * so the whole lab instance stops (spec 5: automatic session termination).
 */
export function followEngine(engineUrl, name, {interval = 15000, failures = 4} = {}) {
  if (process.env.IDLE_EXIT !== '1') return;
  let missed = 0;
  setInterval(async () => {
    try {
      const r = await fetch(engineUrl + '/health', {signal: AbortSignal.timeout(3000)});
      missed = r.ok ? 0 : missed + 1;
    } catch {
      missed += 1;
    }
    if (missed >= failures) {
      console.log(`[${name}] engine stopped; shutting down this lab instance`);
      process.exit(0);
    }
  }, interval).unref();
}

// Minimal HS256 JWT, enough for the training scenario.
export function sign(payload, key) {
  const head = Buffer.from('{"alg":"HS256","typ":"JWT"}').toString('base64url');
  const data = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = createHmac('sha256', key).update(`${head}.${data}`).digest('base64url');
  return `${head}.${data}.${sig}`;
}

export function verify(jwt, key) {
  try {
    const [head, data, sig] = String(jwt).split('.');
    const expected = createHmac('sha256', key).update(`${head}.${data}`).digest('base64url');
    if (!equal(expected, sig)) return null;
    const payload = JSON.parse(Buffer.from(data, 'base64url'));
    return payload.exp > Date.now() / 1000 ? payload : null;
  } catch {
    return null;
  }
}
