// Halaman utama Surat pengurus: satu tombol utama, saringan berangka, dan semua baris membuka surat yang benar.
import assert from 'node:assert/strict';
import { createElement as h } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createServer } from 'vite';

const vite = await createServer({ configFile: false, logLevel: 'error', server: { middlewareMode: true, hmr: false }, appType: 'custom', esbuild: { jsx: 'automatic' } });
try {
  const { default: Daftar, KepalaSurat } = await vite.ssrLoadModule('/src/components/surat/DaftarPermohonan.jsx');
  const y = new Date().getFullYear();
  const p = (id, status, lain = {}) => ({ id, status, nama: `Warga ${id}`, jenis: 'Surat Domisili', dibuat_at: `${y}-01-02`, ...lain });
  const permohonan = [p('a', 'menunggu'), p('b', 'menunggu', { perbaikan: { catatan: 'x' } }), p('c', 'disetujui', { nomor: 7 }), p('d', 'siap'), p('e', 'ditolak'), p('f', 'batal', { dibuat_at: '2020-03-04' })];
  const catat = [];
  const bahan = { permohonan, tab: 'menunggu', setTab: t => catat.push(`tab:${t}`), onBuka: id => catat.push(`buka:${id}`), onBuat: () => catat.push('buat'), onBuku: () => catat.push('buku') };
  const isi = (lain = {}) => renderToStaticMarkup(h(Daftar, { ...bahan, ...lain }));

  const tunggu = isi();
  assert.match(tunggu, /Menunggu<span class="baru">2<\/span>/); assert.match(tunggu, /Diproses<span>1<\/span>/); assert.match(tunggu, />Selesai<\/button>/, 'Selesai tanpa angka');
  assert.match(tunggu, /Warga a/); assert.doesNotMatch(tunggu, /Warga c|Warga d/);
  assert.match(tunggu, />2 Jan</, 'tahun ini tidak ditulis');
  assert.equal((tunggu.match(/class="dw-tag/g) || []).length, 1); assert.match(tunggu, /Menunggu dibetulkan pemohon/);
  assert.equal((tunggu.match(/class="sp-buat"/g) || []).length, 1);
  assert.match(isi({ tab: 'proses' }), /nomor 007/);
  const selesai = isi({ tab: 'selesai' });
  for (const t of ['Warga d', 'Warga e', 'Warga f', '4 Mar 2020']) assert.ok(selesai.includes(t), t);
  assert.equal((selesai.match(/class="dw-tag/g) || []).length, 3, 'siap, ditolak, dan batal harus dibedakan');
  for (const [tab, kata] of [['menunggu', 'Tidak ada yang menunggu'], ['proses', 'Tidak ada yang diproses'], ['selesai', 'Belum ada yang selesai']]) assert.ok(isi({ tab, permohonan: [] }).includes(kata), kata);

  const tombol = el => (Array.isArray(el) ? el.flatMap(tombol) : el?.props ? [...(el.type === 'button' ? [el] : []), ...tombol(el.props.children)] : []);
  tombol(Daftar(bahan)).forEach(t => t.props.onClick());
  assert.deepEqual(catat, ['buat', 'tab:menunggu', 'tab:proses', 'tab:selesai', 'buka:a', 'buka:b', 'buku']);
  tombol(KepalaSurat({ onAtur: () => catat.push('atur') }))[0].props.onClick(); assert.equal(catat.at(-1), 'atur');
  console.log('OK test-daftar-surat');
} finally { await vite.close(); }
