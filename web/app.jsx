// NovaShop Security Lab — root component.
// Left panel (~70%): the simulated NovaShop storefront with an address bar.
// Right panel (~30%): the training assistant (TrainingPanel).
import React, {useCallback, useEffect, useMemo, useState} from 'react';
import {createRoot} from 'react-dom/client';
import {dictionaries, languages} from './i18n.js';
import {extra} from './i18n-extra.js';
import {lessons as lessonSets, code} from './lessons.js';
import {Icon} from './components/Icon.jsx';
import {HomePage, CategoryPage, ProductPage} from './components/ShopPages.jsx';
import {LoginPage, AdminPage} from './components/LabPages.jsx';
import {TrainingPanel} from './components/TrainingPanel.jsx';
import {Modals} from './components/Modals.jsx';
import {LabContext, useApp, findFlag} from './lib/context.js';
import {parseRoute, isLabPath} from './lib/catalogue.js';
import {useLab} from './lib/useLab.js';
import {stored, remember} from './lib/useLab.js';
import './tokens.css';
import './base.css';
import './app.css';

const formatTime = ms => {
  const total = Math.max(0, Math.floor(ms / 1000));
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
};

function App() {
  const [lang, setLang] = useState(() => stored('nova-language', 'en'));
  const lab = useLab();
  const {mode, state, setState, loading, log, clearLog, token, setToken, request, expired, setExpired} = lab;

  const [path, setPath] = useState('/');
  const [addressValue, setAddressValue] = useState('/');
  const [favorites, setFavorites] = useState(() => stored('nova-favorites', []));
  const [cart, setCart] = useState([]);
  const [modal, setModal] = useState(null);
  const [defense, setDefense] = useState(null);
  const [flag, setFlag] = useState('');
  const [flagError, setFlagError] = useState('');
  const [toast, setToast] = useState('');
  const [busy, setBusy] = useState(false);
  const [now, setNow] = useState(Date.now());

  const t = useMemo(() => ({...(dictionaries[lang] || dictionaries.en), ...(extra.en), ...(extra[lang] || {})}), [lang]);
  const lessons = lessonSets[lang] || lessonSets.en;

  useEffect(() => { document.documentElement.lang = lang; remember('nova-language', lang); }, [lang]);
  useEffect(() => { remember('nova-favorites', favorites); }, [favorites]);
  useEffect(() => { const timer = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(timer); }, []);
  useEffect(() => { if (!toast) return; const timer = setTimeout(() => setToast(''), 3200); return () => clearTimeout(timer); }, [toast]);

  const navigate = useCallback(path => { setPath(path); setAddressValue(path); setDefense(null); window.scrollTo({top: 0, behavior: 'smooth'}); }, []);

  const run = useCallback(async (apiPath, data) => {
    setBusy(true);
    const r = await request(apiPath, data);
    setBusy(false);
    if (r.data?.token) { setToken(r.data.token); }
    const found = findFlag(r.data);
    if (found) { setFlag(found); setToast('ready'); }
    return r;
  }, [request, setToken]);

  // Follow a typed address: render known pages, otherwise fetch raw into the inspector.
  const [rawResponse, setRawResponse] = useState(null);
  const route = parseRoute(path);
  useEffect(() => {
    if (route.page !== 'raw') { setRawResponse(null); return; }
    if (!isLabPath(route.path)) { setRawResponse({status: 400, data: {error: 'invalidPath'}}); return; }
    let live = true;
    run(route.path).then(r => live && setRawResponse(r));
    return () => { live = false; };
  }, [path]);

  function submitAddress(e) {
    e.preventDefault();
    if (!isLabPath(addressValue)) { setRawResponse({status: 400, data: {error: 'invalidPath'}}); setPath(addressValue); return; }
    navigate(addressValue);
  }

  async function verifyFlag(e) {
    e.preventDefault();
    setBusy(true);
    const r = await request('/lab/flag', {flag: flag.trim()});
    setBusy(false);
    if (r.status === 200) { setState(r.data); setFlag(''); setFlagError(''); setDefense(r.data.completed - 1); }
    else setFlagError(r.status === 410 ? 'expired' : (r.data.error === 'wrong_flag' || r.data.error === 'wrongFlag' ? 'wrong_flag' : r.data.error || 'error'));
  }

  async function resetLab() {
    const r = await request('/lab/reset', {});
    if (r.status !== 200) { setToast('error'); return; }
    setState(r.data); setModal(null); setDefense(null); setCart([]); setFlag(''); setFlagError('');
    setToken(''); clearLog(); setExpired(false); navigate('/'); setToast('resetDone');
  }

  function downloadRecord() {
    const record = {
      platform: 'NovaShop Security Lab', mode, language: lang,
      completed: state.completed, score: state.score, hints: state.hints,
      date: new Date().toISOString(),
      lessons: lessons.slice(0, state.completed).map(l => ({title: l.title, topic: l.topic, remediation: l.remediation})),
      note: 'Self-paced training record. Not a certification.',
    };
    const url = URL.createObjectURL(new Blob([JSON.stringify(record, null, 2)], {type: 'application/json'}));
    const a = document.createElement('a');
    a.href = url; a.download = 'novashop-learning-record.json'; a.click();
    URL.revokeObjectURL(url);
  }

  const ctx = {
    t, lang, lessons, code, mode, state, setState, request, run, token, setToken, busy, log, clearLog,
    navigate, favorites, toggleFavorite: id => setFavorites(f => f.includes(id) ? f.filter(n => n !== id) : [...f, id]),
    cart, addToCart: id => { setCart(c => [...c, id]); setToast('addCart'); }, removeFromCart: i => setCart(c => c.filter((_, n) => n !== i)),
    modal, defense, closeModal: () => { setModal(null); setDefense(null); },
    openDefense: setDefense, openStep: i => navigate(lessons[i].route), openReset: () => setModal('reset'),
    flag, setFlag, flagError, setFlagError, verifyFlag, resetLab, downloadRecord,
    elapsed: now - state.startedAt, formatTime,
  };

  const page = () => {
    switch (route.page) {
      case 'home': return <HomePage />;
      case 'category': return <CategoryPage category={route.category} />;
      case 'product': return <ProductPage id={route.id} />;
      case 'login': return <LoginPage />;
      case 'admin': return <AdminPage />;
      default: return <RawView response={rawResponse} />;
    }
  };

  return (
    <LabContext.Provider value={ctx}>
      <div className="training-band">
        <div className="container band-inner">
          <span><Icon name="shield" size={15} /> {t.demoNote}</span>
          <button className="text-button" onClick={() => setModal('guide')}>{t.readDocs} <Icon name="book" size={15} /></button>
        </div>
      </div>

      <header className="site-header container">
        <a className="brand" href="#" onClick={e => { e.preventDefault(); navigate('/'); }}>
          <span className="brand-mark">N</span><span>NovaShop<span className="brand-sub">{t.lab}</span></span>
        </a>
        <nav aria-label="NovaShop">
          <button onClick={() => navigate('/')}>{t.shop}</button>
          <button onClick={() => navigate('/login')}>{t.login}</button>
          <button onClick={() => setModal('guide')}>{t.guide}</button>
        </nav>
        <div className="header-end">
          <label className="language"><Icon name="globe" size={17} /><select aria-label={t.language} value={lang} onChange={e => setLang(e.target.value)}>{Object.entries(languages).map(([k, name]) => <option key={k} value={k}>{name}</option>)}</select></label>
          <button className="icon-button cart-button" aria-label={`${t.cart} (${cart.length})`} onClick={() => setModal('cart')}><Icon name="cart" /><span>{cart.length}</span></button>
        </div>
      </header>

      <div className="app-layout container">
        <main className="shop-panel">
          <div className="address-row">
            <Icon name="shield" size={16} />
            <form onSubmit={submitAddress}>
              <span className="address-origin">novashop.lab</span>
              <input aria-label={t.address} value={addressValue} onChange={e => setAddressValue(e.target.value)} spellCheck="false" />
              <button type="submit" aria-label={t.go}><Icon name="arrowLeft" size={16} /></button>
            </form>
            <span className="mode-label">{mode === 'demo' ? t.safeDemo : t.dockerMode}</span>
          </div>
          {expired && <div className="expired-banner" role="alert"><Icon name="reset" size={16} /> {t.expired} <button className="text-button" onClick={resetLab}>{t.reset}</button></div>}
          {loading ? <div className="empty-state" role="status">{t.loading}</div> : page()}
          <RequestLog log={log} t={t} onClear={clearLog} />
          <footer className="shop-footer"><span>NovaShop Security Lab</span><span className="footer-links"><button onClick={() => setModal('guide')}>{t.guide}</button><a href="shop.html">{t.shopOnly}</a></span></footer>
        </main>
        <TrainingPanel />
      </div>

      {toast && <div className="toast" role="status"><Icon name="check" size={17} /> {t[toast] || toast}</div>}
      <Modals />
    </LabContext.Provider>
  );
}

function RawView({response}) {
  const {t, setFlag} = useApp();
  if (!response) return <div className="empty-state" role="status">{t.loading}</div>;
  const found = findFlag(response.data);
  const body = typeof response.data === 'string' ? response.data : JSON.stringify(response.data, null, 2);
  return (
    <section className="raw-view">
      <div className="response-head"><h2>{t.rawView}</h2><span className={response.status < 400 ? 'status-ok' : 'status-error'}>HTTP {response.status}</span></div>
      <pre>{response.data?.error && typeof response.data === 'object' ? (t[response.data.error] || response.data.detail || response.data.error) : body}</pre>
      {found && <button className="primary" onClick={() => { setFlag(found); document.getElementById('flag-entry')?.focus(); }}><Icon name="flag" size={16} /> {t.useFlag}</button>}
    </section>
  );
}

function RequestLog({log, t, onClear}) {
  return (
    <details className="request-history">
      <summary>{t.requestLog} <span>{log.length} {t.requests}</span></summary>
      {!log.length ? <p className="muted">{t.emptyLog}</p> : (
        <>
          <div className="table-scroll">
            <table>
              <thead><tr><th>{t.method}</th><th>{t.address}</th><th>{t.status}</th></tr></thead>
              <tbody>{log.map((e, i) => <tr key={i}><td>{e.method}</td><td>{e.path}</td><td className={e.status < 400 ? 'status-ok' : 'status-error'}>{e.status}</td></tr>)}</tbody>
            </table>
          </div>
          <button className="text-button" onClick={onClear}>{t.clear}</button>
        </>
      )}
    </details>
  );
}

createRoot(document.getElementById('root')).render(<App />);
