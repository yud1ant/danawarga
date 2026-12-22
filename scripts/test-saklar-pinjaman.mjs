// Tes saklar pinjaman (SQL 38): komunitas simpanan saja.
import { readFileSync } from 'node:fs';
import { isPinjamanAktif, isSimpananSaja } from '../src/lib/fiturKomunitas.js';

let gagal = 0;
const ok = (cond, msg) => { if (cond) console.log('  ok', msg); else { gagal++; console.log('  GAGAL', msg); } };

ok(isPinjamanAktif({}) && isPinjamanAktif({ sp_aktif: true }), 'komunitas lama (kolom kosong) tetap pinjaman aktif');
ok(isPinjamanAktif({ sp_aktif: true, pinjaman_aktif: null }), 'nilai kosong = aktif');
ok(!isPinjamanAktif({ sp_aktif: true, pinjaman_aktif: false }), 'saklar mati = pinjaman mati');
ok(!isPinjamanAktif({ sp_aktif: false, pinjaman_aktif: true }), 'simpan pinjam mati = pinjaman ikut mati');
ok(isSimpananSaja({ sp_aktif: true, pinjaman_aktif: false }), 'simpanan saja terdeteksi');
ok(!isSimpananSaja({ sp_aktif: false, pinjaman_aktif: false }), 'SP mati bukan simpanan saja');
ok(!isSimpananSaja({ sp_aktif: true }), 'RT lama bukan simpanan saja');

const install = readFileSync('supabase/sql/supabase-saklar-pinjaman-38-install.sql', 'utf8');
const sqlTanpaKomentar = install.replace(/--.*$/gm, '');
ok(/ADD COLUMN IF NOT EXISTS pinjaman_aktif boolean;/.test(install), 'SQL hanya menambah kolom');
ok(!/\b(UPDATE|DELETE|INSERT)\b/i.test(sqlTanpaKomentar), 'SQL tidak mengubah data apa pun');
const store = readFileSync('src/store/appStore.js', 'utf8');
ok(/settings\.pinjaman_aktif === false\) \{\s*const msg = 'Komunitas ini hanya membuka simpanan/.test(store), 'pengajuan ditolak bila pinjaman mati');
const settingsPage = readFileSync('src/pages/SettingsPage.jsx', 'utf8');
ok(/saklarPinjamanSiap \? \{ pinjaman_aktif:/.test(settingsPage), 'saklar disimpan hanya setelah SQL 38');
ok(/!value && pinjamanBerjalan\.length > 0/.test(settingsPage), 'tidak bisa dimatikan selama ada pinjaman berjalan');

console.log(gagal ? `${gagal} GAGAL` : 'Semua lulus');
process.exit(gagal ? 1 : 0);
