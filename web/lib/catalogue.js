// Shop catalogue shown in the UI. Ids match the target database (server/shop-db.mjs).
export const catalogue = [
  {id: 1, image: 'headphones', category: 'tech', price: 39},
  {id: 2, image: 'backpack', category: 'travel', price: 24},
  {id: 3, image: 'mug', category: 'home', price: 12},
  {id: 4, image: 'lamp', category: 'home', price: 29},
  {id: 5, image: 'shoes', category: 'style', price: 45},
  {id: 6, image: 'watch', category: 'style', price: 32},
  {id: 7, image: 'camera', category: 'tech', price: 69},
];

export const categories = ['all', 'tech', 'home', 'style', 'travel'];

export const byId = id => catalogue.find(item => item.id === Number(id));

export const money = (amount, lang) => new Intl.NumberFormat(lang, {style: 'currency', currency: 'EUR'}).format(amount);

/** Pages the simulated browser renders itself; anything else is fetched raw. */
export function parseRoute(path) {
  const url = new URL(path, 'http://novashop.lab');
  const product = url.pathname.match(/^\/product\/(\d+)\/?$/);
  if (url.pathname === '/') return {page: 'home'};
  if (url.pathname === '/products') return {page: 'category', category: url.searchParams.get('category') ?? 'tech'};
  if (url.pathname === '/login') return {page: 'login'};
  if (url.pathname === '/admin' || url.pathname === '/admin/vault') return {page: 'admin'};
  if (product) return {page: 'product', id: Number(product[1])};
  return {page: 'raw', path: url.pathname + url.search};
}

/** Raw requests must stay inside the lab (relative path, no scheme). */
export const isLabPath = path => path.startsWith('/') && !path.startsWith('//') && !path.includes('://') && !path.includes('\\');
