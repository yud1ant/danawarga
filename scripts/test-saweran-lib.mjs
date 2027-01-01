// Saweran: isi pesan, keterangan nama, dan uang titipan tidak ikut kas umum.
import assert from 'node:assert/strict';
import { createServer } from 'vite';
const vite = await createServer({ configFile: false, server: { middlewareMode: true, hmr: false, ws: false }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true } });
try {
  const S = await vite.ssrLoadModule('/src/lib/saweran.js');
  const s = { id: 'x1', untuk: 'Pak Budi', keperluan: 'sakit', cerita: 'Dirawat', terkumpul: 193000, penyumbang: 3, tanpa_nama: 1, target: 1000000, batas: '2027-01-20', ikut: [{ nama: 'Rahasia', nominal: 50000 }] };
  assert.equal(S.cekFormSaweran(s), '');
  assert.match(S.cekFormSaweran({ ...s, untuk: ' ' }), /siapa/);
  assert.match(S.cekFormSaweran({ ...s, keperluan: '' }), /keperluan/i);
  assert.equal(S.persenSaweran(s), 19);
  assert.equal(S.persenSaweran({ ...s, target: null }), null);
  assert.equal(S.persenSaweran({ ...s, terkumpul: 9e9 }), 100);
  assert.match(S.ketNama({ penyumbang: 2 }), /setelah ada 3/);
  assert.equal(S.ketNama({ penyumbang: 3, tanpa_nama: 0 }), '');
  assert.match(S.ketNama(s), /^1 orang/);
  const wa = S.teksBagikan(s, { tenant: 'T 1', komunitas: 'RT 35' });
  assert.match(wa, /Terkumpul Rp\s?193\.000 dari 3 orang/);
  assert.match(wa, /danawarga\.id\/saweran\?k=T%201&buka=x1$/);
  assert.ok(!/Rahasia|50\.000/.test(wa), 'nama dan nominal orang tidak ikut dibagikan');
  for (const k of Object.values(S.KABAR_SAWERAN)) assert.ok(!/Rp|\d{3}/.test(JSON.stringify(k(s))), 'notifikasi tanpa nominal');

  const titip = { id: 'SAWERAN', nama: 'Titipan Saweran', saldo: 193000, is_arisan: true, bisa_dipinjam: false };
  const kas = { id: 'KAS', nama: 'Kas RT', saldo: 500000 };
  const funds = [kas, titip];
  const { getExpenseFunds } = await vite.ssrLoadModule('/src/lib/adminPengeluaran.js');
  const { isKasFund } = await vite.ssrLoadModule('/src/lib/laporan/kasBulanan.js');
  const { danaMasjid } = await vite.ssrLoadModule('/src/lib/masjid.js');
  const { pilihanKasIuran } = await vite.ssrLoadModule('/src/lib/kasIuran.js');
  const { isTalanganSourceFund } = await vite.ssrLoadModule('/src/lib/withdrawalLiquidity.js');
  const { computeFin } = await vite.ssrLoadModule('/src/utils.js');
  const { hiddenTabIds } = await vite.ssrLoadModule('/src/lib/fiturKomunitas.js');
  const { tujuanDariLokasi } = await vite.ssrLoadModule('/src/lib/tujuanLogin.js');
  assert.deepEqual(funds.filter(S.bukanTitipan).map(f => f.id), ['KAS']);
  assert.deepEqual(getExpenseFunds(funds).map(f => f.id), ['KAS']);
  assert.deepEqual(funds.filter(f => isKasFund(f, new Set())).map(f => f.id), ['KAS'], 'tidak ikut laporan kas');
  assert.ok(!danaMasjid({ funds, txns: [{ dana: 'SAWERAN' }] }).some(f => f.id === 'SAWERAN'));
  assert.ok(!pilihanKasIuran({ id: 'i' }, [], funds).some(f => f.id === 'SAWERAN'));
  assert.equal(isTalanganSourceFund(titip), false);
  const fin = computeFin(funds, [], { sp_aktif: true }, [{ dana: 'SAWERAN', jumlah: 193000, jenis: 'MASUK' }], []);
  assert.equal(fin.loanCapacityByFund.SAWERAN, 0, 'uang titipan tidak bisa dipinjamkan');
  assert.equal(fin.danaArsedia, 500000);
  for (const j of ['RT/RW', 'Masjid', 'Arisan', undefined]) assert.ok(!hiddenTabIds({ jenis_komunitas: j }).has('saweran'));
  assert.equal(tujuanDariLokasi({ pathname: '/saweran', search: '?k=a&buka=b' }), '/saweran?k=a&buka=b');
  console.log('Saweran (pesan, nama, kas titipan): lulus');
} finally { await vite.close(); }
