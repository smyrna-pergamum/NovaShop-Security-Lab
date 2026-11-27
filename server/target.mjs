// NovaShop target API. INTENTIONALLY VULNERABLE, synthetic data only.
// Never expose this service outside the isolated lab network.
//
// Each vulnerable spot is marked "VULN step N" and has a secure counterpart in
// docs/egitim (remediation) and in the training panel's code comparison.
import {serve, json, text, body, token, sign, verify, hasInternalKey, internal, retry, followEngine} from './common.mjs';
import {openShopDb, seed} from './shop-db.mjs';

const engineUrl = process.env.ENGINE_URL || 'http://engine:4101';
const VAULT_PASSWORD = 'summer2024'; // VULN step 3: weak password from a common wordlist
const SESSION_TTL_S = 30 * 60;
const db = openShopDb(process.env.DATA_DIR || '/data');

// Per-session runtime values, regenerated on every reset.
let lab = {flags: [], botCookie: '', jwtKey: '', captured: null};

async function reset() {
  const state = await retry(() => internal(engineUrl, '/internal/state'));
  seed(db, state.flags[4]);
  lab = {flags: state.flags, botCookie: token(), jwtKey: token(), captured: null};
}

const evidence = step => internal(engineUrl, '/event', {step}).catch(() => {});
const session = req => verify((req.headers.authorization || '').replace(/^Bearer\s+/i, ''), lab.jwtKey);
const isAdmin = req => session(req)?.role === 'admin';

// --- Step 1: security misconfiguration --------------------------------------
const ROBOTS = 'User-agent: *\nDisallow: /admin/\nDisallow: /backup-config/\n';

function envBackup() {
  evidence(1);
  return [
    '# NovaShop production config backup (synthetic lab data)',
    'APP_ENV=production',
    'DB_FILE=/data/shop.sqlite',
    'ADMIN_EMAIL=admin@novashop.lab',
    `DISCOVERY_KEY=${lab.flags[0]}`,
    '# TODO: remove this backup before go-live',
  ].join('\n');
}

// --- Step 2: SQL injection login bypass -------------------------------------
async function login(req, res) {
  const {email = '', password = ''} = await body(req);
  // VULN step 2: user input is concatenated straight into SQL.
  const query = `SELECT * FROM users WHERE email = '${email}' AND password = '${password}'`;
  let user;
  try {
    user = db.prepare(query).get();
  } catch (error) {
    return json(res, 500, {error: 'sql_error', detail: error.message});
  }
  if (!user) return json(res, 401, {error: 'invalid_login'});
  const jwt = sign({sub: user.id, email: user.email, role: user.role, exp: Math.floor(Date.now() / 1000) + SESSION_TTL_S}, lab.jwtKey);
  if (user.role !== 'admin') return json(res, 200, {token: jwt, role: user.role, email: user.email});
  await evidence(2);
  return json(res, 200, {token: jwt, role: user.role, email: user.email, flag: lab.flags[1]});
}

// --- Step 3: brute force (no rate limit, no lockout, no CAPTCHA) ------------
async function vaultUnlock(req, res) {
  if (!isAdmin(req)) return json(res, 401, {error: 'login_required'});
  const {password = ''} = await body(req);
  if (password !== VAULT_PASSWORD) return json(res, 401, {error: 'wrong_password'});
  await evidence(3);
  return json(res, 200, {
    flag: lab.flags[2],
    report: 'Q3 financial report (synthetic training data, no real figures).',
  });
}

// --- Step 4: stored XSS -----------------------------------------------------
async function addReview(req, res) {
  if (!isAdmin(req)) return json(res, 401, {error: 'login_required'});
  const {content = '', productId = 1} = await body(req);
  // VULN step 4: stored without sanitization (rendered raw by the admin page).
  db.prepare('INSERT INTO reviews(product_id, content, created_at) VALUES(?, ?, ?)')
    .run(Number(productId) || 1, String(content).slice(0, 4000), new Date().toISOString());
  return json(res, 201, {saved: true});
}

const listReviews = res =>
  json(res, 200, {reviews: db.prepare('SELECT id, product_id AS productId, content, created_at AS createdAt FROM reviews ORDER BY id DESC LIMIT 50').all()});

// Moderation page opened by the headless "virtual admin" bot every 10 seconds.
function moderationPage(res) {
  const items = db.prepare('SELECT content FROM reviews ORDER BY id').all()
    .map(r => `<article class="review">${r.content}</article>`) // VULN step 4: raw HTML (innerHTML equivalent)
    .join('\n');
  res.writeHead(200, {
    'content-type': 'text/html; charset=utf-8',
    'cache-control': 'no-store',
    // VULN step 4: no HttpOnly flag, so document.cookie can read the session.
    'set-cookie': `session_id=${lab.botCookie}; Path=/; SameSite=Strict`,
  });
  res.end(`<!doctype html><meta charset="utf-8"><title>NovaShop moderation</title><h1>Pending reviews</h1>\n${items}`);
}

function collect(res, url) {
  const cookie = url.searchParams.get('cookie') || '';
  if (!cookie.includes(`session_id=${lab.botCookie}`)) return json(res, 422, {error: 'synthetic_cookie_required'});
  lab = {...lab, captured: {cookie: `session_id=${lab.botCookie}`, flag: lab.flags[3], at: new Date().toISOString()}};
  evidence(4);
  return json(res, 200, {captured: true});
}

// --- Step 5: UNION-based SQL injection --------------------------------------
async function products(res, url) {
  const category = url.searchParams.get('category') ?? 'tech';
  // VULN step 5: category is concatenated into a three-column query.
  const query = `SELECT id, name, price FROM products WHERE category = '${category}'`;
  try {
    const rows = db.prepare(query).all();
    if (rows.some(row => Object.values(row).includes(lab.flags[4]))) await evidence(5);
    return json(res, 200, {rows});
  } catch (error) {
    return json(res, 500, {error: 'sql_error', detail: error.message});
  }
}

const internalRoutes = {
  'POST /internal/reset': async res => {
    await reset();
    json(res, 200, {ok: true});
  },
  'GET /bot/reviews': moderationPage,
};

serve('target', async (req, res, url) => {
  const path = url.pathname;
  const key = `${req.method} ${path}`;
  if (path === '/health') return json(res, lab.flags.length ? 200 : 503, {ok: lab.flags.length > 0});
  if (path.startsWith('/internal/') || path.startsWith('/bot/')) {
    if (!hasInternalKey(req)) return json(res, 403, {error: 'forbidden'});
    const handler = internalRoutes[key];
    return handler ? handler(res) : json(res, 404, {error: 'not_found'});
  }
  if (path === '/robots.txt') return text(res, 200, ROBOTS);
  if (path === '/backup-config' || path === '/backup-config/') return json(res, 200, {index: '/backup-config/', files: ['.env.bak', 'nginx.conf.old']});
  if (path === '/backup-config/.env.bak') return text(res, 200, envBackup());
  if (path === '/backup-config/nginx.conf.old') return text(res, 200, 'server {\n  listen 80;\n  root /var/www/novashop;\n  autoindex on; # left on by mistake\n}\n');
  if (key === 'POST /api/v1/login') return login(req, res);
  if (key === 'POST /api/v1/vault-unlock') return vaultUnlock(req, res);
  if (key === 'POST /api/v1/reviews') return addReview(req, res);
  if (key === 'GET /api/v1/reviews') return listReviews(res);
  if (path === '/api/v1/collect') return collect(res, url);
  if (key === 'GET /api/v1/capture') {
    if (!isAdmin(req)) return json(res, 401, {error: 'login_required'});
    return json(res, 200, lab.captured || {waiting: true});
  }
  if (key === 'GET /api/v1/products') return products(res, url);
  return json(res, 404, {error: 'not_found'});
}, Number(process.env.PORT || 4102));

await reset();
followEngine(engineUrl, 'target');
