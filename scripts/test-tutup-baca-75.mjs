// Uji SQL 75 (tutup akses baca, saklar per komunitas). PostgreSQL dalam memori, tanpa jaringan.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';

const sql = name => readFileSync(new URL(`../supabase/sql/${name}`, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const ambil = (isi, awal, akhir) => { const i = isi.indexOf(awal); assert.ok(i >= 0, awal); return isi.slice(i, isi.indexOf(akhir, i) + akhir.length); };
const INSTALL = sql('supabase-kunci-tabel-uang-46-install.sql');
const SIAP = sql('supabase-siap-tutup-baca-74-install.sql');
const PASANG = sql('supabase-tutup-baca-75-install.sql');
const BATAL = sql('supabase-tutup-baca-75-rollback.sql');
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




const TABEL = ['accounts', 'memberships', 'warga', 'push_subscriptions', 'transaksi', 'funds', 'loans', 'payments', 'withdrawals', 'transfer_reports', 'dawis_collections', 'loan_unlocks'];
await db.exec(INSTALL);
await db.exec(`SELECT danawarga_private.kunci_uang_saklar('SEMUA', true);
  CREATE TABLE push_subscriptions(id uuid PRIMARY KEY DEFAULT gen_random_uuid(), tenant_id text NOT NULL, user_id text NOT NULL, role text, endpoint text NOT NULL UNIQUE,
    subscription jsonb NOT NULL, user_agent text, aktif boolean DEFAULT true, last_seen_at timestamptz);
  GRANT ALL ON push_subscriptions TO anon, authenticated, service_role; ALTER ROLE service_role BYPASSRLS;
  INSERT INTO push_subscriptions(tenant_id,user_id,endpoint,subscription) VALUES('A','wA_budi','https://a','{}'),('B','wB_budi','https://b','{}');
  INSERT INTO loan_unlocks VALUES('u1','A','wA_budi','x');
  INSERT INTO accounts(id,username) VALUES('acc_calon','calon'),('acc_keluar','keluar');
  INSERT INTO warga(id,tenant_id,hp,account_id,status) VALUES('wA_calon','A','calon','acc_calon','pending_join'),('wA_keluar','A','keluar','acc_keluar','approved');
  INSERT INTO memberships(id,account_id,tenant_id,warga_id,status,aktif) VALUES('mA_calon','acc_calon','A','wA_calon','pending',true),('mA_keluar','acc_keluar','A','wA_keluar','approved',false);`);
await assert.rejects(db.exec(PASANG), /SQL 74 belum/); await db.exec('ROLLBACK');
await db.exec(SIAP);
await assert.rejects(db.exec(PASANG), /RLS tabel .* mati/); await db.exec('ROLLBACK');
for (const t of TABEL) await db.exec(`ALTER TABLE ${t} ENABLE ROW LEVEL SECURITY; CREATE POLICY "Allow all for anon" ON ${t} USING (true)`);

const keadaan = async () => JSON.stringify(await Promise.all(TABEL.map(t => q(`SELECT * FROM ${t} ORDER BY id`))));
const awal = await keadaan();
const hasil = async isi => Object.values((await db.exec(isi)).filter(r => r.rows?.length).at(-1).rows[0]);
assert.deepEqual(await hasil(PASANG), [12, 0]); assert.deepEqual(await hasil(PASANG), [12, 0], 'aman dijalankan ulang');
const saklar = (t, n) => db.query('SELECT danawarga_private.kunci_baca_saklar($1,$2)', [t, n]);

const api = async (acc, text, params, jalur = '/x') => {
  await db.exec('BEGIN');
  try {
    await db.query("SELECT set_config('request.jwt.claims',$1,true), set_config('request.path',$2,true)",
      [JSON.stringify(acc ? { role: 'authenticated', app_metadata: { account_id: `acc_${acc}` } } : { role: 'anon' }), jalur]);
    await db.exec(`SET LOCAL ROLE ${acc === 'server' ? 'service_role' : acc ? 'authenticated' : 'anon'}`);
    const h = (await db.query(text, params)).rows; await db.exec('COMMIT'); return h;
  } catch (e) { await db.exec('ROLLBACK'); throw e; }
};
const lihat = async (acc, t) => (await api(acc, `SELECT id FROM ${t} ORDER BY id`)).map(r => r.id);
const semua = async t => (await q(`SELECT id FROM ${t} ORDER BY id`)).map(r => r.id);
const punya = async (t, ten) => (await q(`SELECT id FROM ${t} WHERE tenant_id = ANY($1) ORDER BY id`, [ten])).map(r => r.id);
const akunDi = async (...ten) => (await q('SELECT DISTINCT account_id id FROM memberships WHERE tenant_id = ANY($1) ORDER BY 1', [ten])).map(r => r.id);
const TENANT = TABEL.filter(t => !['accounts', 'push_subscriptions'].includes(t));

// Saklar mati: semua sama seperti sebelum dipasang.
for (const acc of [null, 'budi', 'adminB']) for (const t of TABEL) assert.deepEqual(await lihat(acc, t), await semua(t), `${acc} ${t} saklar mati`);

// Hanya A yang tertutup: orang luar tidak melihat A, tetapi komunitas lain tidak berubah.
const LUAR = (await q("SELECT id FROM komunitas WHERE id <> 'A'")).map(r => r.id);
await assert.rejects(saklar('ZZZ', true), /tidak ditemukan/);
await saklar('A', true);
for (const t of TENANT) {
  assert.deepEqual(await lihat(null, t), await punya(t, LUAR), `tanpa kartu ${t}`);
  assert.deepEqual(await lihat('adminB', t), await punya(t, LUAR), `komunitas lain ${t}`);
  for (const acc of ['admin', 'budi', 'koor', 'bend']) assert.deepEqual(await lihat(acc, t), await semua(t), `${acc} ${t}`);
}
const rahasia = (await akunDi('A')).filter(x => !['acc_bend', 'acc_budi'].includes(x)); // bend & budi juga anggota B
assert.deepEqual(await lihat('adminB', 'accounts'), (await semua('accounts')).filter(x => !rahasia.includes(x)), 'yang satu komunitas di B tetap terlihat');
assert.ok(!(await lihat(null, 'accounts')).some(x => rahasia.includes(x)));
assert.deepEqual(await lihat('budi', 'accounts'), await semua('accounts'));
assert.equal((await lihat('budi', 'push_subscriptions')).length, 1, 'langganan A tidak terbaca, termasuk oleh anggotanya');
// Menunggu persetujuan / dikeluarkan: hanya data diri.
for (const u of ['calon', 'keluar']) {
  const milik = async t => (await lihat(u, t)).filter(x => !['B', ...LUAR].some(b => x.startsWith(`w${b}`) || x.startsWith(`m${b}`)));
  assert.deepEqual(await milik('memberships'), [`mA_${u}`]); assert.deepEqual(await milik('warga'), [`wA_${u}`]);
  assert.ok((await lihat(u, 'accounts')).includes(`acc_${u}`)); assert.deepEqual(await lihat(u, 'transaksi'), await punya('transaksi', LUAR));
}

// Semua tertutup.
await saklar('SEMUA', true);
for (const t of TABEL) assert.deepEqual(await lihat(null, t), [], `orang luar ${t}`);
for (const [acc, ten] of [['admin', ['A']], ['sari', ['A']], ['adminB', ['B']], ['budi', ['A', 'B']]]) {
  for (const t of TENANT) assert.deepEqual(await lihat(acc, t), await punya(t, ten), `${acc} ${t}`);
  assert.deepEqual(await lihat(acc, 'accounts'), await akunDi(...ten)); assert.deepEqual(await lihat(acc, 'push_subscriptions'), []);
}
assert.deepEqual(await lihat('calon', 'warga'), ['wA_calon']); assert.deepEqual(await lihat('calon', 'accounts'), ['acc_calon']);
for (const t of TABEL) assert.deepEqual(await lihat('server', t), await semua(t), 'fungsi notifikasi membaca semua');
// Snapshot keuangan: anggota lengkap, orang luar kosong dan diberi tahu lewat dw_boleh_baca.
const snap = async acc => (await api(acc, "SELECT get_financial_sync_snapshot('A') h").catch(() => [{ h: null }]))[0].h;
assert.ok(await snap('sari'), 'snapshot keuangan harus benar-benar teruji'); { assert.equal((await snap('sari')).funds.length, (await punya('funds', ['A'])).length); assert.equal((await snap(null)).funds.length, 0); }
assert.equal((await api(null, "SELECT dw_boleh_baca('A') h"))[0].h, false); assert.equal((await api('sari', "SELECT dw_boleh_baca('A') h"))[0].h, true);
assert.equal(await keadaan(), awal, 'tidak satu baris pun berubah');
// Mengubah/menghapus baris yang tidak terbaca = tidak kena apa pun.
assert.deepEqual(await api('adminB', "DELETE FROM transfer_reports WHERE id='kirim' RETURNING id"), []);

// Pekerjaan biasa dengan semua tertutup, termasuk simpan-atau-perbarui dan jawaban server.
assert.equal((await api('admin', "SELECT dw_tambah_akun_warga('A','{\"id\":\"acc_rina\",\"username\":\"rina\",\"password\":\"abc12345\"}') h"))[0].h, 'ok');
assert.equal((await api('admin', "INSERT INTO warga(id,tenant_id,hp,account_id) VALUES('wA_rina','A','rina','acc_rina') ON CONFLICT(id) DO UPDATE SET hp=excluded.hp RETURNING id")).length, 1);
assert.equal((await api('admin', "INSERT INTO memberships(id,account_id,tenant_id,warga_id) VALUES('mA_rina','acc_rina','A','wA_rina') ON CONFLICT(account_id,tenant_id) DO UPDATE SET warga_id=excluded.warga_id RETURNING id")).length, 1);
assert.equal((await api('admin', "UPDATE memberships SET status='approved' WHERE id='mA_calon' RETURNING id")).length, 1);
assert.deepEqual(await lihat('calon', 'funds'), await punya('funds', ['A']), 'begitu disetujui langsung bisa membaca');
assert.equal((await api('sari', "INSERT INTO transfer_reports(id,tenant_id,warga_id,status,items,total) VALUES('baru','A','wA_sari','MENUNGGU_KONFIRMASI','[]',5) ON CONFLICT(id) DO UPDATE SET total=excluded.total RETURNING id")).length, 1);
assert.equal((await api('sari', "INSERT INTO withdrawals(id,tenant_id,warga_id,jumlah) VALUES('wbaru','A','wA_sari',5) ON CONFLICT(id) DO NOTHING RETURNING id")).length, 1);
const saldo = async () => Number((await q("SELECT saldo FROM funds WHERE tenant_id='A' AND id='KAS'"))[0].saldo);
const s0 = await saldo();
await api('bend', "SELECT post_financial_transaction('A','k1',current_date,'IURAN','MASUK','KAS',7000,'Iuran','wA_sari')");
assert.equal(await saldo(), s0 + 7000, 'pencatatan berjalan, saldo tepat');
await api(null, "SELECT dw_register_community('D','dewi')", [], '/rpc/dw_register_community');
assert.deepEqual(await lihat('dewi', 'warga'), ['w_dewi'], 'komunitas baru langsung tertutup dan pendirinya bisa membaca');
assert.deepEqual(await lihat('admin', 'warga').then(x => x.includes('w_dewi')), false);

// Pengecualian satu komunitas saat semua tertutup, lalu dibuka lagi.
await saklar('B', false); assert.deepEqual(await lihat(null, 'funds'), await punya('funds', ['B'])); assert.deepEqual(await lihat(null, 'loans'), []);
await saklar('SEMUA', false); for (const t of TABEL) assert.deepEqual(await lihat(null, t), await semua(t));
await assert.rejects(api('admin', "SELECT danawarga_private.kunci_baca_saklar('SEMUA',false)"), /permission denied/);

// Kecepatan: komunitas besar, aturan dihitung sekali per permintaan.
await saklar('SEMUA', true);
await db.exec("ALTER TABLE transaksi DISABLE TRIGGER USER; INSERT INTO transaksi(id,tenant_id,jenis_txn,jenis,dana,jumlah) SELECT 'z'||i,'A','IURAN','MASUK','KAS',1 FROM generate_series(1,20000) i; ALTER TABLE transaksi ENABLE TRIGGER USER;");
const mulai = performance.now(); assert.ok((await api('sari', "SELECT id FROM transaksi WHERE tenant_id='A'")).length > 20000);
const ms = performance.now() - mulai; assert.ok(ms < 1500, `${ms} ms`);

await db.exec(BATAL); for (const t of TABEL) assert.equal((await lihat(null, t)).length, (await semua(t)).length);
assert.equal((await q("SELECT 1 FROM pg_policies WHERE policyname='dw_tutup_baca'")).length, 0);
console.log(`test-tutup-baca-75: lulus (20 ribu transaksi ${Math.round(ms)} ms)`);
