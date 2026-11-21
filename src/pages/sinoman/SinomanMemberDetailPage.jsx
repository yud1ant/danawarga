import { useEffect, useMemo, useState } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import './styles.css';
import { loadSinomanPublicMember } from './lib/sinomanDb';

const normalizeNumber = (value) => decodeURIComponent(String(value || ''))
  .trim()
  .toUpperCase();

const displayStatus = (status) => {
  if (status === 'aktif') return 'Aktif';
  if (status === 'pasif') return 'Pasif';
  if (status === 'meninggal') return 'Meninggal';
  return status || '-';
};

export default function SinomanMemberDetailPage() {
  const { memberNumber } = useParams();
  const [searchParams] = useSearchParams();
  const [memberData, setMemberData] = useState(null);
  const [loadError, setLoadError] = useState('');
  const targetNumber = normalizeNumber(memberNumber);
  const token = searchParams.get('t') || '';

  useEffect(() => {
    let alive = true;
    setLoadError('');
    setMemberData(null);
    loadSinomanPublicMember(targetNumber, token)
      .then((result) => {
        if (!alive) return;
        setMemberData(result);
        setLoadError('');
      })
      .catch((error) => {
        if (!alive) return;
        setLoadError(error?.message || 'Gagal memuat data anggota.');
        setMemberData(null);
      });
    return () => { alive = false; };
  }, [targetNumber, token]);

  const member = memberData?.member || null;

  const detailRows = useMemo(() => {
    if (!member) return [];
    return [
      ['Nomor Anggota', member.number || '-'],
      ['Nama', member.name || '-'],
      ['Status Anggota', displayStatus(member.status)],
    ];
  }, [member]);

  return (
    <div className="sinoman-standalone-scope">
      <main className="public-member-page">
        <section className="public-member-card">
          <div className="public-member-brand">
            <img src="/logo-sinoman.png" alt="Logo Yayasan Sinoman Rajawali" onError={(event) => { event.currentTarget.style.display = 'none'; }} />
            <div>
              <span>Verifikasi Kartu Sinoman</span>
              <h1>Yayasan Sinoman Rajawali</h1>
            </div>
          </div>

          {!memberData && !loadError && (
            <div className="empty-state">Memuat data anggota...</div>
          )}

          {memberData && !member && (
            <div className="empty-state">
              Link kartu tidak valid, token tidak cocok, atau data anggota {targetNumber || '-'} tidak ditemukan.
            </div>
          )}

          {member?.status === 'meninggal' && (
            <div className="empty-state">
              Halaman QR ini hanya tersedia untuk anggota yang masih hidup.
            </div>
          )}

          {member && member.status !== 'meninggal' && (
            <>
              <div className="public-member-valid">
                <span>Kartu valid</span>
                <strong>{member.number}</strong>
              </div>
              <div className="public-member-detail">
                {detailRows.map(([label, value]) => (
                  <div key={label}>
                    <span>{label}</span>
                    <strong>{value}</strong>
                  </div>
                ))}
              </div>
              <p className="public-member-note">
                Halaman ini hanya untuk verifikasi kartu anggota.
              </p>
            </>
          )}

          {loadError && !memberData && <p className="public-member-warning">Kartu tidak valid atau data anggota tidak ditemukan.</p>}
          <p className="public-member-powered">powered by danawarga.id</p>
        </section>
      </main>
    </div>
  );
}
