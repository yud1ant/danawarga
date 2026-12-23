// Uji SQL 46 (kunci tulis tabel uang & peran) di PostgreSQL dalam memori. Tidak pernah terhubung ke Supabase.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';

const sql = name => readFileSync(new URL(`../supabase/sql/${name}`, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const ambil = (isi, awal, akhir) => { const i = isi.indexOf(awal); assert.ok(i >= 0, awal); return isi.slice(i, isi.indexOf(akhir, i) + akhir.length); };
const INSTALL = sql('supabase-kunci-tabel-uang-46-install.sql');
const ROLLBACK = sql('supabase-kunci-tabel-uang-46-rollback.sql');
const db = new PGlite();
const q = async (t, p) => (await db.query(t, p)).rows;

await db.exec(`
  CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role; CREATE SCHEMA danawarga_private;
  CREATE TABLE komunitas(id text PRIMARY KEY, nama text, created_by_account_id text, admin_pass text, bendahara_pass text, created_at timestamptz DEFAULT now());
  CREATE TABLE settings(tenant_id text PRIMARY KEY REFERENCES komunitas ON DELETE CASCADE, nama_komunitas text, admin_fee_aktif boolean, bunga_aktif boolean, bunga_persen numeric, jenis_iuran jsonb);
  CREATE TABLE accounts(id text PRIMARY KEY, username text UNIQUE, password text, nama text, no_hp text, created_at timestamptz DEFAULT now(), updated_at timestamptz DEFAULT now());
  CREATE TABLE warga(id text PRIMARY KEY, tenant_id text REFERENCES komunitas ON DELETE CASCADE, nama text, hp text, password text, roles text[] DEFAULT '{warga}', aktif boolean DEFAULT true,
    status text DEFAULT 'approved', is_sub_account boolean DEFAULT false, parent_id text, source text, registered_by text, created_at timestamptz DEFAULT now(), updated_at timestamptz DEFAULT now(),
    hp2 text, alamat text, dawis text, foto text, nama_tabungan text, target_nominal numeric, penabung_external boolean, custom_values jsonb, iuran jsonb, account_id text REFERENCES accounts ON DELETE SET NULL);
  CREATE TABLE memberships(id text PRIMARY KEY, account_id text NOT NULL REFERENCES accounts ON DELETE CASCADE, tenant_id text REFERENCES komunitas ON DELETE CASCADE, warga_id text, roles text[] DEFAULT '{warga}',
    status text DEFAULT 'approved', aktif boolean DEFAULT true, invited_by_account_id text, invited_by_warga_id text, joined_at timestamptz, created_at timestamptz DEFAULT now(), updated_at timestamptz DEFAULT now(), UNIQUE(account_id, tenant_id));
  CREATE TABLE family_groups(id text PRIMARY KEY, tenant_id text, admin_id text, anggota jsonb DEFAULT '[]');
  CREATE TABLE admin_notifs(id text PRIMARY KEY, judul text, pesan text, tipe text, waktu timestamptz, tenant_id text);
  CREATE TABLE funds(id text NOT NULL, tenant_id text NOT NULL REFERENCES komunitas ON DELETE CASCADE, nama text NOT NULL, saldo numeric DEFAULT 0, is_arisan boolean DEFAULT false, arisan_id text,
    created_at timestamptz DEFAULT now(), updated_at timestamptz DEFAULT now(), UNIQUE(tenant_id, id));
  CREATE TABLE transaksi(id text PRIMARY KEY, tenant_id text REFERENCES komunitas ON DELETE CASCADE, tanggal date DEFAULT current_date, jenis_txn text, jenis text, dana text, jumlah numeric, keterangan text,
    warga_id text, metode text, jenis_simpanan text, bulan text, bukti_url text, loan_id text, created_at timestamptz DEFAULT now(), created_by text, bukti text, arisan_id text, round_no integer, metadata jsonb,
    idempotency_key text, UNIQUE(tenant_id, idempotency_key), FOREIGN KEY(tenant_id, dana) REFERENCES funds(tenant_id, id));
  CREATE TABLE loans(id text PRIMARY KEY, tenant_id text REFERENCES komunitas ON DELETE CASCADE, warga_id text, nama_peminjam text, jumlah numeric, sisa numeric, status text DEFAULT 'PENDING', tanggal date,
    admin_fee numeric DEFAULT 0, admin_fee_lunas boolean DEFAULT false, proporsi jsonb, tanggal_disetujui date, tanggal_disetujui_admin date, approved_at text, approved_by text, tanggal_dicairkan date,
    bunga_total numeric, bunga_terbayar numeric DEFAULT 0, created_at timestamptz DEFAULT now(), updated_at timestamptz DEFAULT now());
  CREATE TABLE payments(id text PRIMARY KEY, tenant_id text REFERENCES komunitas ON DELETE CASCADE, loan_id text REFERENCES loans ON DELETE CASCADE, warga_id text, jumlah numeric, tanggal date, keterangan text,
    jumlah_bayar numeric, admin_fee_bayar numeric, total_bayar numeric, created_at timestamptz DEFAULT now());
  CREATE TABLE withdrawals(id text PRIMARY KEY, tenant_id text REFERENCES komunitas ON DELETE CASCADE, warga_id text, nama_penarik text, jumlah numeric, jenis_simpanan text, status text DEFAULT 'PENDING', metode text,
    allocation jsonb, tanggal_approve date, tanggal_proses date, tanggal_dicairkan date, bukti_admin text, talangan_plan jsonb, created_at timestamptz DEFAULT now(), updated_at timestamptz DEFAULT now());
  CREATE TABLE transfer_reports(id text PRIMARY KEY, tenant_id text REFERENCES komunitas ON DELETE CASCADE, warga_id text, status text, nama text, items jsonb, bukti text, total numeric, read boolean DEFAULT false,
    submitted_at timestamptz, diproses_at timestamptz, catatan_admin text, created_at timestamptz DEFAULT now());
  CREATE TABLE dawis_collections(id text PRIMARY KEY, tenant_id text, dawis text, coordinator_id text, coordinator_name text, depositor_name text, payment_method text, payment_proof text, status text, items jsonb,
    notes text, submitted_at timestamptz, accepted_at timestamptz, accepted_by text, rejected_at timestamptz, rejected_by text, reject_reason text, transaction_ids jsonb, created_at timestamptz DEFAULT now(), updated_at timestamptz DEFAULT now());
  CREATE TABLE loan_unlocks(id text PRIMARY KEY, tenant_id text REFERENCES komunitas ON DELETE CASCADE, warga_id text, alasan text);
  -- Nilai bawaan kolom disamakan dengan server asli: bawaan "teks kosong" pernah membuat pengajuan sah tertolak.
  ALTER TABLE loans ALTER approved_at SET DEFAULT '', ALTER approved_by SET DEFAULT '', ALTER bunga_terbayar DROP DEFAULT;
  ALTER TABLE withdrawals ALTER allocation SET DEFAULT '[]', ALTER metode SET DEFAULT 'cash';
  ALTER TABLE transfer_reports ALTER items SET DEFAULT '[]', ALTER total SET DEFAULT 0;
  ALTER TABLE dawis_collections ALTER items SET DEFAULT '[]', ALTER transaction_ids SET DEFAULT '[]', ALTER status SET DEFAULT 'draft';
  ALTER TABLE warga ALTER hp2 SET DEFAULT '', ALTER alamat SET DEFAULT '', ALTER dawis SET DEFAULT '', ALTER foto SET DEFAULT '',
    ALTER custom_values SET DEFAULT '{}', ALTER iuran SET DEFAULT '{}';
  GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;
  GRANT ALL ON ALL TABLES IN SCHEMA public TO anon, authenticated, service_role;
  CREATE TABLE danawarga_private.credentials(username text PRIMARY KEY, account_id text, password_hash text, password_changed_at timestamptz, updated_at timestamptz);
  CREATE TABLE danawarga_private.login_attempts(key text PRIMARY KEY);
  CREATE FUNCTION danawarga_private.hash_password(p text, c int) RETURNS text LANGUAGE sql AS 'SELECT ''h:''||p';
  CREATE FUNCTION danawarga_private.password_weakness(p text, u text) RETURNS text LANGUAGE sql AS 'SELECT CASE WHEN p=''123456'' THEN ''lemah'' END';
  CREATE FUNCTION danawarga_private.verify_user(u text, p text, OUT ok boolean, OUT cred danawarga_private.credentials, OUT message text) LANGUAGE plpgsql AS $$
    BEGIN SELECT * INTO cred FROM danawarga_private.credentials c WHERE c.username=u; ok := cred.password_hash = 'h:'||p; END $$;
`);
// Komunitas yang diminta ada oleh SQL 10.
await db.exec("INSERT INTO komunitas(id) SELECT (regexp_match($$" + sql('supabase-financial-balance-guard-10-install.sql').slice(0, 200) + "$$, 'Target: ([a-z0-9]+)'))[1]");
for (const f of ['financial-balance-guard-10', 'financial-transaction-rpc-04', 'financial-balance-rpc-01', 'fund-transfer-rpc-08', 'keamanan-tahap0-20', 'keamanan-tahap2a-23']) {
  await db.exec(sql(`supabase-${f}-install.sql`));
}
await assert.rejects(db.exec(INSTALL), /SQL 35 belum/); await db.exec('ROLLBACK');
await db.exec(ambil(sql('supabase-popup-pengumuman-14-install.sql'), 'CREATE OR REPLACE FUNCTION public.dw_admin_set_password(', 'END $$;'));
await db.exec(ambil(sql('supabase-reset-password-admin-35-install.sql'), 'CREATE OR REPLACE FUNCTION danawarga_private.tenant_admin_list(', '$$;'));
await db.exec(sql('supabase-reset-lintas-komunitas-43-install.sql'));
// Tiruan pendaftaran: menulis tabel terkunci tanpa kartu, seperti fungsi aslinya.
await db.exec(`CREATE FUNCTION dw_register_community(t text, u text) RETURNS void LANGUAGE sql SECURITY DEFINER AS $$
  INSERT INTO accounts(id,username) VALUES('acc_'||u,u); INSERT INTO komunitas(id) VALUES(t);
  INSERT INTO funds(id,tenant_id,nama) VALUES('SP',t,'SP'); INSERT INTO warga(id,tenant_id,hp,roles,account_id) VALUES('w_'||u,t,u,'{admin,warga}','acc_'||u);
  INSERT INTO memberships(id,account_id,tenant_id,warga_id,roles) VALUES('m_'||u,'acc_'||u,t,'w_'||u,'{admin,warga}') $$;`);

// ── Data: A (nanti dikunci), B (komunitas lain) ──
const orang = async (u, t, roles) => {
  await db.query("INSERT INTO accounts(id,username,nama) VALUES($1,$2,$2) ON CONFLICT DO NOTHING", [`acc_${u}`, u]);
  await db.query("INSERT INTO danawarga_private.credentials VALUES($1,$2,'h:lama-'||$1,now(),now()) ON CONFLICT DO NOTHING", [u, `acc_${u}`]);
  await db.query('INSERT INTO warga(id,tenant_id,nama,hp,roles,account_id,iuran) VALUES($1,$2,$3,$3,$4,$5,$6)', [`w${t}_${u}`, t, u, roles, `acc_${u}`, { KAS: { aktif: true } }]);
  await db.query('INSERT INTO memberships(id,account_id,tenant_id,warga_id,roles) VALUES($1,$2,$3,$4,$5)', [`m${t}_${u}`, `acc_${u}`, t, `w${t}_${u}`, roles]);
};
await db.exec("INSERT INTO komunitas(id,nama) VALUES('A','A'),('B','B'),('C','C')");
for (const t of ['A', 'B']) await db.query("INSERT INTO funds(id,tenant_id,nama,saldo) VALUES('KAS',$1,'Kas',1000000),('SP',$1,'SP',500000)", [t]);
await db.exec("INSERT INTO settings(tenant_id,nama_komunitas) VALUES('A','A'),('B','B')");
await orang('admin', 'A', ['admin', 'warga']);
await orang('bend', 'A', ['bendahara', 'warga']);
await orang('koor', 'A', ['koordinator', 'warga']);
await orang('koor2', 'A', ['koordinator', 'warga']);
await orang('budi', 'A', ['warga']);
await orang('sari', 'A', ['warga']);
await orang('adminB', 'B', ['admin', 'warga']);
await orang('budi', 'B', ['warga']); // satu akun di dua komunitas
await orang('bend', 'B', ['warga']);
await db.exec(`
  INSERT INTO warga(id,tenant_id,nama,hp,is_sub_account,parent_id) VALUES('anak','A','Anak',NULL,true,'wA_budi');
  INSERT INTO family_groups VALUES('fam','A','wA_budi','[{"id":"wA_budi","status":"active"},{"id":"anak","status":"active"},{"id":"wA_sari","status":"active"},{"id":"wA_koor","status":"pending_invite"}]');
  INSERT INTO transaksi(id,tenant_id,jenis_txn,jenis,dana,jumlah) VALUES('t1','A','IURAN','MASUK','KAS',1000),('t1b','B','IURAN','MASUK','KAS',1000);
  INSERT INTO loans(id,tenant_id,warga_id,jumlah,sisa,status) VALUES('l1','A','wA_budi',100000,60000,'AKTIF');
  INSERT INTO payments(id,tenant_id,loan_id,warga_id,jumlah) VALUES('p1','A','l1','wA_budi',40000);
  INSERT INTO withdrawals(id,tenant_id,warga_id,jumlah,status) VALUES('wd1','A','wA_budi',5000,'PENDING');
  INSERT INTO transfer_reports(id,tenant_id,warga_id,status,items,total) VALUES('proses','A','wA_budi','DIPROSES','[]',1),('kirim','A','wA_budi','MENUNGGU_KONFIRMASI','[]',1),('sari1','A','wA_sari','DRAFT','[]',1);
  INSERT INTO dawis_collections(id,tenant_id,coordinator_id,status,items,transaction_ids) VALUES
    ('s_terima','A','wA_koor','accepted','[{"id":"i1","jumlah":1}]','["x"]'),('s_tolak','A','wA_koor','rejected','[{"id":"i1","jumlah":1}]','[]'),
    ('s_kirim','A','wA_koor','submitted','[{"id":"i1","jumlah":1}]','[]'),('s_koor2','A','wA_koor2','draft','[]','[]');
`);

await db.exec("UPDATE transaksi SET created_at=now()-interval '1 day'");
await db.exec(sql('supabase-pengaman-saldo-semua-42-install.sql')); // saldo dihitung server, seperti di server asli

// ── Alat ──
// Menjalankan SQL seperti lewat API: peran anon/authenticated + klaim kartu. Selalu dibatalkan kecuali simpan=true.
const lewatApi = async (acc, text, { params, path = '/x', simpan = false, role } = {}) => {
  await db.exec('BEGIN');
  try {
    const claims = role ? { role } : acc ? { role: 'authenticated', app_metadata: { account_id: `acc_${acc}` } } : { role: 'anon' };
    await db.query("SELECT set_config('request.jwt.claims',$1,true), set_config('request.path',$2,true)", [JSON.stringify(claims), path]);
    await db.exec(`SET LOCAL ROLE ${role || (acc ? 'authenticated' : 'anon')}`);
    const r = await db.query(text, params);
    await db.exec(simpan ? 'COMMIT' : 'ROLLBACK');
    return { ok: true, n: r.affectedRows, rows: r.rows };
  } catch (e) {
    await db.exec('ROLLBACK');
    return { ok: false, code: e.code, msg: e.message, hint: e.hint, detail: e.detail };
  }
};
let jumlahCek = 0;
const boleh = async (acc, text, o) => { jumlahCek++; const r = await lewatApi(acc, text, o); assert.equal(r.ok, true, `${acc || 'tanpa kartu'} HARUS BOLEH: ${text}\n${r.msg} ${r.detail || ''}`); return r; };
const tolak = async (acc, text, alasan, o) => {
  jumlahCek++;
  const r = await lewatApi(acc, text, o);
  assert.equal(r.ok, false, `${acc || 'tanpa kartu'} HARUS DITOLAK: ${text}`);
  assert.equal(r.code, '42501', `${text}: ${r.msg}`);
  assert.equal(r.hint, 'kunci_uang');
  if (alasan) assert.ok(r.detail.endsWith(alasan), `${text}: ${r.detail} bukan ${alasan}`);
  return r;
};
const saklar = async (t, on) => (await q('SELECT danawarga_private.kunci_uang_saklar($1,$2) r', [t, on]))[0].r;
const uang = () => q('SELECT tenant_id,id,saldo FROM funds ORDER BY 1,2');
const TXN = (id, t = 'A') => `INSERT INTO transaksi(id,tenant_id,jenis_txn,jenis,dana,jumlah) VALUES('${id}','${t}','IURAN','MASUK','KAS',50000)`;
const ANG = '(id,tenant_id,warga_id,jumlah,sisa,status)';

// ── 1. Pasang: saldo sama, saklar mati, tidak ada yang ditolak ──
const awal = await uang();
await db.exec(INSTALL); await db.exec(INSTALL);
assert.deepEqual(await uang(), awal);
const serangan = [
  TXN('x1'), "UPDATE transaksi SET jumlah=9 WHERE id='t1'", "DELETE FROM transaksi WHERE id='t1'",
  "UPDATE funds SET nama='x' WHERE tenant_id='A'", "INSERT INTO funds(id,tenant_id,nama) VALUES('Z','A','Z')",
  `INSERT INTO loans${ANG} VALUES('x','A','wA_budi',1,1,'PENDING')`, "UPDATE loans SET sisa=0 WHERE id='l1'", "DELETE FROM loans WHERE id='l1'",
  "INSERT INTO payments(id,tenant_id,loan_id,jumlah) VALUES('x','A','l1',1)", "DELETE FROM payments WHERE id='p1'",
  "INSERT INTO withdrawals(id,tenant_id,warga_id,jumlah) VALUES('x','A','wA_budi',1)", "UPDATE withdrawals SET status='APPROVED' WHERE id='wd1'",
  "INSERT INTO transfer_reports(id,tenant_id,warga_id,status) VALUES('x','A','wA_budi','DRAFT')", "UPDATE transfer_reports SET total=99 WHERE id='kirim'", "DELETE FROM transfer_reports WHERE id='kirim'",
  "INSERT INTO dawis_collections(id,tenant_id,coordinator_id,status) VALUES('x','A','wA_koor','draft')", "UPDATE dawis_collections SET status='draft' WHERE id='s_kirim'",
  "INSERT INTO loan_unlocks VALUES('x','A','wA_budi','x')", "UPDATE accounts SET username='diambil' WHERE id='acc_admin'",
  "UPDATE memberships SET roles='{admin}' WHERE id='mA_budi'", "UPDATE warga SET roles='{admin}' WHERE id='wA_budi'",
  "INSERT INTO warga(id,tenant_id,nama,roles) VALUES('x','A','x','{admin}')",
];
for (const s of serangan) await boleh(null, s);

// ── 2. Kunci A: tanpa kartu semua ditolak, termasuk lewat fungsi server ──
assert.match(await saklar('A', true), /NYALA/);
await assert.rejects(saklar('tidak-ada', true), /tidak ditemukan/);
for (const s of serangan) await tolak(null, s, 'tanpa_kartu');
for (const s of serangan) await tolak('adminB', s); // admin komunitas lain
await boleh(null, TXN('x1', 'B')); // B belum dikunci
await boleh(null, "UPDATE transaksi SET jumlah=jumlah WHERE id='t1'"); // tidak mengubah apa pun
const args = (await q("SELECT pg_get_function_identity_arguments('post_financial_transaction'::regproc) a"))[0].a;
const nama = args.split(', ').map(a => a.split(' '));
const isi = { text: "'x'", date: 'current_date', numeric: '5000', jsonb: "'{}'::jsonb", integer: '1' };
const khusus = { p_tenant_id: "'A'", p_fund_id: "'KAS'", p_dana: "'KAS'", p_transaction_type: "'IURAN'", p_jenis_txn: "'IURAN'", p_jenis: "'MASUK'", p_direction: "'MASUK'", p_month: "'2026-12'", p_bulan: "'2026-12'", p_warga_id: "'wA_budi'" };
const panggil = `SELECT post_financial_transaction(${nama.map(([n, t]) => `${n} => ${khusus[n] || isi[t] || 'NULL'}`).join(', ')})`;
const rTanpa = await tolak(null, panggil, 'tanpa_kartu');
assert.match(rTanpa.msg, /konfirmasi password/);
await tolak('budi', panggil, 'bukan_pengurus');
await tolak('adminB', panggil, 'bukan_anggota');
await boleh('bend', panggil);
await boleh('admin', panggil);
assert.deepEqual(await uang(), awal, 'Penolakan tidak menyisakan perubahan saldo');

// Saldo ikut bergerak normal saat bendahara mencatat.
await boleh('bend', TXN('sah'), { simpan: true });
assert.equal(Number((await q("SELECT saldo FROM funds WHERE tenant_id='A' AND id='KAS'"))[0].saldo), 1050000);
await tolak(null, "DELETE FROM transaksi WHERE id='sah'", 'tanpa_kartu');
await boleh('bend', "DELETE FROM transaksi WHERE id='sah'", { simpan: true });
assert.deepEqual(await uang(), awal);

// ── 3. Mengangkat diri jadi admin ──
await tolak('budi', "UPDATE memberships SET roles='{admin}' WHERE id='mA_budi'", 'bukan_admin');
await tolak('bend', "UPDATE memberships SET roles='{admin}' WHERE id='mA_bend'", 'bukan_admin');
await tolak('adminB', "INSERT INTO memberships(id,account_id,tenant_id,roles) VALUES('x','acc_adminB','A','{admin}')", 'bukan_admin');
await tolak('adminB', "INSERT INTO memberships(id,account_id,tenant_id,roles,status) VALUES('x','acc_adminB','A','{admin}','pending')", 'bukan_admin');
await boleh('adminB', "INSERT INTO memberships(id,account_id,tenant_id,roles,status,aktif) VALUES('x','acc_adminB','A','{warga}','pending_join',false)");
await tolak('budi', "UPDATE warga SET roles='{admin}' WHERE id='wA_budi'", 'profil_kolom_terlarang');
await tolak('budi', "UPDATE warga SET account_id='acc_admin' WHERE id='wA_budi'", 'profil_kolom_terlarang');
await tolak('adminB', "UPDATE transaksi SET tenant_id='A' WHERE id='t1b'");
await db.exec("INSERT INTO warga(id,tenant_id,nama,roles) VALUES('tanpa','A','x','{warga}'),('nul',NULL,'x','{admin}')");
await tolak('adminB', "UPDATE warga SET tenant_id='A' WHERE id='nul'", 'pindah_komunitas');
await db.exec("DELETE FROM warga WHERE id IN ('tanpa','nul')");
// Kartu nonaktif / pending tidak punya hak.
await db.exec("UPDATE memberships SET aktif=false WHERE id='mA_bend'");
await tolak('bend', TXN('x2'), 'bukan_anggota');
await db.exec("UPDATE memberships SET aktif=true, status='pending_join' WHERE id='mA_bend'");
await tolak('bend', TXN('x2'), 'bukan_anggota');
await db.exec("UPDATE memberships SET status='approved' WHERE id='mA_bend'");

// ── 4. Admin & bendahara tetap bisa bekerja ──
await boleh('admin', "UPDATE memberships SET roles='{bendahara,warga}' WHERE id='mA_sari'");
await boleh('admin', "UPDATE warga SET roles='{koordinator,warga}', dawis='D1' WHERE id='wA_sari'");
await boleh('admin', "INSERT INTO accounts(id,username,password) VALUES('acc_baru','baru','123456')", { simpan: true });
await boleh('admin', "INSERT INTO warga(id,tenant_id,nama,hp,account_id) VALUES('w_baru','A','Baru','baru','acc_baru') ON CONFLICT(id) DO UPDATE SET nama=EXCLUDED.nama", { simpan: true });
await boleh('admin', "INSERT INTO memberships(id,account_id,tenant_id,warga_id,roles) VALUES('m_baru','acc_baru','A','w_baru','{warga}') ON CONFLICT(account_id,tenant_id) DO UPDATE SET roles=EXCLUDED.roles", { simpan: true });
await tolak('admin', "INSERT INTO memberships(id,account_id,tenant_id,warga_id,roles) VALUES('x','acc_adminB','A','w_baru','{warga}')", 'akun_milik_komunitas_lain');
await boleh('admin', "UPDATE accounts SET username='baru2' WHERE id='acc_baru'");
await boleh('admin', "UPDATE accounts SET username='budi2' WHERE id='acc_budi'"); // budi warga biasa di B
await tolak('bend', "UPDATE accounts SET username='baru2' WHERE id='acc_baru'", 'akun_orang_lain');
await tolak('adminB', "UPDATE accounts SET username='budi2' WHERE id='acc_budi'", 'akun_orang_lain'); // B belum terkunci: tidak dihitung
await boleh('bend', "UPDATE warga SET iuran='{\"KAS\":{\"aktif\":false}}' WHERE id='wA_budi'");
await tolak('bend', "UPDATE warga SET roles='{admin}' WHERE id='wA_budi'", 'warga_orang_lain');
for (const s of ["UPDATE loans SET sisa=0,status='LUNAS' WHERE id='l1'", "INSERT INTO payments(id,tenant_id,loan_id,jumlah) VALUES('x','A','l1',1)",
  "UPDATE withdrawals SET status='DISETUJUI',tanggal_approve=current_date WHERE id='wd1'", "UPDATE transfer_reports SET status='DIPROSES' WHERE id='kirim'",
  "UPDATE dawis_collections SET status='rejected' WHERE id='s_kirim'", "INSERT INTO loan_unlocks VALUES('x','A','wA_budi','x')",
  "INSERT INTO funds(id,tenant_id,nama) VALUES('Z','A','Z') ON CONFLICT(tenant_id,id) DO UPDATE SET nama=EXCLUDED.nama", "DELETE FROM loans WHERE id='l1'"]) await boleh('bend', s);
// Ganti username warga yang ikut dua komunitas: barisnya di komunitas lain ikut disamakan, isi lain tidak bisa.
await boleh('admin', "WITH a AS (SELECT 1) UPDATE warga SET hp='budi' WHERE account_id='acc_budi'");
await saklar('B', true);
await db.exec("UPDATE accounts SET username='budi9' WHERE id='acc_budi'");
await boleh('admin', "UPDATE warga SET hp='budi9' WHERE account_id='acc_budi'");
await tolak('admin', "UPDATE warga SET hp='palsu' WHERE id='wB_budi'", 'bukan_anggota');
await db.exec("UPDATE accounts SET username='budi' WHERE id='acc_budi'");
await tolak('adminB', "UPDATE accounts SET username='x' WHERE id='acc_bend'", 'pengurus_komunitas_lain'); // bend: bendahara di A
await saklar('B', false);

// ── 5. Warga ──
await boleh('budi', `INSERT INTO loans${ANG} VALUES('b1','A','wA_budi',100000,100000,'PENDING') ON CONFLICT(id) DO NOTHING`);
await tolak('budi', "INSERT INTO loans(id,tenant_id,warga_id,jumlah,sisa,status,approved_by) VALUES('b1','A','wA_budi',1,1,'PENDING','Budi')", 'pengajuan_bukan_status_awal');
await tolak('budi', `INSERT INTO loans${ANG} VALUES('b1','A','wA_budi',100000,100000,'AKTIF')`, 'pengajuan_bukan_status_awal');
await tolak('budi', `INSERT INTO loans${ANG} VALUES('b1','A','wA_budi',100000,0,'PENDING')`, 'pengajuan_bukan_status_awal');
await tolak('budi', `INSERT INTO loans${ANG} VALUES('b1','A','wA_sari',100000,100000,'PENDING')`, 'pinjaman_orang_lain');
await tolak('budi', "UPDATE loans SET sisa=0 WHERE id='l1'", 'bukan_pengurus');
await tolak('budi', `INSERT INTO loans${ANG} VALUES('l1','A','wA_budi',1,1,'PENDING') ON CONFLICT(id) DO UPDATE SET sisa=1`, 'bukan_pengurus');
const WD = (id, w, alok, status = 'PENDING') => `INSERT INTO withdrawals(id,tenant_id,warga_id,jumlah,status,allocation) VALUES('${id}','A','${w}',5000,'${status}','${JSON.stringify(alok)}')`;
await boleh('budi', WD('w1', 'wA_budi', [{ warga_id: 'wA_budi', jumlah: 1000 }, { warga_id: 'anak', jumlah: 2000 }, { warga_id: 'wA_sari', jumlah: 2000 }]));
await tolak('budi', WD('w1', 'wA_budi', [{ warga_id: 'wA_koor', jumlah: 5000 }]), 'penarikan_orang_lain'); // baru diundang
await tolak('sari', WD('w1', 'wA_sari', [{ warga_id: 'wA_budi', jumlah: 5000 }]), 'penarikan_orang_lain'); // bukan kepala
await tolak('budi', WD('w1', 'wA_budi', [], 'APPROVED'), 'pengajuan_bukan_status_awal');
await tolak('budi', "UPDATE withdrawals SET status='DISETUJUI' WHERE id='wd1'", 'bukan_pengurus');

const LAP = (id, w = 'wA_budi', s = 'DRAFT') => `INSERT INTO transfer_reports(id,tenant_id,warga_id,status,items,total) VALUES('${id}','A','${w}','${s}','[{"nominal":1}]',1)`;
await boleh('budi', LAP('d1'), { simpan: true });
await boleh('budi', "INSERT INTO transfer_reports(id,tenant_id,warga_id,status,items,total,created_at) VALUES('d1','A','wA_budi','DRAFT','[{\"nominal\":2}]',2,now()) ON CONFLICT(id) DO UPDATE SET items=EXCLUDED.items,total=EXCLUDED.total,created_at=EXCLUDED.created_at", { simpan: true });
await boleh('budi', "UPDATE transfer_reports SET status='MENUNGGU_KONFIRMASI',bukti='u',submitted_at=now(),created_at=now() WHERE id='d1'", { simpan: true });
await boleh('budi', "UPDATE transfer_reports SET submitted_at=now() WHERE id='d1'");
await tolak('budi', "UPDATE transfer_reports SET total=99 WHERE id='d1'", 'laporan_sudah_dikirim');
await tolak('budi', "UPDATE transfer_reports SET status='DIPROSES' WHERE id='d1'", 'laporan_sudah_dikirim');
await boleh('budi', "UPDATE transfer_reports SET read=true WHERE id='proses'");
await tolak('budi', "UPDATE transfer_reports SET status='DRAFT' WHERE id='proses'", 'laporan_sudah_dikirim');
await tolak('budi', "DELETE FROM transfer_reports WHERE id='proses'", 'laporan_sudah_diproses');
await boleh('budi', "DELETE FROM transfer_reports WHERE id='d1'");
await tolak('budi', LAP('d2', 'wA_sari'), 'laporan_orang_lain');
await tolak('budi', LAP('d2', 'wA_budi', 'DIPROSES'), 'laporan_bukan_status_awal');
await tolak('budi', "UPDATE transfer_reports SET warga_id='wA_budi' WHERE id='sari1'", 'laporan_orang_lain');
await tolak('budi', "UPDATE transfer_reports SET warga_id='wA_sari' WHERE id='d1'", 'laporan_orang_lain');
await boleh('admin', "UPDATE transfer_reports SET status='DRAFT',catatan_admin='buram',read=false WHERE id='d1'"); // tolak laporan

await boleh('budi', "UPDATE warga SET nama='Budi S',alamat='x',foto='f',hp2='08',custom_values='{}' WHERE id='wA_budi'");
await boleh('budi', "UPDATE warga SET nama='Anak S' WHERE id='anak'");
await tolak('budi', "UPDATE warga SET nama='x' WHERE id='wA_koor'", 'warga_orang_lain');
await tolak('budi', "UPDATE warga SET iuran='{}' WHERE id='wA_budi'", 'iuran_bukan_pengurus');
await boleh('budi', "INSERT INTO warga(id,tenant_id,nama,hp,is_sub_account,parent_id,roles) VALUES('a2','A','Adik','',true,'wA_budi','{warga}')");
await tolak('budi', "INSERT INTO warga(id,tenant_id,nama,hp,is_sub_account,parent_id,roles) VALUES('a2','A','Adik','',true,'wA_budi','{admin}')", 'tambah_warga_bukan_admin');
await tolak('budi', "INSERT INTO warga(id,tenant_id,nama,hp,is_sub_account,parent_id,roles) VALUES('a2','A','Adik','',true,'a2','{warga}')", 'tambah_warga_bukan_admin');
await tolak('budi', "INSERT INTO warga(id,tenant_id,nama,hp,is_sub_account,parent_id,roles,account_id) VALUES('a2','A','Adik','',true,'a2','{warga}','acc_budi')", 'tambah_warga_bukan_admin');
await db.exec("UPDATE warga SET account_id=NULL WHERE id='wA_budi'");
await boleh('budi', "UPDATE warga SET nama='B',account_id='acc_budi' WHERE id='wA_budi'");
await db.exec("UPDATE warga SET account_id='acc_budi' WHERE id='wA_budi'");
await tolak('budi', "UPDATE accounts SET username='x' WHERE id='acc_budi'", 'akun_orang_lain');
await boleh('budi', "UPDATE accounts SET nama='Budi S' WHERE id='acc_budi'");

// ── 6. Koordinator ──
const SET = (id, w = 'wA_koor', s = 'draft') => `INSERT INTO dawis_collections(id,tenant_id,coordinator_id,status,items,transaction_ids) VALUES('${id}','A','${w}','${s}','[]','[]') ON CONFLICT(id) DO UPDATE SET status=EXCLUDED.status,items=EXCLUDED.items`;
await boleh('koor', SET('s1'), { simpan: true });
await boleh('koor', "UPDATE dawis_collections SET items='[{\"id\":\"i\",\"jumlah\":5}]' WHERE id='s1'", { simpan: true });
await boleh('koor', "UPDATE dawis_collections SET status='submitted',submitted_at=now(),depositor_name='K' WHERE id='s1'");
await tolak('koor', "UPDATE dawis_collections SET status='accepted' WHERE id='s1'", 'setoran_kolom_terlarang');
await tolak('koor', "UPDATE dawis_collections SET status='accepted',accepted_at=now() WHERE id='s_kirim'", 'setoran_sudah_dikirim');
await tolak('koor', "UPDATE dawis_collections SET items='[]' WHERE id='s_kirim'", 'setoran_sudah_dikirim');
await tolak('koor', SET('s2', 'wA_koor', 'accepted'), 'setoran_bukan_status_awal');
await tolak('koor', SET('s2', 'wA_koor2'), 'setoran_koordinator_lain');
await tolak('koor', "UPDATE dawis_collections SET coordinator_id='wA_koor' WHERE id='s_koor2'", 'setoran_koordinator_lain');
await tolak('budi', SET('s2', 'wA_budi'), 'bukan_koordinator');
await boleh('koor', "UPDATE dawis_collections SET items='[{\"id\":\"i1\",\"jumlah\":1,\"coordinatorReadAt\":\"x\"}]' WHERE id='s_tolak'");
await tolak('koor', "UPDATE dawis_collections SET items='[{\"id\":\"i1\",\"jumlah\":2,\"coordinatorReadAt\":\"x\"}]' WHERE id='s_terima'", 'setoran_sudah_dikirim');
await tolak('koor', TXN('x3'), 'bukan_pengurus');
await tolak('koor', panggil, 'bukan_pengurus');
await boleh('koor', "UPDATE warga SET iuran='{\"KAS\":{\"aktif\":true},\"_mulai\":\"2026-12\"}' WHERE id='wA_budi'");
await tolak('koor', "UPDATE warga SET iuran='{\"KAS\":{\"aktif\":false},\"_mulai\":\"2026-12\"}' WHERE id='wA_budi'", 'iuran_bukan_pengurus');

// ── 7. Pengecualian: pendaftaran, fungsi server, SQL Editor ──
await saklar('SEMUA', true);
await boleh(null, "SELECT dw_register_community('N1','pendaftar')", { path: '/rpc/dw_register_community', simpan: true });
await tolak(null, "SELECT dw_register_community('N2','pendaftar2')", 'tanpa_kartu', { path: '/rpc/lain' });
await tolak(null, TXN('x4', 'N1').replace('KAS', 'SP'), 'tanpa_kartu'); // komunitas baru langsung terkunci
await boleh('pendaftar', TXN('x4', 'N1').replace('KAS', 'SP'));
await tolak('pendaftar', TXN('x4'), 'bukan_anggota');
await tolak(null, "INSERT INTO accounts(id,username) VALUES('acc_z','z')", 'tanpa_kartu');
await tolak('sari', "INSERT INTO accounts(id,username) VALUES('acc_z','z')", 'tambah_akun_bukan_admin');
await boleh(null, TXN('x5'), { role: 'service_role' });
await db.exec('BEGIN'); await db.exec(TXN('editor')); await db.exec('ROLLBACK');

// ── 8. Mengambil alih akun lewat atur ulang password ──
const reset = async (admin, t, target) => (await q('SELECT dw_admin_set_password($1,$2,$3,$4,$5) r', [admin, `lama-${admin}`, t, target, 'baru-kuat']))[0].r.ok;
await saklar('SEMUA', false); await saklar('A', true);
assert.equal(await reset('adminB', 'B', 'budi'), false, 'Komunitas belum terkunci tidak boleh mereset anggota komunitas terkunci');
assert.equal(await reset('admin', 'A', 'budi'), true);
await db.exec("INSERT INTO warga(id,tenant_id,nama,hp,roles) VALUES('tanam','B','x','sari','{warga}')");
assert.equal(await reset('adminB', 'B', 'sari'), false);
await db.exec("DELETE FROM warga WHERE id='tanam'");
await db.exec("INSERT INTO danawarga_private.credentials VALUES('lama',NULL,'h:lama-lama',now(),now()); INSERT INTO warga(id,tenant_id,nama,hp,roles) VALUES('wlama','A','x','lama','{admin}')");
assert.equal(await reset('lama', 'A', 'sari'), false, 'Admin hanya dari kolom warga tidak berlaku lagi');
await saklar('A', false);
assert.equal(await reset('adminB', 'B', 'budi'), true, 'Saklar mati: sama seperti sebelumnya');
await db.exec("DELETE FROM warga WHERE id='wlama'");

// ── 9. Catatan audit ──
const catatan = await q("SELECT operasi, account_id, perubahan FROM danawarga_private.audit_log WHERE tabel='transaksi' AND row_id='sah' ORDER BY id");
assert.deepEqual(catatan.map(c => [c.operasi, c.account_id]), [['INSERT', 'acc_bend'], ['DELETE', 'acc_bend']]);
assert.equal(Number(catatan[1].perubahan.jumlah), 50000);

// ── 10. Matikan & pembatalan ──
for (const s of serangan) await boleh(null, s);
await assert.rejects(db.exec("SET ROLE anon; SELECT danawarga_private.kunci_uang_saklar('SEMUA', true)"), /permission denied/); await db.exec('RESET ROLE');
await saklar('A', true);
await db.exec(INSTALL);
assert.equal((await q("SELECT danawarga_private.kunci_uang_nyala('A') n"))[0].n, true, 'Pasang ulang tidak mengubah saklar');
await db.exec(ROLLBACK);
for (const s of serangan) await boleh(null, s);
assert.equal((await q("SELECT count(*)::int n FROM pg_proc WHERE proname LIKE 'kunci_uang%'"))[0].n, 0);
assert.equal(await reset('adminB', 'B', 'budi'), true);
await db.exec(INSTALL);

// ── 11. Berkas pengecekan kesiapan ──
await db.exec("CREATE SCHEMA IF NOT EXISTS auth; CREATE TABLE IF NOT EXISTS auth.users(raw_app_meta_data jsonb); INSERT INTO auth.users VALUES('{\"account_id\":\"acc_admin\"}')");
const siap = (await db.exec(sql('supabase-kunci-tabel-uang-46-check.sql'))).at(-1).rows.find(r => r.id_komunitas === 'A');
assert.deepEqual([siap.kunci, siap.pengurus_siap, siap.pengurus_belum, siap.koordinator_siap, siap.koordinator_belum].map(String), ['mati', '1', '1', '0', '2']);
const hasil = (await db.exec(INSTALL)).at(-1).rows.map(r => r.hasil);
assert.deepEqual(hasil, ['22', '4', 'MATI', '0', 'Tidak berubah']);

const akhir = (await uang()).filter(f => f.tenant_id !== 'N1');
assert.deepEqual(akhir, awal, 'Saldo sama persis dari awal sampai akhir');
console.log(`OK: kunci tabel uang (SQL 46), ${jumlahCek} pemeriksaan boleh/tolak.`);
await db.close();
