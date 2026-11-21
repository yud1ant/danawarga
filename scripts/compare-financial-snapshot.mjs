import fs from 'node:fs/promises';
import path from 'node:path';
import process from 'node:process';
import { createClient } from '@supabase/supabase-js';
import { computeFin } from '../src/utils.js';
import {
  buildClientFinancialSnapshot,
  compareFinancialSnapshots,
} from '../src/lib/financialSnapshotCompare.js';

const tenantId = process.argv[2];
if (!tenantId) {
  throw new Error('Gunakan: node scripts/compare-financial-snapshot.mjs <tenant_id>');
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

const supabase = createClient(env.VITE_SUPABASE_URL, env.VITE_SUPABASE_ANON_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
});

async function selectAll(table, orderBy = 'created_at') {
  const rows = [];
  const pageSize = 1000;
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

const [settings, funds, txns, loans, withdrawals, arisans, rpcResult] = await Promise.all([
  selectSettings(),
  selectAll('funds', 'nama'),
  selectAll('transaksi'),
  selectAll('loans'),
  selectAll('withdrawals'),
  selectAll('arisan'),
  supabase.rpc('get_financial_snapshot', { p_tenant_id: tenantId }),
]);

if (rpcResult.error) throw new Error(`get_financial_snapshot: ${rpcResult.error.message}`);

const fin = computeFin(funds, loans, settings, txns, withdrawals, arisans);
const clientSnapshot = buildClientFinancialSnapshot(tenantId, fin, txns.length);
const comparison = compareFinancialSnapshots(clientSnapshot, rpcResult.data);

const result = {
  tenant_id: tenantId,
  compared_at: new Date().toISOString(),
  client_transaction_count: txns.length,
  server_transaction_count: Number(rpcResult.data?.ledger?.transaction_count) || 0,
  matches: comparison.matches,
  differences: comparison.differences,
  client_financial: clientSnapshot.financial,
  server_financial: rpcResult.data?.financial || null,
};

console.log(JSON.stringify(result, null, 2));
if (!comparison.matches) process.exitCode = 1;
