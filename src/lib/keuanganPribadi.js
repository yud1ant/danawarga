// Hitungan Keuangan Pribadi (ANALISIS-REDESIGN-KEUANGAN-PRIBADI-2026-12-21.md).
// Murni: hanya membaca. Iuran & setoran tabungan komunitas dibaca dari txns komunitas
// untuk ditampilkan, TIDAK pernah disimpan ke catatan pribadi dan tidak mengubah saldo.
import { isSetoranSimpanan } from './bukuTabungan.js';
import { fmtMonth } from '../utils.js';

export const EXPENSE_CATEGORIES = [
  { id: 'Makan', icon: '🍚' },
  { id: 'Transport', icon: '🛵' },
  { id: 'Belanja', icon: '🛒' },
  { id: 'Tagihan', icon: '💡' },
  { id: 'Anak & sekolah', icon: '🎒' },
  { id: 'Sosial', icon: '🤝' },
  { id: 'Tabunganku', icon: '🐷' },
  { id: 'Kesehatan', icon: '💊' },
  { id: 'Pulsa & internet', icon: '📱' },
  { id: 'Bensin', icon: '⛽' },
  { id: 'Hiburan', icon: '🎉' },
  { id: 'Lainnya', icon: '📦' },
];

export const INCOME_CATEGORIES = [
  { id: 'Gaji', icon: '💼' },
  { id: 'Usaha', icon: '🏪' },
  { id: 'Lainnya', icon: '💰' },
];

export const IURAN_CATEGORY = 'Iuran komunitas';
export const TABUNGAN_CATEGORY = 'Tabunganku';
const IURAN_ICON = '🏘️';
const CUSTOM_ICON = '🏷️';
export const CUSTOM_MAX = 20;

// Kategori lama (17 pengeluaran, 6 pemasukan). Teks di database tidak diubah,
// hanya dipetakan saat tampil. Kesehatan & Hiburan kini chip sendiri; Rokok dan nama lain
// yang tidak dikenal tampil apa adanya sebagai kategori buatan sendiri.
const LEGACY_EXPENSE = {
  Jajan: 'Makan',
  Ngopi: 'Makan',
  Transportasi: 'Transport',
  Parkir: 'Transport',
  'Belanja rumah': 'Belanja',
  Fashion: 'Belanja',
  Kecantikan: 'Belanja',
  Cicilan: 'Tagihan',
  Pendidikan: 'Anak & sekolah',
  'Sosial/sedekah': 'Sosial',
  Tabungan: 'Tabunganku',
};

const LEGACY_INCOME = {
  Bonus: 'Gaji',
  'Hasil jualan': 'Usaha',
  'Bantuan keluarga': 'Lainnya',
};

export const displayCategory = (type, category) => {
  const list = type === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
  if (type !== 'income' && category === IURAN_CATEGORY) return IURAN_CATEGORY;
  if (list.some(c => c.id === category)) return category;
  const legacy = type === 'income' ? LEGACY_INCOME : LEGACY_EXPENSE;
  if (legacy[category]) return legacy[category];
  const clean = String(category || '').trim();
  return clean || 'Lainnya';
};

export const isBuiltInCategory = (type, category) => (
  (type === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES).some(c => c.id === category)
  || (type !== 'income' && category === IURAN_CATEGORY)
);

// Kategori buatan sendiri: dari daftar yang disimpan + yang sudah dipakai di catatan
// (jadi tetap muncul di HP lain lewat catatan cloud). Tanpa kolom/SQL baru.
export const customCategories = (type, saved = [], transactions = []) => {
  const out = [];
  const add = (name) => {
    const shown = displayCategory(type, name);
    if (!shown || isBuiltInCategory(type, shown) || out.includes(shown)) return;
    out.push(shown);
  };
  (saved || []).forEach(add);
  (transactions || []).filter(t => (t?.type || 'expense') === type).forEach(t => add(t.category));
  return out;
};

// Nama kategori baru: dirapikan; bila sama dengan chip bawaan (huruf besar/kecil diabaikan)
// atau nama lama, dipakai chip bawaannya.
export const normalizeNewCategory = (type, name) => {
  const clean = String(name || '').replace(/\s+/g, ' ').trim().slice(0, CUSTOM_MAX);
  if (!clean) return '';
  const list = type === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
  const builtIn = list.find(c => c.id.toLowerCase() === clean.toLowerCase());
  if (builtIn) return builtIn.id;
  return displayCategory(type, clean);
};

export const categoryIcon = (type, category) => {
  const shown = displayCategory(type, category);
  if (shown === IURAN_CATEGORY) return IURAN_ICON;
  const list = type === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
  return list.find(c => c.id === shown)?.icon || CUSTOM_ICON;
};

// Ganti kategori di catatan PRIBADI (bukan data komunitas): untuk ubah nama / hapus kategori
// buatan sendiri. Mengembalikan daftar baru + catatan yang berubah (untuk disinkron ke cloud).
export const replaceCategory = (transactions = [], type, from, to, now = new Date().toISOString()) => {
  const changed = [];
  const next = (transactions || []).map(t => {
    if ((t?.type || 'expense') !== type || displayCategory(type, t.category) !== from) return t;
    const updated = { ...t, category: to, updatedAt: now };
    changed.push(updated);
    return updated;
  });
  return { transactions: next, changed };
};

// ---------- tanggal ----------
export const todayLocal = (d = new Date()) => (
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
);

export const addMonths = (ym, n) => {
  const [y, m] = ym.split('-').map(Number);
  const d = new Date(y, m - 1 + n, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
};

export const daysInMonth = (ym) => {
  const [y, m] = ym.split('-').map(Number);
  return new Date(y, m, 0).getDate();
};

const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Ags', 'Sep', 'Okt', 'Nov', 'Des'];

export const dayLabel = (date, today) => {
  if (date === today) return 'Hari ini';
  const [y, m, d] = today.split('-').map(Number);
  if (date === todayLocal(new Date(y, m - 1, d - 1))) return 'Kemarin';
  const [, mm, dd] = date.split('-');
  return `${Number(dd)} ${MONTHS_SHORT[Number(mm) - 1]}`;
};

// ---------- anggaran ----------
// Anggaran bulan itu; kalau belum diisi, pakai anggaran bulan terakhir sebelumnya (terbawa).
// source 'cleared' = pemilik sengaja mengosongkan anggaran: bulan itu dan bulan-bulan
// berikutnya tanpa anggaran sampai diisi lagi.
// openingExpense (pengeluaran sebelum pakai aplikasi, data lama) hanya berlaku di bulannya sendiri.
export const BUDGET_CLEARED = 'cleared';
const isCleared = (t) => t?.source === BUDGET_CLEARED;

export const resolveBudget = (monthlyTargets = {}, month) => {
  const own = monthlyTargets?.[month];
  const openingExpense = Number(own?.openingExpense || 0);
  if (isCleared(own)) return { amount: 0, carried: false, fromMonth: null, openingExpense };
  if (Number(own?.targetExpense || 0) > 0) {
    return { amount: Number(own.targetExpense), carried: false, fromMonth: month, openingExpense };
  }
  const earlier = Object.keys(monthlyTargets || {})
    .filter(m => m < month && (Number(monthlyTargets[m]?.targetExpense || 0) > 0 || isCleared(monthlyTargets[m])))
    .sort();
  const fromMonth = earlier[earlier.length - 1];
  if (!fromMonth || isCleared(monthlyTargets[fromMonth])) return { amount: 0, carried: false, fromMonth: null, openingExpense };
  return { amount: Number(monthlyTargets[fromMonth].targetExpense), carried: true, fromMonth, openingExpense };
};

// ---------- data komunitas (hanya baca) ----------
// "Iuran RW" tetap "Iuran RW" (bukan "Iuran Iuran RW"); "Kas" menjadi "Iuran Kas".
export const iuranLabel = (nama = '') => {
  const clean = String(nama || '').trim();
  if (!clean) return 'Iuran';
  return /^iuran\b/i.test(clean) ? clean : `Iuran ${clean}`;
};

const txnDate = (t) => String(t?.tanggal || t?._date || t?.created_at || '').slice(0, 10);

// komunitas/tenantId opsional: diisi untuk baris dari komunitas lain (iuranLintasKomunitas.js).
export const communityEntries = ({ txns = [], wargaId = '', jenisIuran = [], komunitas = '', tenantId = '' } = {}) => {
  if (!wargaId) return [];
  const iuranName = (dana) => (jenisIuran || []).find(j => j?.fund_id === dana)?.nama || '';
  const extra = {};
  if (komunitas) extra.komunitas = komunitas;
  if (tenantId) extra.tenantId = tenantId;
  const out = [];
  (txns || []).forEach(t => {
    if (!t || t.warga_id !== wargaId) return;
    if (tenantId && t.tenant_id && t.tenant_id !== tenantId) return;
    const date = txnDate(t);
    const amount = Number(t.jumlah || 0);
    if (!date || !(amount > 0)) return;
    if (t.jenis_txn === 'IURAN' && t.jenis !== 'KELUAR') {
      const nama = iuranName(t.dana);
      out.push({
        id: `auto_${t.id}`,
        auto: true,
        kind: 'iuran',
        type: 'expense',
        date,
        amount,
        category: IURAN_CATEGORY,
        note: `${iuranLabel(nama)}${t.bulan ? ` · ${fmtMonth(t.bulan)}` : ''}`,
        ...extra,
      });
    } else if (isSetoranSimpanan(t)) {
      out.push({
        id: `auto_${t.id}`,
        auto: true,
        kind: 'tabungan',
        type: 'expense',
        date,
        amount,
        category: TABUNGAN_CATEGORY,
        note: 'Setoran tabungan komunitas',
        ...extra,
      });
    }
  });
  return out;
};

// ---------- ringkasan bulan ----------
export const monthEntries = ({ manual = [], auto = [], includeAuto = true, month }) => (
  [...(manual || []), ...(includeAuto ? (auto || []) : [])]
    .filter(e => String(e?.date || '').startsWith(month))
    .sort((a, b) => String(b.date).localeCompare(String(a.date))
      || String(b.createdAt || '').localeCompare(String(a.createdAt || '')))
);

export const summarizeMonth = ({ entries = [], budget = { amount: 0, openingExpense: 0 }, month, today }) => {
  const opening = Number(budget?.openingExpense || 0);
  const expenses = entries.filter(e => e.type === 'expense');
  const keluar = opening + expenses.reduce((s, e) => s + Number(e.amount || 0), 0);
  const masuk = entries.filter(e => e.type === 'income').reduce((s, e) => s + Number(e.amount || 0), 0);
  const tabungan = expenses
    .filter(e => displayCategory('expense', e.category) === TABUNGAN_CATEGORY)
    .reduce((s, e) => s + Number(e.amount || 0), 0);

  const totals = {};
  expenses.forEach(e => {
    const c = displayCategory('expense', e.category);
    totals[c] = (totals[c] || 0) + Number(e.amount || 0);
  });
  if (opening > 0) totals['Sebelum dicatat'] = (totals['Sebelum dicatat'] || 0) + opening;
  const sorted = Object.entries(totals).sort((a, b) => b[1] - a[1]);
  const top = sorted.slice(0, 5).map(([category, amount]) => ({ category, amount }));
  const rest = sorted.slice(5);
  if (rest.length) top.push({ category: `${rest.length} kategori lain`, amount: rest.reduce((s, [, a]) => s + a, 0), rest: true });

  const amount = Number(budget?.amount || 0);
  const result = { keluar, masuk, tabungan, kategori: top, budget: amount, sisa: 0, persen: 0, status: 'tanpa', perHari: 0, sisaHari: 0 };
  if (!amount) return result;

  result.sisa = amount - keluar;
  result.persen = Math.min(100, Math.max(0, Math.round((keluar / amount) * 100)));
  const thisMonth = String(today || '').slice(0, 7);
  if (month === thisMonth) {
    const day = Number(today.slice(8, 10)) || 1;
    result.sisaHari = daysInMonth(month) - day + 1;
    if (result.sisa < 0) result.status = 'lewat';
    else {
      result.status = 'aman';
      // Dibulatkan ke bawah per Rp 1.000 supaya mudah dibaca dan tetap aman.
      result.perHari = Math.floor(result.sisa / result.sisaHari / 1000) * 1000;
    }
  } else if (keluar === 0) {
    result.status = 'kosong';
  } else {
    result.status = result.sisa < 0 ? 'lewat_selesai' : 'hemat_selesai';
  }
  return result;
};

export const groupByDay = (entries = [], today) => {
  const map = new Map();
  entries.forEach(e => {
    if (!map.has(e.date)) map.set(e.date, []);
    map.get(e.date).push(e);
  });
  return Array.from(map.entries())
    .sort((a, b) => b[0].localeCompare(a[0]))
    .map(([date, items]) => ({
      date,
      label: dayLabel(date, today),
      keluar: items.filter(i => i.type === 'expense').reduce((s, i) => s + Number(i.amount || 0), 0),
      masuk: items.filter(i => i.type === 'income').reduce((s, i) => s + Number(i.amount || 0), 0),
      items,
    }));
};

// ---------- aktivasi & tombol Danaku di Home (ANALISIS-FAB-CATAT-HOME-2026-12-21.md) ----------
// Disimpan di HP per pemilik (nomor HP / id). Tanpa SQL.
export const pfDataKey = (ownerKey) => `dw_personal_finance_${ownerKey}`;
export const pfActiveKey = (ownerKey) => `dw_pf_aktif_${ownerKey}`;
export const pfFabKey = (ownerKey) => `dw_pf_fab_${ownerKey}`;

// Sudah punya catatan atau anggaran (termasuk data lama / dari cloud) → dianggap aktif.
export const hasPfData = (data = {}) => (
  (Array.isArray(data?.transactions) && data.transactions.length > 0)
  || Object.values(data?.monthlyTargets || {}).some(t => Number(t?.targetExpense || 0) > 0 || t?.source === 'cleared')
  || !!data?.setup
);

export const isPfActive = ({ flag, data } = {}) => flag === '1' || hasPfData(data);

const lsGet = (key) => { try { return localStorage.getItem(key); } catch { return null; } };

export const readPfActive = (ownerKey) => {
  if (!ownerKey) return false;
  let data = {};
  try { data = JSON.parse(lsGet(pfDataKey(ownerKey)) || '{}') || {}; } catch { data = {}; }
  return isPfActive({ flag: lsGet(pfActiveKey(ownerKey)), data });
};

// Tombol Danaku di Home: bawaan tampil.
export const readFabPref = (ownerKey) => lsGet(pfFabKey(ownerKey)) !== '0';
