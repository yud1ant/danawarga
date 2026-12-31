// ── Format helpers ─────────────────────────────────────────────
export const fmt = (n) => (n < 0 ? '-' : '') + 'Rp ' + Math.round(Math.abs(n || 0)).toLocaleString('id-ID');
export const fmtNum = (n) => (n < 0 ? '-' : '') + Math.round(Math.abs(n || 0)).toLocaleString('id-ID');

export const resolveIuranNominal = (warga = {}, jenisIuran = {}) => {
  const raw = warga?.iuran?.[jenisIuran.id]?.nominal;
  const wargaNominal = Number(raw);
  if (Number.isFinite(wargaNominal) && wargaNominal > 0) return wargaNominal;

  const defaultNominal = Number(jenisIuran?.nominal_default ?? jenisIuran?.nominal ?? 0);
  return Number.isFinite(defaultNominal) && defaultNominal > 0 ? defaultNominal : 0;
};

export const getArisanParticipantSlots = (participant = {}) => {
  const slots = Math.floor(Number(participant?.slots || 1));
  return Number.isFinite(slots) && slots > 0 ? slots : 1;
};

export const getArisanAcceptedParticipants = (arisan = {}) => (
  (arisan?.participants || []).filter(p => p?.status === 'ACCEPTED')
);

export const getArisanTotalSlots = (arisan = {}) => (
  getArisanAcceptedParticipants(arisan).reduce((sum, p) => sum + getArisanParticipantSlots(p), 0)
);

export const getArisanWinnersPerDraw = (arisan = {}) => {
  const count = Math.floor(Number(arisan?.winners_per_draw || arisan?.jumlah_pemenang || 1));
  return Number.isFinite(count) && count > 0 ? count : 1;
};

export const getArisanTargetPot = (arisan = {}) => (
  getArisanTotalSlots(arisan) * Number(arisan?.nominal || 0)
);

export const getArisanPayoutDue = (arisan = {}) => {
  const winners = getArisanWinnersPerDraw(arisan);
  return winners > 0 ? Math.round(getArisanTargetPot(arisan) / winners) : 0;
};

export const getArisanRoundNo = (arisan = {}) => Math.max(1, Number(arisan?.current_round || arisan?.round_no || 1) || 1);

export const getArisanRoundHistory = (arisan = {}, roundNo = getArisanRoundNo(arisan)) => (
  (arisan?.history || []).filter(h => h && Number(h.round_no || 1) === roundNo)
);

export const getArisanHistoryMonth = (item = {}) => (
  item?.bulan || item?.month || item?.periode || item?.date?.slice?.(0, 7) || item?.created_at?.slice?.(0, 7) || ''
);

export const getArisanMonthlyDrawHistory = (arisan = {}, month = '', roundNo = getArisanRoundNo(arisan)) => (
  getArisanRoundHistory(arisan, roundNo).filter(h => {
    const isDraw = !h?.source || h.source === 'draw';
    if (!isDraw) return false;
    return !month || getArisanHistoryMonth(h) === month;
  })
);

export const getArisanWinCount = (arisan = {}, wargaId = '', roundNo = getArisanRoundNo(arisan)) => (
  getArisanRoundHistory(arisan, roundNo).filter(h => h?.winner_id === wargaId).length
);

export const getArisanRemainingSlots = (arisan = {}, participant = {}, roundNo = getArisanRoundNo(arisan)) => (
  Math.max(0, getArisanParticipantSlots(participant) - getArisanWinCount(arisan, participant?.warga_id, roundNo))
);

export const getArisanParticipantSlotTickets = (participant = {}, usedSlots = 0, roundNo = 1) => {
  const wargaId = String(participant?.warga_id || '');
  if (!wargaId || participant?.status !== 'ACCEPTED') return [];
  const totalSlots = getArisanParticipantSlots(participant);
  const used = Math.min(totalSlots, Math.max(0, Math.floor(Number(usedSlots) || 0)));
  return Array.from({ length: totalSlots - used }, (_, index) => {
    const slotNo = used + index + 1;
    return {
      ...participant,
      slot_no: slotNo,
      total_slots: totalSlots,
      ticket_id: `${wargaId}:R${roundNo}:S${slotNo}`,
    };
  });
};

export const getArisanDrawTickets = (
  arisan = {},
  month = '',
  roundNo = getArisanRoundNo(arisan),
  skippedWargaIds = [],
) => {
  const roundHistory = getArisanRoundHistory(arisan, roundNo);
  const alreadyWonThisMonth = new Set(
    getArisanMonthlyDrawHistory(arisan, month, roundNo).map(item => item?.winner_id).filter(Boolean),
  );
  const skipped = new Set((skippedWargaIds || []).filter(Boolean));
  const winCountByWarga = roundHistory.reduce((counts, item) => {
    if (item?.winner_id) counts[item.winner_id] = (counts[item.winner_id] || 0) + 1;
    return counts;
  }, {});

  return getArisanAcceptedParticipants(arisan).flatMap(participant => {
    if (alreadyWonThisMonth.has(participant.warga_id) || skipped.has(participant.warga_id)) return [];
    return getArisanParticipantSlotTickets(participant, winCountByWarga[participant.warga_id] || 0, roundNo);
  });
};

export const getArisanParticipantDue = (arisan = {}, wargaId = '') => {
  const participant = (arisan?.participants || []).find(p => p?.warga_id === wargaId && p?.status === 'ACCEPTED');
  if (!participant) return 0;
  const nominal = Number(arisan?.nominal || 0);
  return Math.max(0, nominal * getArisanParticipantSlots(participant));
};

export const getWargaFamilyScope = (warga = {}, familyGroups = []) => {
  const family = (familyGroups || []).find(f =>
    (f.anggota || []).some(a => a.id === warga.id && a.status !== 'inactive')
  );

  if (!family) return 'standalone';
  return family.admin_id === warga.id ? 'kepala' : 'anggota';
};

export const getEffectiveDawis = (warga = {}, familyGroups = [], wargaList = []) => {
  const family = (familyGroups || []).find(f =>
    (f.anggota || []).some(a => a.id === warga.id && a.status !== 'inactive')
  );

  if (!family || family.admin_id === warga.id) return warga?.dawis || '';

  const kepala = (wargaList || []).find(w => w.id === family.admin_id);
  return kepala?.dawis || warga?.dawis || '';
};

export const findUserWarga = (user = {}, wargaList = [], activeCommunityId = '') => (
  (wargaList || []).find(w => {
    if (!w) return false;
    const sameTenant = !activeCommunityId || !w.tenant_id || w.tenant_id === activeCommunityId;
    if (!sameTenant) return false;
    return (
      (user?.warga_id && w.id === user.warga_id) ||
      (user?.id && w.id === user.id) ||
      (user?.account_id && w.account_id === user.account_id) ||
      (user?.hp && w.hp === user.hp)
    );
  }) || null
);

export const getUserEffectiveDawis = (user = {}, wargaList = [], familyGroups = [], activeCommunityId = '') => {
  const currentWarga = findUserWarga(user, wargaList, activeCommunityId);
  return getEffectiveDawis(currentWarga || user || {}, familyGroups, wargaList) || user?.dawis || '';
};

export const isIuranApplicableToWarga = (warga = {}, jenisIuran = {}, familyGroups = []) => {
  const scope = getWargaFamilyScope(warga, familyGroups);
  if (scope === 'anggota') return jenisIuran?.berlaku_anggota === true;
  return jenisIuran?.berlaku_kk !== false;
};

export const isIuranActiveForWarga = (warga = {}, jenisIuran = {}, familyGroups = []) => {
  if (!isIuranApplicableToWarga(warga, jenisIuran, familyGroups)) return false;
  return warga?.iuran?.[jenisIuran.id]?.aktif !== false;
};

// ── Bulan mulai ditagih iuran per warga (ANALISIS-MULAI-IURAN-PER-WARGA-2026-12-12.md) ──
// Disimpan di warga.iuran._mulai ('YYYY-MM'); kosong = ikut bulan mulai komunitas.
export const IURAN_MULAI_KEY = '_mulai';
const isMonthStr = (value) => /^\d{4}-(0[1-9]|1[0-2])$/.test(String(value || ''));

export const getWargaIuranMulai = (warga = {}) => {
  const value = warga?.iuran?.[IURAN_MULAI_KEY];
  return isMonthStr(value) ? value : '';
};

// Bulan mulai per jenis iuran (ANALISIS-MULAI-IURAN-PER-JENIS-2026-12-19.md):
// disimpan di warga.iuran[idJenis].mulai ('YYYY-MM'); kosong = ikut mulai warga.
export const getJenisIuranMulai = (warga = {}, jenis = null) => {
  if (!jenis?.id) return '';
  const value = warga?.iuran?.[jenis.id]?.mulai;
  return isMonthStr(value) ? value : '';
};

// Tunggakan dari buku lama, per jenis iuran: bulan sebelum mulai ditagih yang belum dibayar.
// Disimpan di warga.iuran[idJenis].lama (['YYYY-MM']); kosong = tidak ada.
export const getTunggakanLama = (warga = {}, jenis = null) => {
  const value = jenis?.id ? warga?.iuran?.[jenis.id]?.lama : null;
  return Array.isArray(value) ? value.filter(isMonthStr) : [];
};

// Bulan pertama warga ditagih: yang paling akhir antara mulai komunitas, mulai warga,
// dan (bila jenis iuran diberikan) mulai jenis iuran itu. Hanya bisa memundurkan awal tagih.
export const getIuranStartMonth = (warga = {}, settings = {}, jenis = null) => {
  const komunitas = isMonthStr(settings?.iuran_mulai) ? settings.iuran_mulai : '2025-01';
  return [getWargaIuranMulai(warga), getJenisIuranMulai(warga, jenis)]
    .filter(Boolean)
    .reduce((latest, month) => (month > latest ? month : latest), komunitas);
};

export const isIuranMonthBilled = (warga = {}, settings = {}, month = '', jenis = null) => (
  !month || String(month) >= getIuranStartMonth(warga, settings, jenis) || getTunggakanLama(warga, jenis).includes(String(month))
);

// Bulan paling awal yang mungkin ditagih: mulai komunitas, atau tunggakan buku lama yang lebih tua.
export const getBulanAwalTagihan = (settings = {}, wargaList = []) => (wargaList || []).reduce((awal, warga) => (
  Object.keys(warga?.iuran || {}).reduce((min, id) => getTunggakanLama(warga, { id }).reduce((a, m) => (m < a ? m : a), min), awal)
), isMonthStr(settings?.iuran_mulai) ? settings.iuran_mulai : '2025-01');

// ── SINOMAN integration ──
export const findSinomanCustomField = (settings = {}) => {
  const fields = settings?.custom_fields || [];
  return fields.find(f => /sinoman/i.test(f?.label || '')) || null;
};

export const getSinomanFamilyAllocations = (warga = {}, jenisIuran = {}, familyGroups = [], wargaList = [], settings = {}) => {
  const si = settings?.sinoman_integration;
  if (!si?.enabled || si?.iuran_id !== jenisIuran?.fund_id) return null;
  if (!si?.per_family_member && !si?.require_sinoman_member_no) return null;

  const sinomanField = findSinomanCustomField(settings);
  if (!sinomanField) return null;

  const wargaGroup = (familyGroups || []).find(f =>
    (f.anggota || []).some(a => a.id === warga.id && a.status !== 'inactive')
  );
  if (!wargaGroup) {
    const noSinoman = warga?.custom_values?.[sinomanField.id]?.toString().trim();
    if (!noSinoman && si?.require_sinoman_member_no) return null;
    return {
      totalNominal: 0,
      memberCount: 0,
      sinomanFieldId: sinomanField.id,
      allocations: [],
    };
  }

  const anggotaIds = (wargaGroup.anggota || [])
    .filter(a => a.status !== 'inactive')
    .map(a => a.id);
  const familyMembers = (wargaList || []).filter(w => anggotaIds.includes(w.id));

  const perNominal = Number(resolveIuranNominal(warga, jenisIuran));
  if (!perNominal || perNominal <= 0) return null;

  const allocations = [];
  let sinomanMemberCount = 0;

  for (const member of familyMembers) {
    const noSinoman = member?.custom_values?.[sinomanField.id]?.toString()?.trim();
    if (noSinoman) {
      sinomanMemberCount++;
      allocations.push({
        warga_id: member.id,
        nama: member.nama || '',
        no_anggota_sinoman: noSinoman,
        nomor_anggota_sinoman: noSinoman,
        amount: perNominal,
      });
    }
  }

  if (si?.require_sinoman_member_no && sinomanMemberCount === 0) return null;
  if (sinomanMemberCount === 0 && si?.per_family_member) return {
    totalNominal: 0,
    memberCount: 0,
    sinomanFieldId: sinomanField.id,
    allocations: [],
  };

  return {
    totalNominal: sinomanMemberCount > 0 ? perNominal * sinomanMemberCount : perNominal,
    memberCount: sinomanMemberCount,
    perMemberNominal: perNominal,
    sinomanFieldId: sinomanField.id,
    allocations,
  };
};

export const fmtDate = (d) => {
  if (!d) return '-';
  const [y, m, day] = d.split('-');
  const mn = ['Jan','Feb','Mar','Apr','Mei','Jun','Jul','Ags','Sep','Okt','Nov','Des'];
  return parseInt(day) + ' ' + mn[parseInt(m) - 1] + ' ' + y;
};

// Waktu WIB dari timestamp (created_at). Hasil: { date: 'YYYY-MM-DD', time: '14.32' } atau null.
export const toWibParts = (iso) => {
  if (!iso) return null;
  const t = new Date(iso);
  if (Number.isNaN(t.getTime())) return null;
  const w = new Date(t.getTime() + 7 * 60 * 60 * 1000); // WIB = UTC+7, tanpa DST
  const pad = (n) => String(n).padStart(2, '0');
  return {
    date: `${w.getUTCFullYear()}-${pad(w.getUTCMonth() + 1)}-${pad(w.getUTCDate())}`,
    time: `${pad(w.getUTCHours())}.${pad(w.getUTCMinutes())}`,
  };
};

// Baris tanggal + jam untuk rincian transaksi. `recorded` hanya diisi bila hari dicatat
// berbeda dengan tanggal transaksi (input mundur / data lama).
export const fmtTxnWhen = (tanggal, createdAt) => {
  const wib = toWibParts(createdAt);
  const day = String(tanggal || '').slice(0, 10);
  if (!wib) return { main: fmtDate(day), recorded: '' };
  if (!day || day === wib.date) return { main: `${fmtDate(wib.date)}, ${wib.time} WIB`, recorded: '' };
  return { main: fmtDate(day), recorded: `${fmtDate(wib.date)}, ${wib.time} WIB` };
};

export const fmtDateLong = (d) => {
  if (!d) return '-';
  const [y, m, day] = d.split('-');
  const mn = ['Januari','Februari','Maret','April','Mei','Juni','Juli','Agustus','September','Oktober','November','Desember'];
  return parseInt(day) + ' ' + mn[parseInt(m) - 1] + ' ' + y;
};

export const fmtMonth = (ym) => {
  if (!ym) return '-';
  const [y, m] = ym.split('-');
  const mn = ['Jan','Feb','Mar','Apr','Mei','Jun','Jul','Ags','Sep','Okt','Nov','Des'];
  return mn[parseInt(m) - 1] + ' ' + y;
};

// ── Date helpers ───────────────────────────────────────────────
export const localDateStr = (date = new Date()) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

export const todayStr = () => localDateStr(new Date());

// Bulan menurut jam HP. toISOString() memakai jam dunia, jadi tanggal 1 dini hari masih terbaca bulan lalu.
export const bulanIniStr = () => todayStr().slice(0, 7);

export const getBirthdayValue = (warga = {}) => (
  warga.tanggal_lahir ||
  warga.tgl_lahir ||
  warga.birth_date ||
  warga.custom_values?.tanggal_lahir ||
  warga.custom_values?.tgl_lahir ||
  warga.custom_values?.birth_date ||
  ''
);

export const isBirthdayToday = (warga = {}, date = new Date()) => {
  const value = getBirthdayValue(warga);
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [, month, day] = value.split('-');
  return month === String(date.getMonth() + 1).padStart(2, '0') &&
    day === String(date.getDate()).padStart(2, '0');
};

export const addMonths = (ds, n) => {
  const d = new Date(ds + 'T00:00:00');
  d.setMonth(d.getMonth() + n);
  return d.toISOString().slice(0, 10);
};

export const genMonths = (start) => {
  if (!start) return [];
  const months = [];
  const now = new Date();
  const endY = now.getFullYear();
  const [sy, sm] = start.split('-').map(Number);
  let y = sy, m = sm;
  while (y < endY || (y === endY && m <= 12)) {
    months.push(`${y}-${String(m).padStart(2, '0')}`);
    m++; if (m > 12) { m = 1; y++; }
  }
  return months.reverse();
};

export const genMonthsForYear = (start, year) => {
  const targetYear = Number(year);
  if (!Number.isInteger(targetYear)) return [];

  const normalizedStart = /^\d{4}-\d{2}$/.test(String(start || '')) ? String(start) : '';
  return Array.from({ length: 12 }, (_, index) => (
    `${targetYear}-${String(index + 1).padStart(2, '0')}`
  ))
    .filter(month => !normalizedStart || month >= normalizedStart)
    .reverse();
};

// ── ID generator ───────────────────────────────────────────────
export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

// Tanda batch setoran gabungan admin ([AMP:...]) hanya untuk database (cegah dobel), tidak perlu tampil.
export const stripBatchMarker = (text = '') => String(text || '').replace(/\s*\[(?:AMP|TR):[^\]]*\]/gi, '').replace(/\s+/g, ' ').trim();

export const normalizeTxnMetadata = (metadata) => {
  if (Array.isArray(metadata)) {
    return metadata.reduce((merged, entry) => (
      entry && typeof entry === 'object' && !Array.isArray(entry)
        ? { ...merged, ...entry }
        : merged
    ), {});
  }
  return metadata && typeof metadata === 'object' ? metadata : {};
};

// ── LocalStorage helper ────────────────────────────────────────
// Data milik satu komunitas disimpan per komunitas: dw_<komunitas>_<kunci>.
// Kunci di luar daftar ini dipakai bersama semua komunitas (preferensi HP, dll.).
export const LS_ISOLATED_KEYS = ['settings', 'funds', 'txns', 'loans', 'payments', 'warga', 'arisans', 'withdrawals', 'transfer_reports', 'dawis_collections', 'kataWarga', 'kataSaya', 'nomorPenting', 'adminNotifs', 'broadcasts', 'pollingList', 'familyGroups', 'inventaris', 'galleryAlbums', 'archives', 'barangWarga', 'broadcast_dismissals', 'loan_unlocks'];

// Dulu dua kunci ini tersimpan bersama untuk semua komunitas (dw_broadcast_dismissals,
// dw_loan_unlocks), jadi bisa berisi data komunitas lain. Salinan bersama itu dibuang.
export const dropLegacySharedCacheKeys = () => {
  try {
    localStorage.removeItem('dw_broadcast_dismissals');
    localStorage.removeItem('dw_loan_unlocks');
  } catch { /* abaikan */ }
};

export const ls = {
  g: (k, d) => { 
    try { 
      const activeId = localStorage.getItem('dw_active_comm_id') || 'default';
      const isolated = LS_ISOLATED_KEYS;
      const key = isolated.includes(k) ? `dw_${activeId}_${k}` : `dw_${k}`;
      const v = localStorage.getItem(key); 
      return v ? JSON.parse(v) : d; 
    } catch { return d; } 
  },
  s: (k, v) => {
    let key = '';
    try {
      const activeId = localStorage.getItem('dw_active_comm_id') || 'default';
      const isolated = LS_ISOLATED_KEYS;
      key = isolated.includes(k) ? `dw_${activeId}_${k}` : `dw_${k}`;
      localStorage.setItem(key, JSON.stringify(v));
    } catch (error) {
      // localStorage quota/access errors should not break app state updates.
      // Tapi jangan biarkan versi LAMA tertinggal: cache basi (mis. txns lama + funds
      // baru) bisa menampilkan angka yang tidak konsisten saat aplikasi dibuka.
      // Lebih aman kosong (menunggu cloud) daripada basi.
      console.warn(`[Cache] Gagal menyimpan "${key || k}" ke localStorage:`, error?.name || error);
      if (key) {
        try { localStorage.removeItem(key); } catch { /* abaikan */ }
      }
    }
  },
  r: (k) => { 
    try { 
      const activeId = localStorage.getItem('dw_active_comm_id') || 'default';
      const isolated = LS_ISOLATED_KEYS;
      const key = isolated.includes(k) ? `dw_${activeId}_${k}` : `dw_${k}`;
      localStorage.removeItem(key); 
    } catch {
      // Removing cache is best-effort only.
    } 
  },
};

// ── Build initial funds from settings ─────────────────────────
export const buildFundsFromSettings = (settings, savedFunds = null) => {
  const ji = settings?.jenis_iuran || [];
  const base = [
    { id: 'SP', nama: 'Dana Simpan Pinjam', saldo: 0 },
    { id: 'LL', nama: 'Dana Lain-Lain', saldo: 0 },
    { id: 'DONASI', nama: 'Dana Donasi Warga', saldo: 0 },
  ];
  if (settings?.admin_fee_aktif) base.push({ id: 'JASA_ADMIN', nama: 'Jasa Admin', saldo: 0 });
  // Bunga pinjaman (SQL 34): dompet pendapatan bunga hanya bila fitur bunga dinyalakan.
  if (settings?.bunga_aktif === true && Number(settings?.bunga_persen) > 0) base.push({ id: 'BUNGA', nama: 'Pendapatan Bunga', saldo: 0 });
  ji.forEach(j => { if (!base.find(f => f.id === j.fund_id)) base.push({ id: j.fund_id, nama: 'Dana ' + j.nama, saldo: 0 }); });

  if (!savedFunds) return base;
  // Simpan SEMUA dompet tersimpan (termasuk dompet tambahan buatan admin & dompet arisan),
  // lalu tambahkan dompet bawaan/iuran yang belum ada. Sama dengan perilaku saat memuat dari
  // server (mergeFinancialFundDefaults). Dulu dompet yang tidak dirujuk iuran dibuang dari
  // daftar lokal sampai data dimuat ulang. Fungsi ini tidak mengubah saldo.
  const kept = [...savedFunds];
  const keptIds = new Set(kept.map(f => f.id));
  base.forEach(f => { if (!keptIds.has(f.id)) kept.push(f); });
  return kept;
};

export const mergeFundSettingsWithoutSaldo = (editedFunds = [], currentFunds = []) => {
  const currentSaldoById = new Map(
    (currentFunds || []).map(fund => [fund?.id, Number(fund?.saldo) || 0])
  );

  return (editedFunds || []).map(fund => ({
    ...fund,
    saldo: currentSaldoById.has(fund?.id) ? currentSaldoById.get(fund.id) : 0,
  }));
};

export const deriveSpFundSaldo = (txns = [], fallbackSaldo = 0) => {
  const balanceTxns = (txns || []).filter(t => {
    if (t.dana !== 'SP' || t.jenis_txn === 'ANGSURAN') return false;
    const isLoanDisbursement = t.jenis_txn === 'PENGELUARAN'
      && String(t.keterangan || '').toLowerCase().includes('pencairan pinjaman');
    return !isLoanDisbursement;
  });
  if (balanceTxns.length === 0) return Number(fallbackSaldo) || 0;

  return balanceTxns.reduce((total, t) => {
    const amount = Number(t.jumlah) || 0;
    const keluar = t.jenis === 'KELUAR';
    return total + (keluar ? -amount : amount);
  }, 0);
};

export const deriveFundsWithLedgerSaldo = (funds = [], txns = []) => (
  (funds || []).map(f => (
    f.id === 'SP' ? { ...f, saldo: deriveSpFundSaldo(txns, f.saldo) } : f
  ))
);

export const capCadanganByKasEfektif = (targetCadangan = 0, kasEfektif = 0) => (
  Math.min(
    Math.max(0, Number(targetCadangan) || 0),
    Math.max(0, Number(kasEfektif) || 0),
  )
);

export const sumLoanCapacityByFund = (loanCapacityByFund = {}) => (
  Object.values(loanCapacityByFund || {}).reduce(
    (total, amount) => total + Math.max(0, Number(amount) || 0),
    0,
  )
);

// ── Compute financials ─────────────────────────────────────────
export const filterFinanceFunds = (funds = [], settings = {}, txns = [], arisans = [], loans = []) => {
  const normalizeName = (value) => String(value || '').trim().toLowerCase().replace(/\s+/g, ' ');
  const jenisIuran = settings?.jenis_iuran || [];
  const settingsFundIds = new Set(jenisIuran.map(j => j?.fund_id).filter(Boolean));
  const activeArisanIds = new Set((arisans || []).map(a => a?.id).filter(Boolean));
  const activeArisanFundIds = new Set(
    (arisans || [])
      .flatMap(a => [a?.fund_id, a?.id ? `FUND-${a.id}` : ''])
      .filter(Boolean)
  );
  const hasSpLoans = (loans || []).length > 0;
  const txnsByFund = (txns || []).reduce((acc, t) => {
    if (!t?.dana) return acc;
    acc[t.dana] = (acc[t.dana] || 0) + 1;
    return acc;
  }, {});
  const fundsByName = (funds || []).reduce((acc, fund) => {
    const key = normalizeName(fund?.nama);
    if (!key) return acc;
    if (!acc[key]) acc[key] = [];
    acc[key].push(fund);
    return acc;
  }, {});

  return (funds || []).filter(fund => {
    const key = normalizeName(fund?.nama);
    const hasTransactions = (txnsByFund[fund.id] || 0) > 0;
    const usedInSettings = settingsFundIds.has(fund.id);
    const linkedArisanId = fund?.arisan_id || jenisIuran.find(j => j?.fund_id === fund.id)?.arisan_id || '';
    const linkedToActiveArisan = activeArisanFundIds.has(fund.id) || (linkedArisanId && activeArisanIds.has(linkedArisanId));
    const isArisanLike = fund?.is_arisan === true
      || String(fund?.id || '').startsWith('FUND-')
      || /^arisan\b/i.test(String(fund?.nama || '').trim())
      || /^dana\s+arisan\b/i.test(String(fund?.nama || '').trim())
      || jenisIuran.some(j => j?.fund_id === fund.id && (j?.is_arisan === true || j?.arisan_id));
    const isZeroBalance = Math.round(Math.abs(Number(fund?.saldo) || 0)) === 0;
    const isArchivedFund = String(fund?.nama || '').trim().toLowerCase().startsWith('arsip -');
    const duplicatePeers = (fundsByName[key] || []).filter(peer => peer.id !== fund.id);
    const hasActiveDuplicatePeer = duplicatePeers.some(peer => (
      settingsFundIds.has(peer.id) || (txnsByFund[peer.id] || 0) > 0
    ));

    if (fund.id === 'SP' && settings?.sp_aktif === false && !hasTransactions && !hasSpLoans) return false;
    if (isArchivedFund && !usedInSettings) return false;
    if (isArisanLike && isZeroBalance && !hasTransactions && !linkedToActiveArisan) return false;
    if (hasActiveDuplicatePeer && !hasTransactions && !usedInSettings) return false;
    return true;
  });
};

export const computeFin = (funds, loans, settings, txns, withdrawals, arisans = []) => {
  try {
    const effectiveFunds = filterFinanceFunds(deriveFundsWithLedgerSaldo(funds, txns), settings, txns, arisans, loans);
    const totalKas = effectiveFunds.reduce((s, f) => s + f.saldo, 0);
    const spAktif = settings?.sp_aktif !== false;
    
    // New Liquidity Logic: Calculate lendable pool based on per-fund settings
    let totalLendablePool = 0;
    let totalReservedAmount = 0;
    const cadanganByFund = {};

    effectiveFunds.forEach(f => {
      const isArisan = f.id.startsWith('FUND-');
      const canLend = f.bisa_dipinjam !== false && !isArisan;
      const resPercent = f.persen_cadangan || 0;
      const reserved = (resPercent / 100) * f.saldo;
      
      if (canLend) {
        totalLendablePool += (f.saldo - reserved);
        totalReservedAmount += reserved;
        cadanganByFund[f.id] = reserved;
      } else {
        // If can't lend, entire balance is effectively 'reserved' from the loan pool
        totalReservedAmount += f.saldo;
        cadanganByFund[f.id] = f.saldo;
      }
    });

    const activeLoans = (loans || []).filter(l => ['AKTIF', 'TERLAMBAT', 'DISETUJUI'].includes(l.status));
    const fundIds = effectiveFunds.map(f => f.id);
    const piutangByFund = activeLoans.reduce((acc, loan) => {
      const sisa = Number(loan.sisa) || 0;
      const proporsi = loan.proporsi && typeof loan.proporsi === 'object' ? loan.proporsi : null;
      const proporsiTotal = proporsi
        ? fundIds.reduce((sum, id) => sum + (Number(proporsi[id]) || 0), 0)
        : 0;

      if (proporsiTotal > 0) {
        fundIds.forEach(id => {
          const share = (Number(proporsi[id]) || 0) / proporsiTotal;
          acc[id] = (acc[id] || 0) + (sisa * share);
        });
      } else {
        acc.SP = (acc.SP || 0) + sisa;
      }

      return acc;
    }, {});
    const totalPiutang = activeLoans.reduce((s, l) => s + l.sisa, 0);
    const kasPhysical = totalKas - totalPiutang;
    const targetCadanganByFund = { ...cadanganByFund };
    const cadanganAktualByFund = effectiveFunds.reduce((acc, fund) => {
      const kasEfektifFund = (Number(fund.saldo) || 0) - (piutangByFund[fund.id] || 0);
      acc[fund.id] = capCadanganByKasEfektif(targetCadanganByFund[fund.id], kasEfektifFund);
      return acc;
    }, {});
    const cadanganAktual = Object.values(cadanganAktualByFund).reduce((sum, amount) => sum + amount, 0);

    // Short-term savings reservation (must be available for withdrawal anytime)
    const allWargaIds = [...new Set((txns || []).filter(t => t.jenis_txn === 'SIMPANAN' && t.jenis_simpanan === 'jangka_pendek').map(t => t.warga_id))];
    const simpananJP = allWargaIds.reduce((total, wid) => {
      const jpMasuk = (txns || []).filter(t => t.dana === 'SP' && t.warga_id === wid && t.jenis_txn === 'SIMPANAN' && t.jenis_simpanan === 'jangka_pendek').reduce((s, t) => s + t.jumlah, 0);
      const totalTarik = (withdrawals || []).filter(w => w.warga_id === wid && w.status === 'APPROVED').reduce((s, w) => s + w.jumlah, 0);
      return total + Math.max(0, jpMasuk - totalTarik);
    }, 0);
    const reservasiJP = spAktif ? Math.max(0, simpananJP) : 0;
    const loanCapacityByFund = effectiveFunds.reduce((acc, f) => {
      const isArisan = f.id.startsWith('FUND-');
      const canLend = f.bisa_dipinjam !== false && !isArisan;
      const piutang = piutangByFund[f.id] || 0;
      const reserved = cadanganAktualByFund[f.id] || 0;
      const spReservation = f.id === 'SP' ? reservasiJP : 0;
      acc[f.id] = canLend ? Math.max(0, (f.saldo || 0) - piutang - reserved - spReservation) : 0;
      return acc;
    }, {});

    // Final available amount for new loans
    const danaArsedia = spAktif ? sumLoanCapacityByFund(loanCapacityByFund) : 0;
    
    return { 
      totalKas, 
      cadangan: cadanganAktual,
      targetCadangan: totalReservedAmount,
      targetCadanganByFund,
      cadanganByFund: cadanganAktualByFund,
      totalPiutang, 
      piutangByFund,
      loanCapacityByFund,
      kasPhysical, 
      danaArsedia, 
      activeLoans, 
      jumlahPeminjam: activeLoans.length, 
      reservasiJP,
      poolSaldo: totalLendablePool,
      funds: effectiveFunds
    };
  } catch (e) {
    console.error('computeFin error', e);
    return { totalKas: 0, spS: 0, cadangan: 0, cadanganByFund: {}, totalPiutang: 0, piutangByFund: {}, loanCapacityByFund: {}, kasPhysical: 0, danaArsedia: 0, activeLoans: [], jumlahPeminjam: 0, reservasiJP: 0, totalIuranSaldo: 0, poolSaldo: 0, baseCadangan: 0, funds: funds || [] };
  }
};

// ── Image helper ───────────────────────────────────────────────
export const compressImage = (file, maxW = 1000, maxH = 1000, quality = 0.7) => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        let width = img.width;
        let height = img.height;
        if (width > height && width > maxW) { height *= maxW / width; width = maxW; }
        else if (height > maxH) { width *= maxH / height; height = maxH; }
        canvas.width = width; canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.onerror = reject;
      img.src = e.target.result;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
};

/**
 * Resolves an image source from either a legacy Base64 string or a new Media Object.
 * 
 * @param {string|Object} data - The image data (Base64 string or Cloudinary object).
 * @param {'full'|'thumb'} [type='full'] - Whether to return the full image or a thumbnail.
 * @returns {string} - The URL or Base64 string to be used in src.
 */
export const resolveImageUrl = (data, type = 'full') => {
  if (!data) return '';
  
  let parsed = data;
  if (typeof data === 'string' && data.trim().startsWith('{')) {
    try {
      parsed = JSON.parse(data);
    } catch {
      parsed = data;
    }
  }

  if (typeof parsed === 'string') return parsed;
  if (type === 'thumb') return parsed.thumb_url || parsed.url || '';
  return parsed.url || '';
};

// Cek apakah biaya admin untuk SATU pinjaman tertentu sudah pernah dibayar.
// Wajib dicocokkan per pinjaman (loan_id), bukan per warga, supaya riwayat
// pinjaman lama tidak membuat biaya admin pinjaman baru jadi nol.
export const isLoanAdminFeePaid = (loan, payments = [], txns = []) => {
  const loanId = loan?.id;
  if (!loanId) return false;
  const paidViaPayment = (payments || []).some(p =>
    p?.loan_id === loanId && Number(p?.admin_fee_bayar || 0) > 0
  );
  if (paidViaPayment) return true;
  return (txns || []).some(t => {
    if (t?.dana !== 'JASA_ADMIN' || Number(t?.jumlah || 0) <= 0) return false;
    let meta = t?.metadata;
    if (typeof meta === 'string') {
      try { meta = JSON.parse(meta); } catch { meta = null; }
    }
    return t?.loan_id === loanId || meta?.payment?.loan_id === loanId;
  });
};
