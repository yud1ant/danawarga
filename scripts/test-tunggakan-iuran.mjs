// Tes: rumus tunggakan bersama (src/lib/tunggakanIuran.js) = rumus TunggakanPage lama. Tanpa jaringan.
import assert from 'node:assert/strict';
import { computeTunggakanIuran, buildPengingatWarga, buildPengingatGrup } from '../src/lib/tunggakanIuran.js';
import { getIuranStartMonth, getWargaIuranMulai, isIuranActiveForWarga, resolveIuranNominal, fmtMonth, fmt } from '../src/utils.js';

let passed = 0;
const eq = (a, b, msg) => { assert.deepEqual(a, b, msg); passed++; };

// ── Salinan rumus TunggakanPage sebelum dipindah ──
function oldRekap({ scopedWarga, txns, settings, ji, arisans, familyGroups, pastMonths, isAdmin, isBendahara }) {
  const arisanById = new Map((arisans || []).map(a => [a.id, a]));
  const arisanByFund = new Map((arisans || []).map(a => [a.fund_id || `FUND-${a.id}`, a]));
  const komunitasMulai = settings?.iuran_mulai || '2025-01';
  const iuranFundIds = new Set(ji.filter(j => !(arisanById.get(j.arisan_id) || arisanByFund.get(j.fund_id))).map(j => j.fund_id));
  return scopedWarga
    .map(w => {
      const tPerJenis = ji.map(j => {
        const linkedArisan = arisanById.get(j.arisan_id) || arisanByFund.get(j.fund_id);
        if (linkedArisan?.status === 'CLOSED') return { ...j, tunggakan: [], total: 0 };
        const arisanBillingStart = linkedArisan?.round_started_at ? String(linkedArisan.round_started_at).slice(0, 7) : '';
        const aktif = isIuranActiveForWarga(w, j, familyGroups);
        if (!aktif) return { ...j, tunggakan: [], total: 0 };
        const paid = new Set(txns.filter(t => t.jenis_txn === 'IURAN' && t.dana === j.fund_id && t.warga_id === w.id && t.bulan).map(t => t.bulan));
        const nom = resolveIuranNominal(w, j);
        const startMonth = arisanBillingStart || getIuranStartMonth(w, settings, j);
        const billingMonths = pastMonths.filter(m => m >= startMonth);
        const tunggakan = billingMonths.filter(m => !paid.has(m));
        return { ...j, tunggakan, total: tunggakan.length * nom };
      });
      const total = tPerJenis.reduce((sum, jenis) => sum + jenis.total, 0);
      const bayarPertama = txns
        .filter(t => t.jenis_txn === 'IURAN' && t.warga_id === w.id && t.bulan && iuranFundIds.has(t.dana))
        .reduce((min, t) => (!min || t.bulan < min ? t.bulan : min), '');
      const usulanMulai = (isAdmin || isBendahara) && !getWargaIuranMulai(w) && bayarPertama && bayarPertama > komunitasMulai ? bayarPertama : '';
      return { ...w, tPerJenis, total, usulanMulai };
    })
    .filter(w => w.total > 0)
    .sort((a, b) => b.total - a.total);
}

const settings = {
  iuran_mulai: '2026-08',
  jenis_iuran: [
    { id: 'J1', nama: 'Kas RT', fund_id: 'KAS', nominal: 20000, berlaku_kk: true },
    { id: 'J2', nama: 'Sampah', fund_id: 'SAMPAH', nominal_default: 10000, berlaku_kk: true },
    { id: 'J3', nama: 'Arisan', fund_id: 'FUND-AR1', nominal: 50000, arisan_id: 'AR1', berlaku_kk: true },
    { id: 'J4', nama: 'Arisan Lama', fund_id: 'FUND-AR2', nominal: 50000, arisan_id: 'AR2', berlaku_kk: true },
  ],
};
const ji = settings.jenis_iuran;
const arisans = [
  { id: 'AR1', fund_id: 'FUND-AR1', round_started_at: '2026-11-01' },
  { id: 'AR2', fund_id: 'FUND-AR2', status: 'CLOSED' },
];
const warga = [
  { id: 'W1', nama: 'Ahmad', roles: ['warga'] },
  { id: 'W2', nama: 'Budi', roles: ['warga'], iuran: { _mulai: '2026-10', J1: { nominal: 30000 } } },
  { id: 'W3', nama: 'Citra', roles: ['warga'], iuran: { J2: { aktif: false } } },
  { id: 'W4', nama: 'Dewi', roles: ['warga'] },
];
const t = (warga_id, dana, bulan) => ({ jenis_txn: 'IURAN', jenis: 'MASUK', warga_id, dana, bulan, jumlah: 1 });
const txns = [
  t('W1', 'KAS', '2026-08'), t('W1', 'KAS', '2026-09'), t('W1', 'KAS', '2026-10'),
  t('W2', 'KAS', '2026-10'), t('W2', 'SAMPAH', '2026-11'),
  t('W3', 'KAS', '2026-12'), t('W3', 'FUND-AR1', '2026-11'),
  t('W4', 'KAS', '2026-09'),
];
const pastMonths = ['2026-12', '2026-11', '2026-10', '2026-09', '2026-08'];

for (const role of [{ isAdmin: true }, { isAdmin: false, isBendahara: false }]) {
  const old = oldRekap({ scopedWarga: warga, txns, settings, ji, arisans, familyGroups: [], pastMonths, ...role });
  const now = computeTunggakanIuran({ warga, txns, settings, jenisIuran: ji, arisans, familyGroups: [], months: pastMonths, suggestStart: !!(role.isAdmin || role.isBendahara) });
  eq(now, old, `hasil sama dengan rumus lama (${JSON.stringify(role)})`);
}

const rows = computeTunggakanIuran({ warga, txns, settings, jenisIuran: ji, arisans, months: pastMonths, suggestStart: true });
eq(rows.length, 4, 'semua warga contoh punya tunggakan');
eq(rows.find(r => r.id === 'W4').usulanMulai, '2026-09', 'usulan mulai tagih');
eq(rows.every(r => r.tPerJenis.find(j => j.id === 'J4').total === 0), true, 'arisan ditutup tidak ditagih');

const wa = buildPengingatWarga({ warga: rows.find(r => r.id === 'W1'), organizationName: 'RT 05', fmtMonth, fmtRupiah: fmt });
eq(wa.includes('Halo Bapak/Ibu Ahmad'), true);
eq(wa.includes('Budi'), false, 'pengingat pribadi tidak menyebut warga lain');
eq(wa.includes('Total:'), true);
const grup = buildPengingatGrup({ jumlahWarga: rows.length, sampaiBulanLabel: 'Desember 2026', organizationName: 'RT 05' });
eq(['Ahmad', 'Budi', 'Citra', 'Dewi'].some(n => grup.includes(n)), false, 'pengingat grup tanpa nama');
eq(grup.includes('4 warga'), true);

console.log(`[test-tunggakan-iuran] lolos ${passed} cek, gagal=0`);
