import { useState } from 'react';
import { Link } from 'react-router-dom';
import useAppStore from '../../store/appStore';
import { tampilDataWarga } from '../../lib/fiturKomunitas';
import '../KartuTutorial.css';

const kunci = tenant => `dw_kenalan_data_warga_${tenant}`;
const sudahDitutup = tenant => { try { return localStorage.getItem(kunci(tenant)) === '1'; } catch { return false; } };

// Pemberitahuan di Home admin RT/RW bahwa fitur Data Warga ada. Warga belum diminta apa pun sampai admin menyalakannya.
export default function KenalanDataWarga() {
  const settings = useAppStore(s => s.settings);
  const tenant = useAppStore(s => s.activeCommunityId);
  const [ditutup, setDitutup] = useState('');
  if (settings?.data_warga_aktif === true || !tampilDataWarga(settings, true) || ditutup === tenant || sudahDitutup(tenant)) return null;
  const tutup = () => { try { localStorage.setItem(kunci(tenant), '1'); } catch { /* cukup ditutup di layar ini */ } setDitutup(tenant); };
  return (
    <div className="kt-kartu" style={{ display: 'flex' }}>{/* tetap tampil walau ada kartu "Mulai di sini" */}
      <Link className="kt-tautan" to="/data-warga">
        <span className="kt-ikon" aria-hidden="true">
          <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><rect x="3" y="5" width="18" height="14" rx="2.5" /><circle cx="8.5" cy="11" r="1.8" /><path d="M5.8 16c.6-1.5 4.800-1.5 5.400 0M14 10h4M14 14h4" /></svg>
        </span>
        <span>
          <span className="kt-judul">Ada fitur Data Warga</span>
          <span className="kt-ket">Catat alamat, pekerjaan, dan data lain yang diperlukan. Warga belum diminta mengisi sampai Anda menyalakannya.</span>
        </span>
      </Link>
      <button type="button" className="kt-tutup" aria-label="Tutup pemberitahuan Data Warga" onClick={tutup}>×</button>
    </div>
  );
}
