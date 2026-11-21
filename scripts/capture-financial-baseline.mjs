import fs from 'node:fs/promises';
import path from 'node:path';
import process from 'node:process';
import { createClient } from '@supabase/supabase-js';
import { computeFin } from '../src/utils.js';

const tenantId = process.argv[2];
if (!tenantId) {
  throw new Error('Gunakan: node scripts/capture-financial-baseline.mjs <tenant_id>');
}

const rootDir = path.resolve(import.meta.dirname, '..');
const envText = await fs.readFile(path.join(rootDir, '.env.local'), 'utf8');
const env = Object.fromEntries(
  envText
    .split(/\r?\n/)
    .map(line => line.trim())
    .filter(line => line && !line.startsWith('#') && line.includes('='))
    .map(line => {
      const separator = line.indexOf('=');
      return [line.slice(0, separator).trim(), line.slice(separator + 1).trim()];
    }),
);

const supabaseUrl = env.VITE_SUPABASE_URL;
const supabaseAnonKey = env.VITE_SUPABASE_ANON_KEY;
if (!supabaseUrl || !supabaseAnonKey) {
  throw new Error('VITE_SUPABASE_URL atau VITE_SUPABASE_ANON_KEY tidak ditemukan.');
}

const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: { persistSession: false, autoRefreshToken: false },
});

async function selectAll(table, { orderBy = 'created_at', pageSize = 1000 } = {}) {
  const rows = [];
  let from = 0;

  while (true) {
    let query = supabase
      .from(table)
      .select('*')
      .eq('tenant_id', tenantId)
      .order(orderBy, { ascending: false });

    if (orderBy !== 'id') query = query.order('id', { ascending: false });
    query = query.range(from, from + pageSize - 1);

    const { data, error } = await query;
    if (error) throw new Error(`${table}: ${error.message}`);
    rows.push(...(data || []));
    if (!data || data.length < pageSize) break;
    from += pageSize;
  }

  return rows;
}

async function selectSettings() {
  const { data, error } = await supabase
    .from('settings')
    .select('*')
    .eq('tenant_id', tenantId)
    .maybeSingle();
  if (error) throw new Error(`settings: ${error.message}`);
  return data || {};
}

async function exactCount(table) {
  const { count, error } = await supabase
    .from(table)
    .select('*', { count: 'exact', head: true })
    .eq('tenant_id', tenantId);
  if (error) throw new Error(`${table} count: ${error.message}`);
  return count || 0;
}

const capturedAt = new Date().toISOString();
const [settings, funds, txns, loans, withdrawals, arisans, transactionCount] = await Promise.all([
  selectSettings(),
  selectAll('funds', { orderBy: 'nama' }),
  selectAll('transaksi'),
  selectAll('loans'),
  selectAll('withdrawals'),
  selectAll('arisan'),
  exactCount('transaksi'),
]);

const uniqueTransactionCount = new Set(txns.map(txn => txn.id)).size;
if (txns.length !== transactionCount || uniqueTransactionCount !== transactionCount) {
  throw new Error(
    `Ledger tidak lengkap: database=${transactionCount}, dimuat=${txns.length}, unik=${uniqueTransactionCount}`,
  );
}

const fin = computeFin(funds, loans, settings, txns, withdrawals, arisans);
if (!fin) throw new Error('computeFin() gagal menghasilkan baseline.');

const numberMap = value => Object.fromEntries(
  Object.entries(value || {})
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([key, amount]) => [key, Number(amount) || 0]),
);

const snapshot = {
  schema_version: 1,
  captured_at: capturedAt,
  tenant_id: tenantId,
  source: 'Supabase read-only + current frontend computeFin()',
  ledger: {
    database_count: transactionCount,
    loaded_count: txns.length,
    unique_id_count: uniqueTransactionCount,
    oldest_transaction_date: txns.reduce((oldest, txn) => {
      const date = txn.tanggal || txn.tgl || null;
      return date && (!oldest || date < oldest) ? date : oldest;
    }, null),
    newest_transaction_date: txns.reduce((newest, txn) => {
      const date = txn.tanggal || txn.tgl || null;
      return date && (!newest || date > newest) ? date : newest;
    }, null),
  },
  financial: {
    total_kas: Number(fin.totalKas) || 0,
    total_piutang: Number(fin.totalPiutang) || 0,
    kas_efektif: Number(fin.kasPhysical) || 0,
    total_cadangan: Number(fin.cadangan) || 0,
    dana_tersedia: Number(fin.danaArsedia) || 0,
    reservasi_simpanan_jangka_pendek: Number(fin.reservasiJP) || 0,
    pool_saldo: Number(fin.poolSaldo) || 0,
    jumlah_peminjam: Number(fin.jumlahPeminjam) || 0,
  },
  funds: (fin.funds || []).map(fund => ({
    id: fund.id,
    nama: fund.nama,
    saldo: Number(fund.saldo) || 0,
    piutang: Number(fin.piutangByFund?.[fund.id]) || 0,
    cadangan: Number(fin.cadanganByFund?.[fund.id]) || 0,
    batas_pinjaman: Number(fin.loanCapacityByFund?.[fund.id]) || 0,
  })),
  piutang_per_fund: numberMap(fin.piutangByFund),
  cadangan_per_fund: numberMap(fin.cadanganByFund),
  batas_pinjaman_per_fund: numberMap(fin.loanCapacityByFund),
};

const outputDir = path.join(rootDir, 'audit-baselines');
await fs.mkdir(outputDir, { recursive: true });
const outputPath = path.join(outputDir, `financial-baseline-${tenantId}.json`);
await fs.writeFile(outputPath, `${JSON.stringify(snapshot, null, 2)}\n`, 'utf8');

console.log(JSON.stringify({ outputPath, ...snapshot }, null, 2));
