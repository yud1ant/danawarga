// Memindahkan arisan yang putarannya sedang berjalan dari buku lama. Tidak pernah menulis saldo:
// uang yang sudah masuk sebelum dikocok dicatat sebagai setoran biasa. Diuji: scripts/test-arisan-lama.mjs.
import { getArisanAcceptedParticipants, getArisanParticipantSlots, getArisanRoundHistory, getArisanRoundNo } from '../utils.js';

export const SUMBER_BUKU_LAMA = 'buku_lama';
const bulat = (v, min = 0) => Math.max(min, Math.floor(Number(v) || 0));

// Isian awal: peserta yang sudah ada beserta giliran yang sudah didapat. { [warga_id]: { slots, dapat } }
export const pilihanAwal = (arisan) => Object.fromEntries(getArisanAcceptedParticipants(arisan).map(p => [p.warga_id, {
  slots: getArisanParticipantSlots(p),
  dapat: getArisanRoundHistory(arisan).filter(h => h.winner_id === p.warga_id).length,
}]));

export const ringkasArisanLama = (pilihan = {}, arisan = {}) => {
  const isi = Object.values(pilihan);
  const slot = isi.reduce((n, p) => n + bulat(p.slots, 1), 0);
  const dapat = isi.reduce((n, p) => n + Math.min(bulat(p.dapat), bulat(p.slots, 1)), 0);
  const pemenang = bulat(arisan.winners_per_draw || 1, 1);
  return { orang: isi.length, slot, dapat, sisa: slot - dapat, jatah: Math.round(slot * (Number(arisan.nominal) || 0) / pemenang) };
};

// Sesudah ada kocokan atau pencairan di aplikasi, daftar ini tidak boleh ditulis ulang sekaligus.
export const arisanSudahJalan = (arisan) => getArisanRoundNo(arisan) > 1
  || (arisan?.history || []).some(h => h && (!h.source || h.source === 'draw' || Number(h.payout_paid) > 0));

// Putaran yang sekarang sudah dikocok, dicairkan, atau ditutup: link undangan tidak menambah peserta lagi.
// Sama dengan danawarga_private.arisan_sudah_dikocok (SQL 69).
export const arisanSudahDikocok = (arisan) => arisan?.status === 'CLOSED'
  || getArisanRoundHistory(arisan).some(h => h && (!h.source || h.source === 'draw' || Number(h.payout_paid) > 0));

export const susunArisanLama = (arisan, pilihan = {}) => {
  if (arisanSudahJalan(arisan)) return { error: 'Grup ini sudah dikocok di aplikasi. Ubah pesertanya lewat halaman Arisan, Kelola.' };
  const r = ringkasArisanLama(pilihan, arisan);
  if (r.orang < 2) return { error: 'Pilih minimal 2 peserta.' };
  if (r.sisa === 0) return { error: 'Semua peserta sudah dapat, jadi putarannya sudah selesai. Mulai saja sebagai putaran baru.' };
  const roundNo = getArisanRoundNo(arisan);
  const lama = arisan.participants || [];
  const participants = [
    // Undangan yang belum dijawab tetap ada; peserta yang tidak dicentang keluar.
    ...lama.filter(p => pilihan[p.warga_id] || p.status !== 'ACCEPTED')
      .map(p => (pilihan[p.warga_id] ? { ...p, status: 'ACCEPTED', slots: bulat(pilihan[p.warga_id].slots, 1) } : p)),
    ...Object.keys(pilihan).filter(id => !lama.some(p => p.warga_id === id))
      .map(id => ({ warga_id: id, status: 'ACCEPTED', slots: bulat(pilihan[id].slots, 1), invited_at: new Date().toISOString() })),
  ];
  // Tanpa tanggal: kapan persisnya mereka dapat hanya ada di buku lama.
  const history = Object.keys(pilihan).flatMap(id => (
    Array.from({ length: Math.min(bulat(pilihan[id].dapat), bulat(pilihan[id].slots, 1)) }, (_, i) => ({
      id: `LAMA-${id}-${i + 1}`, event_id: 'BUKU-LAMA', winner_id: id, round_no: roundNo, source: SUMBER_BUKU_LAMA, note: 'Sudah dapat di buku lama',
    }))
  )).map((h, i) => ({ ...h, period_no: i + 1 }));
  return { baris: { ...arisan, participants, history, status: 'ACTIVE' } };
};
