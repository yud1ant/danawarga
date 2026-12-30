// Posisi tunai/bank terakhir di HP ini, hanya supaya kartu Kas & Bank langsung tampil saat dibuka.
// Bukan dasar hitungan: pemeriksaan uang cukup dan semua penyimpanan tetap memakai angka dari server.
// Riwayat dan keterangan transaksi sengaja tidak disimpan. Dibuang saat keluar akun.
const AWALAN = 'dw_kas_tempat_';
const kunci = (tenant, akun) => `${AWALAN}${tenant}_${akun}`;
const angka = n => typeof n === 'number' && Number.isFinite(n);

export const bacaKas = (tenant, akun) => {
  if (!tenant || !akun) return null;
  try {
    const d = JSON.parse(localStorage.getItem(kunci(tenant, akun)) || 'null');
    return d && angka(d.tunai) && angka(d.bank) ? { status: 'ada', siap: true, lama: true, tunai: d.tunai, bank: d.bank, jumlahBelum: Number(d.belum) || 0 } : null;
  } catch {
    return null;
  }
};

export const simpanKas = (tenant, akun, data) => {
  if (!tenant || !akun) return;
  try {
    if (data?.siap) localStorage.setItem(kunci(tenant, akun), JSON.stringify({ tunai: Number(data.tunai), bank: Number(data.bank), belum: (data.belum || []).length }));
    else localStorage.removeItem(kunci(tenant, akun));
  } catch { /* hanya tampilan */ }
};

export const buangKas = () => {
  try {
    Object.keys(localStorage).filter(k => k.startsWith(AWALAN)).forEach(k => localStorage.removeItem(k));
  } catch { /* hanya tampilan */ }
};
