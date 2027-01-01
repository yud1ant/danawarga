import { create } from 'zustand';
import { sync, loadFromSupabase, loadLoanDataFromSupabase, loadLightTablesFromSupabase, loadWargaFromSupabase, loadFinancialRows, dataPinjamanLengkap, subscribeToChanges, mapDawisCollectionRow, mapBroadcastDismissalRow, mapKataWargaRow, isGuardedTenant } from '../lib/supabaseSync';
import {
  ls,
  dropLegacySharedCacheKeys,
  buildFundsFromSettings,
  uid,
  todayStr,
  computeFin,
  fmt,
  deriveFundsWithLedgerSaldo,
  getArisanParticipantSlots,
  getArisanWinnersPerDraw,
  getArisanTargetPot,
  getArisanPayoutDue,
  getArisanHistoryMonth,
  getArisanDrawTickets,
  mergeFundSettingsWithoutSaldo,
} from '../utils';
import { INIT_SETTINGS, DEFAULT_JENIS_IURAN } from '../constants';
import { scheduleFinancialSnapshotComparison } from '../lib/financialSnapshotMonitor';
import { shouldDetectAutomaticTalangan } from '../lib/financialTransactions';
import {
  getSpWithdrawalLiquidity,
  getTalanganCapacityByFund,
  getTalanganOutstanding,
  getWithdrawalCapacity,
  getWithdrawalShortfall,
  getWithdrawalTalanganPlan,
  validateTalanganPlan,
} from '../lib/withdrawalLiquidity';
import { penarikanMenyangkut } from '../lib/bukuTabungan';
import { usernameOtomatis } from '../lib/wargaTanpaAplikasi';
import { cairkanPenarikan, cairkanPenarikanTalangan, lunasiTalanganSp } from '../lib/talanganRpc';
import { applyFinancialRealtimeEvent, mergeFinancialFundDefaults } from '../lib/financialRealtime';
import { canApplyFinancialSnapshot, financialServerError, financialSyncToken, isFinancialSnapshotSuperseded, markFinancialSnapshotApplied, observeFinancialChange, subscribeFinancialWrites, trackFinancialWrite } from '../lib/financialSyncState';
import { disburseLoan } from '../lib/loanDisbursementRpc';
import { simpanCaraCair } from '../lib/kasTunai';
import { kabariWarga } from '../lib/kabarWarga';
import { postAdminMultiPayment } from '../lib/adminMultiPaymentRpc';
import { getBatasCashPinjaman, wajibTransferPinjaman } from '../lib/batasCashPinjaman';
import { cekTargetUbahSkema } from '../lib/aturanPinjaman';
import { diffLoans, diffWithdrawals, loanAfterPayment } from '../lib/loanSyncDiff';
import { susunPinjamanLama } from '../lib/pinjamanLama';
import { susunArisanLama } from '../lib/arisanLama';
import { BUNGA_FUND_ID, BUNGA_FUND_NAMA, bungaJatuhTempo, bungaUntukEdit, bungaUntukPengajuan, isBungaAktif, punyaBunga } from '../lib/bungaPinjaman';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import { ambilDataBackup, hitungBaris, TIDAK_TERMASUK } from '../lib/backupLengkap';
import { laporanUntukCache } from '../lib/cacheLaporan';
import { PESAN_LAPORAN_BELUM_TERKIRIM, denganBatasWaktu, pasangLaporan } from '../lib/laporanTransfer';
import { changedColumns, pickChangedRows, pickRowPatches } from '../lib/changedRows';
import { insertKataWarga, insertKataSaya, updateKataSaya, fetchKataWargaTerbaru, fetchKataSaya, gabungBelumTerkirim } from '../lib/kataDb';
import { jumlahOrang, pesanPenuh } from '../lib/arisanView';

// Data pinjaman/penarikan dianggap basi setelah 15 menit tanpa dimuat ulang dari server.
const LOAN_DATA_MAX_AGE_MS = 15 * 60 * 1000;

const fundsFromFinancialSnapshot = (funds, settings, arisans = []) => mergeFinancialFundDefaults(funds, [
  ...buildFundsFromSettings(settings),
  ...arisans.map(a => ({ id: `FUND-${a.id}`, nama: `Arisan: ${a.nama}`, saldo: 0, is_arisan: true, arisan_id: a.id })),
]);

const normalizeJenisIuran = (list = []) => list.map(j => ({
  berlaku_kk: j?.berlaku_kk !== false,
  berlaku_anggota: j?.berlaku_anggota === true,
  ...j,
}));

const sortNewestFirst = (list = []) => [...list].sort((a, b) => {
  const aKey = a?.created_at || a?.updated_at || a?.tanggal || a?.submitted_at || a?.id || '';
  const bKey = b?.created_at || b?.updated_at || b?.tanggal || b?.submitted_at || b?.id || '';
  return String(bKey).localeCompare(String(aKey));
});

const reconcileFundsFromLedger = (funds = [], txns = []) => deriveFundsWithLedgerSaldo(funds, txns);

const isOpeningBalanceTxn = (txn = {}) => txn?.jenis_txn === 'SALDO_AWAL';

const isLoanDisbursementTxn = (txn = {}) => (
  txn?.jenis_txn === 'PENGELUARAN'
  && String(txn?.keterangan || '').toLowerCase().includes('pencairan pinjaman')
);

const isLoanPrincipalTxn = (txn = {}) => txn?.jenis_txn === 'ANGSURAN' || isLoanDisbursementTxn(txn);

const signedTxnAmount = (txn = {}) => {
  const amount = Number(txn?.jumlah) || 0;
  return txn?.jenis === 'KELUAR' ? -amount : amount;
};

const getFallbackFundName = (fundId = '') => {
  if (fundId === 'LL') return 'Dana Lain-Lain';
  if (fundId === 'SP') return 'Dana Simpan Pinjam';
  return `Dana ${fundId}`;
};

const calculateFundSaldoFromLedger = (fundId, txns = []) => (
  (txns || [])
    .filter(txn => txn?.dana === fundId)
    .filter(txn => !isLoanPrincipalTxn(txn))
    .reduce((total, txn) => total + signedTxnAmount(txn), 0)
);

const reconcileSingleFundFromLedger = (funds = [], txns = [], fundId = '') => {
  if (!fundId) return funds || [];
  const nextSaldo = calculateFundSaldoFromLedger(fundId, txns);
  const exists = (funds || []).some(f => f.id === fundId);
  if (exists) {
    return (funds || []).map(f => (f.id === fundId ? { ...f, saldo: nextSaldo } : f));
  }
  return [...(funds || []), { id: fundId, nama: getFallbackFundName(fundId), saldo: nextSaldo }];
};

const getCurrentInputActor = () => {
  try {
    const rawSession = localStorage.getItem('dw_session');
    const session = rawSession ? JSON.parse(rawSession) : null;
    const user = session?.user;
    if (!user) return null;
    return {
      id: user.warga_id || user.id || user.hp || '',
      nama: user.nama || user.name || user.hp || 'Pengguna',
      roles: user.roles || session.roles || [],
    };
  } catch {
    return null;
  }
};

// 'memuat' bila HP belum punya salinan dana DAN transaksi komunitas ini (layar tidak boleh menulis 0).
// Salah satu saja tidak cukup: saldo simpan pinjam dihitung dari transaksi.
const kunciKasSebagian = id => `dw_${id}_kas_sebagian`;
const statusKasAwal = id => {
  if (!isSupabaseConfigured() || !id || id === 'default' || id === 'local') return 'siap';
  try {
    if (localStorage.getItem(kunciKasSebagian(id))) return 'memuat';
    return ['funds', 'txns'].every(k => localStorage.getItem(`dw_${id}_${k}`) !== null) ? 'siap' : 'memuat';
  } catch { return 'memuat'; }
};
// Transaksi yang dicatat sebelum muatan pertama datang membuat salinan di HP hanya berisi sebagian.
// Tanda ini dihapus begitu data lengkap dari server terpasang.
const tandaiKasSebagian = (id, sebagian) => {
  try {
    if (sebagian) localStorage.setItem(kunciKasSebagian(id), '1');
    else localStorage.removeItem(kunciKasSebagian(id));
  } catch { /* hanya tanda tampilan */ }
};

// ── Muatan komunitas yang sedang/baru saja berjalan ──
// Login memulai muatan selagi Hub tampil; memilih komunitas yang sama memakai muatan itu.
const MUATAN_MASIH_BARU_MS = 60 * 1000;
const MUATAN_MAKS_BERJALAN_MS = 30 * 1000;
// Urutan muatan pinjaman: jawaban yang diminta lebih dulu tidak boleh menimpa yang lebih baru.
let pinjamanDiminta = 0;
let pinjamanTerpasang = 0;
const KUNCI_PINJAMAN = ['loans', 'payments', 'withdrawals', 'transferReports', 'loanUnlocks'];
// Memasang tanda segar, atau membuang bagian pinjaman dari `updates` bila sudah kedaluwarsa.
const tandaiPinjaman = (updates, data, urut) => {
  if (urut < pinjamanTerpasang) { KUNCI_PINJAMAN.forEach(k => delete updates[k]); return; }
  pinjamanTerpasang = urut;
  updates.loanDataFreshAt = dataPinjamanLengkap(data) ? Date.now() : 0;
};
let muatanKomunitas = null; // { id, akun, mulai, selesai, gagal, janji }
const akunSesi = () => {
  const session = ls.g('session', null);
  return session?.account?.id || session?.user?.account_id || null;
};
// Jawaban untuk akun yang sudah keluar atau berganti tidak dipasang. Tanpa akun di awal = sesi masih disusun.
const akunBerganti = akun => Boolean(akun) && akun !== akunSesi();
const muatanMasihBerlaku = (id, state) => {
  const m = muatanKomunitas;
  if (!m || m.gagal || m.id !== id || state.activeCommunityId !== id || !state._unsubscribeRealtime) return false;
  if (!m.akun || m.akun !== akunSesi()) return false;
  return m.selesai ? Date.now() - m.selesai < MUATAN_MASIH_BARU_MS : Date.now() - m.mulai < MUATAN_MAKS_BERJALAN_MS;
};
const tanpaPassword = (list = []) => list.map(w => {
  if (!w || !('password' in w || 'pin' in w)) return w;
  const { password: _password, pin: _pin, ...rest } = w;
  void _password; void _pin;
  return rest;
});

const getReliableTenantId = (fallback = 'default') => {
  try {
    const rawSession = localStorage.getItem('dw_session');
    const session = rawSession ? JSON.parse(rawSession) : null;
    if (session?.tenant_id && session.tenant_id !== 'local' && session.tenant_id !== 'default') {
      return session.tenant_id;
    }
  } catch {
    // Ignore malformed session cache.
  }

  const active = localStorage.getItem('dw_active_comm_id') || fallback;
  return active || fallback;
};

const isValidTenantId = (tenantId = '') => {
  const clean = String(tenantId || '').trim();
  return !!clean && clean !== 'default' && clean !== 'local';
};

const getArisanFundId = (arisan = {}) => arisan?.fund_id || (arisan?.id ? `FUND-${arisan.id}` : '');
const getArisanIuranId = (arisan = {}) => arisan?.jenis_iuran_id || (arisan?.id ? `IURAN-${arisan.id}` : '');
const getArisanRound = (arisan = {}) => Math.max(1, Number(arisan?.current_round || arisan?.round_no || 1) || 1);

const normalizeArisanData = (arisan = {}, tenantId = '') => {
  const currentRound = getArisanRound(arisan);
  const fundId = getArisanFundId(arisan);
  const jenisIuranId = getArisanIuranId(arisan);
  const winnersPerDraw = getArisanWinnersPerDraw(arisan);
  const history = (arisan.history || [])
    .filter(Boolean)
    .map((item, idx) => ({
      ...item,
      period_no: Number(item.period_no || idx + 1),
      round_no: Number(item.round_no || item.putaran || currentRound || 1),
      source: item.source || 'draw',
      winners_per_draw: Number(item.winners_per_draw || winnersPerDraw),
    }));

  return {
    ...arisan,
    tenant_id: tenantId || arisan.tenant_id,
    current_round: currentRound,
    winners_per_draw: winnersPerDraw,
    fund_id: fundId,
    jenis_iuran_id: jenisIuranId,
    participants: Array.isArray(arisan.participants) ? arisan.participants : [],
    history,
  };
};

const getCurrentRoundHistory = (arisan = {}) => {
  const roundNo = getArisanRound(arisan);
  return (arisan.history || []).filter(item => item && Number(item.round_no || 1) === roundNo);
};

// Warga baru dikirim utuh; warga lama hanya kolom yang berubah.
const sendWargaChanges = (prevList, nextList, tenantId) => {
  const changes = pickRowPatches('warga', prevList, nextList);
  const added = changes.filter(c => !c.patch).map(c => c.row);
  if (added.length) sync.warga(added, tenantId);
  changes.filter(c => c.patch).forEach(c => sync.wargaPatch(c.row, c.patch, tenantId));
};

const getLoanFundAllocations = (loan = {}, amount = 0) => {
  const totalAmount = Math.round(Number(amount) || 0);
  if (totalAmount <= 0) return [];

  const proporsiEntries = Object.entries(loan.proporsi || {})
    .map(([fundId, ratio]) => [fundId, Number(ratio) || 0])
    .filter(([fundId, ratio]) => fundId && ratio > 0);

  if (!proporsiEntries.length) return [{ fundId: 'SP', amount: totalAmount }];

  const ratioTotal = proporsiEntries.reduce((sum, [, ratio]) => sum + ratio, 0);
  if (ratioTotal <= 0) return [{ fundId: 'SP', amount: totalAmount }];

  let allocated = 0;
  return proporsiEntries
    .map(([fundId, ratio], index) => {
      const isLast = index === proporsiEntries.length - 1;
      const fundAmount = isLast
        ? totalAmount - allocated
        : Math.round(totalAmount * (ratio / ratioTotal));
      allocated += fundAmount;
      return { fundId, amount: fundAmount };
    })
    .filter(item => item.amount > 0);
};

const useAppStore = create((set, get) => ({
  // ── State ────────────────────────────────────────────────────
  settings: (() => {
    const saved = ls.g('settings', {});
    const merged = { ...INIT_SETTINGS, ...saved };
    if (!merged.jenis_iuran || !merged.jenis_iuran.length) merged.jenis_iuran = DEFAULT_JENIS_IURAN;
    merged.jenis_iuran = normalizeJenisIuran(merged.jenis_iuran);
    return merged;
  })(),
  funds: (() => {
    const savedSettings = ls.g('settings', {});
    const merged = { ...INIT_SETTINGS, ...savedSettings };
    const baseFunds = buildFundsFromSettings(merged, ls.g('funds', null));
    
    // Dynamically inject Arisan funds if they exist
    const savedArisans = ls.g('arisans', []);
    savedArisans.forEach(a => {
      if (!baseFunds.find(f => f.id === `FUND-${a.id}`)) {
        baseFunds.push({
          id: `FUND-${a.id}`,
          nama: `Arisan: ${a.nama}`,
          saldo: 0,
          is_arisan: true,
          arisan_id: a.id
        });
      }
    });
    return baseFunds;
  })(),
  txns: ls.g('txns', []),
  loans: ls.g('loans', []),
  // 'siap' | 'memuat' | 'gagal': apakah angka saldo di layar boleh dipercaya (lihat StatusKas.jsx).
  kasStatus: statusKasAwal(localStorage.getItem('dw_active_comm_id')),
  // Kapan data pinjaman/penarikan terakhir dimuat dari server (0 = belum/basi).
  loanDataFreshAt: 0,
  // Komunitas yang muatan awal dari server-nya sudah selesai (berhasil/gagal). Dipakai
  // kartu "Mulai di sini" supaya tidak muncul sesaat saat data masih kosong.
  communityLoadedId: null,
  // Login akun banyak komunitas: data server belum dimuat sampai komunitas dipilih di Hub.
  menungguDipilih: false,
  // Daftar warga di HP belum tentu lengkap (login hanya mengambil data diri sendiri).
  wargaBelumLengkap: false,
  payments: ls.g('payments', []),
  wargaList: ls.g('warga', []),
  withdrawals: ls.g('withdrawals', []),
  transferReports: ls.g('transfer_reports', []),
  dawisCollections: ls.g('dawis_collections', []),
  arisans: ls.g('arisans', []),
  activeCommunityId: ls.g('active_comm_id', 'default'),
  communities: ls.g('communities', []),
  kataWarga: ls.g('kataWarga', []),
  kataSaya: ls.g('kataSaya', []),
  nomorPenting: ls.g('nomorPenting', []),
  adminNotifs: ls.g('adminNotifs', []),
  broadcasts: ls.g('broadcasts', []),
  broadcastDismissals: ls.g('broadcast_dismissals', []),
  loanUnlocks: ls.g('loan_unlocks', []),
  pollingList: ls.g('pollingList', []),
  familyGroups: ls.g('familyGroups', []),
  inventaris: ls.g('inventaris', []),
  barangWarga: ls.g('barangWarga', []),
  galleryAlbums: ls.g('galleryAlbums', []),
  archives: ls.g('archives', []),
  superSettings: ls.g('superSettings', { qris: '', msg: 'Dukung pengembangan DanaWarga agar tetap gratis dan bisa melayani lebih banyak warga.', goals: [] }),
  platformDonations: ls.g('platformDonations', []),
  modal: null,
  toast: null, // { msg: string, type: 'success' | 'error' | 'info' }

  setToast: (msg, type = 'success') => {
    const toast = { msg, type };
    set({ toast });
    // Hanya menutup pesan miliknya sendiri, supaya pesan yang lebih baru tampil penuh 3 detik.
    setTimeout(() => { if (get().toast === toast) set({ toast: null }); }, 3000);
  },

  isSpEnabled: () => get().settings?.sp_aktif === true,
  getSpDisabledMessage: () => 'Modul Simpan Pinjam sedang nonaktif.',

  normalizeUsername: (value) => (value || '').toString().trim(),

  findGlobalUsernameMatch: (username, options = {}) => {
    const cleanUsername = get().normalizeUsername(username);
    if (!cleanUsername) return null;

    const excludeId = options.excludeId || null;
    const activeTenantId = get().activeCommunityId || 'default';
    const currentMatch = (get().wargaList || []).find(w =>
      get().normalizeUsername(w.hp) === cleanUsername && w.id !== excludeId
    );
    if (currentMatch) return { tenant_id: activeTenantId, warga: currentMatch };

    const currentCommunities = get().communities || [];
    const storedCommunities = (() => {
      try {
        return JSON.parse(localStorage.getItem('dw_communities') || '[]');
      } catch {
        return [];
      }
    })();

    const communities = [...currentCommunities, ...storedCommunities].filter(Boolean);
    const seenTenantIds = new Set();

    for (const comm of communities) {
      const tenantId = comm?.id;
      if (!tenantId || tenantId === activeTenantId || seenTenantIds.has(tenantId)) continue;
      seenTenantIds.add(tenantId);

      try {
        const rawWarga = localStorage.getItem(`dw_${tenantId}_warga`);
        if (!rawWarga) continue;
        const wargaList = JSON.parse(rawWarga);
        const match = wargaList.find(w =>
          get().normalizeUsername(w.hp) === cleanUsername && w.id !== excludeId
        );
        if (match) return { tenant_id: tenantId, warga: match };
      } catch {
        // ignore malformed tenant cache
      }
    }

    return null;
  },

  isUsernameTakenGlobal: (username, options = {}) => !!get().findGlobalUsernameMatch(username, options),

  // ── Computed fin (derived) ───────────────────────────────────
  getFin: () => {
    const { funds, loans, settings, txns, withdrawals, arisans } = get();
    return computeFin(funds, loans, settings, txns, withdrawals, arisans);
  },

  // ── Persist helpers ──────────────────────────────────────────
  _persist: (key, data) => ls.s(key, data),

  // ── Settings ─────────────────────────────────────────────────
  // changes: kolom yang diubah, untuk pemanggil yang sudah menghitungnya sendiri.
  setSettings: (s, changes = null) => {
    const prevSettings = get().settings;
    const newSettings = typeof s === 'function' ? s(prevSettings) : s;
    get().pasangSettingsLokal(newSettings);
    // Hanya yang berubah, supaya pengaturan yang baru diubah dari HP lain tidak tertimpa.
    const patch = changes || changedColumns(prevSettings, newSettings);
    if (Object.keys(patch).length) sync.settingsPatch(patch, newSettings, get().activeCommunityId);
  },

  // Halaman Setting: server dulu, baru HP. HP tidak menampilkan "tersimpan" sebelum server menerima.
  // Mengembalikan { success, bagian }; bagian 'dompet' = pengaturan sudah tersimpan, dompetnya belum.
  simpanPengaturan: async (perubahan, dompetForm) => {
    const komunitas = get().activeCommunityId;
    const pindah = () => get().activeCommunityId !== komunitas;
    const kirim = async (janji) => {
      try { return await denganBatasWaktu(janji); } catch (error) { return { success: false, error }; }
    };

    if (Object.keys(perubahan || {}).length) {
      const hasil = await kirim(sync.settingsPatch(perubahan, { ...get().settings, ...perubahan }, komunitas));
      if (!hasil?.success) return { success: false, bagian: 'pengaturan', error: hasil?.error };
      if (pindah()) return { success: false, pindah: true };
      get().pasangSettingsLokal({ ...get().settings, ...perubahan });
    }

    const susunDompet = () => reconcileFundsFromLedger(mergeFundSettingsWithoutSaldo(dompetForm, get().funds), get().txns);
    const sebelum = get().funds || [];
    const berubah = susunDompet().filter(fund => {
      const lama = sebelum.find(item => item.id === fund.id);
      return !lama || JSON.stringify(lama) !== JSON.stringify(fund);
    });
    if (berubah.length) {
      const hasil = await kirim(sync.funds(berubah, komunitas));
      if (!hasil?.success) return { success: false, bagian: 'dompet', error: hasil?.error };
      if (pindah()) return { success: false, pindah: true };
    }
    const dompet = susunDompet();
    ls.s('funds', dompet);
    set({ funds: dompet });
    // Dompet Jasa Admin / Pendapatan Bunga dibuat (saldo 0) bila belum ada di server.
    get().ensureSystemFunds();
    return { success: true };
  },

  pasangSettingsLokal: (newSettings) => {
    ls.s('settings', newSettings);
    
    // Sinkronkan daftar Akun Dana (agar Jasa Admin muncul jika aktif)
    const newFunds = buildFundsFromSettings(newSettings, get().funds);
    ls.s('funds', newFunds);
    
    // Update nama komunitas di cache HubPage jika berubah
    const activeId = get().activeCommunityId;
    if (activeId && activeId !== 'default' && newSettings.nama_komunitas) {
      const rawComms = localStorage.getItem('dw_communities');
      if (rawComms) {
        try {
          const comms = JSON.parse(rawComms);
          const updatedComms = comms.map(c => c.id === activeId ? { ...c, nama: newSettings.nama_komunitas } : c);
          localStorage.setItem('dw_communities', JSON.stringify(updatedComms));
          set({ communities: updatedComms });
        } catch {
          // Cache komunitas boleh gagal dibaca; settings utama tetap disimpan.
        }
      }
    }
    
    set({ settings: newSettings, funds: newFunds });
  },

  setSuperSettings: (s) => {
    const newS = typeof s === 'function' ? s(get().superSettings) : s;
    ls.s('superSettings', newS);
    set({ superSettings: newS });
  },

  setPlatformDonations: (d) => {
    const newD = typeof d === 'function' ? d(get().platformDonations) : d;
    ls.s('platformDonations', newD);
    set({ platformDonations: newD });
  },

  addPlatformDonation: (donation) => {
    const nominalNum = Number(donation.nominal) || 0;
    if (nominalNum <= 0) return alert('Nominal tidak valid');
    
    const newD = [{ ...donation, nominal: nominalNum, id: uid(), created_at: new Date().toISOString() }, ...get().platformDonations];
    get().setPlatformDonations(newD);
    alert(`Terima kasih! Dukungan sebesar ${fmt(nominalNum)} telah tercatat.`);
  },

  // Dompet sistem yang wajib ada di server agar transaksinya bisa dicatat:
  // Jasa Admin (biaya jasa aktif) dan Pendapatan Bunga (bunga aktif). Hanya MENAMBAH dompet
  // yang belum ada (saldo 0); dompet yang sudah ada tidak dikirim ulang.
  ensureSystemFunds: (settingsArg) => {
    const settings = settingsArg || get().settings || {};
    const tenantId = get().activeCommunityId;
    if (!isValidTenantId(tenantId)) return;
    const wajib = [];
    if (settings.admin_fee_aktif) wajib.push({ id: 'JASA_ADMIN', nama: 'Jasa Admin' });
    if (isBungaAktif(settings)) wajib.push({ id: BUNGA_FUND_ID, nama: BUNGA_FUND_NAMA });
    if (!wajib.length) return;
    const local = get().funds || [];
    const missingLocal = wajib.filter(f => !local.some(x => x.id === f.id));
    if (missingLocal.length) {
      const nextFunds = [...local, ...missingLocal.map(f => ({ ...f, saldo: 0 }))];
      ls.s('funds', nextFunds);
      set({ funds: nextFunds });
    }
    wajib.forEach(f => { Promise.resolve(sync.ensureFund(f, tenantId)).catch(() => {}); });
  },

  // ── Funds ────────────────────────────────────────────────────
  setFunds: (f) => {
    const previousFunds = get().funds;
    const newFunds = typeof f === 'function' ? f(previousFunds) : f;
    const reconciledFunds = reconcileFundsFromLedger(newFunds, get().txns);
    const changedFunds = reconciledFunds.filter(fund => {
      const previous = previousFunds.find(item => item.id === fund.id);
      return !previous || JSON.stringify(previous) !== JSON.stringify(fund);
    });
    ls.s('funds', reconciledFunds);
    set({ funds: reconciledFunds });
    if (changedFunds.length) sync.funds(changedFunds, get().activeCommunityId);
  },

  // ── Warga ─────────────────────────────────────────────────────
  setWargaList: (w) => {
    const prevW = get().wargaList;
    const newW = typeof w === 'function' ? w(prevW) : w;
    ls.s('warga', newW);
    set({ wargaList: newW });
    // Hanya baris dan kolom yang berubah (Fase B Tahap 2B).
    sendWargaChanges(prevW, newW, get().activeCommunityId);
  },

  setWargaListLocal: (w) => {
    const newW = typeof w === 'function' ? w(get().wargaList) : w;
    ls.s('warga', newW);
    set({ wargaList: newW });
  },

  // ── Transaksi ─────────────────────────────────────────────────
  addTxn: (jenis_txn, dana, jumlah, ket, tgl, warga_id = null, jenis_simpanan = 'reguler', bulan = null, bukti = '', options = {}) => {
    const isSpRelatedTxn = ['SIMPANAN', 'ANGSURAN', 'PENARIKAN'].includes(jenis_txn) || dana === 'SP';
    if (isSpRelatedTxn && !get().isSpEnabled()) {
      alert(get().getSpDisabledMessage());
      return null;
    }

    const amount = +jumlah;
    const tenantId = isValidTenantId(options.tenant_id) ? options.tenant_id : getReliableTenantId(get().activeCommunityId);
    if (!isValidTenantId(tenantId)) {
      console.warn('[Transaksi] Add skipped: tenant_id belum valid.', { jenis_txn, dana, jumlah, warga_id });
      alert('Komunitas belum terbaca. Transaksi tidak disimpan agar tidak masuk tenant default.');
      return null;
    }
    if (tenantId !== get().activeCommunityId) {
      console.warn('[Transaksi] Add skipped: tenant transaksi berbeda dari komunitas aktif.', {
        tenantId,
        activeCommunityId: get().activeCommunityId,
      });
      alert('Komunitas aktif berubah. Muat ulang data sebelum menyimpan transaksi.');
      return null;
    }
    const currentFunds = get().funds;
    const targetFund = currentFunds.find(f => f.id === dana);
    const inputActor = options.input_by || options.created_by || getCurrentInputActor();
    const arisanMeta = options.arisan || options.arisan_meta || options.metadata?.arisan || null;
    const baseMetadata = options.metadata || (arisanMeta ? { arisan: arisanMeta } : null);
    const actorMetadata = inputActor ? {
      id: inputActor.id || '',
      nama: inputActor.nama || '',
      roles: Array.isArray(inputActor.roles) ? inputActor.roles : [],
    } : null;
    const transactionMetadata = actorMetadata && (!baseMetadata || (typeof baseMetadata === 'object' && !Array.isArray(baseMetadata)))
      ? { ...(baseMetadata || {}), actor: baseMetadata?.actor || actorMetadata }
      : baseMetadata;
    
    // ── Logic Stempel Talangan Otomatis (Jejak Digital) ──
    let talanganMetadata = null;
    if (shouldDetectAutomaticTalangan(options) && jenis_txn === 'PENGELUARAN') {
      const fin = get().getFin();
      const getEffectiveAvailable = (fund = {}) => Math.max(0, Number(fund?.saldo || 0) - Number(fin?.piutangByFund?.[fund?.id] || 0));
      const available = getEffectiveAvailable(targetFund);
      if (amount > available) {
        const richFunds = currentFunds
          .filter(f => f.id !== dana && f.id !== 'SP' && !f.is_arisan)
          .sort((a, b) => getEffectiveAvailable(b) - getEffectiveAvailable(a));
        const bailoutFund = richFunds[0];
        if (bailoutFund && getEffectiveAvailable(bailoutFund) > 0) talanganMetadata = { type: 'BAILOUT', source: bailoutFund.nama };
      }
    } else if (shouldDetectAutomaticTalangan(options) && jenis_txn !== 'PENGELUARAN' && (targetFund?.saldo || 0) < 0) {
      // Jika MASUK ke dana yang sedang minus
      const richFunds = currentFunds
        .filter(f => f.id !== dana && f.id !== 'SP' && !f.is_arisan)
        .sort((a, b) => b.saldo - a.saldo);
      const bailoutFund = richFunds[0];
      if (bailoutFund) talanganMetadata = { type: 'REPAYMENT', source: bailoutFund.nama };
    }

    const t = {
      id: uid(), tanggal: tgl, jenis_txn,
      tenant_id: tenantId,
      jenis: (jenis_txn === 'PENGELUARAN' || jenis_txn === 'PENARIKAN') ? 'KELUAR' : 'MASUK',
      dana, jumlah: amount, keterangan: ket,
      warga_id, jenis_simpanan, bulan, bukti: bukti || '',
      loan_id: options.loan_id || null,
      source_report_id: options.source_report_id || '',
      arisan_id: options.arisan_id || arisanMeta?.arisan_id || null,
      round_no: options.round_no || arisanMeta?.round_no || null,
      ...(options.metode ? { metode: options.metode } : {}),
      metadata: transactionMetadata,
      created_at: new Date().toISOString(),
      created_by: inputActor?.id || '',
      created_by_name: inputActor?.nama || '',
      created_by_roles: inputActor?.roles || [],
      talangan: talanganMetadata, // Tambahkan stempel
    };
    
    const newTxns = [t, ...get().txns];
    ls.s('txns', newTxns);
    set({ txns: newTxns });
    sync.txn(t, tenantId);
    
    if (!options.skipFundUpdate) {
      // Update saldo jatah dana tersebut
      get().setFunds(p => {
        const exists = p.find(f => f.id === dana);
        if (exists) {
          return p.map(f => f.id === dana ? { ...f, saldo: f.saldo + (t.jenis === 'MASUK' ? amount : -amount) } : f);
        } else {
          // Fallback jika dana belum ada di list funds
          const fundName = dana === 'LL' ? 'Dana Lain-Lain' : dana === 'SP' ? 'Dana Simpan Pinjam' : dana === BUNGA_FUND_ID ? BUNGA_FUND_NAMA : dana === 'JASA_ADMIN' ? 'Jasa Admin' : 'Dana ' + dana;
          return [...p, { id: dana, nama: fundName, saldo: (t.jenis === 'MASUK' ? amount : -amount) }];
        }
      });
    }

    return t;
  },

  setTxns: (t) => {
    const newT = typeof t === 'function' ? t(get().txns) : t;
    ls.s('txns', newT);
    set({ txns: newT });
    // Batch sync not needed — individual txns synced via addTxn
  },

  applyCommittedBalanceTransaction: (txn) => {
    if (!txn?.id || !txn?.dana) return false;
    const currentTxns = get().txns || [];
    if (currentTxns.some(item => item.id === txn.id)) return false;

    const nextTxns = sortNewestFirst([txn, ...currentTxns]);
    ls.s('txns', nextTxns);
    // RPC already posted the balance. Its caller refreshes the server snapshot.
    set({ txns: nextTxns });
    return true;
  },

  applyCommittedFundTransfer: (result = {}) => {
    const committed = (Array.isArray(result.transactions) ? result.transactions : [])
      .filter(txn => txn?.id && txn?.dana);
    if (!committed.length) return false;

    const currentTxns = get().txns || [];
    const existingIds = new Set(currentTxns.map(txn => txn.id));
    const newTransactions = committed.filter(txn => !existingIds.has(txn.id));
    const nextTxns = sortNewestFirst([...newTransactions, ...currentTxns]);
    ls.s('txns', nextTxns);
    // An RPC response can arrive after a newer funds event. Refresh owns balances.
    set({ txns: nextTxns });
    return true;
  },

  deleteTxn: (txnId) => {
    const { txns } = get();
    const txn = txns.find(t => t.id === txnId);
    if (!txn) return;

    // 1. Kembalikan saldo dana (kebalikan dari transaksi asli)
    const amount = txn.jumlah;
    // 2. Hapus dari riwayat
    const nextTxns = txns.filter(t => t.id !== txnId);
    get().setTxns(nextTxns);
    if (isOpeningBalanceTxn(txn)) {
      const nextFunds = reconcileSingleFundFromLedger(get().funds, nextTxns, txn.dana);
      ls.s('funds', nextFunds);
      set({ funds: nextFunds });
      sync.funds(nextFunds, get().activeCommunityId);
    } else if (!isLoanPrincipalTxn(txn)) {
      get().setFunds(p => p.map(f => f.id === txn.dana ? {
        ...f,
        saldo: f.saldo + (txn.jenis === 'MASUK' ? -amount : amount)
      } : f));
    }
    sync.deleteTxn(txnId, get().activeCommunityId);
  },

  updateTxnAmount: (txnId, newAmount) => {
    const { txns } = get();
    const txn = txns.find(t => t.id === txnId);
    const amount = Number(newAmount) || 0;
    if (!txn || amount <= 0) return { success: false, msg: 'Nominal tidak valid' };

    const oldAmount = Number(txn.jumlah) || 0;
    const delta = amount - oldAmount;
    if (delta === 0) return { success: true, txn };

    const updated = { ...txn, jumlah: amount };
    const nextTxns = txns.map(t => t.id === txnId ? updated : t);
    get().setTxns(nextTxns);
    if (isOpeningBalanceTxn(txn)) {
      const nextFunds = reconcileSingleFundFromLedger(get().funds, nextTxns, txn.dana);
      ls.s('funds', nextFunds);
      set({ funds: nextFunds });
      sync.funds(nextFunds, get().activeCommunityId);
    } else if (!isLoanPrincipalTxn(txn)) {
      const direction = txn.jenis === 'MASUK' ? 1 : -1;
      get().setFunds(p => p.map(f => f.id === txn.dana ? {
        ...f,
        saldo: f.saldo + (direction * delta)
      } : f));
    }
    sync.txn(updated, get().activeCommunityId);

    return { success: true, txn: updated };
  },

  setFundCurrentSaldo: (fundId, targetSaldo) => {
    if (isGuardedTenant(get().activeCommunityId)) {
      return { success: false, msg: 'Saldo dilindungi database. Gunakan transaksi penyesuaian dengan alasan yang jelas.' };
    }
    const amount = Number(targetSaldo) || 0;
    if (!fundId) return { success: false, msg: 'Kas tidak valid' };
    if (amount < 0) return { success: false, msg: 'Saldo kas tidak boleh minus' };

    const currentFunds = get().funds || [];
    const targetFund = currentFunds.find(f => f.id === fundId);
    const nextFunds = targetFund
      ? currentFunds.map(f => f.id === fundId ? { ...f, saldo: amount } : f)
      : [...currentFunds, { id: fundId, nama: fundId === 'LL' ? 'Dana Lain-Lain' : fundId === 'SP' ? 'Dana Simpan Pinjam' : `Dana ${fundId}`, saldo: amount }];

    ls.s('funds', nextFunds);
    set({ funds: nextFunds });
    sync.funds(nextFunds, get().activeCommunityId);

    return { success: true, previousSaldo: Number(targetFund?.saldo) || 0, targetSaldo: amount, delta: amount - (Number(targetFund?.saldo) || 0) };
  },

  setOpeningBalance: (fundId, targetAmount, date = null) => {
    const amount = Number(targetAmount) || 0;
    if (!fundId) return { success: false, msg: 'Kas tidak valid' };
    if (amount < 0) return { success: false, msg: 'Nominal saldo awal tidak boleh minus' };
    if (fundId === 'SP' && get().settings?.sp_aktif !== true) {
      return { success: false, msg: 'Aktifkan Modul Simpan Pinjam dulu untuk mengatur saldo awal Dana Simpan Pinjam.' };
    }

    const txns = get().txns || [];
    const tenantId = getReliableTenantId(get().activeCommunityId);
    if (!isValidTenantId(tenantId)) return { success: false, msg: 'Komunitas belum terbaca' };
    const openingTxns = txns.filter(t => t.dana === fundId && isOpeningBalanceTxn(t));
    const existingOpening = openingTxns[0] || null;
    const currentOpening = openingTxns.reduce((total, txn) => total + signedTxnAmount(txn), 0);
    const currentFund = get().funds.find(f => f.id === fundId);
    const previousSaldo = Number(currentFund?.saldo) || 0;
    let nextTxns = txns;

    if (amount === 0) {
      nextTxns = txns.filter(t => !(t.dana === fundId && isOpeningBalanceTxn(t)));
      openingTxns.forEach(t => sync.deleteTxn(t.id, tenantId));
    } else {
      const openingTxn = {
        ...(existingOpening || {}),
        id: existingOpening?.id || `SA-${tenantId}-${fundId}`,
        tenant_id: tenantId,
        tanggal: date || existingOpening?.tanggal || todayStr(),
        jenis_txn: 'SALDO_AWAL',
        jenis: 'MASUK',
        dana: fundId,
        jumlah: amount,
        keterangan: 'SALDO AWAL (KONFIGURASI)',
        created_at: existingOpening?.created_at || new Date().toISOString(),
      };

      if (existingOpening) {
        nextTxns = txns
          .filter(t => !(t.dana === fundId && isOpeningBalanceTxn(t) && t.id !== existingOpening.id))
          .map(t => (t.id === existingOpening.id ? openingTxn : t));
        openingTxns
          .filter(t => t.id !== existingOpening.id)
          .forEach(t => sync.deleteTxn(t.id, tenantId));
      } else {
        nextTxns = [openingTxn, ...txns];
      }
      sync.txn(openingTxn, tenantId);
    }

    const nextFunds = reconcileSingleFundFromLedger(get().funds, nextTxns, fundId);
    const nextFund = nextFunds.find(f => f.id === fundId);
    const nextSaldo = Number(nextFund?.saldo) || 0;

    ls.s('txns', nextTxns);
    ls.s('funds', nextFunds);
    set({ txns: nextTxns, funds: nextFunds });
    sync.funds(nextFunds, tenantId);

    return { success: true, delta: nextSaldo - previousSaldo, currentOpening, targetOpening: amount };
  },

  // ── Loans ─────────────────────────────────────────────────────
  // Aksi pinjaman/penarikan hanya boleh jalan kalau data di HP baru dimuat dari server.
  // Kalau belum, data dimuat ulang dan pengguna diminta mencoba lagi sebentar lagi.
  ensureFreshLoanData: () => {
    const id = get().activeCommunityId;
    if (!isSupabaseConfigured() || !isValidTenantId(id)) return true; // mode lokal
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      alert('Tidak ada koneksi internet. Transaksi pinjaman dan penarikan butuh koneksi supaya data tidak bentrok.');
      return false;
    }
    const freshAt = get().loanDataFreshAt || 0;
    if (freshAt && Date.now() - freshAt < LOAN_DATA_MAX_AGE_MS) return true;
    get().refreshLoanDataFromCloud?.(id);
    alert('Sedang memuat data terbaru dari server. Tunggu beberapa detik, lalu coba lagi.');
    return false;
  },

  setLoans: (l) => {
    const prevL = get().loans;
    const newL = typeof l === 'function' ? l(prevL) : l;
    ls.s('loans', newL);
    set({ loans: newL });
    // Kirim HANYA pinjaman yang berubah (bukan semua pinjaman di HP ini), supaya
    // salinan lama tidak menimpa sisa/status yang sudah diubah server.
    const tenantId = get().activeCommunityId;
    const { inserts, patches } = diffLoans(prevL, newL);
    if (inserts.length) sync.loans(inserts, tenantId);
    if (patches.length) {
      Promise.all(patches.map(p => sync.loanPatch(p.id, p.patch, p.tenant_id || tenantId, { expectStatus: p.expectStatus })))
        .then(results => {
          if ((results || []).some(r => r?.stale) && get().activeCommunityId === tenantId) {
            alert('Data pinjaman sudah diubah di HP lain. Data dimuat ulang, periksa lagi sebelum melanjutkan.');
            get().refreshLoanDataFromCloud?.(tenantId);
          }
        })
        .catch(err => console.error('[Sync] Loan patch batch error:', err));
    }
  },

  submitLoan: (data, user) => {
    if (!get().isSpEnabled()) {
      alert(get().getSpDisabledMessage());
      return { success: false, msg: get().getSpDisabledMessage() };
    }
    if (!get().ensureFreshLoanData()) return { success: false, msg: 'Data terbaru sedang dimuat.' };
    const settings = get().settings || {};
    if (settings.pinjaman_aktif === false) {
      const msg = 'Komunitas ini hanya membuka simpanan. Pengajuan pinjaman tidak tersedia.';
      alert(msg);
      return { success: false, msg };
    }
    const maxCicilan = Math.max(1, Number(settings.pinjaman_max_cicilan) || 12);
    const jumlahCicilan = data.jenis_pelunasan === 'angsur' ? Math.max(1, Number(data.jumlah_cicilan) || 1) : 1;
    if (data.jenis_pelunasan === 'angsur' && jumlahCicilan > maxCicilan) {
      const msg = `Jumlah cicilan maksimal ${maxCicilan} kali.`;
      alert(msg);
      return { success: false, msg };
    }
    if ((data.metode || 'cash') === 'cash' && wajibTransferPinjaman(data.jumlah, settings)) {
      const msg = `Pinjaman di atas ${fmt(getBatasCashPinjaman(settings))} wajib dicairkan lewat Transfer.`;
      alert(msg);
      return { success: false, msg };
    }
    const wargaId = user.id || user.warga_id;
    const blockingStatuses = ['PENDING', 'MENUNGGU_BENDAHARA', 'DISETUJUI', 'AKTIF', 'TERLAMBAT'];
    const hasBlockingLoan = settings.pinjaman_boleh_aktif_ganda === false
      && (get().loans || []).some(l => l.warga_id === wargaId && blockingStatuses.includes(l.status));
    if (hasBlockingLoan) {
      const msg = 'Masih ada pinjaman berjalan. Pengajuan baru belum bisa dibuat.';
      alert(msg);
      return { success: false, msg };
    }
    const tenantId = getReliableTenantId(get().activeCommunityId);
    if (!isValidTenantId(tenantId)) {
      return { success: false, msg: 'Komunitas belum terbaca. Pengajuan tidak disimpan agar tidak masuk tenant default.' };
    }
    const loan = {
      id: uid(), tenant_id: tenantId, warga_id: wargaId, nama_peminjam: user.nama,
      jumlah: +data.jumlah, sisa: +data.jumlah, status: 'PENDING',
      tanggal: data.tanggal, tgl_lunas: data.tgl_lunas, tujuan: data.tujuan,
      jenis_pelunasan: data.jenis_pelunasan,
      jumlah_cicilan: jumlahCicilan,
      siklus_angsuran: data.siklus_angsuran || 'bulanan',
      penjamin_nama: data.penjamin_nama || '', penjamin_hp: data.penjamin_hp || '',
      metode: data.metode || 'cash', admin_fee: 0, proporsi: null,
      keterangan: data.keterangan || '',
      rek_bank: data.rek_bank || '', rek_nomor: data.rek_nomor || '', rek_nama: data.rek_nama || '',
      tanggal_disetujui: null, created_at: new Date().toISOString(),
      // Bunga flat dikunci saat pengajuan (kosong bila fitur bunga mati).
      ...bungaUntukPengajuan({ ...data, jumlah_cicilan: jumlahCicilan }, settings),
      // Jasa admin dipotong saat cair (SQL 37): dikunci per pinjaman.
      ...(settings?.admin_fee_aktif && settings?.admin_fee_waktu === 'awal' ? { admin_fee_dipotong: true } : {}),
    };
    get().setLoans(p => [loan, ...p]);
    return { success: true, loan };
  },

  // Pinjaman yang sudah berjalan di buku lama. Tidak membuat transaksi, jadi saldo kas tidak berubah.
  // Yang sudah dibayar terbaca sebagai "terbayar sebelum sistem". Menunggu server; id tetap sama saat diulang.
  importInitialLoan: async (data) => {
    if (!get().isSpEnabled()) return { success: false, msg: get().getSpDisabledMessage() };
    const warga = (get().wargaList || []).find(w => w.id === data.warga_id);
    if (!warga) return { success: false, msg: 'Warga peminjam tidak ditemukan' };
    const tenantId = getReliableTenantId(get().activeCommunityId);
    if (!isValidTenantId(tenantId)) return { success: false, msg: 'Komunitas belum terbaca. Muat ulang lalu coba lagi.' };
    const { baris, error } = susunPinjamanLama(data);
    if (error) return { success: false, msg: error };

    const loan = {
      id: data.id || uid(),
      tenant_id: tenantId,
      warga_id: warga.id,
      nama_peminjam: warga.nama,
      ...baris,
      tanggal: data.tanggal,
      tgl_lunas: data.tgl_lunas || '',
      penjamin_nama: '',
      penjamin_hp: '',
      metode: 'cash',
      proporsi: null,
      rek_bank: '',
      rek_nomor: '',
      rek_nama: '',
      tanggal_disetujui: data.tanggal,
      tanggal_dicairkan: data.tanggal,
      created_at: new Date().toISOString(),
    };
    const hasil = await sync.loans([loan], tenantId).catch(() => null);
    if (!hasil?.success) return { success: false, msg: 'Belum tersimpan. Periksa sinyal lalu tekan simpan lagi.' };
    if (get().activeCommunityId === tenantId) {
      set(state => ({ loans: [loan, ...state.loans.filter(l => l.id !== loan.id)] }));
      ls.s('loans', get().loans);
      // Percobaan yang diulang tidak menimpa server, jadi tampilannya mengikuti isi server.
      await get().refreshLoanDataFromCloud(tenantId).catch(() => null);
    }
    return { success: true, loan };
  },

  editLoan: (loanId, data) => {
    if (!get().isSpEnabled()) {
      alert(get().getSpDisabledMessage());
      return;
    }
    if (!get().ensureFreshLoanData()) return { success: false, msg: 'Data terbaru sedang dimuat.' };
    const settings = get().settings || {};
    const maxCicilan = Math.max(1, Number(settings.pinjaman_max_cicilan) || 12);
    const jumlahCicilan = data.jenis_pelunasan === 'angsur' ? Math.max(1, Number(data.jumlah_cicilan) || 1) : 1;
    if (data.jenis_pelunasan === 'angsur' && jumlahCicilan > maxCicilan) {
      alert(`Jumlah cicilan maksimal ${maxCicilan} kali.`);
      return;
    }
    if ((data.metode || 'cash') === 'cash' && wajibTransferPinjaman(data.jumlah, settings)) {
      alert(`Pinjaman di atas ${fmt(getBatasCashPinjaman(settings))} wajib dicairkan lewat Transfer.`);
      return;
    }
    get().setLoans(p => p.map(l => l.id === loanId ? {
      ...l, jumlah: +data.jumlah, sisa: +data.jumlah,
      tujuan: data.tujuan, jenis_pelunasan: data.jenis_pelunasan,
      jumlah_cicilan: jumlahCicilan,
      siklus_angsuran: data.siklus_angsuran || 'bulanan',
      tanggal: data.tanggal, tgl_lunas: data.tgl_lunas,
      penjamin_nama: data.penjamin_nama || '', penjamin_hp: data.penjamin_hp || '',
      metode: data.metode || 'cash',
      keterangan: data.keterangan || '',
      rek_bank: data.rek_bank || '', rek_nomor: data.rek_nomor || '', rek_nama: data.rek_nama || '',
      // Bunga dihitung ulang dengan % yang sudah terkunci di pinjaman (hanya sebelum cair).
      ...(['PENDING', 'MENUNGGU_BENDAHARA', 'DISETUJUI'].includes(l.status)
        ? bungaUntukEdit(l, { ...data, jumlah_cicilan: jumlahCicilan })
        : {}),
    } : l));
  },

  restructureLoan: (loanId, data = {}) => {
    if (!get().isSpEnabled()) {
      alert(get().getSpDisabledMessage());
      return { success: false, msg: get().getSpDisabledMessage() };
    }
    if (!get().ensureFreshLoanData()) return { success: false, msg: 'Data terbaru sedang dimuat.' };
    const now = new Date().toISOString();
    const jenisPelunasan = data.jenis_pelunasan === 'angsur' ? 'angsur' : 'sekaligus';
    const jumlahCicilan = jenisPelunasan === 'angsur' ? Math.max(1, Number(data.jumlah_cicilan) || 1) : 1;
    const settings = get().settings || {};
    const maxCicilan = Math.max(1, Number(settings.pinjaman_max_cicilan) || 12);
    if (jenisPelunasan === 'angsur' && jumlahCicilan > maxCicilan) {
      const msg = `Jumlah cicilan maksimal ${maxCicilan} kali.`;
      alert(msg);
      return { success: false, msg };
    }
    const targetError = cekTargetUbahSkema({ jenis_pelunasan: jenisPelunasan, tgl_lunas: data.tgl_lunas }, todayStr());
    if (targetError) {
      alert(targetError);
      return { success: false, msg: targetError };
    }
    const note = (data.catatan || '').trim();
    let updated = null;
    get().setLoans(p => p.map(l => {
      if (l.id !== loanId) return l;
      const logLine = `Restruktur pembayaran ${todayStr()}: ${jenisPelunasan === 'angsur' ? `diangsur ${jumlahCicilan}x` : 'sekali lunas'}${note ? ` - ${note}` : ''}`;
      updated = {
        ...l,
        jenis_pelunasan: jenisPelunasan,
        jumlah_cicilan: jumlahCicilan,
        siklus_angsuran: data.siklus_angsuran || l.siklus_angsuran || 'bulanan',
        tgl_lunas: data.tgl_lunas || l.tgl_lunas || '',
        keterangan: [l.keterangan, logLine].filter(Boolean).join('\n'),
        restructured_at: now,
        restructure_note: note,
        updated_at: now,
      };
      return updated;
    }));
    return updated ? { success: true, loan: updated } : { success: false, msg: 'Pinjaman tidak ditemukan.' };
  },

  deleteLoan: (loanId) => get().setLoans(p => p.filter(l => l.id !== loanId)),

  approveLoan: (loanId, asBendahara = false) => {
    if (!get().isSpEnabled()) {
      alert(get().getSpDisabledMessage());
      return;
    }
    if (!get().ensureFreshLoanData()) return { success: false, msg: 'Data terbaru sedang dimuat.' };
    const { loans, settings, funds, setTransferReports } = get();
    const loan = loans.find(l => l.id === loanId);
    if (!loan) return;
    const fin = get().getFin();
    if (settings?.approval_2tahap && !asBendahara && loan.status === 'PENDING') {
      get().setLoans(p => p.map(l => l.id === loanId ? { ...l, status: 'MENUNGGU_BENDAHARA', tanggal_disetujui_admin: todayStr() } : l));
      return;
    }
    if (fin.danaArsedia < loan.jumlah) { alert('Dana tersedia tidak mencukupi'); return; }
    const proporsi = funds.reduce((o, f) => ({ ...o, [f.id]: 0 }), {});
    const fundQueue = [...funds]
      .filter(f => f.bisa_dipinjam !== false && !f.id.startsWith('FUND-'))
      .sort((a, b) => {
        if (a.id === 'SP') return -1;
        if (b.id === 'SP') return 1;
        return (fin.loanCapacityByFund?.[b.id] || 0) - (fin.loanCapacityByFund?.[a.id] || 0);
      });
    let remainingLoan = Number(loan.jumlah) || 0;

    fundQueue.forEach(f => {
      if (remainingLoan <= 0) return;
      const capacity = fin.loanCapacityByFund?.[f.id] || 0;
      const used = Math.min(remainingLoan, capacity);
      proporsi[f.id] = loan.jumlah > 0 ? used / loan.jumlah : 0;
      remainingLoan -= used;
    });

    if (remainingLoan > 1) { alert('Dana tersedia tidak mencukupi'); return; }
    const calculatedFee = settings?.admin_fee_aktif ? Math.round(loan.jumlah * (settings.admin_fee_persen / 100)) : 0;
    const adminFee = settings?.admin_fee_aktif ? Math.max(calculatedFee, settings.admin_fee_minimal || 0) : 0;
    
    get().setLoans(p => p.map(l => l.id === loanId ? { ...l, status: 'DISETUJUI', tanggal_disetujui: todayStr(), proporsi, admin_fee: adminFee, admin_fee_lunas: false } : l));
    
    // Kirim notifikasi disetujui
    setTransferReports(p => [{
      id: uid(), warga_id: loan.warga_id, status: 'DISETUJUI', label: `Pengajuan Pinjaman: ${loan.tujuan || 'Tanpa Tujuan'}`,
      nominal: loan.jumlah, tgl: todayStr(), read: false, type: 'loan_status'
    }, ...p]);
    kabariWarga('pinjaman_disetujui', { tenantId: loan.tenant_id || get().activeCommunityId, wargaId: loan.warga_id, id: loanId });
  },

  loanDisbursements: {},
  cairkanLoan: async (loanId, bukti = '', metode = '') => {
    if (!get().isSpEnabled()) {
      return { success: false, msg: get().getSpDisabledMessage() };
    }
    if (!get().ensureFreshLoanData()) return { success: false, msg: 'Data terbaru sedang dimuat.' };
    const { loans, activeCommunityId: tenantId } = get();
    const loan = loans.find(l => l.id === loanId);
    if (!loan || !isValidTenantId(tenantId) || (loan.tenant_id && loan.tenant_id !== tenantId)) {
      return { success: false, msg: 'Pinjaman atau komunitas tidak valid. Muat ulang data.' };
    }
    if (get().loanDisbursements[loanId]) return { success: false, msg: 'Pencairan sedang diproses.' };
    set(state => ({ loanDisbursements: { ...state.loanDisbursements, [loanId]: true } }));
    const buktiUrl = typeof bukti === 'string' ? bukti : (bukti?.url || '');
    try {
      const potong = loan.admin_fee_dipotong === true && !loan.admin_fee_lunas ? Number(loan.admin_fee) || 0 : 0;
      await simpanCaraCair('loans', { settings: get().settings, tenant: tenantId, id: loanId, metode, semula: loan.metode, jumlah: Number(loan.jumlah) - potong });
      const result = await disburseLoan({ tenantId, loanId, date: todayStr(), proof: buktiUrl, actor: getCurrentInputActor() || {} });
      if (get().activeCommunityId !== tenantId) {
        return { success: false, msg: 'Pencairan tersimpan, tetapi komunitas aktif berubah. Muat ulang komunitas asal.' };
      }
      const nextLoans = get().loans.map(l => l.id === loanId ? result.loan : l);
      ls.s('loans', nextLoans);
      set({ loans: nextLoans });
      get().applyCommittedFundTransfer(result);
      await get().refreshFinancialFromCloud(tenantId);
      if (!result.duplicate && get().activeCommunityId === tenantId) get().setTransferReports(p => [{
        id: uid(), warga_id: loan.warga_id, status: 'DICAIRKAN', label: `Dana Pinjaman Cair: ${loan.tujuan}`,
        nominal: loan.jumlah, tgl: todayStr(), read: false, type: 'loan_status'
      }, ...p]);
      if (!result.duplicate) kabariWarga('pinjaman_cair', { tenantId, wargaId: loan.warga_id, id: loanId });
      return { success: true, duplicate: result.duplicate };
    } catch (error) {
      if (get().activeCommunityId === tenantId) Promise.resolve(get().refreshLoanDataFromCloud(tenantId)).catch(() => {});
      return { success: false, msg: error.message || 'Pencairan gagal. Muat ulang data dan periksa sebelum mencoba lagi.' };
    } finally {
      set(state => {
        const next = { ...state.loanDisbursements };
        delete next[loanId];
        return { loanDisbursements: next };
      });
    }
  },

  rejectLoan: (loanId, alasan = '') => {
    if (!get().isSpEnabled()) {
      alert(get().getSpDisabledMessage());
      return;
    }
    if (!get().ensureFreshLoanData()) return { success: false, msg: 'Data terbaru sedang dimuat.' };
    const { loans, setTransferReports } = get();
    const loan = loans.find(l => l.id === loanId);
    get().setLoans(p => p.map(l => l.id === loanId ? { ...l, status: 'DITOLAK', alasan_tolak: alasan, tanggal_ditolak: todayStr() } : l));
    
    if (loan) {
      setTransferReports(p => [{
        id: uid(), warga_id: loan.warga_id, status: 'DITOLAK', label: `Pinjaman Ditolak: ${loan.tujuan}`,
        nominal: loan.jumlah, tgl: todayStr(), read: false, type: 'loan_status', alasan
      }, ...p]);
      kabariWarga('pinjaman_ditolak', { tenantId: loan.tenant_id || get().activeCommunityId, wargaId: loan.warga_id, id: loanId });
    }
  },

  // ── Payments ──────────────────────────────────────────────────
  setPayments: (p) => {
    const newP = typeof p === 'function' ? p(get().payments) : p;
    ls.s('payments', newP);
    set({ payments: newP });
    sync.payments(newP, get().activeCommunityId);
  },

  syncLoansAndPaymentsToCloud: async () => {
    const { loans, payments, activeCommunityId } = get();
    const tenantId = getReliableTenantId(activeCommunityId);
    if (tenantId && tenantId !== activeCommunityId) {
      set({ activeCommunityId: tenantId });
      localStorage.setItem('dw_active_comm_id', tenantId);
    }
    const loanResult = await sync.loans(loans, tenantId);
    const paymentResult = await sync.payments(payments, tenantId);
    return {
      success: loanResult?.success !== false && paymentResult?.success !== false,
      tenant_id: tenantId,
      loans: loanResult?.count ?? loans.length,
      payments: paymentResult?.count ?? payments.length,
      loanErrors: loanResult?.errors || [],
      paymentErrors: paymentResult?.errors || [],
    };
  },

  // Angsuran manual dari form pinjaman: pokok, bunga, biaya admin, riwayat pembayaran dan
  // sisa pinjaman disimpan server dalam satu transaksi (SQL 17/34). batchId dibuat sekali
  // per isi form, jadi kirim ulang setelah sinyal putus tidak mencatat dua kali.
  bayarAngsuran: async (loanId, { jumlah, admin = 0, bunga = 0, tgl, metode = 'cash', bukti = '', batchId } = {}) => {
    if (!get().isSpEnabled()) return { success: false, msg: get().getSpDisabledMessage() };
    const tenantId = get().activeCommunityId;
    const loan = get().loans.find(l => l.id === loanId);
    if (!loan || !isValidTenantId(tenantId) || (loan.tenant_id && loan.tenant_id !== tenantId)) {
      return { success: false, msg: 'Pinjaman atau komunitas tidak valid. Muat ulang data.' };
    }
    const label = loan.tujuan || 'Pinjaman';
    const items = [
      { jenis: 'angsuran', label, nominal: Number(jumlah) || 0, meta: { loan_id: loanId } },
      { jenis: 'bunga', label, nominal: Number(bunga) || 0, meta: { loan_id: loanId } },
      { jenis: 'biaya_admin', label, nominal: Number(admin) || 0, meta: { loan_id: loanId } },
    ].filter(item => item.jenis === 'angsuran' || item.nominal > 0);
    try {
      const data = await trackFinancialWrite(tenantId, () => postAdminMultiPayment({
        tenantId, batchId, wargaId: loan.warga_id, date: tgl || todayStr(), method: metode,
        items, proof: bukti, actor: getCurrentInputActor() || {},
      }).catch(error => { throw financialServerError(error, 'Angsuran gagal disimpan.'); }));
      if (get().activeCommunityId === tenantId) await get().refreshLoanDataFromCloud(tenantId);
      return { success: true, duplicate: !!data.duplicate };
    } catch (error) {
      if (get().activeCommunityId === tenantId) Promise.resolve(get().refreshLoanDataFromCloud(tenantId)).catch(() => {});
      return { success: false, msg: error?.message || 'Angsuran gagal disimpan.' };
    }
  },

  addPayment: (loanId, pokok, admin = 0, tgl, metode = 'cash', bukti = '', options = {}) => {
    if (!get().isSpEnabled()) {
      alert(get().getSpDisabledMessage());
      return;
    }
    const { loans } = get();
    const loan = loans.find(l => l.id === loanId);
    if (!loan) return;
    const tenantId = isValidTenantId(options.tenant_id)
      ? options.tenant_id
      : (isValidTenantId(loan.tenant_id) ? loan.tenant_id : getReliableTenantId(get().activeCommunityId));
    if (!isValidTenantId(tenantId)) {
      console.warn('[Payment] Add skipped: tenant_id belum valid.', { loanId, pokok, admin });
      alert('Komunitas belum terbaca. Pembayaran pinjaman tidak disimpan agar tidak masuk tenant default.');
      return;
    }
    if (tenantId !== get().activeCommunityId) {
      console.warn('[Payment] Add skipped: tenant pembayaran berbeda dari komunitas aktif.', {
        tenantId,
        activeCommunityId: get().activeCommunityId,
      });
      alert('Komunitas aktif berubah. Muat ulang data sebelum menyimpan pembayaran.');
      return;
    }
    
    // Pastikan angka benar-benar angka (cegah NaN dari typo kiriman data)
    const pokokBayar = Number(pokok) || 0;
    const adminBayar = Number(admin) || 0;
    // Bunga jatuh tempo ikut ditagih bersama pokok (0 untuk pinjaman tanpa bunga).
    const bungaBayar = punyaBunga(loan)
      ? Math.max(0, Number(options.bunga ?? bungaJatuhTempo(loan, pokokBayar)) || 0)
      : 0;
    const totalBayar = pokokBayar + adminBayar + bungaBayar;
    const tglFix = (tgl && tgl.includes('-')) ? tgl : todayStr();
    const metodeFix = String(metode || 'cash').toLowerCase() === 'transfer' ? 'transfer' : 'cash';
    const metodeLabel = metodeFix === 'transfer' ? 'Transfer' : 'Cash';
    const paymentMeta = {
      payment: { loan_id: loanId, metode: metodeFix },
      ...(options.entry_source ? { entry_source: options.entry_source } : {}),
      payment_method: metodeFix,
    };
    
    // 1. Catat Transaksi Pokok ke Buku Besar sesuai proporsi sumber dana pinjaman
    if (pokokBayar > 0) {
      getLoanFundAllocations(loan, pokokBayar).forEach(({ fundId, amount }) => {
        get().addTxn('ANGSURAN', fundId, amount, `Angsuran: ${loan.tujuan || 'Pinjaman'} (${loan.nama_peminjam}) - ${metodeLabel}`, tglFix, loan.warga_id, 'reguler', null, bukti, { skipFundUpdate: true, tenant_id: tenantId, metode: metodeFix, metadata: paymentMeta });
      });
    }
    
    // 1b. Catat Pendapatan Bunga ke dompet BUNGA
    if (bungaBayar > 0) {
      get().addTxn('LAIN_LAIN', BUNGA_FUND_ID, bungaBayar, `Pendapatan Bunga: ${loan.tujuan || 'Pinjaman'} (${loan.nama_peminjam}) - ${metodeLabel}`, tglFix, loan.warga_id, 'reguler', null, bukti, { tenant_id: tenantId, metode: metodeFix, metadata: paymentMeta, loan_id: loanId });
    }

    // 2. Catat Transaksi Jasa Admin ke Buku Besar
    if (adminBayar > 0) {
      get().addTxn('LAIN_LAIN', 'JASA_ADMIN', adminBayar, `Pendapatan Jasa Admin: ${loan.tujuan || 'Pinjaman'} (${loan.nama_peminjam}) - ${metodeLabel}`, tglFix, loan.warga_id, 'reguler', null, bukti, { tenant_id: tenantId, metode: metodeFix, metadata: paymentMeta, loan_id: loanId });
    }

    const pay = { 
      id: uid(), 
      tenant_id: tenantId,
      loan_id: loanId, 
      warga_id: loan.warga_id, 
      tanggal: tglFix, 
      jumlah_bayar: pokokBayar, 
      admin_fee_bayar: adminBayar, 
      ...(bungaBayar > 0 ? { bunga_bayar: bungaBayar } : {}),
      total_bayar: totalBayar, 
      metode: metodeFix, 
      bukti,
      created_at: new Date().toISOString() 
    };

    set(state => ({
      payments: [pay, ...state.payments],
      loans: state.loans.map(l => l.id === loanId ? { 
        ...l, 
        ...loanAfterPayment(l, pokokBayar, adminBayar, bungaBayar),
      } : l)
    }));

    // Simpan ke LocalStorage
    ls.s('payments', get().payments);
    ls.s('loans', get().loans);
    
    // Sync to Supabase
    sync.payments([pay], tenantId);
    // Sisa dihitung ulang dari data server terbaru, bukan dari salinan pinjaman di HP.
    Promise.resolve(sync.loanPayment(loanId, tenantId, pokokBayar, adminBayar, bungaBayar)).then(result => {
      if (result?.success && result.loan && get().activeCommunityId === tenantId) {
        const nextLoans = get().loans.map(l => l.id === loanId ? { ...l, ...result.loan } : l);
        ls.s('loans', nextLoans);
        set({ loans: nextLoans });
      }
    }).catch(err => console.error('[Sync] Loan payment error:', err));
  },

  // ── Withdrawals ───────────────────────────────────────────────
  setWithdrawals: (w) => {
    const prevW = get().withdrawals;
    const newW = typeof w === 'function' ? w(prevW) : w;
    ls.s('withdrawals', newW);
    set({ withdrawals: newW });
    // Kirim HANYA penarikan yang berubah; perubahan status berlaku kalau status di
    // server masih sama. Salinan lama di HP tidak bisa menimpa penarikan lain.
    const tenantId = get().activeCommunityId;
    const { inserts, patches } = diffWithdrawals(prevW, newW);
    if (inserts.length) sync.withdrawals(inserts, tenantId);
    if (patches.length) {
      Promise.all(patches.map(p => sync.withdrawalPatch(p.id, p.patch, p.tenant_id || tenantId, { expectStatus: p.expectStatus })))
        .then(results => {
          if ((results || []).some(r => r?.stale) && get().activeCommunityId === tenantId) {
            alert('Data penarikan sudah diubah di HP lain. Data dimuat ulang, periksa lagi sebelum melanjutkan.');
            get().refreshLoanDataFromCloud?.(tenantId);
          }
        })
        .catch(err => console.error('[Sync] Withdrawal patch batch error:', err));
    }
  },

  submitWithdrawal: (warga_id, nama_penarik, jumlah, ket, metode = 'cash', nama_rek = '', no_rek = '', bank = '', allocation = [], jenis_simpanan = 'reguler') => {
    if (!get().isSpEnabled()) {
      alert(get().getSpDisabledMessage());
      return { success: false, msg: get().getSpDisabledMessage() };
    }
    if (!get().ensureFreshLoanData()) return { success: false, msg: 'Data terbaru sedang dimuat.' };
    const targets = (allocation && allocation.length > 0)
      ? allocation
      : [{ warga_id, nama: nama_penarik, jumlah }];
    const activeWd = (get().withdrawals || []).find(w => (
      ['PENDING', 'DISETUJUI'].includes(w.status)
      && (w.jenis_simpanan || 'reguler') === jenis_simpanan
      && targets.some(t => penarikanMenyangkut(w, t.warga_id))
    ));
    if (activeWd) {
      const lockedName = activeWd.nama_penarik || activeWd.nama || targets.find(t => penarikanMenyangkut(activeWd, t.warga_id))?.nama || 'rekening ini';
      const msg = `${lockedName} masih punya penarikan yang sedang diproses. Tunggu selesai dulu sebelum mengajukan penarikan baru.`;
      alert(msg);
      return { success: false, msg };
    }
    const amount = Number(jumlah);
    if (!Number.isFinite(amount) || amount <= 0) {
      const msg = 'Nominal penarikan harus lebih dari nol.';
      alert(msg);
      return { success: false, msg };
    }
    // Batas = kas SP + talangan yang masih mungkin dari dompet lain (SQL 15).
    const withdrawalCapacity = getWithdrawalCapacity(get().getFin(), get().withdrawals);
    if (amount > withdrawalCapacity.maxWithdrawal) {
      const msg = `Kas Simpan Pinjam saat ini belum mencukupi untuk penarikan tersebut. Silakan ajukan nominal maksimal ${fmt(withdrawalCapacity.maxWithdrawal)}, atau hubungi Admin/Bendahara.`;
      alert(msg);
      return { success: false, msg };
    }
    const wd = { 
      id: uid(), warga_id, nama_penarik, jumlah: amount, keterangan: ket, 
      metode, nama_rek, no_rek, bank, allocation, jenis_simpanan,
      tanggal: todayStr(), status: 'PENDING', created_at: new Date().toISOString() 
    };
    get().setWithdrawals(p => [wd, ...p]);
    return { success: true, withdrawal: wd };
  },

  // Admin menyetujui penarikan. Kalau kas SP kurang, admin wajib memilih dompet
  // penalang (talanganPlan) yang totalnya pas dengan kekurangan. Penarikan yang
  // sudah DISETUJUI boleh diatur ulang talangannya sebelum dicairkan.
  approveWithdrawal: (wdId, talanganPlan = []) => {
    if (!get().isSpEnabled()) {
      alert(get().getSpDisabledMessage());
      return { success: false, msg: get().getSpDisabledMessage() };
    }
    if (!get().ensureFreshLoanData()) return { success: false, msg: 'Data terbaru sedang dimuat.' };
    const { withdrawals } = get();
    const wd = withdrawals.find(w => w.id === wdId);
    if (!wd || !['PENDING', 'DISETUJUI'].includes(wd.status)) {
      return { success: false, msg: 'Pengajuan penarikan tidak ditemukan atau sudah diproses.' };
    }

    const fin = get().getFin();
    const shortfall = getWithdrawalShortfall(fin, withdrawals, wd);
    let plan = [];
    if (shortfall > 0) {
      const capacityByFund = getTalanganCapacityByFund(fin, withdrawals, wdId);
      const check = validateTalanganPlan(talanganPlan, shortfall, capacityByFund, fin.funds);
      if (!check.valid) {
        const msg = check.errors[0];
        alert(msg);
        return { success: false, msg };
      }
      plan = check.items.map(item => ({ fund_id: item.fund_id, jumlah: Math.round(Number(item.jumlah)) }));
    }

    // Status DISETUJUI berarti lampu hijau, tapi saldo belum terpotong di ledger.
    // Talangan baru dipindahkan saat bendahara mencairkan.
    get().setWithdrawals(p => p.map(w => {
      if (w.id !== wdId) return w;
      const next = { ...w, status: 'DISETUJUI', tanggal_approve: w.tanggal_approve || todayStr() };
      if (plan.length) next.talangan_plan = plan;
      else if (w.talangan_plan) next.talangan_plan = null;
      return next;
    }));
    // Mengatur ulang talangan pada penarikan yang sudah disetujui tidak dikabarkan lagi.
    if (wd.status === 'PENDING') kabariWarga('penarikan_disetujui', { tenantId: wd.tenant_id || get().activeCommunityId, wargaId: wd.warga_id, id: wdId });
    return { success: true, talangan: plan };
  },

  withdrawalDisbursements: {},
  // Pencairan di server: status penarikan dan transaksi keluar tersimpan bersamaan.
  cairkanWithdrawalDiServer: async (wdId, buktiAdmin, cairkan, metode = '') => {
    const { activeCommunityId: tenantId } = get();
    if (!isValidTenantId(tenantId)) return { success: false, msg: 'Komunitas belum terbaca. Muat ulang data.' };
    if (get().withdrawalDisbursements[wdId]) return { success: false, msg: 'Pencairan sedang diproses.' };
    set(state => ({ withdrawalDisbursements: { ...state.withdrawalDisbursements, [wdId]: true } }));
    const proof = typeof buktiAdmin === 'string' ? buktiAdmin : JSON.stringify(buktiAdmin || '');
    try {
      const wd = get().withdrawals.find(w => w.id === wdId);
      await simpanCaraCair('withdrawals', { settings: get().settings, tenant: tenantId, id: wdId, metode, semula: wd?.metode, jumlah: Number(wd?.jumlah) || 0 });
      const result = await cairkan({
        tenantId, withdrawalId: wdId, date: todayStr(), proof, actor: getCurrentInputActor() || {},
      });
      if (get().activeCommunityId !== tenantId) {
        return { success: false, msg: 'Pencairan tersimpan, tetapi komunitas aktif berubah. Muat ulang komunitas asal.' };
      }
      // Server sudah menyimpan status penarikan; perbarui tampilan lokal tanpa kirim ulang.
      const nextWithdrawals = get().withdrawals.map(w => w.id === wdId ? { ...w, ...result.withdrawal } : w);
      ls.s('withdrawals', nextWithdrawals);
      set({ withdrawals: nextWithdrawals });
      get().applyCommittedFundTransfer(result);
      await get().refreshFinancialFromCloud(tenantId);
      if (!result.duplicate) kabariWarga('penarikan_cair', { tenantId, wargaId: wd?.warga_id, id: wdId });
      return { success: true, duplicate: result.duplicate };
    } catch (error) {
      const msg = error?.message || 'Pencairan gagal. Muat ulang data dan periksa sebelum mencoba lagi.';
      // Bisa jadi sudah diproses di HP lain atau jawabannya tidak sampai: ambil data terbaru.
      if (get().activeCommunityId === tenantId) Promise.resolve(get().refreshLoanDataFromCloud(tenantId)).catch(() => {});
      alert(msg);
      return { success: false, msg };
    } finally {
      set(state => {
        const next = { ...state.withdrawalDisbursements };
        delete next[wdId];
        return { withdrawalDisbursements: next };
      });
    }
  },

  // Pelunasan talangan manual oleh admin, dari kas SP yang ada.
  lunasiTalanganManual: async (fundId, amount) => {
    if (!get().isSpEnabled()) return { success: false, msg: get().getSpDisabledMessage() };
    const { activeCommunityId: tenantId } = get();
    if (!isValidTenantId(tenantId)) return { success: false, msg: 'Komunitas belum terbaca. Muat ulang data.' };
    const nominal = Math.round(Number(amount) || 0);
    if (nominal <= 0) return { success: false, msg: 'Nominal pelunasan harus lebih dari nol.' };
    const sisa = getTalanganOutstanding(get().txns).byFund[fundId]?.sisa || 0;
    if (nominal > sisa) return { success: false, msg: `Nominal melebihi sisa talangan (${fmt(sisa)}).` };
    const kasSp = getSpWithdrawalLiquidity(get().getFin(), get().withdrawals).availableCash;
    if (nominal > kasSp) return { success: false, msg: `Kas SP tersedia hanya ${fmt(kasSp)}.` };
    try {
      const result = await lunasiTalanganSp({
        tenantId, requestId: uid(), fundId, amount: nominal, date: todayStr(), actor: getCurrentInputActor() || {},
      });
      if (get().activeCommunityId !== tenantId) return { success: false, msg: 'Komunitas aktif berubah. Muat ulang data.' };
      get().applyCommittedFundTransfer(result);
      await get().refreshFinancialFromCloud(tenantId);
      return { success: true };
    } catch (error) {
      return { success: false, msg: error?.message || 'Pelunasan talangan gagal. Muat ulang data sebelum mencoba lagi.' };
    }
  },

  cairkanWithdrawal: async (wdId, buktiAdmin, metode = '') => {
    if (!get().isSpEnabled()) {
      alert(get().getSpDisabledMessage());
      return { success: false, msg: get().getSpDisabledMessage() };
    }
    if (!get().ensureFreshLoanData()) return { success: false, msg: 'Data terbaru sedang dimuat.' };
    if (!buktiAdmin) {
      const msg = 'Wajib upload bukti pencairan (foto/screenshot)!';
      alert(msg);
      return { success: false, msg };
    }
    
    const { withdrawals } = get();
    const wd = withdrawals.find(w => w.id === wdId);
    if (!wd || wd.status !== 'DISETUJUI') return { success: false, msg: 'Pengajuan penarikan tidak ditemukan atau belum disetujui.' };

    // Penarikan dengan talangan dicairkan di server dalam satu transaksi (SQL 15).
    if (getWithdrawalTalanganPlan(wd).length > 0) return get().cairkanWithdrawalDiServer(wdId, buktiAdmin, cairkanPenarikanTalangan, metode);

    const spLiquidity = getSpWithdrawalLiquidity(get().getFin(), withdrawals, wdId);
    if (Number(wd.jumlah) > spLiquidity.availableCash) {
      const msg = `Pencairan ditunda karena Kas SP tersedia hanya ${fmt(spLiquidity.availableCash)}. Minta admin mengatur talangan dari kas lain terlebih dahulu.`;
      alert(msg);
      return { success: false, msg };
    }
    
    // Saldo tiap warga dan kas SP dicek ulang di server dari data terbaru (SQL 44).
    return get().cairkanWithdrawalDiServer(wdId, buktiAdmin, cairkanPenarikan, metode);
  },

  rejectWithdrawal: (wdId, alasan = '') => {
    if (!get().isSpEnabled()) {
      alert(get().getSpDisabledMessage());
      return;
    }
    if (!get().ensureFreshLoanData()) return { success: false, msg: 'Data terbaru sedang dimuat.' };
    const wd = get().withdrawals.find(w => w.id === wdId);
    get().setWithdrawals(p => p.map(w => w.id === wdId ? { ...w, status: 'DITOLAK', alasan_tolak: alasan, tanggal_ditolak: todayStr() } : w));
    if (wd) kabariWarga('penarikan_ditolak', { tenantId: wd.tenant_id || get().activeCommunityId, wargaId: wd.warga_id, id: wdId });
  },

  // ── Transfer Reports ──────────────────────────────────────────
  setTransferReports: (r) => {
    const prevReports = get().transferReports;
    const newR = typeof r === 'function' ? r(prevReports) : r;
    const tenantId = getReliableTenantId(get().activeCommunityId);
    const safeReports = (newR || []).map(report => ({
      ...report,
      tenant_id: isValidTenantId(report?.tenant_id) ? report.tenant_id : tenantId,
    }));
    ls.s('transfer_reports', laporanUntukCache(safeReports));
    set({ transferReports: safeReports });
    if (!isValidTenantId(tenantId)) {
      console.warn('[TransferReports] Sync skipped: tenant_id belum valid.', { tenantId });
      return;
    }
    const changedReports = pickChangedRows('transfer_reports', prevReports, safeReports);
    if (changedReports.length) sync.transferReports(changedReports, tenantId);
  },

  pasangLaporanLokal: (laporan) => {
    const daftar = pasangLaporan(get().transferReports, laporan);
    ls.s('transfer_reports', laporanUntukCache(daftar));
    set({ transferReports: daftar });
  },

  // Draf laporan warga: langsung tampil di HP, dikirim ke server di belakang.
  simpanDrafLaporan: (laporan) => {
    const tenantId = getReliableTenantId(get().activeCommunityId);
    const komunitas = get().activeCommunityId;
    const draf = { ...laporan, status: 'DRAFT', tenant_id: isValidTenantId(laporan?.tenant_id) ? laporan.tenant_id : tenantId };
    get().pasangLaporanLokal(draf);
    if (!isValidTenantId(draf.tenant_id)) return;
    sync.laporanWarga(draf, draf.tenant_id).then(hasil => {
      if (!hasil?.sudahAda || get().activeCommunityId !== komunitas) return;
      // Sudah dikirim dari HP lain: tampilkan status server.
      const lokal = (get().transferReports || []).find(r => r.id === draf.id);
      if (lokal?.status === 'DRAFT') get().pasangLaporanLokal({ id: draf.id, status: hasil.status });
    });
  },

  // Kirim laporan ke pengurus. Baru tampil "Menunggu" setelah server menerimanya.
  kirimLaporanTransfer: async (laporan) => {
    const tenantId = getReliableTenantId(get().activeCommunityId);
    const komunitas = get().activeCommunityId;
    const kiriman = {
      ...laporan,
      status: 'MENUNGGU_KONFIRMASI',
      tenant_id: isValidTenantId(laporan?.tenant_id) ? laporan.tenant_id : tenantId,
    };
    if (!isValidTenantId(kiriman.tenant_id)) return { success: false, msg: 'Komunitas belum terbaca. Kembali ke Hub, buka komunitas lagi, lalu kirim ulang.' };
    const hasil = await sync.laporanWarga(kiriman, kiriman.tenant_id);
    if (!hasil?.success) {
      const ditolak = hasil?.error?.hint === 'kunci_uang' && hasil.error.message;
      return { success: false, msg: ditolak || PESAN_LAPORAN_BELUM_TERKIRIM };
    }
    if (get().activeCommunityId === komunitas) get().pasangLaporanLokal({ ...kiriman, status: hasil.status || kiriman.status });
    return { success: true, status: hasil.status };
  },

  updateTransferReport: (reportId, patch) => {
    let updatedReport = null;
    const tenantId = getReliableTenantId(get().activeCommunityId);
    const nextReports = (get().transferReports || []).map(report => {
      if (report.id !== reportId) return report;
      const nextPatch = typeof patch === 'function' ? patch(report) : patch;
      updatedReport = {
        ...report,
        ...nextPatch,
        tenant_id: isValidTenantId(nextPatch?.tenant_id)
          ? nextPatch.tenant_id
          : (isValidTenantId(report?.tenant_id) ? report.tenant_id : tenantId),
      };
      return updatedReport;
    });

    if (!updatedReport) return null;
    ls.s('transfer_reports', laporanUntukCache(nextReports));
    set({ transferReports: nextReports });

    const targetTenantId = isValidTenantId(updatedReport.tenant_id) ? updatedReport.tenant_id : tenantId;
    if (!isValidTenantId(targetTenantId)) {
      console.warn('[TransferReports] Single sync skipped: tenant_id belum valid.', { reportId });
      return updatedReport;
    }
    sync.transferReport(updatedReport, targetTenantId);
    return updatedReport;
  },

  deleteTransferReport: (reportId) => {
    if (!reportId) return;
    const currentReports = get().transferReports || [];
    const deletedReport = currentReports.find(report => report.id === reportId);
    const nextReports = currentReports.filter(report => report.id !== reportId);
    const tenantId = getReliableTenantId(get().activeCommunityId);
    const targetTenantId = isValidTenantId(deletedReport?.tenant_id) ? deletedReport.tenant_id : tenantId;

    ls.s('transfer_reports', laporanUntukCache(nextReports));
    set({ transferReports: nextReports });

    if (!isValidTenantId(targetTenantId)) {
      console.warn('[TransferReports] Delete sync skipped: tenant_id belum valid.', { reportId });
      return;
    }
    sync.deleteTransferReport(reportId, targetTenantId);
  },

  // ── Kas Dawis / Koordinator ───────────────────────────────────
  setDawisCollections: (r) => {
    const prevR = get().dawisCollections;
    const newR = typeof r === 'function' ? r(prevR) : r;
    ls.s('dawis_collections', newR);
    set({ dawisCollections: newR });
    const changedR = pickChangedRows('dawis_collections', prevR, newR);
    if (changedR.length && sync.dawisCollections) sync.dawisCollections(changedR, get().activeCommunityId);
  },

  addDawisCollectionItem: (data = {}, actor = {}) => {
    const result = get().addDawisCollectionItems([data], actor);
    return result?.success
      ? { success: true, item: result.items?.[0] }
      : result;
  },

  addDawisCollectionItems: (rows = [], actor = {}) => {
    const inputRows = (Array.isArray(rows) ? rows : [rows]).filter(Boolean);
    if (!inputRows.length) return { success: false, msg: 'Belum ada item penerimaan untuk disimpan.' };

    const dawis = inputRows[0]?.dawis || actor.dawis || '';
    if (!dawis) return { success: false, msg: 'Dawis koordinator belum terbaca.' };

    for (const data of inputRows) {
      const itemType = data.itemType || 'iuran';
      if (!data.dana || !data.jumlah || Number(data.jumlah) <= 0) return { success: false, msg: 'Data penerimaan belum lengkap.' };
      if (itemType === 'iuran' && (!data.warga_id || !data.bulan)) return { success: false, msg: 'Data iuran belum lengkap.' };
      if (itemType === 'arisan' && !data.warga_id) return { success: false, msg: 'Data setoran arisan belum lengkap.' };
    }

    const collections = get().dawisCollections || [];
    const lockedIuran = new Set();
    collections
      .filter(batch => ['draft', 'submitted', 'accepted'].includes(batch.status))
      .forEach(batch => (batch.items || []).forEach(item => {
        if ((item.itemType || 'iuran') !== 'iuran') return;
        lockedIuran.add(`${item.warga_id}__${item.dana}__${item.bulan}`);
      }));
    (get().txns || [])
      .filter(txn => txn.metadata?.dawisCollection && txn.jenis_txn === 'IURAN' && txn.warga_id && txn.dana && txn.bulan)
      .forEach(txn => lockedIuran.add(`${txn.warga_id}__${txn.dana}__${txn.bulan}`));

    const incomingIuran = new Set();
    for (const data of inputRows) {
      const itemType = data.itemType || 'iuran';
      if (itemType !== 'iuran') continue;
      const key = `${data.warga_id}__${data.dana}__${data.bulan}`;
      if (lockedIuran.has(key) || incomingIuran.has(key)) {
        return { success: false, msg: 'Iuran ini sudah ada di Kas Dawis atau sudah disetor.' };
      }
      incomingIuran.add(key);
    }

    const now = new Date().toISOString();
    const coordinatorId = actor.id || actor.warga_id || actor.hp || '';
    const coordinatorName = actor.nama || actor.name || `Koordinator ${dawis}`;
    const items = inputRows.map(data => {
      const itemType = data.itemType || 'iuran';
      return {
        id: uid(),
        itemType,
        warga_id: data.warga_id || null,
        dana: data.dana,
        jenis_iuran_id: data.jenis_iuran_id || data.dana,
        bulan: data.bulan || null,
        jumlah: Number(data.jumlah || 0),
        ket: data.ket || '',
        label: data.label || '',
        arisan_id: data.arisan_id || null,
        arisan_nama: data.arisan_nama || '',
        round_no: data.round_no || null,
        metadata: data.metadata || null,
        bukti: data.bukti || '',
        tgl: data.tgl || todayStr(),
        status: 'collected',
        created_at: now,
      };
    });

    const draft = collections.find(batch => (
      batch.status === 'draft' && batch.dawis === dawis && (batch.coordinatorId || '') === coordinatorId
    ));
    const next = draft
      ? collections.map(batch => batch.id === draft.id ? {
          ...batch,
          items: [...(batch.items || []), ...items],
          updated_at: now,
        } : batch)
      : [{
          id: 'dawis_batch_' + uid(),
          dawis,
          coordinatorId,
          coordinatorName,
          depositorName: '',
          paymentMethod: 'cash',
          paymentProof: '',
          status: 'draft',
          items,
          created_at: now,
          updated_at: now,
        }, ...collections];
    get().setDawisCollections(next);
    return { success: true, items };
  },

  submitDawisCollectionBatch: (batchId, data = {}) => {
    const batch = (get().dawisCollections || []).find(item => item.id === batchId);
    if (!batch || batch.status !== 'draft') return { success: false, msg: 'Batch Kas Dawis tidak ditemukan.' };
    if (!(batch.items || []).length) return { success: false, msg: 'Belum ada item penerimaan untuk disetor.' };
    const now = new Date().toISOString();
    get().setDawisCollections(list => list.map(item => item.id === batchId ? {
      ...item,
      status: 'submitted',
      submittedAt: now,
      depositorName: data.depositorName || item.coordinatorName || '',
      paymentMethod: data.paymentMethod || 'cash',
      paymentProof: data.paymentProof || '',
      notes: data.notes || item.notes || '',
      items: (item.items || []).map(row => ({ ...row, status: 'submitted' })),
      updated_at: now,
    } : item));
    get().setToast('Setoran Kas Dawis dikirim ke bendahara.', 'success');
    return { success: true };
  },

  acceptDawisCollectionBatch: (batchId, receiverName = '') => {
    const batch = (get().dawisCollections || []).find(item => item.id === batchId);
    if (!batch || batch.status !== 'submitted') return { success: false, msg: 'Setoran tidak ditemukan.' };
    const txIds = [];
    const acceptedAt = new Date().toISOString();
    const receiverActor = getCurrentInputActor() || {};
    const receiverLabel = receiverName || receiverActor.nama || 'Bendahara';
    const findExistingDawisTxn = (item = {}) => {
      const itemType = item.itemType || 'iuran';
      const txnType = itemType === 'lain_lain' ? 'LAIN_LAIN' : 'IURAN';
      const dana = itemType === 'lain_lain' ? 'LL' : item.dana;
      const bulan = (itemType === 'iuran' || itemType === 'arisan') ? (item.bulan || '') : '';
      return (get().txns || []).find(txn => (
        txn.metadata?.dawisCollection?.itemId === item.id
        || (
          txn.metadata?.dawisCollection
          && txn.jenis_txn === txnType
          && (txn.warga_id || '') === (item.warga_id || '')
          && (txn.dana || '') === (dana || '')
          && (txn.bulan || '') === bulan
          && Number(txn.jumlah || 0) === Number(item.jumlah || 0)
        )
      ));
    };
    (batch.items || []).forEach(item => {
      const existingTxn = findExistingDawisTxn(item);
      if (existingTxn?.id) {
        txIds.push(existingTxn.id);
        return;
      }
      const itemType = item.itemType || 'iuran';
      const txnType = itemType === 'lain_lain' ? 'LAIN_LAIN' : 'IURAN';
      const dana = itemType === 'lain_lain' ? 'LL' : item.dana;
      const bulan = (itemType === 'iuran' || itemType === 'arisan') ? item.bulan : null;
      const fallbackKet = itemType === 'arisan'
        ? `Setoran Arisan: ${item.arisan_nama || item.label || 'Arisan'}`
        : itemType === 'lain_lain'
          ? (item.label || 'Penerimaan lain-lain')
          : `Setoran Kas Dawis ${batch.dawis}`;
      const metadata = {
        ...(item.metadata || {}),
        dawisCollection: {
          batchId: batch.id,
          itemId: item.id || '',
          dawis: batch.dawis || '',
          coordinatorId: batch.coordinatorId || '',
          coordinatorName: batch.coordinatorName || `Koordinator ${batch.dawis || ''}`.trim(),
          depositorName: batch.depositorName || batch.coordinatorName || '',
          paymentMethod: batch.paymentMethod || 'cash',
          submittedAt: batch.submittedAt || '',
          acceptedAt,
          acceptedById: receiverActor.id || '',
          acceptedByName: receiverLabel,
          acceptedByRoles: receiverActor.roles?.length ? receiverActor.roles : ['bendahara'],
        },
      };
      const txn = get().addTxn(txnType, dana, item.jumlah, item.ket || fallbackKet, item.tgl || todayStr(), item.warga_id || null, 'reguler', bulan, item.bukti || batch.paymentProof || '', {
        input_by: {
          id: receiverActor.id || '',
          nama: receiverLabel,
          roles: receiverActor.roles?.length ? receiverActor.roles : ['bendahara'],
        },
        arisan_id: item.arisan_id || item.metadata?.arisan?.arisan_id || null,
        round_no: item.round_no || item.metadata?.arisan?.round_no || null,
        metadata,
      });
      if (txn?.id) txIds.push(txn.id);
    });
    get().setDawisCollections(list => list.map(item => item.id === batchId ? {
      ...item,
      status: 'accepted',
      acceptedAt,
      acceptedBy: receiverLabel,
      transactionIds: txIds,
      items: (item.items || []).map(row => ({ ...row, status: 'accepted' })),
      updated_at: acceptedAt,
    } : item));
    get().setToast('Setoran Kas Dawis diterima dan masuk kas resmi.', 'success');
    return { success: true, transactionIds: txIds };
  },

  rejectDawisCollectionBatch: (batchId, reason = '') => {
    const batch = (get().dawisCollections || []).find(item => item.id === batchId);
    if (!batch || batch.status !== 'submitted') return { success: false, msg: 'Setoran tidak ditemukan.' };
    const now = new Date().toISOString();
    get().setDawisCollections(list => list.map(item => item.id === batchId ? {
      ...item,
      status: 'rejected',
      rejectedAt: now,
      rejectedBy: getCurrentInputActor()?.nama || 'Bendahara',
      rejectReason: reason,
      coordinatorReadAt: '',
      items: (item.items || []).map(row => ({ ...row, status: 'rejected', coordinatorReadAt: '' })),
      updated_at: now,
    } : item));
    get().setToast('Setoran Kas Dawis ditolak.', 'info');
    return { success: true };
  },

  markDawisCollectionRead: (batchId) => {
    if (!batchId) return;
    const now = new Date().toISOString();
    get().setDawisCollections(list => list.map(item => item.id === batchId ? {
      ...item,
      coordinatorReadAt: item.coordinatorReadAt || now,
      items: (item.items || []).map(row => ({ ...row, coordinatorReadAt: row.coordinatorReadAt || now })),
      updated_at: now,
    } : item));
  },

  // ── Arisan Actions ──────────────────────────────────────────
  setArisans: (fn) => set(p => {
    const tenantId = getReliableTenantId(get().activeCommunityId);
    const next = typeof fn === 'function' ? fn(p.arisans) : fn;
    if (!isValidTenantId(tenantId)) {
      console.warn('[Arisan] Update skipped: tenant_id belum valid.', next);
      return { arisans: p.arisans };
    }

    const sameTenant = (next || []).filter(a => !isValidTenantId(a?.tenant_id) || a.tenant_id === tenantId);
    // Hanya grup yang berubah yang dikirim ke server (lihat ANALISIS-ARISAN-TERTIMPA-2026-12-08.md).
    const prevById = new Map((p.arisans || []).map(a => [a.id, a]));
    const changed = sameTenant.filter(a => prevById.get(a.id) !== a);
    const normalized = sameTenant.map(a => normalizeArisanData(a, tenantId));

    ls.s('arisans', normalized);
    if (changed.length > 0) {
      const changedIds = new Set(changed.map(a => a.id));
      const baseUpdatedAt = Object.fromEntries(changed
        .filter(a => prevById.has(a.id) && prevById.get(a.id)?.updated_at)
        .map(a => [a.id, prevById.get(a.id).updated_at]));
      sync.arisans(normalized.filter(a => changedIds.has(a.id)), tenantId, {
        baseUpdatedAt,
        onSaved: (id, updatedAt) => get().patchArisanFromServer(id, { updated_at: updatedAt }),
        onStale: (serverRow, id) => {
          if (serverRow) get().patchArisanFromServer(id, serverRow, true);
          alert('Data arisan ini baru saja diubah dari perangkat lain, jadi perubahan terakhir belum tersimpan. Data terbaru sudah dimuat, silakan ulangi langkah terakhir.');
        },
      });
    }
    return { arisans: normalized };
  }),

  // Menerapkan data arisan dari server ke state lokal tanpa mengirim balik ke server.
  patchArisanFromServer: (id, data, replace = false) => set(p => {
    let found = false;
    const next = (p.arisans || []).map(a => {
      if (a.id !== id) return a;
      found = true;
      return replace ? normalizeArisanData(data, a.tenant_id) : { ...a, ...data };
    });
    if (!found) return {};
    ls.s('arisans', next);
    return { arisans: next };
  }),
  
  // pesertaAwal ikut dalam satu kiriman, supaya tidak ada dua tulisan ke server yang saling mendahului.
  createArisan: ({ pesertaAwal = [], jumlah_peserta, ...data }) => {
    const tenantId = getReliableTenantId(get().activeCommunityId);
    if (!isValidTenantId(tenantId)) {
      alert('Komunitas belum terbaca. Grup arisan tidak dibuat agar tidak masuk tenant default.');
      return { success: false, msg: 'Komunitas belum terbaca.' };
    }

    const id = 'AR-' + Date.now().toString(36);
    const fundId = `FUND-${id}`;
    const jenisIuranId = `IURAN-${id}`;
    const winnersPerDraw = getArisanWinnersPerDraw(data);
    const newArisan = {
      ...data,
      id,
      tenant_id: tenantId,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
      status: 'RECRUITING', 
      current_round: 1,
      winners_per_draw: winnersPerDraw,
      fund_id: fundId,
      jenis_iuran_id: jenisIuranId,
      participants: pesertaAwal.map(warga_id => ({ warga_id, status: 'ACCEPTED', slots: 1, invited_at: new Date().toISOString() })),
      history: [] 
    };
    
    // Create a matching Fund Account for this Arisan
    const newFund = {
      id: fundId,
      tenant_id: tenantId,
      nama: `Arisan: ${data.nama}`,
      saldo: 0,
      is_arisan: true,
      arisan_id: id
    };
    const newJenisIuran = {
      id: jenisIuranId,
      nama: data.nama,
      fund_id: fundId,
      nominal_default: Number(data.nominal) || 0,
      warna: '#db2777',
      berlaku_kk: true,
      berlaku_anggota: false,
      is_arisan: true,
      arisan_id: id,
      ...(jumlah_peserta ? { jumlah_peserta: { n: jumlah_peserta, putaran: 1 } } : {}),
    };

    get().setArisans(p => [...p, newArisan]);
    get().setFunds(p => [...p, newFund]);
    get().setSettings(s => {
      const jenis = normalizeJenisIuran(s?.jenis_iuran || []);
      const exists = jenis.some(j => j.id === jenisIuranId || j.fund_id === fundId);
      return exists ? s : { ...s, jenis_iuran: [...jenis, newJenisIuran] };
    });
    return { success: true, arisan: newArisan };
  },

  inviteToArisan: (arisanId, wargaIds) => get().setArisans(p => p.map(a => {
    if (a.id !== arisanId) return a;
    const existing = new Set((a.participants || []).map(p => p.warga_id));
    const newOnes = wargaIds.filter(id => !existing.has(id)).map(id => ({
      warga_id: id,
      status: 'INVITED',
      slots: 1,
      invited_at: new Date().toISOString()
    }));
    return { ...a, participants: [...(a.participants || []), ...newOnes] };
  })),

  updateArisan: (id, { jumlah_peserta, ...data }) => {
    const current = (get().arisans || []).find(a => a.id === id);
    get().setArisans(p => p.map(a => a.id === id ? normalizeArisanData({ ...a, ...data, tenant_id: a.tenant_id, updated_at: new Date().toISOString() }, a.tenant_id) : a));
    if (current && (data.nama !== undefined || data.nominal !== undefined || jumlah_peserta !== undefined)) {
      const fundId = getArisanFundId(current);
      const jenisIuranId = getArisanIuranId(current);
      get().setSettings(s => ({
        ...s,
        jenis_iuran: normalizeJenisIuran(s?.jenis_iuran || []).map(j => (
          j.id === jenisIuranId || j.fund_id === fundId || j.arisan_id === id
            ? {
                ...j,
                nama: data.nama !== undefined ? data.nama : j.nama,
                nominal_default: data.nominal !== undefined ? Number(data.nominal) || 0 : j.nominal_default,
                is_arisan: true,
                arisan_id: id,
                fund_id: fundId,
                ...(jumlah_peserta !== undefined ? { jumlah_peserta: jumlah_peserta ? { n: jumlah_peserta, putaran: getArisanRound(current) } : null } : {}),
              }
            : j
        )),
      }));
      if (data.nama !== undefined) {
        get().setFunds(p => p.map(f => f.id === fundId ? { ...f, nama: `Arisan: ${data.nama}` } : f));
      }
    }
  },
  
  deleteArisan: (id) => {
    get().setArisans(p => p.filter(a => a.id !== id));
    get().setFunds(p => p.filter(f => f.arisan_id !== id));
    get().setSettings(s => ({
      ...s,
      jenis_iuran: normalizeJenisIuran(s?.jenis_iuran || []).filter(j => j.arisan_id !== id),
    }));
    sync.deleteArisan(id);
  },

  addParticipant: (arisanId, wargaId) => get().setArisans(p => p.map(a => {
    if (a.id !== arisanId) return a;
    const penuh = pesanPenuh(get().settings, a, [wargaId]);
    if (penuh) { get().setToast(penuh, 'info'); return a; }
    const parts = [...(a.participants || [])];
    const idx = parts.findIndex(p => p.warga_id === wargaId);
    if (idx > -1) {
      parts[idx] = { ...parts[idx], status: 'ACCEPTED' };
    } else {
      parts.push({ 
        warga_id: wargaId, 
        status: 'ACCEPTED', 
        slots: 1, 
        invited_at: new Date().toISOString() 
      });
    }
    return { ...a, participants: parts };
  })),

  respondToArisan: (arisanId, wargaId, status) => get().setArisans(p => p.map(a => {
    if (a.id !== arisanId) return a;
    if (status === 'ACCEPTED' && pesanPenuh(get().settings, a, [wargaId])) { get().setToast('Arisan ini sudah penuh. Hubungi pengurus.', 'info'); return a; }
    return { ...a, participants: a.participants.map(pt => pt.warga_id === wargaId ? { ...pt, status } : pt) };
  })),

  // Mengesahkan pemenang. Riwayat di HP baru berubah setelah server menyimpannya.
  // Hasil: { ok: true, payout_due, ... } atau { ok: false, alasan: 'berubah' | 'gagal' }.
  // options.history_id yang sama aman dikirim ulang: pemenang tidak tercatat dua kali.
  drawWinner: async (arisanId, options = {}) => {
    const historyId = options.history_id || `WIN-${uid()}`;
    const sudahAda = (row) => (row?.history || []).find(h => h.id === historyId);
    const selesai = (h) => ({ ok: true, history_id: historyId, payout_due: h.payout_due });

    for (let percobaan = 0; percobaan < 2; percobaan += 1) {
      const a = (get().arisans || []).find(x => x.id === arisanId);
      if (sudahAda(a)) return selesai(sudahAda(a));
      const susunan = get().susunPemenangArisan(arisanId, { ...options, history_id: historyId });
      if (!susunan) return { ok: false, alasan: 'berubah' };

      const r = await sync.arisanTunggu({ ...susunan.arisan }, a.tenant_id, a.updated_at);
      if (r.status === 'gagal') return { ok: false, alasan: 'gagal' };
      if (r.status === 'ok') {
        const { history, status, current_round, updated_at } = susunan.arisan;
        get().patchArisanFromServer(arisanId, { history, status, current_round, updated_at: r.updated_at || updated_at });
        return { ok: true, ...susunan.hasil };
      }
      // Server sudah berubah: muat yang terbaru. Pemenang yang ternyata sudah masuk dianggap tersimpan.
      get().patchArisanFromServer(arisanId, r.row, true);
      if (sudahAda(r.row)) return selesai(sudahAda(r.row));
      // Hanya dicoba lagi bila riwayat pemenangnya tidak bertambah (misalnya baru ada undangan yang dijawab).
      if ((r.row.history || []).length !== (a.history || []).length) return { ok: false, alasan: 'berubah' };
    }
    return { ok: false, alasan: 'berubah' };
  },

  // Menambah beberapa peserta sekaligus dan menunggu server. Aman diulang: yang sudah ikut tidak ditulis dua kali.
  tambahPesertaArisan: async (arisanId, wargaIds) => {
    const GAGAL = { ok: false, pesan: 'Peserta belum tersimpan. Periksa sinyal lalu tekan Simpan lagi.' };
    for (let percobaan = 0; percobaan < 3; percobaan += 1) {
      const a = (get().arisans || []).find(x => x.id === arisanId);
      if (!a) return { ok: false, pesan: 'Arisannya tidak ditemukan.' };
      const penuh = pesanPenuh(get().settings, a, wargaIds);
      if (penuh) return { ok: false, pesan: penuh };
      const lama = a.participants || [];
      const ikut = new Set(wargaIds);
      const participants = [
        ...lama.map(p => (ikut.has(p.warga_id) ? { ...p, status: 'ACCEPTED' } : p)),
        ...[...ikut].filter(id => !lama.some(p => p.warga_id === id)).map(id => ({ warga_id: id, status: 'ACCEPTED', slots: 1, invited_at: new Date().toISOString() })),
      ];
      const baris = { ...a, participants, updated_at: new Date().toISOString() };
      const r = await sync.arisanTunggu(baris, a.tenant_id, a.updated_at);
      if (r.status === 'gagal') return GAGAL;
      if (r.status === 'ok') {
        get().patchArisanFromServer(arisanId, { participants, updated_at: r.updated_at || baris.updated_at });
        return { ok: true };
      }
      get().patchArisanFromServer(arisanId, r.row, true);
    }
    return GAGAL;
  },

  // Peserta arisan yang putarannya sudah jalan di buku lama, beserta yang sudah dapat. Menunggu server.
  simpanArisanLama: async (arisanId, pilihan) => {
    const GAGAL = 'Belum tersimpan. Periksa sinyal lalu coba lagi.';
    for (let percobaan = 0; percobaan < 2; percobaan += 1) {
      const a = (get().arisans || []).find(x => x.id === arisanId);
      if (!a) return { ok: false, pesan: 'Grup arisan tidak ditemukan.' };
      const n = jumlahOrang(get().settings, a);
      if (n && Object.keys(pilihan).length > n) return { ok: false, pesan: `Arisan ini diisi ${n} orang, yang dicentang ${Object.keys(pilihan).length}.` };
      const susunan = susunArisanLama(normalizeArisanData(a, a.tenant_id), pilihan);
      if (susunan.error) return { ok: false, pesan: susunan.error };
      const baris = { ...susunan.baris, updated_at: new Date().toISOString() };
      const r = await sync.arisanTunggu(baris, a.tenant_id, a.updated_at);
      if (r.status === 'gagal') return { ok: false, pesan: GAGAL };
      if (r.status === 'ok') {
        const { participants, history, status, updated_at } = baris;
        get().patchArisanFromServer(arisanId, { participants, history, status, updated_at: r.updated_at || updated_at });
        return { ok: true };
      }
      get().patchArisanFromServer(arisanId, r.row, true);
      // Hanya diulang bila peserta dan pemenangnya di server masih sama.
      const isi = x => JSON.stringify([x.participants || [], (x.history || []).length]);
      if (isi(r.row) !== isi(a)) return { ok: false, pesan: 'Data arisan baru saja diubah dari HP lain. Periksa pesertanya lalu simpan lagi.' };
    }
    return { ok: false, pesan: GAGAL };
  },

  // Menyusun baris arisan dengan pemenang baru, tanpa menyimpannya.
  susunPemenangArisan: (arisanId, options = {}) => {
    const arisans = get().arisans;
    const a = arisans.find(x => x.id === arisanId);
    if (!a) return null;
    
    const normalized = normalizeArisanData(a, a.tenant_id);
    const roundNo = getArisanRound(normalized);
    const roundHistory = getCurrentRoundHistory(normalized);
    const drawMonth = options.month || todayStr().slice(0, 7);
    const winnersPerDraw = getArisanWinnersPerDraw(normalized);
    const monthlyDrawHistory = roundHistory.filter(h => {
      const isDraw = !h.source || h.source === 'draw';
      return isDraw && getArisanHistoryMonth(h) === drawMonth;
    });
    if (monthlyDrawHistory.length >= winnersPerDraw) return null;

    const winCountByWarga = roundHistory.reduce((acc, h) => {
      acc[h.winner_id] = (acc[h.winner_id] || 0) + 1;
      return acc;
    }, {});
    const candidates = getArisanDrawTickets(normalized, drawMonth, roundNo);
    
    if (candidates.length === 0) return null;

    const winnerTicket = options.winner_ticket_id
      ? candidates.find(ticket => ticket.ticket_id === options.winner_ticket_id)
      : options.winner_id
        ? candidates.find(ticket => (
            ticket.warga_id === options.winner_id
            && (!options.winner_slot_no || ticket.slot_no === Number(options.winner_slot_no))
          ))
        : candidates[Math.floor(Math.random() * candidates.length)];
    if (!winnerTicket) return null;
    const winnerParticipant = normalized.participants.find(pt => pt.warga_id === winnerTicket.warga_id);
    if (!winnerParticipant) return null;
    const winner = { ...winnerParticipant, ...winnerTicket };
    const period_no = roundHistory.length + 1;
    const targetPot = getArisanTargetPot(normalized);
    const payoutDue = getArisanPayoutDue(normalized);
    const winnerOrder = monthlyDrawHistory.length + 1;
    const eventId = monthlyDrawHistory[0]?.event_id || `EVT-${roundNo}-${drawMonth}-${uid()}`;
    const historyId = options.history_id || `WIN-${uid()}`;

    const newHistory = [...normalized.history, { 
      id: historyId,
      period_no, 
      round_no: roundNo,
      bulan: drawMonth,
      event_id: eventId,
      winner_order: winnerOrder,
      winners_per_draw: winnersPerDraw,
      winner_id: winner.warga_id, 
      winner_slot_no: winner.slot_no,
      winner_ticket_id: winner.ticket_id,
      amount: payoutDue,
      target_pot: targetPot,
      payout_due: payoutDue,
      payout_paid: 0,
      payout_remaining: payoutDue,
      payout_status: 'UNPAID',
      payout_txn_ids: [],
      date: new Date().toISOString(),
      source: 'draw',
    }];

    // Update Arisan state
    const nextWinCount = { ...winCountByWarga, [winner.warga_id]: (winCountByWarga[winner.warga_id] || 0) + 1 };
    const remaining = normalized.participants.filter(pt => (
      pt.status === 'ACCEPTED' &&
      (nextWinCount[pt.warga_id] || 0) < getArisanParticipantSlots(pt)
    ));
    return {
      arisan: normalizeArisanData({ ...a, history: newHistory, status: remaining.length === 0 ? 'CLOSED' : 'ACTIVE', current_round: roundNo, updated_at: new Date().toISOString() }, a.tenant_id),
      hasil: {
        winner,
        amount: payoutDue,
        payout_due: payoutDue,
        period_no,
        history_id: historyId,
        event_id: eventId,
        winner_order: winnerOrder,
        winners_per_draw: winnersPerDraw,
        month: drawMonth,
        is_event_complete: winnerOrder >= winnersPerDraw,
      },
    };
  },

  markArisanWinner: (arisanId, wargaId, data = {}) => {
    const a = (get().arisans || []).find(x => x.id === arisanId);
    if (!a || !wargaId) return { success: false, msg: 'Data arisan tidak lengkap.' };
    const normalized = normalizeArisanData(a, a.tenant_id);
    const roundNo = getArisanRound(normalized);
    const roundHistory = getCurrentRoundHistory(normalized);
    const participant = normalized.participants.find(pt => pt.warga_id === wargaId && pt.status === 'ACCEPTED');
    if (!participant) return { success: false, msg: 'Peserta belum aktif di arisan ini.' };
    const currentWins = roundHistory.filter(item => item.winner_id === wargaId).length;
    if (currentWins >= getArisanParticipantSlots(participant)) {
      return { success: false, msg: 'Jatah slot/nama peserta ini sudah dapat semua pada putaran aktif.' };
    }
    const acceptedSlots = normalized.participants
      .filter(pt => pt.status === 'ACCEPTED')
      .reduce((sum, pt) => sum + getArisanParticipantSlots(pt), 0);
    const newHistory = [...normalized.history, {
      period_no: roundHistory.length + 1,
      round_no: roundNo,
      winner_id: wargaId,
      amount: acceptedSlots * Number(normalized.nominal || 0),
      date: data.date || new Date().toISOString(),
      source: data.source || 'manual_offline',
      note: data.note || 'Ditandai manual oleh admin',
    }];
    const nextRoundHistory = newHistory.filter(item => Number(item.round_no || 1) === roundNo);
    const nextWinCountByWarga = nextRoundHistory.reduce((acc, h) => {
      acc[h.winner_id] = (acc[h.winner_id] || 0) + 1;
      return acc;
    }, {});
    const remaining = normalized.participants.filter(pt => (
      pt.status === 'ACCEPTED' &&
      (nextWinCountByWarga[pt.warga_id] || 0) < getArisanParticipantSlots(pt)
    ));
    get().setArisans(p => p.map(x => x.id === arisanId ? {
      ...x,
      history: newHistory,
      current_round: roundNo,
      status: remaining.length === 0 ? 'CLOSED' : 'ACTIVE',
      updated_at: new Date().toISOString(),
    } : x));
    return { success: true };
  },

  unmarkArisanWinner: (arisanId, wargaId) => {
    const a = (get().arisans || []).find(x => x.id === arisanId);
    if (!a || !wargaId) return { success: false, msg: 'Data arisan tidak lengkap.' };
    const roundNo = getArisanRound(a);
    let removed = false;
    const nextHistory = [...(a.history || [])].reverse().filter(item => {
      const match = !removed && item.winner_id === wargaId && Number(item.round_no || 1) === roundNo;
      if (match) removed = true;
      return !match;
    }).reverse();
    get().setArisans(p => p.map(x => x.id === arisanId ? {
      ...x,
      history: nextHistory,
      status: 'ACTIVE',
      updated_at: new Date().toISOString(),
    } : x));
    return { success: true };
  },

  startNewArisanRound: (arisanId) => {
    const a = (get().arisans || []).find(x => x.id === arisanId);
    if (!a) return { success: false, msg: 'Grup arisan tidak ditemukan.' };
    const normalized = normalizeArisanData(a, a.tenant_id);
    const fundId = getArisanFundId(normalized);
    const fund = (get().funds || []).find(f => f.id === fundId);
    const saldo = Number(fund?.saldo || 0);
    if (normalized.status !== 'CLOSED') return { success: false, msg: 'Putaran terakhir belum closed.' };
    if (Math.abs(saldo) > 0) return { success: false, msg: `Saldo kas arisan masih ${fmt(saldo)}.` };

    const hasPendingDawis = (get().dawisCollections || []).some(batch =>
      ['draft', 'submitted'].includes(String(batch.status || '').toLowerCase()) &&
      (batch.items || []).some(item => item.arisan_id === arisanId || item.dana === fundId || item.metadata?.arisan?.arisan_id === arisanId)
    );
    if (hasPendingDawis) return { success: false, msg: 'Masih ada setoran arisan koordinator/dawis yang belum diproses.' };

    const nextRound = getArisanRound(normalized) + 1;
    get().setArisans(p => p.map(x => x.id === arisanId ? {
      ...x,
      current_round: nextRound,
      status: 'ACTIVE',
      updated_at: new Date().toISOString(),
      round_started_at: new Date().toISOString(),
    } : x));
    return { success: true, round_no: nextRound };
  },

  checkArisanExpiries: () => {
    const now = new Date();
    // Hanya simpan bila ada undangan yang benar-benar kedaluwarsa.
    const adaKedaluwarsa = (get().arisans || []).some(a => a.status === 'RECRUITING'
      && (a.participants || []).some(pt => pt.status === 'INVITED'
        && (now - new Date(pt.invited_at)) / (1000 * 60 * 60 * 24) >= 3));
    if (!adaKedaluwarsa) return;
    get().setArisans(p => p.map(a => {
      if (a.status !== 'RECRUITING') return a;
      let changed = false;
      const newParticipants = a.participants.map(pt => {
        if (pt.status === 'INVITED') {
          const diff = (now - new Date(pt.invited_at)) / (1000 * 60 * 60 * 24);
          if (diff >= 3) {
            changed = true;
            return { ...pt, status: 'EXPIRED' };
          }
        }
        return pt;
      });
      return changed ? { ...a, participants: newParticipants } : a;
    }));
  },

  // ── Kata Warga ────────────────────────────────────────────────
  // Tampil dulu di layar (_status 'kirim'), lalu menunggu jawaban server.
  // Gagal → _status 'gagal' dan bisa dikirim ulang; tidak pernah hilang diam-diam.
  _simpanKata: (key, rows) => {
    ls.s(key, rows);
    set({ [key]: rows });
  },
  _kirimKata: async (key, row, insert) => {
    const tenantId = row.tenant_id;
    const ganti = (status) => {
      if (get().activeCommunityId !== tenantId) return;
      get()._simpanKata(key, (get()[key] || []).map(r => {
        if (r.id !== row.id) return r;
        const next = { ...r };
        if (status) next._status = status; else delete next._status;
        return next;
      }));
    };
    ganti('kirim');
    const hasil = await insert(row, tenantId);
    if (!hasil.ok) console.warn(`[${key}] Gagal terkirim:`, hasil.error);
    ganti(hasil.ok ? null : 'gagal');
    return hasil;
  },
  addKataWarga: async (senderId, senderName, text) => {
    const tenantId = getReliableTenantId(get().activeCommunityId);
    if (!isValidTenantId(tenantId)) return { ok: false, error: 'Komunitas belum siap' };
    const msg = { id: uid(), tenant_id: tenantId, senderId, senderName, text, timestamp: new Date().toISOString(), _status: 'kirim' };
    get()._simpanKata('kataWarga', [...(get().kataWarga || []), msg]);
    return get()._kirimKata('kataWarga', msg, insertKataWarga);
  },
  addKataSaya: async ({ senderId, senderName, message, userId = null, wargaId = null }) => {
    const cleanMessage = (message || '').trim().slice(0, 2000);
    const tenantId = getReliableTenantId(get().activeCommunityId);
    if (!cleanMessage || !isValidTenantId(tenantId)) return { ok: false, error: 'Komunitas belum siap' };

    const now = new Date().toISOString();
    const item = {
      id: uid(),
      community_id: tenantId,
      tenant_id: tenantId,
      user_id: userId || senderId,
      warga_id: wargaId || senderId,
      senderId,
      senderName: senderName || 'Warga',
      message: cleanMessage,
      admin_reply: '',
      replied_by: '',
      replied_by_name: '',
      replied_at: null,
      read_by_admin_at: null,
      reply_read_by_user_at: null,
      created_at: now,
      updated_at: now,
      _status: 'kirim',
    };
    get()._simpanKata('kataSaya', [item, ...(get().kataSaya || [])]);
    return get()._kirimKata('kataSaya', item, insertKataSaya);
  },
  kirimUlangKata: async (key, id) => {
    const row = (get()[key] || []).find(r => r.id === id);
    if (!row?._status || row.tenant_id !== get().activeCommunityId) return { ok: false, error: 'Pesan tidak ditemukan' };
    return get()._kirimKata(key, row, key === 'kataSaya' ? insertKataSaya : insertKataWarga);
  },
  // Hanya pesan terbaru; digabung per id dengan yang sudah ada di layar.
  muatKataWarga: async () => {
    const tenantId = get().activeCommunityId;
    if (!isValidTenantId(tenantId)) return { ok: false };
    const hasil = await fetchKataWargaTerbaru(tenantId);
    if (!hasil.ok || get().activeCommunityId !== tenantId) return hasil;
    const lama = get().kataWarga || [];
    const sampai = new Set(lama.filter(r => !r._status).map(r => r.id));
    const baru = hasil.rows.filter(r => !sampai.has(r.id));
    if (baru.length) {
      const idBaru = new Set(baru.map(r => r.id));
      get()._simpanKata('kataWarga', [...lama.filter(r => !idBaru.has(r.id)), ...baru]);
    }
    return hasil;
  },
  // Pesan sendiri di HP ini yang tidak ada di server = belum pernah sampai
  // (termasuk kiriman lama sebelum SQL 41) → ditandai supaya bisa dikirim ulang.
  muatKataSaya: async (wargaId) => {
    const tenantId = get().activeCommunityId;
    if (!isValidTenantId(tenantId)) return { ok: false };
    const hasil = await fetchKataSaya(tenantId);
    if (!hasil.ok || get().activeCommunityId !== tenantId) return hasil;
    const lokal = (get().kataSaya || [])
      .filter(r => r?._status || (wargaId && r?.warga_id === wargaId && (!r.tenant_id || r.tenant_id === tenantId)))
      .map(r => (r._status ? r : { ...r, tenant_id: tenantId, _status: 'gagal' }));
    get()._simpanKata('kataSaya', gabungBelumTerkirim(hasil.rows, lokal));
    return hasil;
  },
  _ubahKataSaya: async (ids, perubahan) => {
    const tenantId = get().activeCommunityId;
    if (!ids.length || !isValidTenantId(tenantId)) return { ok: false };
    const hasil = await updateKataSaya(ids, { ...perubahan, updated_at: new Date().toISOString() }, tenantId);
    if (hasil.ok && get().activeCommunityId === tenantId) {
      const byId = new Map(hasil.rows.map(r => [r.id, r]));
      get()._simpanKata('kataSaya', (get().kataSaya || []).map(r => byId.get(r.id) || r));
    }
    return hasil;
  },
  replyKataSaya: async (id, reply, admin = {}) => {
    const cleanReply = (reply || '').trim().slice(0, 2000);
    if (!cleanReply) return { ok: false, error: 'Balasan masih kosong' };
    const now = new Date().toISOString();
    const item = (get().kataSaya || []).find(r => r.id === id);
    return get()._ubahKataSaya([id], {
      admin_reply: cleanReply,
      replied_by: admin.id || admin.warga_id || '',
      replied_by_name: admin.nama || admin.name || 'Pengurus',
      replied_at: now,
      read_by_admin_at: item?.read_by_admin_at || now,
      reply_read_by_user_at: null,
    });
  },
  markKataSayaReadForAdmin: () => {
    const ids = (get().kataSaya || []).filter(r => !r._status && !r.read_by_admin_at).map(r => r.id);
    return get()._ubahKataSaya(ids, { read_by_admin_at: new Date().toISOString() });
  },
  markKataSayaReplyReadForUser: (wargaId) => {
    const ids = (get().kataSaya || [])
      .filter(r => !r._status && r.warga_id === wargaId && r.admin_reply && !r.reply_read_by_user_at).map(r => r.id);
    return get()._ubahKataSaya(ids, { reply_read_by_user_at: new Date().toISOString() });
  },

  // ── Nomor Penting ─────────────────────────────────────────────
  setNomorPenting: (np) => {
    const prevNp = get().nomorPenting;
    const newNp = typeof np === 'function' ? np(prevNp) : np;
    ls.s('nomorPenting', newNp);
    set({ nomorPenting: newNp });
    const changedNp = pickChangedRows('nomor_penting', prevNp, newNp);
    if (changedNp.length) sync.nomorPentingList(changedNp, get().activeCommunityId);
  },
  addNomorPenting: (judul, nomor, keterangan, creatorId) => {
    const item = { id: uid(), judul, nomor, keterangan, creatorId, created_at: new Date().toISOString() };
    get().setNomorPenting(p => [item, ...p]);
  },
  deleteNomorPenting: (id) => {
    get().setNomorPenting(p => p.filter(x => x.id !== id));
  },
  updateNomorPenting: (id, updates) => {
    get().setNomorPenting(p => p.map(x => x.id === id ? { ...x, ...updates } : x));
  },

  // ── Inventaris ────────────────────────────────────────────────
  setInventaris: (inv) => {
    const prevInv = get().inventaris;
    const newInv = typeof inv === 'function' ? inv(prevInv) : inv;
    ls.s('inventaris', newInv);
    set({ inventaris: newInv });
    const changedInv = pickChangedRows('inventaris', prevInv, newInv);
    if (changedInv.length) sync.inventarisList(changedInv, get().activeCommunityId);
  },
  addInventaris: (data) => {
    const item = { id: uid(), ...data, created_at: new Date().toISOString(), updated_at: new Date().toISOString() };
    get().setInventaris(p => [item, ...p]);
    sync.inventarisItem(item, get().activeCommunityId);
  },
  updateInventaris: (id, updates) => {
    get().setInventaris(p => p.map(x => x.id === id ? { ...x, ...updates, updated_at: new Date().toISOString() } : x));
  },
  deleteInventaris: (id) => {
    const newInv = (get().inventaris || []).filter(x => x.id !== id);
    ls.s('inventaris', newInv);
    set({ inventaris: newInv });
    sync.deleteInventaris(id);
  },

  // ── Galeri Komunitas ──────────────────────────────────────────
  setBarangWarga: (items) => {
    const prevItems = get().barangWarga;
    const newItems = typeof items === 'function' ? items(prevItems) : items;
    ls.s('barangWarga', newItems);
    set({ barangWarga: newItems });
    const changedItems = pickChangedRows('barang_warga', prevItems, newItems);
    if (changedItems.length) sync.barangWargaList(changedItems, get().activeCommunityId);
  },
  addBarangWarga: (data) => {
    const item = { id: uid(), ...data, created_at: new Date().toISOString(), updated_at: new Date().toISOString() };
    get().setBarangWarga(p => [item, ...p]);
    sync.barangWargaItem(item, get().activeCommunityId);
  },
  updateBarangWarga: (id, updates) => {
    get().setBarangWarga(p => p.map(x => x.id === id ? { ...x, ...updates, updated_at: new Date().toISOString() } : x));
  },
  deleteBarangWarga: (id) => {
    const newItems = (get().barangWarga || []).filter(x => x.id !== id);
    ls.s('barangWarga', newItems);
    set({ barangWarga: newItems });
    sync.deleteBarangWarga(id);
  },

  setGalleryAlbums: (albums) => {
    const prevAlbums = get().galleryAlbums;
    const newAlbums = typeof albums === 'function' ? albums(prevAlbums) : albums;
    ls.s('galleryAlbums', newAlbums);
    set({ galleryAlbums: newAlbums });
    const changedAlbums = pickChangedRows('gallery_albums', prevAlbums, newAlbums);
    if (changedAlbums.length) sync.galleryAlbums(changedAlbums, get().activeCommunityId);
  },
  addGalleryAlbum: (data) => {
    const album = {
      id: uid(),
      title: data.title,
      category: data.category || 'Kegiatan',
      event_date: data.event_date || todayStr(),
      location: data.location || '',
      description: data.description || '',
      cover_photo_id: data.cover_photo_id || data.photos?.[0]?.id || '',
      created_by: data.created_by || '',
      created_by_name: data.created_by_name || 'Pengurus',
      photos: data.photos || [],
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString()
    };
    get().setGalleryAlbums(p => [album, ...p]);
    sync.galleryAlbum(album, get().activeCommunityId);
    return album;
  },
  updateGalleryAlbum: (id, updates) => {
    get().setGalleryAlbums(p => p.map(album => {
      if (album.id !== id) return album;
      const next = { ...album, ...updates, updated_at: new Date().toISOString() };
      const coverExists = next.photos?.some(photo => photo.id === next.cover_photo_id);
      if (!coverExists) next.cover_photo_id = next.photos?.[0]?.id || '';
      return next;
    }));
  },
  deleteGalleryAlbum: (id) => {
    get().setGalleryAlbums(p => p.filter(album => album.id !== id));
    sync.deleteGalleryAlbum(id);
  },

  setArchives: (items) => {
    const prevItems = get().archives;
    const newItems = typeof items === 'function' ? items(prevItems) : items;
    ls.s('archives', newItems);
    set({ archives: newItems });
    const changedItems = pickChangedRows('community_archives', prevItems, newItems);
    if (changedItems.length) sync.archivesList(changedItems, get().activeCommunityId);
  },
  addArchive: (data) => {
    const item = {
      id: uid(),
      title: data.title,
      category: data.category || 'Lainnya',
      document_date: data.document_date || todayStr(),
      visibility: data.visibility || 'public',
      description: data.description || '',
      file: data.file || null,
      created_by: data.created_by || '',
      created_by_name: data.created_by_name || 'Admin',
      metadata: data.metadata || {},
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };
    get().setArchives(p => [item, ...p]);
    sync.archiveItem(item, get().activeCommunityId);
    return item;
  },
  updateArchive: (id, updates) => {
    const current = get().archives.find(item => item.id === id);
    if (current?.metadata?.generatedFrom === 'laporan') {
      get().setToast('Laporan resmi tidak dapat diedit. Buat revisi dari menu Laporan.', 'info');
      return;
    }
    get().setArchives(p => p.map(item => item.id === id ? { ...item, ...updates, updated_at: new Date().toISOString() } : item));
  },
  deleteArchive: (id) => {
    const current = get().archives.find(item => item.id === id);
    if (current?.metadata?.generatedFrom === 'laporan') {
      get().setToast('Laporan resmi tidak dapat dihapus. Buat revisi dari menu Laporan.', 'info');
      return;
    }
    get().setArchives(p => p.filter(item => item.id !== id));
    sync.deleteArchive(id);
  },

  // ── Super Admin Notifications ─────────────────────────────────
  setAdminNotifs: (an) => {
    const prevAn = get().adminNotifs;
    const newAn = typeof an === 'function' ? an(prevAn) : an;
    ls.s('adminNotifs', newAn);
    set({ adminNotifs: newAn });
    const changedAn = pickChangedRows('admin_notifs', prevAn, newAn);
    if (changedAn.length) sync.adminNotifs(changedAn, get().activeCommunityId);
  },
  addAdminNotif: (judul) => {
    const item = { id: uid(), judul, waktu: new Date().toISOString(), isNew: true };
    get().setAdminNotifs(p => [item, ...p]);
  },
  setBroadcasts: (bc) => {
    const prevBc = get().broadcasts;
    const newBc = typeof bc === 'function' ? bc(prevBc) : bc;
    ls.s('broadcasts', newBc);
    set({ broadcasts: newBc });
    const changedBc = pickChangedRows('broadcasts', prevBc, newBc);
    if (changedBc.length) sync.broadcastsList(changedBc, get().activeCommunityId);
  },
  dismissBroadcastForUser: ({ broadcastId, userKey }) => {
    if (!broadcastId || !userKey) return;
    const tenantId = getReliableTenantId(get().activeCommunityId);
    const item = {
      id: `${tenantId}__${broadcastId}__${userKey}`,
      tenant_id: tenantId,
      broadcast_id: broadcastId,
      user_key: userKey,
      dismissed_at: new Date().toISOString(),
    };
    const current = get().broadcastDismissals || [];
    const next = current.some(row => (
      row.broadcast_id === item.broadcast_id
      && row.user_key === item.user_key
      && row.tenant_id === item.tenant_id
    ))
      ? current.map(row => (
        row.broadcast_id === item.broadcast_id && row.user_key === item.user_key && row.tenant_id === item.tenant_id
          ? { ...row, dismissed_at: item.dismissed_at }
          : row
      ))
      : [item, ...current];
    ls.s('broadcast_dismissals', next);
    set({ broadcastDismissals: next });
    if (isValidTenantId(tenantId)) sync.broadcastDismissal(item, tenantId);
  },
  // Buka kunci pengajuan pinjaman (khusus admin). Catatan disimpan di server dulu;
  // hitungan telat warga ini kembali nol mulai tanggal hari ini.
  bukaKunciPinjaman: async (wargaId, alasan) => {
    const actor = getCurrentInputActor() || {};
    const roles = (actor.roles || []).map(role => String(role).toLowerCase());
    if (!roles.includes('admin')) return { success: false, msg: 'Hanya admin yang bisa membuka kunci.' };
    const teks = String(alasan || '').trim();
    if (teks.length < 3) return { success: false, msg: 'Alasan wajib diisi (minimal 3 huruf).' };
    if (!wargaId) return { success: false, msg: 'Warga tidak ditemukan.' };
    const tenantId = getReliableTenantId(get().activeCommunityId);
    if (!isValidTenantId(tenantId)) return { success: false, msg: 'Komunitas tidak valid.' };
    const item = {
      id: uid(),
      tenant_id: tenantId,
      warga_id: wargaId,
      tanggal: todayStr(),
      alasan: teks,
      created_by: actor.id || null,
      created_by_nama: actor.nama || null,
      created_at: new Date().toISOString(),
    };
    const result = await sync.loanUnlock(item, tenantId);
    if (!result?.success) return { success: false, msg: result?.msg || 'Gagal menyimpan.' };
    if (getReliableTenantId(get().activeCommunityId) !== tenantId) return { success: true };
    const next = [item, ...(get().loanUnlocks || [])];
    ls.s('loan_unlocks', next);
    set({ loanUnlocks: next });
    return { success: true };
  },
  addBroadcast: (judul, pesan, tipe, target) => {
    const item = { id: uid(), judul, pesan, tipe, target, created_at: new Date().toISOString() };
    get().setBroadcasts(p => [item, ...p]);
  },

  // ── Polling ───────────────────────────────────────────────────
  setPollingList: (pl) => {
    const prevPl = get().pollingList;
    const newPl = typeof pl === 'function' ? pl(prevPl) : pl;
    ls.s('pollingList', newPl);
    set({ pollingList: newPl });
    const changedPl = pickChangedRows('polling', prevPl, newPl);
    if (changedPl.length) sync.pollingList(changedPl, get().activeCommunityId);
  },
  addPolling: (pertanyaan, opsiArray, creatorId, berakhirPada = null) => {
    const item = {
      id: uid(),
      pertanyaan,
      opsi: opsiArray.map(o => ({ id: uid(), teks: o, votes: [] })),
      creatorId,
      status: 'active',
      created_at: new Date().toISOString(),
      // Kolom berakhir_pada baru ada setelah SQL 36; hanya dikirim bila diisi.
      ...(berakhirPada ? { berakhir_pada: berakhirPada } : {}),
    };
    get().setPollingList(p => [item, ...p]);
    return item;
  },
  votePolling: (pollId, opsiId, wargaId) => {
    get().setPollingList(p => p.map(poll => {
      if (poll.id !== pollId) return poll;
      const newOpsi = poll.opsi.map(o => {
        // Remove vote from all options first
        const votesWithoutUser = o.votes.filter(v => v !== wargaId);
        // Add to the selected option
        if (o.id === opsiId) return { ...o, votes: [...votesWithoutUser, wargaId] };
        return { ...o, votes: votesWithoutUser };
      });
      return { ...poll, opsi: newOpsi };
    }));
  },
  closePolling: (pollId) => {
    get().setPollingList(p => p.map(poll => poll.id === pollId ? { ...poll, status: 'closed' } : poll));
  },
  deletePolling: (pollId) => {
    get().setPollingList(p => p.filter(poll => poll.id !== pollId));
  },

  // ── Family Groups ─────────────────────────────────────────────
  setFamilyGroups: (fg) => {
    const prevFg = get().familyGroups;
    const newFg = typeof fg === 'function' ? fg(prevFg) : fg;
    ls.s('familyGroups', newFg);
    set({ familyGroups: newFg });
    const changedFg = pickChangedRows('family_groups', prevFg, newFg);
    if (changedFg.length) sync.familyGroups(changedFg, get().activeCommunityId);
  },
  createFamily: (nama, adminId) => {
    const fam = {
      id: uid(),
      nama,
      admin_id: adminId,
      anggota: [{ id: adminId, role: 'admin', status: 'active' }],
      goals: [],
      created_at: new Date().toISOString()
    };
    get().setFamilyGroups(p => [fam, ...p]);
  },
  inviteMember: (familyId, hpTarget) => {
    const targetWarga = get().wargaList.find(w => w.hp === hpTarget && !w.is_sub_account);
    if (!targetWarga) return { success: false, msg: 'Warga dengan username tersebut tidak ditemukan' };
    
    // Check if already in this family
    const fam = get().familyGroups.find(f => f.id === familyId);
    if (fam && fam.anggota.some(a => a.id === targetWarga.id)) {
      return { success: false, msg: 'Warga tersebut sudah tergabung atau diundang ke keluarga ini' };
    }

    get().setFamilyGroups(p => p.map(f => f.id === familyId ? {
      ...f, anggota: [...f.anggota, { id: targetWarga.id, role: 'member', status: 'pending_invite' }]
    } : f));
    return { success: true, targetId: targetWarga.id };
  },
  acceptInvite: (familyId, wargaId) => {
    get().setFamilyGroups(p => p.map(f => f.id === familyId ? {
      ...f, anggota: f.anggota.map(a => a.id === wargaId ? { ...a, status: 'active' } : a)
    } : f));
  },
  createSubAccount: (familyId, namaAnak, adminId) => {
    const tenantId = getReliableTenantId(get().activeCommunityId);
    if (!isValidTenantId(tenantId)) {
      return { success: false, msg: 'Komunitas belum terbaca. Sub akun tidak disimpan agar tidak masuk tenant default.' };
    }
    const subAccountId = uid();
    // Add to wargaList
    const newWarga = {
      id: subAccountId,
      nama: namaAnak,
      // Server hanya menerima satu username kosong per komunitas, jadi akun anak diberi penanda unik.
      hp: usernameOtomatis(namaAnak),
      custom_values: { tanpa_aplikasi: true },
      is_sub_account: true,
      parent_id: adminId,
      roles: ['warga'],
      aktif: true,
      status: 'approved',
      tenant_id: tenantId,
      created_at: new Date().toISOString()
    };
    get().setWargaList(p => [...p, newWarga]);
    
    // Add to family
    get().setFamilyGroups(p => p.map(f => f.id === familyId ? {
      ...f, anggota: [...f.anggota, { id: subAccountId, role: 'sub_account', status: 'active' }]
    } : f));
  },
  registerFamilyMember: (familyId, nama, hp, adminId, adminName) => {
    const { activeCommunityId } = get();
    const tenantId = getReliableTenantId(activeCommunityId);
    if (!isValidTenantId(tenantId)) {
      return { success: false, msg: 'Komunitas belum terbaca. Anggota keluarga tidak disimpan agar tidak masuk tenant default.' };
    }
    const cleanHp = get().normalizeUsername(hp);
      
    // 1. Cek username duplikat
    if (get().isUsernameTakenGlobal(cleanHp)) {
      return { success: false, msg: 'Username sudah terdaftar di aplikasi' };
    }

    const newId = uid();
    // 2. Buat warga baru
    const newWarga = {
      id: newId,
      nama,
      hp: cleanHp,
      password: '123456',
      roles: ['warga'],
      aktif: true,
      status: 'approved',
      source: `family of ${adminName}`,
      registered_by: adminId,
      created_at: new Date().toISOString(),
      tenant_id: tenantId
    };
    get().setWargaList(p => [...p, newWarga]);

    // 3. Masukkan ke keluarga
    get().setFamilyGroups(p => p.map(f => f.id === familyId ? {
      ...f, anggota: [...f.anggota, { id: newId, role: 'member', status: 'active' }]
    } : f));

    return { success: true, newWarga };
  },
  addFamilyGoal: (familyId, nama, target) => {
    if (!get().isSpEnabled()) {
      alert(get().getSpDisabledMessage());
      return { success: false, msg: get().getSpDisabledMessage() };
    }
    get().setFamilyGroups(p => p.map(f => f.id === familyId ? {
      ...f, 
      goals: [...(f.goals || []), { id: `goal_${uid()}`, nama, target: Number(target), created_at: new Date().toISOString() }]
    } : f));
    return { success: true };
  },
  deleteFamilyGoal: (familyId, goalId) => {
    if (!get().isSpEnabled()) {
      alert(get().getSpDisabledMessage());
      return { success: false, msg: get().getSpDisabledMessage() };
    }
    get().setFamilyGroups(p => p.map(f => f.id === familyId ? {
      ...f, 
      goals: (f.goals || []).filter(g => g.id !== goalId)
    } : f));
    return { success: true };
  },

  // ── Settings ─────────────────────────────────────────────────────
  setModal: (m) => set({ modal: m }),
  closeModal: () => set({ modal: null }),

  // ── Multi-Community Actions ──────────────────────────────────
  // pakaiMuatan: pakai muatan yang sudah dimulai login untuk akun & komunitas yang sama.
  // muat: false = pasang komunitas dari cache saja, server menunggu sampai dipilih di Hub.
  setActiveCommunityId: (id, { pakaiMuatan = false, muat = true } = {}) => {
    if (pakaiMuatan && muatanMasihBerlaku(id, get())) return;
    localStorage.setItem('dw_active_comm_id', id);
    
    // Load and merge settings properly
    const savedSettings = ls.g('settings', {});
    const mergedSettings = { ...INIT_SETTINGS, ...savedSettings };
    if (!mergedSettings.jenis_iuran || !mergedSettings.jenis_iuran.length) {
      mergedSettings.jenis_iuran = DEFAULT_JENIS_IURAN;
    }

    // Force reload by re-reading everything from ls.g (which now uses the new activeId)
    const currentArisans = ls.g('arisans', []);
    const currentTxns = ls.g('txns', []);
    const currentFunds = buildFundsFromSettings(mergedSettings, ls.g('funds', null));
    
    // Inject Arisan funds
    currentArisans.forEach(a => {
      if (!currentFunds.find(f => f.id === `FUND-${a.id}`)) {
        currentFunds.push({
          id: `FUND-${a.id}`,
          nama: `Arisan: ${a.nama}`,
          saldo: 0,
          is_arisan: true,
          arisan_id: a.id
        });
      }
    });

    // Reload communities from localStorage to ensure AppLayout always finds the active community
    const freshComms = (() => {
      try { return JSON.parse(localStorage.getItem('dw_communities') || '[]'); } catch { return []; }
    })();

    set({
      activeCommunityId: id,
      communities: freshComms,
      settings: mergedSettings,
      funds: currentFunds,
      txns: currentTxns,
      kasStatus: statusKasAwal(id),
      loans: ls.g('loans', []),
      loanDataFreshAt: 0,
      payments: ls.g('payments', []),
      wargaList: ls.g('warga', []),
      withdrawals: ls.g('withdrawals', []),
      transferReports: ls.g('transfer_reports', []),
      dawisCollections: ls.g('dawis_collections', []),
      arisans: currentArisans,
      kataWarga: ls.g('kataWarga', []),
      kataSaya: ls.g('kataSaya', []),
      nomorPenting: ls.g('nomorPenting', []),
      adminNotifs: ls.g('adminNotifs', []),
      broadcasts: ls.g('broadcasts', []),
      broadcastDismissals: ls.g('broadcast_dismissals', []),
      loanUnlocks: ls.g('loan_unlocks', []),
      pollingList: ls.g('pollingList', []),
      familyGroups: ls.g('familyGroups', []),
      barangWarga: ls.g('barangWarga', []),
      galleryAlbums: ls.g('galleryAlbums', []),
      archives: ls.g('archives', []),
    });

    if (!muat) {
      muatanKomunitas = null;
      if (get()._unsubscribeRealtime) get()._unsubscribeRealtime();
      set({ _unsubscribeRealtime: null, menungguDipilih: true });
      return;
    }
    set({ menungguDipilih: false, wargaBelumLengkap: isSupabaseConfigured() && isValidTenantId(id) });

    // Load from Supabase (async, non-blocking)
    // Kalau snapshot keuangan awal tidak terpakai (gagal/timeout atau dibuang karena
    // ada perubahan saat memuat), sinkron keuangan dijadwalkan ulang di .finally.
    let ringanDimuatPada = 0;
    let initialFinancialApplied = false;
    let wargaTerpasang = false;
    if (get().kasStatus !== 'siap') tandaiKasSebagian(id, true);
    let intiSelesai = false;
    let lepasInti;
    // janji: selesai saat kas, warga, dan pinjaman terpasang (isi lain boleh menyusul).
    const muatan = { id, akun: akunSesi(), mulai: Date.now(), selesai: 0, gagal: false, janji: new Promise(r => { lepasInti = r; }) };
    muatanKomunitas = muatan;
    const urutPinjaman = ++pinjamanDiminta;
    const masihBerlaku = () => get().activeCommunityId === id && !akunBerganti(muatan.akun);

    // Tahap 1: kas dan data yang ikut menentukan hitungannya, dipasang dengan SATU set()
    // (layar digambar ulang sekali dan angkanya selalu cocok).
    const pasangInti = data => {
      if (!data.settings) muatan.gagal = true; // muatan tidak lengkap: jangan dipakai ulang
      if (!masihBerlaku()) return;
      const updates = {};
      let finalSettings = mergedSettings;
      if (data.settings) {
        finalSettings = { ...mergedSettings, ...data.settings };
        updates.settings = finalSettings;
      }

      const finalArisans = data.arisans || currentArisans;
      if (data.arisans?.length) updates.arisans = data.arisans;

      if (data.wargaList?.length) { updates.wargaList = data.wargaList; updates.wargaBelumLengkap = false; wargaTerpasang = true; }
      if (data.financialSnapshot && canApplyFinancialSnapshot(id, data.financialToken)) {
        updates.funds = fundsFromFinancialSnapshot(data.funds, finalSettings, finalArisans);
        updates.txns = sortNewestFirst(data.txns);
        updates.kasStatus = 'siap';
        initialFinancialApplied = true;
        markFinancialSnapshotApplied(id, data.financialToken);
      }
      if (data.loans?.length) updates.loans = data.loans;
      if (data.payments?.length) updates.payments = data.payments;
      if (data.withdrawals?.length) updates.withdrawals = data.withdrawals;
      if (data.dawisCollections?.length) updates.dawisCollections = data.dawisCollections;
      if (data.familyGroups?.length) updates.familyGroups = data.familyGroups;
      if (data.loanUnlocks?.length) updates.loanUnlocks = data.loanUnlocks;
      if (data.transferReports?.length) updates.transferReports = data.transferReports;
      tandaiPinjaman(updates, data, urutPinjaman);

      set(updates);

      // Simpan cache SETELAH layar diperbarui.
      if (initialFinancialApplied) {
        tandaiKasSebagian(id, false);
        ls.s('txns', updates.txns);
        ls.s('funds', updates.funds);
      }
      // Daftar warga disimpan di sini (dulu saat login, untuk semua komunitas sekaligus).
      if (updates.wargaList) ls.s('warga', tanpaPassword(updates.wargaList));
      if (updates.loanUnlocks) ls.s('loan_unlocks', updates.loanUnlocks);
      if (updates.transferReports) ls.s('transfer_reports', laporanUntukCache(updates.transferReports));
      // Supaya Home langsung tersusun benar saat dibuka lagi, tidak bergeser dari setelan bawaan.
      // Ditulis paling akhir: bila ruang HP penuh, salinan transaksi tetap didahulukan.
      if (updates.settings) ls.s('settings', updates.settings);
      console.log('[Supabase] Data loaded for community:', id);
      // Audit pembanding saldo hanya bermakna kalau data keuangan cloud sudah terpasang.
      if (initialFinancialApplied) scheduleFinancialSnapshotComparison(id, get);
    };

    // Dijalankan sekali, berhasil ataupun gagal.
    const akhiriInti = () => {
      if (intiSelesai) return;
      intiSelesai = true;
      muatan.selesai = Date.now();
      if (!wargaTerpasang) cobaUlangWarga();
      if (get().activeCommunityId === id) set({ communityLoadedId: id });
      if (!initialFinancialApplied && get().activeCommunityId === id) scheduleRefresh();
      lepasInti();
    };

    // Tahap 2: isi lain yang tidak menentukan saldo.
    const pasangTambahan = data => {
      if (!masihBerlaku()) return;
      ringanDimuatPada = Date.now();
      const updates = {};
      ['kataWarga', 'kataSaya', 'nomorPenting', 'pollingList', 'archives', 'inventaris', 'barangWarga', 'adminNotifs', 'broadcastDismissals']
        .forEach(key => { if (data[key]?.length) updates[key] = data[key]; });
      if (Array.isArray(data.broadcasts)) updates.broadcasts = data.broadcasts;
      if (Object.keys(updates).length) set(updates);
      if (updates.broadcastDismissals) ls.s('broadcast_dismissals', updates.broadcastDismissals);
      if (updates.broadcasts) ls.s('broadcasts', updates.broadcasts);
    };

    loadFromSupabase(id, {
      adaRiwayat: currentTxns.length > 0,
      saatInti: data => { try { pasangInti(data); } finally { akhiriInti(); } },
    }).then(data => {
      if (data) pasangTambahan(data);
      else muatan.gagal = true;
    }).catch(err => {
      muatan.gagal = true;
      console.warn('[Supabase] Load failed, using localStorage:', err);
    }).finally(akhiriInti);

    // Subscribe to realtime changes
    if (get()._unsubscribeRealtime) get()._unsubscribeRealtime();
    // Sinkron keuangan penuh (transaksi + dana) tetap dipakai sebagai sumber
    // kebenaran saldo: saldo SP dihitung dari daftar transaksi, tabel funds tidak
    // ikut realtime, dan event DELETE tidak terkirim. Yang diatur di sini hanya
    // KAPAN sinkron dijalankan, bukan apa yang dimuat.
    const LOCAL_WRITE_REFRESH_DELAY_MS = 200;    // setelah HP ini sendiri menyimpan
    const REMOTE_REFRESH_DELAY_MS = 1500;        // setelah event dari HP lain (gabungkan event beruntun)
    const REMOTE_REFRESH_MAX_WAIT_MS = 5000;     // input beruntun tetap tersinkron paling lambat 5 detik
    const LIGHT_TABLES_MAX_AGE_MS = 10 * 60000;  // tabel ringan dimuat ulang paling sering tiap 10 menit
    const RESUME_RESYNC_AFTER_MS = 60000;        // aplikasi di background > 1 menit -> sinkron saat dibuka lagi
    let refreshTimer;
    let refreshRunning = false;
    let firstQueuedAt = 0;
    let deferredWhileHidden = false;
    let hiddenSince = 0;
    const isPageHidden = () => typeof document !== 'undefined' && document.visibilityState === 'hidden';
    // Snapshot gagal (mis. timeout 57014): coba ulang dengan jeda makin panjang,
    // supaya server yang sedang berat tidak dibanjiri permintaan.
    const FAILED_REFRESH_RETRY_DELAYS_MS = [2000, 5000, 10000, 20000, 30000];
    let failedRefreshCount = 0;
    let disposed = false;
    let refreshDeadline = 0;
    // Daftar warga gagal dimuat: HP mungkin baru punya data diri sendiri, jadi dicoba lagi.
    let wargaTimer;
    const cobaUlangWarga = (ke = 0) => {
      const jeda = [3000, 8000, 20000][ke];
      if (!jeda || disposed || !isSupabaseConfigured() || !isValidTenantId(id)) return;
      wargaTimer = setTimeout(async () => {
        try {
          const list = await loadWargaFromSupabase(id);
          if (disposed || get().activeCommunityId !== id || !list?.length) return;
          set({ wargaList: list, wargaBelumLengkap: false });
          ls.s('warga', tanpaPassword(list));
        } catch { cobaUlangWarga(ke + 1); }
      }, jeda);
    };
    const scheduleRefresh = (delay = LOCAL_WRITE_REFRESH_DELAY_MS, maxWait = REMOTE_REFRESH_MAX_WAIT_MS) => {
      if (disposed) return;
      const now = Date.now();
      if (!firstQueuedAt) firstQueuedAt = now;
      // Jadwal yang sudah lebih awal (mis. refresh 200 ms setelah HP ini menyimpan)
      // tidak boleh mundur karena event realtime yang datang sesudahnya.
      let deadline = Math.min(now + delay, firstQueuedAt + maxWait);
      if (refreshDeadline > 0) deadline = Math.min(deadline, refreshDeadline);
      refreshDeadline = deadline;
      const wait = Math.max(0, deadline - now);
      clearTimeout(refreshTimer);
      refreshTimer = setTimeout(async () => {
        firstQueuedAt = 0;
        refreshDeadline = 0;
        if (get().activeCommunityId !== id) return;
        if (financialSyncToken(id).pending || refreshRunning) { scheduleRefresh(); return; }
        refreshRunning = true;
        try {
          const result = await get().refreshFinancialFromCloud(id);
          if (result?.failed) {
            const retryDelay = FAILED_REFRESH_RETRY_DELAYS_MS[Math.min(failedRefreshCount, FAILED_REFRESH_RETRY_DELAYS_MS.length - 1)];
            failedRefreshCount += 1;
            // Aplikasi di background: tunggu sampai dibuka lagi, jangan coba ulang terus.
            if (isPageHidden()) deferredWhileHidden = true;
            else scheduleRefresh(retryDelay, Infinity);
          } else {
            failedRefreshCount = 0;
            if (result?.retry) scheduleRefresh();
          }
        } finally { refreshRunning = false; }
      }, wait);
    };
    // Event dari HP lain: baris baru sudah langsung tampil lewat applyFinancialRealtimeEvent.
    // Sinkron penuh ditunda sebentar, dan ditunda sampai aplikasi dibuka lagi kalau sedang di background.
    const scheduleRemoteRefresh = () => {
      if (isPageHidden()) { deferredWhileHidden = true; return; }
      scheduleRefresh(REMOTE_REFRESH_DELAY_MS);
    };
    // Kembali setelah lama di background atau sinyal tersambung lagi: sambungan realtime
    // mungkin sempat putus, jadi saldo, transaksi, pinjaman, dan penarikan selalu dimuat
    // ulang. Tabel ringan (polling, inventaris, arsip, dst.) cukup bila sudah > 10 menit.
    // Dua pemicu yang datang bersamaan digabung menjadi satu.
    let segarkanBerjalan = false;
    let mintaUlang = false;
    const segarkanSetelahJeda = async () => {
      if (segarkanBerjalan) { mintaUlang = true; return; }
      segarkanBerjalan = true;
      mintaUlang = false;
      deferredWhileHidden = false;
      const perluRingan = Date.now() - ringanDimuatPada > LIGHT_TABLES_MAX_AGE_MS;
      if (perluRingan) {
        get().refreshLightTablesFromCloud(id).then(ok => { if (ok) ringanDimuatPada = Date.now(); });
      }
      set({ loanDataFreshAt: 0 });
      let berhasil = false;
      try {
        const result = await get().refreshLoanDataFromCloud(id);
        berhasil = result?.success === true;
      } catch { /* dijadwalkan ulang di bawah */ }
      segarkanBerjalan = false;
      if (disposed || get().activeCommunityId !== id) return;
      if (berhasil) return;
      if (mintaUlang) segarkanSetelahJeda();
      else scheduleRefresh();
    };
    // Kanal warga/pinjaman tersambung lagi: perubahan selama putus tidak dikirim ulang oleh server,
    // jadi kelompok datanya dimuat ulang. Jeda acak supaya banyak HP tidak meminta bersamaan.
    const KELOMPOK_PULIH = { warga: 'warga', loans: 'pinjaman', payments: 'pinjaman', withdrawals: 'pinjaman', transfer_reports: 'pinjaman' };
    const perluPulih = new Set();
    let pulihTimer;
    let pulihBerjalan = false;
    let gagalPulih = 0;
    const segarkanWarga = async () => {
      const akun = akunSesi();
      const awal = get().wargaList;
      const list = await loadWargaFromSupabase(id);
      if (disposed || get().activeCommunityId !== id || akunBerganti(akun)) return true;
      if (get().wargaList !== awal) return false; // berubah saat memuat: jawaban ini bisa lebih tua
      if (!list?.length) return true;
      set({ wargaList: list, wargaBelumLengkap: false });
      ls.s('warga', tanpaPassword(list));
      return true;
    };
    const pulihkan = async () => {
      if (disposed || isPageHidden()) return;
      const kelompok = [...perluPulih];
      perluPulih.clear();
      pulihBerjalan = true;
      const hasil = await Promise.all(kelompok.map(async k => {
        try {
          if (k === 'warga') return await segarkanWarga();
          return (await get().refreshLoanDataFromCloud(id, { keuangan: false, hanyaBilaDiam: true })).success;
        } catch { return false; }
      }));
      pulihBerjalan = false;
      if (disposed || get().activeCommunityId !== id) return;
      kelompok.forEach((k, i) => { if (!hasil[i]) perluPulih.add(k); });
      if (hasil.every(Boolean)) { gagalPulih = 0; jadwalkanPulih(); return; }
      jadwalkanPulih(FAILED_REFRESH_RETRY_DELAYS_MS[Math.min(gagalPulih, FAILED_REFRESH_RETRY_DELAYS_MS.length - 1)]);
      gagalPulih += 1;
    };
    const jadwalkanPulih = (jeda = 1000 + Math.random() * 1500) => {
      // Di latar belakang: dijalankan saat aplikasi dibuka lagi (handleVisibilityChange).
      if (disposed || !perluPulih.size || pulihBerjalan || isPageHidden()) return;
      clearTimeout(pulihTimer);
      pulihTimer = setTimeout(pulihkan, jeda);
    };
    const handleVisibilityChange = () => {
      if (get().activeCommunityId !== id) return;
      if (!isPageHidden()) jadwalkanPulih();
      if (isPageHidden()) { hiddenSince = Date.now(); return; }
      const hiddenLong = hiddenSince > 0 && Date.now() - hiddenSince > RESUME_RESYNC_AFTER_MS;
      hiddenSince = 0;
      if (hiddenLong) {
        segarkanSetelahJeda();
      } else if (deferredWhileHidden) {
        deferredWhileHidden = false;
        scheduleRefresh();
      }
    };
    const handleOnline = () => {
      if (get().activeCommunityId !== id) return;
      // Sinyal kembali: perubahan selama terputus belum diterima.
      segarkanSetelahJeda();
    };
    if (typeof document !== 'undefined') document.addEventListener('visibilitychange', handleVisibilityChange);
    if (typeof window !== 'undefined') window.addEventListener('online', handleOnline);
    let txnPersistTimer;
    const scheduleTxnPersist = () => {
      clearTimeout(txnPersistTimer);
      txnPersistTimer = setTimeout(() => {
        // Sebelum muatan pertama datang daftarnya belum lengkap, jadi tidak disimpan.
        if (get().activeCommunityId === id && get().kasStatus === 'siap') ls.s('txns', get().txns);
      }, 1000);
    };
    const stopWriteListener = subscribeFinancialWrites(({ tenantId, pending, error }) => {
      if (tenantId !== id || get().activeCommunityId !== id) return;
      // Penolakan kunci (SQL 46) sudah punya pesan sendiri di AppLayout.
      if (error && !error.shownByCaller && error.hint !== 'kunci_uang') alert('Perubahan keuangan belum tersimpan. Data akan dimuat ulang dari server. Periksa koneksi dan coba lagi.');
      if (!pending) scheduleRefresh();
    });
    const unsubscribe = subscribeToChanges(id, (table, eventType, newRow, oldRow) => {
      if (get().activeCommunityId !== id) return;
      if (table === 'funds' || table === 'transaksi') {
        observeFinancialChange(id);
        const updates = applyFinancialRealtimeEvent(get(), table, eventType, newRow, oldRow);
        set(updates);
        if (updates.funds && get().kasStatus === 'siap') ls.s('funds', updates.funds);
        if (updates.txns) scheduleTxnPersist();
        scheduleRemoteRefresh();
        return;
      }
      let nextRow = table === 'dawis_collections' && newRow
        ? mapDawisCollectionRow(newRow)
        : (table === 'broadcast_dismissals' && newRow ? mapBroadcastDismissalRow(newRow) : newRow);
      const prevRow = table === 'dawis_collections' && oldRow
        ? mapDawisCollectionRow(oldRow)
        : (table === 'broadcast_dismissals' && oldRow ? mapBroadcastDismissalRow(oldRow) : oldRow);
      const state = get();
      const keyMap = {
        warga: 'wargaList', transaksi: 'txns', loans: 'loans', payments: 'payments', kata_warga: 'kataWarga', kata_saya: 'kataSaya',
        nomor_penting: 'nomorPenting', family_groups: 'familyGroups',
        admin_notifs: 'adminNotifs', transfer_reports: 'transferReports', dawis_collections: 'dawisCollections',
        arisan: 'arisans',
        broadcast_dismissals: 'broadcastDismissals',
        polling: 'pollingList', gallery_albums: 'galleryAlbums', community_archives: 'archives',
        inventaris: 'inventaris', barang_warga: 'barangWarga',
      };
      const storageKeyMap = { wargaList: 'warga', txns: 'txns', loans: 'loans', payments: 'payments', transferReports: 'transfer_reports', dawisCollections: 'dawis_collections', arisans: 'arisans', broadcastDismissals: 'broadcast_dismissals' };
      const stateKey = keyMap[table] || table;
      const current = state[stateKey] || [];
      const simpanCache = list => {
        if (!storageKeyMap[stateKey]) return;
        ls.s(storageKeyMap[stateKey], stateKey === 'transferReports' ? laporanUntukCache(list) : list);
      };

      if (table === 'dawis_collections' && nextRow?.id) {
        const localRow = current.find(r => r.id === nextRow.id);
        const localItems = Array.isArray(localRow?.items) ? localRow.items : [];
        const remoteItems = Array.isArray(nextRow.items) ? nextRow.items : [];
        const sameStatus = String(localRow?.status || 'draft') === String(nextRow.status || 'draft');
        const remoteItemIds = new Set(remoteItems.map(item => item?.id).filter(Boolean));
        const missingLocalItems = localItems.filter(item => item?.id && !remoteItemIds.has(item.id));
        if (sameStatus && missingLocalItems.length > 0 && localItems.length > remoteItems.length) {
          nextRow = {
            ...nextRow,
            items: [...remoteItems, ...missingLocalItems],
            updated_at: localRow?.updated_at || nextRow.updated_at,
          };
        }
      }
      
      if (eventType === 'INSERT') {
        if (!current.find(r => r.id === nextRow.id)) {
          const next = [nextRow, ...current];
          set({ [stateKey]: next });
          simpanCache(next);
        }
      } else if (eventType === 'UPDATE') {
        const next = current.map(r => r.id === nextRow.id ? nextRow : r);
        set({ [stateKey]: next });
        simpanCache(next);

      } else if (eventType === 'DELETE') {
        const next = current.filter(r => r.id !== prevRow.id);
        set({ [stateKey]: next });
        simpanCache(next);

      }
    }, {
      // Event yang terlewat saat koneksi putus perlu ditambal dari server. Keuangan cukup lewat
      // channel transaksi: tabel funds tidak disiarkan, jadi tidak ada yang terlewat di sana.
      onReconnect: (table) => {
        if (disposed || get().activeCommunityId !== id) return;
        if (table === 'transaksi') scheduleRefresh();
        const kelompok = KELOMPOK_PULIH[table];
        if (!kelompok) return;
        perluPulih.add(kelompok);
        // Aksi pinjaman menunggu data yang sudah ditambal.
        if (kelompok === 'pinjaman') set({ loanDataFreshAt: 0 });
        jadwalkanPulih();
      },
    });
    set({ _unsubscribeRealtime: () => {
      disposed = true;
      unsubscribe();
      stopWriteListener();
      clearTimeout(refreshTimer);
      clearTimeout(wargaTimer);
      clearTimeout(pulihTimer);
      clearTimeout(txnPersistTimer);
      if (typeof document !== 'undefined') document.removeEventListener('visibilitychange', handleVisibilityChange);
      if (typeof window !== 'undefined') window.removeEventListener('online', handleOnline);
    } });
    // Tidak ada refresh awal tanpa syarat: muatan awal di atas sudah membawa snapshot
    // keuangan. Kalau tidak terpakai, .finally di atas yang menjadwalkan refresh.
  },

  // Tabel ringan (tidak realtime): aturan terapkan sama dengan muatan awal (hanya bila ada baris).
  refreshLightTablesFromCloud: async (id = get().activeCommunityId) => {
    if (!id || id !== get().activeCommunityId) return;
    try {
      const data = await loadLightTablesFromSupabase(id);
      if (!data || get().activeCommunityId !== id) return;
      const updates = {};
      ['kataWarga', 'kataSaya', 'nomorPenting', 'broadcastDismissals', 'pollingList', 'familyGroups', 'inventaris', 'barangWarga', 'archives']
        .forEach(key => { if (data[key]?.length) updates[key] = data[key]; });
      ['kataWarga', 'kataSaya'].forEach(key => { if (updates[key]) updates[key] = gabungBelumTerkirim(updates[key], get()[key]); });
      if (Object.keys(updates).length) set(updates);
      if (updates.broadcastDismissals) ls.s('broadcast_dismissals', updates.broadcastDismissals);
      return true;
    } catch (error) {
      console.warn('[Supabase Sync] Light tables refresh failed:', error?.message || error);
    }
  },

  refreshFinancialFromCloud: async (id = get().activeCommunityId) => {
    if (!id || id !== get().activeCommunityId) return { success: false };
    try {
      const akun = akunSesi();
      const snapshot = await loadFinancialRows(id, { adaRiwayat: get().txns.length > 0 });
      if (id !== get().activeCommunityId || akunBerganti(akun)) return { success: false };
      // Muatan yang lebih baru sudah terpasang; jawaban ini tidak diperlukan lagi.
      if (isFinancialSnapshotSuperseded(id, snapshot.token)) return { success: true, dilewati: true };
      if (!canApplyFinancialSnapshot(id, snapshot.token)) return { success: false, retry: true };
      const txns = sortNewestFirst(snapshot.txns);
      const funds = fundsFromFinancialSnapshot(snapshot.funds, get().settings, get().arisans);
      markFinancialSnapshotApplied(id, snapshot.token);
      set({ funds, txns, kasStatus: 'siap' });
      tandaiKasSebagian(id, false);
      ls.s('funds', funds);
      ls.s('txns', txns);
      return { success: true };
    } catch (error) {
      console.warn('[Supabase] Financial refresh failed; keeping current data:', error);
      if (get().activeCommunityId === id && get().kasStatus === 'memuat') set({ kasStatus: 'gagal' });
      return { success: false, failed: true };
    }
  },

  // Dipanggil saat tab Pinjaman dibuka: tidak mengunduh ulang data yang baru saja dimuat.
  // Pencairan & persetujuan tetap diperiksa server dan ensureFreshLoanData seperti biasa.
  muatPinjamanBilaPerlu: async (id = get().activeCommunityId) => {
    const segar = () => Date.now() - (get().loanDataFreshAt || 0) < MUATAN_MASIH_BARU_MS;
    if (segar()) return { success: true, dilewati: true };
    const muatan = muatanKomunitas;
    if (muatan?.id === id && !muatan.selesai && Date.now() - muatan.mulai < MUATAN_MAKS_BERJALAN_MS) {
      await muatan.janji;
      if (get().activeCommunityId !== id || segar()) return { success: true, dilewati: true };
    }
    return get().refreshLoanDataFromCloud(id);
  },

  // Untuk halaman Pinjaman: muat ulang pinjaman, pembayaran, penarikan, laporan
  // transfer, dan snapshot keuangan (dana + transaksi). Dulu halaman ini memanggil
  // refreshCommunityFromCloud (21 tabel). Aturan gabung sama: daftar cloud yang
  // kosong/gagal tidak menimpa data yang ada.
  // keuangan: false = transaksi tidak ikut diunduh. hanyaBilaDiam = jawaban tidak dipasang bila
  // daftar di HP berubah selama memuat (dipakai saat menambal sambungan; pemanggil mencoba lagi).
  refreshLoanDataFromCloud: async (id = get().activeCommunityId, { keuangan = true, hanyaBilaDiam = false } = {}) => {
    if (!id || id !== get().activeCommunityId) return { success: false };
    const akun = akunSesi();
    const urutPinjaman = ++pinjamanDiminta;
    const awal = get();
    const [data, financialResult] = await Promise.all([
      loadLoanDataFromSupabase(id),
      keuangan ? get().refreshFinancialFromCloud(id) : { success: true },
    ]);
    if (!data || id !== get().activeCommunityId || akunBerganti(akun)) return { success: false };
    const current = get();
    if (hanyaBilaDiam && KUNCI_PINJAMAN.some(k => current[k] !== awal[k])) return { success: false };
    const keepWhenCloudEmpty = (cloudList, localList) => {
      if (Array.isArray(cloudList) && cloudList.length > 0) return cloudList;
      return Array.isArray(localList) ? localList : [];
    };
    const updates = {
      loans: keepWhenCloudEmpty(data.loans, current.loans),
      payments: keepWhenCloudEmpty(data.payments, current.payments),
      withdrawals: keepWhenCloudEmpty(data.withdrawals, current.withdrawals),
      transferReports: keepWhenCloudEmpty(data.transferReports, current.transferReports),
      loanUnlocks: keepWhenCloudEmpty(data.loanUnlocks, current.loanUnlocks),
    };
    tandaiPinjaman(updates, data, urutPinjaman);
    if (!updates.loans) return { success: financialResult?.success !== false, financial: financialResult };
    set(updates);
    ls.s('loans', updates.loans);
    ls.s('payments', updates.payments);
    ls.s('withdrawals', updates.withdrawals);
    ls.s('transfer_reports', laporanUntukCache(updates.transferReports));
    ls.s('loan_unlocks', updates.loanUnlocks);
    return { success: financialResult?.success !== false && dataPinjamanLengkap(data), financial: financialResult };
  },

  refreshCommunityFromCloud: async (id = get().activeCommunityId) => {
    if (!id) return { success: false, msg: 'Komunitas aktif tidak ditemukan' };
    if (id !== get().activeCommunityId) {
      return { success: false, msg: 'Refresh dibatalkan karena komunitas aktif sudah berbeda' };
    }

    const akun = akunSesi();
    const urutPinjaman = ++pinjamanDiminta;
    const data = await loadFromSupabase(id, { adaRiwayat: get().txns.length > 0 });
    if (!data) return { success: false, msg: 'Data cloud tidak tersedia' };
    if (id !== get().activeCommunityId || akunBerganti(akun)) {
      return { success: false, msg: 'Refresh dibatalkan karena komunitas aktif berubah' };
    }
    const keuanganUsang = isFinancialSnapshotSuperseded(id, data.financialToken);
    if (!keuanganUsang && (!data.financialSnapshot || !canApplyFinancialSnapshot(id, data.financialToken))) {
      return { success: false, retry: true, msg: 'Menunggu perubahan keuangan selesai.' };
    }
    const current = get();
    const keepWhenCloudEmpty = (cloudList, localList) => {
      if (Array.isArray(cloudList) && cloudList.length > 0) return cloudList;
      return Array.isArray(localList) ? localList : [];
    };

    const mergedSettings = { ...INIT_SETTINGS, ...get().settings, ...(data.settings || {}) };
    if (!mergedSettings.jenis_iuran || !mergedSettings.jenis_iuran.length) {
      mergedSettings.jenis_iuran = DEFAULT_JENIS_IURAN;
    }

    const cloudArisans = data.arisans || [];
    const baseFunds = keuanganUsang ? current.funds : fundsFromFinancialSnapshot(data.funds, mergedSettings, cloudArisans);
    const mergedTxns = keuanganUsang ? current.txns : sortNewestFirst(data.txns);
    if (!keuanganUsang) markFinancialSnapshotApplied(id, data.financialToken);

    const updates = {
      settings: mergedSettings,
      txns: mergedTxns,
      funds: baseFunds,
      loans: keepWhenCloudEmpty(data.loans, current.loans),
      payments: keepWhenCloudEmpty(data.payments, current.payments),
      wargaList: keepWhenCloudEmpty(data.wargaList, current.wargaList),
      withdrawals: keepWhenCloudEmpty(data.withdrawals, current.withdrawals),
      transferReports: keepWhenCloudEmpty(data.transferReports, current.transferReports),
      dawisCollections: keepWhenCloudEmpty(data.dawisCollections, current.dawisCollections),
      arisans: keepWhenCloudEmpty(data.arisans, current.arisans),
      kataWarga: keepWhenCloudEmpty(gabungBelumTerkirim(data.kataWarga, current.kataWarga), current.kataWarga),
      kataSaya: keepWhenCloudEmpty(gabungBelumTerkirim(data.kataSaya, current.kataSaya), current.kataSaya),
      nomorPenting: keepWhenCloudEmpty(data.nomorPenting, current.nomorPenting),
      adminNotifs: keepWhenCloudEmpty(data.adminNotifs, current.adminNotifs),
      broadcasts: keepWhenCloudEmpty(data.broadcasts, current.broadcasts),
      broadcastDismissals: keepWhenCloudEmpty(data.broadcastDismissals, current.broadcastDismissals),
      loanUnlocks: keepWhenCloudEmpty(data.loanUnlocks, current.loanUnlocks),
      pollingList: keepWhenCloudEmpty(data.pollingList, current.pollingList),
      familyGroups: keepWhenCloudEmpty(data.familyGroups, current.familyGroups),
      barangWarga: keepWhenCloudEmpty(data.barangWarga, current.barangWarga),
      archives: keepWhenCloudEmpty(data.archives, current.archives),
      inventaris: keepWhenCloudEmpty(data.inventaris, current.inventaris),
    };
    if (data.wargaList?.length) updates.wargaBelumLengkap = false;
    if (!keuanganUsang) updates.kasStatus = 'siap';
    tandaiPinjaman(updates, data, urutPinjaman);

    set(updates);
    if (updates.kasStatus) tandaiKasSebagian(id, false);
    ls.s('settings', updates.settings);
    ls.s('funds', updates.funds);
    ls.s('txns', updates.txns);
    ls.s('loans', get().loans);
    ls.s('payments', get().payments);
    ls.s('warga', updates.wargaList);
    ls.s('withdrawals', get().withdrawals);
    ls.s('transfer_reports', laporanUntukCache(get().transferReports));
    ls.s('dawis_collections', updates.dawisCollections);
    ls.s('arisans', updates.arisans);
    ls.s('kataWarga', updates.kataWarga);
    ls.s('kataSaya', updates.kataSaya);
    ls.s('nomorPenting', updates.nomorPenting);
    ls.s('adminNotifs', updates.adminNotifs);
    ls.s('broadcasts', updates.broadcasts);
    ls.s('broadcast_dismissals', updates.broadcastDismissals);
    ls.s('loan_unlocks', get().loanUnlocks);
    ls.s('pollingList', updates.pollingList);
    ls.s('familyGroups', updates.familyGroups);
    ls.s('barangWarga', updates.barangWarga);
    ls.s('archives', updates.archives);
    ls.s('inventaris', updates.inventaris);

    scheduleFinancialSnapshotComparison(id, get);

    return {
      success: true,
      loans: updates.loans.length,
      payments: updates.payments.length,
      txns: updates.txns.length,
    };
  },

  joinCommunity: async (code, currentUser) => {
    const cleanCode = code.trim().toLowerCase();
    
    // 1. Cari komunitas yang cocok dengan kode (menggunakan ID)
    const rawComms = localStorage.getItem('dw_communities');
    if (!rawComms) {
      return { ok: false, error: 'Sistem belum memiliki komunitas terdaftar.' };
    }
    
    const communities = JSON.parse(rawComms);
    const targetComm = communities.find(c => c.id.toLowerCase() === cleanCode);
    
    if (!targetComm) {
      return { ok: false, error: `Komunitas dengan kode "${code}" tidak ditemukan. Pastikan kodenya benar.` };
    }

    if (!currentUser) {
      return { ok: false, error: 'Sesi Anda tidak valid. Silakan login kembali.' };
    }

    // 3. Tambahkan user ke daftar warga komunitas tujuan
    try {
      const wargaKey = `dw_${targetComm.id}_warga`;
      const rawWarga = localStorage.getItem(wargaKey);
      const wargaList = rawWarga ? JSON.parse(rawWarga) : [];
      
      const existing = wargaList.find(w => w.hp === currentUser.hp);
      if (existing?.status === 'pending_join') {
        return { ok: true, status: 'pending', communityId: targetComm.id, message: 'Permintaan gabung Anda masih menunggu persetujuan admin.' };
      }
      if (existing && existing.aktif !== false) {
        return { ok: true, status: 'joined', communityId: targetComm.id, message: 'Anda sudah tergabung dalam komunitas ini.' };
      }

      // Tambahkan sebagai request warga baru. Admin komunitas tujuan harus menyetujui dulu.
      const newUser = {
        ...currentUser,
        id: `${currentUser.id || uid()}_${targetComm.id}`,
        role: 'warga',
        roles: ['warga'],
        tenant_id: targetComm.id,
        status: 'pending_join',
        aktif: false,
        join_requested_at: new Date().toISOString(),
        created_at: new Date().toISOString()
      };
      
      wargaList.push(newUser);
      localStorage.setItem(wargaKey, JSON.stringify(wargaList));
      
      // Memaksa HubPage untuk re-render
      set({ communities: [...communities] }); 
      
      return { ok: true, status: 'pending', communityId: targetComm.id, message: 'Permintaan gabung sudah dikirim. Tunggu persetujuan admin komunitas tujuan.' };
    } catch (e) {
      console.error('Gagal bergabung:', e);
      return { ok: false, error: 'Gagal mengirim permintaan gabung.' };
    }
  },

  updateCommunityRole: (id, role) => {
    // Dasar: daftar tersimpan. Saat login di HP baru, daftar di layar masih kosong dan
    // tidak boleh menimpa daftar komunitas yang baru saja disimpan.
    let tersimpan = [];
    try { tersimpan = JSON.parse(localStorage.getItem('dw_communities') || '[]') || []; } catch { /* pakai daftar di layar */ }
    const newComms = (tersimpan.length ? tersimpan : get().communities).map(c => c.id === id ? { ...c, role } : c);
    set({ communities: newComms });
    localStorage.setItem('dw_communities', JSON.stringify(newComms));
  },

  // ── Reset all (untuk logout) ──────────────────────────────────
  reset: () => {
    // Unsubscribe realtime
    if (get()._unsubscribeRealtime) get()._unsubscribeRealtime();
    localStorage.removeItem('dw_active_comm_id');
    set({
      activeCommunityId: 'default',
      kasStatus: 'siap',
      settings: INIT_SETTINGS,
      funds: [], txns: [], loans: [], payments: [],
      wargaList: [], withdrawals: [], transferReports: [], arisans: [], kataWarga: [], kataSaya: [], nomorPenting: [], adminNotifs: [], broadcasts: [], broadcastDismissals: [], loanUnlocks: [], pollingList: [], familyGroups: [], barangWarga: [], galleryAlbums: [], archives: [], modal: null,
      _unsubscribeRealtime: null,
    });
  },

  // ── Backup JSON (hanya unduh) ─────────────────────────────────
  // Lengkap atau batal: melempar error bila ada data yang tidak terbaca penuh.
  // Fungsi pulihkan dari file sengaja tidak ada (audit Astra II, 23 Des 2026): bisa
  // menimpa data baru dan tidak bisa dibatalkan.
  exportFullData: async () => {
    const tenantId = get().activeCommunityId;
    if (!isSupabaseConfigured() || !isValidTenantId(tenantId)) throw new Error('Komunitas belum terbaca. Muat ulang aplikasi lalu coba lagi.');
    const data = await ambilDataBackup({
      supabase,
      bacaKeuangan: loadFinancialRows,
      petakan: { kataWarga: mapKataWargaRow, broadcastDismissals: mapBroadcastDismissalRow, dawisCollections: mapDawisCollectionRow },
    }, tenantId);

    const namaKomunitas = data.settings?.nama_komunitas || 'DANAWARGA';
    const backupData = {
      version: '1.2',
      source: 'Cloud',
      timestamp: new Date().toISOString(),
      community_id: tenantId,
      community_name: namaKomunitas,
      jumlah_baris: hitungBaris(data),
      tidak_termasuk: TIDAK_TERMASUK,
      data,
    };
    const blob = new Blob([JSON.stringify(backupData, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `BACKUP_CLOUD_${namaKomunitas.replace(/\s+/g, '_').toUpperCase()}_${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    return { fileName: a.download, jumlah: backupData.jumlah_baris };
  },

  // ── Bulk Import Warga ───────────────────────────────────────
  // Menunggu jawaban server per orang. Yang gagal tidak masuk daftar di HP dan
  // dikembalikan di `gagal` (dengan id yang sama) supaya bisa dicoba lagi tanpa dobel.
  importWarga: async (dataArray, onProgress = () => {}) => {
    const { activeCommunityId, familyGroups } = get();
    const tenantId = getReliableTenantId(activeCommunityId);
    if (!isValidTenantId(tenantId)) {
      return { success: false, msg: 'Komunitas belum terbaca. Import warga tidak disimpan agar tidak masuk tenant default.' };
    }
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      return { success: false, msg: 'Tidak ada koneksi internet. Belum ada yang disimpan.' };
    }
    // Pencocokan butuh daftar warga lengkap, supaya warga lama tidak tercatat dobel.
    if (get().wargaBelumLengkap) {
      try {
        const list = await loadWargaFromSupabase(tenantId);
        if (get().activeCommunityId !== activeCommunityId) throw new Error('komunitas berubah');
        if (list?.length) set({ wargaList: list });
        set({ wargaBelumLengkap: false });
      } catch {
        return { success: false, msg: 'Daftar warga belum termuat dari server. Belum ada yang disimpan. Coba lagi sebentar lagi.' };
      }
    }
    const { wargaList } = get();
    let newWarga = [...wargaList];
    let newFamilyGroups = [...familyGroups];
    const barisPerWarga = new Map(); // id warga → baris file asalnya
    let skipped = 0;
    let familiesCreated = 0;
    let familiesUpdated = 0;
    const familyWarnings = [];
    const familyBuckets = new Map();

    const normalizeFamilyRole = (role) => {
      const val = (role || '').toString().trim().toLowerCase();
      if (!val) return '';
      if (['admin', 'kepala', 'kepala_keluarga', 'kepala keluarga'].includes(val)) return 'admin';
      return 'member';
    };

    dataArray.forEach(row => {
      const nama = (row.nama || '').toString().trim();
      const cleanUsername = get().normalizeUsername((row.username || row.nik || row.hp || '').toString().trim().replace(/^['"]|['"]$/g, ''));
      const cleanPhone = get().normalizeUsername((row.no_hp || row.hp2 || row.nomor_hp || '').toString().trim().replace(/^['"]|['"]$/g, ''));
      const legacyNik = get().normalizeUsername((row.nik || '').toString().trim().replace(/^['"]|['"]$/g, ''));
      const noKk = (row.no_kk || '').toString().trim().replace(/^['"]|['"]$/g, '');
      const roleKeluarga = normalizeFamilyRole(row.role_keluarga);
      const tanggalLahir = (row.tanggal_lahir || row.tgl_lahir || row.birth_date || '').toString().trim();
      const customValues = {
        ...(row.custom_values || {}),
        ...(legacyNik ? { nik: legacyNik } : {}),
        ...(noKk ? { no_kk: noKk } : {}),
        ...(roleKeluarga ? { role_keluarga: roleKeluarga } : {}),
        ...(tanggalLahir ? { tanggal_lahir: tanggalLahir } : {}),
      };

      // No HP boleh kosong (warga yang tidak memakai aplikasi). Yang kosong tidak dibandingkan.
      if (!nama || cleanUsername === '') {
        skipped++;
        return;
      }

      const existsIdx = newWarga.findIndex(w => get().normalizeUsername(w.hp) === cleanUsername);
      let wargaId = null;
      let wargaNama = nama;

      if (existsIdx > -1) {
        const phoneUsed = cleanPhone !== '' && newWarga.some((w, idx) => idx !== existsIdx && (
          get().normalizeUsername(w.hp) === cleanPhone || get().normalizeUsername(w.hp2) === cleanPhone
        ));
        if (phoneUsed) {
          skipped++;
          return;
        }
        newWarga[existsIdx] = {
          ...newWarga[existsIdx],
          nama: nama || newWarga[existsIdx].nama,
          hp2: cleanPhone || newWarga[existsIdx].hp2,
          alamat: row.alamat || newWarga[existsIdx].alamat,
          dawis: row.dawis || newWarga[existsIdx].dawis,
          custom_values: { ...(newWarga[existsIdx].custom_values || {}), ...customValues }
        };
        wargaId = newWarga[existsIdx].id;
        wargaNama = newWarga[existsIdx].nama;
      } else {
        const phoneUsed = cleanPhone !== '' && newWarga.some(w =>
          get().normalizeUsername(w.hp) === cleanPhone || get().normalizeUsername(w.hp2) === cleanPhone
        );
        if (get().isUsernameTakenGlobal(cleanUsername) || phoneUsed) {
          skipped++;
          return;
        }
        const w = {
          id: row.id_impor || uid(),
          nama: nama || 'Tanpa Nama',
          hp: cleanUsername,
          hp2: cleanPhone,
          password: row.password_default || row.password || '123456',
          alamat: row.alamat || '',
          dawis: row.dawis || '',
          roles: ['warga'],
          aktif: true,
          status: 'approved',
          custom_values: customValues,
          created_at: new Date().toISOString(),
          tenant_id: tenantId
        };
        newWarga.push(w);
        wargaId = w.id;
        wargaNama = w.nama;
      }
      barisPerWarga.set(wargaId, [...(barisPerWarga.get(wargaId) || []), row]);

      if (noKk) {
        const bucket = familyBuckets.get(noKk) || [];
        bucket.push({ id: wargaId, nama: wargaNama, role: roleKeluarga || 'member' });
        familyBuckets.set(noKk, bucket);
      }
    });

    // Kirim per orang, 4 sekaligus, dan tunggu jawabannya.
    const lamaById = new Map(wargaList.map(w => [w.id, w]));
    const tugas = newWarga.filter(w => barisPerWarga.has(w.id)).map(w => ({
      w, patch: lamaById.has(w.id) ? changedColumns(lamaById.get(w.id), w) : null,
    }));
    const berhasil = new Map();
    const gagal = [];
    let selesai = 0;
    const antre = [...tugas];
    const pekerja = async () => {
      while (antre.length) {
        const { w, patch } = antre.shift();
        const hasil = patch === null
          ? await sync.wargaBaru(w, tenantId)
          : (Object.keys(patch).length ? await sync.wargaPatch(w, patch, tenantId) : { success: true });
        if (hasil?.success) berhasil.set(w.id, { w, patch });
        else barisPerWarga.get(w.id).forEach(row => gagal.push({ ...row, ...(patch === null ? { id_impor: w.id } : {}) }));
        onProgress(++selesai, tugas.length);
      }
    };
    await Promise.all([pekerja(), pekerja(), pekerja(), pekerja()]);

    if (get().activeCommunityId !== activeCommunityId) {
      return { success: false, msg: 'Komunitas berganti saat menyimpan. Buka lagi komunitasnya, lalu periksa daftar warga.' };
    }
    // Tempelkan yang berhasil ke daftar TERBARU (daftar bisa berubah selama menunggu).
    const terbaru = get().wargaList || [];
    const adaDiDaftar = new Set(terbaru.map(w => w.id));
    const daftarBaru = terbaru.map(w => (berhasil.get(w.id)?.patch ? { ...w, ...berhasil.get(w.id).patch } : w));
    berhasil.forEach(({ w, patch }, id) => {
      if (patch !== null || adaDiDaftar.has(id)) return;
      const { password: _password, ...tanpaPassword } = w;
      void _password;
      daftarBaru.push(tanpaPassword);
    });
    pickRowPatches('warga', terbaru, daftarBaru); // catat sebagai sudah terkirim
    ls.s('warga', daftarBaru);
    set({ wargaList: daftarBaru });

    const keluargaBerubah = [];
    familyBuckets.forEach((members, noKk) => {
      if (members.some(m => !berhasil.has(m.id))) {
        familyWarnings.push(`KK ${noKk}: ada anggota yang belum tersimpan.`);
        return;
      }
      const uniqMembers = Array.from(new Map(members.map(m => [m.id, m])).values());
      const admins = uniqMembers.filter(m => m.role === 'admin');

      if (admins.length !== 1) {
        familyWarnings.push(`KK ${noKk}: perlu tepat 1 admin, ditemukan ${admins.length}.`);
        return;
      }

      const admin = admins[0];
      const conflictFamily = newFamilyGroups.find(f =>
        f.admin_id !== admin.id &&
        (f.anggota || []).some(a => uniqMembers.some(m => m.id === a.id))
      );
      const existingFamily = newFamilyGroups.find(f => f.admin_id === admin.id);

      if (conflictFamily && (!existingFamily || existingFamily.id !== conflictFamily.id)) {
        familyWarnings.push(`KK ${noKk}: ada anggota yang sudah tergabung di keluarga lain.`);
        return;
      }

      const familyPayload = {
        id: existingFamily?.id || uid(),
        nama: existingFamily?.nama || `Keluarga ${admin.nama}`,
        admin_id: admin.id,
        anggota: uniqMembers.map(m => ({
          id: m.id,
          role: m.id === admin.id ? 'admin' : 'member',
          status: 'active'
        })),
        goals: existingFamily?.goals || [],
        created_at: existingFamily?.created_at || new Date().toISOString()
      };

      if (existingFamily) {
        newFamilyGroups = newFamilyGroups.map(f => f.id === existingFamily.id ? familyPayload : f);
        familiesUpdated++;
      } else {
        newFamilyGroups = [familyPayload, ...newFamilyGroups];
        familiesCreated++;
      }
      keluargaBerubah.push(familyPayload);
    });

    if (keluargaBerubah.length) {
      ls.s('familyGroups', newFamilyGroups);
      set({ familyGroups: newFamilyGroups });
      sync.familyGroups(keluargaBerubah, tenantId);
    }

    const tersimpan = [...berhasil.values()];
    return {
      success: true,
      added: tersimpan.filter(x => x.patch === null).length,
      updated: tersimpan.filter(x => x.patch !== null).length,
      skipped,
      gagal,
      total: daftarBaru.length,
      familiesCreated,
      familiesUpdated,
      familyWarnings
    };
  },

  // ── SHU & Interest Helpers ─────────────────────────────────────
  getSHUMetrics: (year = new Date().getFullYear()) => {
    const { txns, wargaList, settings } = get();
    const months = [`${year}-01`, `${year}-02`, `${year}-03`, `${year}-04`, `${year}-05`, `${year}-06`, `${year}-07`, `${year}-08`, `${year}-09`, `${year}-10`, `${year}-11`, `${year}-12`];
    const today = todayStr();
    const currentMonth = today.slice(0, 7);
    
    // 1. Calculate Total Interest Income for the year (from JASA_ADMIN fund)
    const yearTxns = txns.filter(t => (t.tanggal || t.tgl) && (t.tanggal || t.tgl).startsWith(String(year)));
    const totalInterest = yearTxns
      .filter(t => t.dana === 'JASA_ADMIN' && t.jenis === 'MASUK')
      .reduce((s, t) => s + t.jumlah, 0);

    const poolPenabung = Math.round(totalInterest * (settings.shu_split_penabung / 100));
    const poolPeminjam = Math.round(totalInterest * (settings.shu_split_peminjam / 100));
    const poolPengurus = Math.round(totalInterest * (settings.shu_split_pengurus / 100));

    // 2. Calculate Borrower Stats (Interest Paid per Person)
    const borrowerStats = {};
    yearTxns.filter(t => t.dana === 'JASA_ADMIN' && t.jenis === 'MASUK' && t.warga_id).forEach(t => {
      borrowerStats[t.warga_id] = (borrowerStats[t.warga_id] || 0) + t.jumlah;
    });

    // 3. Calculate Saver Points (Bulan Mengendap Logic)
    // Points = Sum of (Balance at the start of each month)
    const saverPoints = {};
    let totalGrandPoints = 0;

    wargaList.filter(w => w.aktif !== false).forEach(w => {
      let memberTotalPoints = 0;
      months.forEach(m => {
        if (m >= currentMonth) return; // Only count full past months
        
        // Balance at start of month M = balance at end of month M-1
        // (Sum of all txns before 1st of month M)
        const balAtStart = txns
          .filter(t => t.warga_id === w.id && t.dana === 'SP' && (t.tanggal || t.tgl) && (t.tanggal || t.tgl) < m + '-01')
          .reduce((s, t) => s + (t.jenis === 'MASUK' ? t.jumlah : -t.jumlah), 0);
          
        memberTotalPoints += Math.max(0, balAtStart);
      });
      saverPoints[w.id] = memberTotalPoints;
      totalGrandPoints += memberTotalPoints;
    });

    return {
      totalInterest,
      pools: { penabung: poolPenabung, peminjam: poolPeminjam, pengurus: poolPengurus },
      borrowerStats,
      saverPoints,
      totalGrandPoints
    };
  },
}));

// ── Migration Check ─────────────────────────────────────────────
// If no community-specific data exists but global data does, migrate it to 'default'
const migrateToDefault = () => {
const isolated = ['settings', 'funds', 'txns', 'loans', 'payments', 'warga', 'arisans', 'withdrawals', 'transfer_reports', 'dawis_collections', 'kataWarga', 'kataSaya', 'nomorPenting', 'adminNotifs', 'broadcasts', 'pollingList', 'familyGroups', 'inventaris', 'barangWarga', 'galleryAlbums', 'archives', 'loan_unlocks'];
  isolated.forEach(k => {
    const globalKey = `dw_${k}`;
    const localKey = `dw_default_${k}`;
    const globalData = localStorage.getItem(globalKey);
    if (globalData && !localStorage.getItem(localKey)) {
      localStorage.setItem(localKey, globalData);
      // We keep globalData for now to avoid breaking things if something goes wrong
    }
  });
};
dropLegacySharedCacheKeys();
migrateToDefault();

export default useAppStore;
