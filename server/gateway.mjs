// Public entry point: serves the built UI and proxies a fixed allowlist of
// routes to the engine (/lab/*) and to the vulnerable target.
import {readFile} from 'node:fs/promises';
import {resolve, extname, sep} from 'node:path';
import {serve, json, body, secret, followEngine} from './common.mjs';

const root = resolve(process.env.STATIC_DIR || 'dist');
const engineUrl = process.env.ENGINE_URL || 'http://engine:4101';
const targetUrl = process.env.TARGET_URL || 'http://target:4102';
const allowedHosts = new Set((process.env.ALLOWED_HOSTS || 'localhost,127.0.0.1,[::1]').split(',').map(h => h.trim()));
const UPSTREAM_TIMEOUT_MS = 8000;

const engineRoutes = new Set(['GET /lab/state', 'POST /lab/flag', 'POST /lab/hint', 'POST /lab/reset', 'POST /lab/activity']);
const targetRoutes = new Set([
  'GET /robots.txt', 'GET /backup-config', 'GET /backup-config/', 'GET /backup-config/.env.bak', 'GET /backup-config/nginx.conf.old',
  'POST /api/v1/login', 'POST /api/v1/vault-unlock', 'GET /api/v1/reviews', 'POST /api/v1/reviews',
  'GET /api/v1/capture', 'GET /api/v1/products',
]);

const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.jpg': 'image/jpeg',
  '.png': 'image/png', '.svg': 'image/svg+xml', '.json': 'application/json', '.woff2': 'font/woff2',
};

const SECURITY_HEADERS = {
  'x-content-type-options': 'nosniff',
  'referrer-policy': 'no-referrer',
  'x-frame-options': 'DENY',
  'content-security-policy': "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: https://picsum.photos https://fastly.picsum.photos; connect-src 'self'; object-src 'none'; base-uri 'self'; frame-ancestors 'none'",
};

const hostOf = req => (req.headers.host || '').replace(/:\d+$/, '');
const touch = () => fetch(engineUrl + '/activity', {method: 'POST', headers: {'x-internal-key': secret}}).catch(() => {});

async function forward(req, res, url, isEngine) {
  // Custom header blocks cross-site form posts against the learner's lab.
  if (req.method === 'POST' && req.headers['x-lab-request'] !== '1') return json(res, 403, {error: 'request_header_required'});
  const path = url.pathname;
  if (path !== '/lab/state') touch();
  const data = req.method === 'POST' ? await body(req) : undefined;
  const headers = {
    'content-type': 'application/json',
    ...(isEngine ? {'x-internal-key': secret} : {}),
    ...(req.headers.authorization ? {authorization: req.headers.authorization} : {}),
  };
  const upstream = (isEngine ? engineUrl + path.replace('/lab', '') : targetUrl + path) + url.search;
  let response;
  try {
    response = await fetch(upstream, {method: req.method, headers, body: data && JSON.stringify(data), signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS)});
  } catch {
    return json(res, 502, {error: 'upstream_unavailable'});
  }
  if (path === '/lab/reset' && response.ok) {
    const reseeded = await fetch(targetUrl + '/internal/reset', {method: 'POST', headers: {'x-internal-key': secret}}).catch(() => null);
    if (!reseeded?.ok) return json(res, 502, {error: 'target_reset_failed'});
  }
  res.writeHead(response.status, {'content-type': response.headers.get('content-type') || 'application/json', 'cache-control': 'no-store'});
  return res.end(await response.text());
}

async function staticFile(res, pathname) {
  let decoded;
  try {
    decoded = decodeURIComponent(pathname === '/' ? '/index.html' : pathname);
  } catch {
    return json(res, 400, {error: 'invalid_path'});
  }
  const file = resolve(root, '.' + decoded);
  if (!file.startsWith(root + sep)) return json(res, 403, {error: 'forbidden'});
  try {
    const data = await readFile(file);
    res.writeHead(200, {'content-type': MIME[extname(file)] || 'application/octet-stream'});
    return res.end(data);
  } catch {
    // Client-side routes fall back to the app shell.
    if (!extname(file)) return staticFile(res, '/');
    return json(res, 404, {error: 'not_found'});
  }
}

serve('gateway', async (req, res, url) => {
  if (!allowedHosts.has(hostOf(req))) return json(res, 403, {error: 'host_not_allowed'});
  if (req.headers.origin && req.headers.origin !== `http://${req.headers.host}`) return json(res, 403, {error: 'origin_not_allowed'});
  Object.entries(SECURITY_HEADERS).forEach(([name, value]) => res.setHeader(name, value));
  const path = url.pathname;
  if (path === '/health') return json(res, 200, {ok: true});
  if (path === '/lab/config') return json(res, 200, {mode: 'docker'});
  const key = `${req.method} ${path}`;
  if (engineRoutes.has(key)) return forward(req, res, url, true);
  if (targetRoutes.has(key)) return forward(req, res, url, false);
  if (/^\/(lab|api|internal|bot)(\/|$)/.test(path)) return json(res, 404, {error: 'not_found'});
  if (req.method !== 'GET' && req.method !== 'HEAD') return json(res, 405, {error: 'method_not_allowed'});
  // The storefront-only build (100% shop, no training panel).
  if (path === '/shop' || path === '/shop/') return staticFile(res, '/shop.html');
  return staticFile(res, path);
}, Number(process.env.PORT || 4100));

followEngine(engineUrl, 'gateway');
