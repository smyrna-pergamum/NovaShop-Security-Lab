// NovaShop — the storefront on its own (100% shop, no security training).
// Reuses the same shop components as the lab, with a minimal shop-only context.
import React, {useCallback, useEffect, useMemo, useState} from 'react';
import {createRoot} from 'react-dom/client';
import {dictionaries, languages} from './i18n.js';
import {extra} from './i18n-extra.js';
import {Icon} from './components/Icon.jsx';
import {HomePage, CategoryPage, ProductPage} from './components/ShopPages.jsx';
import {LabContext, useApp} from './lib/context.js';
import {parseRoute, byId, money, photoSrc, placeholder} from './lib/catalogue.js';
import {productNames} from './i18n.js';
import {stored, remember} from './lib/useLab.js';
import './tokens.css';
import './base.css';
import './app.css';

function CartDialog() {
  const {t, lang, cart, removeFromCart, closeModal} = useApp();
  const total = cart.reduce((sum, id) => sum + (byId(id)?.price || 0), 0);
  return (
    <div className="modal-backdrop" onClick={e => e.target === e.currentTarget && closeModal()}>
      <section className="modal" role="dialog" aria-modal="true" aria-labelledby="cart-title">
        <button className="modal-close icon-button" aria-label={t.close} onClick={closeModal}><Icon name="close" /></button>
        <h2 id="cart-title">{t.cart}</h2>
        <p className="muted">{t.cartNote}</p>
        {!cart.length ? <p className="empty-state">{t.emptyCart}</p> : (
          <>
            {cart.map((id, i) => {
              const item = byId(id);
              return (
                <div className="cart-item" key={i}>
                  <img src={photoSrc(item, 0)} alt="" onError={e => { e.currentTarget.onerror = null; e.currentTarget.src = placeholder(productNames.en[id - 1]); }} />
                  <div><strong>{productNames[lang]?.[id - 1] || productNames.en[id - 1]}</strong><span className="num">{money(item.price, lang)}</span></div>
                  <button className="icon-button" aria-label={t.remove} onClick={() => removeFromCart(i)}><Icon name="close" size={18} /></button>
                </div>
              );
            })}
            <div className="cart-total"><strong>{t.total}</strong><strong className="num">{money(total, lang)}</strong></div>
          </>
        )}
      </section>
    </div>
  );
}

function ShopApp() {
  const [lang, setLang] = useState(() => stored('nova-language', 'en'));
  const [path, setPath] = useState('/');
  const [favorites, setFavorites] = useState(() => stored('nova-favorites', []));
  const [cart, setCart] = useState([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [toast, setToast] = useState('');

  const t = useMemo(() => ({...(dictionaries[lang] || dictionaries.en), ...extra.en, ...(extra[lang] || {})}), [lang]);
  useEffect(() => { document.documentElement.lang = lang; remember('nova-language', lang); }, [lang]);
  useEffect(() => { remember('nova-favorites', favorites); }, [favorites]);
  useEffect(() => { if (!toast) return; const timer = setTimeout(() => setToast(''), 3000); return () => clearTimeout(timer); }, [toast]);

  const navigate = useCallback(p => { setPath(p); window.scrollTo({top: 0, behavior: 'smooth'}); }, []);
  const route = parseRoute(path);

  const ctx = {
    t, lang, shopOnly: true, state: {completed: 0},
    navigate,
    favorites, toggleFavorite: id => setFavorites(f => f.includes(id) ? f.filter(n => n !== id) : [...f, id]),
    cart, addToCart: id => { setCart(c => [...c, id]); setToast('addCart'); }, removeFromCart: i => setCart(c => c.filter((_, n) => n !== i)),
    closeModal: () => setCartOpen(false),
    setFlag: () => {}, request: async () => ({status: 200, data: {rows: []}}),
  };

  const page = () => {
    switch (route.page) {
      case 'category': return <CategoryPage category={route.category} />;
      case 'product': return <ProductPage id={route.id} />;
      default: return <HomePage />;
    }
  };

  return (
    <LabContext.Provider value={ctx}>
      <div className="shop-topbar">
        <div className="band-inner container">
          <span><Icon name="truck" size={15} /> {t.freeShipping}</span>
          <span className="topbar-end">
            <span>{t.support247}</span>
            <span>{t.easyReturns}</span>
          </span>
        </div>
      </div>
      <header className="site-header container">
        <a className="brand" href="#" onClick={e => { e.preventDefault(); navigate('/'); }}>
          <span className="brand-mark">N</span><span>NovaShop</span>
        </a>
        <nav aria-label="NovaShop">
          <button onClick={() => navigate('/')}>{t.shop}</button>
          <button onClick={() => navigate('/products?category=tech')}>{t.tech}</button>
          <button onClick={() => navigate('/products?category=home')}>{t.home}</button>
          <button onClick={() => navigate('/products?category=style')}>{t.style}</button>
        </nav>
        <div className="header-end">
          <label className="language"><Icon name="globe" size={17} /><select aria-label={t.language} value={lang} onChange={e => setLang(e.target.value)}>{Object.entries(languages).map(([k, name]) => <option key={k} value={k}>{name}</option>)}</select></label>
          <button className="icon-button cart-button" aria-label={`${t.cart} (${cart.length})`} onClick={() => setCartOpen(true)}><Icon name="cart" /><span>{cart.length}</span></button>
        </div>
      </header>

      <div className="container shop-only">
        <main className="shop-panel">{page()}</main>
        <div className="ticker" aria-hidden="true">
          <div className="ticker-track">
            {Array.from({length: 8}).map((_, i) => (
              <span key={i}><strong>{t.tickerShipping}</strong> {t.tickerOver}<em>•</em></span>
            ))}
          </div>
        </div>
        <footer className="shop-footer"><span>NovaShop</span><span className="footer-links"><span className="muted">{t.fiction}</span><a href="index.html">{t.securityLab}</a></span></footer>
      </div>

      {toast && <div className="toast" role="status"><Icon name="check" size={17} /> {t[toast] || toast}</div>}
      {cartOpen && <CartDialog />}
    </LabContext.Provider>
  );
}

createRoot(document.getElementById('root')).render(<ShopApp />);
