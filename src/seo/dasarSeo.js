// Nilai dasar SEO tanpa katalog artikel, supaya halaman ringan (mis. Login) tidak mengunduh semua artikel.
export const SITE_URL = 'https://danawarga.id';
export const OG_IMAGE_URL = `${SITE_URL}/og-image.png`;
export const OG_IMAGE_WIDTH = '1200';
export const OG_IMAGE_HEIGHT = '630';

// Halaman publik di-prerender ke dist/<slug>/index.html, sehingga Netlify melayani
// versi bergaris miring (/slug/) dan mengalihkan /slug ke sana. Canonical, sitemap,
// schema, dan link HTML statis harus menunjuk ke alamat final itu agar tidak redirect.
export function pageHref(path = '/') {
  const clean = String(path || '/').split(/[?#]/)[0];
  if (clean === '/' || clean === '') return '/';
  return `${clean.replace(/\/+$/, '')}/`;
}

export function pageUrl(path = '/') {
  return `${SITE_URL}${pageHref(path)}`;
}
