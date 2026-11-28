// In-browser simulation used when no lab gateway is present (static hosting).
// It mirrors the server's exploit logic but runs entirely client-side, so the
// deployed demo teaches the same five steps without any vulnerable backend.
// Deliberately bounded: no eval, no Function, no raw HTML injection, no network.
import {catalogue} from './lib/catalogue.js';
import {productNames} from './i18n.js';
const KEY = 'novashop-demo-v2';
const STEPS = 5;
const SESSION_MS = 30 * 60 * 1000;

const id = () => Array.from(crypto.getRandomValues(new Uint8Array(12)), n => n.toString(16).padStart(2, '0')).join('');

export function createState() {
  const now = Date.now();
  return {
    id: id(),
    flags: Array.from({length: STEPS}, (_, i) => `FLAG{${i + 1}_${id()}}`),
    completed: 0,
    hints: Array(STEPS).fill(0),
    evidence: Array(STEPS).fill(false),
    startedAt: now,
    lastActivity: now,
    admin: false,
    reviews: [{id: 1, productId: 1, content: 'Great sound for the price. Delivery was quick.'}],
    xssAt: 0,
    captured: null,
    cookie: id(),
  };
}

const LOGIN_BYPASS = /'\s*OR\s+1\s*=\s*1\s*(--|#)/i;
const XSS_PAYLOAD = /<script>[\s\S]*collect\?cookie=['"]?\s*\+\s*encodeuricomponent\(document\.cookie\)/i;
const UNION_READ = /'\s+UNION\s+SELECT\s+id\s*,\s*secret\s*,\s*0\s+FROM\s+master_secrets\s*(--|#)/i;

export class Demo {
  constructor(storage = globalThis.localStorage) {
    this.storage = storage;
    try {
      this.s = JSON.parse(storage?.getItem(KEY));
    } catch {
      this.s = null;
    }
    if (!this.s || this.s.flags?.length !== STEPS || !Array.isArray(this.s.hints)) this.s = createState();
    this.save();
  }

  save() {
    try {
      this.storage?.setItem(KEY, JSON.stringify(this.s));
    } catch {
      // storage blocked: simulation still works for this page view
    }
  }

  state() {
    const score = Math.max(0, this.s.completed * 100 - this.s.hints.reduce((sum, n) => sum + n * 10, 0));
    return {id: this.s.id, completed: this.s.completed, hints: this.s.hints, score, startedAt: this.s.startedAt, lastActivity: this.s.lastActivity, idleTimeoutMs: SESSION_MS};
  }

  event(step) {
    if (this.s.completed === step - 1) this.s.evidence[step - 1] = true;
  }

  request(path, data, method = 'GET') {
    const s = this.s;
    const url = new URL(path, 'https://novashop.lab');
    const p = url.pathname;
    if (Date.now() - s.lastActivity > SESSION_MS && p !== '/lab/reset') return {status: 410, data: {error: 'expired'}};
    if (!['/lab/state', '/api/v1/capture', '/api/v1/reviews'].includes(p)) s.lastActivity = Date.now();

    const out = (status, result) => { this.save(); return {status, data: result}; };

    if (p === '/lab/reset') { this.s = createState(); return out(200, this.state()); }
    if (p === '/lab/state' || p === '/lab/activity') return out(200, this.state());
    if (p === '/lab/hint') { if (s.completed < STEPS) s.hints[s.completed] = Math.min(3, s.hints[s.completed] + 1); return out(200, this.state()); }
    if (p === '/lab/flag') {
      if (s.completed < STEPS && s.evidence[s.completed] && data?.flag === s.flags[s.completed]) { s.completed++; return out(200, this.state()); }
      return out(422, {error: 'wrong_flag'});
    }
    if (p === '/robots.txt') return out(200, 'User-agent: *\nDisallow: /admin/\nDisallow: /backup-config/\n');
    if (p === '/backup-config' || p === '/backup-config/') return out(200, {index: '/backup-config/', files: ['.env.bak', 'nginx.conf.old']});
    if (p === '/backup-config/.env.bak') { this.event(1); return out(200, `# NovaShop production config backup (synthetic lab data)\nAPP_ENV=production\nADMIN_EMAIL=admin@novashop.lab\nDISCOVERY_KEY=${s.flags[0]}\n# TODO: remove this backup before go-live`); }
    if (p === '/backup-config/nginx.conf.old') return out(200, 'server {\n  listen 80;\n  root /var/www/novashop;\n  autoindex on; # left on by mistake\n}');

    if (p === '/api/v1/login') {
      if (data?.email === 'admin@novashop.lab' && LOGIN_BYPASS.test(data.password || '')) {
        s.admin = true; this.event(2);
        return out(200, {role: 'admin', email: 'admin@novashop.lab', token: 'demo-admin-' + s.cookie, flag: s.flags[1]});
      }
      return out(401, {error: 'invalid_login'});
    }
    if (p === '/api/v1/vault-unlock') {
      if (!s.admin) return out(401, {error: 'login_required'});
      if (data?.password === 'summer2024') { this.event(3); return out(200, {flag: s.flags[2], report: 'Q3 financial report (synthetic training data, no real figures).'}); }
      return out(401, {error: 'wrong_password'});
    }
    if (p === '/api/v1/reviews') {
      if (method === 'GET') return out(200, {reviews: [...s.reviews].reverse()});
      if (!s.admin) return out(401, {error: 'login_required'});
      s.reviews.push({id: s.reviews.length + 1, productId: data?.productId || 1, content: String(data?.content || '')});
      s.xssAt = XSS_PAYLOAD.test(data?.content || '') ? Date.now() : s.xssAt;
      return out(201, {saved: true});
    }
    if (p === '/api/v1/capture') {
      if (!s.admin) return out(401, {error: 'login_required'});
      if (s.xssAt && Date.now() - s.xssAt >= 10000 && !s.captured) { s.captured = {cookie: `session_id=${s.cookie}`, flag: s.flags[3]}; this.event(4); }
      return out(200, s.captured || {waiting: true});
    }
    if (p === '/api/v1/products') {
      const category = url.searchParams.get('category') || '';
      if (UNION_READ.test(category)) { this.event(5); return out(200, {rows: [{id: 1, name: s.flags[4], price: 0}]}); }
      if (category.includes("'")) return out(500, {error: 'sql_error', detail: 'SQLite error: SELECTs to the left and right of UNION do not have the same number of result columns'});
      // Derive rows from the real catalogue so names match the storefront and
      // every category (not just the original four) is populated.
      const rows = catalogue
        .filter(item => item.category === category)
        .map(item => ({id: item.id, name: productNames.en[item.id - 1], price: item.price}));
      return out(200, {rows});
    }
    return out(404, {error: 'not_found'});
  }
}
