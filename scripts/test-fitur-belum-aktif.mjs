// Fitur yang belum dinyalakan tetap terlihat di menu warga, dan tidak pernah menandai fitur yang aktif.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fiturBelumAktif, tampilSurat } from '../src/lib/fiturKomunitas.js';

const id = s => Object.keys(fiturBelumAktif(s)).join();
const mati = { sp_aktif: false, arisan_aktif: false };
assert.equal(id({ ...mati, jenis_komunitas: 'RT/RW' }), 'simpan_pinjam,arisan,tamu,data_warga,surat');
assert.equal(id({ ...mati, jenis_komunitas: 'Masjid' }), 'simpan_pinjam,arisan');
assert.equal(id({ sp_aktif: true, arisan_aktif: false, jenis_komunitas: 'Koperasi' }), 'arisan');
assert.equal(id({ sp_aktif: true, arisan_aktif: true, tamu_aktif: true, data_warga_aktif: true, surat_aktif: true, jenis_komunitas: 'RT/RW' }), '');

// Daftar fiturnya singkat: satu baris di layar HP.
for (const f of Object.values(fiturBelumAktif({ ...mati, jenis_komunitas: 'RT/RW' }))) {
  assert.ok(f.isi.length >= 3 && f.isi.length <= 5 && f.isi.every(t => t.length <= 38), f.nama);
}

// Surat: belum diatur = warga melihat info; permohonan ditutup = menu tetap ada untuk surat yang diproses.
assert.match(fiturBelumAktif({ jenis_komunitas: 'RT/RW' }).surat.pesan, /Pengurus belum mengatur surat/);
assert.deepEqual([null, true, false].map(v => [tampilSurat({ surat_aktif: v, jenis_komunitas: 'RT/RW' }), tampilSurat({ surat_aktif: v, jenis_komunitas: 'RT/RW' }, true)]), [[false, true], [true, true], [true, true]]);
assert.ok(!('surat' in fiturBelumAktif({ jenis_komunitas: 'RT/RW', surat_aktif: false })));

const layout = readFileSync('src/components/layout/AppLayout.jsx', 'utf8');
const warga = layout.slice(layout.indexOf('const WARGA_TABS'), layout.indexOf('const PENABUNG_TABS'));
for (const x of ['simpan_pinjam', 'arisan', 'tamu']) assert.ok(warga.includes(`id: '${x}'`), x);
assert.ok(warga.includes('DATA_WARGA_TAB') && warga.includes('SURAT_TAB'));
assert.match(layout, /effectiveMode === 'warga' && settings\?\.tenant_id === activeCommunityId \? fiturBelumAktif/);
assert.match(readFileSync('src/components/FiturBelumAktif.jsx', 'utf8'), /Belum aktif di komunitas Anda\. Silakan hubungi admin/);
console.log('OK: fitur belum aktif di menu warga');
