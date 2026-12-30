// Rumus laporan Kas bulanan (ANALISIS-REDESIGN-LAPORAN-2026-12-21.md).
// Hanya MEMBACA data. Rumus saldo historis dipindah apa adanya dari LaporanPage lama
// (getFundBalanceAt / getFundOpeningBalanceAt / ringkasan per dompet) dan dikunci tes
// scripts/test-laporan-kas.mjs. Bedanya: Kas bulanan tidak memuat dana Simpan Pinjam dan
// dana arisan (keputusan bos 21 Des), keduanya punya laporan sendiri.
import { isFundTransferTransaction } from '../fundTransfer.js';
import { fmtMonth, getIuranStartMonth, isIuranActiveForWarga } from '../../utils.js';

export const txnMonth = (t) => (t?.tanggal || t?._date || t?.created_at || '').slice(0, 7);
export const txnDate = (t) => (t?.tanggal || t?._date || t?.created_at || '').slice(0, 10);
export const isOpeningBalanceTxn = (t) => t?.jenis_txn === 'SALDO_AWAL';
export const isLoanDisbursementTxn = (t) => (
  t?.jenis_txn === 'PENGELUARAN'
  && String(t?.keterangan || '').toLowerCase().includes('pencairan pinjaman')
);
const amountOf = (t) => Number(t?.jumlah || 0);

// Daftar bulan YYYY-MM dari start sampai end (urut naik).
export const monthRange = (start, end) => {
  if (!start || !end || start > end) return [];
  const out = [];
  let [y, m] = start.split('-').map(Number);
  const [ey, em] = end.split('-').map(Number);
  while (y < ey || (y === ey && m <= em)) {
    out.push(`${y}-${String(m).padStart(2, '0')}`);
    m += 1;
    if (m > 12) { m = 1; y += 1; }
  }
  return out;
};

export const periodLabelOf = (startMonth, endMonth) => (
  startMonth === endMonth ? fmtMonth(startMonth) : `${fmtMonth(startMonth)} s/d ${fmtMonth(endMonth)}`
);

const normalizeFundName = (value) => String(value || '').trim().toLowerCase().replace(/\s+/g, ' ');

// Sama dengan `reportFunds` LaporanPage lama: buang dompet arsip yang tak terpakai dan
// duplikat nama yang kosong.
export const selectReportFunds = (financeFunds = [], jenisIuran = [], txns = []) => {
  const txnsByFund = (txns || []).reduce((acc, t) => {
    if (!t.dana) return acc;
    acc[t.dana] = (acc[t.dana] || 0) + 1;
    return acc;
  }, {});
  const settingsFundIds = new Set((jenisIuran || []).map(j => j.fund_id).filter(Boolean));
  const fundsByName = (financeFunds || []).reduce((acc, fund) => {
    const key = normalizeFundName(fund.nama);
    if (!key) return acc;
    if (!acc[key]) acc[key] = [];
    acc[key].push(fund);
    return acc;
  }, {});
  return (financeFunds || []).filter(fund => {
    const key = normalizeFundName(fund.nama);
    const hasTransactions = (txnsByFund[fund.id] || 0) > 0;
    const usedInSettings = settingsFundIds.has(fund.id);
    const isArchivedFund = String(fund?.nama || '').trim().toLowerCase().startsWith('arsip -');
    const duplicatePeers = (fundsByName[key] || []).filter(peer => peer.id !== fund.id);
    const hasActiveDuplicatePeer = duplicatePeers.some(peer => (
      settingsFundIds.has(peer.id) || (txnsByFund[peer.id] || 0) > 0
    ));
    if (isArchivedFund && !usedInSettings) return false;
    if (hasActiveDuplicatePeer && !hasTransactions && !usedInSettings) return false;
    return true;
  });
};

// Dana arisan: ditandai is_arisan, berawalan FUND-<id arisan>, atau dirujuk jenis iuran arisan.
export const arisanFundIds = (jenisIuran = [], arisans = []) => {
  const ids = new Set();
  (arisans || []).forEach(a => {
    if (a?.fund_id) ids.add(a.fund_id);
    if (a?.id) ids.add(`FUND-${a.id}`);
  });
  (jenisIuran || []).forEach(j => { if (j?.arisan_id && j.fund_id) ids.add(j.fund_id); });
  return ids;
};

export const isKasFund = (fund, arisanIds) => (
  !!fund && fund.id !== 'SP' && !fund.is_arisan && !arisanIds.has(fund.id)
);

// Saldo historis: saldo dompet sekarang dikurangi mutasi sesudah periode (rumus lama, apa adanya).
export const makeBalanceHelpers = (txns = [], financeFunds = [], endMonth = '') => {
  const currentBalance = (fundId) => Number((financeFunds || []).find(f => f.id === fundId)?.saldo || 0);
  const netMutation = (fundId, predicate) => (txns || [])
    .filter(t => t.dana === fundId && !isOpeningBalanceTxn(t) && !isLoanDisbursementTxn(t) && predicate(txnMonth(t), t))
    .reduce((total, t) => {
      const amount = amountOf(t);
      if (t.jenis === 'MASUK') return total + amount;
      if (t.jenis === 'KELUAR') return total - amount;
      return total;
    }, 0);
  const balanceAt = (fundId, endM) => currentBalance(fundId) - netMutation(fundId, m => m && m > endM);
  const openingAt = (fundId, startM) => {
    const ending = balanceAt(fundId, endMonth);
    return ending - netMutation(fundId, m => m && m >= startM && m <= endMonth);
  };
  return { balanceAt, openingAt };
};

// Transaksi mutasi dana dalam periode (rumus lama `fundMutationTxns`).
export const periodMutationTxns = (txns = [], startMonth, endMonth) => (txns || []).filter(t => {
  const m = txnMonth(t);
  return m !== '' && m >= startMonth && m <= endMonth && !isOpeningBalanceTxn(t) && !isLoanDisbursementTxn(t);
});

// Baris "Ringkasan per dompet" (rumus lama `fundSummaryRows`).
export const buildFundRows = ({ funds, txns, financeFunds, startMonth, endMonth, fundName }) => {
  const { balanceAt, openingAt } = makeBalanceHelpers(txns, financeFunds, endMonth);
  const mutations = periodMutationTxns(txns, startMonth, endMonth);
  return (funds || [])
    .map(fund => {
      const fundTxns = mutations.filter(t => t.dana === fund.id);
      const kasMasuk = fundTxns.filter(t => t.jenis === 'MASUK').reduce((s, t) => s + amountOf(t), 0);
      const kasKeluar = fundTxns.filter(t => t.jenis === 'KELUAR').reduce((s, t) => s + amountOf(t), 0);
      return {
        id: fund.id,
        name: fund.nama || fundName(fund.id),
        saldoAwal: openingAt(fund.id, startMonth),
        kasMasuk,
        kasKeluar,
        saldoAkhir: balanceAt(fund.id, endMonth),
        transaksi: fundTxns.length,
      };
    })
    .filter(item => item.saldoAwal !== 0 || item.kasMasuk !== 0 || item.kasKeluar !== 0 || item.saldoAkhir !== 0 || item.transaksi !== 0)
    .sort((a, b) => a.name.localeCompare(b.name));
};

// Transaksi pinjaman/simpanan memuat nama warga: di laporan Kas (bisa publik) namanya disembunyikan.
const PRIVATE_TXN_TYPES = new Set(['ANGSURAN', 'SIMPANAN', 'PENARIKAN', 'PINJAMAN']);

export const makeTxnLabels = ({ jenisIuran = [], financeFunds = [], funds = [], wargaList = [] }) => {
  const wargaById = new Map((wargaList || []).map(w => [w.id, w]));
  const fundName = (fundId) => {
    const iuran = (jenisIuran || []).find(j => j.fund_id === fundId);
    const fund = (financeFunds || []).find(f => f.id === fundId) || (funds || []).find(f => f.id === fundId);
    if (fundId === 'SP') return fund?.nama || 'Dana Simpan Pinjam';
    return iuran?.nama || fund?.nama || fundId || 'Kas';
  };
  const category = (t) => {
    if (t.jenis_txn === 'IURAN') return `Setoran ${fundName(t.dana)}`;
    if (t.jenis_txn === 'SIMPANAN') return 'Simpanan Warga';
    if (t.jenis_txn === 'PINJAMAN') return 'Pinjaman';
    if (t.jenis_txn === 'ANGSURAN') return 'Angsuran Pinjaman';
    if (t.jenis_txn === 'PENARIKAN') return 'Penarikan Simpanan';
    if (t.jenis_txn === 'SALDO_AWAL') return 'Saldo Awal';
    if (t.jenis_txn === 'PENYESUAIAN_REKONSILIASI') return 'Penyesuaian';
    if (isFundTransferTransaction(t)) return 'Transfer Antar Kas';
    if (t.jenis_txn === 'LAIN_LAIN' && t.dana === 'BUNGA') return 'Pendapatan Bunga';
    if (t.jenis_txn === 'LAIN_LAIN') return t.kategori || t.metadata?.income_category?.name || 'Pemasukan Lain';
    return t.kategori || t.jenis_txn || fundName(t.dana);
  };
  const wargaName = (id) => wargaById.get(id)?.nama || '';
  const description = (t, { hidePrivateNames = false } = {}) => {
    const hideName = hidePrivateNames && PRIVATE_TXN_TYPES.has(t.jenis_txn);
    const name = t.warga_id && !hideName ? wargaName(t.warga_id) : '';
    const parts = [
      hideName ? '' : (t.ket || t.keterangan || t.deskripsi || t.catatan || ''),
      t.bulan ? `Periode ${fmtMonth(t.bulan)}` : '',
      name,
    ].filter(Boolean);
    return parts.join(' - ') || category(t);
  };
  const officer = (t) => (
    t.petugas || t.created_by_name || t.metadata?.actor?.nama || t.admin_name || t.operator || 'Bendahara'
  );
  return { fundName, category, description, officer, wargaName };
};

// Warga terdaftar = aktif dan berperan warga (sama dengan dasar penagihan di TunggakanPage).
export const isWargaTerdaftar = (w) => w?.aktif !== false && (w?.roles || ['warga']).includes('warga');

export const computeKasBulanan = ({
  txns = [],
  financeFunds = [],
  funds = [],
  settings = {},
  jenisIuran = [],
  arisans = [],
  wargaList = [],
  familyGroups = [],
  startMonth,
  endMonth,
}) => {
  const labels = makeTxnLabels({ jenisIuran, financeFunds, funds, wargaList });
  const arisanIds = arisanFundIds(jenisIuran, arisans);
  const kasFunds = selectReportFunds(financeFunds, jenisIuran, txns).filter(f => isKasFund(f, arisanIds));
  const kasIds = new Set(kasFunds.map(f => f.id));

  const fundRows = buildFundRows({ funds: kasFunds, txns, financeFunds, startMonth, endMonth, fundName: labels.fundName });
  const saldoAwal = fundRows.reduce((s, r) => s + r.saldoAwal, 0);
  const saldoAkhir = fundRows.reduce((s, r) => s + r.saldoAkhir, 0);

  // Transfer antar dana kas sendiri saling menghapus; transfer ke/dari SP atau arisan tetap tampil.
  const isInternalTransfer = (t) => {
    if (!isFundTransferTransaction(t)) return false;
    const counterpart = t.metadata?.fund_transfer?.counterpart_fund_id;
    return !!counterpart && kasIds.has(counterpart);
  };
  const flows = periodMutationTxns(txns, startMonth, endMonth)
    .filter(t => kasIds.has(t.dana) && !isInternalTransfer(t))
    .sort((a, b) => {
      const ad = txnDate(a);
      const bd = txnDate(b);
      return ad === bd ? String(a.id || '').localeCompare(String(b.id || '')) : ad.localeCompare(bd);
    });
  const inflowTxns = flows.filter(t => t.jenis === 'MASUK');
  const outflowTxns = flows.filter(t => t.jenis === 'KELUAR');
  const masuk = inflowTxns.reduce((s, t) => s + amountOf(t), 0);
  const keluar = outflowTxns.reduce((s, t) => s + amountOf(t), 0);

  const toRow = (t) => {
    let desc = labels.description(t, { hidePrivateNames: true });
    if (isFundTransferTransaction(t)) {
      const other = t.metadata?.fund_transfer?.counterpart_fund_id;
      if (other) desc = `${t.jenis === 'KELUAR' ? 'Transfer ke' : 'Transfer dari'} ${labels.fundName(other)}`;
    }
    return {
      id: t.id,
      date: txnDate(t) || '-',
      fundId: t.dana,
      fundName: labels.fundName(t.dana),
      category: labels.category(t),
      description: desc,
      officer: labels.officer(t),
      amount: amountOf(t),
      jenisTxn: t.jenis_txn,
    };
  };

  // Warga terdaftar & status lunas per jenis iuran.
  const terdaftar = (wargaList || []).filter(isWargaTerdaftar);
  const paidMonths = new Map();
  (txns || []).forEach(t => {
    if (t.jenis_txn !== 'IURAN' || !t.warga_id || !t.bulan) return;
    const key = `${t.dana}|${t.warga_id}`;
    if (!paidMonths.has(key)) paidMonths.set(key, new Set());
    paidMonths.get(key).add(t.bulan);
  });
  const months = monthRange(startMonth, endMonth);
  const lunasFor = (j) => {
    let wajib = 0;
    let lunas = 0;
    terdaftar.forEach(w => {
      if (!isIuranActiveForWarga(w, j, familyGroups)) return;
      const mulai = getIuranStartMonth(w, settings, j);
      const billable = months.filter(m => m >= mulai);
      if (billable.length === 0) return;
      wajib += 1;
      const paid = paidMonths.get(`${j.fund_id}|${w.id}`);
      if (paid && billable.every(m => paid.has(m))) lunas += 1;
    });
    return { wajib, lunas };
  };

  // Pemasukan per jenis iuran (uang yang DITERIMA dalam periode, menurut tanggal bayar).
  const iuranGroups = [];
  const iuranByFund = new Map();
  (jenisIuran || []).forEach(j => {
    if (!j?.fund_id || !kasIds.has(j.fund_id) || j.arisan_id || iuranByFund.has(j.fund_id)) return;
    const group = { id: j.id || j.fund_id, fundId: j.fund_id, name: j.nama || labels.fundName(j.fund_id), total: 0, transaksi: 0, pembayar: new Set(), ...lunasFor(j) };
    iuranByFund.set(j.fund_id, group);
    iuranGroups.push(group);
  });
  const otherGroups = new Map();
  inflowTxns.forEach(t => {
    if (t.jenis_txn === 'IURAN') {
      let group = iuranByFund.get(t.dana);
      if (!group) {
        group = { id: t.dana, fundId: t.dana, name: labels.fundName(t.dana), total: 0, transaksi: 0, pembayar: new Set(), wajib: 0, lunas: 0 };
        iuranByFund.set(t.dana, group);
        iuranGroups.push(group);
      }
      group.total += amountOf(t);
      group.transaksi += 1;
      if (t.warga_id) group.pembayar.add(t.warga_id);
      return;
    }
    const name = isFundTransferTransaction(t)
      ? `Transfer dari ${labels.fundName(t.metadata?.fund_transfer?.counterpart_fund_id) || 'dana lain'}`
      : labels.category(t);
    if (!otherGroups.has(name)) otherGroups.set(name, { name, total: 0, transaksi: 0 });
    const g = otherGroups.get(name);
    g.total += amountOf(t);
    g.transaksi += 1;
  });

  const pemasukanIuran = iuranGroups
    .map(g => ({ ...g, pembayar: g.pembayar.size }))
    .filter(g => g.total !== 0 || g.wajib > 0);
  const pemasukanLain = [...otherGroups.values()].sort((a, b) => b.total - a.total);

  return {
    periodLabel: periodLabelOf(startMonth, endMonth),
    months,
    wargaTerdaftar: terdaftar.length,
    saldoAwal,
    saldoAkhir,
    masuk,
    keluar,
    fundRows,
    pemasukanIuran,
    pemasukanLain,
    pengeluaran: outflowTxns.map(toRow),
    penerimaan: inflowTxns.map(toRow),
    transaksi: flows.length,
  };
};
