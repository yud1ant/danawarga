import { useState } from 'react';
import useAuthStore from '../store/authStore';
import useAppStore from '../store/appStore';
import { useShallow } from 'zustand/react/shallow';
import { buildInvite, copyText } from '../lib/inviteLink';
import { labelMasjid } from '../lib/masjid';
import { writeOnboardingFlags } from '../lib/onboardingFlags';

export default function InvitePage() {
  const { user } = useAuthStore();
  const { settings, activeCommunityId } = useAppStore(useShallow(s => ({ settings: s.settings, activeCommunityId: s.activeCommunityId })));
  const [copied, setCopied] = useState(false);

  const { joinUrl, whatsappText, communityName } = buildInvite({ user, settings, tenantId: activeCommunityId });
  const markInvited = () => writeOnboardingFlags(activeCommunityId, { ajak: true });

  const copyToClipboard = async () => {
    if (!(await copyText(joinUrl))) return;
    markInvited();
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };


  return (
    <div style={{ padding: 16, maxWidth: 500, margin: '0 auto' }}>
      <div style={{ textAlign: 'center', marginBottom: 32 }}>
        <div style={{ fontSize: 48, marginBottom: 16 }}>📢</div>
        <h2 style={{ fontSize: 20, fontWeight: 800, color: '#1e293b', marginBottom: 8 }}>
          {labelMasjid('Undang Warga', settings)}
        </h2>
        <p style={{ fontSize: 14, color: '#64748b', lineHeight: 1.5 }}>
          Bantu komunitas <strong>{communityName}</strong> berkembang. Bagikan link ini kepada warga, tetangga, atau anggota komunitas yang ingin bergabung.
        </p>
      </div>

      <div className="card" style={{ padding: 18, marginBottom: 18, background: '#f8fafc', border: '1px solid #e2e8f0' }}>
        <div style={{ fontSize: 12, fontWeight: 900, color: '#0f172a', textTransform: 'uppercase', letterSpacing: '.6px', marginBottom: 10 }}>
          Untuk siapa undangan ini?
        </div>
        <p style={{ fontSize: 13, color: '#475569', lineHeight: 1.6, margin: '0 0 12px' }}>
          Link ini dipakai untuk mengajak warga atau anggota komunitas masuk ke DANAWARGA. Setelah mendaftar, admin akan memeriksa data dan menyetujui akun sebelum warga bisa memakai fitur komunitas.
        </p>
      </div>

      <div className="card" style={{ padding: 24, textAlign: 'center', border: '2px dashed #e2e8f0' }}>
        <div style={{ fontSize: 12, fontWeight: 800, color: '#94a3b8', textTransform: 'uppercase', marginBottom: 12, letterSpacing: 1 }}>
          Link Undangan Anda
        </div>
        <div style={{
          background: '#f8fafc',
          padding: '12px 16px',
          borderRadius: 12,
          fontSize: 13,
          color: '#0f172a',
          wordBreak: 'break-all',
          fontFamily: 'monospace',
          marginBottom: 20,
          border: '1px solid #e2e8f0',
        }}>
          {joinUrl}
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <button
            className={copied ? 'btn-success btn-block' : 'btn-primary btn-block'}
            onClick={copyToClipboard}
            style={{ padding: 14, margin: 0 }}
          >
            {copied ? 'Berhasil Disalin!' : 'Salin Link Undangan'}
          </button>

          <a
            href={`https://wa.me/?text=${encodeURIComponent(whatsappText)}`}
            target="_blank"
            rel="noopener noreferrer"
            onClick={markInvited}
            className="btn-success btn-block"
            style={{
              padding: 14,
              margin: 0,
              background: '#25D366',
              borderColor: '#25D366',
              textDecoration: 'none',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 8,
            }}
          >
            Bagikan ke WhatsApp
          </a>
        </div>
      </div>

      <div style={{ marginTop: 32 }}>
        <h3 style={{ fontSize: 15, fontWeight: 800, color: '#1e293b', marginBottom: 12 }}>
          Bagaimana cara kerjanya?
        </h3>
        <ul style={{ padding: 0, margin: 0, listStyle: 'none', display: 'flex', flexDirection: 'column', gap: 12 }}>
          <li style={{ display: 'flex', gap: 12, fontSize: 13, color: '#475569' }}>
            <span style={{ fontWeight: 800, color: '#dc2626' }}>1.</span>
            <span>Kirim link di atas kepada warga atau anggota komunitas yang ingin bergabung.</span>
          </li>
          <li style={{ display: 'flex', gap: 12, fontSize: 13, color: '#475569' }}>
            <span style={{ fontWeight: 800, color: '#dc2626' }}>2.</span>
            <span>Mereka mengisi form pendaftaran melalui link undangan.</span>
          </li>
          <li style={{ display: 'flex', gap: 12, fontSize: 13, color: '#475569' }}>
            <span style={{ fontWeight: 800, color: '#dc2626' }}>3.</span>
            <span>Admin akan memeriksa dan menyetujui pendaftaran.</span>
          </li>
          <li style={{ display: 'flex', gap: 12, fontSize: 13, color: '#475569' }}>
            <span style={{ fontWeight: 800, color: '#dc2626' }}>4.</span>
            <span>Setelah disetujui, mereka bisa login dan memakai fitur warga yang tersedia.</span>
          </li>
        </ul>
      </div>
    </div>
  );
}
