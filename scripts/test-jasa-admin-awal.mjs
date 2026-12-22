// Tes SQL 37: jasa admin dipotong saat pencairan.
import { readFileSync } from 'node:fs';

const install = readFileSync('supabase/sql/supabase-jasa-admin-awal-37-install.sql', 'utf8');
const rollback = readFileSync('supabase/sql/supabase-jasa-admin-awal-37-rollback.sql', 'utf8');
const sql11 = readFileSync('supabase/sql/supabase-loan-disbursement-11-install.sql', 'utf8');
const sync = readFileSync('src/lib/loanSyncDiff.js', 'utf8');
const store = readFileSync('src/store/appStore.js', 'utf8');
const settingsPage = readFileSync('src/pages/SettingsPage.jsx', 'utf8');

let gagal = 0;
const ok = (cond, msg) => { if (cond) console.log('  ok', msg); else { gagal++; console.log('  GAGAL', msg); } };

const fn11 = sql11.slice(sql11.indexOf('CREATE OR REPLACE FUNCTION public.disburse_loan('), sql11.indexOf('END $$;', sql11.indexOf('FUNCTION public.disburse_loan(')) + 7);
ok(fn11.length > 1000 && rollback.includes(fn11), 'rollback memasang ulang fungsi SQL 11 apa adanya');
ok(/coalesce\(v_loan\.admin_fee_dipotong, false\)/.test(install), 'hanya pinjaman yang dikunci potong awal');
ok(/NOT coalesce\(v_loan\.admin_fee_lunas, false\)/.test(install), 'jasa yang sudah lunas tidak dipotong lagi');
ok(/v_fee >= v_loan\.jumlah/.test(install), 'jasa tidak boleh >= pinjaman');
ok(/'LAIN_LAIN', 'MASUK', 'JASA_ADMIN', v_fee/.test(install), 'jasa dicatat MASUK ke dompet Jasa Admin');
ok(/admin_fee_lunas = CASE WHEN v_fee > 0 THEN true ELSE admin_fee_lunas END/.test(install), 'jasa langsung ditandai lunas');
ok(/UNION SELECT 'JASA_ADMIN' WHERE v_fee > 0\) x ORDER BY k/.test(install), 'urutan kunci dompet tetap stabil');
ok(!/'Pendapatan Jasa Admin[^']*pencairan pinjaman/i.test(install), 'transaksi jasa tidak dianggap pencairan');
ok(/NEW\.admin_fee_dipotong := OLD\.admin_fee_dipotong/.test(install), 'pilihan terkunci setelah cair');
ok(!/mp5qe6rt1c1k/.test(install + rollback), 'tanpa ID komunitas tertentu');
ok(/'admin_fee_dipotong',\s*\]/.test(sync), 'kolom ikut dikirim (hanya bila bernilai)');
ok(/settings\?\.admin_fee_waktu === 'awal' \? \{ admin_fee_dipotong: true \} : \{\}/.test(store), 'pengajuan mengunci pilihan dari setting');
ok(/jasaAwalSiap \? \{ admin_fee_waktu:/.test(settingsPage), 'setting baru disimpan hanya setelah SQL 37');

console.log(gagal ? `${gagal} GAGAL` : 'Semua lulus');
process.exit(gagal ? 1 : 0);
