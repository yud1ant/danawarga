// Saldo awal: uangnya tunai atau di bank. Menyalakan Kas & Bank lalu menyimpan tempat uangnya.
// Hanya catatan tempat uang (SQL 62), saldo kas tidak ditulis dari sini. Diuji: scripts/test-tempat-uang-awal.mjs.
import useAppStore from '../store/appStore';
import { sync } from './supabaseSync';
import { hitungKas, isKasTunaiAktif, lihatKas } from './kasTunai';

const nyalakan = async tenant => {
  const { settings } = useAppStore.getState();
  if (isKasTunaiAktif(settings)) return true;
  const hasil = await sync.settingsPatch({ kas_tunai_aktif: true }, { ...settings, kas_tunai_aktif: true }, tenant).catch(() => null);
  if (!hasil?.success || useAppStore.getState().activeCommunityId !== tenant) return false;
  useAppStore.getState().pasangSettingsLokal({ ...useAppStore.getState().settings, kas_tunai_aktif: true });
  return true;
};

// tambah: uang satu kas ditambahkan ke angka yang sudah ada. Tanpa tambah: angka untuk seluruh uang, hanya
// boleh kalau belum pernah diisi. id tetap sama saat mengulang, jadi server tidak mencatat dua kali.
export const simpanTempatUang = async (tenant, { id, tunai, bank, tambah = false }) => {
  if (!await nyalakan(tenant)) return { ok: false, pesan: 'Kas & Bank belum bisa dinyalakan. Periksa sinyal lalu coba lagi.' };
  let h = null;
  for (let i = 0; i < 3; i += 1) {
    const kini = await lihatKas(tenant);
    if (!kini.ok) { h = kini; continue; }
    if (kini.siap && !tambah) return { ok: false, sudah: true, pesan: 'Tunai dan bank sudah diisi. Lihat di Dashboard, Kas & Bank.' };
    h = await hitungKas(tenant, kini.siap
      ? { id, tunai: Number(kini.tunai) + tunai, bank: Number(kini.bank) + bank, tunaiLihat: kini.tunai, bankLihat: kini.bank }
      : { id, tunai, bank });
    if (h.ok || !['berubah', 'gagal'].includes(h.alasan)) return h;
  }
  return h;
};
