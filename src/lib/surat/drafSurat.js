// Perubahan template sebelum kop surat pertama kali disimpan ke server: ditahan di HP ini saja.
// Tidak pernah memuat data warga, hanya bentuk suratnya.
import { daftarAwal } from './siapPakai';

const kunci = tenant => `dw_surat_uji_${tenant}`;
export const bacaDraf = tenant => {
  let isi = {};
  try { isi = JSON.parse(localStorage.getItem(kunci(tenant)) || '{}') || {}; } catch { /* draf rusak diabaikan */ }
  return { kop: isi.kop || null, daftar: Array.isArray(isi.daftar) ? isi.daftar : daftarAwal() };
};
export const tulisDraf = (tenant, isi) => { try { localStorage.setItem(kunci(tenant), JSON.stringify(isi)); return true; } catch { return false; } };
export const buangDraf = tenant => { try { localStorage.removeItem(kunci(tenant)); } catch { /* tidak apa-apa */ } };

export const gantiTemplate = (daftar, t) => (daftar.some(x => x.id === t.id) ? daftar.map(x => (x.id === t.id ? t : x)) : [...daftar, t]);
