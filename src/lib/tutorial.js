// Playlist "Tutorial DANAWARGA" di YouTube. Semua tautan tutorial membuka playlist ini,
// jadi video baru ikut muncul tanpa mengubah aplikasi.
export const TUTORIAL_PLAYLIST_URL = 'https://www.youtube.com/playlist?list=PLYBQn_BCMky0';

// Kartu ajakan di Home: sekali ditutup, tidak muncul lagi di perangkat ini (menu Tutorial tetap ada).
const KEY_KARTU = 'dw_kartu_tutorial_ditutup';

export function kartuTutorialDitutup() {
  try { return localStorage.getItem(KEY_KARTU) === '1'; } catch { return false; }
}

export function tutupKartuTutorial() {
  try { localStorage.setItem(KEY_KARTU, '1'); } catch { /* penyimpanan penuh: kartu muncul lagi nanti */ }
}
