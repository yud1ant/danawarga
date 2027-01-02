import { computeTunggakanIuran } from './tunggakanIuran.js';
import { kunciIuran } from './laporanSaya.js';

// Sisa iuran untuk halaman warga, memakai rumus yang sama dengan halaman Tunggakan pengurus.
// `baris`: iuran yang tampil ({ key, target_warga_id, id, fund_id, nama }). `menunggu`: hasil iuranMenunggu().
// Bukti yang sedang diperiksa dipisah: bukan belum bayar, tetapi juga belum lunas.
export function sisaIuranSaya({ baris, warga, menunggu = new Set(), ...data }) {
  const rekap = computeTunggakanIuran({ ...data, warga: warga.filter(w => w && w.aktif !== false) });
  const nunggak = new Map(rekap.flatMap(w => w.tPerJenis.filter(j => j.total > 0).map(j => [`${w.id}__${j.id}`, j])));
  const belum = [], diperiksa = [];
  baris.forEach(b => {
    const j = nunggak.get(b.key);
    if (!j) return;
    const nominal = j.total / j.tunggakan.length;
    j.tunggakan.forEach(bulan => (menunggu.has(kunciIuran(b.target_warga_id, b.fund_id, bulan)) ? diperiksa : belum).push({ key: b.key, baris: b, bulan, nominal }));
  });
  const jumlah = isi => isi.reduce((n, x) => n + x.nominal, 0);
  return { belum, diperiksa, totalBelum: jumlah(belum), totalDiperiksa: jumlah(diperiksa) };
}
