// Iuran & setoran tabungan saya di SEMUA komunitas (ANALISIS-IURAN-LINTAS-KOMUNITAS-2026-12-21.md).
// HANYA MEMBACA: SELECT memberships/transaksi/settings milik akun ini, hasilnya tidak masuk store
// dan tidak ditulis ke database. Disimpan di HP sebagai cache baca supaya tetap tampil saat offline.
import { communityEntries } from './keuanganPribadi.js';

const DITOLAK = ['pending', 'pending_join', 'rejected', 'ditolak'];

// Pasangan (tenant, warga) milik saya; aturan aktif sama dengan danawarga_rls.dw_is_member.
export const myMembershipPairs = (memberships = []) => {
  const seen = new Set();
  const out = [];
  (memberships || []).forEach(m => {
    if (!m?.tenant_id || !m?.warga_id) return;
    if (m.aktif === false) return;
    if (DITOLAK.includes(String(m.status || 'approved').toLowerCase())) return;
    const key = `${m.tenant_id}|${m.warga_id}`;
    if (seen.has(key)) return;
    seen.add(key);
    out.push({ tenantId: m.tenant_id, wargaId: m.warga_id });
  });
  return out;
};

// Baris transaksi → entri otomatis, per pasangan tenant+warga (tidak pernah silang tenant).
export const buildLintasEntries = ({ pairs = [], rows = [], settingsRows = [] } = {}) => {
  const settingsByTenant = new Map((settingsRows || []).map(s => [s?.tenant_id, s]));
  const out = [];
  const seen = new Set();
  (pairs || []).forEach(({ tenantId, wargaId }) => {
    const s = settingsByTenant.get(tenantId) || {};
    const txns = (rows || []).filter(r => r?.tenant_id === tenantId);
    communityEntries({
      txns,
      wargaId,
      jenisIuran: Array.isArray(s.jenis_iuran) ? s.jenis_iuran : [],
      komunitas: s.nama_komunitas || s.nama_rt || '',
      tenantId,
    }).forEach(e => {
      if (seen.has(e.id)) return;
      seen.add(e.id);
      out.push(e);
    });
  });
  return out;
};

// Yang ditampilkan: semua komunitas KECUALI yang sedang aktif (itu sudah dari store, tidak dobel).
export const otherCommunityOnly = (entries = [], activeTenantId) => (
  (entries || []).filter(e => e?.tenantId && e.tenantId !== activeTenantId)
);

const cacheKey = (accountId) => `dw_pf_lintas_${accountId}`;

export const readLintasCache = (accountId) => {
  if (!accountId) return [];
  try {
    const parsed = JSON.parse(localStorage.getItem(cacheKey(accountId)) || '[]');
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};

const writeLintasCache = (accountId, entries) => {
  try { localStorage.setItem(cacheKey(accountId), JSON.stringify(entries)); } catch { /* cache saja */ }
};

// Mengembalikan entri semua komunitas (termasuk yang aktif; disaring saat tampil),
// atau null bila tidak bisa dimuat (pemanggil tetap memakai cache).
export async function loadLintasKomunitas({ supabase, accountId }) {
  if (!supabase || !accountId) return null;
  const { data: memberships, error: mErr } = await supabase
    .from('memberships')
    .select('tenant_id, warga_id, aktif, status')
    .eq('account_id', accountId);
  if (mErr) throw mErr;
  // Akun yang login pasti punya keanggotaan: kosong berarti belum boleh membaca, cache dibiarkan.
  if (!memberships?.length) return null;

  const pairs = myMembershipPairs(memberships);
  const tenants = [...new Set(pairs.map(p => p.tenantId))];
  // Satu komunitas saja: tidak ada yang perlu ditarik.
  if (tenants.length < 2) {
    writeLintasCache(accountId, []);
    return [];
  }
  const wargaIds = [...new Set(pairs.map(p => p.wargaId))];

  const [{ data: rows, error: tErr }, { data: settingsRows, error: sErr }] = await Promise.all([
    supabase
      .from('transaksi')
      .select('id, tenant_id, warga_id, tanggal, created_at, jumlah, jenis, jenis_txn, dana, bulan')
      .in('tenant_id', tenants)
      .in('warga_id', wargaIds)
      .in('jenis_txn', ['IURAN', 'SIMPANAN'])
      .order('tanggal', { ascending: false })
      .limit(3000),
    supabase
      .from('settings')
      .select('tenant_id, nama_komunitas, nama_rt, jenis_iuran')
      .in('tenant_id', tenants),
  ]);
  if (tErr) throw tErr;
  if (sErr) throw sErr;

  const entries = buildLintasEntries({ pairs, rows, settingsRows });
  writeLintasCache(accountId, entries);
  return entries;
}
