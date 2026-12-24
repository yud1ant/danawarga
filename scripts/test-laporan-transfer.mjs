// Laporan transfer warga: draf, kirim, percobaan ulang, dan tulisan yang datang terlambat.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { denganBatasWaktu, pasangLaporan, setoranDariItem, tulisLaporanWarga } from '../src/lib/laporanTransfer.js';

// Tabel tiruan dengan perilaku server: update berfilter, select, insert dengan id unik.
const buatServer = () => {
  const baris = new Map();
  const catat = { gagal: null, sebelumInsert: null, tulis: 0 };
  const client = {
    from: () => ({
      update: isi => {
        const f = {};
        const q = {
          eq: (k, v) => { f[k] = v; return q; },
          select: async () => {
            if (catat.gagal) return { error: catat.gagal };
            const r = baris.get(f.id);
            if (!r || r.tenant_id !== f.tenant_id || r.status !== f.status) return { data: [] };
            baris.set(f.id, { ...r, ...isi }); catat.tulis += 1;
            return { data: [{ id: f.id }] };
          },
        };
        return q;
      },
      select: () => {
        const f = {};
        const q = {
          eq: (k, v) => { f[k] = v; return q; },
          maybeSingle: async () => {
            const r = baris.get(f.id);
            return { data: r && r.tenant_id === f.tenant_id ? { id: r.id, status: r.status } : null };
          },
        };
        return q;
      },
      insert: async isi => {
        catat.sebelumInsert?.(); catat.sebelumInsert = null;
        if (baris.has(isi.id)) return { error: { code: '23505' } };
        baris.set(isi.id, { ...isi }); catat.tulis += 1;
        return {};
      },
    }),
  };
  return { baris, catat, client };
};
const lap = (status, total, bukti = '') => ({ id: 'L1', tenant_id: 't1', status, total, bukti });

{ // draf baru → diubah → dikirim: satu baris, nominal terbaru
  const s = buatServer();
  await tulisLaporanWarga(s.client, lap('DRAFT', 75000));
  await tulisLaporanWarga(s.client, lap('DRAFT', 80000));
  const h = await tulisLaporanWarga(s.client, lap('MENUNGGU_KONFIRMASI', 80000, 'foto'));
  assert.deepEqual(h, { status: 'MENUNGGU_KONFIRMASI', sudahAda: false });
  assert.equal(s.baris.size, 1);
  assert.equal(s.baris.get('L1').total, 80000);
}
{ // draf sudah hilang di server: kiriman tetap masuk
  const s = buatServer();
  await tulisLaporanWarga(s.client, lap('MENUNGGU_KONFIRMASI', 5, 'foto'));
  assert.equal(s.baris.get('L1').status, 'MENUNGGU_KONFIRMASI');
}
for (const status of ['MENUNGGU_KONFIRMASI', 'DIPROSES']) { // draf terlambat & kirim ulang tidak memundurkan status
  const s = buatServer();
  s.baris.set('L1', lap(status, 80000, 'A'));
  for (const susulan of ['DRAFT', 'MENUNGGU_KONFIRMASI']) {
    const h = await tulisLaporanWarga(s.client, lap(susulan, 1, 'B'));
    assert.deepEqual(h, { status, sudahAda: true });
  }
  assert.equal(s.baris.get('L1').bukti, 'A');
  assert.equal(s.catat.tulis, 0);
}
{ // draf masuk tepat sebelum insert kiriman: tetap berakhir terkirim, satu baris
  const s = buatServer();
  s.catat.sebelumInsert = () => s.baris.set('L1', lap('DRAFT', 1));
  await tulisLaporanWarga(s.client, lap('MENUNGGU_KONFIRMASI', 9, 'foto'));
  assert.equal(s.baris.size, 1);
  assert.equal(s.baris.get('L1').status, 'MENUNGGU_KONFIRMASI');
}
{ // server menolak: gagal diteruskan, tidak dianggap terkirim
  const s = buatServer();
  s.catat.gagal = { message: 'putus' };
  await assert.rejects(async () => { await tulisLaporanWarga(s.client, lap('MENUNGGU_KONFIRMASI', 1)); }, e => e.message === 'putus');
  await assert.rejects(denganBatasWaktu(new Promise(() => {}), 20), /Terlalu lama/);
}

assert.deepEqual(pasangLaporan([{ id: 'a', x: 1 }], { id: 'a', y: 2 }), [{ id: 'a', x: 1, y: 2 }]);
assert.deepEqual(pasangLaporan([{ id: 'a' }], { id: 'b' }).map(r => r.id), ['b', 'a']);
assert.deepEqual(setoranDariItem([
  { jenis: 'tabungan_keluarga', nominal: 10 }, { jenis: 'simpanan_goal', nominal: 20, meta: { goal_id: 'goal_1' } },
  { jenis: 'simpanan', nominal: 75000, meta: { target_warga_id: 'w1' } }, { jenis: 'iuran', nominal: 5, meta: {} },
]), { keluarga: '10', goal_1: '20', w1: '75000' });

// Semua formulir warga mengirim lewat jalur yang menunggu server, dan mengunci Kirim selama unggah.
for (const f of ['src/pages/TransferPaymentPage.jsx', 'src/components/BayarTransferForm.jsx', 'src/pages/DonasiWargaPage.jsx']) {
  const isi = readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
  assert.ok(!isi.includes('setTransferReports'), `${f}: tidak menulis laporan tanpa menunggu server`);
  assert.match(isi, /await kirimLaporanTransfer\(/, f);
  assert.match(isi, /if \(!hasil\.success\) return setGalatKirim/, f);
  assert.match(isi, /\|\| mengunggah\) return;/, f);
}
console.log('Laporan transfer warga: OK');
