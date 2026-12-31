// Setoran gabungan Admin/Bendahara (SQL 17: post_admin_multi_payment).
// Fungsi murni: menyusun daftar iuran/tabungan/pinjaman seorang warga dan item RPC.
// Tidak menyimpan apa pun dan tidak menyentuh store.
import {
  genMonths,
  genMonthsForYear,
  getArisanParticipantDue,
  getArisanParticipantSlots,
  getEffectiveDawis,
  getIuranStartMonth,
  getTunggakanLama,
  isIuranActiveForWarga,
  isLoanAdminFeePaid,
  resolveIuranNominal,
} from '../utils.js';
import { bungaJatuhTempo } from './bungaPinjaman.js';

export const ADMIN_MULTI_PAYMENT_ITEM_TYPES = new Set([
  'iuran', 'simpanan', 'tabungan_keluarga', 'simpanan_goal', 'angsuran', 'biaya_admin', 'bunga', 'lain_lain',
]);

export const parseNominal = value => parseInt(String(value ?? '').replace(/\D/g, ''), 10) || 0;
const normalizeStatus = status => String(status || '').trim().toUpperCase().replace(/\s+/g, '_');
const isPendingReport = report => normalizeStatus(report?.status) === 'MENUNGGU_KONFIRMASI';

export const createAdminBatchId = () => {
  const random = globalThis.crypto?.randomUUID?.()
    || `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 12)}`;
  return `AMP-${random.replace(/-/g, '')}`;
};

export const findWargaFamily = (warga, familyGroups = []) => (familyGroups || []).find(f =>
  (f.anggota || []).some(a => a.id === warga?.id && a.status !== 'inactive')
) || null;

// Peran warga (default bila roles kosong). Penabung-saja / akun admin-saja tidak punya iuran.
export const isWargaRole = warga => (warga?.roles || ['warga']).includes('warga');
export const getNonWargaLabel = warga => {
  if (isWargaRole(warga)) return '';
  return (warga?.roles || []).includes('penabung') ? 'Penabung' : 'Pengurus';
};

export const isKepalaOrStandalone = (warga, familyGroups = []) => {
  const family = (familyGroups || []).find(f => (f.anggota || []).some(a => a.id === warga?.id && a.status === 'active'));
  return !family || family.admin_id === warga?.id;
};

// Anggota keluarga yang ikut dibayarkan: hanya bila warga terpilih adalah kepala keluarga.
export const getPayableFamilyMembers = (warga, familyGroups = [], wargaList = []) => {
  const family = findWargaFamily(warga, familyGroups);
  if (!family || family.admin_id !== warga?.id) return [];
  return (family.anggota || [])
    .filter(a => a.id !== warga.id && a.status === 'active' && !a.hidden)
    .map(a => (wargaList || []).find(w => w.id === a.id))
    .filter(w => w && w.aktif !== false);
};

// Semua bulan iuran dari iuran_mulai sampai Desember tahun depan.
export const adminIuranMonths = (iuranMulai, now = new Date()) => {
  const start = /^\d{4}-\d{2}$/.test(String(iuranMulai || '')) ? iuranMulai : '2025-01';
  return [...new Set([
    ...genMonths(start),
    ...genMonthsForYear(start, now.getFullYear() + 1),
  ])];
};

const linkedArisanFor = (jenis, arisans = []) => (arisans || []).find(a => (
  (a.fund_id || (a.id ? `FUND-${a.id}` : '')) === jenis?.fund_id
)) || (jenis?.arisan_id ? (arisans || []).find(a => a.id === jenis.arisan_id) : null);

const isSinomanPerMember = (jenis, settings) => {
  const si = settings?.sinoman_integration;
  return !!(si?.enabled && si?.iuran_id === jenis?.fund_id && (si?.per_family_member || si?.require_sinoman_member_no));
};

// Bulan "menunggu": laporan transfer warga yang belum diverifikasi dan Kas Dawis yang belum final.
export const pendingIuranMonths = ({ transferReports = [], dawisCollections = [] } = {}) => {
  const map = new Map();
  const add = (wargaId, fundId, month) => {
    if (!wargaId || !fundId || !month) return;
    const key = `${wargaId}__${fundId}`;
    if (!map.has(key)) map.set(key, new Set());
    map.get(key).add(month);
  };
  (transferReports || []).filter(isPendingReport).forEach(report => (report.items || []).forEach(item => {
    if (item?.jenis !== 'iuran') return;
    const months = Array.isArray(item.meta?.bulan) ? item.meta.bulan : [item.meta?.bulan];
    months.forEach(month => add(item.meta?.target_warga_id || report.warga_id, item.meta?.dana || item.meta?.fund_id, month));
  }));
  (dawisCollections || [])
    .filter(batch => ['draft', 'submitted'].includes(String(batch?.status || '').toLowerCase()))
    .forEach(batch => (batch.items || []).forEach(item => add(item.warga_id, item.dana, item.bulan)));
  return map;
};

export const buildIuranPaidIndex = (txns = []) => {
  const map = new Map();
  (txns || []).forEach(t => {
    if (t?.jenis_txn !== 'IURAN' || !t.warga_id || !t.dana || !t.bulan) return;
    const key = `${t.warga_id}__${t.dana}`;
    if (!map.has(key)) map.set(key, new Set());
    map.get(key).add(t.bulan);
  });
  return map;
};

// Item untuk IuranMonthPicker (bentuk sama dengan halaman pembayaran warga).
// Arisan ikut bila warga peserta aktif (nominal x slot, mulai bulan putaran berjalan).
// Iuran Sinoman per anggota sengaja tidak ikut (tetap lewat form lama).
export const buildAdminIuranItems = ({
  warga, settings, wargaList = [], familyGroups = [], txns = [], transferReports = [],
  dawisCollections = [], arisans = [], months = [], paidIndex = null, pendingIndex = null,
}) => {
  if (!warga || !isWargaRole(warga)) return [];
  const paidMap = paidIndex || buildIuranPaidIndex(txns);
  const jenisIuran = settings?.jenis_iuran || [];
  const members = getPayableFamilyMembers(warga, familyGroups, wargaList);
  const targets = [
    // 'kepala' = warga yang dipilih admin (picker tidak menampilkan label "Untuk akun ini").
    { warga, scope: 'kepala' },
    ...members.map(member => ({ warga: member, scope: 'anggota' })),
  ];
  const pending = pendingIndex || pendingIuranMonths({ transferReports, dawisCollections });

  return targets.flatMap(({ warga: target, scope }) => jenisIuran.map(jenis => {
    if (!jenis?.fund_id || isSinomanPerMember(jenis, settings)) return null;
    const linkedArisan = linkedArisanFor(jenis, arisans);
    if (linkedArisan && String(linkedArisan.status || '').toUpperCase() === 'CLOSED') return null;
    if (!linkedArisan && !isIuranActiveForWarga(target, jenis, familyGroups)) return null;
    const nom = Number(linkedArisan ? getArisanParticipantDue(linkedArisan, target.id) : resolveIuranNominal(target, jenis)) || 0;
    if (nom <= 0) return null;
    const participant = linkedArisan
      ? (linkedArisan.participants || []).find(p => p.warga_id === target.id && p.status === 'ACCEPTED')
      : null;
    const billingStart = linkedArisan?.round_started_at ? String(linkedArisan.round_started_at).slice(0, 7) : '';
    const paid = paidMap.get(`${target.id}__${jenis.fund_id}`) || new Set();
    // Arisan mengikuti putaran; iuran biasa mulai dari bulan mulai warga (bulan lunas sebelumnya tetap tampil).
    const wargaStart = linkedArisan ? '' : getIuranStartMonth(target, settings, jenis);
    const lama = linkedArisan ? [] : getTunggakanLama(target, jenis);
    const billingMonths = months.filter(m => (!billingStart || m >= billingStart) && (!wargaStart || m >= wargaStart || paid.has(m) || lama.includes(m)));
    const waiting = new Set([...(pending.get(`${target.id}__${jenis.fund_id}`) || [])].filter(m => !paid.has(m)));
    return {
      ...jenis,
      selectionKey: `${target.id}__${jenis.id}`,
      target_warga_id: target.id,
      target_nama: target.nama,
      scope,
      allMonths: billingMonths,
      paid,
      pending: waiting,
      unpaid: billingMonths.filter(m => !paid.has(m) && !waiting.has(m)),
      nom,
      arisan: linkedArisan ? {
        arisan_id: linkedArisan.id,
        arisan_nama: linkedArisan.nama,
        round_no: Number(linkedArisan.current_round || 1),
        fund_id: linkedArisan.fund_id || `FUND-${linkedArisan.id}`,
        slots: getArisanParticipantSlots(participant),
        nominal_per_slot: Number(linkedArisan.nominal || 0),
      } : null,
    };
  }).filter(Boolean));
};

// Biaya admin pelunasan (logika sama dengan halaman pembayaran warga).
export const calcLoanAdminFee = (loan, { settings, payments = [], txns = [] } = {}) => {
  if (!settings?.admin_fee_aktif) return 0;
  if (loan?.admin_fee_lunas === true) return 0;
  const baseFee = Number(loan?.admin_fee) || 0;
  if (baseFee > 0) return baseFee;
  const isInitialLoan = loan?.is_initial_loan === true
    || /pinjaman sebelum sistem/i.test(loan?.tujuan || '')
    || /migrasi pinjaman awal/i.test(loan?.keterangan || '');
  if (!isInitialLoan || isLoanAdminFeePaid(loan, payments, txns)) return 0;
  const calculated = Math.round((Number(loan?.jumlah) || 0) * ((Number(settings?.admin_fee_persen) || 0) / 100));
  return Math.max(calculated, Number(settings?.admin_fee_minimal) || 0);
};

export const getWargaActiveLoans = (wargaId, loans = [], transferReports = [], txns = []) => {
  const pendingLoanIds = new Set();
  (transferReports || []).filter(isPendingReport).forEach(report => {
    const processed = (txns || []).some(t => t?.source_report_id === report.id
      || t?.metadata?.source_report_id === report.id
      || String(t?.keterangan || '').includes(`[TR:${report.id}]`));
    if (processed) return;
    (report.items || []).forEach(item => {
      if (item?.jenis === 'angsuran' && item.meta?.loan_id) pendingLoanIds.add(item.meta.loan_id);
    });
  });
  return (loans || [])
    .filter(l => l.warga_id === wargaId && ['AKTIF', 'TERLAMBAT'].includes(l.status) && Number(l.sisa || 0) > 0)
    .map(l => ({ ...l, pendingTransfer: pendingLoanIds.has(l.id) }));
};

// Ringkasan untuk daftar pilih warga.
export const countUnpaidIuranMonths = (args, currentMonth) => {
  const items = buildAdminIuranItems(args);
  const months = new Set();
  items.forEach(item => item.unpaid.filter(m => m <= currentMonth).forEach(m => months.add(m)));
  return months.size;
};

export const filterWargaOptions = ({ wargaList = [], familyGroups = [], query = '', scope = 'kepala', dawis = '' }) => {
  const q = String(query || '').trim().toLowerCase();
  return (wargaList || [])
    // "Semua warga" juga memuat penabung-saja & akun admin-saja (untuk tabungan/angsuran).
    .filter(w => w && w.aktif !== false && (isWargaRole(w) || scope !== 'kepala'))
    .filter(w => scope !== 'kepala' || isKepalaOrStandalone(w, familyGroups))
    .filter(w => {
      if (!dawis) return true;
      const effective = getEffectiveDawis(w, familyGroups, wargaList) || '';
      return dawis === 'none' ? !effective : effective === dawis;
    })
    .filter(w => !q || [w.nama, w.hp, w.no_rumah, w.alamat, w.nik].some(v => String(v || '').toLowerCase().includes(q)))
    .sort((a, b) => String(a.nama || '').localeCompare(String(b.nama || '')));
};

// Susun item RPC dari isi form.
export const buildAdminMultiItems = ({
  iuranItems = [], selection = {}, savings = {}, savingTargets = [], goals = [],
  familySavings = '', loans = [], loanPayments = {}, loanFees = {}, other = {},
}) => {
  const items = [];
  iuranItems.forEach(item => {
    const months = [...new Set(selection[item.selectionKey] || [])].filter(m => item.unpaid.includes(m)).sort();
    if (!months.length) return;
    const slotSuffix = item.arisan?.slots > 1 ? ` - ${item.arisan.slots} slot` : '';
    items.push({
      jenis: 'iuran',
      label: (item.scope === 'anggota' ? `${item.nama} - ${item.target_nama}` : item.nama) + slotSuffix,
      nominal: item.nom * months.length,
      meta: {
        dana: item.fund_id, bulan: months, jenis_id: item.id, target_warga_id: item.target_warga_id,
        ...(item.arisan ? {
          arisan_id: item.arisan.arisan_id,
          arisan_nama: item.arisan.arisan_nama,
          round_no: item.arisan.round_no,
          slots: item.arisan.slots,
          nominal_per_slot: item.arisan.nominal_per_slot,
        } : {}),
      },
    });
  });
  savingTargets.forEach(target => {
    const nominal = parseNominal(savings[target.id]);
    if (nominal > 0) items.push({ jenis: 'simpanan', label: `Setoran Tabungan Pribadi (${target.nama})`, nominal, meta: { target_warga_id: target.id } });
  });
  const familyNominal = parseNominal(familySavings);
  if (familyNominal > 0) items.push({ jenis: 'tabungan_keluarga', label: 'Setoran Kas Keluarga', nominal: familyNominal, meta: {} });
  goals.forEach(goal => {
    const nominal = parseNominal(savings[goal.id]);
    if (nominal > 0) items.push({ jenis: 'simpanan_goal', label: `Setoran Kantong: ${goal.nama}`, nominal, meta: { goal_id: goal.id } });
  });
  loans.forEach(loan => {
    if (loan.pendingTransfer) return;
    const sisa = Number(loan.sisa) || 0;
    const nominal = Math.min(parseNominal(loanPayments[loan.id]), sisa);
    if (nominal <= 0) return;
    items.push({ jenis: 'angsuran', label: `Angsuran: ${loan.tujuan || 'Pinjaman'}`, nominal, meta: { loan_id: loan.id } });
    // Bunga jatuh tempo ikut ditagih bersama pokok (0 untuk pinjaman tanpa bunga).
    const bunga = bungaJatuhTempo(loan, nominal);
    if (bunga > 0) items.push({ jenis: 'bunga', label: `Bunga: ${loan.tujuan || 'Pinjaman'}`, nominal: bunga, meta: { loan_id: loan.id } });
    const fee = Number(loanFees[loan.id]) || 0;
    if (nominal >= sisa && fee > 0) {
      items.push({ jenis: 'biaya_admin', label: 'Biaya Admin Pelunasan', nominal: fee, meta: { loan_id: loan.id } });
    }
  });
  const otherNominal = parseNominal(other.nominal);
  if (otherNominal > 0) {
    const ket = String(other.keterangan || '').trim();
    items.push({ jenis: 'lain_lain', label: ket || (other.donasi ? 'Donasi' : 'Penerimaan lain-lain'), nominal: otherNominal, meta: { donasi: !!other.donasi } });
  }
  return items;
};

export const validateAdminMultiItems = (items = [], { wargaId, date, method } = {}) => {
  const errors = [];
  if (!wargaId) errors.push('Pilih warga dulu.');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(date || ''))) errors.push('Tanggal tidak valid.');
  if (!['cash', 'transfer'].includes(method)) errors.push('Metode pembayaran tidak valid.');
  if (!Array.isArray(items) || items.length === 0) errors.push('Isi minimal satu setoran.');
  else if (items.length > 100) errors.push('Jumlah item terlalu banyak.');
  (items || []).forEach((item, index) => {
    const n = index + 1;
    if (!ADMIN_MULTI_PAYMENT_ITEM_TYPES.has(item?.jenis)) errors.push(`Jenis item ke-${n} tidak didukung.`);
    if (!Number.isFinite(Number(item?.nominal)) || Number(item?.nominal) <= 0) errors.push(`Nominal item ke-${n} tidak valid.`);
    if (item?.jenis === 'iuran' && (!item.meta?.dana || !(item.meta?.bulan || []).length)) errors.push(`Iuran item ke-${n} belum lengkap.`);
    if (['angsuran', 'biaya_admin', 'bunga'].includes(item?.jenis) && !item.meta?.loan_id) errors.push(`Pinjaman item ke-${n} tidak valid.`);
    if (item?.jenis === 'biaya_admin' && !(items || []).some(p => p?.jenis === 'angsuran' && p.meta?.loan_id === item.meta?.loan_id)) {
      errors.push('Biaya admin harus bersama angsuran pelunasan.');
    }
  });
  return { valid: errors.length === 0, errors };
};

export const sumItems = (items = []) => items.reduce((sum, item) => sum + (Number(item?.nominal) || 0), 0);

// Mode koordinator: iuran tidak lewat SQL 17, tapi masuk Kas Dawis (store.addDawisCollectionItems).
// Satu item iuran dipecah per bulan, bentuknya sama dengan baris form Input Iuran lama.
export const buildDawisIuranRows = (items = [], { wargaId = '', date = '', method = 'cash', proof = '', monthLabel = m => m } = {}) => {
  const rows = [];
  items.filter(item => item?.jenis === 'iuran').forEach(item => {
    const months = item.meta?.bulan || [];
    if (!months.length) return;
    const perMonth = Math.round((Number(item.nominal) || 0) / months.length);
    const meta = item.meta || {};
    months.forEach(bulan => rows.push({
      itemType: 'iuran',
      dana: meta.dana,
      jenis_iuran_id: meta.jenis_id || meta.dana,
      jumlah: perMonth,
      ket: `Iuran ${item.label} ${monthLabel(bulan)}`,
      tgl: date,
      warga_id: meta.target_warga_id || wargaId,
      bulan,
      bukti: proof || '',
      metode: method,
      arisan_id: meta.arisan_id || null,
      arisan_nama: meta.arisan_nama || '',
      round_no: meta.round_no || null,
      metadata: meta.arisan_id ? {
        arisan: {
          arisan_id: meta.arisan_id, arisan_nama: meta.arisan_nama || '', round_no: meta.round_no || null,
          fund_id: meta.dana, slots: meta.slots || 1, nominal_per_slot: meta.nominal_per_slot || perMonth,
        },
      } : null,
    }));
  });
  return rows;
};
