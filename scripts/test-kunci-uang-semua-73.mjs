// Uji SQL 73 (kunci ubah untuk semua komunitas + perbaikan Serahkan admin) di PostgreSQL dalam memori.
// Tidak pernah terhubung ke Supabase.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';

const sql = name => readFileSync(new URL(`../supabase/sql/${name}`, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const ambil = (isi, awal, akhir) => { const i = isi.indexOf(awal); assert.ok(i >= 0, awal); return isi.slice(i, isi.indexOf(akhir, i) + akhir.length); };
const INSTALL = sql('supabase-kunci-tabel-uang-46-install.sql');
const PASANG = sql('supabase-kunci-uang-semua-73-install.sql');
const BATAL = sql('supabase-kunci-uang-semua-73-rollback.sql');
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


await assert.rejects(db.exec(PASANG), /SQL 31 belum/); await db.exec('ROLLBACK');
// adm_set lama (SQL 31) dan pemanggilnya dengan urutan yang sama seperti adm_ubah.
await db.exec(`
  CREATE FUNCTION danawarga_private.adm_set(p_mem public.memberships, p_tambah boolean) RETURNS void LANGUAGE plpgsql AS $$
  DECLARE v_roles text[]; BEGIN
    IF p_tambah THEN
      UPDATE public.memberships SET roles = array_append(roles, 'admin') WHERE id = p_mem.id;
      UPDATE public.warga SET roles = array_append(roles, 'admin') WHERE id = p_mem.warga_id;
    ELSE
      v_roles := array_remove(p_mem.roles, 'admin');
      UPDATE public.memberships SET roles = v_roles WHERE id = p_mem.id;
      UPDATE public.warga SET roles = v_roles WHERE id = p_mem.warga_id;
    END IF; END $$;
  CREATE FUNCTION uji_admin(aksi text, t text, lama text, baru text) RETURNS text LANGUAGE plpgsql SECURITY DEFINER AS $$
  DECLARE m public.memberships; BEGIN
    SELECT * INTO m FROM public.memberships WHERE tenant_id = t AND account_id = 'acc_' || baru;
    PERFORM danawarga_private.adm_set(m, aksi <> 'cabut');
    IF aksi = 'serahkan' THEN
      SELECT * INTO m FROM public.memberships WHERE tenant_id = t AND account_id = 'acc_' || lama;
      PERFORM danawarga_private.adm_set(m, false);
    END IF; RETURN 'ok'; END $$;
`);
await assert.rejects(db.exec(PASANG), /SQL 46 belum/); await db.exec('ROLLBACK');
await db.exec(INSTALL);

// Seperti lewat API; selalu dibatalkan kecuali simpan = true.
const api = async (acc, text, { params, path = '/x', simpan = false } = {}) => {
  await db.exec('BEGIN');
  try {
    await db.query("SELECT set_config('request.jwt.claims',$1,true), set_config('request.path',$2,true)",
      [JSON.stringify(acc ? { role: 'authenticated', app_metadata: { account_id: `acc_${acc}` } } : { role: 'anon' }), path]);
    await db.exec(`SET LOCAL ROLE ${acc ? 'authenticated' : 'anon'}`);
    const hasil = (await db.query(text, params)).rows;
    await db.exec(simpan ? 'COMMIT' : 'ROLLBACK');
    return hasil;
  } catch (error) { await db.exec('ROLLBACK'); throw error; }
};
const tolak = (janji, alasan) => assert.rejects(janji, e => e.hint === 'kunci_uang' && e.detail.includes(alasan));
const keadaan = async () => JSON.stringify([
  await q('SELECT tenant_id,id,saldo FROM funds ORDER BY 1,2'), await q('SELECT id,jumlah FROM transaksi ORDER BY 1'),
  await q('SELECT id,roles,aktif,status FROM memberships ORDER BY 1'), await q('SELECT id,roles,aktif,status FROM warga ORDER BY 1')]);
const UBAH_B = "UPDATE transaksi SET keterangan='x' WHERE id='t1b' RETURNING id";
const SERAH = ['serahkan', 'A', 'admin', 'bend'];
const ADMIN = 'SELECT uji_admin($1,$2,$3,$4) h';

// Sebelum: B belum terkunci; di A yang terkunci, Serahkan admin gagal (bug yang diperbaiki).
await db.exec("INSERT INTO komunitas(id) VALUES('mp5qe6rt1c1k'),('demogriya05') ON CONFLICT DO NOTHING; SELECT danawarga_private.kunci_uang_saklar('A', true)");
assert.equal((await api(null, UBAH_B)).length, 1);
await tolak(api('admin', ADMIN, { params: SERAH }), 'warga UPDATE tolak:profil_kolom_terlarang');

const awal = await keadaan();
const cek = async isi => Object.values((await db.exec(isi)).at(-1).rows[0]);
assert.deepEqual(await cek(PASANG), [true, 0, true]);
assert.deepEqual(await cek(PASANG), [true, 0, true], 'aman dijalankan ulang');
assert.equal(await keadaan(), awal, 'saldo, transaksi, dan peran tidak berubah oleh pemasangan');

// Semua komunitas terkunci.
for (const id of ['t1', 't1b']) {
  const s = `UPDATE transaksi SET keterangan='x' WHERE id='${id}' RETURNING id`;
  await tolak(api(null, s), 'tanpa_kartu');
  await tolak(api('budi', s), 'bukan_pengurus');
}
await tolak(api('admin', UBAH_B), 'bukan_anggota');
await tolak(api('bend', "UPDATE funds SET nama='x' WHERE tenant_id='B' RETURNING id"), 'bukan_pengurus'); // bendahara A, warga biasa di B
await tolak(api('budi', "UPDATE memberships SET roles='{admin}' WHERE id='mB_budi' RETURNING id"), 'bukan_admin');
assert.equal((await api('adminB', UBAH_B)).length, 1);
// Kerja harian tetap jalan di komunitas yang baru dikunci.
await api('adminB', "SELECT post_financial_transaction(p_tenant_id:='B',p_idempotency_key:='k1',p_transaction_date:=current_date,p_transaction_type:='IURAN',p_direction:='MASUK',p_fund_id:='KAS',p_amount:=1000,p_description:='x',p_warga_id:='wB_budi',p_savings_type:=NULL,p_month:=NULL,p_proof:=NULL,p_actor:='{}',p_metadata:='{}')");
await api('budi', "INSERT INTO transfer_reports(id,tenant_id,warga_id,status) VALUES('baru','B','wB_budi','MENUNGGU_KONFIRMASI')");
await api('adminB', "INSERT INTO accounts(id,username) VALUES('acc_n','n') RETURNING id");
// Pendaftaran tanpa kartu tetap jalan, dan komunitas barunya langsung terkunci.
await api(null, "SELECT dw_register_community('D','dedi')", { path: '/rpc/dw_register_community', simpan: true });
await tolak(api(null, "UPDATE funds SET nama='x' WHERE tenant_id='D' RETURNING id"), 'tanpa_kartu');
assert.equal((await api('dedi', "UPDATE warga SET nama='Dedi' WHERE tenant_id='D' RETURNING id")).length, 1);

// Atur admin: tambah, cabut, serahkan.
const peran = async (t, u) => [(await q('SELECT roles FROM memberships WHERE id=$1', [`m${t}_${u}`]))[0].roles, (await q('SELECT roles FROM warga WHERE id=$1', [`w${t}_${u}`]))[0].roles];
await api('admin', ADMIN, { params: ['tambah', 'A', 'admin', 'sari'], simpan: true });
assert.deepEqual(await peran('A', 'sari'), [['warga', 'admin'], ['warga', 'admin']]);
await api('admin', ADMIN, { params: ['cabut', 'A', 'admin', 'sari'], simpan: true });
assert.deepEqual(await peran('A', 'sari'), [['warga'], ['warga']]);
await api('admin', ADMIN, { params: SERAH, simpan: true });
assert.deepEqual(await peran('A', 'admin'), [['warga'], ['warga']]);
assert.deepEqual(await peran('A', 'bend'), [['bendahara', 'warga', 'admin'], ['bendahara', 'warga', 'admin']]);
await tolak(api('admin', ADMIN, { params: ['tambah', 'A', 'admin', 'sari'] }), 'bukan_admin'); // yang sudah menyerahkan tidak berwenang lagi
// Admin yang hanya punya peran admin: aksesnya dimatikan, perannya dibiarkan (sama seperti SQL 31).
await db.exec("UPDATE memberships SET roles='{admin}' WHERE id='mB_adminB'; UPDATE warga SET roles='{admin}' WHERE id='wB_adminB'");
await api('adminB', ADMIN, { params: ['serahkan', 'B', 'adminB', 'budi'], simpan: true });
assert.deepEqual(await q("SELECT m.aktif, w.aktif wa, m.roles FROM memberships m JOIN warga w ON w.id=m.warga_id WHERE m.id='mB_adminB'"), [{ aktif: false, wa: false, roles: ['admin'] }]);
await assert.rejects(api('admin', "SELECT danawarga_private.adm_set(m, true) FROM memberships m"), /permission denied/);

assert.deepEqual(await cek(BATAL), [false, 2]);
assert.equal((await api(null, UBAH_B)).length, 1);
assert.deepEqual(await q("SELECT sum(saldo)::float n FROM funds WHERE tenant_id IN ('A','B')"), [{ n: JSON.parse(awal)[0].reduce((n, f) => n + Number(f.saldo), 0) }]);
await db.close();
console.log('test-kunci-uang-semua-73: lulus');
