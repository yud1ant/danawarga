import { useEffect, useMemo, useRef, useState } from 'react';
import useAuthStore from '../store/authStore';
import useAppStore from '../store/appStore';
import {
  deletePersonalFinanceTransaction,
  getPersonalFinanceOwnerKey,
  loadPersonalFinanceData,
  savePersonalFinanceSetup,
  savePersonalFinanceTarget,
  savePersonalFinanceTransaction,
} from '../lib/personalFinanceDb';
import { fmt, fmtDate, fmtMonth, uid } from '../utils';

const EXPENSE_CATEGORIES = [
  'Makan',
  'Jajan',
  'Ngopi',
  'Transportasi',
  'Parkir',
  'Belanja rumah',
  'Tagihan',
  'Pendidikan',
  'Kesehatan',
  'Cicilan',
  'Hiburan',
  'Fashion',
  'Kecantikan',
  'Rokok',
  'Sosial/sedekah',
  'Tabungan',
  'Lainnya',
];

const INCOME_CATEGORIES = [
  'Gaji',
  'Usaha',
  'Bonus',
  'Bantuan keluarga',
  'Hasil jualan',
  'Lainnya',
];

const NON_CONSUMPTIVE_EXPENSE_CATEGORIES = ['Tabungan', 'Cicilan'];

const emptySetup = {
  lastMonthExpenseEstimate: '',
  currentMonthExpenseEstimate: '',
  currentMonthExpenseBeforeApp: '',
  lastMonthIncomeEstimate: '',
  currentMonthIncomeEstimate: '',
  note: '',
};

const emptyMonthlyTarget = {
  targetExpense: '',
  openingExpense: '',
};

const defaultForm = () => ({
  type: 'expense',
  date: todayLocal(),
  amount: '',
  category: 'Makan',
  note: '',
});

function todayLocal() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function currentMonthLocal() {
  return todayLocal().slice(0, 7);
}

function previousMonth(ym) {
  const [year, month] = ym.split('-').map(Number);
  const d = new Date(year, month - 2, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

function daysInMonth(ym) {
  const [year, month] = ym.split('-').map(Number);
  return new Date(year, month, 0).getDate();
}

function dayNumber(dateString) {
  return Number((dateString || '').slice(8, 10)) || 1;
}

function toNumber(value) {
  const clean = String(value || '').replace(/[^\d]/g, '');
  return Number(clean) || 0;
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
    if (!raw) return { setup: null, transactions: [], monthlyTargets: {} };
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
      monthlyTargets,
    };
  } catch {
    return { setup: null, transactions: [], monthlyTargets: {} };
  }
}

function StatCard({ label, value, helper, tone = 'neutral' }) {
  const styles = {
    neutral: 'bg-white border-slate-200 text-slate-800 shadow-sm hover:shadow-md hover:border-slate-300',
    good: 'bg-gradient-to-br from-emerald-50 to-emerald-100 border-emerald-200 text-emerald-800 shadow-sm hover:shadow-emerald-900/10 hover:border-emerald-300',
    warn: 'bg-gradient-to-br from-orange-50 to-orange-100 border-orange-200 text-orange-800 shadow-sm hover:shadow-orange-900/10 hover:border-orange-300',
    blue: 'bg-gradient-to-br from-blue-50 to-blue-100 border-blue-200 text-blue-800 shadow-sm hover:shadow-blue-900/10 hover:border-blue-300',
  }[tone];

  return (
    <div className={`p-4 md:p-5 rounded-2xl border transition-all duration-300 flex flex-col justify-between hover:-translate-y-1 ${styles}`} style={{ minWidth: 0 }}>
      <div className="text-[10px] md:text-xs font-bold uppercase tracking-widest mb-1 opacity-70">{label}</div>
      <div className="text-xl md:text-2xl font-extrabold mt-1 tracking-tight" style={{ wordBreak: 'normal', overflowWrap: 'anywhere', lineHeight: 1.2 }}>{value}</div>
      {helper && <div className="text-xs mt-3 opacity-75 font-medium leading-relaxed">{helper}</div>}
    </div>
  );
}

function FixedWidthSelect({ value, options, onChange }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  const selected = options.find(option => (typeof option === 'string' ? option : option.value) === value);
  const selectedLabel = typeof selected === 'string' ? selected : selected?.label || value;

  useEffect(() => {
    const close = (event) => {
      if (ref.current && !ref.current.contains(event.target)) setOpen(false);
    };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, []);

  return (
    <div ref={ref} style={{ position: 'relative', width: '100%', zIndex: open ? 3000 : 1 }}>
      <button
        type="button"
        onClick={() => setOpen(current => !current)}
        style={{
          ...inputStyle,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          textAlign: 'left',
          cursor: 'pointer',
          minHeight: 42,
        }}
      >
        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{selectedLabel}</span>
        <span style={{ color: '#64748b', fontSize: 11, marginLeft: 8 }}>{open ? '^' : 'v'}</span>
      </button>
      {open && (
        <div
          style={{
            position: 'absolute',
            top: 'calc(100% + 4px)',
            left: 0,
            right: 0,
            zIndex: 3000,
            maxHeight: 240,
            overflowY: 'auto',
            background: '#fff',
            border: '1px solid #cbd5e1',
            borderRadius: 8,
            boxShadow: '0 14px 30px rgba(15, 23, 42, 0.18)',
          }}
        >
          {options.map(option => {
            const optionValue = typeof option === 'string' ? option : option.value;
            const optionLabel = typeof option === 'string' ? option : option.label;
            return (
            <button
              key={optionValue}
              type="button"
              onClick={() => {
                onChange(optionValue);
                setOpen(false);
              }}
              style={{
                width: '100%',
                border: 'none',
                background: value === optionValue ? '#fef2f2' : '#fff',
                color: value === optionValue ? '#be123c' : '#0f172a',
                padding: '9px 12px',
                fontSize: 14,
                fontWeight: value === optionValue ? 800 : 600,
                textAlign: 'left',
                cursor: 'pointer',
              }}
            >
              {optionLabel}
            </button>
          );})}
        </div>
      )}
    </div>
  );
}

function MonthDatePicker({ value, onChange }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  const month = currentMonthLocal();
  const today = todayLocal();
  const selectedDay = dayNumber(value || today);
  const maxDay = dayNumber(today);
  const totalDays = daysInMonth(month);
  const [year, monthNum] = month.split('-').map(Number);
  const firstWeekday = new Date(year, monthNum - 1, 1).getDay();
  const monthLabel = fmtMonth(month);
  const blanks = Array.from({ length: firstWeekday });
  const days = Array.from({ length: totalDays }, (_, index) => index + 1);

  useEffect(() => {
    const close = (event) => {
      if (ref.current && !ref.current.contains(event.target)) setOpen(false);
    };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, []);

  const chooseDay = (day) => {
    onChange(`${month}-${String(day).padStart(2, '0')}`);
    setOpen(false);
  };

  const calendarContent = (
    <>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
        <div>
          <div style={{ fontSize: 14, fontWeight: 900, color: '#0f172a' }}>{monthLabel}</div>
          <div className="pf-date-sheet-subtitle" style={{ fontSize: 11, color: '#64748b', marginTop: 2 }}>Pilih tanggal bulan berjalan</div>
        </div>
        <button type="button" onClick={() => chooseDay(maxDay)} style={{ border: 'none', background: '#fef2f2', color: '#be123c', borderRadius: 999, padding: '6px 10px', fontSize: 11, fontWeight: 900, cursor: 'pointer' }}>
          Hari ini
        </button>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 4, marginBottom: 6 }}>
        {['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'].map(day => (
          <div key={day} style={{ textAlign: 'center', fontSize: 10, fontWeight: 900, color: '#94a3b8' }}>{day}</div>
        ))}
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 4 }}>
        {blanks.map((_, index) => <span key={`blank-${index}`} />)}
        {days.map(day => {
          const disabled = day > maxDay;
          const selected = day === selectedDay;
          return (
            <button
              key={day}
              type="button"
              disabled={disabled}
              onClick={() => chooseDay(day)}
              style={{
                aspectRatio: '1 / 1',
                border: selected ? 'none' : '1px solid transparent',
                background: selected ? '#e11d48' : disabled ? '#f8fafc' : '#fff',
                color: selected ? '#fff' : disabled ? '#cbd5e1' : '#334155',
                borderRadius: 8,
                fontSize: 13,
                fontWeight: selected ? 900 : 700,
                cursor: disabled ? 'not-allowed' : 'pointer',
              }}
            >
              {day}
            </button>
          );
        })}
      </div>
    </>
  );

  return (
    <div ref={ref} className="pf-date-picker" style={{ position: 'relative', width: '100%' }}>
      <button
        type="button"
        onClick={() => setOpen(current => !current)}
        style={{
          ...inputStyle,
          minHeight: 42,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          cursor: 'pointer',
          textAlign: 'left',
        }}
      >
        <span>{fmtDate(value || today)}</span>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ width: 16, height: 16, color: '#64748b', flexShrink: 0 }} aria-hidden="true">
          <rect x="3" y="4" width="18" height="18" rx="2" />
          <path d="M16 2v4" />
          <path d="M8 2v4" />
          <path d="M3 10h18" />
        </svg>
      </button>

      {open && (
        <>
          <div className="pf-date-popover">
            {calendarContent}
          </div>
          <div className="pf-date-sheet-backdrop" onClick={() => setOpen(false)} />
          <div className="pf-date-sheet">
            <div style={{ width: 38, height: 4, background: '#e2e8f0', borderRadius: 999, margin: '0 auto 14px' }} />
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
              <div style={{ fontSize: 16, fontWeight: 900, color: '#0f172a' }}>Pilih Tanggal</div>
              <button type="button" onClick={() => setOpen(false)} style={{ border: 'none', background: '#f8fafc', color: '#64748b', borderRadius: 999, width: 32, height: 32, fontSize: 18, fontWeight: 900, cursor: 'pointer' }}>x</button>
            </div>
            {calendarContent}
            <button type="button" onClick={() => setOpen(false)} style={{ marginTop: 14, width: '100%', border: 'none', background: '#f8fafc', color: '#64748b', borderRadius: 10, padding: 12, fontSize: 13, fontWeight: 900, cursor: 'pointer' }}>
              Batal
            </button>
          </div>
        </>
      )}
    </div>
  );
}

function MonthPicker({ value, onChange }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  const year = new Date().getFullYear();
  const months = Array.from({ length: 12 }, (_, index) => {
    const ym = `${year}-${String(index + 1).padStart(2, '0')}`;
    return { value: ym, label: fmtMonth(ym) };
  });
  const selected = months.find(month => month.value === value);

  useEffect(() => {
    const close = (event) => {
      if (ref.current && !ref.current.contains(event.target)) setOpen(false);
    };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, []);

  return (
    <div ref={ref} style={{ position: 'relative', width: 150 }}>
      <button
        type="button"
        onClick={() => setOpen(current => !current)}
        style={{
          ...inputStyle,
          minHeight: 40,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 8,
          textAlign: 'left',
          cursor: 'pointer',
        }}
      >
        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{selected?.label || fmtMonth(value)}</span>
        <span style={{ color: '#64748b', fontSize: 11 }}>{open ? '^' : 'v'}</span>
      </button>

      {open && (
        <div
          style={{
            position: 'absolute',
            top: 'calc(100% + 6px)',
            left: 0,
            zIndex: 1000,
            width: 260,
            maxWidth: 'calc(100vw - 36px)',
            background: '#fff',
            border: '1px solid #e2e8f0',
            borderRadius: 12,
            boxShadow: '0 18px 45px rgba(15, 23, 42, 0.2)',
            padding: 12,
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
            <div style={{ fontSize: 14, fontWeight: 900, color: '#0f172a' }}>{year}</div>
            <button
              type="button"
              onClick={() => {
                onChange(currentMonthLocal());
                setOpen(false);
              }}
              style={{ border: 'none', background: '#fef2f2', color: '#be123c', borderRadius: 999, padding: '6px 10px', fontSize: 11, fontWeight: 900, cursor: 'pointer' }}
            >
              Bulan ini
            </button>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 6 }}>
            {months.map(month => {
              const isSelected = month.value === value;
              return (
                <button
                  key={month.value}
                  type="button"
                  onClick={() => {
                    onChange(month.value);
                    setOpen(false);
                  }}
                  style={{
                    border: 'none',
                    background: isSelected ? '#e11d48' : '#f8fafc',
                    color: isSelected ? '#fff' : '#334155',
                    borderRadius: 8,
                    padding: '10px 8px',
                    fontSize: 12,
                    fontWeight: 900,
                    cursor: 'pointer',
                  }}
                >
                  {month.label.split(' ')[0]}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

export default function KeuanganPribadiPage() {
  const user = useAuthStore(s => s.user);
  const activeCommunityId = useAppStore(s => s.activeCommunityId);
  const [data, setData] = useState(() => loadFinanceData(user));
  const [setupForm, setSetupForm] = useState(() => data.setup || emptySetup);
  const [targetForm, setTargetForm] = useState(emptyMonthlyTarget);
  const [entryForm, setEntryForm] = useState(defaultForm);
  const [selectedMonth, setSelectedMonth] = useState(currentMonthLocal());
  const [editingId, setEditingId] = useState(null);

  const tenantId = activeCommunityId || localStorage.getItem('dw_active_comm_id') || 'default';
  const ownerKey = getPersonalFinanceOwnerKey(user);
  const realWargaId = user?.warga_id || user?.id || null;
  const selectedTarget = data.monthlyTargets?.[selectedMonth] || null;

  const saveData = (nextData) => {
    setData(nextData);
    localStorage.setItem(getStorageKey(user), JSON.stringify(nextData));
  };

  useEffect(() => {
    let cancelled = false;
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

  const handleSetupSubmit = (e) => {
    e.preventDefault();
    const setup = {
      lastMonth: previousMonth(currentMonthLocal()),
      currentMonth: currentMonthLocal(),
      lastMonthExpenseEstimate: toNumber(setupForm.lastMonthExpenseEstimate),
      currentMonthExpenseEstimate: toNumber(setupForm.currentMonthExpenseEstimate),
      currentMonthExpenseBeforeApp: toNumber(setupForm.currentMonthExpenseBeforeApp),
      lastMonthIncomeEstimate: toNumber(setupForm.lastMonthIncomeEstimate),
      currentMonthIncomeEstimate: toNumber(setupForm.currentMonthIncomeEstimate),
      note: setupForm.note.trim(),
      savedAt: new Date().toISOString(),
    };
    if (!setup.lastMonthExpenseEstimate || !setup.currentMonthExpenseEstimate) {
      alert('Perkiraan pengeluaran bulan lalu dan bulan ini wajib diisi.');
      return;
    }
    const nextData = {
      ...data,
      setup,
      monthlyTargets: {
        ...(data.monthlyTargets || {}),
        [setup.currentMonth]: {
          targetExpense: setup.currentMonthExpenseEstimate,
          openingExpense: setup.currentMonthExpenseBeforeApp,
          incomeEstimate: setup.currentMonthIncomeEstimate,
          source: 'initial_setup',
          savedAt: setup.savedAt,
        },
      },
    };
    saveData(nextData);
    savePersonalFinanceSetup({ tenantId, ownerKey, wargaId: realWargaId, setup })
      .catch(err => console.warn('[Keuangan Pribadi] Gagal sync setup:', err.message || err));
    savePersonalFinanceTarget({
      tenantId,
      ownerKey,
      wargaId: realWargaId,
      month: setup.currentMonth,
      target: nextData.monthlyTargets[setup.currentMonth],
    }).catch(err => console.warn('[Keuangan Pribadi] Gagal sync target awal:', err.message || err));
  };

  const handleMonthlyTargetSubmit = (e) => {
    e.preventDefault();
    const targetExpense = toNumber(targetForm.targetExpense);
    const openingExpense = toNumber(targetForm.openingExpense);
    if (!targetExpense) {
      alert('Target pengeluaran bulan ini wajib diisi.');
      return;
    }
    const target = {
      targetExpense,
      openingExpense,
      savedAt: new Date().toISOString(),
    };
    const nextData = {
      ...data,
      monthlyTargets: {
        ...(data.monthlyTargets || {}),
        [selectedMonth]: target,
      },
    };
    saveData(nextData);
    savePersonalFinanceTarget({ tenantId, ownerKey, wargaId: realWargaId, month: selectedMonth, target })
      .catch(err => console.warn('[Keuangan Pribadi] Gagal sync target bulanan:', err.message || err));
  };

  const handleEntrySubmit = (e) => {
    e.preventDefault();
    const amount = toNumber(entryForm.amount);
    if (!amount) {
      alert('Nominal wajib diisi.');
      return;
    }

    const payload = {
      id: editingId || uid(),
      type: entryForm.type,
      date: entryForm.date || todayLocal(),
      amount,
      category: entryForm.category,
      note: entryForm.note.trim(),
      createdAt: editingId
        ? data.transactions.find(item => item.id === editingId)?.createdAt || new Date().toISOString()
        : new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    const transactions = editingId
      ? data.transactions.map(item => item.id === editingId ? payload : item)
      : [payload, ...data.transactions];

    saveData({ ...data, transactions });
    savePersonalFinanceTransaction({ tenantId, ownerKey, wargaId: realWargaId, transaction: payload })
      .catch(err => console.warn('[Keuangan Pribadi] Gagal sync catatan:', err.message || err));
    setEditingId(null);
    setEntryForm(defaultForm());
  };

  const startEdit = (item) => {
    setEditingId(item.id);
    setEntryForm({
      type: item.type,
      date: item.date,
      amount: formatInput(item.amount),
      category: item.category,
      note: item.note || '',
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const deleteEntry = (id) => {
    if (!window.confirm('Hapus catatan ini?')) return;
    saveData({ ...data, transactions: data.transactions.filter(item => item.id !== id) });
    deletePersonalFinanceTransaction(id)
      .catch(err => console.warn('[Keuangan Pribadi] Gagal hapus catatan cloud:', err.message || err));
  };

  const handleMonthChange = (month) => {
    setSelectedMonth(month);
    setTargetForm(emptyMonthlyTarget);
  };

  const monthItems = useMemo(() => (
    data.transactions
      .filter(item => item.date?.startsWith(selectedMonth))
      .sort((a, b) => (b.date || '').localeCompare(a.date || '') || (b.createdAt || '').localeCompare(a.createdAt || ''))
  ), [data.transactions, selectedMonth]);

  const calculateMonthMetrics = (items = [], openingExpense = 0) => {
    const expenses = items.filter(item => item.type === 'expense');
    const incomes = items.filter(item => item.type === 'income');
    const recordedExpense = expenses.reduce((sum, item) => sum + item.amount, 0);
    const totalExpense = openingExpense + recordedExpense;
    const savings = expenses.filter(item => item.category === 'Tabungan').reduce((sum, item) => sum + item.amount, 0);
    const installments = expenses.filter(item => item.category === 'Cicilan').reduce((sum, item) => sum + item.amount, 0);
    const nonConsumptiveExpense = expenses
      .filter(item => NON_CONSUMPTIVE_EXPENSE_CATEGORIES.includes(item.category))
      .reduce((sum, item) => sum + item.amount, 0);
    const consumptiveExpense = totalExpense - nonConsumptiveExpense;
    const totalIncome = incomes.reduce((sum, item) => sum + item.amount, 0);
    const categoryTotals = expenses.reduce((acc, item) => {
      acc[item.category] = (acc[item.category] || 0) + item.amount;
      return acc;
    }, {});

    return { totalExpense, recordedExpense, openingExpense, savings, installments, consumptiveExpense, totalIncome, categoryTotals };
  };

  const metrics = useMemo(() => {
    const monthTarget = data.monthlyTargets?.[selectedMonth] || null;
    const openingExpense = Number(monthTarget?.openingExpense || 0);
    const base = calculateMonthMetrics(monthItems, openingExpense);
    const estimate = Number(monthTarget?.targetExpense || 0);
    const diff = estimate ? estimate - base.consumptiveExpense : 0;
    const prevMonth = previousMonth(selectedMonth);
    const prevMonthItems = data.transactions.filter(item => item.date?.startsWith(prevMonth));
    const prevMonthTarget = data.monthlyTargets?.[prevMonth] || null;
    const hasPrevMonthData = prevMonthItems.length > 0 || !!prevMonthTarget;
    const prevOpeningExpense = Number(prevMonthTarget?.openingExpense || 0);
    const previousConsumptiveExpense = hasPrevMonthData
      ? calculateMonthMetrics(prevMonthItems, prevOpeningExpense).consumptiveExpense
      : Number(data.setup?.lastMonthExpenseEstimate || 0);
    const trendDiff = previousConsumptiveExpense ? previousConsumptiveExpense - base.consumptiveExpense : 0;
    const trendLabel = 'Dibanding bulan lalu';

    return { ...base, estimate, diff, previousConsumptiveExpense, trendDiff, trendLabel };
  }, [monthItems, selectedMonth, data.setup, data.monthlyTargets, data.transactions]);

  const status = (() => {
    if (!metrics.estimate) return { label: 'Isi target dulu', tone: 'blue', helper: 'Tetapkan target pengeluaran bulan ini agar status bisa dihitung.' };
    const tolerance = Math.max(50000, metrics.estimate * 0.05);
    if (Math.abs(metrics.diff) <= tolerance) return { label: 'Sesuai perkiraan', tone: 'blue', helper: `Selisih ${fmt(Math.abs(metrics.diff))} dari estimasi.` };
    if (metrics.diff > 0) return { label: 'Lebih irit', tone: 'good', helper: `Pengeluaran konsumtif lebih rendah dari target ${fmt(metrics.diff)}.` };
    return { label: 'Lebih boros', tone: 'warn', helper: `Pengeluaran konsumtif melewati target ${fmt(Math.abs(metrics.diff))}.` };
  })();

  const trendStatus = (() => {
    if (!metrics.previousConsumptiveExpense) return { value: '-', helper: 'Belum ada pembanding bulan lalu', tone: 'blue' };
    const tolerance = Math.max(50000, metrics.previousConsumptiveExpense * 0.05);
    if (Math.abs(metrics.trendDiff) <= tolerance) return { value: 'Stabil', helper: `${metrics.trendLabel}: selisih ${fmt(Math.abs(metrics.trendDiff))}`, tone: 'blue' };
    if (metrics.trendDiff > 0) return { value: `Lebih irit ${fmt(metrics.trendDiff)}`, helper: metrics.trendLabel, tone: 'good' };
    return { value: `Lebih boros ${fmt(Math.abs(metrics.trendDiff))}`, helper: metrics.trendLabel, tone: 'warn' };
  })();

  const targetBalance = (() => {
    if (!metrics.estimate) return { label: 'Belum diisi', helper: 'Isi target agar sisa bulan ini terlihat', tone: 'blue' };
    if (metrics.diff >= 0) return { label: fmt(metrics.diff), helper: 'Sisa ruang dari target bulan ini', tone: 'good' };
    return { label: fmt(Math.abs(metrics.diff)), helper: 'Sudah melewati target bulan ini', tone: 'warn' };
  })();

  const categoryOptions = entryForm.type === 'expense' ? EXPENSE_CATEGORIES : INCOME_CATEGORIES;

  if (!data.setup) {
    return (
      <div style={{ maxWidth: 720, margin: '0 auto', display: 'flex', flexDirection: 'column', gap: 16 }}>
        <div className="mb-6 p-6 rounded-3xl bg-gradient-to-br from-slate-800 to-slate-900 text-white shadow-xl relative overflow-hidden group">
          <div className="absolute top-[-20%] right-[-10%] w-40 h-40 bg-blue-500/20 rounded-full blur-[40px] group-hover:bg-blue-400/30 transition-all duration-700"></div>
          <div className="absolute bottom-[-20%] left-[-10%] w-40 h-40 bg-rose-500/20 rounded-full blur-[40px] group-hover:bg-rose-400/30 transition-all duration-700"></div>
          <h2 className="text-2xl md:text-3xl font-extrabold tracking-tight relative z-10">Keuangan Pribadi</h2>
          <p className="text-sm text-slate-300 mt-2 max-w-lg leading-relaxed relative z-10">
            Data pencatatan di sini milik pribadi, terpisah dari komunitas, dan <strong>hanya Anda yang tahu</strong>.
          </p>
          <div className="mt-6 p-4 rounded-2xl bg-white/10 backdrop-blur-md border border-white/10 relative z-10">
            <p className="text-sm font-medium text-slate-200 italic text-center">
              "Jika tidak bisa menambah penghasilan, maka aturlah pengeluaran. Yuk mulai mencatat."
            </p>
          </div>
        </div>

        <div className="card" style={{ padding: 20 }}>
          <div style={{ fontWeight: 900, color: '#0f172a', marginBottom: 4 }}>Setup Awal</div>

          <form onSubmit={handleSetupSubmit} style={{ display: 'grid', gap: 12 }}>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 12 }}>
              <label style={{ display: 'grid', gap: 6, fontSize: 12, fontWeight: 800, color: '#475569' }}>
                Perkiraan pengeluaran bulan lalu
                <input value={formatInput(setupForm.lastMonthExpenseEstimate)} onChange={e => setSetupForm(p => ({ ...p, lastMonthExpenseEstimate: e.target.value }))} placeholder="Contoh: 2.500.000" inputMode="numeric" style={inputStyle} />
              </label>
              <label style={{ display: 'grid', gap: 6, fontSize: 12, fontWeight: 800, color: '#475569' }}>
                Target pengeluaran bulan ini
                <input value={formatInput(setupForm.currentMonthExpenseEstimate)} onChange={e => setSetupForm(p => ({ ...p, currentMonthExpenseEstimate: e.target.value }))} placeholder="Contoh: 2.300.000" inputMode="numeric" style={inputStyle} />
              </label>
              <label style={{ display: 'grid', gap: 6, fontSize: 12, fontWeight: 800, color: '#475569' }}>
                Pengeluaran bulan ini sebelum pakai aplikasi
                <input value={formatInput(setupForm.currentMonthExpenseBeforeApp)} onChange={e => setSetupForm(p => ({ ...p, currentMonthExpenseBeforeApp: e.target.value }))} placeholder="Contoh: 750.000" inputMode="numeric" style={inputStyle} />
              </label>
              <label style={{ display: 'grid', gap: 6, fontSize: 12, fontWeight: 800, color: '#475569' }}>
                Perkiraan pemasukan bulan lalu
                <input value={formatInput(setupForm.lastMonthIncomeEstimate)} onChange={e => setSetupForm(p => ({ ...p, lastMonthIncomeEstimate: e.target.value }))} placeholder="Opsional" inputMode="numeric" style={inputStyle} />
              </label>
              <label style={{ display: 'grid', gap: 6, fontSize: 12, fontWeight: 800, color: '#475569' }}>
                Perkiraan pemasukan bulan ini
                <input value={formatInput(setupForm.currentMonthIncomeEstimate)} onChange={e => setSetupForm(p => ({ ...p, currentMonthIncomeEstimate: e.target.value }))} placeholder="Opsional" inputMode="numeric" style={inputStyle} />
              </label>
            </div>
            <label style={{ display: 'grid', gap: 6, fontSize: 12, fontWeight: 800, color: '#475569' }}>
              Catatan bulan ini
              <textarea value={setupForm.note} onChange={e => setSetupForm(p => ({ ...p, note: e.target.value }))} rows={3} placeholder="Opsional, misalnya target lebih hemat makan di luar." style={{ ...inputStyle, resize: 'vertical' }} />
            </label>
            <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end', flexWrap: 'wrap' }}>
              <button type="submit" className="btn-primary">Simpan</button>
            </div>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12, flexWrap: 'wrap' }}>
        <div className="flex-1 min-w-[280px]">
          <h2 className="text-2xl font-extrabold text-slate-800 tracking-tight">Keuangan Pribadi</h2>
          <p className="text-sm text-slate-500 mt-1 max-w-lg">
            Catatan pribadi. Terpisah dari komunitas & hanya Anda yang tahu.
          </p>
        </div>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
          <MonthPicker value={selectedMonth} onChange={handleMonthChange} />
        </div>
      </div>

      <div className="personal-finance-stats-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 10 }}>
        <StatCard label="Status bulan ini" value={status.label} helper={status.helper} tone={status.tone} />
        <StatCard label="Tren bulan lalu" value={trendStatus.value} helper={trendStatus.helper} tone={trendStatus.tone} />
        <StatCard label="Pengeluaran bulan lalu" value={metrics.previousConsumptiveExpense ? fmt(metrics.previousConsumptiveExpense) : '-'} helper="Dasar pembanding tren bulan ini" />
        <StatCard label="Target pengeluaran" value={metrics.estimate ? fmt(metrics.estimate) : 'Belum diisi'} helper={metrics.estimate ? 'Batas pengeluaran bulan ini' : 'Isi target dulu untuk bulan ini'} />
        <StatCard label={metrics.diff >= 0 ? 'Sisa target' : 'Lewat target'} value={targetBalance.label} helper={targetBalance.helper} tone={targetBalance.tone} />
        <StatCard label="Pengeluaran konsumtif" value={fmt(metrics.consumptiveExpense)} helper="Tidak termasuk Tabungan dan Cicilan" tone="warn" />
        <StatCard label="Total tercatat" value={fmt(metrics.totalExpense)} helper="Semua pengeluaran termasuk Tabungan dan Cicilan" />
        <StatCard label="Tabungan" value={fmt(metrics.savings)} helper="Dicatat, tapi tidak dianggap boros" tone="good" />
        <StatCard label="Cicilan" value={fmt(metrics.installments)} helper="Dicatat, tapi tidak dianggap boros" tone="blue" />
        <StatCard label="Pemasukan opsional" value={metrics.totalIncome ? fmt(metrics.totalIncome) : '-'} helper="Hanya tampil sebagai catatan" tone="blue" />
      </div>

      {!selectedTarget && (
        <div className="card" style={{ padding: 18, border: '1px solid #bfdbfe', background: '#eff6ff' }}>
          <div style={{ fontWeight: 900, color: '#1e3a8a', marginBottom: 4 }}>Isi Target Bulanan</div>
          <div style={{ fontSize: 12, color: '#475569', lineHeight: 1.5, marginBottom: 14 }}>
            Bulan {fmtMonth(selectedMonth)} belum punya target pengeluaran. Isi dulu agar status dan sisa target bisa dihitung.
          </div>
          <form onSubmit={handleMonthlyTargetSubmit} style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 10, alignItems: 'end' }}>
            <label style={fieldLabelStyle}>
              Target pengeluaran bulan ini
              <input value={formatInput(targetForm.targetExpense)} onChange={e => setTargetForm(p => ({ ...p, targetExpense: e.target.value }))} placeholder="Contoh: 2.500.000" inputMode="numeric" style={inputStyle} />
            </label>
            <label style={fieldLabelStyle}>
              Pengeluaran bulan ini sebelum dicatat
              <input value={formatInput(targetForm.openingExpense)} onChange={e => setTargetForm(p => ({ ...p, openingExpense: e.target.value }))} placeholder="Opsional" inputMode="numeric" style={inputStyle} />
            </label>
            <button type="submit" className="btn-primary" style={{ minHeight: 42 }}>Simpan Target</button>
          </form>
        </div>
      )}

      <div className="card" style={{ padding: 18, overflow: 'visible', position: 'relative', zIndex: 30 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap', marginBottom: 14 }}>
          <div>
            <div style={{ fontWeight: 900, color: '#0f172a' }}>{editingId ? 'Edit Catatan' : 'Tambah Catatan'}</div>
            <div style={{ fontSize: 12, color: '#64748b', marginTop: 3 }}>Default-nya pengeluaran, karena itu fokus fitur ini.</div>
          </div>
          {editingId && <button type="button" onClick={() => { setEditingId(null); setEntryForm(defaultForm()); }} className="btn-secondary">Batal Edit</button>}
        </div>

        <form onSubmit={handleEntrySubmit} style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: 10, alignItems: 'end' }}>
          <label style={fieldLabelStyle}>
            Tipe
            <FixedWidthSelect
              value={entryForm.type}
              options={[
                { value: 'expense', label: 'Pengeluaran' },
                { value: 'income', label: 'Pemasukan' },
              ]}
              onChange={type => setEntryForm(p => ({ ...p, type, category: type === 'expense' ? 'Makan' : 'Gaji' }))}
            />
          </label>
          <label style={fieldLabelStyle}>
            Tanggal
            <MonthDatePicker value={entryForm.date} onChange={date => setEntryForm(p => ({ ...p, date }))} />
          </label>
          <label style={fieldLabelStyle}>
            Nominal
            <input value={formatInput(entryForm.amount)} onChange={e => setEntryForm(p => ({ ...p, amount: e.target.value }))} placeholder="0" inputMode="numeric" style={inputStyle} />
          </label>
          <label style={fieldLabelStyle}>
            Kategori
            <FixedWidthSelect
              value={entryForm.category}
              options={categoryOptions}
              onChange={category => setEntryForm(p => ({ ...p, category }))}
            />
          </label>
          <label style={{ ...fieldLabelStyle, gridColumn: 'span 2' }}>
            Catatan
            <input value={entryForm.note} onChange={e => setEntryForm(p => ({ ...p, note: e.target.value }))} placeholder="Opsional" style={inputStyle} />
          </label>
          <button type="submit" className="btn-primary" style={{ minHeight: 42 }}>{editingId ? 'Simpan' : '+ Tambah'}</button>
        </form>
      </div>

      <div className="personal-finance-detail-grid" style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1.4fr) minmax(260px, .8fr)', gap: 16 }}>
        <div className="card personal-finance-notes" style={{ padding: 18, minWidth: 0 }}>
          <div style={{ fontWeight: 900, color: '#0f172a', marginBottom: 12 }}>Catatan {fmtMonth(selectedMonth)}</div>
          {monthItems.length === 0 ? (
            <div className="empty">Belum ada catatan bulan ini.</div>
          ) : (
            <div style={{ display: 'grid', gap: 8 }}>
              {monthItems.map(item => (
                <div key={item.id} style={{ display: 'grid', gridTemplateColumns: '1fr auto', gap: 12, alignItems: 'center', padding: 12, border: '1px solid #e2e8f0', borderRadius: 8, background: '#fff' }}>
                  <div style={{ minWidth: 0 }}>
                    <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                      <span style={{ fontSize: 11, fontWeight: 900, color: item.type === 'expense' ? '#be123c' : '#047857', background: item.type === 'expense' ? '#ffe4e6' : '#dcfce7', borderRadius: 999, padding: '3px 8px' }}>
                        {item.type === 'expense' ? 'Pengeluaran' : 'Pemasukan'}
                      </span>
                      <span style={{ fontSize: 12, color: '#64748b', fontWeight: 700 }}>{fmtDate(item.date)}</span>
                    </div>
                    <div style={{ fontSize: 14, fontWeight: 900, color: '#0f172a', marginTop: 7, overflowWrap: 'anywhere' }}>{item.category}</div>
                    {item.note && <div style={{ fontSize: 12, color: '#64748b', marginTop: 3, overflowWrap: 'anywhere' }}>{item.note}</div>}
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, justifyContent: 'flex-end' }}>
                    <div style={{ fontSize: 15, fontWeight: 900, color: item.type === 'expense' ? '#be123c' : '#047857', whiteSpace: 'nowrap' }}>
                      {fmt(item.amount)}
                    </div>
                    <button type="button" onClick={() => startEdit(item)} title="Edit" style={iconButtonStyle}>Edit</button>
                    <button type="button" onClick={() => deleteEntry(item.id)} title="Hapus" style={{ ...iconButtonStyle, color: '#be123c' }}>Hapus</button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="card personal-finance-summary" style={{ padding: 18, minWidth: 0 }}>
          <div style={{ fontWeight: 900, color: '#0f172a', marginBottom: 12 }}>Ringkasan Kategori</div>
          {Object.keys(metrics.categoryTotals).length === 0 ? (
            <div style={{ fontSize: 13, color: '#94a3b8', lineHeight: 1.5 }}>Belum ada pengeluaran untuk diringkas.</div>
          ) : (
            <div style={{ display: 'grid', gap: 10 }}>
              {Object.entries(metrics.categoryTotals).sort((a, b) => b[1] - a[1]).map(([category, amount]) => {
                const pct = metrics.totalExpense ? Math.round((amount / metrics.totalExpense) * 100) : 0;
                return (
                  <div key={category}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, fontSize: 12, fontWeight: 800, color: '#334155' }}>
                      <span>{category}</span>
                      <span>{fmt(amount)}</span>
                    </div>
                    <div style={{ height: 8, background: '#f1f5f9', borderRadius: 999, overflow: 'hidden', marginTop: 6 }}>
                      <div style={{ width: `${pct}%`, height: '100%', background: category === 'Tabungan' ? '#10b981' : '#e11d48', borderRadius: 999 }} />
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {data.setup.note && (
            <div style={{ marginTop: 18, padding: 12, borderRadius: 8, background: '#f8fafc', border: '1px solid #e2e8f0', fontSize: 12, color: '#475569', lineHeight: 1.5 }}>
              <strong style={{ color: '#0f172a' }}>Catatan target:</strong> {data.setup.note}
            </div>
          )}
        </div>
      </div>
      <style>{`
        @media (max-width: 767px) {
          .personal-finance-stats-grid {
            grid-template-columns: repeat(2, minmax(0, 1fr)) !important;
          }
          .personal-finance-detail-grid {
            grid-template-columns: 1fr !important;
          }
          .personal-finance-summary {
            order: 1;
          }
          .personal-finance-notes {
            order: 2;
          }
          .pf-date-popover {
            display: none;
          }
          .pf-date-sheet-backdrop {
            position: fixed;
            inset: 0;
            z-index: 1990;
            background: rgba(15, 23, 42, 0.45);
          }
          .pf-date-sheet {
            position: fixed;
            left: 12px;
            right: 12px;
            bottom: 12px;
            z-index: 2000;
            background: #fff;
            border-radius: 18px;
            padding: 14px;
            box-shadow: 0 -18px 45px rgba(15, 23, 42, 0.25);
          }
        }
        @media (min-width: 768px) {
          .pf-date-popover {
            position: absolute;
            top: calc(100% + 6px);
            left: 0;
            z-index: 1000;
            width: 280px;
            background: #fff;
            border: 1px solid #e2e8f0;
            border-radius: 12px;
            box-shadow: 0 18px 45px rgba(15, 23, 42, 0.2);
            padding: 12px;
          }
          .pf-date-sheet,
          .pf-date-sheet-backdrop {
            display: none;
          }
        }
      `}</style>
    </div>
  );
}

const inputStyle = {
  width: '100%',
  padding: '10px 12px',
  borderRadius: 8,
  border: '1px solid #cbd5e1',
  background: '#fff',
  fontSize: 14,
  boxSizing: 'border-box',
  outline: 'none',
};

const fieldLabelStyle = {
  display: 'grid',
  gap: 6,
  fontSize: 12,
  fontWeight: 800,
  color: '#475569',
};

const iconButtonStyle = {
  border: 'none',
  background: '#f8fafc',
  color: '#475569',
  borderRadius: 8,
  padding: '7px 8px',
  fontSize: 11,
  fontWeight: 800,
  cursor: 'pointer',
};
