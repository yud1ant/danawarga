// Tes statis SQL 35: reset password admin oleh superadmin.
import { readFileSync } from 'node:fs';

const install = readFileSync('supabase/sql/supabase-reset-password-admin-35-install.sql', 'utf8');
const rollback = readFileSync('supabase/sql/supabase-reset-password-admin-35-rollback.sql', 'utf8');
let gagal = 0;
const ok = (cond, msg) => { if (cond) console.log('  ok', msg); else { gagal++; console.log('  GAGAL', msg); } };

ok(/superadmin_from_token\(p_token\)/.test(install), 'token superadmin wajib dicek');
ok((install.match(/'unauthorized', true/g) || []).length === 2, 'kedua fungsi menolak token tidak sah');
ok(/tenant_admin_list\(p_tenant_id\) l WHERE l\.username = v_target/.test(install), 'target harus admin aktif komunitas itu');
ok(/'admin' = ANY\(w\.roles\)/.test(install) && /'admin' = ANY\(m\.roles\)/.test(install), 'admin dari warga & memberships');
ok(/w\.aktif IS NOT FALSE/.test(install) && /m\.aktif IS NOT FALSE/.test(install), 'admin nonaktif tidak ikut');
ok(/gen_random_bytes\(8\)/.test(install), 'password sementara acak dari server');
ok(/hash_password\(v_pass, 10\)/.test(install), 'yang disimpan hanya hash');
ok(/password_changed_at = NULL/.test(install), 'pemilik diingatkan ganti password');
ok(/DELETE FROM login_attempts WHERE key = 'u:' \|\| v_target/.test(install), 'kunci 5x salah dibuka');
ok(/INSERT INTO superadmin_audit\(superadmin, aksi, tenant_id, target\)/.test(install), 'reset tercatat di log');
ok(!/superadmin_audit[^;]*v_pass/.test(install), 'password tidak masuk log');
ok(/>= 20/.test(install), 'batas 20 reset per jam');
ok(!/\b(funds|transaksi|loans|payments)\b\s*(SET|\()/i.test(install) && !/UPDATE\s+(public\.)?(funds|transaksi|loans|warga|memberships)/i.test(install), 'tidak mengubah saldo/transaksi/warga');
ok(/REVOKE ALL ON danawarga_private\.superadmin_audit FROM PUBLIC, anon, authenticated/.test(install), 'log tidak bisa dibaca publik');
ok(!/mp5qe6rt1c1k/.test(install + rollback), 'tanpa ID komunitas tertentu');
ok(/DROP FUNCTION IF EXISTS public\.dw_superadmin_reset_admin_password/.test(rollback), 'rollback menghapus fungsi');

console.log(gagal ? `${gagal} GAGAL` : 'Semua lulus');
process.exit(gagal ? 1 : 0);
