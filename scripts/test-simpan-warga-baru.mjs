// Tambah warga menunggu server: gagal di titik mana pun terlihat, dan mencoba lagi tidak membuat dobel.
import assert from 'node:assert/strict';
import { idPercobaan, simpanWargaBaru, PESAN_BELUM_TERSIMPAN, PESAN_USERNAME_BENTROK } from '../src/lib/simpanWargaBaru.js';
console.warn = () => {};

// Server tiruan dengan aturan unik yang sama: accounts.username, warga (tenant, hp).
const buatServer = () => {
  const s = { accounts: new Map(), warga: new Map(), memberships: new Map(), putus: null, mode: 'sebelum', panggil: [] };
  const langkah = async (nama, kerja) => {
    s.panggil.push(nama);
    if (s.putus === nama && s.mode === 'diam') return new Promise(() => {});
    if (s.putus === nama && s.mode === 'sebelum') throw new Error('Failed to fetch');
    const hasil = kerja();
    if (s.putus === nama) throw new Error('Failed to fetch'); // tersimpan, tetapi jawabannya hilang
    return hasil;
  };
  const unik = (m, row, sama) => { if ([...m.values()].some(x => x.id !== row.id && sama(x))) throw Object.assign(new Error('dup'), { code: '23505' }); };
  s.dep = {
    batasMs: 40,
    accountsDb: {
      getByUsername: u => langkah('cek', () => [...s.accounts.values()].find(a => a.username === u) || null),
      upsert: a => langkah('akun', () => { unik(s.accounts, a, x => x.username === a.username); s.accounts.set(a.id, a); }),
    },
    membershipsDb: { upsert: m => langkah('anggota', () => { s.memberships.set(m.account_id + m.tenant_id, m); }) },
    sync: Object.fromEntries(['wargaBaru', 'wargaPatch'].map(n => [n, (w) => langkah('warga', () => {
      unik(s.warga, w, x => x.tenant_id === w.tenant_id && x.hp === w.hp);
      if (n === 'wargaPatch' || !s.warga.has(w.id)) s.warga.set(w.id, { ...w });
      return { success: true };
    }).catch(error => ({ success: false, error }))])),
  };
  return s;
};
let n = 0;
const form = (catatan, username, nama = 'Budi', password = 'rahasia1') => {
  const percobaan = idPercobaan(catatan, username, () => { n++; return { wargaId: `w${n}`, accountId: `a${n}`, membershipId: `m${n}` }; });
  return {
    percobaan, tenantId: 'T1',
    account: { id: percobaan.accountId, username, password },
    warga: { id: percobaan.wargaId, tenant_id: 'T1', hp: username, nama },
    membership: { id: percobaan.membershipId, account_id: percobaan.accountId, tenant_id: 'T1', warga_id: percobaan.wargaId },
  };
};
const isi = s => [s.accounts.size, s.warga.size, s.memberships.size];

{ const s = buatServer();
  assert.deepEqual(await simpanWargaBaru(form(new Map(), 'budi'), s.dep), { success: true });
  assert.deepEqual(s.panggil, ['cek', 'akun', 'warga', 'anggota']); assert.deepEqual(isi(s), [1, 1, 1]); }

// Putus di tiap langkah, sebelum maupun sesudah tersimpan, atau server diam: pesan jelas, lalu coba lagi tepat satu.
for (const putus of ['cek', 'akun', 'warga', 'anggota']) for (const mode of ['sebelum', 'sesudah', 'diam']) {
  const s = buatServer(), catatan = new Map();
  s.putus = putus; s.mode = mode;
  assert.deepEqual(await simpanWargaBaru(form(catatan, 'budi'), s.dep), { success: false, msg: PESAN_BELUM_TERSIMPAN }, `${putus}/${mode}`);
  s.putus = null;
  assert.equal((await simpanWargaBaru(form(catatan, 'budi', 'Budi Baru'), s.dep)).success, true, `${putus}/${mode} diulang`);
  assert.deepEqual(isi(s), [1, 1, 1], `${putus}/${mode} tidak dobel`);
  assert.equal([...s.warga.values()][0].nama, 'Budi Baru', 'isi form terbaru yang tersimpan');
}

// Username milik orang lain: tidak ada yang tertulis, akun orang itu utuh; username lain berhasil.
{ const s = buatServer(), catatan = new Map();
  s.accounts.set('lain', { id: 'lain', username: 'budi', password: 'x' });
  assert.deepEqual(await simpanWargaBaru(form(catatan, 'budi'), s.dep), { success: false, msg: PESAN_USERNAME_BENTROK });
  assert.deepEqual(isi(s), [1, 0, 0]); assert.equal(s.accounts.get('lain').password, 'x');
  assert.equal((await simpanWargaBaru(form(catatan, 'budi77'), s.dep)).success, true); assert.deepEqual(isi(s), [2, 1, 1]); }

// Password diganti setelah percobaan pertama ikut terkirim; penolakan kunci memakai pesan server.
{ const s = buatServer(), catatan = new Map(); s.putus = 'warga';
  await simpanWargaBaru(form(catatan, 'budi'), s.dep); s.putus = null;
  await simpanWargaBaru(form(catatan, 'budi', 'Budi', 'baru12345'), s.dep);
  assert.equal([...s.accounts.values()][0].password, 'baru12345');
  s.dep.accountsDb.upsert = async () => { throw Object.assign(new Error('Perlu konfirmasi password'), { code: '42501', hint: 'kunci_uang' }); };
  assert.equal((await simpanWargaBaru(form(new Map(), 'siti'), s.dep)).msg, 'Perlu konfirmasi password'); }

console.log('Simpan warga baru: OK');
