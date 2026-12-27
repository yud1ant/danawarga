import { useState } from 'react';
import { TUTORIAL_PLAYLIST_URL, kartuTutorialDitutup, tutupKartuTutorial } from '../lib/tutorial';
import './KartuTutorial.css';

// Ajakan menonton video tutorial di Home, untuk semua peran.
export default function KartuTutorial() {
  const [tampil, setTampil] = useState(() => !kartuTutorialDitutup());
  if (!tampil) return null;
  return (
    <div className="kt-kartu">
      <a className="kt-tautan" href={TUTORIAL_PLAYLIST_URL} target="_blank" rel="noopener noreferrer">
        <span className="kt-ikon" aria-hidden="true">
          <svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor"><path d="M8 5.5v13l11-6.5z" /></svg>
        </span>
        <span>
          <span className="kt-judul">Belum paham caranya?</span>
          <span className="kt-ket">Tonton video tutorial singkat di YouTube</span>
        </span>
      </a>
      <button type="button" className="kt-tutup" aria-label="Tutup ajakan video tutorial" onClick={() => { tutupKartuTutorial(); setTampil(false); }}>×</button>
    </div>
  );
}
