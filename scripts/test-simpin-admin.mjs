// Simpan Pinjam admin dan bendahara: tindakan lama lengkap, hak tombolnya sama, dan angkanya dari hitungan yang sama.
import assert from 'node:assert/strict';
import { createElement as h } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createServer } from 'vite';

const vite = await createServer({ configFile: false, logLevel: 'error', server: { middlewareMode: true, hmr: false, ws: false }, appType: 'custom', esbuild: { jsx: 'automatic' } });
try {
  const muat = f => vite.ssrLoadModule(f);
  const { default: Simpanan } = await muat('/src/components/simpin/SimpananAdmin.jsx');
  const { default: Pinjaman } = await muat('/src/components/simpin/PinjamanAdmin.jsx');
  const { getRekapPinjamanPerWarga } = await muat('/src/lib/kartuPinjaman.js');
  const { getRingkasanTunggakan } = await muat('/src/lib/tunggakanPinjaman.js');
  const { fmt } = await muat('/src/utils.js');
  const html = (K, p) => renderToStaticMarkup(h(K, p));
  const ada = (s, ...t) => t.forEach(x => assert.ok(s.includes(x), x));

  // Simpanan
  const rekap = Array.from({ length: 12 }, (_, i) => ({ id: `w${i}`, nama: `Warga ${i}`, totalMasuk: 500000 - i, totalTarik: i === 1 ? 100000 : 0, saldo: 500000 - i - (i === 1 ? 100000 : 0) }));
  const s = html(Simpanan, { rekap, total: 23960700, menunggu: [{ id: 'x', nama: 'Siti', jumlah: 75000, tanggal: '2027-01-02' }] });
  ada(s, fmt(23960700), '+ Catat setoran', 'Tarik simpanan', 'Cari nama warga', 'Pengajuan penarikan (1)', 'Siti', fmt(75000), `Tarik ${fmt(100000)}`, fmt(399999), '1 / 2');
  assert.equal((s.match(/Tarik Rp/g) || []).length, 1, 'yang belum pernah menarik tidak ditulis Tarik Rp 0');
  assert.doesNotMatch(s, /Warga 10/); assert.equal((s.match(/class="hd-buat"/g) || []).length, 1);
  ada(html(Simpanan, { rekap: [], total: 0, menunggu: [] }), 'Belum ada simpanan');

  // Pinjaman
  const l = (id, status, lain = {}) => ({ id, warga_id: id, nama_peminjam: `Peminjam ${id}`, status, jumlah: 1000000, sisa: 1000000, tanggal: '2026-12-01', tanggal_dicairkan: '2026-12-12', tujuan: 'Usaha', jenis_pelunasan: 'angsur', jumlah_cicilan: 5, ...lain });
  const loans = [l('a', 'AKTIF', { sisa: 750000 }), l('b', 'LUNAS', { sisa: 0 }), l('c', 'PENDING'), l('d', 'DISETUJUI'), l('e', 'DITOLAK', { alasan_tolak: 'Belum lengkap' })];
  const dasar = { loans, payments: [], loanUnlocks: [], settings: {}, today: '2027-01-02', statuses: ['SEMUA', 'PENDING', 'DISETUJUI', 'AKTIF', 'NUNGGAK', 'LUNAS', 'DITOLAK'], isAdmin: true, isBendahara: false, setModal() {}, onKartu() {} };
  const p = (x = {}) => html(Pinjaman, { ...dasar, ...x });
  const a = p();
  assert.equal(getRekapPinjamanPerWarga(loans).ringkasan.totalSisa, 750000);
  ada(a, `<small>Sisa pinjaman</small><b>${fmt(750000)}</b>`, '1 peminjam', 'Semua lancar', 'Terbayar 25%', 'Terbayar 100%', `Sisa ${fmt(750000)}`, 'Ditolak: Belum lengkap', 'cair 12 Des 2026', 'diajukan 1 Des 2026', 'Berjalan', 'Per warga', 'Menunggak');
  const punya = (x, [ajukan, periksa, cair], ket) => { const t = p(x); assert.deepEqual([/Ajukan pinjaman untuk warga/, /Periksa pengajuan/, /Cairkan pinjaman/].map(r => r.test(t)), [ajukan, periksa, cair], ket); };
  const B = { isAdmin: false, isBendahara: true };
  punya({}, [true, true, true], 'admin'); punya(B, [false, true, true], 'bendahara');
  punya({ settings: { approval_2tahap: true } }, [true, true, false], 'admin, dua tahap: bendahara yang mencairkan');
  punya({ ...B, settings: { approval_2tahap: true } }, [false, false, true], 'bendahara, dua tahap: PENDING masih di admin');
  punya({ ...B, loans: [l('z', 'MENUNGGU_BENDAHARA')], settings: { approval_2tahap: true } }, [false, true, false], 'bendahara menyetujui tahap dua');
  punya({ settings: { pinjaman_aktif: false } }, [false, true, true], 'pinjaman dimatikan');

  const telat = { today: '2027-06-20' };
  const r = getRingkasanTunggakan(loans, [], telat.today);
  assert.ok(r.totalNominal > 0); ada(p(telat), `<b class="telat">${fmt(r.totalNominal)}</b>`, `${r.countPenunggak} penunggak`, 'Nunggak');
  ada(p({ loans: [] }), 'Tidak ada pinjaman');
  console.log('OK test-simpin-admin');
} finally { await vite.close(); }
