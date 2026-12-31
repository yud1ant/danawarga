// Bunga pinjaman FLAT (Setting → Aturan pinjaman). Hanya untuk pinjaman BARU yang diajukan saat
// bunga aktif: angka bunga dikunci di baris pinjaman (bunga_persen, bunga_per_bulan, bunga_total).
// Pinjaman lama / tanpa bunga: bunga_total kosong = 0, semua hitungan di sini menghasilkan 0.
//
// Aturan (disepakati 21 Des 2026):
// - bunga per bulan = pokok awal × % per bulan, dibulatkan KE ATAS ke Rp 100;
// - total bunga = bunga per bulan × lama pinjaman (bulan);
// - dibayar penuh walau dilunasi lebih cepat;
// - setiap pembayaran melunasi bunga yang sudah jatuh tempo lebih dulu (bunga ikut ditagih
//   bersama pokok, seperti biaya admin), sisa bunga wajib lunas saat pelunasan.
// Pendapatan bunga dicatat ke dompet BUNGA ("Pendapatan Bunga"), terpisah dari Jasa Admin.

import { dariBukuLama } from './pinjamanLama.js';

export const BUNGA_FUND_ID = 'BUNGA';
export const BUNGA_FUND_NAMA = 'Pendapatan Bunga';
export const BUNGA_PERSEN_MAKS = 20;

const num = v => (Number.isFinite(Number(v)) ? Number(v) : 0);
const bulatKeAtas100 = v => (v > 0 ? Math.ceil(v / 100 - 1e-9) * 100 : 0);

export const isBungaAktif = settings => settings?.bunga_aktif === true && num(settings?.bunga_persen) > 0;

export const normalisasiPersen = v => Math.min(BUNGA_PERSEN_MAKS, Math.max(0, Math.round(num(v) * 100) / 100));

// Lama pinjaman dalam bulan (minimal 1).
export function tenorBulan({ jenis_pelunasan, jumlah_cicilan, siklus_angsuran, tanggal, tgl_lunas } = {}) {
  if (jenis_pelunasan === 'angsur') {
    const n = Math.max(1, Math.floor(num(jumlah_cicilan)) || 1);
    return siklus_angsuran === 'mingguan' ? Math.max(1, Math.ceil((n * 7) / 30)) : n;
  }
  const mulai = Date.parse(tanggal || '');
  const akhir = Date.parse(tgl_lunas || '');
  if (!Number.isFinite(mulai) || !Number.isFinite(akhir) || akhir <= mulai) return 1;
  return Math.max(1, Math.ceil((akhir - mulai) / 86400000 / 30));
}

export function hitungBunga(jumlah, persen, bulan) {
  const pokok = Math.max(0, Math.floor(num(jumlah)));
  const p = normalisasiPersen(persen);
  const b = Math.max(1, Math.floor(num(bulan)) || 1);
  const perBulan = bulatKeAtas100((pokok * p) / 100);
  return { bunga_persen: p, bunga_per_bulan: perBulan, bunga_total: perBulan * b, bulan: b };
}

// Kolom bunga untuk pinjaman baru. {} bila bunga mati, supaya baris pinjaman sama persis
// dengan sebelum fitur ini (aman juga bila SQL 34 belum dijalankan).
export function bungaUntukPengajuan(data = {}, settings = {}) {
  if (!isBungaAktif(settings)) return {};
  const h = hitungBunga(data.jumlah, settings.bunga_persen, tenorBulan(data));
  if (h.bunga_total <= 0) return {};
  return { bunga_persen: h.bunga_persen, bunga_per_bulan: h.bunga_per_bulan, bunga_total: h.bunga_total, bunga_terbayar: 0 };
}

// Ubah pengajuan sebelum cair (edit admin): hitung ulang dengan % yang sudah dikunci di pinjaman.
export function bungaUntukEdit(loan = {}, data = {}) {
  if (!(num(loan.bunga_total) > 0) || !(num(loan.bunga_persen) > 0)) return {};
  const h = hitungBunga(data.jumlah, loan.bunga_persen, tenorBulan(data));
  return { bunga_per_bulan: h.bunga_per_bulan, bunga_total: h.bunga_total, bunga_terbayar: 0 };
}

export const punyaBunga = loan => num(loan?.bunga_total) > 0;
export const bungaTerbayar = loan => Math.max(0, num(loan?.bunga_terbayar));
export const sisaBunga = loan => Math.max(0, num(loan?.bunga_total) - bungaTerbayar(loan));
const jumlahAngsuran = loan => (loan?.jenis_pelunasan === 'angsur' ? Math.max(1, Math.floor(num(loan?.jumlah_cicilan)) || 1) : 1);

// Bunga yang ikut ditagih bila warga membayar pokok sebesar `pokokBayar` sekarang.
// Bunga jatuh tempo dihitung dari angsuran ke-berapa yang sedang dibayar (pokok terbayar
// setelah pembayaran ini). Pelunasan pokok = seluruh sisa bunga.
export function bungaJatuhTempo(loan = {}, pokokBayar = 0) {
  const sisaB = sisaBunga(loan);
  if (sisaB <= 0) return 0;
  const pokok = Math.max(0, num(pokokBayar));
  const sisa = Math.max(0, num(loan.sisa));
  if (pokok <= 0) return 0;
  if (pokok >= sisa) return sisaB;
  const jumlah = Math.max(0, num(loan.jumlah));
  const n = jumlahAngsuran(loan);
  if (jumlah <= 0 || n <= 1) return sisaB;
  const terbayarSetelah = Math.max(0, jumlah - sisa) + pokok;
  const ke = Math.min(n, Math.max(1, Math.ceil(terbayarSetelah / (jumlah / n) - 1e-9)));
  const total = num(loan.bunga_total);
  // Pinjaman dari buku lama: sisa bunganya bisa berbeda dari jadwal, jadi dihitung dari cicilan yang tersisa.
  const wajib = dariBukuLama(loan)
    ? total - num(loan.bunga_per_bulan) * (n - ke)
    : Math.min(total, Math.ceil((total * ke) / n));
  return Math.min(sisaB, Math.max(0, wajib - bungaTerbayar(loan)));
}

// Jadwal angsuran untuk tampilan (form pengajuan & detail). Pokok dibagi rata, sisa pembulatan
// di angsuran terakhir (sama dengan kartu pinjaman); bunga per angsuran mengikuti bungaJatuhTempo.
export function jadwalAngsuran({ jumlah, jenis_pelunasan, jumlah_cicilan, bunga_total } = {}) {
  const pokok = Math.max(0, Math.floor(num(jumlah)));
  const n = jenis_pelunasan === 'angsur' ? Math.max(1, Math.floor(num(jumlah_cicilan)) || 1) : 1;
  const total = Math.max(0, num(bunga_total));
  const rows = [];
  let pokokSudah = 0;
  let bungaSudah = 0;
  for (let ke = 1; ke <= n; ke += 1) {
    const p = ke === n ? pokok - pokokSudah : Math.floor(pokok / n);
    const bWajib = ke === n ? total : Math.min(total, Math.ceil((total * ke) / n));
    const b = Math.max(0, bWajib - bungaSudah);
    pokokSudah += p;
    bungaSudah += b;
    rows.push({ ke, pokok: p, bunga: b, total: p + b });
  }
  return rows;
}

// Perkiraan bunga flat bila dihitung dari sisa pinjaman (anuitas sederhana): 2n/(n+1) × flat.
export const setaraSisaPinjaman = (persen, bulan) => {
  const n = Math.max(1, Math.floor(num(bulan)) || 1);
  return Math.round(((2 * n) / (n + 1)) * normalisasiPersen(persen) * 100) / 100;
};

// Ringkasan pinjaman untuk kartu/detail.
export function ringkasBunga(loan = {}) {
  if (!punyaBunga(loan)) return null;
  return {
    persen: num(loan.bunga_persen),
    perBulan: num(loan.bunga_per_bulan),
    total: num(loan.bunga_total),
    terbayar: bungaTerbayar(loan),
    sisa: sisaBunga(loan),
  };
}
