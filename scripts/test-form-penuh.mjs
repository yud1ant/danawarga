// Formulir satu layar penuh (pinjaman dan penarikan): Tunai/Transfer tidak terpilih sendiri, syarat dan batas lama tetap ada.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createElement as h } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createServer } from 'vite';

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
  assert.match(baca('src/components/Modal.jsx'), /LAYAR_PENUH = new Set\(\['pinjaman_baru', 'pinjaman_edit', 'pinjaman_atas_nama', 'tarik_simpanan', 'tarik_atas_nama'\]\)/);
  console.log('OK test-form-penuh');
} catch (e) { console.error(e); process.exitCode = 1; } finally { await vite.close(); }
process.exit();
