// Simpan pinjam dari buku lama: sisa pinjaman, biaya admin, bunga, dan pencocokan uang yang tidak dobel.
import assert from 'node:assert/strict';
import { createServer } from 'vite';
import { belumAdaTabungan, daftarPeriksaSp, jumlahCatatanLama, ringkasSpLama, selisihSpLama, sisaBungaHitung, statusSpLama, susunPinjamanLama } from '../src/lib/pinjamanLama.js';
import { bungaJatuhTempo, sisaBunga } from '../src/lib/bungaPinjaman.js';
import { getStatusKunci } from '../src/lib/kunciPinjaman.js';

const dasar = { warga_id: 'w1', tanggal: '2026-10-15', jumlah: '6000000', sudah_bayar: '2000000', cicilan: '6', admin: 'tidak', bunga: 'tidak' };
const susun = f => susunPinjamanLama({ ...dasar, ...f });
const bayarHabis = awal => {
  let l = { ...awal }; const tagihan = [];
  while (l.sisa > 0) {
    const pokok = Math.min(l.sisa, l.jumlah / l.jumlah_cicilan), b = bungaJatuhTempo(l, pokok);
    tagihan.push(b); l = { ...l, sisa: l.sisa - pokok, bunga_terbayar: (l.bunga_terbayar || 0) + b };
  }
  assert.equal(sisaBunga(l), 0, 'bunga habis bersama pokok');
  return tagihan;
};

// Tanpa biaya: hanya sisa pokok, tidak ada yang ditagih lagi.
let b = susun({}).baris;
assert.deepEqual([b.sisa, b.status, b.admin_fee, b.admin_fee_lunas, b.bunga_total], [4000000, 'AKTIF', 0, true, undefined]);
assert.doesNotMatch(`${b.tujuan} ${b.keterangan}`, /pinjaman sebelum sistem|migrasi pinjaman awal/i, 'penanda lama membuat jasa admin dihitung ulang');
// Biaya admin: ada atau tidak, lalu sudah atau belum.
assert.match(susun({ admin: 'ada' }).error, /sudah dibayar atau belum/);
assert.equal(susun({ admin: 'ada', admin_status: 'sudah' }).baris.admin_fee_lunas, true);
assert.match(susun({ admin: 'ada', admin_status: 'belum' }).error, /biaya admin/);
b = susun({ admin: 'ada', admin_status: 'belum', admin_jumlah: '50000' }).baris;
assert.deepEqual([b.admin_fee, b.admin_fee_lunas], [50000, false]);
// Bunga: contoh yang disetujui bos, sisa 240.000, tagihan berikutnya 60.000.
const bunga = { bunga: 'ada', bunga_bulan: '60000', bunga_sudah: '120000' };
assert.equal(sisaBungaHitung({ ...dasar, ...bunga }), 240000);
b = susun(bunga).baris;
assert.deepEqual([b.bunga_total, b.bunga_terbayar, b.bunga_persen], [360000, 120000, 1]);
assert.deepEqual(bayarHabis(b), [60000, 60000, 60000, 60000]);
// Sisa bunga diganti admin: yang ditagih tepat angka admin, dibagi rata.
for (const [isi, tagihan] of [['150000', [37500, 37500, 37500, 37500]], ['300000', [75000, 75000, 75000, 75000]], ['0', [0, 0, 0, 0]], ['100001', [25001, 25001, 25001, 24998]]]) {
  const hasil = bayarHabis(susun({ ...bunga, bunga_sisa: isi }).baris);
  assert.equal(hasil.reduce((n, x) => n + x, 0), Number(isi));
  assert.deepEqual([...hasil].sort(), [...tagihan].sort());
}
// Bunga yang menunggak satu bulan ikut di tagihan pertama.
assert.deepEqual(bayarHabis(susun({ ...bunga, bunga_sudah: '60000' }).baris), [120000, 60000, 60000, 60000]);
// Isian yang salah ditolak.
assert.match(susun({ sudah_bayar: '7000000' }).error, /melebihi/);
assert.match(susun({ ...bunga, cicilan: '' }).error, /lama cicilan/);
assert.match(susun({ sudah_bayar: '6000000', ...bunga }).error, /sudah lunas/);
assert.equal(susun({ sudah_bayar: '6000000' }).baris.status, 'LUNAS');
// Yang sudah dibayar di buku lama tidak terbaca telat.
const l = { id: 'L', ...susun({}).baris, warga_id: 'w1', tanggal: '2026-10-15', tanggal_dicairkan: '2026-10-15' };
assert.equal(getStatusKunci({ loans: [l], settings: { kunci_pinjaman_telat: true }, wargaId: 'w1', today: '2026-12-31' }).kali, 0);

// Contoh pencocokan: tabungan 10 jt, dipinjam 6 jt, uang ada 5 jt -> saldo awal 1 jt.
const txns = [{ jenis_txn: 'SIMPANAN', dana: 'SP', warga_id: 'a', jumlah: 7e6 }, { jenis_txn: 'SIMPANAN', dana: 'SP', warga_id: 'b', jumlah: 3e6 }];
const r = ringkasSpLama({ txns, loans: [{ warga_id: 'a', status: 'AKTIF', sisa: 6e6 }, { warga_id: 'b', status: 'LUNAS', sisa: 0 }], saldo: 10e6, piutang: 6e6 });
assert.deepEqual([r.penabung, r.tabungan, r.peminjam, r.dipinjam, r.menurut, r.saldoAwal], [2, 10e6, 1, 6e6, 4e6, false]);
assert.deepEqual([5e6, 4e6, 3e6].map(x => selisihSpLama(r, x)), [1e6, 0, -1e6]);

// Langkah hitung uang baru terbuka setelah tabungan dan pinjaman sama-sama dinyatakan selesai.
assert.deepEqual([{}, { spTabungan: true }, { spPinjaman: true }, { spTabungan: true, spPinjaman: true }].map(f => statusSpLama(f)), ['belum', 'belum', 'belum', 'siap']);
const hitungan = { spCocok: true, spLama: 3 };
assert.deepEqual([3, 4, 2].map(lama => statusSpLama(hitungan, { lama })), ['beres', 'terlewat', 'beres']);
assert.equal(statusSpLama({}, { saldoAwal: true, lama: 9 }), 'beres', 'yang sudah dicocokkan dengan versi sebelumnya tidak diminta lagi');
assert.equal(jumlahCatatanLama([{ jenis_txn: 'SIMPANAN', metadata: { buku_lama: true } }, { jenis_txn: 'SIMPANAN' }], [{ keterangan: 'Dari buku lama. x' }, { keterangan: 'Usaha' }]), 2);
assert.deepEqual(belumAdaTabungan([{ id: 'a', nama: 'A' }, { id: 'z', nama: 'Z' }, { id: 'c', nama: 'C' }, { id: 'n', nama: 'N', aktif: false }, { id: 'p', nama: 'P', status: 'pending_join' }], txns), ['C', 'Z']);
assert.deepEqual(belumAdaTabungan([{ id: 'z', nama: 'Z' }, { id: 'c', nama: 'C' }], txns, ['z']), ['C'], 'yang diisi 0 tidak ditanyakan lagi');

// Layar pengecekan: nama dan jumlah yang sudah, serta yang belum.
{
  const wargaList = [{ id: 'a', nama: 'Ani' }, { id: 'b', nama: 'Budi' }, { id: 'c', nama: 'Cici' }, { id: 'p', nama: 'P', status: 'pending' }];
  const t = [{ jenis_txn: 'SIMPANAN', dana: 'SP', warga_id: 'b', jumlah: 100 }, { jenis_txn: 'SIMPANAN', dana: 'SP', warga_id: 'b', jumlah: 50 }];
  const l = [{ warga_id: 'a', status: 'AKTIF', sisa: 70 }, { warga_id: 'c', status: 'LUNAS', sisa: 0 }];
  const ringkas = x => [x.sudah.map(s => `${s.nama}:${s.jumlah}`), x.belum, x.total];
  assert.deepEqual(ringkas(daftarPeriksaSp('tabungan', { wargaList, txns: t, loans: l, nol: ['a'] })), [['Ani:0', 'Budi:150'], ['Cici'], 150]);
  assert.deepEqual(ringkas(daftarPeriksaSp('pinjaman', { wargaList, txns: t, loans: l, nol: ['a'] })), [['Ani:70'], ['Budi', 'Cici'], 70]);
}

// Penyimpanan: kunci per warga, tidak menambah tunai/bank, dan hanya sekali.
const T = globalThis.T = { kirim: [], saldo: [], tempat: [], refresh: true, kas: { ok: true, siap: true, tunai: 1e6, bank: 0 } };
const toko = T.toko = {
  activeCommunityId: 'A', settings: { kas_tunai_aktif: true }, txns, loans: [{ warga_id: 'a', status: 'AKTIF', sisa: 6e6 }],
  getFin: () => { const sp = 10e6 + T.saldo.reduce((n, x) => n + (x.direction === 'KELUAR' ? -x.amount : x.amount), 0) + (T.telat || 0); return { funds: [{ id: 'SP', saldo: sp }], piutangByFund: { SP: 6e6 }, totalKas: sp + 1e6 }; },
  refreshCommunityFromCloud: async () => ({ success: T.refresh }),
};
const ganti = { appStore: 'export default { getState: () => globalThis.T.toko };',
  financialLedgerRpc: 'export const postBalanceTransaction = async x => { if (globalThis.T.putus) throw new Error("x"); globalThis.T.saldo.push(x); globalThis.T.toko.txns = [...globalThis.T.toko.txns, { jenis_txn: "SALDO_AWAL", dana: "SP", jumlah: x.amount }]; };',
  financialTransactionRpc: 'export const postFinancialTransaction = async x => { const d = globalThis.T.kirim.some(k => k.requestId === x.requestId); globalThis.T.kirim.push(x); return { success: true, duplicate: d }; };',
  tempatUangAwal: 'export const simpanTempatUang = async (t, x) => { globalThis.T.tempat.push(x); return { ok: true }; };',
  kasTunai: 'export const isKasTunaiAktif = s => s?.kas_tunai_aktif === true; export const lihatKas = async () => globalThis.T.kas; export const ringkasKas = (f, d) => ({ selisih: d.tunai + d.bank - (f.totalKas - f.activeLoans.reduce((n, l) => n + l.sisa, 0)) });' };
const vite = await createServer({
  configFile: false, cacheDir: 'node_modules/.vite-test-pinjaman-lama', optimizeDeps: { noDiscovery: true, include: [] },
  server: { middlewareMode: true }, appType: 'custom', logLevel: 'error', css: { postcss: { plugins: [] } },
  plugins: [{ name: 'tiruan', enforce: 'pre',
    resolveId: id => { const k = Object.keys(ganti).find(x => id.endsWith(`/${x}`)); return k ? `\0t:${k}` : null; },
    load: id => (id.startsWith('\0t:') ? ganti[id.slice(3)] : null) }],
});
try {
  const { cocokkanSpLama, simpanTabunganLama } = await vite.ssrLoadModule('/src/lib/simpanSpLama.js');
  const tab = { warga_id: 'c', jumlah: 5, tanggal: '2026-12-31', user: { id: 'u' } };
  assert.ok((await simpanTabunganLama('A', tab)).ok);
  assert.equal((await simpanTabunganLama('A', tab)).ok, false, 'warga yang sama ditolak');
  assert.equal(T.kirim[0].metadata.kas_tempat, 'sudah');

  const isi = { ada: 5e6, menurut: 4e6, tempat: { tunai: 2e6, bank: 3e6 }, tanggal: '2026-12-31', id: 'i', user: {} };
  assert.equal((await cocokkanSpLama('A', { ...isi, menurut: 1 })).ok, false, 'angka yang dilihat sudah berubah');
  assert.equal((await cocokkanSpLama('A', { ...isi, ada: 3e6 })).ok, false, 'uang kurang tidak disimpan');
  T.refresh = false; assert.equal((await cocokkanSpLama('A', isi)).ok, false, 'tanpa data terbaru tidak disimpan'); T.refresh = true;
  T.putus = true; assert.equal((await cocokkanSpLama('A', isi)).ok, false); T.putus = false;
  assert.deepEqual([T.saldo, T.tempat], [[], []]);
  assert.deepEqual(await cocokkanSpLama('A', isi), { ok: true });
  assert.deepEqual([T.saldo.map(x => x.amount), T.tempat.map(x => [x.tunai, x.bank, x.tambah])], [[1e6], [[2e6, 3e6, true]]]);
  assert.equal((await cocokkanSpLama('A', { ...isi, menurut: 5e6 })).ok, false, 'sekali saja');
  assert.equal(T.saldo.length, 1);
  // Tabungan 100 ribu terlewat lalu dicatat: catatan kelebihan, hitung ulang menguranginya tanpa menyentuh tunai dan bank.
  T.telat = 100000;
  assert.equal((await cocokkanSpLama('A', { ...isi, menurut: 5100000 })).ok, false, 'tanpa hitung ulang tetap ditolak');
  assert.deepEqual(await cocokkanSpLama('A', { ...isi, menurut: 5100000, tempat: null, ulang: true, id: 'j' }), { ok: true });
  assert.deepEqual([T.saldo[1].transactionType, T.saldo[1].direction, T.saldo[1].amount, T.saldo[1].fundId, T.tempat.length], ['PENYESUAIAN_REKONSILIASI', 'KELUAR', 100000, 'SP', 1]);
  assert.deepEqual(await cocokkanSpLama('A', { ...isi, tempat: null, menurut: 5e6, ulang: true, id: 'k' }), { ok: true });
  assert.equal(T.saldo.length, 2, 'sudah cocok: tidak ada yang dicatat');
  T.telat = 0;
  // Uangnya ternyata sudah disebut tempatnya: tidak ditambahkan dua kali.
  toko.txns = txns; T.saldo = []; T.kas = { ok: true, siap: true, tunai: 3e6, bank: 3e6 };
  assert.match((await cocokkanSpLama('A', isi)).pesan, /Kas & Bank/);
  assert.equal(T.tempat.length, 1);
  console.log('OK test-pinjaman-lama');
} finally { await vite.close(); }
