// Uji SQL 74 (persiapan tutup baca): fungsi server dengan akses baca sungguh ditutup, dan data di HP
// tidak tertimpa jawaban kosong. PostgreSQL dalam memori, tanpa jaringan.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createServer } from 'vite';
import { PGlite } from '@electric-sql/pglite';

const sql = name => readFileSync(new URL(`../supabase/sql/${name}`, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const ambil = (isi, awal, akhir) => { const i = isi.indexOf(awal); assert.ok(i >= 0, awal); return isi.slice(i, isi.indexOf(akhir, i) + akhir.length); };
const INSTALL = sql('supabase-kunci-tabel-uang-46-install.sql');
const PASANG = sql('supabase-siap-tutup-baca-74-install.sql');
const BATAL = sql('supabase-siap-tutup-baca-74-rollback.sql');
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



await assert.rejects(db.exec(PASANG), /SQL 46 belum/); await db.exec('ROLLBACK');
await db.exec(INSTALL);
await db.exec(`SELECT danawarga_private.kunci_uang_saklar('SEMUA', true);
  CREATE TABLE push_subscriptions(id uuid PRIMARY KEY DEFAULT gen_random_uuid(), tenant_id text NOT NULL, user_id text NOT NULL, role text, endpoint text NOT NULL UNIQUE,
    subscription jsonb NOT NULL, user_agent text, aktif boolean DEFAULT true, last_seen_at timestamptz, created_at timestamptz DEFAULT now(), updated_at timestamptz DEFAULT now());
  GRANT ALL ON push_subscriptions TO anon, authenticated;
  -- Seperti trigger penangkap password di server (SQL 12, sesudah finalize).
  CREATE FUNCTION tangkap() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER AS $$ BEGIN
    IF coalesce(NEW.password,'') <> '' THEN INSERT INTO danawarga_private.credentials(username,account_id,password_hash) VALUES(NEW.username,NEW.id,'h:'||NEW.password) ON CONFLICT DO NOTHING; END IF;
    NEW.password := NULL; RETURN NEW; END $$;
  CREATE TRIGGER aa_tangkap BEFORE INSERT OR UPDATE ON accounts FOR EACH ROW EXECUTE FUNCTION tangkap();`);
const keadaan = async () => JSON.stringify([await q('SELECT * FROM funds ORDER BY tenant_id,id'), await q('SELECT * FROM transaksi ORDER BY id'), await q('SELECT * FROM memberships ORDER BY id')]);
const awal = await keadaan();
const cek = async isi => Object.values((await db.exec(isi)).filter(r => r.rows?.length).at(-1).rows[0]);
assert.deepEqual(await cek(PASANG), [3, 0, true]);
assert.deepEqual(await cek(PASANG), [3, 0, true], 'aman dijalankan ulang');
assert.equal(await keadaan(), awal);

const api = async (acc, text, params) => {
  await db.exec('BEGIN');
  try {
    await db.query("SELECT set_config('request.jwt.claims',$1,true), set_config('request.path','/x',true)",
      [JSON.stringify(acc ? { role: 'authenticated', app_metadata: { account_id: `acc_${acc}` } } : { role: 'anon' })]);
    await db.exec(`SET LOCAL ROLE ${acc ? 'authenticated' : 'anon'}`);
    const hasil = (await db.query(text, params)).rows;
    await db.exec('COMMIT');
    return hasil;
  } catch (error) { await db.exec('ROLLBACK'); throw error; }
};
const boleh = async (acc, t) => (await api(acc, 'SELECT dw_boleh_baca($1) h', [t]))[0].h;
const tambah = async (acc, t, akun) => (await api(acc, 'SELECT dw_tambah_akun_warga($1,$2) h', [t, akun]))[0].h;
const langgan = (acc, t, warga, role, endpoint = 'https://push/1') => api(acc, 'SELECT dw_langganan_notif($1,$2,$3,$4,$5)', [t, warga, role, { endpoint, keys: {} }, 'HP']);

// Saklar mati: semua masih boleh. Saklar A nyala: hanya anggota aktif A.
for (const acc of [null, 'budi', 'adminB']) assert.equal(await boleh(acc, 'A'), true);
await db.exec("INSERT INTO danawarga_private.kunci_baca_saklar_tenant VALUES('A', true); INSERT INTO accounts(id,username) VALUES('acc_calon','calon'); INSERT INTO memberships(id,account_id,tenant_id,status) VALUES('mA_calon','acc_calon','A','pending')");
assert.equal(await boleh(null, 'A'), false); assert.equal(await boleh('adminB', 'A'), false); assert.equal(await boleh('calon', 'A'), false);
assert.equal(await boleh('budi', 'A'), true); assert.equal(await boleh(null, 'B'), true);
await assert.rejects(api('budi', 'SELECT * FROM danawarga_private.kunci_baca_saklar_tenant'), /permission denied/);

// Akses baca sungguh ditutup (rancangan SQL berikutnya), lalu semua fungsi dicoba lagi.
await db.exec(`
  ALTER TABLE accounts ENABLE ROW LEVEL SECURITY; ALTER TABLE memberships ENABLE ROW LEVEL SECURITY; ALTER TABLE warga ENABLE ROW LEVEL SECURITY; ALTER TABLE push_subscriptions ENABLE ROW LEVEL SECURITY;
  CREATE FUNCTION se_komunitas(acc text) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER AS $$ SELECT EXISTS(SELECT 1 FROM public.memberships m WHERE m.account_id=acc AND danawarga_rls.dw_is_member(m.tenant_id)) $$;
  CREATE POLICY p ON accounts USING (id = danawarga_rls.dw_account_id() OR se_komunitas(id)) WITH CHECK (true);
  CREATE POLICY p ON memberships USING (account_id = danawarga_rls.dw_account_id() OR danawarga_rls.dw_is_member(tenant_id));
  CREATE POLICY p ON warga USING (danawarga_rls.dw_is_member(tenant_id));`);
assert.deepEqual(await api(null, 'SELECT id FROM accounts UNION SELECT id FROM warga UNION SELECT id FROM memberships'), []);
assert.deepEqual(await api('admin', "SELECT id FROM accounts WHERE username='adminB'"), []);

// Tambah warga seperti dari form: akun, warga, keanggotaan, masing-masing dengan jawaban server.
const baru = { id: 'acc_rina', username: 'rina', password: 'awal123', nama: 'Rina', no_hp: '08' };
assert.equal(await tambah('admin', 'A', baru), 'ok');
assert.equal(await tambah('admin', 'A', { ...baru, password: 'ganti123' }), 'ok', 'percobaan ulang');
const sandi = async u => (await q('SELECT password_hash h FROM danawarga_private.credentials WHERE username=$1', [u]))[0]?.h;
assert.equal(await sandi('rina'), 'h:ganti123');
assert.equal((await api('admin', "INSERT INTO warga(id,tenant_id,hp,account_id) VALUES('wA_rina','A','rina','acc_rina') ON CONFLICT DO NOTHING RETURNING id")).length, 1);
assert.equal((await api('admin', "INSERT INTO memberships(id,account_id,tenant_id,warga_id) VALUES('mA_rina','acc_rina','A','wA_rina') ON CONFLICT(account_id,tenant_id) DO UPDATE SET warga_id=excluded.warga_id RETURNING id")).length, 1);
assert.equal(await tambah('admin', 'A', { ...baru, password: 'curang123' }), 'ok');
assert.equal(await sandi('rina'), 'h:ganti123', 'sesudah jadi anggota, password tidak bisa diganti lewat sini');
// Username orang lain (komunitas lain sekalipun) tidak tersentuh.
const sandiB = await sandi('adminB');
assert.equal(await tambah('admin', 'A', { ...baru, id: 'acc_x', username: 'adminB' }), 'dipakai');
assert.equal(await tambah('admin', 'A', { ...baru, id: 'acc_adminB', username: 'adminB', password: 'bajak123' }), 'ok');
assert.equal(await sandi('adminB'), sandiB, 'password orang lain utuh walau id-nya ditebak');
assert.equal(await tambah('admin', 'A', { ...baru, id: 'acc_adminB', username: 'lain' }), 'dipakai', 'id orang lain');
for (const [acc, t, alasan] of [[null, 'A', 'tanpa_kartu'], ['budi', 'A', 'bukan_admin'], ['bend', 'A', 'bukan_admin'], ['adminB', 'A', 'bukan_admin']]) {
  await assert.rejects(tambah(acc, t, { ...baru, id: 'acc_y', username: 'y' }), e => e.hint === 'kunci_uang' && e.detail.includes(alasan));
}
assert.equal((await q("SELECT 1 FROM accounts WHERE id IN ('acc_x','acc_y')")).length, 0);
// Ganti username: bentrok dijaga server tanpa membaca akun orang lain.
await assert.rejects(api('admin', "UPDATE accounts SET username='adminB' WHERE id='acc_rina' RETURNING id"), e => e.code === '23505');
assert.equal((await api('admin', "UPDATE accounts SET username='rina2' WHERE id='acc_rina' RETURNING id")).length, 1);

// Langganan notifikasi.
const sub = async () => (await q('SELECT tenant_id,user_id,role,aktif FROM push_subscriptions ORDER BY endpoint'));
await langgan('admin', 'A', 'wA_admin', 'admin');
await db.exec('UPDATE push_subscriptions SET aktif=false');
await langgan('budi', 'A', 'wA_budi', 'admin'); // HP yang sama dipakai akun lain; peran yang diaku tidak dipercaya
assert.deepEqual(await sub(), [{ tenant_id: 'A', user_id: 'wA_budi', role: 'warga', aktif: true }]);
await langgan('budi', 'A', 'anak', 'warga', 'https://push/2');
await langgan('budi', 'A', 'wA_sari', 'warga', 'https://push/3'); // anggota keluarga yang ia kepalai
for (const [acc, w, e] of [[null, 'wA_budi', /konfirmasi password/], ['adminB', 'wA_budi', /konfirmasi password/], ['sari', 'wA_budi', /tidak cocok/]]) await assert.rejects(langgan(acc, 'A', w, 'warga', 'https://push/9'), e);
await assert.rejects(langgan('budi', 'A', 'wA_budi', 'warga', 'http://x'), /tidak valid/);
assert.equal((await sub()).length, 3);
assert.deepEqual(await api('budi', 'SELECT * FROM push_subscriptions'), [], 'langganan tidak terbaca dari HP');
await db.exec(BATAL);
assert.equal((await q("SELECT 1 FROM pg_proc WHERE proname IN ('dw_boleh_baca','dw_tambah_akun_warga','dw_langganan_notif')")).length, 0);
await db.close();

// ── HP: jawaban kosong karena tidak berhak tidak menimpa data ──
const palsu = `
export const server = { rows: {}, tutup: false, rpcGagal: false, tanya: 0 };
const ambil = async (t, tenant) => server.tutup ? [] : structuredClone((server.rows[t] || []).filter(r => !tenant || r.tenant_id === tenant));
export const supabase = {
  from: () => { const b = { then: (a, c) => Promise.resolve({ data: [], error: null }).then(a, c) }; for (const k of ['select','eq','in','is','or','order','limit','maybeSingle','single','update','upsert','insert','delete']) b[k] = () => b; return b; },
  rpc: async (n, p) => {
    if (n === 'dw_boleh_baca') { server.tanya++; return server.rpcGagal ? { data: null, error: { code: '', message: 'putus' } } : { data: !server.tutup, error: null }; }
    if (n === 'get_financial_sync_snapshot') return { data: { tenant_id: p.p_tenant_id, funds: await ambil('funds', p.p_tenant_id), txns: await ambil('transaksi', p.p_tenant_id) }, error: null };
    return { data: null, error: null };
  },
  channel: () => ({ on() { return this; }, subscribe() { return this; } }), getChannels: () => [], removeChannel() {},
  auth: { getSession: async () => ({ data: {} }), signOut: async () => {} },
};
export const db = { select: (t, o = {}) => ambil(t, o.tenant_id), selectAll: (t, o = {}) => ambil(t, o.tenant_id) };
export const isSupabaseConfigured = () => true;
export const accountsDb = db, membershipsDb = { getByAccount: async () => [] }, komunitasDb = db, wargaDb = { getByIds: async () => ambil('warga') };
`;
const simpan = new Map();
globalThis.localStorage = { getItem: k => simpan.get(k) ?? null, setItem: (k, v) => simpan.set(k, String(v)), removeItem: k => simpan.delete(k), clear: () => simpan.clear(), key: i => [...simpan.keys()][i] ?? null, get length() { return simpan.size; } };
const pendengar = new EventTarget();
globalThis.window = globalThis;
for (const k of ['addEventListener', 'removeEventListener', 'dispatchEvent']) globalThis[k] = pendengar[k].bind(pendengar);
globalThis.document = { visibilityState: 'visible', addEventListener() {}, removeEventListener() {} };
globalThis.alert = () => {};
const catat = console.log; console.log = () => {}; console.warn = () => {};
const vite = await createServer({
  logLevel: 'error', server: { middlewareMode: true, hmr: false }, appType: 'custom',
  plugins: [{ name: 'palsu', enforce: 'pre',
    resolveId: (id, dari) => (/[\\/]lib[\\/]supabase(\.js)?$/.test(id) || (id === './supabase' && dari?.includes('lib')) ? '\0palsu' : null),
    load: id => (id === '\0palsu' ? palsu : null) }],
});
try {
  const { server } = await vite.ssrLoadModule('\0palsu');
  const useAppStore = (await vite.ssrLoadModule('/src/store/appStore.js')).default;
  const useAuthStore = (await vite.ssrLoadModule('/src/store/authStore.js')).default;
  const am = await vite.ssrLoadModule('/src/lib/accountMembership.js');
  const sinkron = await vite.ssrLoadModule('/src/lib/supabaseSync.js');
  const s = useAppStore.getState, tunggu = ms => new Promise(r => setTimeout(r, ms));
  let ditolak = 0; window.addEventListener('dw-baca-ditolak', () => { ditolak++; });
  server.rows = {
    warga: [{ id: 'w1', tenant_id: 'TA', nama: 'Budi', aktif: true }], settings: [{ tenant_id: 'TA', nama_komunitas: 'A', jenis_iuran: [{ id: 'KAS', nama: 'Kas', aktif: true }] }],
    funds: [{ id: 'KAS', tenant_id: 'TA', nama: 'Kas', saldo: 75000 }], transaksi: [{ id: 't1', tenant_id: 'TA', dana: 'KAS', jenis: 'MASUK', jumlah: 75000, created_at: '2027-01-01' }],
    loans: [{ id: 'l1', tenant_id: 'TA', sisa: 5 }], broadcasts: [{ id: 'b1', tenant_id: 'TA' }],
  };
  const isi = () => JSON.stringify([s().funds, s().txns, s().wargaList, s().loans, s().broadcasts, s().settings.nama_komunitas].concat(['funds', 'txns', 'warga', 'settings'].map(k => simpan.get(`dw_TA_${k}`))));
  s().setActiveCommunityId('TA'); await tunggu(60);
  assert.equal(s().funds.find(f => f.id === 'KAS').saldo, 75000); assert.equal(server.tanya, 0, 'muatan biasa tidak menambah permintaan');

  const sebelum = isi(), segar = s().loanDataFreshAt;
  server.tutup = true;
  assert.equal((await s().refreshFinancialFromCloud('TA')).failed, true);
  assert.equal((await s().refreshCommunityFromCloud('TA')).success, false);
  assert.equal((await s().refreshLoanDataFromCloud('TA')).success, false);
  assert.equal(s().loanDataFreshAt, segar, 'pinjaman tidak dianggap segar');
  await assert.rejects(sinkron.loadWargaFromSupabase('TA'), e => e.bacaDitolak);
  await am.cacheDiriForMemberships([{ tenant_id: 'TA', warga_id: 'w1', status: 'approved', aktif: true }], { wargaDb: { getByIds: async () => [] } });
  assert.equal(isi(), sebelum, 'kas, transaksi, warga, pinjaman, dan pengumuman di HP utuh');
  assert.ok(ditolak > 0, 'layar konfirmasi password diberi tahu');
  s().setActiveCommunityId('TA'); await tunggu(60);               // aplikasi dibuka lagi tanpa kartu
  assert.equal(s().funds.find(f => f.id === 'KAS').saldo, 75000); assert.equal(s().txns.length, 1);
  server.rpcGagal = true;
  assert.equal((await s().refreshFinancialFromCloud('TA')).failed, true, 'tidak bisa dipastikan = tidak menimpa');
  server.rpcGagal = false; server.tutup = false;                  // sesudah password dikonfirmasi
  server.rows.funds[0].saldo = 80000;
  assert.equal((await s().refreshCommunityFromCloud('TA')).success, true);
  assert.equal(s().funds.find(f => f.id === 'KAS').saldo, 80000);
  // Komunitas yang memang masih kosong tetap bisa dimuat.
  server.rows.funds = []; server.rows.transaksi = [];
  assert.equal((await s().refreshFinancialFromCloud('TA')).success, true); assert.equal(s().txns.length, 0);

  // Demo atau sesi lama tanpa kartu diminta masuk lagi; warga biasa tidak dikeluarkan.
  const sesi = user => useAuthStore.setState({ isLoggedIn: true, user, tenant_id: 'TA', pesanKeluar: '' });
  const tolak = async () => { window.dispatchEvent(new Event('dw-baca-ditolak')); await tunggu(40); };
  sesi({ id: 'w1', account_id: 'acc1', username: 'budi' }); await tolak(); assert.equal(useAuthStore.getState().isLoggedIn, true);
  for (const u of [{ id: 'd', account_id: 'accd', username: 'demo' }, { id: 'w1', hp: 'budi' }]) {
    sesi(u); await tolak(); assert.equal(useAuthStore.getState().isLoggedIn, false); assert.match(useAuthStore.getState().pesanKeluar, /masuk lagi/);
  }
  s()._unsubscribeRealtime?.();
} finally { await vite.close(); }
catat('test-siap-tutup-baca-74: lulus');
process.exit(0);
