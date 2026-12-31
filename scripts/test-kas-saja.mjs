// Tes mode kas saja (src/lib/fiturKomunitas.js): saklar iuran & menu yang disembunyikan.
import assert from 'node:assert/strict';
import { isIuranAktif, isKasSaja, hiddenTabIds, KAS_SAJA_SETTINGS } from '../src/lib/fiturKomunitas.js';

let passed = 0;
const eq = (a, b, m) => { assert.deepEqual(a, b, m); passed++; };
// Menu 'tamu' (SQL 50), 'data_warga' (SQL 58), 'surat' (SQL 65), dan 'rencana' serta 'lelang' dan 'kurban' (khusus masjid) tersembunyi secara bawaan, diuji di tes masing-masing.
const ids = s => [...hiddenTabIds(s)].filter(id => !['tamu', 'rencana', 'lelang', 'kurban', 'data_warga', 'surat'].includes(id)).sort();

eq(isIuranAktif({}), true, 'komunitas lama (kolom kosong) = iuran aktif');
eq(isIuranAktif(null), true, 'settings belum terbaca = iuran aktif');
eq(isIuranAktif({ iuran_aktif: false }), false, 'iuran dimatikan');
eq(ids({ sp_aktif: true, arisan_aktif: true, ll_aktif: true }), [], 'RT lengkap: tidak ada menu hilang');
eq(ids({}), [], 'setelan kosong: tidak ada menu hilang');
eq(ids({ sp_aktif: false, arisan_aktif: false }), ['arisan', 'shu', 'simpan_pinjam', 'simpanan'], 'SP & arisan mati');
eq(ids(KAS_SAJA_SETTINGS), ['arisan', 'iuran', 'shu', 'simpan_pinjam', 'simpanan', 'tunggakan'], 'kas saja: hanya kas');
eq(isKasSaja(KAS_SAJA_SETTINGS), true, 'kas saja dikenali');
eq(isKasSaja({ iuran_aktif: false, sp_aktif: true }), false, 'tanpa iuran tapi SP hidup bukan kas saja');
eq(isKasSaja({}), false, 'komunitas lama bukan kas saja');
eq(KAS_SAJA_SETTINGS.jenis_iuran, [], 'kas saja tanpa jenis iuran');
eq(KAS_SAJA_SETTINGS.ll_aktif, true, 'form pemasukan (lain-lain) hidup');

console.log(`test-kas-saja: ${passed} lulus`);

// Jenis Arisan: arisannya aktif sejak daftar, juga bila memilih "Tidak, kas saja" (jadi harus sesudah KAS_SAJA_SETTINGS).
{
  const { readFileSync } = await import('node:fs');
  const daftar = readFileSync(new URL('../src/pages/RegisterPage.jsx', import.meta.url), 'utf8');
  const kas = daftar.indexOf('{} : KAS_SAJA_SETTINGS)'), aktif = daftar.indexOf("form.jenis_komunitas === 'Arisan' ? { arisan_aktif: true }");
  if (!(kas > 0 && aktif > kas)) throw new Error('Arisan harus aktif saat mendaftar jenis Arisan');
}
