// Halaman "Periksa Pengajuan": angkanya harus sama dengan yang nanti ditagih dan dijadwalkan setelah cair.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { bungaJatuhTempo, bungaUntukPengajuan } from '../src/lib/bungaPinjaman.js';
import { getJadwalCicilan } from '../src/lib/tunggakanPinjaman.js';
import { rincianPinjaman } from '../src/lib/rincianPinjaman.js';

const angsur = (jumlah, n, tanggal = '2026-12-25') => ({ jumlah: String(jumlah), jenis_pelunasan: 'angsur', jumlah_cicilan: n, siklus_angsuran: 'bulanan', tanggal, tgl_lunas: '' });
const jumlahkan = (baris, k) => baris.reduce((t, r) => t + r[k], 0);

// Contoh di konsep: 1 juta, 5 kali, bunga 1%, biaya admin 20 ribu saat lunas.
const d = angsur(1000000, 5);
const bunga = bungaUntukPengajuan(d, { bunga_aktif: true, bunga_persen: 1 });
let r = rincianPinjaman({ data: d, bunga, biayaAdmin: 20000 });
assert.deepEqual([r.pokok, r.bunga, r.biaya, r.totalBayar, r.diterima, r.bungaBulan], [1000000, 50000, 20000, 1070000, 1000000, 5]);
assert.deepEqual(r.jadwal.map(j => j.tanggal), ['2027-01-25', '2027-02-25', '2027-03-25', '2027-04-25', '2027-05-25']);
assert.deepEqual(r.jadwal.map(j => j.total), [210000, 210000, 210000, 210000, 230000]);

// Biaya admin dipotong saat cair: dana diterima berkurang, cicilan tidak menagihnya lagi.
r = rincianPinjaman({ data: d, bunga, biayaAdmin: 20000, dipotong: true });
assert.deepEqual([r.diterima, r.totalBayar, r.dipotong], [980000, 1050000, true]);
assert.equal(jumlahkan(r.jadwal, 'biaya'), 0);

// Tanpa bunga dan biaya: hanya pokok.
r = rincianPinjaman({ data: d });
assert.deepEqual([r.bunga, r.biaya, r.dipotong, r.totalBayar, r.diterima], [0, 0, false, 1000000, 1000000]);

// Sekaligus: satu baris di target pelunasan yang dipilih.
const s = { jumlah: '500000', jenis_pelunasan: 'sekaligus', jumlah_cicilan: '', tanggal: '2026-12-25', tgl_lunas: '2027-02-20' };
r = rincianPinjaman({ data: s, bunga: bungaUntukPengajuan(s, { bunga_aktif: true, bunga_persen: 2 }), biayaAdmin: 5000 });
assert.deepEqual(r.jadwal.map(j => [j.tanggal, j.total]), [['2027-02-20', 525000]]);

// Sama dengan kartu pinjaman setelah cair, termasuk pembulatan dan akhir bulan; jumlah baris = total dibayar;
// membayar sesuai baris menagih bunga yang sama dengan baris itu.
for (const [jumlah, n, tgl] of [[1000000, 3, '2026-12-31'], [1000000, 7, '2027-01-30'], [2500000, 12, '2026-11-30'], [100001, 6, '2026-12-25'], [750000, 1, '2028-01-31']]) {
  const data = angsur(jumlah, n, tgl);
  const b = bungaUntukPengajuan(data, { bunga_aktif: true, bunga_persen: 1.3 });
  const hasil = rincianPinjaman({ data, bunga: b, biayaAdmin: 15000 });
  const loan = { id: 'x', ...data, ...b, jumlah, sisa: jumlah, status: 'AKTIF', tanggal_dicairkan: tgl };
  const kartu = getJadwalCicilan(loan, [], tgl);
  assert.deepEqual(hasil.jadwal.map(j => [j.ke, j.tanggal, j.pokok]), kartu.map(k => [k.ke, k.jatuhTempo, k.nominal]), `${jumlah}/${n}`);
  assert.equal(jumlahkan(hasil.jadwal, 'total'), hasil.totalBayar);
  for (const j of hasil.jadwal) {
    assert.equal(bungaJatuhTempo(loan, j.pokok), j.bunga, `bunga ke-${j.ke} dari ${n}`);
    loan.sisa -= j.pokok;
    loan.bunga_terbayar += j.bunga;
  }
  assert.equal(loan.sisa, 0);
}

// Halaman review tidak menyimpan apa pun; pengajuan tetap lewat jalur lama. Mingguan tidak ditawarkan lagi.
const baca = p => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
for (const p of ['src/lib/rincianPinjaman.js', 'src/components/ReviewPinjaman.jsx', 'src/components/PinjamanForm.jsx']) {
  assert.doesNotMatch(baca(p), /useAppStore|setLoans|addTxn|setTxns|setFunds|supabase/, p);
}
for (const p of ['src/components/PinjamanForm.jsx', 'src/components/PinjamanDetail.jsx']) assert.doesNotMatch(baca(p), /mingguan/i, p);
console.log('Review pengajuan pinjaman: OK');
