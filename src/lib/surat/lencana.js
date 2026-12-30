// Angka kecil di menu Surat. Kabar yang sudah dilihat dicatat di HP ini saja; isinya hanya waktu, bukan isi surat.
import useAppStore from '../../store/appStore';

export const ACARA = 'dw-surat-lencana';
export const segarkanLencana = () => window.dispatchEvent(new Event(ACARA));

const kunci = tenant => { const u = useAppStore.getState().user; return `dw_surat_dilihat_${tenant}_${u?.account_id || u?.id || ''}`; };
const terakhirDilihat = tenant => { try { return Number(localStorage.getItem(kunci(tenant))) || 0; } catch { return 0; } };
const waktuKabar = p => Date.parse(p.status === 'siap' ? p.siap_at : p.status === 'ditolak' ? p.diputus_at : '') || 0;

export const tandaiDilihat = (tenant, permohonan) => {
  const baru = Math.max(0, ...permohonan.map(waktuKabar));
  if (baru > terakhirDilihat(tenant)) try { localStorage.setItem(kunci(tenant), String(baru)); } catch { /* tidak apa-apa */ }
};
// `periksa` = tugas pengurus surat; `saya` = kabar untuk warga itu sendiri.
export const hitungLencana = (tenant, h) => {
  const batas = terakhirDilihat(tenant);
  return { periksa: h.periksa || 0, saya: (h.perbaikan || 0) + (h.kabar || []).filter(x => Date.parse(x) > batas).length };
};
