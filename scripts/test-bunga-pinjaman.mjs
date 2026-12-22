// Tes bunga pinjaman flat (src/lib/bungaPinjaman.js).
import assert from 'node:assert/strict';
import {
  isBungaAktif, tenorBulan, hitungBunga, bungaUntukPengajuan, bungaUntukEdit, bungaJatuhTempo,
  jadwalAngsuran, sisaBunga, setaraSisaPinjaman,
} from '../src/lib/bungaPinjaman.js';

let passed = 0;
const eq = (a, b, m) => { assert.deepEqual(a, b, m); passed++; };

// Bawaan mati: pinjaman sama persis dengan sebelum fitur.
eq(isBungaAktif({}), false, 'bawaan mati');
eq(isBungaAktif({ bunga_aktif: true, bunga_persen: 0 }), false, 'persen 0 = mati');
eq(bungaUntukPengajuan({ jumlah: 1e6, jenis_pelunasan: 'angsur', jumlah_cicilan: 5 }, {}), {}, 'mati: tanpa kolom bunga');
eq(bungaJatuhTempo({ jumlah: 1e6, sisa: 1e6, jenis_pelunasan: 'angsur', jumlah_cicilan: 5 }, 200000), 0, 'pinjaman lama: bunga 0');
eq(sisaBunga({}), 0, 'tanpa bunga');

// Contoh 1: 1 jt, 1%, 5x bulanan.
const s1 = { bunga_aktif: true, bunga_persen: 1 };
const d1 = { jumlah: 1000000, jenis_pelunasan: 'angsur', jumlah_cicilan: 5, siklus_angsuran: 'bulanan' };
eq(bungaUntukPengajuan(d1, s1), { bunga_persen: 1, bunga_per_bulan: 10000, bunga_total: 50000, bunga_terbayar: 0 }, 'contoh 1');
eq(jadwalAngsuran({ ...d1, bunga_total: 50000 }).map(r => r.total), [210000, 210000, 210000, 210000, 210000], 'jadwal contoh 1');

// Contoh 2: 1,5 jt, 1,5%, 3x.
eq(hitungBunga(1500000, 1.5, 3), { bunga_persen: 1.5, bunga_per_bulan: 22500, bunga_total: 67500, bulan: 3 }, 'contoh 2');
// Contoh 3: 500 rb sekaligus 2 bulan, 2%.
eq(tenorBulan({ jenis_pelunasan: 'sekaligus', tanggal: '2026-12-01', tgl_lunas: '2027-01-30' }), 2, 'tenor sekaligus 2 bulan');
eq(hitungBunga(500000, 2, 2).bunga_total, 20000, 'contoh 3');
// Pembulatan ke atas Rp 100.
eq(hitungBunga(1250000, 1.3, 1).bunga_per_bulan, 16300, '16.250 -> 16.300');
eq(hitungBunga(1000000, 1, 1).bunga_per_bulan, 10000, 'pas tidak dibulatkan');
// Tenor mingguan.
eq(tenorBulan({ jenis_pelunasan: 'angsur', jumlah_cicilan: 4, siklus_angsuran: 'mingguan' }), 1, '4 minggu = 1 bulan');
eq(tenorBulan({ jenis_pelunasan: 'angsur', jumlah_cicilan: 8, siklus_angsuran: 'mingguan' }), 2, '8 minggu = 2 bulan');

// Pembayaran: bunga jatuh tempo.
const loan = { jumlah: 1000000, sisa: 1000000, jenis_pelunasan: 'angsur', jumlah_cicilan: 5, bunga_total: 50000, bunga_terbayar: 0 };
eq(bungaJatuhTempo(loan, 200000), 10000, 'angsuran 1');
eq(bungaJatuhTempo(loan, 140000), 10000, 'bayar sebagian: bunga bulan itu tetap dulu');
eq(bungaJatuhTempo({ ...loan, sisa: 860000, bunga_terbayar: 10000 }, 60000), 0, 'kekurangan pokok: bunga sudah lunas');
eq(bungaJatuhTempo({ ...loan, sisa: 800000, bunga_terbayar: 10000 }, 200000), 10000, 'angsuran 2');
eq(bungaJatuhTempo({ ...loan, sisa: 800000, bunga_terbayar: 10000 }, 400000), 20000, 'bayar 2 angsuran sekaligus');
eq(bungaJatuhTempo({ ...loan, sisa: 800000, bunga_terbayar: 10000 }, 800000), 40000, 'lunas cepat: sisa bunga penuh');
eq(bungaJatuhTempo({ ...loan, sisa: 0, bunga_terbayar: 50000 }, 0), 0, 'sudah lunas');
eq(bungaJatuhTempo({ ...loan, jenis_pelunasan: 'sekaligus', jumlah_cicilan: 1 }, 300000), 50000, 'sekaligus: bunga di pembayaran pertama');

// Simulasi 5 angsuran: total bunga tepat 50.000.
let l = { ...loan };
let totalB = 0;
for (let i = 0; i < 5; i++) {
  const b = bungaJatuhTempo(l, 200000);
  totalB += b;
  l = { ...l, sisa: l.sisa - 200000, bunga_terbayar: l.bunga_terbayar + b };
}
eq([totalB, l.sisa, sisaBunga(l)], [50000, 0, 0], 'simulasi lunas tepat');

// Edit sebelum cair memakai % yang terkunci.
eq(bungaUntukEdit({ bunga_total: 50000, bunga_persen: 1 }, { ...d1, jumlah: 2000000 }), { bunga_per_bulan: 20000, bunga_total: 100000, bunga_terbayar: 0 }, 'edit pakai % terkunci');
eq(bungaUntukEdit({}, d1), {}, 'edit pinjaman tanpa bunga');

eq(setaraSisaPinjaman(1, 12), 1.85, 'setara sisa pinjaman');

console.log(`test-bunga-pinjaman: ${passed} lulus`);
