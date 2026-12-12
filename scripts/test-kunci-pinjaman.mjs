// Tes kunci pengajuan pinjaman bagi warga yang sering telat. Tanpa jaringan.
import assert from 'node:assert/strict';
import { createServer } from 'vite';
import react from '@vitejs/plugin-react';
import {
  BATAS_TELAT_BAWAAN, getBatasTelat, getCicilanTelat, getStatusKunci, getWargaTerkunci,
} from '../src/lib/kunciPinjaman.js';

let passed = 0;
const eq = (a, b, msg) => { assert.deepEqual(a, b, msg); passed++; };
const JT = 1000000;
const ON = { kunci_pinjaman_telat: true, kunci_pinjaman_telat_batas: 2 };

// Pinjaman A: 3 jt, 4×, cair 11 Ags. Cicilan 1 dibayar di hari terakhir tenggang (14 Sep),
// cicilan 2 dibayar 20 Okt (jatuh tempo 11 Okt → telat 9 hari), cicilan 3 disetor 12 Nov (dalam tenggang).
// Aturan 12 Des: setoran 20 Okt menutup cicilan 2 yang bolong, jadi cicilan 3 butuh setoran sendiri.
const A = { id: 'A', warga_id: 'W1', status: 'AKTIF', jumlah: 3 * JT, sisa: 1.4 * JT, tanggal: '2026-08-10', tanggal_dicairkan: '2026-08-11', jenis_pelunasan: 'angsur', jumlah_cicilan: 4 };
const payA = [
  { id: 'a1', loan_id: 'A', tanggal: '2026-09-14', jumlah: 750000 },
  { id: 'a2', loan_id: 'A', tanggal: '2026-10-20', jumlah: 750000 },
  { id: 'a3', loan_id: 'A', tanggal: '2026-11-12', jumlah: 100000 },
];
const base = { loans: [A], payments: payA, unlocks: [], settings: ON, wargaId: 'W1' };

eq(BATAS_TELAT_BAWAAN, 2, 'Batas bawaan 2 kali');
eq([getBatasTelat({}), getBatasTelat({ kunci_pinjaman_telat_batas: 0 }), getBatasTelat({ kunci_pinjaman_telat_batas: '3' })], [2, 2, 3], 'Batas dari pengaturan');

const s1 = getStatusKunci({ ...base, today: '2026-11-10' });
eq([s1.kali, s1.terkunci], [1, false], 'Telat 1 kali: tidak terkunci');
eq(s1.rincian.map(r => [r.ke, r.jatuhTempo, r.tanggalLunas, r.hariTerlambat, r.belum]), [[2, '2026-10-11', '2026-10-20', 9, false]], 'Rincian telat lunas');
eq(getStatusKunci({ ...base, today: '2026-11-15' }).kali, 1, 'Setor 12 Nov: cicilan 3 tepat waktu');
eq(getStatusKunci({ ...base, payments: payA.slice(0, 2), loans: [{ ...A, sisa: 1.5 * JT }], today: '2026-11-15' }).rincian.map(r => [r.ke, r.belum]), [[2, false], [3, true]], 'Tanpa setoran 12 Nov: setoran 20 Okt hanya menutup cicilan 2, cicilan 3 belum');
eq(getStatusKunci({ ...base, today: '2026-12-14' }).terkunci, false, 'Hari ke-3 tenggang pelunasan: belum dihitung telat');
const s2 = getStatusKunci({ ...base, today: '2026-12-15' });
eq([s2.kali, s2.terkunci], [2, true], 'Pelunasan belum lunas lewat tenggang: telat 2 → terkunci');
eq([s2.rincian[1].akhir, s2.rincian[1].belum, s2.rincian[1].hariTerlambat, s2.rincian[1].kurang], [true, true, 4, 1.4 * JT], 'Rincian pelunasan belum lunas');

eq(getStatusKunci({ ...base, settings: {}, today: '2026-12-15' }).terkunci, false, 'Pengaturan mati: tidak terkunci');
eq(getStatusKunci({ ...base, settings: {}, today: '2026-12-15' }).kali, 2, 'Pengaturan mati tetap menghitung');
eq(getStatusKunci({ ...base, settings: { ...ON, kunci_pinjaman_telat_batas: 3 }, today: '2026-12-15' }).terkunci, false, 'Batas 3: telat 2 belum terkunci');
eq(getStatusKunci({ ...base, wargaId: 'W9', today: '2026-12-15' }).kali, 0, 'Warga lain tidak ikut');

// Lintas pinjaman: B (lunas) telat 1× + A telat 1× = 2× → terkunci.
const B = { id: 'B', warga_id: 'W1', status: 'LUNAS', jumlah: 1 * JT, sisa: 0, tanggal_dicairkan: '2026-03-05', jenis_pelunasan: 'angsur', jumlah_cicilan: 2 };
const payB = [{ loan_id: 'B', tanggal: '2026-04-05', jumlah: 500000 }, { loan_id: 'B', tanggal: '2026-05-20', jumlah: 500000 }];
const lintas = getStatusKunci({ ...base, loans: [A, B], payments: [...payA, ...payB], today: '2026-11-10' });
eq([lintas.kali, lintas.terkunci, lintas.rincian.map(r => r.loan.id)], [2, true, ['B', 'A']], 'Lintas pinjaman dijumlah, urut tanggal cair');

// Cair manual (tanpa tanggal cair): tanggal pinjaman = tanggal cair, ikut dihitung.
// Migrasi lama tanpa tanggal cair dan pinjaman ditolak diabaikan.
const manual = { id: 'C', warga_id: 'W1', status: 'LUNAS', jumlah: 1 * JT, sisa: 0, tanggal: '2026-01-01', tanggal_dicairkan: null, jenis_pelunasan: 'angsur', jumlah_cicilan: 1 };
const migrasi = { ...manual, id: 'M', keterangan: 'Migrasi Pinjaman Berjalan' };
const ditolak = { ...A, id: 'D', status: 'DITOLAK' };
const payTelat = [{ loan_id: 'C', tanggal: '2026-06-30', jumlah: JT }, { loan_id: 'M', tanggal: '2026-06-30', jumlah: JT }];
const sManual = getStatusKunci({ ...base, loans: [A, manual, migrasi, ditolak], payments: [...payA, ...payTelat], today: '2026-11-10' });
eq([sManual.kali, sManual.rincian.map(r => r.loan.id)], [2, ['C', 'A']], 'Cair manual ikut dihitung; migrasi & ditolak diabaikan');
eq(getStatusKunci({ ...base, loans: [A, { ...migrasi, tanggal_dicairkan: '2026-01-01' }], payments: [...payA, ...payTelat], today: '2026-11-10' }).kali, 2, 'Migrasi yang punya tanggal cair tetap dihitung');

// Buka kunci: hitungan mulai nol; hanya jatuh tempo setelah tanggal buka kunci.
const unlocks = [
  { id: 'U0', warga_id: 'W1', tanggal: '2026-09-01', alasan: 'lama', created_at: '2026-09-01T01:00:00Z' },
  { id: 'U1', warga_id: 'W1', tanggal: '2026-11-15', alasan: 'Sudah dinasihati', created_by_nama: 'Admin Satu', created_at: '2026-11-15T03:00:00Z' },
  { id: 'UX', warga_id: 'W2', tanggal: '2026-12-01', alasan: 'warga lain' },
];
const buka = getStatusKunci({ ...base, unlocks, today: '2026-11-20' });
eq([buka.kali, buka.terkunci, buka.bukaTerakhir.id, buka.riwayatBuka.map(r => r.id)], [0, false, 'U1', ['U1', 'U0']], 'Setelah buka kunci: nol, riwayat terbaru dulu');
const lagi = getStatusKunci({ ...base, unlocks, today: '2027-01-20' });
eq([lagi.kali, lagi.terkunci, lagi.rincian.map(r => r.ke)], [1, false, [4]], 'Setelah buka kunci hanya cicilan berikutnya yang dihitung');
eq(getCicilanTelat([A], payA, 'W1', { sejak: '2026-10-11', today: '2026-12-15' }).map(r => r.ke), [4], 'Jatuh tempo tepat di tanggal buka kunci tidak dihitung');

// Daftar warga terkunci (admin).
const map = getWargaTerkunci({ loans: [A, { ...A, id: 'E', warga_id: 'W2', sisa: 3 * JT }], payments: payA, unlocks: [], settings: ON, today: '2026-12-15' });
eq([...map.keys()].sort(), ['W1', 'W2'], 'Daftar warga terkunci');
eq(getWargaTerkunci({ loans: [A], payments: payA, unlocks: [], settings: {}, today: '2026-11-15' }).size, 0, 'Pengaturan mati: daftar kosong');

// Tampilan.
const vite = await createServer({
  configFile: false,
  plugins: [react()],
  cacheDir: 'node_modules/.vite-test-kunci',
  optimizeDeps: { noDiscovery: true, include: [] },
  server: { middlewareMode: true },
  appType: 'custom',
  logLevel: 'error',
});
try {
  const { createElement } = await import('react');
  const { renderToStaticMarkup } = await import('react-dom/server');
  const { KunciPinjamanNotice, KunciPinjamanAdmin, KunciBadge, KunciPinjamanPopup } = await vite.ssrLoadModule('/src/components/KunciPinjaman.jsx');
  const { default: KartuModal } = await vite.ssrLoadModule('/src/components/KartuPinjaman.jsx');
  const { fmtDate } = await vite.ssrLoadModule('/src/utils.js');
  const html = (el, props) => renderToStaticMarkup(createElement(el, props));
  const has = (text, h, msg) => { assert.ok(h.includes(text), `${msg}: "${text}" tidak ada`); passed++; };

  const notice = html(KunciPinjamanNotice, { status: s2 });
  has('Pengajuan Pinjaman Dikunci Sementara', notice, 'judul kunci');
  has('terlambat 2 kali', notice, 'jumlah telat');
  has(`cicilan ke-2: jatuh tempo ${fmtDate('2026-10-11')}, baru dibayar ${fmtDate('2026-10-20')} (terlambat 9 hari)`, notice, 'rincian bayar telat');
  has('pelunasan', notice, 'rincian pelunasan');
  has('sisa Rp 1.400.000 belum lunas (lewat 4 hari)', notice, 'rincian sisa belum lunas');
  has('uang bersama warga', notice, 'pesan amanah');
  has('Silakan hubungi admin', notice, 'arahan hubungi admin');
  eq(html(KunciPinjamanNotice, { status: s1 }), '', 'Tidak terkunci: tidak ada kotak');

  const popup = html(KunciPinjamanPopup, { status: s2, open: true, onClose: () => {} });
  has('Pengajuan Pinjaman Dikunci Sementara', popup, 'pop-up memuat peringatan');
  has('aria-label="Tutup"', popup, 'pop-up punya tombol tutup');
  has('Mengerti', popup, 'pop-up punya tombol Mengerti');
  eq(html(KunciPinjamanPopup, { status: s2, open: false }), '', 'Pop-up tertutup: kosong');
  eq(html(KunciPinjamanPopup, { status: s1, open: true }), '', 'Tidak terkunci: pop-up tidak muncul');

  const adminHtml = html(KunciPinjamanAdmin, { status: s2, canBukaKunci: true });
  has('Buka Kunci', adminHtml, 'tombol buka kunci admin');
  has('telat 2× (batas 2×)', adminHtml, 'ringkasan admin');
  assert.ok(!html(KunciPinjamanAdmin, { status: s2, canBukaKunci: false }).includes('Buka Kunci'), 'bendahara tanpa tombol'); passed++;
  has('Sudah dinasihati', html(KunciPinjamanAdmin, { status: buka }), 'riwayat buka kunci');
  eq(html(KunciPinjamanAdmin, { status: { ...s2, aktif: false } }), '', 'Pengaturan mati: kosong');
  has('🔒 Terkunci · telat 2×', html(KunciBadge, { status: s2 }), 'badge');
  eq(html(KunciBadge, { status: s1 }), '', 'badge kosong bila tidak terkunci');

  const kartu = html(KartuModal, { warga: { warga_id: 'W1', nama: 'Warga Satu' }, loans: [A], payments: payA, txns: [], today: '2026-11-15', kunci: s2, canBukaKunci: true, onClose: () => {} });
  has('Pengajuan pinjaman terkunci', kartu, 'kartu pinjaman memuat bagian kunci');
} finally {
  await vite.close();
}

console.log(`✓ test-kunci-pinjaman: ${passed} cek lulus`);
