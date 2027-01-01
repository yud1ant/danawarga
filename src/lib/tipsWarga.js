// Tips "Ketuk nama untuk mengaturnya" di halaman Warga (admin). Hanya tampilan; yang disebut hanya fitur yang menyala.
// Diuji: scripts/test-tips-warga.mjs.
import { isIuranAktif, isKoordinatorAktif } from './fiturKomunitas.js';

const pakaiLencana = settings => (settings?.badge_defs || []).some(b => b?.active !== false && b?.label);

export const isiTips = ({ settings, adaKeluarga = false }) => [
  ['👤', `Jadikan bendahara${isKoordinatorAktif(settings) ? ` atau ${(settings?.sebutan_koordinator || 'Koordinator').toLowerCase()}` : ''}`],
  ...(pakaiLencana(settings) ? [['🏷️', 'Beri jabatan, misalnya sekretaris']] : []),
  ...(isIuranAktif(settings) ? [['🧾', 'Atur iuran khusus atau bebas iuran']] : []),
  ...(adaKeluarga ? [['👨‍👩‍👧', 'Atur anggota keluarganya']] : []),
];

// Pilihan yang muncul setelah nama diketuk. Peran dan iuran membuka form Edit, langsung ke bagiannya.
export const pilihanWarga = (w, { settings, adaKeluarga = false, sendiri = false, pending = false }) => {
  const warga = (w?.roles?.length ? w.roles : ['warga']).includes('warga');
  return [
    ...(!pending && warga && (!sendiri || pakaiLencana(settings)) ? [{ id: 'peran', label: sendiri ? 'Jabatan' : pakaiLencana(settings) ? 'Peran & jabatan' : 'Peran', modal: { type: 'warga_form', bagian: 'peran' } }] : []),
    ...(!pending && warga && isIuranAktif(settings) ? [{ id: 'iuran', label: 'Atur iuran', modal: { type: 'warga_form', bagian: 'iuran' } }] : []),
    ...(!pending ? [{ id: 'riwayat', label: 'Riwayat iuran', modal: { type: 'iuran_warga' } }] : []),
    { id: 'kelola', label: adaKeluarga && !pending ? 'Keluarga' : 'Lihat detail', modal: { type: 'warga_detail' } },
    { id: 'edit', label: 'Edit data', modal: { type: 'warga_form' } },
  ];
};
