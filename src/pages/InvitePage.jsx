import { useState } from 'react';
import useAuthStore from '../store/authStore';
import useAppStore from '../store/appStore';
import { useShallow } from 'zustand/react/shallow';
import { buildInvite, copyText } from '../lib/inviteLink';
import { labelMasjid } from '../lib/masjid';
import { writeOnboardingFlags } from '../lib/onboardingFlags';
import '../components/HalamanDaftar.css';
import './InvitePage.css';

// Tampilan pesan seperti di WhatsApp: *tebal* dan link bergaris bawah. Yang dikirim tetap teks aslinya.
const pesanTampil = (teks, link) => teks.split(link).flatMap((potong, i) => [
  ...(i ? [<span key={`link-${i}`}>{link}</span>] : []),
  ...potong.split(/\*([^*\n]+)\*/).map((t, n) => (n % 2 ? <b key={`${i}-${n}`}>{t}</b> : t)),
]);

export default function InvitePage() {
  const { user } = useAuthStore();
  const { settings, activeCommunityId } = useAppStore(useShallow(s => ({ settings: s.settings, activeCommunityId: s.activeCommunityId })));
  const [copied, setCopied] = useState(false);

  const { joinUrl, whatsappText } = buildInvite({ user, settings, tenantId: activeCommunityId });
  const markInvited = () => writeOnboardingFlags(activeCommunityId, { ajak: true });

  const copyToClipboard = async () => {
    if (!(await copyText(joinUrl))) return;
    markInvited();
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };


  const sebutan = labelMasjid('Warga', settings);
  return (
    <div className="undang">
      <h1>{labelMasjid('Undang Warga', settings)}</h1>
      <p className="undang-ket">Kirim link ini, lalu {sebutan.toLowerCase()} mendaftar sendiri dari HP.</p>
      <section className="undang-kartu">
        <h2>Pesan yang dikirim</h2>
        <p className="undang-pesan">{pesanTampil(whatsappText, joinUrl)}</p>
        <a className="hd-buat undang-kirim" href={`https://wa.me/?text=${encodeURIComponent(whatsappText)}`} target="_blank" rel="noopener noreferrer" onClick={markInvited}>Kirim lewat WhatsApp</a>
        <button type="button" className={`hd-garis${copied ? ' tersalin' : ''}`} aria-live="polite" onClick={copyToClipboard}>{copied ? '✓ Link tersalin' : 'Salin link saja'}</button>
      </section>
      <section className="undang-langkah">
        <h2>Setelah dikirim</h2>
        <ol>
          <li>{sebutan} membuka link dan mengisi pendaftaran.</li>
          <li>Admin memeriksa, lalu menyetujui.</li>
          <li>{sebutan} bisa masuk dan memakai aplikasi.</li>
        </ol>
      </section>
    </div>
  );
}
