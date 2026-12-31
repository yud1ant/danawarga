// Rumus tunggakan iuran warga, satu sumber untuk TunggakanPage dan laporan Tunggakan.
// Dipindah apa adanya dari TunggakanPage (21 Des 2026); tes: scripts/test-tunggakan-iuran.mjs.
// Hanya membaca data.
import { getIuranStartMonth, getWargaIuranMulai, isIuranActiveForWarga, resolveIuranNominal, getTunggakanLama } from '../utils.js';

export const computeTunggakanIuran = ({
  warga = [],
  txns = [],
  settings = {},
  jenisIuran = [],
  arisans = [],
  familyGroups = [],
  months = [],
  suggestStart = false,
}) => {
  const arisanById = new Map((arisans || []).map(a => [a.id, a]));
  const arisanByFund = new Map((arisans || []).map(a => [a.fund_id || `FUND-${a.id}`, a]));
  const komunitasMulai = settings?.iuran_mulai || '2025-01';
  const iuranFundIds = new Set((jenisIuran || [])
    .filter(j => !(arisanById.get(j.arisan_id) || arisanByFund.get(j.fund_id)))
    .map(j => j.fund_id));

  return (warga || [])
    .map(w => {
      const tPerJenis = (jenisIuran || []).map(j => {
        const linkedArisan = arisanById.get(j.arisan_id) || arisanByFund.get(j.fund_id);
        if (linkedArisan?.status === 'CLOSED') return { ...j, tunggakan: [], total: 0 };
        const arisanBillingStart = linkedArisan?.round_started_at ? String(linkedArisan.round_started_at).slice(0, 7) : '';

        const aktif = isIuranActiveForWarga(w, j, familyGroups);
        if (!aktif) return { ...j, tunggakan: [], total: 0 };

        const paid = new Set(
          (txns || [])
            .filter(t => t.jenis_txn === 'IURAN' && t.dana === j.fund_id && t.warga_id === w.id && t.bulan)
            .map(t => t.bulan)
        );

        const nom = resolveIuranNominal(w, j);
        // Arisan mengikuti putaran; iuran biasa mulai dari bulan mulai warga.
        const startMonth = arisanBillingStart || getIuranStartMonth(w, settings, j);
        const lama = linkedArisan ? [] : getTunggakanLama(w, j);
        const billingMonths = (months || []).filter(m => m >= startMonth || lama.includes(m));
        const tunggakan = billingMonths.filter(m => !paid.has(m));
        return { ...j, tunggakan, total: tunggakan.length * nom };
      });

      const total = tPerJenis.reduce((sum, jenis) => sum + jenis.total, 0);
      // Usulan bulan mulai: bayar iuran pertama warga lebih lambat dari mulai komunitas.
      const bayarPertama = (txns || [])
        .filter(t => t.jenis_txn === 'IURAN' && t.warga_id === w.id && t.bulan && iuranFundIds.has(t.dana))
        .reduce((min, t) => (!min || t.bulan < min ? t.bulan : min), '');
      const usulanMulai = suggestStart && !getWargaIuranMulai(w) && bayarPertama && bayarPertama > komunitasMulai
        ? bayarPertama : '';
      return { ...w, tPerJenis, total, usulanMulai };
    })
    .filter(w => w.total > 0)
    .sort((a, b) => b.total - a.total);
};

// Teks pengingat WhatsApp untuk satu warga (tinggal disalin). Tidak menyebut warga lain.
export const buildPengingatWarga = ({ warga, organizationName = 'komunitas', fmtMonth, fmtRupiah, sebutan = 'Bapak/Ibu' }) => {
  const lines = (warga?.tPerJenis || [])
    .filter(j => j.tunggakan.length > 0)
    .map(j => `- ${j.nama}: ${j.tunggakan.map(fmtMonth).join(', ')} (${fmtRupiah(j.total)})`);
  return [
    `Halo ${sebutan} ${warga?.nama || ''},`,
    '',
    `Kami dari pengurus ${organizationName} ingin mengingatkan iuran yang belum tercatat:`,
    ...lines,
    '',
    `Total: ${fmtRupiah(warga?.total || 0)}`,
    '',
    'Jika sudah membayar, mohon abaikan pesan ini atau kabari kami supaya bisa dicek. Terima kasih.',
  ].join('\n');
};

// Teks pengingat umum untuk grup WA: tanpa nama dan nominal per warga.
export const buildPengingatGrup = ({ jumlahWarga = 0, sampaiBulanLabel = '', organizationName = 'komunitas', appUrl = 'danawarga.id' }) => [
  `Info iuran ${organizationName}`,
  '',
  `Sampai ${sampaiBulanLabel} masih ada ${jumlahWarga} warga yang iurannya belum tercatat lengkap.`,
  `Silakan cek status iuran masing-masing lewat aplikasi DANAWARGA (${appUrl}).`,
  'Jika sudah membayar tetapi belum tercatat, mohon hubungi bendahara. Terima kasih.',
].join('\n');
