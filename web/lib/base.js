// Resolves URLs against the directory the app bundle was loaded from, so the UI
// works both at the site root (local gateway / Docker) and under a sub-path
// (GitHub Pages, e.g. /NovaShop-Security-Lab/).
const BASE = new URL('.', import.meta.url);

/** Absolute URL for a bundled asset, e.g. asset('headphones.jpg'). */
export const asset = name => new URL('assets/' + name, BASE).href;
