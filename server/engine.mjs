// Training & score engine. Independent from the vulnerable target: it owns the
// flags, hint counters and progress. Only reachable with the internal key.
import {mkdirSync, existsSync, readFileSync, writeFileSync, renameSync, rmSync} from 'node:fs';
import {join} from 'node:path';
import {serve, json, body, equal, token, hasInternalKey, internal} from './common.mjs';

const STEPS = 5;
const POINTS_PER_STEP = 100;
const HINT_COST = 10;
const MAX_HINTS = 3;
const IDLE_TIMEOUT_MS = Number(process.env.IDLE_TIMEOUT_MS ?? 30 * 60 * 1000);
const dataDir = process.env.DATA_DIR || '/data';
const targetUrl = process.env.TARGET_URL || '';
const file = join(dataDir, 'state.json');
mkdirSync(dataDir, {recursive: true});

export function fresh() {
  const now = Date.now();
  return {
    id: token(),
    flags: Array.from({length: STEPS}, (_, i) => `FLAG{${i + 1}_${token()}}`),
    completed: 0,
    hints: Array(STEPS).fill(0),
    evidence: Array(STEPS).fill(false),
    lastActivity: now,
    startedAt: now,
  };
}

function load() {
  try {
    const saved = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : null;
    return saved?.flags?.length === STEPS ? saved : fresh();
  } catch {
    return fresh();
  }
}

let state = load();

function commit(next) {
  state = next;
  writeFileSync(file + '.tmp', JSON.stringify(state), {mode: 0o600});
  renameSync(file + '.tmp', file);
  return state;
}

const replaceAt = (list, index, value) => list.map((item, i) => (i === index ? value : item));

function publicState() {
  const hintPenalty = state.hints.reduce((sum, n) => sum + n * HINT_COST, 0);
  return {
    id: state.id,
    completed: state.completed,
    hints: state.hints,
    score: Math.max(0, state.completed * POINTS_PER_STEP - hintPenalty),
    startedAt: state.startedAt,
    lastActivity: state.lastActivity,
    idleTimeoutMs: IDLE_TIMEOUT_MS,
  };
}

// Automatic session termination after 30 idle minutes (spec 5).
async function checkIdle() {
  if (!IDLE_TIMEOUT_MS || Date.now() - state.lastActivity < IDLE_TIMEOUT_MS) return;
  if (process.env.IDLE_EXIT === '1') {
    console.log('[engine] idle timeout reached; wiping session data and stopping');
    rmSync(file, {force: true});
    process.exit(0);
  }
  console.log('[engine] idle timeout reached; starting a fresh lab');
  commit(fresh());
  if (targetUrl) await internal(targetUrl, '/internal/reset', {}).catch(() => {});
}
setInterval(checkIdle, Number(process.env.IDLE_CHECK_MS || 30 * 1000)).unref();

const routes = {
  'GET /health': () => [200, {ok: true}],
  'GET /state': () => [200, publicState()],
  'GET /internal/state': () => [200, {...state, ...publicState()}],
  'POST /activity': () => {
    commit({...state, lastActivity: Date.now()});
    return [200, {ok: true}];
  },
  'POST /reset': () => {
    commit(fresh());
    return [200, publicState()];
  },
  // Raised by the target when the learner really exploited the current step.
  'POST /event': data => {
    if (data.step === state.completed + 1) {
      commit({...state, evidence: replaceAt(state.evidence, data.step - 1, true)});
    }
    return [200, {ok: true}];
  },
  'POST /hint': () => {
    if (state.completed >= STEPS) return [409, {error: 'complete'}];
    const i = state.completed;
    commit({...state, hints: replaceAt(state.hints, i, Math.min(MAX_HINTS, state.hints[i] + 1))});
    return [200, publicState()];
  },
  'POST /flag': data => {
    if (state.completed >= STEPS) return [409, {error: 'complete'}];
    const i = state.completed;
    const submitted = String(data.flag || '').trim();
    if (!state.evidence[i] || !equal(submitted, state.flags[i])) return [422, {error: 'wrong_flag'}];
    commit({...state, completed: i + 1});
    return [200, publicState()];
  },
};

serve('engine', async (req, res, url) => {
  if (url.pathname !== '/health' && !hasInternalKey(req)) return json(res, 403, {error: 'forbidden'});
  const route = routes[`${req.method} ${url.pathname}`];
  if (!route) return json(res, 404, {error: 'not_found'});
  const data = req.method === 'POST' ? await body(req) : {};
  const [status, payload] = route(data);
  return json(res, status, payload);
}, Number(process.env.PORT || 4101));

commit(state);
