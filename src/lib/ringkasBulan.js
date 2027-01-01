import { fmtMonth } from '../utils.js';

const nomor = m => Number(m.slice(0, 4)) * 12 + Number(m.slice(5, 7));
const BULAN = /^\d{4}-(0[1-9]|1[0-2])$/;

// ['2027-01','2027-03'] -> "Jan, Mar 2027"; tiga bulan berurutan atau lebih -> "Jan–Mar 2027".
// Tahun ditulis sekali di belakang setiap kelompok tahun.
export function ringkasBulan(daftar = []) {
  const urut = [...new Set((Array.isArray(daftar) ? daftar : [daftar]).filter(m => BULAN.test(m)))].sort();
  const perTahun = new Map();
  urut.forEach(m => {
    const deret = perTahun.get(m.slice(0, 4)) || [];
    const akhir = deret[deret.length - 1];
    if (akhir && nomor(m) === nomor(akhir[akhir.length - 1]) + 1) akhir.push(m); else deret.push([m]);
    perTahun.set(m.slice(0, 4), deret);
  });
  const nama = m => fmtMonth(m).split(' ')[0];
  return [...perTahun].map(([tahun, deret]) => `${deret.map(d => (
    d.length > 2 ? `${nama(d[0])}–${nama(d[d.length - 1])}` : d.map(nama).join(', ')
  )).join(', ')} ${tahun}`).join('; ');
}

// Hanya untuk tampilan. Label yang tersimpan tidak diubah, karena dipakai sebagai keterangan saat transaksinya dicatat.
export function labelItem(item = {}) {
  const label = item.label || '';
  const bulan = item.jenis === 'iuran' ? ringkasBulan(item.meta?.bulan) : '';
  return bulan ? `${label.replace(/\s*\(\d+ bln\)$/, '')} · ${bulan}` : label;
}
