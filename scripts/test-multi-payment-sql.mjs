import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const sql = readFileSync(new URL('../supabase/sql/supabase-multi-payment-rpc-09-install.sql', import.meta.url), 'utf8');

for (const required of [
  'for update',
  "metadata->>'source_report_id' = p_report_id",
  "raise exception 'Laporan memiliki transaksi parsial.",
  "t.jenis_txn <> 'ANGSURAN'",
  "'kontribusi', jsonb_build_object('jenis', 'DONASI'",
  "concat('MULTI:', p_report_id",
  "set status = 'DIPROSES'",
]) assert.ok(sql.toLowerCase().includes(required.toLowerCase()), `SQL guard missing: ${required}`);

assert.ok(sql.trim().startsWith('-- DANAWARGA'));
assert.ok(sql.includes('begin;'));
assert.ok(sql.includes('commit;'));
assert.ok(!/create\s+table\s+public\./i.test(sql));
assert.ok(!/drop\s+table/i.test(sql));

console.log('Multi-payment SQL contract tests passed.');
