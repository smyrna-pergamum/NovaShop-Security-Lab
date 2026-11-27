// Interactive pages where the exploits actually happen: login (step 2),
// admin dashboard with the vault (step 3), reviews (step 4).
import React, {useEffect, useState} from 'react';
import {Icon} from './Icon.jsx';
import {useApp} from '../lib/context.js';
import {money} from '../lib/catalogue.js';

export function LoginPage() {
  const {t, run, busy, navigate, token} = useApp();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  async function submit(e) {
    e.preventDefault();
    const r = await run('/api/v1/login', {email, password});
    if (r.status === 200 && r.data.role === 'admin') navigate('/admin');
  }
  return (
    <div className="lab-page">
      <form className="auth-card" onSubmit={submit}>
        <Icon name="lock" size={28} />
        <h1>{t.login}</h1>
        <p className="muted">{t.loginLead}</p>
        <label>{t.email}<input type="text" autoComplete="off" value={email} onChange={e => setEmail(e.target.value)} placeholder="admin@novashop.lab" required /></label>
        <label>{t.password}<input type="text" autoComplete="off" value={password} onChange={e => setPassword(e.target.value)} required /></label>
        <button className="primary" disabled={busy}>{busy ? t.loading : t.signIn}</button>
        {token && <p className="muted small">{t.signedInAs} admin</p>}
      </form>
    </div>
  );
}

function Vault() {
  const {t, run, request, busy, setFlag} = useApp();
  const [password, setPassword] = useState('');
  const [running, setRunning] = useState(false);
  const [attempts, setAttempts] = useState(0);
  const [report, setReport] = useState(null);
  const [wordlist, setWordlist] = useState([]);
  useEffect(() => { import('../lessons.js').then(m => setWordlist(m.wordlist)); }, []);

  async function unlock(e) {
    e.preventDefault();
    const r = await run('/api/v1/vault-unlock', {password});
    if (r.status === 200) setReport(r.data);
  }
  async function runList() {
    setRunning(true);
    setAttempts(0);
    for (let i = 0; i < wordlist.length; i++) {
      setPassword(wordlist[i]);
      setAttempts(i + 1);
      const r = await request('/api/v1/vault-unlock', {password: wordlist[i]});
      if (r.status === 200) { setReport(r.data); if (r.data.flag) setFlag(r.data.flag); break; }
      if (r.data?.error === 'login_required') break;
      await new Promise(resolve => setTimeout(resolve, 90));
    }
    setRunning(false);
  }
  return (
    <section className="vault-card">
      <h2><Icon name="lock" size={18} /> {t.vault}</h2>
      <p className="muted">{t.vaultLead}</p>
      <form onSubmit={unlock}>
        <label>{t.password}<input value={password} onChange={e => setPassword(e.target.value)} required /></label>
        <button className="primary" disabled={busy || running}>{t.signIn}</button>
      </form>
      <div className="brute-tools">
        <button className="secondary" onClick={running ? undefined : runList} disabled={running || !wordlist.length}>{running ? `${attempts}/${wordlist.length}…` : t.runList}</button>
        <span className="muted small">{t.attemptsHint}</span>
      </div>
      {wordlist.length > 0 && <details className="wordlist"><summary>{t.wordlist}</summary><pre>{wordlist.join('\n')}</pre></details>}
      {report && <div className="vault-report"><strong>{t.reports}</strong><p>{report.report}</p></div>}
    </section>
  );
}

function Reviews() {
  const {t, run, request, busy, setFlag} = useApp();
  const [content, setContent] = useState('');
  const [reviews, setReviews] = useState([]);
  const [waiting, setWaiting] = useState(false);
  const load = () => request('/api/v1/reviews', undefined, 'GET', {record: false}).then(r => setReviews(r.data?.reviews || []));
  useEffect(() => { load(); }, []);

  // The virtual admin visits every 10 s; poll /api/v1/capture until the cookie lands.
  useEffect(() => {
    if (!waiting) return;
    const timer = setInterval(async () => {
      const r = await request('/api/v1/capture', undefined, 'GET', {record: false});
      if (r.data?.flag) { setFlag(r.data.flag); setWaiting(false); }
    }, 1500);
    return () => clearInterval(timer);
  }, [waiting, request, setFlag]);

  async function submit(e) {
    e.preventDefault();
    const r = await run('/api/v1/reviews', {content, productId: 1});
    if (r.status === 201) { setContent(''); load(); setWaiting(true); }
  }
  return (
    <section className="reviews-card">
      <h2>{t.reviewsTitle}</h2>
      <p className="muted">{t.reviewsNote}</p>
      <form onSubmit={submit}>
        <textarea rows={4} value={content} onChange={e => setContent(e.target.value)} placeholder={t.reviewPlaceholder} required spellCheck="false" />
        <button className="primary" disabled={busy}>{t.postReview}</button>
        {waiting && <p className="muted small" role="status"><Icon name="refresh" size={14} /> {t.waiting}</p>}
      </form>
      <ul className="review-list">
        {reviews.length ? reviews.map(r => <li key={r.id}><Icon name="user" size={16} /><p>{r.content}</p></li>) : <li className="muted">{t.noReviews}</li>}
      </ul>
    </section>
  );
}

export function AdminPage() {
  const {t, lang, token, navigate} = useApp();
  if (!token) {
    return (
      <div className="lab-page">
        <div className="auth-card locked">
          <Icon name="lock" size={28} />
          <h1>{t.adminTitle}</h1>
          <p className="muted">{t.adminLocked}</p>
          <button className="primary" onClick={() => navigate('/login')}>{t.goLogin}</button>
        </div>
      </div>
    );
  }
  const stats = [
    {key: 'ordersToday', value: '128'},
    {key: 'revenue', value: money(8420, lang)},
    {key: 'openTickets', value: '6'},
  ];
  return (
    <div className="admin">
      <div className="admin-head"><h1>{t.adminTitle}</h1><span className="muted small">{t.signedInAs} admin@novashop.lab</span></div>
      <div className="admin-stats">{stats.map(s => <div key={s.key} className="stat-tile"><span>{t[s.key]}</span><strong className="num">{s.value}</strong></div>)}</div>
      <Vault />
      <Reviews />
    </div>
  );
}
