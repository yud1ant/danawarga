import { Link } from 'react-router-dom';
import KembaliTutup from './KembaliTutup';
import { STATE_DEMO } from '../lib/akunDemo';
import { TUTORIAL_PLAYLIST_URL } from '../lib/tutorial';
import './SebelumDaftar.css';

// Pop up sebelum mendaftarkan komunitas: mengajak mengenal aplikasi dulu. Tidak mengunci pendaftaran.
// Di halaman login, `onDemo` mengisi formnya dan `onLogin` cukup menutup pop up; di halaman lain keduanya tautan ke /login.
export default function SebelumDaftar({ onTutup, onLanjut, onDemo, onLogin }) {
  return (
    <div className="sd-latar" onClick={onTutup}>
      <KembaliTutup onTutup={onTutup} />
      <div className="sd" role="dialog" aria-modal="true" aria-labelledby="sd-judul" onClick={e => e.stopPropagation()}>
        <h2 id="sd-judul">Halo, calon admin komunitas!</h2>
        <button type="button" className="sd-tutup" aria-label="Tutup" onClick={onTutup}>×</button>
        <p>Sebelum mendaftar, kami berharap Anda sudah mengenal DANAWARGA lewat salah satu cara ini:</p>
        <div className="sd-cara">
          {onDemo
            ? <button type="button" onClick={onDemo}><span aria-hidden="true">📱</span>Coba akun demo</button>
            : <Link to="/login" state={STATE_DEMO} onClick={onTutup}><span aria-hidden="true">📱</span>Coba akun demo</Link>}
          <a href={TUTORIAL_PLAYLIST_URL} target="_blank" rel="noopener noreferrer"><span aria-hidden="true">▶️</span>Tonton video YouTube</a>
          <Link to="/panduan/" onClick={onTutup}><span aria-hidden="true">📖</span>Baca panduan</Link>
        </div>
        <p>Supaya komunitas yang Anda daftarkan <b>benar-benar bermanfaat, bukan sekadar coba-coba.</b></p>
        <div className="sd-warga">
          <b>Anda warga atau anggota?</b>
          <p>Tidak perlu daftar di sini. Minta undangan ke admin Anda.</p>
          <p>Sudah punya akun? {onLogin ? <button type="button" onClick={onLogin}>Login</button> : <Link to="/login" onClick={onTutup}>Login</Link>}</p>
        </div>
        <button type="button" className="sd-lanjut" onClick={onLanjut}>Saya sudah mengenal, lanjut daftar</button>
      </div>
    </div>
  );
}
