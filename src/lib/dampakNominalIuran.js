// Dampak mengganti "Nominal Default / Bulan" pada jenis iuran, untuk peringatan di Setting.
// Hanya membaca data: rumus tagihan, transaksi, dan saldo tidak diubah di sini.
import { genMonths, isIuranActiveForWarga, getBulanAwalTagihan } from '../utils.js';
import { computeTunggakanIuran } from './tunggakanIuran.js';

const angka = v => Math.max(0, Number(v) || 0);
export const nominalSendiri = (warga, jenisId) => angka(warga?.iuran?.[jenisId]?.nominal);

// null = tidak perlu peringatan (iuran baru, nominal sama, atau iuran arisan yang ikut nominal arisan).
export const hitungDampakNominal = ({
  jenis, nominalBaru, settings = {}, wargaList = [], txns = [], arisans = [], familyGroups = [], bulanIni,
}) => {
  const tersimpan = (settings?.jenis_iuran || []).find(j => j.id === jenis?.id);
  if (!tersimpan) return null;
  const lama = angka(tersimpan.nominal_default ?? tersimpan.nominal);
  const baru = angka(nominalBaru);
  if (lama === baru) return null;
  const arisan = tersimpan.is_arisan || tersimpan.arisan_id
    || (arisans || []).some(a => (a.fund_id || `FUND-${a.id}`) === tersimpan.fund_id);
  if (arisan) return null;

  const warga = (wargaList || []).filter(w => (
    w.aktif !== false && (w.roles || ['warga']).includes('warga') && isIuranActiveForWarga(w, tersimpan, familyGroups)
  ));
  const punyaSendiri = warga.filter(w => nominalSendiri(w, tersimpan.id) > 0);
  const ikutDefault = warga.filter(w => nominalSendiri(w, tersimpan.id) === 0);
  const now = new Date();
  const batas = bulanIni || `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;

  // Nominal 1 dipakai hanya untuk menghitung jumlah bulan, supaya nominal lama 0 tetap terhitung.
  const rekap = computeTunggakanIuran({
    warga: ikutDefault, txns, settings, arisans, familyGroups,
    jenisIuran: [{ ...tersimpan, nominal_default: 1 }],
    months: genMonths(getBulanAwalTagihan(settings, ikutDefault)).filter(m => m <= batas),
  });
  const bulanTunggakan = rekap.reduce((n, w) => n + w.total, 0);
  return {
    lama,
    baru,
    bulanTunggakan,
    wargaTunggakan: rekap.length,
    totalLama: bulanTunggakan * lama,
    totalBaru: bulanTunggakan * baru,
    nominalSendiri: punyaSendiri.length,
    sendiriSamaLama: punyaSendiri.filter(w => nominalSendiri(w, tersimpan.id) === lama).length,
  };
};
