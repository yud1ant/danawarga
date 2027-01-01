// Balon tips ganti peran: kapan muncul sendiri dan apa isinya. Hanya tampilan; catatannya di HP ini saja.
const kunci = akun => `dw_balon_peran_${akun}`;
export const bacaBalon = akun => { try { return JSON.parse(localStorage.getItem(kunci(akun)) || '{}') || {}; } catch { return {}; } };
export const catatBalon = (akun, jenis) => { try { localStorage.setItem(kunci(akun), JSON.stringify({ ...bacaBalon(akun), [jenis]: true })); } catch { /* cukup tertutup di layar ini */ } };

// 'warga' = sedang melihat sebagai warga padahal punya peran pengurus; selain itu 'peran'.
export const jenisBalon = aktif => (aktif === 'warga' ? 'warga' : 'peran');

// Yang sudah pernah melihat balon Mode Warga pasti sudah bisa berganti peran, jadi balon pertama tidak perlu lagi.
export const balonOtomatis = ({ jumlahMode, aktif, diHome, adaWargaLain, tahan, dilihat }) => {
  if (jumlahMode < 2 || !diHome || tahan || dilihat.warga) return null;
  if (aktif === 'warga') return 'warga';
  return adaWargaLain && !dilihat.peran ? 'peran' : null;
};

export const gunaPeran = (id, sebutan = 'warga') => ({
  admin: 'untuk mengelola', bendahara: 'untuk mengurus keuangan', koordinator: 'untuk mengurus kelompok',
  warga: `melihat yang ${sebutan} lihat`, penabung: 'untuk melihat tabungan',
}[id] || '');
