// Pengajuan pinjaman/penarikan atas nama warga: syarat sama dengan warga, saldo tidak tersentuh.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  bisaAjukanPenarikanWarga, bisaAjukanPinjamanWarga, calonPeminjam, calonPenarik, catatanPengurus, syaratPinjamanWarga,
} from '../src/lib/pengajuanPengurus.js';
import { bagianPenarikan, penarikanMenyangkut } from '../src/lib/bukuTabungan.js';

const setor = (warga_id, jumlah) => ({ id: `s-${warga_id}-${jumlah}`, warga_id, jumlah, dana: 'SP', jenis_txn: 'SIMPANAN', jenis: 'MASUK', tanggal: '2026-01-05' });
const tarik = (warga_id, jumlah) => ({ id: `t-${warga_id}`, warga_id, jumlah, dana: 'SP', jenis_txn: 'PENARIKAN', jenis: 'KELUAR', tanggal: '2026-02-05' });
const W = (id, extra = {}) => ({ id, nama: id.toUpperCase(), roles: ['warga'], ...extra });
const wargaList = [
  W('budi'), W('ani'), W('pindah', { aktif: false }), W('kosong'), W('kk'), W('anak'),
  W('penabung', { roles: ['penabung'] }), W('bendahara', { roles: ['warga', 'bendahara'] }), W('admin', { roles: ['warga', 'admin'] }),
];
const txns = [
  setor('budi', 500000), tarik('budi', 200000), setor('ani', 50000), setor('pindah', 75000),
  setor('penabung', 90000), setor('kk', 100000), setor('anak', 250000),
];
const familyGroups = [{ id: 'f', admin_id: 'kk', anggota: [{ id: 'kk', status: 'active' }, { id: 'anak', status: 'active' }] }];
const cari = id => wargaList.find(w => w.id === id);
const cek = (id, settings = {}, extra = {}) => syaratPinjamanWarga({ warga: cari(id), settings, txns, familyGroups, today: '2026-12-23', ...extra });

// Hak akses
for (const [roles, pinjam, ambil] of [
  [['admin'], true, true], [['admin', 'bendahara'], true, true], [['warga', 'bendahara'], false, true],
  [['warga', 'koordinator'], false, false], [['warga'], false, false], [undefined, false, false],
]) {
  assert.equal(bisaAjukanPinjamanWarga({ roles }), pinjam, `pinjaman ${roles}`);
  assert.equal(bisaAjukanPenarikanWarga({ roles }), ambil, `penarikan ${roles}`);
}
assert.match(readFileSync(new URL('../src/components/simpin/PinjamanAdmin.jsx', import.meta.url), 'utf8'),
  /\{isAdmin && settings\?\.pinjaman_aktif !== false && \(\s*<button[^>]*onClick=\{\(\) => setModal\(\{ type: 'pinjaman_atas_nama'/);

// Pilihan warga
const peminjam = calonPeminjam(wargaList).map(w => w.id);
assert.ok(!peminjam.includes('pindah') && !peminjam.includes('penabung') && peminjam.includes('budi'));
const penarik = Object.fromEntries(calonPenarik(wargaList, txns).map(w => [w.id, w.saldo]));
assert.deepEqual(penarik, { anak: 250000, ani: 50000, budi: 300000, kk: 100000, penabung: 90000, pindah: 75000 });

// Syarat pinjaman
assert.equal(syaratPinjamanWarga({}).boleh, false);
assert.deepEqual(cek('budi'), { boleh: true, alasan: '', saldoTabungan: 300000 });
assert.equal(cek('anak').boleh, false);
assert.match(cek('anak').alasan, /kepala keluarga/);
assert.equal(cek('kk').saldoTabungan, 350000);

const wajib = { syarat_pinjaman_menabung: true, pinjaman_min_saldo: 100000 };
assert.match(cek('kosong', wajib).alasan, /belum pernah menabung/);
assert.match(cek('ani', wajib).alasan, /minimal/);
assert.equal(cek('budi', wajib).boleh, true);
assert.equal(cek('bendahara', wajib).boleh, false);
assert.equal(cek('admin', wajib).boleh, true);

const berjalan = [{ id: 'l1', warga_id: 'budi', status: 'AKTIF', jumlah: 1, sisa: 1 }];
assert.equal(cek('budi', { pinjaman_boleh_aktif_ganda: false }, { loans: berjalan }).boleh, false);
assert.equal(cek('ani', { pinjaman_boleh_aktif_ganda: false }, { loans: berjalan }).boleh, true);
assert.equal(cek('budi', {}, { loans: berjalan }).boleh, true);
assert.equal(cek('budi', { pinjaman_boleh_aktif_ganda: false }, { loans: [{ ...berjalan[0], status: 'LUNAS' }] }).boleh, true);

// Kunci telat: warga terkunci, dibuka admin -> boleh lagi
const telat = [{ id: 'l2', warga_id: 'budi', status: 'AKTIF', jumlah: 300000, sisa: 300000, tanggal: '2026-06-01', tanggal_disetujui: '2026-06-01', tanggal_dicairkan: '2026-06-01', tgl_lunas: '2026-09-01', jenis_pelunasan: 'angsur', jumlah_cicilan: 3, siklus_angsuran: 'bulanan' }];
const kunci = { kunci_pinjaman_telat: true, kunci_pinjaman_telat_batas: 2 };
assert.match(cek('budi', kunci, { loans: telat }).alasan, /terkunci/);
assert.equal(cek('budi', {}, { loans: telat }).boleh, true);
assert.equal(cek('budi', kunci, { loans: telat, unlocks: [{ warga_id: 'budi', tanggal: '2026-12-23', created_at: '2026-12-23T00:00:00Z' }] }).boleh, true);

// Penarikan keluarga: yang berkurang tabungan anggota yang dipilih, bukan selalu pengajunya.
const dariAnak = { warga_id: 'kk', jumlah: 150000, allocation: [{ warga_id: 'anak', jumlah: 150000 }] };
const dibagi = { warga_id: 'kk', jumlah: 150000, allocation: [{ warga_id: 'kk', jumlah: 100000 }, { warga_id: 'anak', jumlah: 50000 }] };
const lama = { warga_id: 'budi', jumlah: 40000, allocation: null };
assert.deepEqual([bagianPenarikan(dariAnak, 'kk'), bagianPenarikan(dariAnak, 'anak')], [0, 150000]);
assert.deepEqual([bagianPenarikan(dibagi, 'kk'), bagianPenarikan(dibagi, 'anak')], [100000, 50000]);
assert.deepEqual([bagianPenarikan(lama, 'budi'), bagianPenarikan(lama, 'ani'), bagianPenarikan(lama, '')], [40000, 0, 0]);
assert.deepEqual(['kk', 'anak', 'budi', ''].map(id => penarikanMenyangkut(dariAnak, id)), [true, true, false, false]);

// Catatan pengaju
assert.equal(catatanPengurus('', { nama: 'Sri' }), 'Diajukan oleh Sri atas permintaan warga');
assert.equal(catatanPengurus(' Berobat ', { nama: 'Sri' }), 'Berobat (Diajukan oleh Sri atas permintaan warga)');
assert.equal(catatanPengurus(null, null), 'Diajukan oleh pengurus atas permintaan warga');

// Tidak ada jalur baru yang menyentuh saldo: hanya lewat submitLoan / submitWithdrawal yang lama.
const baca = p => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
for (const p of ['src/lib/pengajuanPengurus.js', 'src/components/AjukanAtasNama.jsx']) {
  assert.doesNotMatch(baca(p), /setLoans|setWithdrawals|addTxn|setFunds|cairkan[A-Z]|supabase|postFinancial/, p);
}
const modal = baca('src/components/Modal.jsx');
for (const jenis of ['pinjaman_atas_nama', 'tarik_atas_nama']) {
  const awal = modal.indexOf(`modal.type === '${jenis}'`);
  assert.ok(awal > 0, jenis);
  const blok = modal.slice(awal, awal + 1700);
  assert.match(blok, jenis === 'pinjaman_atas_nama' ? /&& bisaAjukanPinjamanWarga\(user\)/ : /&& bisaAjukanPenarikanWarga\(user\)/);
  assert.match(blok, /catatanPengurus\(/);
  assert.match(blok, jenis === 'pinjaman_atas_nama' ? /store\.submitLoan\(/ : /store\.submitWithdrawal\(/);
}
const store = baca('src/store/appStore.js');
const letak = nama => { const i = store.search(new RegExp(`^  ${nama}: (async )?\\(`, 'm')); assert.ok(i > 0, nama); return i; };
const isi = (nama, sampai) => store.slice(letak(nama), letak(sampai));
assert.match(isi('submitLoan', 'importInitialLoan'), /status: 'PENDING'/);
assert.match(isi('submitWithdrawal', 'approveWithdrawal'), /status: 'PENDING'/);
assert.doesNotMatch(isi('submitLoan', 'importInitialLoan') + isi('submitWithdrawal', 'approveWithdrawal'), /setTxns|addTxn|setFunds/);
console.log('Pengajuan atas nama warga: OK');
