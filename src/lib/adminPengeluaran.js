// Logika halaman Dana Keluar (ANALISIS-UIUX-DANA-KELUAR-2026-12-12.md). Sama dengan PengeluaranForm lama:
// hanya tampilan yang berubah. Murni (tanpa React/store) agar bisa diuji.
import { fmt } from '../utils.js';

export const OTHER_EXPENSE_TYPE = '__LAINNYA__';

export const normalizeExpenseTypeId = (name = '') => (
  String(name).trim().toUpperCase().replace(/[^A-Z0-9]+/g, '_').replace(/^_+|_+$/g, '')
);

export const getEffectiveBalance = (fund = {}, fin = {}) => {
  const saldo = Number(fund?.saldo || 0);
  const piutang = Number(fin?.piutangByFund?.[fund?.id] || 0);
  return Math.max(0, saldo - piutang);
};

// Dompet yang boleh untuk pengeluaran (tanpa SP & arisan), saldo efektif terbesar dulu.
export const getExpenseFunds = (funds = [], fin = {}) => (funds || [])
  .filter(fund => fund && fund.id !== 'SP' && !fund.is_arisan)
  .map(fund => ({ ...fund, efektif: getEffectiveBalance(fund, fin) }))
  .sort((a, b) => b.efektif - a.efektif);

// Jenis pengeluaran tersimpan di pengaturan + yang pernah dipakai di transaksi (kecuali yang disembunyikan).
export const getExpenseTypes = (expenseTypes = [], txns = []) => {
  const saved = new Map();
  const hidden = new Set();
  (expenseTypes || []).forEach(category => {
    const id = String(category?.id || '').trim();
    const name = String(category?.nama || category?.name || '').trim();
    if (!id || id === 'LAINNYA') return;
    if (category?.aktif === false) { hidden.add(id); return; }
    if (name && !saved.has(id)) saved.set(id, name);
  });
  (txns || []).forEach(txn => {
    if (txn?.jenis_txn !== 'PENGELUARAN') return;
    const category = txn?.metadata?.expense_category;
    const id = String(category?.id || '').trim();
    const name = String(category?.name || '').trim();
    if (id && id !== 'LAINNYA' && name && !hidden.has(id) && !saved.has(id)) saved.set(id, name);
  });
  return Array.from(saved, ([id, nama]) => ({ id, nama }));
};

// Info talangan bila jumlah melebihi saldo efektif dompet ('' bila cukup).
export const getTalanganInfo = ({ funds = [], fin = {}, dana = '', jumlah = 0 } = {}) => {
  const target = (funds || []).find(fund => fund.id === dana);
  if (!target || !(jumlah > 0)) return '';
  const saldo = getEffectiveBalance(target, fin);
  if (jumlah <= saldo) return '';
  const kurang = jumlah - saldo;
  const penalang = (funds || [])
    .filter(fund => fund.id !== dana && fund.id !== 'SP' && !fund.is_arisan)
    .sort((a, b) => getEffectiveBalance(b, fin) - getEffectiveBalance(a, fin))[0];
  return penalang && getEffectiveBalance(penalang, fin) > 0
    ? `Saldo ${target.nama} kurang ${fmt(kurang)}. Kekurangan akan ditalangi otomatis oleh Dana ${penalang.nama}.`
    : `Saldo ${target.nama} kurang ${fmt(kurang)}. Saldo akan menjadi MINUS.`;
};

// Pesan error pertama ('' bila valid).
export const validatePengeluaran = ({ dana, jumlah, jenis, ket, uploading } = {}) => {
  if (uploading) return 'Tunggu upload bukti selesai.';
  if (!dana) return 'Pilih sumber dana.';
  if (!(jumlah > 0)) return 'Isi jumlah pengeluaran.';
  if (!jenis) return 'Pilih jenis pengeluaran.';
  if (jenis === OTHER_EXPENSE_TYPE && !String(ket || '').trim()) return 'Keterangan wajib diisi untuk jenis Lainnya.';
  return '';
};

// Data yang dikirim ke addTxn — sama dengan PengeluaranForm lama.
export const buildPengeluaranPayload = ({ dana, jumlah, jenis, jenisNama = '', ket = '', tgl, bukti = '', metode = 'cash' } = {}) => {
  const lainnya = jenis === OTHER_EXPENSE_TYPE;
  const categoryName = lainnya ? 'Lainnya' : jenisNama;
  const categoryId = lainnya ? 'LAINNYA' : normalizeExpenseTypeId(categoryName);
  const rincian = String(ket || '').trim();
  return {
    dana,
    jumlah,
    ket: lainnya ? rincian : [categoryName, rincian].filter(Boolean).join(' - '),
    tgl,
    bukti,
    metode,
    expense_category: { id: categoryId, name: categoryName },
  };
};
