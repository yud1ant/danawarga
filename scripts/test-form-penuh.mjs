// Formulir satu layar penuh (pinjaman dan penarikan): Tunai/Transfer tidak terpilih sendiri, syarat dan batas lama tetap ada.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createElement as h } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createServer } from 'vite';

const isiSimpan = new Map();
globalThis.localStorage = { getItem: k => isiSimpan.get(k) ?? null, setItem: (k, v) => isiSimpan.set(k, String(v)), removeItem: k => isiSimpan.delete(k) };
const baca = f => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
const vite = await createServer({ configFile: false, logLevel: 'error', server: { middlewareMode: true, hmr: false, ws: false }, appType: 'custom', esbuild: { jsx: 'automatic' } });
try {
  const muat = async f => (await vite.ssrLoadModule(`/src/components/${f}.jsx`)).default;
  const [Atas, Pinjam, Tarik] = [await muat('AjukanAtasNama'), await muat('PinjamanForm'), await muat('TarikSimpananForm')];
  const { fmt } = await vite.ssrLoadModule('/src/utils.js');
  const r = (C, p) => renderToStaticMarkup(h(C, p));
  const ada = (s, ...t) => t.forEach(x => assert.ok(s.includes(x), x));
  const wargaList = [{ id: 'a', nama: 'Ahmad', alamat: 'Blok A' }, { id: 'b', nama: 'Budi', alamat: 'Blok B' }, { id: 'x', nama: 'Xena', aktif: false }];
  const setor = (w, n, j) => ({ warga_id: w, jenis_txn: 'SIMPANAN', jenis: 'MASUK', dana: 'SP', jumlah: n, jenis_simpanan: j });
  const txns = [setor('a', 900000), setor('x', 50000)], fin = { danaArsedia: 5000000, fundList: [{ id: 'SP', saldo: 5000000, efektif: 5000000 }], funds: [{ id: 'SP', saldo: 5000000, efektif: 5000000 }] };
  const dasar = { wargaList, txns, withdrawals: [], familyGroups: [], settings: {}, fin };

  // Pilih warga: langsung daftar, belum ada tombol kirim.
  const p = r(Atas, { ...dasar, jenis: 'pinjaman' });
  ada(p, 'Pinjaman atas nama warga', 'Cari nama warga', 'Ahmad', 'Budi', 'aria-label="Kembali"'); assert.doesNotMatch(p, /Xena|<footer/);
  const t = r(Atas, { ...dasar, jenis: 'penarikan' });
  ada(t, 'Penarikan atas nama warga', 'Ahmad', fmt(900000), 'Xena', 'nonaktif'); assert.doesNotMatch(t, /Budi/);
  ada(r(Atas, { ...dasar, txns: [], jenis: 'penarikan' }), 'Belum ada warga yang punya tabungan');

  // Tunai atau Transfer selalu dipilih sendiri, dan tombol utamanya mati sampai lengkap.
  const f = { user: wargaList[0], settings: { pinjaman_wajib_penjamin: false }, fin };
  for (const [s, judul] of [[r(Pinjam, { ...f, terapkanAturan: true }), 'Ajukan pinjaman'], [r(Tarik, { ...dasar, user: wargaList[0] }), 'Tarik simpanan']]) {
    ada(s, judul, '>Tunai<', '>Transfer<', 'Saldo belum berubah sampai dicairkan'); assert.doesNotMatch(s, /aria-pressed="true"|Nama bank/);
    assert.match(s, /class="hd-buat" disabled="">Lengkapi data/); assert.equal(s.match(/class="hd-buat"/g).length, 1);
  }
  const data = x => ({ jumlah: 500000, tujuan: 'Usaha', jenis_pelunasan: 'angsur', jumlah_cicilan: 5, tanggal: '2027-01-02', tgl_lunas: '2027-06-02', ...x });
  const s = r(Pinjam, { ...f, data: data({ metode: 'cash' }) }); ada(s, 'dihitung otomatis', '5 kali (5 bulan)'); assert.match(s, /aria-pressed="true">Tunai/); assert.match(s, /class="hd-buat">Periksa rincian/);
  const besar = r(Pinjam, { ...f, settings: { pinjaman_batas_cash: 100000 }, data: data({ jumlah: 4000000, metode: 'cash' }) });
  assert.match(besar, /disabled="">Tunai/); assert.doesNotMatch(besar, /aria-pressed="true">(Tunai|Transfer)/); ada(besar, 'wajib lewat Transfer');
  ada(r(Pinjam, { ...f, data: data({ jumlah: 9000000, metode: 'transfer' }) }), 'Dana tidak cukup', 'Nama bank', 'Nomor rekening');
  const proses = r(Tarik, { ...dasar, user: wargaList[0], withdrawals: [{ warga_id: 'a', status: 'PENDING', jumlah: 1000 }] }); ada(proses, 'sedang diproses');
  const keluarga = r(Tarik, { ...dasar, user: wargaList[0], familyGroups: [{ admin_id: 'a', anggota: [{ id: 'a' }, { id: 'b' }], goals: [{ id: 'g', nama: 'Kurban' }] }] });
  ada(keluarga, 'Tabungan keluarga', 'Kantong: Kurban', 'Ahmad (Anda)', 'Budi');

  for (const x of ['PinjamanForm', 'TarikSimpananForm']) assert.match(baca(`src/components/${x}.jsx`), /if \(!f\.metode\) return alert/);
  assert.match(baca('src/components/Modal.jsx'), /LAYAR_PENUH = new Set\(\['pinjaman_baru', 'pinjaman_edit', 'pinjaman_atas_nama', 'tarik_simpanan', 'tarik_atas_nama', 'pinjaman_detail', 'pinjaman_cairkan', 'bayar_transfer', 'pinjaman_awal', 'tabungan_lama',\s+'masuk_pilih', 'angsuran_pilih', 'lainlain', 'saldo_awal_admin', 'penyesuaian_saldo_admin', 'transfer_dana_admin', 'dana_masjid',\s+'warga_form', 'tempel_warga', 'lunas_sampai', 'ganti_password',\s+'arisan_participants', 'mulai_arisan', 'onboarding_arisan_lama', 'bukti_cair_arisan', 'pengingat_otomatis',\s+'onboarding_asal', 'onboarding_iuran', 'onboarding_kas', 'onboarding_sp', 'onboarding_sp_lama', 'onboarding_arisan', 'onboarding_pinjaman'\]\)/);

  // Cairkan: jumlah yang diserahkan sudah dikurangi biaya admin, cara penyerahan kosong, foto wajib.
  const [Cair, Detail, Bayar] = [await muat('CairkanPinjaman'), await muat('PinjamanDetail'), await muat('BayarTransferForm')];
  const loan = x => ({ id: 'L', warga_id: 'a', nama_peminjam: 'Ahmad', status: 'DISETUJUI', jumlah: 2000000, sisa: 2000000, tujuan: 'Usaha', metode: 'transfer', rek_bank: 'Bank Contoh', rek_nomor: '98765', rek_nama: 'Ahmad', tanggal: '2026-09-01', tgl_lunas: '2027-07-10', jenis_pelunasan: 'angsur', jumlah_cicilan: 10, ...x });
  const c = r(Cair, { loan: loan({ admin_fee: 50000, admin_fee_dipotong: true }), settings: { pinjaman_batas_cash: 9000000 } });
  ada(c, 'Serahkan ke Ahmad', fmt(1950000), 'Ahmad meminta Transfer', '98765', 'Foto bukti penyerahan', '>Lengkapi data<'); assert.doesNotMatch(c, /aria-pressed="true"/); assert.match(c, /class="hd-buat" disabled=""/);
  assert.match(r(Cair, { loan: loan(), settings: { pinjaman_batas_cash: 100000 } }), /disabled="">Tunai/);
  ada(r(Cair, { loan: loan(), settings: {}, memproses: true }), 'data-sibuk="true"', 'Memproses...');

  // Detail: satu tombol utama sesuai keadaan dan peran.
  const d = (x, p = {}) => r(Detail, { loan: loan(x), payments: [], settings: {}, ...p }), bos = { isAdmin: true, onOpenMultiPayment() {} };
  const utama = s => (s.match(/class="hd-buat"[^>]*>([^<]*)/g) || []).map(x => x.split('>')[1]).join();
  assert.equal(utama(d({ status: 'PENDING' }, bos)), 'Setujui'); ada(d({ status: 'PENDING' }, bos), '>Tolak<', 'Jumlah pengajuan', 'Menunggu');
  assert.equal(utama(d({}, bos)), 'Cairkan pinjaman'); ada(d({}, bos), 'uang belum diserahkan'); assert.doesNotMatch(d({}, bos), /Pinjaman Anda/);
  ada(d({}), 'Pinjaman Anda disetujui'); assert.equal(utama(d({})), '');
  const jalan = { status: 'AKTIF', sisa: 1400000, tanggal_dicairkan: '2026-09-10' };
  assert.equal(utama(d(jalan, bos)), 'Catat angsuran'); ada(d(jalan, bos), fmt(1400000), `Sudah dibayar ${fmt(600000)}`, 'width:30%', 'Ubah cara melunasi');
  const w = d(jalan); assert.equal(utama(w), ''); assert.doesNotMatch(w, /Ubah cara melunasi|<footer/);
  const lama = d(jalan, { isBendahara: true }); ada(lama, 'Pokok yang dibayar'); assert.equal(utama(lama), 'Catat angsuran'); assert.doesNotMatch(lama, /aria-pressed="true"|Ubah cara/);
  assert.equal(utama(d({ status: 'PENDING' }, { isBendahara: true, settings: { approval_2tahap: true }, onApproveBendahara() {} })), '');
  assert.equal(utama(d({ status: 'MENUNGGU_BENDAHARA' }, { isBendahara: true, settings: { approval_2tahap: true }, onApproveBendahara() {} })), 'Setujui');
  ada(d({ status: 'DITOLAK', alasan_tolak: 'Kas kosong' }), 'Alasan ditolak: Kas kosong'); ada(r(Detail, { payments: [] }), 'tidak ditemukan');

  // Bayar angsuran: pokok, lalu tujuan transfer. Tanpa rekening, tombolnya mati.
  const { default: toko } = await vite.ssrLoadModule('/src/store/appStore.js');
  const item = n => [{ jenis: 'angsuran', label: 'Pokok', nominal: n, meta: { loan_id: 'L', max: 1400000, adminFeeFull: 50000 } }];
  const b = (n, settings) => { toko.getInitialState().settings = settings; return r(Bayar, { items: item(n), total: n }); };
  const rek = { rek_aktif: true, rek_bank: 'Bank Contoh', rek_nomor: '1234567890', rek_nama: 'Kas RT' };
  ada(b(200000, rek), 'Langkah 1 dari 2', 'value="200.000"', '>Lunasi<', '1234567890', '>Salin<', fmt(200000)); assert.doesNotMatch(b(200000, rek), /Biaya admin|class="hd-buat" disabled/);
  ada(b(1400000, rek), 'Biaya admin pelunasan', fmt(1450000)); ada(b(1500000, rek), 'Melebihi sisa pinjaman'); assert.match(b(1500000, rek), /class="hd-buat" disabled/);
  assert.match(b(200000, {}), /class="hd-buat" disabled/);

  // Dari buku lama: daftar warga dulu, yang sudah tercatat tidak bisa dipilih lagi.
  const [Tabungan, Lama, Buku, Kartu] = [await muat('TabunganLamaForm'), await muat('PinjamanAwalForm'), await muat('BukuTabungan'), await muat('KartuPinjaman')];
  const tl = r(Tabungan, { wargaList: [...wargaList, { id: 'c', nama: 'Citra' }], txns: [{ ...setor('a', 750000), metadata: { buku_lama: true } }], nolAwal: ['c'], tanggal: '2026-12-31' });
  ada(tl, 'Sudah dicatat 2 dari 3 warga', `Sudah, ${fmt(750000)}`, 'Tidak punya tabungan', 'Belum dicatat'); assert.ok(tl.indexOf('Budi') < tl.indexOf('Ahmad'), 'yang belum dicatat di atas');
  assert.match(tl, /<li><div class="hd-baris"><span class="hd-isi"><b>Ahmad/); assert.match(tl, /<button type="button" class="hd-baris"><span class="hd-isi"><b>Budi/); assert.doesNotMatch(tl, /Xena/);
  const pl = r(Lama, { wargaList }); ada(pl, 'Hanya untuk pinjaman sebelum memakai DANAWARGA.', 'Ahmad', 'Budi'); assert.doesNotMatch(pl, /Xena|<footer/);
  assert.doesNotMatch(baca('src/components/Modal.jsx') + baca('src/pages/PinjamanPage.jsx'), /pinjaman_awal_info/);

  const bk = r(Buku, { warga: wargaList[0], txns, withdrawals: [], wName: () => '-', fundNames: {} });
  ada(bk, 'hf-halaman', 'Saldo tabungan', fmt(900000), 'Total setor, 1 kali');
  const kp = r(Kartu, { warga: wargaList[0], loans: [loan(jalan), loan({ id: 'M', status: 'LUNAS', sisa: 0, tujuan: 'Sekolah' })], payments: [], txns: [], today: '2026-09-15', onOpenLoan() {} });
  ada(kp, 'Ahmad, 2 pinjaman', 'Sisa semua pinjaman', fmt(1400000), 'Lihat jadwal cicilan', '>Lunas<');

  // Kas: pilihan mengikuti peran dan fitur, arah dan cara bayar kosong, tombol utama mati sampai lengkap.
  const [Masuk, Lain, Saldo, Pindah, Infaq, DanaM] = [await muat('kas/PilihUangMasuk'), await muat('kas/PemasukanLainForm'), await muat('BalanceTransactionForm'), await muat('FundTransferForm'), await muat('masjid/InfaqForm'), await muat('masjid/DanaMasjidSheet')];
  const m = (p, settings = {}) => r(Masuk, { setModal() {}, settings, ...p });
  const admin = m({ isAdmin: true }, { sp_aktif: true }); ada(admin, 'Iuran, arisan, tabungan, angsuran, atau sumbangan', 'Pemasukan lain', 'Saldo awal', 'Penyesuaian saldo'); assert.equal(utama(admin), 'Catat pembayaran warga');
  const kol = m({ isKolektor: true }); assert.equal(utama(kol), 'Catat iuran warga'); assert.doesNotMatch(kol, /Pemasukan lain|Saldo awal|Mengatur/);
  ada(m({ isBendahara: true }, { jenis_komunitas: 'Masjid' }), 'Infaq, donatur, dan pemasukan lain', 'Saldo awal');
  const kasSaja = m({ isAdmin: true }, { iuran_aktif: false, arisan_aktif: false, sp_aktif: false }); ada(kasSaja, 'Pemasukan kas'); assert.equal(utama(kasSaja), ''); assert.doesNotMatch(kasSaja, /Iuran|Simpanan/);
  const mati = s => { assert.doesNotMatch(s, /aria-pressed="true"/); assert.match(s, /class="hd-buat" disabled=""/); };
  const ln = r(Lain, { wargaList }); ada(ln, 'Diterima lewat', 'Donasi', 'Pilih dari daftar warga'); mati(ln);
  const kas = [{ id: 'KAS', nama: 'Kas RT', saldo: 4000000 }, { id: 'SOS', nama: 'Kas Sosial', saldo: 800000 }];
  const sl = p => r(Saldo, { tenantId: 'T', funds: kas, transactions: [], ...p });
  const buka = sl({ mode: 'SALDO_AWAL' }); ada(buka, 'Saldo awal', 'Hanya untuk saldo pembuka', 'aria-checked="false"', `Saldo sekarang ${fmt(4000000)}`, 'Migrasi saldo awal'); mati(buka);
  ada(sl({ mode: 'SALDO_AWAL', initialFundId: 'KAS', transactions: [{ tenant_id: 'T', dana: 'KAS', jenis_txn: 'SALDO_AWAL', jumlah: 5000 }] }), `sudah tercatat ${fmt(5000)}`);
  const ps = sl({ mode: 'PENYESUAIAN_REKONSILIASI' }); ada(ps, 'Ditambah', 'Dikurangi', 'bukan diganti'); mati(ps);
  const pd = r(Pindah, { tenantId: 'T', funds: kas, effectiveCashByFund: { KAS: 3500000, SOS: 800000 } }); ada(pd, `Bisa dipindah ${fmt(3500000)}. Saldo buku ${fmt(4000000)}.`, `Saldo sekarang ${fmt(800000)}`); mati(pd);
  ada(r(Pindah, { tenantId: 'T', funds: kas.slice(0, 1) }), 'sedikitnya dua kas');
  const inf = r(Infaq, { dana: [{ id: 'O', nama: 'Operasional', saldo: 2000000 }] }); ada(inf, 'Infaq Jumat', 'Zakat', fmt(2000000)); mati(inf);
  assert.equal(utama(r(Infaq, {})), 'Pilih dana masjid'); ada(r(DanaM, {}), 'Tambah 2 dana', 'Santunan Yatim');

  // Arisan: daftar peserta bersih, tindakan ada di halaman orangnya.
  const Peserta = await muat('arisan/PesertaArisan');
  const grup = { id: 'G', nama: 'Melati', nominal: 50000, current_round: 1, participants: [{ warga_id: 'a', status: 'ACCEPTED', slots: 2 }, { warga_id: 'b', status: 'INVITED' }], history: [{ round_no: 1, winner_id: 'a', date: '2026-12-10' }] };
  const ar = r(Peserta, { arisan: grup, wargaList }); ada(ar, 'Melati, putaran 1', '+ Tambah peserta', 'Sudah dapat 1 dari 2', 'Belum menjawab undangan', '1 peserta, 2 slot. 1 sudah dapat.'); assert.doesNotMatch(ar, /Keluarkan|Tandai/);
  ada(r(Peserta, {}), 'tidak ditemukan');
  console.log('OK test-form-penuh');
} catch (e) { console.error(e); process.exitCode = 1; } finally { await vite.close(); }
process.exit();
