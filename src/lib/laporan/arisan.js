// Rumus laporan Arisan. Hanya membaca data arisan & transaksi setoran.
import {
  getArisanAcceptedParticipants,
  getArisanHistoryMonth,
  getArisanParticipantSlots,
  getArisanRemainingSlots,
  getArisanRoundNo,
  getArisanTargetPot,
  getArisanTotalSlots,
} from '../../utils.js';

export const arisanFundIdOf = (arisan = {}) => arisan?.fund_id || (arisan?.id ? `FUND-${arisan.id}` : '');

// Arisan yang boleh dilihat: pengurus semua, warga hanya yang ia ikuti (peserta ACCEPTED).
export const visibleArisans = (arisans = [], { isPengurus = false, wargaId = '' } = {}) => (
  (arisans || []).filter(a => isPengurus || getArisanAcceptedParticipants(a).some(p => p.warga_id === wargaId))
);

export const computeArisanReport = ({ arisan, txns = [], wargaList = [], month }) => {
  if (!arisan) return null;
  const nameOf = (id) => (wargaList || []).find(w => w.id === id)?.nama || '-';
  const roundNo = getArisanRoundNo(arisan);
  const fundId = arisanFundIdOf(arisan);
  const accepted = getArisanAcceptedParticipants(arisan);
  const totalSlots = getArisanTotalSlots(arisan);

  // Setoran bulan laporan: transaksi IURAN ke dana arisan untuk bulan itu.
  const setoranBulan = (txns || []).filter(t => t.jenis_txn === 'IURAN' && t.dana === fundId && t.bulan === month);
  const sudahSetorIds = new Set(setoranBulan.map(t => t.warga_id).filter(Boolean));
  const peserta = accepted.map(p => ({
    wargaId: p.warga_id,
    nama: nameOf(p.warga_id),
    slots: getArisanParticipantSlots(p),
    sisaSlot: getArisanRemainingSlots(arisan, p, roundNo),
    sudahSetor: sudahSetorIds.has(p.warga_id),
  })).sort((a, b) => a.nama.localeCompare(b.nama));

  const pemenang = (arisan.history || [])
    .filter(h => h?.winner_id)
    .map(h => ({
      round: Number(h.round_no || 1),
      bulan: getArisanHistoryMonth(h),
      nama: nameOf(h.winner_id),
      nominal: Number(h.payout_due || h.amount || 0),
    }))
    .sort((a, b) => (b.round - a.round) || String(b.bulan).localeCompare(String(a.bulan)));
  const pemenangPutaranIni = pemenang.filter(p => p.round === roundNo);

  return {
    id: arisan.id,
    nama: arisan.nama || 'Arisan',
    status: arisan.status || 'ACTIVE',
    roundNo,
    nominal: Number(arisan.nominal || 0),
    pot: getArisanTargetPot(arisan),
    pesertaCount: accepted.length,
    totalSlots,
    undianKe: pemenangPutaranIni.length,
    setoranBulan: setoranBulan.reduce((s, t) => s + Number(t.jumlah || 0), 0),
    sudahSetor: peserta.filter(p => p.sudahSetor).length,
    belumMenang: peserta.filter(p => p.sisaSlot > 0).length,
    peserta,
    pemenang,
  };
};
