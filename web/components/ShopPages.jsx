// Storefront pages of the simulated NovaShop site.
import React, {useEffect, useState} from 'react';
import {Icon} from './Icon.jsx';
import {useApp, findFlag} from '../lib/context.js';
import {catalogue, categories, byId, money} from '../lib/catalogue.js';
import {asset} from '../lib/base.js';
import {productNames} from '../i18n.js';

const nameOf = (lang, id) => productNames[lang]?.[id - 1] || productNames.en[id - 1];

// A row coming back from the DB is "real" when its name matches the seeded
// English product name; UNION-injected rows (step 5) do not, so we show them raw.
function rowLabel(lang, row) {
  const known = byId(row.id);
  if (known && productNames.en[row.id - 1] === row.name) return {name: nameOf(lang, row.id), known};
  return {name: String(row.name), known: null};
}

function ProductCard({item, name, price}) {
  const {t, lang, navigate, addToCart, favorites, toggleFavorite} = useApp();
  return (
    <article className="product">
      <div className="product-image">
        {item ? (
          <button className="image-link" aria-label={name} onClick={() => navigate(`/product/${item.id}`)}>
            <img src={asset(`${item.image}.jpg`)} alt={name} loading="lazy" />
          </button>
        ) : <div className="image-missing" aria-hidden="true"><Icon name="search" size={28} /></div>}
        {item && (
          <button className={'save-button' + (favorites.includes(item.id) ? ' saved' : '')} aria-label={t.favorite} aria-pressed={favorites.includes(item.id)} onClick={() => toggleFavorite(item.id)}>
            <Icon name="heart" size={18} />
          </button>
        )}
      </div>
      <div className="product-meta">
        <span>{item ? t[item.category] : t.unknownProduct}</span>
        <h3>{item ? <button onClick={() => navigate(`/product/${item.id}`)}>{name}</button> : <code className="leak">{name}</code>}</h3>
        <div className="product-bottom">
          <strong className="num">{money(Number(price) || 0, lang)}</strong>
          {item && <button aria-label={`${t.addCart}: ${name}`} onClick={() => addToCart(item.id)}><Icon name="plus" size={18} /></button>}
        </div>
      </div>
    </article>
  );
}

function CategoryNav({active}) {
  const {t, navigate} = useApp();
  return (
    <div className="category-row" aria-label={t.category}>
      {categories.map(c => (
        <button key={c} className={active === c ? 'active' : ''} aria-pressed={active === c} onClick={() => navigate(c === 'all' ? '/' : `/products?category=${c}`)}>{t[c]}</button>
      ))}
    </div>
  );
}

export function HomePage() {
  const {t, lang, navigate, favorites} = useApp();
  const [query, setQuery] = useState('');
  const [onlyFavorites, setOnlyFavorites] = useState(false);
  const [sort, setSort] = useState('featured');
  const visible = catalogue
    .filter(item => (!onlyFavorites || favorites.includes(item.id)) && nameOf(lang, item.id).toLocaleLowerCase(lang).includes(query.toLocaleLowerCase(lang)))
    .toSorted((a, b) => (sort === 'priceLow' ? a.price - b.price : sort === 'priceHigh' ? b.price - a.price : a.id - b.id));
  return (
    <>
      <section className="shop-hero">
        <div className="hero-copy">
          <h1>{t.heroTitle}</h1>
          <p>{t.heroSub}</p>
          <div className="hero-actions">
            <button className="primary" onClick={() => navigate('/products?category=tech')}>{t.tech}</button>
            <button className="secondary" onClick={() => navigate('/product/1')}>{nameOf(lang, 1)}</button>
          </div>
        </div>
        <figure className="hero-figure">
          <img src={asset("headphones.jpg")} alt={nameOf(lang, 1)} fetchPriority="high" />
          <figcaption><span>{nameOf(lang, 1)}</span><strong className="num">{money(39, lang)}</strong></figcaption>
        </figure>
      </section>
      <CategoryNav active="all" />
      <div className="shop-toolbar">
        <label className="search-box">
          <Icon name="search" />
          <input aria-label={t.search} placeholder={t.searchPlaceholder} value={query} onChange={e => setQuery(e.target.value)} />
          {query && <button aria-label={t.clear} onClick={() => setQuery('')}><Icon name="close" size={16} /></button>}
        </label>
        <button className={'icon-button' + (onlyFavorites ? ' selected' : '')} aria-label={t.favorites} aria-pressed={onlyFavorites} onClick={() => setOnlyFavorites(!onlyFavorites)}><Icon name="heart" /></button>
        <select aria-label={t.sort} value={sort} onChange={e => setSort(e.target.value)}>
          {['featured', 'priceLow', 'priceHigh'].map(x => <option key={x} value={x}>{t[x]}</option>)}
        </select>
      </div>
      <div className="collection-head"><h2>{onlyFavorites ? t.favorites : t.collection}</h2><span>{visible.length} {t.products}</span></div>
      <div className="products">{visible.map(item => <ProductCard key={item.id} item={item} name={nameOf(lang, item.id)} price={item.price} />)}</div>
      {!visible.length && (
        <div className="empty-state">
          <p>{t.noResults}</p>
          <button className="secondary" onClick={() => { setQuery(''); setOnlyFavorites(false); }}>{t.clearFilters}</button>
        </div>
      )}
      <p className="catalogue-note">{t.fiction}</p>
    </>
  );
}

// Lists products from GET /api/v1/products?category=... — the step 5 surface.
export function CategoryPage({category}) {
  const {t, lang, request, setFlag, shopOnly} = useApp();
  const [result, setResult] = useState(null);
  useEffect(() => {
    if (shopOnly) return; // storefront-only: filter the catalogue below, no lab API
    let live = true;
    request('/api/v1/products?category=' + encodeURIComponent(category)).then(r => live && setResult(r));
    return () => { live = false; };
  }, [category, request, shopOnly]);
  const rows = shopOnly
    ? catalogue.filter(item => item.category === category).map(item => ({id: item.id, name: productNames.en[item.id - 1], price: item.price}))
    : (Array.isArray(result?.data?.rows) ? result.data.rows : []);
  const leaked = shopOnly ? null : findFlag(result?.data);
  return (
    <>
      <CategoryNav active={categories.includes(category) ? category : 'all'} />
      <div className="collection-head"><h2>{t.categoryResults}: {t[category] || category}</h2><span>{rows.length} {t.products}</span></div>
      {leaked && (
        <div className="flag-banner">
          <span><Icon name="flag" size={16} /> <code>{leaked}</code></span>
          <button className="primary" onClick={() => { setFlag(leaked); document.getElementById('flag-entry')?.focus(); }}><Icon name="flag" size={15} /> {t.useFlag}</button>
        </div>
      )}
      {result && result.status >= 400 && (
        <div className="response-error"><strong>HTTP {result.status}</strong><p>{result.data?.detail || t[result.data?.error] || t.sqlDetail}</p></div>
      )}
      <div className="products">
        {rows.map((row, i) => {
          const {name, known} = rowLabel(lang, row);
          return <ProductCard key={i} item={known} name={name} price={row.price} />;
        })}
      </div>
      {result && !rows.length && result.status < 400 && <p className="catalogue-note">{t.noResults}</p>}
    </>
  );
}

export function ProductPage({id}) {
  const {t, lang, addToCart, state, navigate} = useApp();
  const item = byId(id);
  if (!item) return <div className="empty-state"><p>{t.notFound}</p><button className="secondary" onClick={() => navigate('/')}>{t.back}</button></div>;
  const name = nameOf(lang, id);
  return (
    <article className="product-detail">
      <img src={asset(`${item.image}.jpg`)} alt={name} />
      <div className="product-detail-body">
        <span className="muted">{t[item.category]}</span>
        <h1>{name}</h1>
        <p>{t.fiction}</p>
        <div className="detail-bottom">
          <strong className="num">{money(item.price, lang)}</strong>
          <button className="primary" onClick={() => addToCart(item.id)}>{t.addCart}</button>
        </div>
        {state.completed >= 3 && <button className="text-button" onClick={() => navigate('/admin')}>{t.reviewsTitle} →</button>}
      </div>
    </article>
  );
}
