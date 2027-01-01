// Tautan yang dibuka sebelum login (mis. danawarga.id/iuran dari grup WhatsApp) diingat lewat
// state navigasi: /login -> /hub -> halaman tujuan. Hanya halaman warga yang boleh jadi tujuan.
const HALAMAN_TUJUAN = [
  '/iuran', '/pinjaman', '/simpanan', '/simpan-pinjam', '/arisan', '/donasi-warga', '/polling',
  '/kata-warga', '/direktori', '/inventaris', '/kearsipan', '/nomor-penting', '/keuangan-pribadi', '/profil', '/tamu', '/lelang', '/kurban', '/saweran', '/data-warga', '/surat',
];

export const tujuanDariLokasi = ({ pathname = '', search = '' } = {}) => {
  const path = String(pathname).replace(/\/+$/, '');
  // Link undangan: sesudah masuk kembali ke undangannya, tidak mengisi ulang.
  if (path === '/join') return search ? `/join${search}` : '';
  return HALAMAN_TUJUAN.includes(path) ? `${path}${search}` : '';
};

// Isi state diperiksa ulang supaya tidak pernah mengarah ke luar daftar di atas.
export const bacaTujuan = (state) => {
  const [pathname, ...sisa] = String(state?.tujuan || '').split('?');
  return tujuanDariLokasi({ pathname, search: sisa.length ? `?${sisa.join('?')}` : '' });
};

export const stateTujuan = (tujuan) => (tujuan ? { tujuan } : undefined);

// Undangan tidak perlu memilih komunitas dulu, jadi langsung dibuka tanpa lewat /hub.
export const arahSesudahLogin = (state) => {
  const tujuan = bacaTujuan(state);
  return tujuan.startsWith('/join?') ? { to: tujuan } : { to: '/hub', state: stateTujuan(tujuan) };
};
