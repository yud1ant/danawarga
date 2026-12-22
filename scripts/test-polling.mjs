// Tes polling (SQL 36 + pembantu di src/lib/pollingRpc.js).
import { readFileSync } from 'node:fs';

const src = readFileSync('src/lib/pollingRpc.js', 'utf8')
  .replace(/^import .*$/m, 'const supabase = null; const isSupabaseConfigured = () => false;')
  .replace(/export const /g, 'const ');
const { legacyResults, isPollingClosed, fetchPollingResults } = new Function(`${src}; return { legacyResults, isPollingClosed, fetchPollingResults };`)();
const install = readFileSync('supabase/sql/supabase-polling-36-install.sql', 'utf8');
const rollback = readFileSync('supabase/sql/supabase-polling-36-rollback.sql', 'utf8');

let gagal = 0;
const ok = (cond, msg) => { if (cond) console.log('  ok', msg); else { gagal++; console.log('  GAGAL', msg); } };

const poll = { opsi: [{ id: 'a', votes: ['w1', 'w2'] }, { id: 'b', votes: ['w3'] }, { id: 'c' }] };
const r = legacyResults(poll, 'w3');
ok(r.total === 3 && r.opsi.a === 2 && r.opsi.b === 1 && r.opsi.c === 0, 'hasil cara lama dihitung benar');
ok(r.pilihan_saya === 'b', 'pilihan saya cara lama');
ok(legacyResults(poll, 'w9').pilihan_saya === null, 'belum memilih');
ok(isPollingClosed({ status: 'closed' }), 'status closed = ditutup');
ok(isPollingClosed({ status: 'active', berakhir_pada: '2026-01-01T00:00:00Z' }, Date.parse('2026-01-02')), 'lewat batas waktu = ditutup');
ok(!isPollingClosed({ status: 'active', berakhir_pada: '2026-01-03T00:00:00Z' }, Date.parse('2026-01-02')), 'sebelum batas waktu = terbuka');
ok(!isPollingClosed({ status: 'active' }), 'tanpa batas waktu = terbuka');
const offline = await fetchPollingResults('T1', 'w1');
ok(offline.missingRpc === true, 'tanpa server -> pakai cara lama');

ok(/PRIMARY KEY \(poll_id, warga_id\)/.test(install), 'satu suara per warga per polling');
ok(/REVOKE ALL ON public\.polling_votes FROM PUBLIC, anon, authenticated/.test(install), 'tabel suara tertutup dari HP');
ok(/dw_my_warga_ids\(p_tenant\)/.test(install), 'kartu identitas: hanya atas nama sendiri');
ok(/NOT polling_open\(p\)/.test(install), 'polling ditutup/lewat batas ditolak');
ok(/ON CONFLICT \(poll_id, warga_id\) DO NOTHING/.test(install), 'HP lama tidak menimpa suara');
ok(/'pilihan_saya'/.test(install) && !/'pemilih'/.test(install), 'hasil tanpa daftar siapa memilih apa');
ok(!/UPDATE\s+(public\.)?(funds|transaksi|loans|payments|warga)\b/i.test(install), 'tidak mengubah tabel keuangan/warga');
ok(!/mp5qe6rt1c1k/.test(install + rollback), 'tanpa ID komunitas tertentu');
ok(/'votes', coalesce/.test(rollback), 'rollback mengembalikan suara ke opsi');

console.log(gagal ? `${gagal} GAGAL` : 'Semua lulus');
process.exit(gagal ? 1 : 0);
