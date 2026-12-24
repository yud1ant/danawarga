// Mengenali iPhone/iPad dan browsernya, supaya langkah pasang yang ditampilkan sesuai.
// Apple tidak menyediakan tombol pasang otomatis: pengguna harus lewat menu Bagikan.

const KEY_AJAKAN = 'dw_ajakan_pasang_ios_ditutup';
const JEDA_AJAKAN = 14 * 24 * 3600 * 1000;

// iPad modern mengaku sebagai Mac; bedanya, Mac tidak punya layar sentuh.
export const isIos = (nav = navigator) =>
  /iPhone|iPad|iPod/.test(nav.userAgent) || (/Macintosh/.test(nav.userAgent) && nav.maxTouchPoints > 1);

// 'safari' | 'chrome' | 'lain' (browser di dalam WhatsApp, Instagram, dst. atau browser lain: arahkan ke Safari)
export function browserIos(ua = navigator.userAgent) {
  if (/CriOS/.test(ua)) return 'chrome';
  if (/FBAN|FBAV|Instagram|WhatsApp|Line\/|FxiOS|EdgiOS|OPiOS|OPT\/|DuckDuckGo|GSA\//.test(ua)) return 'lain';
  return /Version\/[\d.]+.*Safari\//.test(ua) ? 'safari' : 'lain';
}

export const sudahDipasang = () =>
  window.navigator.standalone === true || Boolean(window.matchMedia?.('(display-mode: standalone)').matches);

export function ajakanPasangDitutup() {
  try { return Date.now() - Number(localStorage.getItem(KEY_AJAKAN) || 0) < JEDA_AJAKAN; } catch { return false; }
}

export function tutupAjakanPasang() {
  try { localStorage.setItem(KEY_AJAKAN, String(Date.now())); } catch { /* penyimpanan penuh: ajakan muncul lagi nanti */ }
}
