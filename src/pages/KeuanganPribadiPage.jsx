// Keuangan Pribadi (redesign 21 Des 2026, ANALISIS-REDESIGN-KEUANGAN-PRIBADI-2026-12-21.md).
// Catatan pribadi: localStorage + cloud (hanya pemilik ber-kartu, SQL 30).
// Iuran & setoran tabungan komunitas hanya DIBACA dari txns untuk ditampilkan; tidak disimpan
// ke catatan pribadi dan tidak mengubah saldo/transaksi komunitas. Komunitas lain yang saya ikuti
// dibaca lewat iuranLintasKomunitas.js (ANALISIS-IURAN-LINTAS-KOMUNITAS-2026-12-21.md).
import { useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import CatatFab from '../components/CatatFab';
import { useShallow } from 'zustand/react/shallow';
import useAuthStore from '../store/authStore';
import useAppStore from '../store/appStore';
import {
  deletePersonalFinanceTransaction,
  getPersonalFinanceOwnerKey,
  loadPersonalFinanceData,
  savePersonalFinanceTarget,
  savePersonalFinanceTransaction,
} from '../lib/personalFinanceDb';
import { identityAccountId } from '../lib/identitySession';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import { loadLintasKomunitas, otherCommunityOnly, readLintasCache } from '../lib/iuranLintasKomunitas';
import {
  BUDGET_CLEARED, CUSTOM_MAX, EXPENSE_CATEGORIES, INCOME_CATEGORIES, addMonths, categoryIcon, communityEntries,
  customCategories, normalizeNewCategory, replaceCategory,
  hasPfData, pfActiveKey, pfFabKey, readFabPref, readPfActive,
  displayCategory, groupByDay, monthEntries, resolveBudget, summarizeMonth, todayLocal,
} from '../lib/keuanganPribadi';
import { findUserWarga, fmt, fmtDate, fmtMonth, uid } from '../utils';
import KembaliTutup from '../components/KembaliTutup';
import KembaliTutupForm from '../components/KembaliTutupForm';

function toNumber(value) {
  return Number(String(value || '').replace(/[^\d]/g, '')) || 0;
}

function formatInput(value) {
  const num = toNumber(value);
  return num ? num.toLocaleString('id-ID') : '';
}

function getStorageKey(user) {
  const identity = user?.hp || user?.id || user?.warga_id || 'guest';
  return `dw_personal_finance_${identity}`;
}

function loadFinanceData(user) {
  try {
    const raw = localStorage.getItem(getStorageKey(user));
    if (!raw) return { setup: null, transactions: [], monthlyTargets: {}, customCategories: {} };
    const parsed = JSON.parse(raw);
    const setup = parsed?.setup || null;
    const monthlyTargets = { ...(parsed?.monthlyTargets || {}) };
    if (setup?.currentMonth && !monthlyTargets[setup.currentMonth]) {
      monthlyTargets[setup.currentMonth] = {
        targetExpense: Number(setup.currentMonthExpenseEstimate || 0),
        openingExpense: Number(setup.currentMonthExpenseBeforeApp || 0),
        incomeEstimate: Number(setup.currentMonthIncomeEstimate || 0),
        source: 'initial_setup',
        savedAt: setup.savedAt || new Date().toISOString(),
      };
    }
    return {
      setup,
      transactions: Array.isArray(parsed?.transactions) ? parsed.transactions : [],
      // Kategori buatan sendiri (hanya di HP; yang sudah dipakai ikut terbawa lewat catatan cloud).
      customCategories: parsed?.customCategories && typeof parsed.customCategories === 'object' ? parsed.customCategories : {},
      monthlyTargets,
    };
  } catch {
    return { setup: null, transactions: [], monthlyTargets: {}, customCategories: {} };
  }
}

const autoKey = (ownerKey) => `dw_pf_auto_${ownerKey}`;
const readAutoPref = (ownerKey) => {
  try { return localStorage.getItem(autoKey(ownerKey)) !== '0'; } catch { return true; }
};

const newForm = (today) => ({ type: 'expense', amount: '', category: 'Makan', date: today, note: '' });

const C = {
  ink: '#0f172a', sub: '#64748b', line: '#e2e8f0', soft: '#f8fafc',
  good: '#047857', goodBg: '#ecfdf5', warn: '#c2410c', warnBg: '#fff7ed', red: '#be123c', redBg: '#fff1f2',
  bar: '#10b981',
};

const card = { background: '#fff', border: `1px solid ${C.line}`, borderRadius: 16, padding: 16 };
const inputStyle = {
  width: '100%', padding: '10px 12px', borderRadius: 10, border: '1px solid #cbd5e1',
  background: '#fff', fontSize: 15, boxSizing: 'border-box', outline: 'none',
};
const navBtn = {
  width: 34, height: 34, borderRadius: 999, border: `1px solid ${C.line}`, background: '#fff',
  fontSize: 18, fontWeight: 800, color: C.ink, cursor: 'pointer',
};

export default function KeuanganPribadiPage() {
  const user = useAuthStore(s => s.user);
  const { activeCommunityId, txns, settings, wargaList } = useAppStore(useShallow(s => ({
    activeCommunityId: s.activeCommunityId, txns: s.txns, settings: s.settings, wargaList: s.wargaList,
  })));
  const today = todayLocal();
  const thisMonth = today.slice(0, 7);

  const [data, setData] = useState(() => loadFinanceData(user));
  const [selectedMonth, setSelectedMonth] = useState(thisMonth);
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  // Dibuka dari tombol Danaku di Home (?catat=1): lembar Catat langsung terbuka, lalu kembali ke Home.
  const launchedFromHome = useRef(location.state?.from === 'home');
  const [activeFlag, setActiveFlag] = useState(() => readPfActive(getPersonalFinanceOwnerKey(user)));
  const [sheet, setSheet] = useState(() => (
    searchParams.get('catat') === '1' && readPfActive(getPersonalFinanceOwnerKey(user))
      ? { editingId: null, form: newForm(todayLocal()) }
      : null
  )); // { editingId, form }
  const [fabHome, setFabHome] = useState(() => readFabPref(getPersonalFinanceOwnerKey(user)));
  const [introBudget, setIntroBudget] = useState('');
  const [sheetError, setSheetError] = useState('');
  const [budgetDraft, setBudgetDraft] = useState(null);
  const [hasKartu, setHasKartu] = useState(true);
  const [showAutoInfo, setShowAutoInfo] = useState(false);
  const [newCat, setNewCat] = useState(null); // null = tertutup, string = sedang mengetik
  const [renameFrom, setRenameFrom] = useState(null); // nama kategori yang sedang diubah namanya
  const [accountId, setAccountId] = useState(null);
  const [lintasState, setLintasState] = useState({ accountId: null, entries: [] });

  const active = activeFlag || hasPfData(data);
  const tenantId = activeCommunityId || localStorage.getItem('dw_active_comm_id') || 'default';
  const ownerKey = getPersonalFinanceOwnerKey(user);
  const realWargaId = user?.warga_id || user?.id || null;
  const myWargaId = findUserWarga(user, wargaList, activeCommunityId)?.id || user?.warga_id || user?.id || '';
  const [includeAuto, setIncludeAuto] = useState(() => readAutoPref(ownerKey));

  const saveData = (nextData) => {
    setData(nextData);
    localStorage.setItem(getStorageKey(user), JSON.stringify(nextData));
  };

  useEffect(() => {
    let cancelled = false;
    identityAccountId().then(id => {
      if (cancelled) return;
      setHasKartu(!!id);
      setAccountId(id || null);
      // Tampilkan cache iuran komunitas lain dulu (bila ada), lalu disegarkan di effect bawah.
      if (id) setLintasState(s => (s.accountId === id ? s : { accountId: id, entries: readLintasCache(id) }));
    }).catch(() => {});
    loadPersonalFinanceData({ tenantId, ownerKey })
      .then(cloudData => {
        if (cancelled || !cloudData) return;
        const hasCloudData = cloudData.setup
          || Object.keys(cloudData.monthlyTargets || {}).length > 0
          || (cloudData.transactions || []).length > 0;
        if (!hasCloudData) return;
        setData(current => {
          const txById = new Map();
          [...(current.transactions || []), ...(cloudData.transactions || [])].forEach(item => {
            if (item?.id) txById.set(item.id, item);
          });
          const merged = {
            setup: cloudData.setup || current.setup,
            customCategories: current.customCategories || {},
            monthlyTargets: { ...(current.monthlyTargets || {}), ...(cloudData.monthlyTargets || {}) },
            transactions: Array.from(txById.values()).sort((a, b) => (b.date || '').localeCompare(a.date || '') || (b.createdAt || '').localeCompare(a.createdAt || '')),
          };
          localStorage.setItem(getStorageKey(user), JSON.stringify(merged));
          return merged;
        });
      })
      .catch(err => console.warn('[Keuangan Pribadi] Gagal memuat data cloud:', err.message || err));
    return () => { cancelled = true; };
  }, [ownerKey, tenantId, user]);

  // Iuran & tabungan saya di komunitas lain: tampil dari cache dulu, lalu disegarkan (hanya baca).
  useEffect(() => {
    if (!accountId || !isSupabaseConfigured()) return undefined;
    let cancelled = false;
    loadLintasKomunitas({ supabase, accountId })
      .then(entries => { if (!cancelled && entries) setLintasState({ accountId, entries }); })
      .catch(err => console.warn('[Keuangan Pribadi] Gagal memuat iuran komunitas lain:', err.message || err));
    return () => { cancelled = true; };
  }, [accountId]);

  const auto = useMemo(() => {
    const own = communityEntries({
      txns, wargaId: myWargaId, jenisIuran: settings?.jenis_iuran || [],
      komunitas: settings?.nama_komunitas || settings?.nama_rt || '',
    });
    const ids = new Set(own.map(e => e.id));
    const lintas = lintasState.accountId && lintasState.accountId === accountId ? lintasState.entries : [];
    const others = otherCommunityOnly(lintas, tenantId).filter(e => !ids.has(e.id));
    return [...own, ...others];
  }, [txns, myWargaId, settings?.jenis_iuran, settings?.nama_komunitas, settings?.nama_rt, lintasState, accountId, tenantId]);

  const entries = useMemo(() => monthEntries({
    manual: data.transactions, auto, includeAuto, month: selectedMonth,
  }), [data.transactions, auto, includeAuto, selectedMonth]);

  const budget = useMemo(() => resolveBudget(data.monthlyTargets, selectedMonth), [data.monthlyTargets, selectedMonth]);
  const sum = useMemo(() => summarizeMonth({ entries, budget, month: selectedMonth, today }), [entries, budget, selectedMonth, today]);
  const days = useMemo(() => groupByDay(entries, today), [entries, today]);
  const autoThisMonth = auto.some(a => a.date.startsWith(selectedMonth));

  const toggleAuto = () => {
    const next = !includeAuto;
    setIncludeAuto(next);
    try { localStorage.setItem(autoKey(ownerKey), next ? '1' : '0'); } catch { /* abaikan */ }
  };

  // ---------- anggaran ----------
  const saveBudget = () => {
    const amount = toNumber(budgetDraft);
    // Kosong = berhenti memakai anggaran (cukup mencatat). Bila memang belum ada anggaran, tutup saja.
    if (!amount && !budget.amount) { setBudgetDraft(null); return; }
    const existing = data.monthlyTargets?.[selectedMonth] || {};
    const target = {
      targetExpense: amount,
      openingExpense: Number(existing.openingExpense || 0),
      incomeEstimate: Number(existing.incomeEstimate || 0),
      source: amount ? 'monthly' : BUDGET_CLEARED,
      savedAt: new Date().toISOString(),
    };
    saveData({ ...data, monthlyTargets: { ...(data.monthlyTargets || {}), [selectedMonth]: target } });
    savePersonalFinanceTarget({ tenantId, ownerKey, wargaId: realWargaId, month: selectedMonth, target })
      .catch(err => console.warn('[Keuangan Pribadi] Gagal sync anggaran:', err.message || err));
    setBudgetDraft(null);
  };

  // ---------- catat ----------
  const openNew = () => {
    const date = selectedMonth === thisMonth ? today : `${selectedMonth}-01`;
    setSheet({ editingId: null, form: { ...newForm(today), date } });
    setNewCat(null); setRenameFrom(null);
    setSheetError('');
  };

  const openEdit = (item) => {
    if (item.auto) return;
    setSheet({
      editingId: item.id,
      form: { type: item.type, amount: formatInput(item.amount), category: item.category, date: item.date, note: item.note || '' },
    });
    setNewCat(null); setRenameFrom(null);
    setSheetError('');
  };

  const closeSheet = () => {
    setSheet(null);
    if (launchedFromHome.current) {
      launchedFromHome.current = false;
      navigate(-1);
    } else if (searchParams.get('catat')) {
      setSearchParams({}, { replace: true });
    }
  };

  const toggleFabHome = () => {
    const next = !fabHome;
    setFabHome(next);
    try { localStorage.setItem(pfFabKey(ownerKey), next ? '1' : '0'); } catch { /* abaikan */ }
  };

  const startUsing = () => {
    try { localStorage.setItem(pfActiveKey(ownerKey), '1'); } catch { /* abaikan */ }
    const amount = toNumber(introBudget);
    if (amount) {
      const target = { targetExpense: amount, openingExpense: 0, incomeEstimate: 0, source: 'monthly', savedAt: new Date().toISOString() };
      saveData({ ...data, monthlyTargets: { ...(data.monthlyTargets || {}), [thisMonth]: target } });
      savePersonalFinanceTarget({ tenantId, ownerKey, wargaId: realWargaId, month: thisMonth, target })
        .catch(err => console.warn('[Keuangan Pribadi] Gagal sync anggaran:', err.message || err));
    }
    setActiveFlag(true);
  };

  const setForm = (patch) => setSheet(s => ({ ...s, form: { ...s.form, ...patch } }));

  // ---------- kategori sendiri ----------
  const savedCustom = (type) => (Array.isArray(data.customCategories?.[type]) ? data.customCategories[type] : []);
  const closeCatInput = () => { setNewCat(null); setRenameFrom(null); };
  const syncChanged = (changed) => changed.forEach(t => {
    savePersonalFinanceTransaction({ tenantId, ownerKey, wargaId: realWargaId, transaction: t })
      .catch(err => console.warn('[Keuangan Pribadi] Gagal sync kategori:', err.message || err));
  });
  const withSaved = (type, list) => ({ ...(data.customCategories || {}), [type]: list });

  const addCustom = () => {
    const type = sheet.form.type;
    const name = normalizeNewCategory(type, newCat);
    if (!name) { closeCatInput(); return; }
    const isBuiltIn = (type === 'expense' ? EXPENSE_CATEGORIES : INCOME_CATEGORIES).some(c => c.id === name);

    if (renameFrom) {
      // Ubah nama: catatan pribadi yang memakai kategori lama ikut diganti.
      if (name !== renameFrom) {
        const { transactions, changed } = replaceCategory(data.transactions, type, renameFrom, name);
        const list = savedCustom(type).filter(c => c !== renameFrom);
        if (!isBuiltIn && !list.includes(name)) list.push(name);
        saveData({ ...data, transactions, customCategories: withSaved(type, list) });
        syncChanged(changed);
        if (displayCategory(type, sheet.form.category) === renameFrom) setForm({ category: name });
      }
      closeCatInput();
      return;
    }

    if (!isBuiltIn && !savedCustom(type).includes(name)) {
      saveData({ ...data, customCategories: withSaved(type, [...savedCustom(type), name]) });
    }
    setForm({ category: name });
    closeCatInput();
  };

  const deleteCustom = (name) => {
    const type = sheet.form.type;
    const fallback = 'Lainnya';
    const used = data.transactions.filter(t => (t.type || 'expense') === type && displayCategory(type, t.category) === name).length;
    const ask = used
      ? `Hapus kategori "${name}"? ${used} catatan yang memakainya dipindah ke "${fallback}".`
      : `Hapus kategori "${name}"?`;
    if (!window.confirm(ask)) return;
    const { transactions, changed } = replaceCategory(data.transactions, type, name, fallback);
    saveData({ ...data, transactions, customCategories: withSaved(type, savedCustom(type).filter(c => c !== name)) });
    syncChanged(changed);
    setForm({ category: type === 'expense' ? 'Makan' : 'Gaji' });
    closeCatInput();
  };

  const submitEntry = (e) => {
    e.preventDefault();
    const { form, editingId } = sheet;
    const amount = toNumber(form.amount);
    if (!amount) { setSheetError('Isi nominalnya dulu.'); return; }
    if (!form.date || form.date > today) { setSheetError('Tanggal tidak boleh di masa depan.'); return; }
    const old = editingId ? data.transactions.find(item => item.id === editingId) : null;
    const payload = {
      id: editingId || uid(),
      type: form.type,
      date: form.date,
      amount,
      category: form.category,
      note: form.note.trim(),
      createdAt: old?.createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    const transactions = editingId
      ? data.transactions.map(item => item.id === editingId ? payload : item)
      : [payload, ...data.transactions];
    saveData({ ...data, transactions });
    savePersonalFinanceTransaction({ tenantId, ownerKey, wargaId: realWargaId, transaction: payload })
      .catch(err => console.warn('[Keuangan Pribadi] Gagal sync catatan:', err.message || err));
    if (payload.date.slice(0, 7) !== selectedMonth) setSelectedMonth(payload.date.slice(0, 7));
    closeSheet();
  };

  const deleteEntry = () => {
    const id = sheet?.editingId;
    if (!id || !window.confirm('Hapus catatan ini?')) return;
    saveData({ ...data, transactions: data.transactions.filter(item => item.id !== id) });
    deletePersonalFinanceTransaction(id)
      .catch(err => console.warn('[Keuangan Pribadi] Gagal hapus catatan cloud:', err.message || err));
    closeSheet();
  };

  // ---------- tampilan ----------
  const isThisMonth = selectedMonth === thisMonth;
  const maxBar = sum.kategori[0]?.amount || 1;
  const statusBox = (() => {
    if (sum.status === 'aman') return { bg: C.goodBg, color: C.good, text: `Aman belanja ${fmt(sum.perHari)}/hari sampai akhir bulan (${sum.sisaHari} hari lagi)` };
    if (sum.status === 'lewat') return { bg: C.warnBg, color: C.warn, text: `Lewat anggaran ${fmt(Math.abs(sum.sisa))}. Coba rem dulu sampai akhir bulan.` };
    if (sum.status === 'hemat_selesai') return { bg: C.goodBg, color: C.good, text: `Bulan itu selesai, hemat ${fmt(sum.sisa)}` };
    if (sum.status === 'lewat_selesai') return { bg: C.warnBg, color: C.warn, text: `Bulan itu selesai, lewat ${fmt(Math.abs(sum.sisa))}` };
    return null;
  })();

  // Belum aktif: kartu perkenalan dulu (dari menu atau tombol Danaku di Home).
  if (!active) {
    const point = (icon, title, text) => (
      <div style={{ display: 'flex', gap: 10, alignItems: 'flex-start' }}>
        <span style={{ fontSize: 20, lineHeight: 1.2 }} aria-hidden="true">{icon}</span>
        <span style={{ fontSize: 13, color: C.ink, lineHeight: 1.5 }}><strong>{title}</strong><br /><span style={{ color: C.sub }}>{text}</span></span>
      </div>
    );
    return (
      <div style={{ maxWidth: 520, margin: '0 auto', display: 'flex', flexDirection: 'column', gap: 12 }}>
        <div style={{ ...card, padding: 20 }}>
          <div style={{ fontSize: 22, fontWeight: 900, color: C.ink }}>👛 Danaku</div>
          <div style={{ fontSize: 13, color: C.sub, marginTop: 4, lineHeight: 1.5 }}>Catatan keuangan pribadi Anda, di dalam DANAWARGA.</div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12, marginTop: 16 }}>
            {point('✍️', 'Catat dalam 3 ketukan', 'Ketuk + Catat, isi nominal, pilih kategori. Selesai.')}
            {point('📊', 'Tahu batas aman per hari', 'Isi anggaran bulanan, Danaku menghitung sisa uang yang aman dibelanjakan tiap hari.')}
            {point('🔄', 'DANAWARGA Otomatis', 'Iuran dan setoran tabungan Anda di semua komunitas tercatat sendiri.')}
            {point('🔒', 'Privat', 'Hanya Anda yang bisa melihat. Pengurus tidak bisa.')}
          </div>
          <div style={{ marginTop: 18 }}>
            <div style={{ fontSize: 13, fontWeight: 700, color: C.ink, marginBottom: 6 }}>Anggaran pengeluaran per bulan <span style={{ fontWeight: 400, color: C.sub }}>(boleh dikosongkan)</span></div>
            <input value={formatInput(introBudget)} onChange={e => setIntroBudget(e.target.value)} inputMode="numeric" placeholder="Contoh: 3.000.000" style={{ ...inputStyle, fontSize: 16, fontWeight: 800 }} />
          </div>
          <button type="button" className="btn-primary" style={{ width: '100%', marginTop: 14 }} onClick={startUsing}>Mulai pakai Danaku</button>
        </div>
      </div>
    );
  }

  return (
    <div style={{ maxWidth: 640, margin: '0 auto', display: 'flex', flexDirection: 'column', gap: 12, paddingBottom: 72 }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
        <h2 style={{ margin: 0, fontSize: 20, fontWeight: 900, color: C.ink }}>Danaku</h2>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <button type="button" aria-label="Bulan sebelumnya" style={navBtn} onClick={() => { setSelectedMonth(m => addMonths(m, -1)); setBudgetDraft(null); }}>‹</button>
          <span style={{ minWidth: 92, textAlign: 'center', fontSize: 14, fontWeight: 800, color: C.ink }}>{fmtMonth(selectedMonth)}</span>
          <button type="button" aria-label="Bulan berikutnya" style={{ ...navBtn, opacity: isThisMonth ? 0.35 : 1, cursor: isThisMonth ? 'default' : 'pointer' }} disabled={isThisMonth} onClick={() => { setSelectedMonth(m => addMonths(m, 1)); setBudgetDraft(null); }}>›</button>
        </div>
      </div>
      <div style={{ fontSize: 13, color: C.sub, lineHeight: 1.45, marginTop: -6 }}>Catatan keuangan pribadi Anda</div>

      {/* Kartu anggaran */}
      <div style={card}>
        {budgetDraft !== null ? (
          <div>
            <div style={{ fontSize: 13, color: C.sub, marginBottom: 8 }}>Anggaran pengeluaran {fmtMonth(selectedMonth)}</div>
            <input autoFocus value={formatInput(budgetDraft)} onChange={e => setBudgetDraft(e.target.value)} inputMode="numeric" placeholder="Contoh: 3.000.000" style={{ ...inputStyle, fontSize: 18, fontWeight: 800 }} />
            <div style={{ fontSize: 12, color: C.sub, marginTop: 6, lineHeight: 1.45 }}>
              Bulan-bulan berikutnya otomatis memakai angka ini sampai diganti.
              {budget.amount > 0 && <> Kosongkan lalu Simpan kalau hanya ingin mencatat tanpa anggaran.</>}
            </div>
            <div style={{ display: 'flex', gap: 8, marginTop: 10 }}>
              <button type="button" style={{ flex: 1, borderRadius: 10, border: `1px solid ${C.line}`, background: '#fff', color: C.sub, fontWeight: 800, cursor: 'pointer' }} onClick={() => setBudgetDraft(null)}>Batal</button>
              <button type="button" className="btn-primary" style={{ flex: 1 }} onClick={saveBudget}>Simpan</button>
            </div>
          </div>
        ) : sum.budget ? (
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontSize: 13, color: C.sub }}>{sum.sisa >= 0 ? 'Sisa anggaran' : 'Lewat anggaran'}</span>
              <button type="button" onClick={() => setBudgetDraft(String(sum.budget))} style={{ border: 'none', background: 'none', color: C.sub, fontSize: 12, fontWeight: 700, cursor: 'pointer', padding: 0 }}>Ubah anggaran</button>
            </div>
            <div style={{ fontSize: 28, fontWeight: 900, color: sum.sisa >= 0 ? C.ink : C.warn, margin: '2px 0 8px' }}>{fmt(Math.abs(sum.sisa))}</div>
            <div style={{ height: 10, borderRadius: 999, background: '#f1f5f9', overflow: 'hidden' }}>
              <div style={{ width: `${sum.persen}%`, height: '100%', background: sum.sisa >= 0 ? C.bar : '#f97316', borderRadius: 999 }} />
            </div>
            <div style={{ fontSize: 12, color: C.sub, marginTop: 6 }}>
              Terpakai {fmt(sum.keluar)} dari {fmt(sum.budget)}{budget.carried ? ` · anggaran dari ${fmtMonth(budget.fromMonth)}` : ''}
            </div>
            {statusBox && <div style={{ marginTop: 10, background: statusBox.bg, color: statusBox.color, fontSize: 13, fontWeight: 700, padding: '8px 10px', borderRadius: 10 }}>{statusBox.text}</div>}
          </div>
        ) : (
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
            <div style={{ fontSize: 13, color: C.sub, lineHeight: 1.5 }}>Isi anggaran bulanan supaya tahu batas aman belanja per hari.</div>
            <button type="button" style={{ whiteSpace: 'nowrap', padding: '8px 12px', borderRadius: 10, border: `1px solid ${C.line}`, background: '#fff', color: C.ink, fontSize: 13, fontWeight: 800, cursor: 'pointer' }} onClick={() => setBudgetDraft('')}>Atur anggaran</button>
          </div>
        )}
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 10 }}>
        <div style={{ ...card, padding: 12 }}>
          <div style={{ fontSize: 12, color: C.sub }}>Masuk</div>
          <div style={{ fontSize: 17, fontWeight: 900, color: C.good }}>{fmt(sum.masuk)}</div>
        </div>
        <div style={{ ...card, padding: 12 }}>
          <div style={{ fontSize: 12, color: C.sub }}>Keluar</div>
          <div style={{ fontSize: 17, fontWeight: 900, color: C.red }}>{fmt(sum.keluar)}</div>
          {sum.tabungan > 0 && <div style={{ fontSize: 11, color: C.sub, marginTop: 2 }}>termasuk Tabunganku {fmt(sum.tabungan)}</div>}
        </div>
      </div>

      {(myWargaId || auto.length > 0) && (
        <div style={{ ...card, padding: '8px 12px', display: 'flex', alignItems: 'center', gap: 8 }}>
          <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer', flex: 1, minWidth: 0 }}>
            <input type="checkbox" checked={includeAuto} onChange={toggleAuto} style={{ width: 18, height: 18, accentColor: C.bar, margin: 0 }} />
            <span style={{ fontSize: 13, fontWeight: 700, color: C.ink }}>DANAWARGA Otomatis</span>
          </label>
          <button type="button" aria-label="Apa itu DANAWARGA Otomatis?" onClick={() => setShowAutoInfo(true)}
            style={{ width: 24, height: 24, borderRadius: 999, border: `1px solid ${C.line}`, background: C.soft, color: C.sub, fontSize: 13, fontWeight: 900, cursor: 'pointer', padding: 0, flexShrink: 0 }}>?</button>
        </div>
      )}

      {showAutoInfo && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 1500, background: 'rgba(15,23,42,0.45)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20 }} onClick={() => setShowAutoInfo(false)}>
          <KembaliTutup onTutup={() => setShowAutoInfo(false)} />
          <div role="dialog" aria-modal="true" onClick={e => e.stopPropagation()} style={{ ...card, maxWidth: 360, width: '100%', boxSizing: 'border-box' }}>
            <div style={{ fontWeight: 900, color: C.ink, marginBottom: 8 }}>🔄 DANAWARGA Otomatis</div>
            <div style={{ fontSize: 13, color: C.ink, lineHeight: 1.55 }}>
              Iuran dan setoran tabungan Anda yang tercatat di DANAWARGA otomatis masuk ke sini, dari semua komunitas yang Anda ikuti. Tidak perlu dicatat lagi.
            </div>
            <div style={{ fontSize: 12, color: C.sub, lineHeight: 1.5, marginTop: 8 }}>
              Matikan centangnya kalau Anda lebih suka mencatat semuanya sendiri, supaya tidak dobel.
            </div>
            <button type="button" className="btn-primary" style={{ width: '100%', marginTop: 14 }} onClick={() => setShowAutoInfo(false)}>Mengerti</button>
          </div>
        </div>
      )}

      {/* Daftar per hari */}
      <div style={{ ...card, padding: '4px 16px 8px' }}>
        {days.length === 0 ? (
          <div style={{ padding: '18px 0', textAlign: 'center', fontSize: 13, color: C.sub, lineHeight: 1.6 }}>
            Belum ada catatan di {fmtMonth(selectedMonth)}.<br />Ketuk <strong>+ Catat</strong> untuk mulai.
          </div>
        ) : days.map(day => (
          <div key={day.date}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, fontWeight: 800, color: C.sub, margin: '12px 0 2px' }}>
              <span>{day.label}</span>
              <span>{day.keluar ? `-${fmt(day.keluar)}` : ''}{day.keluar && day.masuk ? ' · ' : ''}{day.masuk ? `+${fmt(day.masuk)}` : ''}</span>
            </div>
            {day.items.map(item => (
              <button
                key={item.id}
                type="button"
                onClick={() => openEdit(item)}
                style={{ width: '100%', display: 'flex', alignItems: 'center', gap: 10, padding: '9px 0', border: 'none', borderTop: `1px solid ${C.line}`, background: 'none', textAlign: 'left', cursor: item.auto ? 'default' : 'pointer' }}
              >
                <span style={{ width: 34, height: 34, borderRadius: 999, background: item.auto ? C.goodBg : C.soft, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 17, flexShrink: 0 }} aria-hidden="true">
                  {categoryIcon(item.type, item.category)}
                </span>
                <span style={{ minWidth: 0, flex: 1 }}>
                  <span style={{ display: 'block', fontSize: 14, fontWeight: 700, color: C.ink, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {item.note || displayCategory(item.type, item.category)}
                  </span>
                  <span style={{ display: 'block', fontSize: 11, color: C.sub }}>
                    {item.auto ? (item.komunitas ? `otomatis · ${item.komunitas}` : 'otomatis dari komunitas') : displayCategory(item.type, item.category)}
                  </span>
                </span>
                <span style={{ fontSize: 14, fontWeight: 800, color: item.type === 'income' ? C.good : C.ink, whiteSpace: 'nowrap' }}>
                  {item.type === 'income' ? '+' : '-'}{fmt(item.amount)}
                </span>
              </button>
            ))}
          </div>
        ))}
      </div>

      {/* Ringkasan */}
      {sum.kategori.length > 0 && (
        <div style={card}>
          <div style={{ fontWeight: 900, color: C.ink, marginBottom: 10 }}>Pengeluaran terbesar {fmtMonth(selectedMonth)}</div>
          {sum.kategori.map(k => (
            <div key={k.category} style={{ marginBottom: 10 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, color: C.ink }}>
                <span>{k.category}</span><span style={{ fontWeight: 700 }}>{fmt(k.amount)}</span>
              </div>
              <div style={{ height: 8, borderRadius: 999, background: '#f1f5f9', overflow: 'hidden', marginTop: 4 }}>
                <div style={{ width: `${Math.max(2, Math.round((k.amount / maxBar) * 100))}%`, height: '100%', background: k.rest ? '#94a3b8' : C.bar, borderRadius: 999 }} />
              </div>
            </div>
          ))}
        </div>
      )}

      <div style={{ fontSize: 12, color: C.sub, textAlign: 'center', lineHeight: 1.5 }}>
        🔒 Hanya Anda yang bisa melihat catatan ini. Pengurus tidak bisa.
        {!hasKartu && <><br />Untuk sementara catatan tersimpan di HP ini saja.</>}
        {autoThisMonth && !includeAuto && <><br />Iuran dan setoran komunitas sedang tidak dihitung.</>}
      </div>

      <label style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, fontSize: 11, color: C.sub, cursor: 'pointer' }}>
        <input type="checkbox" checked={fabHome} onChange={toggleFabHome} style={{ width: 14, height: 14, margin: 0, accentColor: C.bar }} />
        Tombol Danaku di Home
      </label>

      {/* Tombol Catat */}
      {active && <CatatFab label="Catat" onClick={openNew} ariaLabel="Catat pengeluaran atau pemasukan" />}

      {sheet && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 1500, background: 'rgba(15,23,42,0.45)', display: 'flex', alignItems: 'flex-end', justifyContent: 'center' }} onClick={closeSheet}>
          <KembaliTutupForm onTutup={closeSheet} />
          <form
            onSubmit={submitEntry}
            onClick={e => e.stopPropagation()}
            style={{ width: '100%', maxWidth: 520, background: '#fff', borderRadius: '20px 20px 0 0', padding: '14px 16px calc(16px + env(safe-area-inset-bottom, 0px))', maxHeight: '92vh', overflowY: 'auto', boxSizing: 'border-box' }}
          >
            <div style={{ width: 38, height: 4, background: C.line, borderRadius: 999, margin: '0 auto 12px' }} />
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6, marginBottom: 12 }}>
              {[['expense', 'Keluar', C.red, C.redBg], ['income', 'Masuk', C.good, C.goodBg]].map(([type, label, color, bg]) => {
                const active = sheet.form.type === type;
                return (
                  <button key={type} type="button" onClick={() => { setForm({ type, category: type === 'expense' ? 'Makan' : 'Gaji' }); closeCatInput(); }}
                    style={{ padding: 10, borderRadius: 10, border: active ? 'none' : `1px solid ${C.line}`, background: active ? bg : '#fff', color: active ? color : C.sub, fontWeight: 800, fontSize: 14, cursor: 'pointer' }}>
                    {label}
                  </button>
                );
              })}
            </div>

            <input
              autoFocus={!sheet.editingId}
              value={formatInput(sheet.form.amount)}
              onChange={e => { setForm({ amount: e.target.value }); setSheetError(''); }}
              inputMode="numeric"
              placeholder="Rp 0"
              aria-label="Nominal"
              style={{ ...inputStyle, fontSize: 28, fontWeight: 900, textAlign: 'center', border: 'none', borderBottom: `2px solid ${C.line}`, borderRadius: 0 }}
            />

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, margin: '14px 0 10px' }}>
              {[
                ...(sheet.form.type === 'expense' ? EXPENSE_CATEGORIES : INCOME_CATEGORIES),
                ...customCategories(sheet.form.type, savedCustom(sheet.form.type), data.transactions).map(id => ({ id, icon: '🏷️', custom: true })),
              ].map(c => {
                const active = displayCategory(sheet.form.type, sheet.form.category) === c.id;
                return (
                  <button key={c.id} type="button" onClick={() => { setForm({ category: c.id }); closeCatInput(); }}
                    style={{ padding: '7px 11px', borderRadius: 999, border: `1px solid ${active ? '#93c5fd' : '#cbd5e1'}`, background: active ? '#eff6ff' : '#fff', color: active ? '#1d4ed8' : C.ink, fontSize: 13, fontWeight: 700, cursor: 'pointer' }}>
                    <span aria-hidden="true">{c.icon}</span> {c.id}
                  </button>
                );
              })}
              {newCat === null && (
                <button type="button" onClick={() => { setRenameFrom(null); setNewCat(''); }}
                  style={{ padding: '7px 11px', borderRadius: 999, border: '1px dashed #94a3b8', background: '#fff', color: C.sub, fontSize: 13, fontWeight: 700, cursor: 'pointer' }}>
                  + Kategori
                </button>
              )}
            </div>
            {newCat === null && customCategories(sheet.form.type, savedCustom(sheet.form.type), data.transactions).includes(displayCategory(sheet.form.type, sheet.form.category)) && (() => {
              const name = displayCategory(sheet.form.type, sheet.form.category);
              const linkBtn = { border: 'none', background: 'none', padding: '4px 6px', fontSize: 12, fontWeight: 800, cursor: 'pointer' };
              return (
                <div style={{ display: 'flex', alignItems: 'center', gap: 4, margin: '-4px 0 10px', fontSize: 12, color: C.sub }}>
                  <span style={{ flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>🏷️ Kategori buatan Anda</span>
                  <button type="button" style={{ ...linkBtn, color: '#1d4ed8' }} onClick={() => { setRenameFrom(name); setNewCat(name); }}>Ubah nama</button>
                  <button type="button" style={{ ...linkBtn, color: C.red }} onClick={() => deleteCustom(name)}>Hapus</button>
                </div>
              );
            })()}
            {newCat !== null && (
              <div style={{ display: 'flex', gap: 6, marginBottom: 10 }}>
                <input autoFocus value={newCat} maxLength={CUSTOM_MAX} onChange={e => setNewCat(e.target.value)}
                  onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); addCustom(); } }}
                  placeholder="Nama kategori, mis. Kucing" aria-label={renameFrom ? `Nama baru untuk ${renameFrom}` : 'Nama kategori baru'} style={{ ...inputStyle, flex: 1 }} />
                <button type="button" onClick={addCustom} className="btn-primary" style={{ padding: '0 14px' }}>{renameFrom ? 'Simpan' : 'Tambah'}</button>
                <button type="button" onClick={closeCatInput} style={{ padding: '0 12px', borderRadius: 10, border: `1px solid ${C.line}`, background: '#fff', color: C.sub, fontWeight: 800, cursor: 'pointer' }}>Batal</button>
              </div>
            )}

            <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1.4fr)', gap: 8 }}>
              <input type="date" value={sheet.form.date} max={today} onChange={e => { setForm({ date: e.target.value }); setSheetError(''); }} aria-label="Tanggal" style={inputStyle} />
              <input value={sheet.form.note} onChange={e => setForm({ note: e.target.value })} placeholder="Catatan (opsional)" style={inputStyle} />
            </div>
            {sheet.form.date && sheet.form.date !== today && <div style={{ fontSize: 11, color: C.sub, marginTop: 4 }}>{fmtDate(sheet.form.date)}</div>}

            {sheetError && <div style={{ color: C.red, fontSize: 13, fontWeight: 700, marginTop: 8 }}>{sheetError}</div>}

            {sheet.form.type === 'expense' && includeAuto && (
              <div style={{ fontSize: 11, color: C.sub, marginTop: 10, lineHeight: 1.45 }}>
                Iuran &amp; tabungan komunitas sudah tercatat otomatis. Catat di sini hanya pengeluaran di luar DANAWARGA.
              </div>
            )}

            <div style={{ display: 'flex', gap: 8, marginTop: 14 }}>
              {sheet.editingId
                ? <button type="button" onClick={deleteEntry} style={{ padding: '0 16px', borderRadius: 10, border: `1px solid #fecdd3`, background: C.redBg, color: C.red, fontWeight: 800, cursor: 'pointer' }}>Hapus</button>
                : <button type="button" onClick={closeSheet} style={{ padding: '0 16px', borderRadius: 10, border: `1px solid ${C.line}`, background: '#fff', color: C.sub, fontWeight: 800, cursor: 'pointer' }}>Batal</button>}
              <button type="submit" className="btn-primary" style={{ flex: 1 }}>Simpan</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
