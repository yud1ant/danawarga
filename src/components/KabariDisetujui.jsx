// Muncul sesudah admin menyetujui pendaftar: pesan WA siap kirim berisi link login dan username-nya.
import useAppStore from '../store/appStore';
import { nomorWa } from '../lib/daftarWarga';
import { bagikanWa, pesanDisetujui } from '../lib/inviteLink';

export default function KabariDisetujui({ warga, komunitas }) {
  const closeModal = useAppStore(s => s.closeModal), setToast = useAppStore(s => s.setToast);
  const pesan = pesanDisetujui({ nama: warga.nama, username: warga.hp, komunitas });
  const kirim = async () => {
    const disalin = await bagikanWa(pesan, nomorWa(warga));
    closeModal();
    if (disalin) setToast('Pesannya juga sudah disalin.', 'info');
  };
  return (
    <div>
      <h2 style={{ fontSize: 18, fontWeight: 800, color: '#0f172a', margin: '0 0 4px', overflowWrap: 'anywhere' }}>{warga.nama} sudah disetujui</h2>
      <p style={{ fontSize: 14, lineHeight: 1.5, color: '#475569', margin: '0 0 12px' }}>Kabari supaya langsung masuk. Pesannya masih bisa diubah di WhatsApp.</p>
      <div style={{ background: '#dcfce7', borderRadius: 14, padding: 14, fontSize: 14, lineHeight: 1.5, color: '#0f172a', whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{pesan.replace(/\*/g, '')}</div>
      <button type="button" className="dw-btn ok" style={{ width: '100%', marginTop: 14 }} onClick={kirim}>Kabari lewat WA</button>
      <button type="button" className="dw-link" style={{ minHeight: 44, width: '100%' }} onClick={closeModal}>Nanti saja</button>
    </div>
  );
}
