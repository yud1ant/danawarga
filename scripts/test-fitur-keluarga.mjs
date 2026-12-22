// Tes: tampilan fitur keluarga mengikuti data keluarga (ANALISIS-MODE-KELUARGA-2026-12-21.md).
// Hanya tampilan; rumus tagihan (isIuranActiveForWarga) tidak disentuh. Tanpa jaringan.
import assert from 'node:assert/strict';
import { hasFamilyData, showIuranFamilyScope, showFamilyMenu, isFamilySavingsEnabled } from '../src/lib/familySavings.js';

let passed = 0;
const ok = (cond, msg) => { assert.ok(cond, msg); passed++; };
const no = (cond, msg) => { assert.ok(!cond, msg); passed++; };

const keluarga = [{ id: 'F1', admin_id: 'W1', anggota: [{ id: 'W1', status: 'active' }, { id: 'W2', status: 'active' }] }];

// hasFamilyData
no(hasFamilyData([]), 'kosong = tanpa keluarga');
no(hasFamilyData(undefined), 'undefined = tanpa keluarga');
no(hasFamilyData(null), 'null = tanpa keluarga');
ok(hasFamilyData(keluarga), 'ada grup = punya keluarga');

// Kotak "Berlaku untuk" per jenis iuran
const bawaan = { id: 'J1' };
no(showIuranFamilyScope(bawaan, []), 'tanpa keluarga + setelan bawaan = disembunyikan');
no(showIuranFamilyScope({ id: 'J1', berlaku_kk: true, berlaku_anggota: false }, []), 'setelan bawaan eksplisit = disembunyikan');
ok(showIuranFamilyScope({ id: 'J1', berlaku_kk: false }, []), 'kepala dimatikan tetap tampil (supaya bisa dibetulkan)');
ok(showIuranFamilyScope({ id: 'J1', berlaku_anggota: true }, []), 'berlaku anggota tetap tampil');
ok(showIuranFamilyScope(bawaan, keluarga), 'komunitas berkeluarga (RT bos) = tetap tampil');

// Menu Keluargaku
const lama = {}; // komunitas lama: tabungan_keluarga_aktif kosong
ok(showFamilyMenu(lama, keluarga), 'komunitas lama berkeluarga (RT bos) = menu tetap ada');
no(showFamilyMenu(lama, []), 'komunitas lama tanpa keluarga = menu hilang');
no(showFamilyMenu({ tabungan_keluarga_aktif: false, sp_aktif: true }, keluarga), 'saklar tabungan mati tetap mematikan menu');
no(showFamilyMenu({ tabungan_keluarga_aktif: false, sp_aktif: true }, []), 'komunitas baru = menu hilang');
ok(showFamilyMenu({ tabungan_keluarga_aktif: true, sp_aktif: true }, []), 'admin sengaja menyalakan tabungan keluarga = menu ada');
no(showFamilyMenu({ tabungan_keluarga_aktif: true, sp_aktif: false }, []), 'tabungan keluarga butuh SP aktif');

// Saklar lama tidak berubah
ok(isFamilySavingsEnabled({}), 'aturan lama: kosong = aktif');
no(isFamilySavingsEnabled({ tabungan_keluarga_aktif: false }), 'aturan lama: false = mati');

console.log(`[test-fitur-keluarga] lolos ${passed} cek, gagal=0`);
