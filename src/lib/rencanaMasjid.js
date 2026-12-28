// Rencana Keuangan masjid: anggaran tahunan dan target dana. Hanya angka pembanding:
// tidak pernah membuat transaksi, memotong, atau memindahkan saldo. Diuji scripts/test-masjid.mjs.
import { fmt } from '../utils.js';
import { normalizeExpenseTypeId } from './adminPengeluaran.js';
import { isFundTransferTransaction } from './fundTransfer.js';
import { isLoanDisbursementTxn, txnDate } from './laporan/kasBulanan.js';

const angka = v => Math.max(0, Math.round(Number(v) || 0));
const persenDari = (a, b) => (b > 0 ? Math.round((a / b) * 100) : 0);

const belanja = txns => (txns || []).filter(t => t?.jenis_txn === 'PENGELUARAN' && t.jenis === 'KELUAR'
  && !isFundTransferTransaction(t) && !isLoanDisbursementTxn(t));

export const hitungAnggaran = ({ pos = [], txns = [], tahun }) => {
  const terpakai = new Map();
  let total = 0;
  belanja(txns).filter(t => txnDate(t).startsWith(`${tahun}-`)).forEach(t => {
    const id = normalizeExpenseTypeId(t.metadata?.expense_category?.name || '') || 'LAINNYA';
    terpakai.set(id, (terpakai.get(id) || 0) + angka(t.jumlah));
    total += angka(t.jumlah);
  });
  const baris = (pos || []).map(p => {
    const rencana = angka(p.jumlah);
    const pakai = terpakai.get(normalizeExpenseTypeId(p.nama)) || 0;
    const persen = persenDari(pakai, rencana);
    return { ...p, rencana, terpakai: pakai, sisa: rencana - pakai, persen, status: pakai > rencana ? 'lewat' : persen >= 80 ? 'hampir' : 'aman' };
  });
  const rencana = baris.reduce((s, b) => s + b.rencana, 0);
  const masukPos = baris.reduce((s, b) => s + b.terpakai, 0);
  return { baris, rencana, terpakai: masukPos, sisa: rencana - masukPos, diLuar: total - masukPos };
};

// Pesan di form pengeluaran. Hanya mengingatkan, tidak pernah memblokir.
export const infoAnggaran = ({ anggaran = {}, txns = [], tahun, jenisNama = '', jumlah = 0 }) => {
  const id = normalizeExpenseTypeId(jenisNama);
  const pos = (anggaran?.[tahun] || []).find(p => normalizeExpenseTypeId(p.nama) === id);
  if (!id || !pos) return null;
  const b = hitungAnggaran({ pos: [pos], txns, tahun }).baris[0];
  const sisa = b.sisa - angka(jumlah);
  return sisa < 0
    ? { lewat: true, teks: `Melewati anggaran ${pos.nama} ${tahun} sebesar ${fmt(-sisa)}. Tetap bisa disimpan.` }
    : { lewat: false, teks: `Sisa anggaran ${pos.nama} ${tahun}: ${fmt(sisa)}${jumlah > 0 ? ' setelah pengeluaran ini' : ''}.` };
};

const selisihBulan = (dari, sampai) => {
  const [y1, m1] = dari.split('-').map(Number);
  const [y2, m2] = sampai.split('-').map(Number);
  return ((y2 - y1) * 12) + (m2 - m1);
};

// Terkumpul = saldo dana sekarang + belanja dari dana itu sejak target dibuat. Jadi membelanjakan
// uangnya tidak menurunkan kemajuan, sedangkan uang yang dipindah ke dana lain memang berkurang.
export const hitungTarget = ({ target, funds = [], txns = [], hariIni }) => {
  const fund = (funds || []).find(f => f?.id === target?.fund_id);
  const jumlah = angka(target?.jumlah);
  const dipakai = belanja(txns).filter(t => t.dana === target?.fund_id && txnDate(t) >= (target?.mulai || '')).reduce((s, t) => s + angka(t.jumlah), 0);
  const terkumpul = Math.max(0, Number(fund?.saldo || 0) + dipakai);
  const kurang = Math.max(0, jumlah - terkumpul);
  const bulanLagi = target?.batas ? selisihBulan(hariIni.slice(0, 7), target.batas) : null;
  return {
    ...target, jumlah, terkumpul, dipakai, kurang,
    danaNama: fund?.nama || 'Dana tidak ditemukan',
    persen: Math.min(100, jumlah > 0 ? Math.floor((terkumpul / jumlah) * 100) : 0),
    tercapai: jumlah > 0 && kurang === 0,
    lewatBatas: bulanLagi !== null && bulanLagi < 0 && kurang > 0,
    perBulan: bulanLagi !== null && bulanLagi >= 0 && kurang > 0 ? Math.ceil(kurang / (bulanLagi + 1)) : 0,
  };
};

export const teksTarget = (t, namaMasjid, batasLabel) => [
  `*${t.nama}*`,
  namaMasjid,
  '',
  `Target: ${fmt(t.jumlah)}${batasLabel ? ` (sampai ${batasLabel})` : ''}`,
  `Terkumpul: ${fmt(t.terkumpul)} (${t.persen}%)`,
  t.tercapai ? 'Alhamdulillah, target sudah tercapai.' : `Kurang: ${fmt(t.kurang)}`,
  '',
  'Terima kasih kepada jamaah dan para donatur.',
].join('\n').replace(/\u00a0/g, ' ');

export const cekPos = (pos = []) => {
  const terpakai = new Set();
  for (const p of pos) {
    const id = normalizeExpenseTypeId(p?.nama);
    if (!id) return 'Setiap pos perlu nama.';
    if (terpakai.has(id)) return `Pos "${p.nama}" tertulis dua kali.`;
    if (!angka(p.jumlah)) return `Isi rencana untuk "${p.nama}".`;
    terpakai.add(id);
  }
  return '';
};
