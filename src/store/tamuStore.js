import { create } from 'zustand';
import { muatDaftarTamu } from '../lib/tamu';

// Daftar tamu hanya di memori (tidak disimpan di HP) dan terikat pada satu komunitas + satu akun.
const KOSONG = { daftar: [], hariIni: '', galat: '' };
let urutan = 0;

const useTamuStore = create((set, get) => ({
  kunci: '',
  status: 'awal', // awal | muat | siap | gagal
  ...KOSONG,
  muat: async (tenantId, akunId) => {
    if (!tenantId || !akunId) return;
    const kunci = `${tenantId}|${akunId}`;
    const nomor = ++urutan;
    if (get().kunci !== kunci) set({ kunci, ...KOSONG, status: 'muat' });
    const hasil = await muatDaftarTamu(tenantId);
    if (nomor !== urutan) return; // sudah ada permintaan yang lebih baru
    if (hasil.ok) set({ daftar: hasil.daftar || [], hariIni: hasil.hari_ini, status: 'siap', galat: '' });
    else set(s => ({ status: s.status === 'siap' ? 'siap' : 'gagal', galat: hasil.galat }));
  },
}));

export default useTamuStore;
