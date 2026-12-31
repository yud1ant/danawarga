// Tempat uang saldo awal: menyalakan Kas & Bank, menambah angka per kas, dan aman diulang.
import assert from 'node:assert/strict';
import { createServer } from 'vite';

const vite = await createServer({
  configFile: false, cacheDir: 'node_modules/.vite-test-tempat-uang', optimizeDeps: { noDiscovery: true, include: [] },
  server: { middlewareMode: true }, appType: 'custom', logLevel: 'error', css: { postcss: { plugins: [] } },
  plugins: [{
    name: 'tiruan', enforce: 'pre',
    resolveId: id => (/store\/appStore|supabaseSync|\/kasTunai/.test(id) ? `\0t:${id.match(/appStore|supabaseSync|kasTunai/)[0]}` : null),
    load: id => ({
      '\0t:appStore': 'export default { getState: () => globalThis.T.toko };',
      '\0t:supabaseSync': 'export const sync = { settingsPatch: (...a) => globalThis.T.patch(...a) };',
      '\0t:kasTunai': 'export const isKasTunaiAktif = s => s?.kas_tunai_aktif === true; export const lihatKas = t => globalThis.T.lihat(t); export const hitungKas = (t, x) => globalThis.T.hitung(t, x);',
    })[id] || null,
  }],
});
try {
  const { simpanTempatUang } = await vite.ssrLoadModule('/src/lib/tempatUangAwal.js');
  const baru = (awal = null, aktif = false) => {
    const s = { pos: awal, ids: new Set(), patch: [], hitung: 0 };
    s.toko = { activeCommunityId: 'A', settings: { kas_tunai_aktif: aktif || undefined }, pasangSettingsLokal(v) { this.settings = v; } };
    globalThis.T = {
      toko: s.toko,
      patch: async p => { s.patch.push(p); return { success: true }; },
      lihat: async () => (s.pos ? { ok: true, siap: true, ...s.pos } : { ok: true, siap: false }),
      hitung: async (t, x) => {
        s.hitung += 1;
        if (s.ids.has(x.id)) return { ok: true };
        if (s.pos && (s.pos.tunai !== x.tunaiLihat || s.pos.bank !== x.bankLihat)) return { ok: false, alasan: 'berubah' };
        s.ids.add(x.id); s.pos = { tunai: x.tunai, bank: x.bank };
        return { ok: true };
      },
    };
    return s;
  };

  let s = baru();
  assert.ok((await simpanTempatUang('A', { id: '1', tunai: 500000, bank: 1000000, tambah: true })).ok);
  assert.deepEqual([s.patch, s.pos, s.toko.settings.kas_tunai_aktif], [[{ kas_tunai_aktif: true }], { tunai: 500000, bank: 1000000 }, true], 'kas pertama menyalakan fitur');
  assert.ok((await simpanTempatUang('A', { id: '2', tunai: 0, bank: 1400000, tambah: true })).ok);
  assert.deepEqual([s.patch.length, s.pos], [1, { tunai: 500000, bank: 2400000 }], 'kas berikutnya ditambahkan');

  // Jawaban server hilang sesudah tersimpan: diulang dengan id yang sama, tidak terhitung dua kali.
  s = baru({ tunai: 100, bank: 0 }, true);
  const asli = globalThis.T.hitung; let putus = true;
  globalThis.T.hitung = async (t, x) => { const h = await asli(t, x); if (putus) { putus = false; return { ok: false, alasan: 'gagal' }; } return h; };
  assert.ok((await simpanTempatUang('A', { id: '3', tunai: 50, bank: 0, tambah: true })).ok);
  assert.deepEqual([s.pos, s.hitung], [{ tunai: 150, bank: 0 }, 2]);

  // Ada transaksi masuk di antaranya: dibaca ulang, uang itu tidak hilang.
  s = baru({ tunai: 100, bank: 0 }, true);
  const lihat = globalThis.T.lihat; let sekali = true;
  globalThis.T.lihat = async () => { const h = await lihat(); if (sekali) { sekali = false; s.pos = { tunai: 170, bank: 0 }; } return h; };
  assert.ok((await simpanTempatUang('A', { id: '4', tunai: 50, bank: 0, tambah: true })).ok);
  assert.deepEqual(s.pos, { tunai: 220, bank: 0 });

  // Angka untuk seluruh uang tidak boleh menimpa yang sudah ada.
  s = baru({ tunai: 100, bank: 0 }, true);
  assert.equal((await simpanTempatUang('A', { id: '5', tunai: 1, bank: 1 })).ok, false);
  assert.deepEqual(s.pos, { tunai: 100, bank: 0 });

  // Setelan ditolak (bukan admin/putus): tidak ada yang tersimpan.
  s = baru();
  globalThis.T.patch = async () => ({ success: false });
  assert.equal((await simpanTempatUang('A', { id: '6', tunai: 1, bank: 1 })).ok, false);
  assert.deepEqual([s.pos, s.toko.settings.kas_tunai_aktif], [null, undefined]);
  console.log('OK test-tempat-uang-awal');
} finally { await vite.close(); }
