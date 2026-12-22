// Tes hitungan Keuangan Pribadi (src/lib/keuanganPribadi.js). Tanpa jaringan.
import assert from 'node:assert/strict';
import {
  displayCategory, categoryIcon, resolveBudget, communityEntries, monthEntries,
  summarizeMonth, groupByDay, addMonths, dayLabel, IURAN_CATEGORY, TABUNGAN_CATEGORY,
  EXPENSE_CATEGORIES, iuranLabel, customCategories, normalizeNewCategory, isBuiltInCategory, replaceCategory,
  hasPfData, isPfActive, readPfActive, readFabPref,
} from '../src/lib/keuanganPribadi.js';

let passed = 0;
const eq = (a, b, msg) => { assert.deepEqual(a, b, msg); passed++; };

// Kategori: 12 chip pengeluaran, Tabunganku ada, Lainnya paling akhir.
eq(EXPENSE_CATEGORIES.length, 12, '12 chip pengeluaran');
eq(EXPENSE_CATEGORIES[EXPENSE_CATEGORIES.length - 1].id, 'Lainnya', 'Lainnya terakhir');
eq(EXPENSE_CATEGORIES.some(c => c.id === 'Tabunganku'), true, 'chip Tabunganku');

// Pemetaan kategori lama
eq(displayCategory('expense', 'Jajan'), 'Makan', 'Jajan -> Makan');
eq(displayCategory('expense', 'Ngopi'), 'Makan', 'Ngopi -> Makan');
eq(displayCategory('expense', 'Parkir'), 'Transport', 'Parkir -> Transport');
eq(displayCategory('expense', 'Belanja rumah'), 'Belanja', 'Belanja rumah');
eq(displayCategory('expense', 'Cicilan'), 'Tagihan', 'Cicilan -> Tagihan');
eq(displayCategory('expense', 'Pendidikan'), 'Anak & sekolah', 'Pendidikan');
eq(displayCategory('expense', 'Sosial/sedekah'), 'Sosial', 'Sosial');
eq(displayCategory('expense', 'Tabungan'), 'Tabunganku', 'Tabungan lama -> Tabunganku');
eq(displayCategory('expense', 'Rokok'), 'Rokok', 'Rokok tampil apa adanya');
eq(displayCategory('expense', 'Entah apa'), 'Entah apa', 'nama sendiri tampil apa adanya');
eq(displayCategory('expense', ''), 'Lainnya', 'kosong -> Lainnya');
eq(displayCategory('expense', 'Kesehatan'), 'Kesehatan', 'Kesehatan kini chip sendiri');
eq(displayCategory('expense', 'Hiburan'), 'Hiburan', 'Hiburan kini chip sendiri');
eq(displayCategory('expense', 'Makan'), 'Makan', 'kategori baru tetap');
eq(displayCategory('income', 'Bonus'), 'Gaji', 'Bonus -> Gaji');
eq(displayCategory('income', 'Hasil jualan'), 'Usaha', 'Hasil jualan -> Usaha');
eq(displayCategory('income', 'Bantuan keluarga'), 'Lainnya', 'Bantuan keluarga');
eq(displayCategory('expense', IURAN_CATEGORY), IURAN_CATEGORY, 'kategori iuran');
eq(typeof categoryIcon('expense', 'Ngopi'), 'string', 'ikon ada');

// Bulan
eq(addMonths('2026-12', 1), '2027-01', 'tambah bulan lewat tahun');
eq(addMonths('2026-01', -1), '2025-12', 'kurang bulan lewat tahun');
eq(dayLabel('2026-12-21', '2026-12-21'), 'Hari ini', 'hari ini');
eq(dayLabel('2026-12-20', '2026-12-21'), 'Kemarin', 'kemarin');
eq(dayLabel('2026-12-31', '2027-01-01'), 'Kemarin', 'kemarin lintas tahun');
eq(dayLabel('2026-12-05', '2026-12-21'), '5 Des', 'tanggal lain');

// Anggaran terbawa
const targets = {
  '2026-10': { targetExpense: 2500000, openingExpense: 300000 },
  '2026-11': { targetExpense: 0 },
  '2026-12': { targetExpense: 3000000, openingExpense: 0 },
};
eq(resolveBudget(targets, '2026-12'), { amount: 3000000, carried: false, fromMonth: '2026-12', openingExpense: 0 }, 'anggaran sendiri');
eq(resolveBudget(targets, '2026-11'), { amount: 2500000, carried: true, fromMonth: '2026-10', openingExpense: 0 }, 'terbawa dari Okt, opening tidak ikut');
eq(resolveBudget(targets, '2027-02'), { amount: 3000000, carried: true, fromMonth: '2026-12', openingExpense: 0 }, 'terbawa ke bulan depan');
eq(resolveBudget(targets, '2026-10').openingExpense, 300000, 'opening lama di bulannya');
eq(resolveBudget({}, '2026-12').amount, 0, 'tanpa anggaran');
eq(resolveBudget(undefined, '2026-12').amount, 0, 'target undefined');

// Data komunitas (hanya baca)
const jenisIuran = [{ id: 'j1', nama: 'Kas RT', fund_id: 'KAS' }, { id: 'j2', nama: 'Sampah', fund_id: 'SAMPAH' }];
const txns = [
  { id: 't1', jenis_txn: 'IURAN', jenis: 'MASUK', dana: 'KAS', warga_id: 'W1', jumlah: 50000, tanggal: '2026-12-20', bulan: '2026-12' },
  { id: 't2', jenis_txn: 'IURAN', jenis: 'MASUK', dana: 'SAMPAH', warga_id: 'W1', jumlah: 20000, tanggal: '2026-11-30', bulan: '2026-12' },
  { id: 't3', jenis_txn: 'IURAN', jenis: 'MASUK', dana: 'KAS', warga_id: 'W2', jumlah: 50000, tanggal: '2026-12-20', bulan: '2026-12' },
  { id: 't4', jenis_txn: 'SIMPANAN', jenis: 'MASUK', dana: 'SP', warga_id: 'W1', jumlah: 100000, tanggal: '2026-12-10' },
  { id: 't5', jenis_txn: 'PENARIKAN', jenis: 'KELUAR', dana: 'SP', warga_id: 'W1', jumlah: 40000, tanggal: '2026-12-11' },
  { id: 't6', jenis_txn: 'PENGELUARAN', jenis: 'KELUAR', dana: 'KAS', warga_id: 'W1', jumlah: 999, tanggal: '2026-12-12' },
  { id: 't7', jenis_txn: 'IURAN', jenis: 'MASUK', dana: 'KAS', warga_id: 'W1', jumlah: 0, tanggal: '2026-12-12' },
  { id: 't8', jenis_txn: 'SIMPANAN', jenis: 'MASUK', dana: 'SP', warga_id: 'W1', jumlah: 25000, tanggal: '2026-12-14', jenis_simpanan: 'keluarga' },
];
const snapshot = JSON.stringify(txns);
const auto = communityEntries({ txns, wargaId: 'W1', jenisIuran });
eq(auto.map(a => a.id).sort(), ['auto_t1', 'auto_t2', 'auto_t4', 'auto_t8'], 'hanya iuran & setoran milik W1, nominal > 0');
eq(auto.find(a => a.id === 'auto_t1').category, IURAN_CATEGORY, 'iuran berkategori Iuran komunitas');
eq(auto.find(a => a.id === 'auto_t1').note.startsWith('Iuran Kas RT'), true, 'nama jenis iuran');
eq(auto.find(a => a.id === 'auto_t2').date, '2026-11-30', 'iuran ditanggal menurut tanggal bayar');
eq(auto.find(a => a.id === 'auto_t4').category, TABUNGAN_CATEGORY, 'setoran -> Tabunganku');
eq(auto.every(a => a.auto === true && a.type === 'expense'), true, 'semua otomatis & keluar');
eq(JSON.stringify(txns), snapshot, 'txns komunitas tidak diubah');
eq(communityEntries({ txns, wargaId: '', jenisIuran }), [], 'tanpa warga -> kosong');

// Ringkasan Desember: hari ini 21 Des
const manual = [
  { id: 'm1', type: 'expense', date: '2026-12-21', amount: 28000, category: 'Makan' },
  { id: 'm2', type: 'expense', date: '2026-12-21', amount: 35000, category: 'Transportasi' },
  { id: 'm3', type: 'income', date: '2026-12-01', amount: 4500000, category: 'Gaji' },
  { id: 'm4', type: 'expense', date: '2026-12-05', amount: 500000, category: 'Tabungan' },
  { id: 'm5', type: 'expense', date: '2026-11-15', amount: 70000, category: 'Makan' },
];
const today = '2026-12-21';
const desAll = monthEntries({ manual, auto, includeAuto: true, month: '2026-12' });
eq(desAll.length, 7, 'Des: 4 manual + 3 otomatis');
const desManual = monthEntries({ manual, auto, includeAuto: false, month: '2026-12' });
eq(desManual.length, 4, 'saklar mati: otomatis tidak ikut');

const s = summarizeMonth({ entries: desAll, budget: resolveBudget(targets, '2026-12'), month: '2026-12', today });
const keluarDes = 28000 + 35000 + 500000 + 50000 + 100000 + 25000;
eq(s.keluar, keluarDes, 'keluar termasuk iuran & tabungan');
eq(s.masuk, 4500000, 'masuk');
eq(s.tabungan, 500000 + 100000 + 25000, 'tabunganku manual + komunitas');
eq(s.sisa, 3000000 - keluarDes, 'sisa anggaran (tabungan mengurangi sisa)');
eq(s.sisaHari, 11, 'sisa hari 21..31');
eq(s.perHari, Math.floor((3000000 - keluarDes) / 11 / 1000) * 1000, 'batas per hari dibulatkan ke bawah per seribu');
eq(s.status, 'aman', 'status aman');

const sOff = summarizeMonth({ entries: desManual, budget: resolveBudget(targets, '2026-12'), month: '2026-12', today });
eq(sOff.keluar, 28000 + 35000 + 500000, 'saklar mati: iuran & setoran tidak dihitung');

// Lewat anggaran
const sLewat = summarizeMonth({ entries: desAll, budget: { amount: 500000 }, month: '2026-12', today });
eq(sLewat.status, 'lewat', 'lewat anggaran');
eq(sLewat.perHari, 0, 'per hari 0 saat lewat');
eq(sLewat.persen, 100, 'bar maksimal 100');

// Akhir bulan: sisa hari 1
eq(summarizeMonth({ entries: [], budget: { amount: 310000 }, month: '2026-12', today: '2026-12-31' }).perHari, 310000, 'hari terakhir');
eq(summarizeMonth({ entries: [], budget: { amount: 310000 }, month: '2026-12', today: '2026-12-01' }).perHari, 10000, 'hari pertama');
eq(summarizeMonth({ entries: [], budget: { amount: 100 }, month: '2026-11', today }).status, 'kosong', 'bulan lalu tanpa catatan: tidak bilang hemat');

// Bulan lalu
eq(summarizeMonth({ entries: [{ type: 'expense', amount: 50, category: 'Makan', date: '2026-11-02' }], budget: { amount: 100 }, month: '2026-11', today }).status, 'hemat_selesai', 'bulan lalu hemat');
eq(summarizeMonth({ entries: [{ type: 'expense', amount: 200, category: 'Makan', date: '2026-11-02' }], budget: { amount: 100 }, month: '2026-11', today }).status, 'lewat_selesai', 'bulan lalu lewat');

// Tanpa anggaran
const sTanpa = summarizeMonth({ entries: desAll, budget: { amount: 0 }, month: '2026-12', today });
eq(sTanpa.status, 'tanpa', 'tanpa anggaran');
eq(sTanpa.keluar, keluarDes, 'tanpa anggaran tetap hitung keluar');

// Opening lama
const sOpen = summarizeMonth({ entries: [], budget: { amount: 2500000, openingExpense: 300000 }, month: '2026-10', today });
eq(sOpen.keluar, 300000, 'opening lama dihitung keluar');
eq(sOpen.kategori[0].category, 'Sebelum dicatat', 'opening tampil di ringkasan');

// Top 5 + sisanya
const many = ['Makan', 'Transport', 'Belanja', 'Tagihan', 'Anak & sekolah', 'Sosial', 'Lainnya']
  .map((c, i) => ({ type: 'expense', category: c, amount: (10 - i) * 1000, date: '2026-12-02' }));
const sMany = summarizeMonth({ entries: many, budget: { amount: 0 }, month: '2026-12', today });
eq(sMany.kategori.length, 6, '5 teratas + 1 baris gabungan');
eq(sMany.kategori[0].category, 'Makan', 'urut terbesar');
eq(sMany.kategori[5], { category: '2 kategori lain', amount: 5000 + 4000, rest: true }, 'gabungan sisanya');

// Kategori lama tergabung di ringkasan
const sDes = summarizeMonth({ entries: desAll, budget: { amount: 0 }, month: '2026-12', today });
eq(sDes.kategori.find(k => k.category === 'Tabunganku').amount, 625000, 'Tabungan lama + setoran -> Tabunganku');
eq(sDes.kategori.find(k => k.category === 'Transport').amount, 35000, 'Transportasi lama -> Transport');

// Per hari
const groups = groupByDay(desAll, today);
eq(groups[0].label, 'Hari ini', 'grup pertama hari ini');
eq(groups[0].keluar, 63000, 'total hari ini');
eq(groups[1].label, 'Kemarin', 'grup kedua kemarin');
eq(groups.map(g => g.date), [...groups.map(g => g.date)].sort().reverse(), 'urut terbaru dulu');

// Nama iuran tidak dobel
eq(iuranLabel('Iuran RW'), 'Iuran RW', 'tidak jadi Iuran Iuran RW');
eq(iuranLabel('iuran kebersihan'), 'iuran kebersihan', 'huruf kecil juga');
eq(iuranLabel('Kas'), 'Iuran Kas', 'nama biasa diberi Iuran');
eq(iuranLabel('Iuranku'), 'Iuran Iuranku', 'bukan kata Iuran utuh');
eq(iuranLabel(''), 'Iuran', 'kosong');

// Kategori buatan sendiri
eq(categoryIcon('expense', 'Kucing'), '🏷️', 'ikon kategori sendiri');
eq(categoryIcon('expense', 'Kesehatan'), '💊', 'ikon Kesehatan');
eq(normalizeNewCategory('expense', '  cicilan   motor  '), 'cicilan motor', 'spasi dirapikan');
eq(normalizeNewCategory('expense', 'makan'), 'Makan', 'sama dengan chip bawaan -> chip itu');
eq(normalizeNewCategory('expense', 'Jajan'), 'Makan', 'nama lama -> chip barunya');
eq(normalizeNewCategory('expense', 'x'.repeat(40)).length, 20, 'maks 20 huruf');
eq(normalizeNewCategory('expense', '   '), '', 'kosong ditolak');
eq(isBuiltInCategory('expense', 'Bensin'), true, 'Bensin bawaan');
eq(isBuiltInCategory('expense', 'Kucing'), false, 'Kucing bukan bawaan');
eq(customCategories('expense', ['Kucing', 'Makan', 'Kucing'], [
  { type: 'expense', category: 'Rokok' },
  { type: 'expense', category: 'Jajan' },
  { type: 'income', category: 'Arisan menang' },
  { type: 'expense', category: 'Kucing' },
]), ['Kucing', 'Rokok'], 'daftar sendiri + dari catatan, tanpa bawaan/lama/dobel');
eq(customCategories('income', [], [{ type: 'income', category: 'Arisan menang' }, { type: 'income', category: 'Bonus' }]), ['Arisan menang'], 'pemasukan sendiri');
const sCustom = summarizeMonth({ entries: [
  { type: 'expense', category: 'Kucing', amount: 30000, date: '2026-12-02' },
  { type: 'expense', category: 'Kucing', amount: 20000, date: '2026-12-03' },
], budget: { amount: 0 }, month: '2026-12', today });
eq(sCustom.kategori[0], { category: 'Kucing', amount: 50000 }, 'kategori sendiri di ringkasan');

// Anggaran dikosongkan
const tgt = {
  '2026-10': { targetExpense: 3000000 },
  '2026-11': { targetExpense: 0, source: 'cleared' },
  '2027-01': { targetExpense: 2000000 },
};
eq(resolveBudget(tgt, '2026-10').amount, 3000000, 'Okt punya anggaran');
eq(resolveBudget(tgt, '2026-11'), { amount: 0, carried: false, fromMonth: null, openingExpense: 0 }, 'Nov dikosongkan');
eq(resolveBudget(tgt, '2026-12').amount, 0, 'Des ikut kosong (tidak terbawa dari Okt)');
eq(resolveBudget(tgt, '2027-01').amount, 2000000, 'Jan diisi lagi');
eq(resolveBudget(tgt, '2027-02'), { amount: 2000000, carried: true, fromMonth: '2027-01', openingExpense: 0 }, 'Feb terbawa dari Jan');
eq(resolveBudget({ '2026-10': { targetExpense: 3000000 }, '2026-11': { targetExpense: 0 } }, '2026-12').amount, 3000000, 'nol lama (bukan dikosongkan) tetap dilewati');
eq(resolveBudget({ '2026-12': { targetExpense: 0, source: 'cleared', openingExpense: 50000 } }, '2026-12').openingExpense, 50000, 'opening tetap saat dikosongkan');

// Ubah nama / hapus kategori sendiri (catatan pribadi saja)
const catTx = [
  { id: 'a', type: 'expense', category: 'Rokok', amount: 1 },
  { id: 'b', type: 'expense', category: 'Makan', amount: 2 },
  { id: 'c', type: 'income', category: 'Rokok', amount: 3 },
  { id: 'd', type: 'expense', category: 'Rokok', amount: 4 },
];
const ren = replaceCategory(catTx, 'expense', 'Rokok', 'Kopi & rokok', 'T');
eq(ren.changed.map(t => t.id), ['a', 'd'], 'hanya pengeluaran berkategori Rokok');
eq(ren.transactions.find(t => t.id === 'a'), { id: 'a', type: 'expense', category: 'Kopi & rokok', amount: 1, updatedAt: 'T' }, 'nama baru + updatedAt');
eq(ren.transactions.find(t => t.id === 'c').category, 'Rokok', 'pemasukan tidak ikut');
eq(ren.transactions.find(t => t.id === 'b'), catTx[1], 'kategori lain tidak berubah');
eq(catTx[0].category, 'Rokok', 'daftar asli tidak dimutasi');
eq(replaceCategory(catTx, 'expense', 'Rokok', 'Lainnya').changed.length, 2, 'hapus → pindah ke Lainnya');

// Aktivasi Danaku & tombol di Home
eq(hasPfData({}), false, 'kosong belum aktif');
eq(hasPfData({ transactions: [{ id: 1 }] }), true, 'punya catatan → aktif');
eq(hasPfData({ monthlyTargets: { '2026-12': { targetExpense: 1 } } }), true, 'punya anggaran → aktif');
eq(hasPfData({ monthlyTargets: { '2026-12': { targetExpense: 0, source: 'cleared' } } }), true, 'anggaran dikosongkan tetap aktif');
eq(hasPfData({ monthlyTargets: { '2026-12': { targetExpense: 0 } } }), false, 'target nol lama bukan tanda aktif');
eq(hasPfData({ setup: { currentMonth: '2026-11' } }), true, 'setup lama → aktif');
eq(isPfActive({ flag: '1', data: {} }), true, 'sudah tekan Mulai pakai');
eq(isPfActive({ flag: null, data: {} }), false, 'belum');
eq(readPfActive('0812'), false, 'tanpa localStorage aman');
eq(readFabPref('0812'), true, 'tombol Home bawaan tampil');
const mem = new Map();
globalThis.localStorage = { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)) };
mem.set('dw_personal_finance_0812', JSON.stringify({ transactions: [{ id: 'x' }] }));
eq(readPfActive('0812'), true, 'data HP lama → aktif');
eq(readPfActive('0899'), false, 'orang lain belum');
mem.set('dw_pf_aktif_0899', '1');
eq(readPfActive('0899'), true, 'flag aktif');
mem.set('dw_pf_fab_0899', '0');
eq(readFabPref('0899'), false, 'tombol Home dimatikan');
eq(readPfActive(''), false, 'tanpa pemilik');
delete globalThis.localStorage;

console.log(`test-keuangan-pribadi: ${passed} cek lolos`);
