// Kalimat "siapa yang bisa melihat ini" di Mode Warga. Harus cocok dengan yang benar-benar tampil:
// kepala keluarga melihat iuran anggotanya, dan Kas Keluarga terlihat oleh sekeluarga.
import { isIuranAktif, isPinjamanAktif } from './fiturKomunitas';

const keluargaDari = (familyGroups, wargaId) => (familyGroups || []).find(f => wargaId && (f.admin_id === wargaId || (f.anggota || []).some(a => a.id === wargaId)));
export const punyaKeluarga = (familyGroups, wargaId) => Boolean(keluargaDari(familyGroups, wargaId));

// halaman: 'iuran' | 'simpan_pinjam'
export const kalimatPrivat = (halaman, familyGroups, wargaId) => {
  const k = keluargaDari(familyGroups, wargaId);
  if (!k) return 'Hanya Anda dan pengurus yang bisa melihat ini.';
  return `Hanya Anda, ${halaman === 'iuran' && k.admin_id !== wargaId ? 'kepala keluarga' : 'keluarga Anda'}, dan pengurus yang bisa melihat ini.`;
};

// Untuk balon Mode Warga: hanya menyebut fitur yang menyala. '' bila tidak ada.
export const fiturPrivat = settings => {
  const isi = [isIuranAktif(settings) && 'iuran', settings?.sp_aktif !== false && 'tabungan', isPinjamanAktif(settings) && 'pinjaman'].filter(Boolean);
  const teks = isi.length > 2 ? `${isi.slice(0, -1).join(', ')}, dan ${isi.at(-1)}` : isi.join(' dan ');
  return teks && teks[0].toUpperCase() + teks.slice(1);
};
