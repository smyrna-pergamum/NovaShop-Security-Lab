// Lab connection: talks to the Docker/local gateway, or to the in-browser
// Demo simulation when no gateway is present (static hosting).
import {useCallback, useEffect, useRef, useState} from 'react';
import {Demo} from '../demo.js';

const TOKEN_KEY = 'nova-admin-token';
const LOG_LIMIT = 60;

export const stored = (key, fallback) => {
  try {
    return JSON.parse(localStorage.getItem(key)) ?? fallback;
  } catch {
    return fallback;
  }
};

export const remember = (key, value) => {
  try {
    if (value === undefined) localStorage.removeItem(key);
    else localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // storage blocked: the lab still works for this page view
  }
};

async function httpRequest(path, data, method, token) {
  const response = await fetch(path, {
    method,
    headers: {'content-type': 'application/json', 'x-lab-request': '1', ...(token ? {authorization: `Bearer ${token}`} : {})},
    body: data ? JSON.stringify(data) : undefined,
  });
  const raw = await response.text();
  let parsed = raw;
  try {
    parsed = JSON.parse(raw);
  } catch {
    // plain text response (robots.txt, .env.bak)
  }
  return {status: response.status, data: parsed, type: response.headers.get('content-type') || ''};
}

export function useLab() {
  const demo = useRef(null);
  if (!demo.current) demo.current = new Demo();
  const [mode, setMode] = useState('demo');
  const [state, setState] = useState(() => demo.current.state());
  const [loading, setLoading] = useState(true);
  const [log, setLog] = useState([]);
  const [token, setTokenState] = useState(() => stored(TOKEN_KEY, ''));
  const [expired, setExpired] = useState(false);
  const modeRef = useRef(mode);
  modeRef.current = mode;

  const setToken = useCallback(value => {
    setTokenState(value);
    remember(TOKEN_KEY, value || undefined);
  }, []);

  const request = useCallback(async (path, data, method = data ? 'POST' : 'GET', {record = true} = {}) => {
    let result;
    try {
      result = modeRef.current === 'demo'
        ? demo.current.request(path, data, method)
        : await httpRequest(path, data, method, token);
    } catch {
      result = {status: 503, data: {error: 'upstream_unavailable'}};
    }
    if (record) {
      const entry = {method, path, status: result.status, at: Date.now(), body: data, response: result.data};
      setLog(old => [entry, ...old].slice(0, LOG_LIMIT));
    }
    if (result.status === 410) setExpired(true);
    return result;
  }, [token]);

  const refresh = useCallback(async () => {
    const r = await request('/lab/state', undefined, 'GET', {record: false});
    if (r.status !== 200) return;
    setState(old => {
      // The server started a fresh lab (idle timeout): drop the stale session.
      if (old.id && r.data.id !== old.id && modeRef.current !== 'demo') setToken('');
      return r.data;
    });
  }, [request, setToken]);

  useEffect(() => {
    fetch('/lab/config')
      .then(r => (r.ok ? r.json() : null))
      .then(async config => {
        if (config?.mode !== 'docker') return;
        modeRef.current = 'docker';
        setMode('docker');
        const r = await httpRequest('/lab/state', undefined, 'GET', '');
        if (r.status === 200) setState(r.data);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  // Keep the server's idle timer alive while the learner interacts.
  useEffect(() => {
    let last = 0;
    const activity = () => {
      if (Date.now() - last < 15000) return;
      last = Date.now();
      request('/lab/activity', {}, 'POST', {record: false});
    };
    window.addEventListener('pointerdown', activity);
    window.addEventListener('keydown', activity);
    const poll = setInterval(refresh, 30000);
    return () => {
      window.removeEventListener('pointerdown', activity);
      window.removeEventListener('keydown', activity);
      clearInterval(poll);
    };
  }, [request, refresh]);

  return {mode, state, setState, loading, log, clearLog: () => setLog([]), token, setToken, request, expired, setExpired};
}
