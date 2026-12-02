import { getFundEffectiveCash } from './fundTransfer.js';

export const ACTIVE_WITHDRAWAL_STATUSES = new Set(['PENDING', 'DISETUJUI']);

const toAmount = (value) => {
  const amount = Number(value);
  return Number.isFinite(amount) ? Math.max(0, amount) : 0;
};

// Rencana talangan pilihan admin, disimpan di withdrawals.talangan_plan.
export const getWithdrawalTalanganPlan = (withdrawal = {}) => (
  Array.isArray(withdrawal?.talangan_plan)
    ? withdrawal.talangan_plan.filter(item => item?.fund_id && toAmount(item?.jumlah) > 0)
    : []
);

export const getTalanganPlanTotal = (plan = []) => (
  (plan || []).reduce((total, item) => total + toAmount(item?.jumlah), 0)
);

export const getSpEffectiveCash = (fin = {}) => {
  const spFund = (fin?.funds || []).find(fund => fund?.id === 'SP');
  return getFundEffectiveCash(spFund?.saldo, fin?.piutangByFund?.SP);
};

// Bagian penarikan antre yang akan dibayar dari kas SP sendiri.
// Bagian yang sudah direncanakan ditalangi dompet lain tidak memakan kas SP.
export const getReservedSpWithdrawalAmount = (withdrawals = [], excludeWithdrawalId = '') => (
  (withdrawals || []).reduce((total, withdrawal) => {
    if (!ACTIVE_WITHDRAWAL_STATUSES.has(withdrawal?.status)) return total;
    if (excludeWithdrawalId && withdrawal?.id === excludeWithdrawalId) return total;
    const fromTalangan = getTalanganPlanTotal(getWithdrawalTalanganPlan(withdrawal));
    return total + Math.max(0, toAmount(withdrawal?.jumlah) - fromTalangan);
  }, 0)
);

export const getSpWithdrawalLiquidity = (fin = {}, withdrawals = [], excludeWithdrawalId = '') => {
  const effectiveCash = getSpEffectiveCash(fin);
  const reservedAmount = getReservedSpWithdrawalAmount(withdrawals, excludeWithdrawalId);
  return {
    effectiveCash,
    reservedAmount,
    availableCash: Math.max(0, effectiveCash - reservedAmount),
  };
};

// Dompet yang boleh menalangi: sama dengan dompet yang boleh dipinjamkan,
// selain SP sendiri dan dompet arisan.
export const isTalanganSourceFund = (fund = {}) => (
  Boolean(fund?.id)
  && fund.id !== 'SP'
  && !String(fund.id).startsWith('FUND-')
  && !fund.is_arisan
  && fund.bisa_dipinjam !== false
);

// Talangan yang sudah direncanakan di penarikan lain yang belum dicairkan.
export const getReservedTalanganByFund = (withdrawals = [], excludeWithdrawalId = '') => (
  (withdrawals || []).reduce((acc, withdrawal) => {
    if (withdrawal?.status !== 'DISETUJUI') return acc;
    if (excludeWithdrawalId && withdrawal?.id === excludeWithdrawalId) return acc;
    getWithdrawalTalanganPlan(withdrawal).forEach(item => {
      acc[item.fund_id] = (acc[item.fund_id] || 0) + toAmount(item.jumlah);
    });
    return acc;
  }, {})
);

// Batas talangan per dompet = kapasitas pinjam (saldo - piutang - cadangan)
// dikurangi talangan yang sudah direncanakan untuk penarikan lain.
export const getTalanganCapacityByFund = (fin = {}, withdrawals = [], excludeWithdrawalId = '') => {
  const reserved = getReservedTalanganByFund(withdrawals, excludeWithdrawalId);
  return (fin?.funds || []).reduce((acc, fund) => {
    if (!isTalanganSourceFund(fund)) return acc;
    const capacity = Math.max(0, toAmount(fin?.loanCapacityByFund?.[fund.id]) - (reserved[fund.id] || 0));
    if (capacity > 0) acc[fund.id] = capacity;
    return acc;
  }, {});
};

// Batas pengajuan penarikan: kas SP + talangan yang masih mungkin dari dompet lain.
export const getWithdrawalCapacity = (fin = {}, withdrawals = [], excludeWithdrawalId = '') => {
  const sp = getSpWithdrawalLiquidity(fin, withdrawals, excludeWithdrawalId);
  const talanganByFund = getTalanganCapacityByFund(fin, withdrawals, excludeWithdrawalId);
  const talanganCapacity = Object.values(talanganByFund).reduce((sum, amount) => sum + amount, 0);
  return {
    spAvailable: sp.availableCash,
    talanganCapacity,
    talanganByFund,
    maxWithdrawal: sp.availableCash + talanganCapacity,
  };
};

// Kekurangan kas SP untuk satu penarikan (0 kalau kas SP cukup).
export const getWithdrawalShortfall = (fin = {}, withdrawals = [], withdrawal = {}) => {
  const sp = getSpWithdrawalLiquidity(fin, withdrawals, withdrawal?.id);
  return Math.max(0, toAmount(withdrawal?.jumlah) - sp.availableCash);
};

export const validateTalanganPlan = (plan = [], shortfall = 0, capacityByFund = {}, funds = []) => {
  const errors = [];
  const items = (plan || []).filter(item => toAmount(item?.jumlah) > 0);
  const seen = new Set();
  items.forEach(item => {
    const fund = (funds || []).find(f => f.id === item.fund_id);
    const name = fund?.nama || item.fund_id;
    if (seen.has(item.fund_id)) errors.push(`Dompet ${name} dipilih dua kali.`);
    seen.add(item.fund_id);
    if (!fund || !isTalanganSourceFund(fund)) errors.push(`Dompet ${name} tidak boleh dipakai untuk talangan.`);
    else if (toAmount(item.jumlah) > (capacityByFund[item.fund_id] || 0)) {
      errors.push(`Talangan dari ${name} melebihi batas.`);
    }
  });
  const total = getTalanganPlanTotal(items);
  if (Math.round(total) !== Math.round(toAmount(shortfall))) {
    errors.push('Total talangan harus sama persis dengan kekurangan kas SP.');
  }
  return { valid: errors.length === 0, errors, total, items };
};

// ── Sisa talangan dari buku besar (sama dengan danawarga_private.talangan_sp_outstanding) ──
const talanganMeta = (txn = {}) => txn?.metadata?.talangan_sp || null;

const isTalanganGiven = (txn = {}) => (
  txn?.jenis_txn === 'TRANSFER_ANTAR_DANA' && txn?.dana === 'SP' && txn?.jenis === 'MASUK'
  && talanganMeta(txn)?.kind === 'TALANGAN'
);

const isTalanganRepaid = (txn = {}) => (
  txn?.jenis_txn === 'TRANSFER_ANTAR_DANA' && txn?.dana === 'SP' && txn?.jenis === 'KELUAR'
  && talanganMeta(txn)?.kind === 'PENGEMBALIAN'
);

export const isTalanganTransaction = (txn = {}) => Boolean(talanganMeta(txn));

const byCreatedAt = (a, b) => (
  String(a?.created_at || '').localeCompare(String(b?.created_at || ''))
  || String(a?.id || '').localeCompare(String(b?.id || ''))
);

export const getTalanganOutstanding = (txns = []) => {
  const given = (txns || []).filter(isTalanganGiven).sort(byCreatedAt);
  const repaidByFund = (txns || []).filter(isTalanganRepaid).reduce((acc, txn) => {
    const fundId = talanganMeta(txn).fund_id;
    acc[fundId] = (acc[fundId] || 0) + toAmount(txn.jumlah);
    return acc;
  }, {});

  const remainingRepaid = { ...repaidByFund };
  const records = [];
  given.forEach(txn => {
    const fundId = talanganMeta(txn).fund_id;
    const amount = toAmount(txn.jumlah);
    const used = Math.min(amount, remainingRepaid[fundId] || 0);
    remainingRepaid[fundId] = (remainingRepaid[fundId] || 0) - used;
    const sisa = amount - used;
    if (sisa > 0) {
      records.push({
        fund_id: fundId,
        txn_id: txn.id,
        tanggal: txn.tanggal,
        created_at: txn.created_at,
        withdrawal_id: talanganMeta(txn).withdrawal_id || '',
        jumlah: amount,
        sisa,
      });
    }
  });

  const byFund = records.reduce((acc, record) => {
    const current = acc[record.fund_id] || { fund_id: record.fund_id, sisa: 0, tertua: record.tanggal };
    current.sisa += record.sisa;
    if (String(record.tanggal || '') < String(current.tertua || '')) current.tertua = record.tanggal;
    acc[record.fund_id] = current;
    return acc;
  }, {});

  return {
    records,
    byFund,
    total: records.reduce((sum, record) => sum + record.sisa, 0),
    given: given.reduce((sum, txn) => sum + toAmount(txn.jumlah), 0),
    repaid: Object.values(repaidByFund).reduce((sum, amount) => sum + amount, 0),
  };
};

// Riwayat talangan (keluar dan kembali) untuk laporan, terbaru dulu.
export const getTalanganHistory = (txns = []) => (
  (txns || [])
    .filter(txn => isTalanganGiven(txn) || isTalanganRepaid(txn))
    .map(txn => ({
      id: txn.id,
      tanggal: txn.tanggal,
      created_at: txn.created_at,
      kind: talanganMeta(txn).kind,
      mode: talanganMeta(txn).mode || '',
      fund_id: talanganMeta(txn).fund_id,
      withdrawal_id: talanganMeta(txn).withdrawal_id || '',
      jumlah: toAmount(txn.jumlah),
    }))
    .sort((a, b) => byCreatedAt(b, a))
);

// Umur talangan tertua dalam hari (untuk peringatan "sudah lama belum kembali").
export const getTalanganAgeDays = (tanggal, today = new Date()) => {
  if (!tanggal) return 0;
  const start = new Date(`${String(tanggal).slice(0, 10)}T00:00:00`);
  if (Number.isNaN(start.getTime())) return 0;
  return Math.max(0, Math.floor((today.getTime() - start.getTime()) / 86400000));
};
