// Storefront pages of the simulated NovaShop site.
import React, {useEffect, useRef, useState} from 'react';
import {Icon} from './Icon.jsx';
import {useApp, findFlag} from '../lib/context.js';
import {catalogue, categories, byId, money, photoSrc, placeholder} from '../lib/catalogue.js';
import {asset} from '../lib/base.js';
import {productNames} from '../i18n.js';

// Swap in an offline-safe SVG placeholder if a stock photo fails to load.
const onImgError = label => e => { e.currentTarget.onerror = null; e.currentTarget.src = placeholder(label); };

// Simple debounce helper for search input
function debounce(func, wait) {
  let timeout;
  return function executedFunction(...args) {
    const later = () => {
      clearTimeout(timeout);
      func(...args);
    };
    clearTimeout(timeout);
    timeout = setTimeout(later, wait);
  };
}

const nameOf = (lang, id) => productNames[lang]?.[id - 1] || productNames.en[id - 1] || `Product ${id}`;

// A row coming back from the DB is "real" when its name matches the seeded
// English product name; UNION-injected rows (step 5) do not, so we show them raw.
function rowLabel(lang, row) {
  const known = byId(row.id);
  if (known && productNames.en[row.id - 1] === row.name) return {name: nameOf(lang, row.id), known};
  return {name: String(row.name), known: null};
}

function ProductCard({item, name, price}) {
  const {t, lang, navigate, addToCart, favorites, toggleFavorite} = useApp();
  const images = item ? item.images || [item.image] : [];
  const thumbImages = images.slice(1);
  const badge = item?.badge ? <span className="product-badge" style={{background: item.badgeColor, color: '#fff'}}><strong>{item.badge}</strong></span> : null;
  const open = () => item && navigate(`/product/${item.id}`);
  return (
    <article className="product">
      <div className="product-image">
        <button className="image-link" aria-label={name} onClick={open}>
          {item ? <img src={photoSrc(item, 0)} alt={name} loading="lazy" onError={onImgError(name)} /> : <span className="product-image-fallback">{name}</span>}
        </button>
        {badge}
        {item && (
          <button className={'save-button' + (favorites.includes(item.id) ? ' saved' : '')} aria-label={t.favorite} aria-pressed={favorites.includes(item.id)} onClick={() => toggleFavorite(item.id)}>
            <Icon name="heart" size={18} />
          </button>
        )}
      </div>
      {thumbImages.length > 0 && (
        <div className="image-thumbs">
          {thumbImages.map((img, i) => (
            <button key={i} className={i === 0 ? 'thumb-active' : ''} aria-label={`${name} ${i + 2}`} onClick={open}>
              <img src={photoSrc(item, i + 1)} alt="" loading="lazy" onError={onImgError(name)} />
            </button>
          ))}
        </div>
      )}
      <div className="product-meta">
        {item && <span>{t[item.category] || item.category}</span>}
        <h3><button onClick={open}>{name}</button></h3>
        <div className="product-bottom">
          {price != null && <strong className="num">{money(price, lang)}</strong>}
          {item && (
            <button aria-label={t.addCart} onClick={() => addToCart(item.id)}>
              <Icon name="cart" size={16} />
            </button>
          )}
        </div>
      </div>
    </article>
  );
}

function CategoryNav({active, onCategoryChange, activePage}) {
  const {t, navigate} = useApp();
  return (
    <div className="category-row" aria-label={t.category}>
      {categories.map(c => {
        const isActive = active === c && activePage === null;
        const isPage = activePage !== null && Number(activePage) === c ? 'page-active' : '';
        return (
          <button
            key={c}
            className={active === c ? 'active' : isPage ? 'page-active' : ''}
            aria-pressed={active === c || (activePage !== null && Number(activePage) === c)}
            onClick={() => {
              if (activePage !== null && Number(activePage) === c) {
                navigate('/products');
              } else {
                navigate(c === 'all' ? '/' : `/products?category=${c}`);
              }
            }}
          >
            {t[c]}
          </button>
        );
      })}
    </div>
  );
}

// Pagination component
function Pagination({currentPage, totalPages, onPageChange}) {
  const pages = [];
  const maxVisiblePages = 5;
  let startPage, endPage;

  if (totalPages <= maxVisiblePages) {
    startPage = 1;
    endPage = totalPages;
  } else {
    if (currentPage <= 3) {
      startPage = 1;
      endPage = maxVisiblePages;
    } else if (currentPage >= totalPages - 2) {
      startPage = totalPages - maxVisiblePages + 1;
      endPage = totalPages;
    } else {
      startPage = currentPage - 1;
      endPage = currentPage + 2;
    }
  }

  for (let i = startPage; i <= endPage; i++) {
    pages.push(i);
  }

  return (
    <div className="pagination">
      <button
        onClick={() => onPageChange(currentPage - 1)}
        disabled={currentPage === 1}
        className="pagination-btn"
      >
        Previous
      </button>
      {pages.map(page => (
        <button
          key={page}
          onClick={() => onPageChange(page)}
          className={currentPage === page ? 'pagination-btn active' : 'pagination-btn'}
        >
          {page}
        </button>
      ))}
      <button
        onClick={() => onPageChange(currentPage + 1)}
        disabled={currentPage === totalPages}
        className="pagination-btn"
      >
        Next
      </button>
    </div>
  );
}

export function HomePage() {
  const {t, lang, navigate, favorites} = useApp();
  const [query, setQuery] = useState('');           // debounced, used for filtering
  const [queryInput, setQueryInput] = useState(''); // immediate input value
  const [onlyFavorites, setOnlyFavorites] = useState(false);
  const [sort, setSort] = useState('featured');
  const [priceRange, setPriceRange] = useState([0, 800]); // min, max in EUR
  const [currentPage, setCurrentPage] = useState(1);
  const productsPerPage = 20;

  // Hold a stable debounced setter in a ref (debounce returns a function).
  const debouncedSetQuery = useRef(null);
  if (!debouncedSetQuery.current) debouncedSetQuery.current = debounce(q => setQuery(q), 300);
  const onSearch = value => { setQueryInput(value); debouncedSetQuery.current(value); };
  const clearSearch = () => { setQueryInput(''); setQuery(''); };

  // Return to the first page whenever the filters change.
  useEffect(() => { setCurrentPage(1); }, [query, onlyFavorites, sort, priceRange]);

  const minPrice = priceRange[0];
  const maxPrice = priceRange[1];

  const visible = catalogue
    .filter(item => (!onlyFavorites || favorites.includes(item.id)))
    .filter(item => {
      const matchesSearch = nameOf(lang, item.id).toLocaleLowerCase(lang).includes(query.toLocaleLowerCase(lang));
      const matchesPrice = item.price >= minPrice && item.price <= maxPrice;
      return matchesSearch && matchesPrice;
    })
    .toSorted((a, b) => (sort === 'priceLow' ? a.price - b.price : sort === 'priceHigh' ? b.price - a.price : a.id - b.id));

  const totalPages = Math.ceil(visible.length / productsPerPage);
  const paginatedItems = visible.slice((currentPage - 1) * productsPerPage, currentPage * productsPerPage);

  // Calculate number of products to show in hero (4 for Temu-style layout)
  const heroCount = Math.min(4, visible.length);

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
        <div className="hero-products">
          {paginatedItems.slice(0, heroCount).map(item => (
            <div key={item.id} className="hero-product">
              <img src={photoSrc(item, 0)} alt={nameOf(lang, item.id)} loading="lazy" onError={onImgError(nameOf(lang, item.id))} />
              <div className="hero-product-info">
                <span>{nameOf(lang, item.id)}</span>
                <strong className="num">{money(item.price, lang)}</strong>
              </div>
            </div>
          ))}
        </div>
        <figure className="hero-figure">
          <img src={asset("headphones.jpg")} alt={nameOf(lang, 1)} fetchPriority="high" />
          <figcaption><span>{nameOf(lang, 1)}</span><strong className="num">{money(39, lang)}</strong></figcaption>
        </figure>
      </section>
      <CategoryNav active="all" activePage={null} />
      <div className="shop-toolbar">
        <label className="search-box">
          <Icon name="search" />
          <input aria-label={t.search} placeholder={t.searchPlaceholder} value={queryInput} onChange={e => onSearch(e.target.value)} />
          {queryInput && <button aria-label={t.clear} onClick={clearSearch}>
                <Icon name="close" size={16} />
              </button>}
        </label>
        <div className="price-filter">
          <span className="muted small">{money(minPrice, lang)} – {money(maxPrice, lang)}</span>
          <input
            type="range"
            min="0"
            max="800"
            step="5"
            value={priceRange[0]}
            onChange={e => setPriceRange([Math.min(Number(e.target.value), priceRange[1]), priceRange[1]])}
            className="price-slider"
            aria-label="Minimum price"
          />
          <input
            type="range"
            min="0"
            max="800"
            step="5"
            value={priceRange[1]}
            onChange={e => setPriceRange([priceRange[0], Math.max(Number(e.target.value), priceRange[0])])}
            className="price-slider"
            aria-label="Maximum price"
          />
        </div>
        <button className={'icon-button' + (onlyFavorites ? ' selected' : '')} aria-label={t.favorites} aria-pressed={onlyFavorites} onClick={() => setOnlyFavorites(!onlyFavorites)}><Icon name="heart" /></button>
        <select aria-label={t.sort} value={sort} onChange={e => setSort(e.target.value)}>
          {['featured', 'priceLow', 'priceHigh'].map(x => <option key={x} value={x}>{t[x]}</option>)}
        </select>
      </div>
      <div className="collection-head"><h2>{onlyFavorites ? t.favorites : t.collection}</h2><span>{visible.length} {t.products}</span></div>
      <div className="products">
        {paginatedItems.map(item => <ProductCard key={item.id} item={item} name={nameOf(lang, item.id)} price={item.price} />)}
      </div>
      {!visible.length && (
        <div className="empty-state">
          <p>{t.noResults}</p>
          <button className="secondary" onClick={() => { clearSearch(); setOnlyFavorites(false); }}>{t.clearFilters}</button>
        </div>
      )}
      <p className="catalogue-note">{t.fiction}</p>
      <Pagination currentPage={currentPage} totalPages={totalPages} onPageChange={setCurrentPage} />
    </>
  );
}

// Lists products from GET /api/v1/products?category=... — the step 5 surface.
export function CategoryPage({category}) {
  const {t, lang, request, setFlag, shopOnly} = useApp();
  const [result, setResult] = useState(null);
  const [currentPage, setCurrentPage] = useState(1);
  const productsPerPage = 20;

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

  // Calculate pagination for shop-only mode
  const totalItems = shopOnly ? rows.length : (leaked ? rows.length - 1 : rows.length);
  const totalPages = Math.ceil(totalItems / productsPerPage);

  useEffect(() => {
    // Ensure pagination state is valid for current totalPages
    if (currentPage > totalPages && totalPages > 0) {
      setCurrentPage(1);
    }
  }, [currentPage, totalPages]);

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
      <Pagination currentPage={currentPage} totalPages={totalPages} onPageChange={setCurrentPage} />
    </>
  );
}

export function ProductPage({id}) {
  const {t, lang, addToCart, state, navigate} = useApp();
  const item = byId(id);
  if (!item) return <div className="empty-state"><p>{t.notFound}</p><button className="secondary" onClick={() => navigate('/')}>{t.back}</button></div>;
  const name = nameOf(lang, id);
  const images = item.images || [item.image];
  return (
    <article className="product-detail">
      <div className="product-detail-images">
        {images.map((img, i) => (
          <img key={i} src={photoSrc(item, i)} alt={name} loading="lazy" onError={onImgError(name)} />
        ))}
      </div>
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