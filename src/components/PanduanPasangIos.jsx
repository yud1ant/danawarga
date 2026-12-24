import { useState } from 'react';
import KembaliTutup from './KembaliTutup';
import { browserIos, isIos } from '../lib/pasangIos';

const ALAMAT = 'https://danawarga.id';

function Ikon({ children }) {
  return (
    <span aria-hidden="true" style={{ width: 44, height: 44, borderRadius: 12, background: '#eff6ff', color: '#2563eb', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
      <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" focusable="false">{children}</svg>
    </span>
  );
}

const IKON = {
  kompas: <><circle cx="12" cy="12" r="9" /><path d="m15.5 8.5-2 5-5 2 2-5z" /></>,
  bagikan: <><path d="M12 3v12" /><path d="m8 7 4-4 4 4" /><path d="M7 11H6a1 1 0 0 0-1 1v8a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-8a1 1 0 0 0-1-1h-1" /></>,
  tambah: <><rect x="4" y="4" width="16" height="16" rx="4" /><path d="M12 8.5v7M8.5 12h7" /></>,
  selesai: <><rect x="2" y="7" width="20" height="10" rx="5" /><circle cx="17" cy="12" r="3" /></>,
};

const LANGKAH_AKHIR = [
  { ikon: 'tambah', judul: 'Pilih "Tambah ke Layar Utama"', isi: 'Geser daftarnya ke bawah bila belum terlihat. Di HP berbahasa Inggris: Add to Home Screen.' },
  { ikon: 'selesai', judul: 'Ketuk "Tambah"', isi: 'Bila ada pilihan "Buka sebagai App Web", biarkan menyala.' },
];
const BAGIKAN = {
  safari: 'Kotak dengan panah ke atas. Bila tidak terlihat, ketuk dulu tombol menu di samping kolom alamat (titik tiga atau ikon halaman).',
  chrome: 'Kotak dengan panah ke atas, di kolom alamat Chrome.',
};

export default function PanduanPasangIos({ onTutup }) {
  const [salin, setSalin] = useState('');
  const browser = isIos() ? browserIos() : 'lain';
  const perluSafari = browser === 'lain';
  const langkah = [
    ...(perluSafari ? [{ ikon: 'kompas', judul: 'Buka danawarga.id di Safari', isi: 'Salin alamatnya lewat tombol di bawah, lalu tempel di Safari.' }] : []),
    { ikon: 'bagikan', judul: 'Ketuk tombol Bagikan', isi: BAGIKAN[browser] || BAGIKAN.safari },
    ...LANGKAH_AKHIR,
  ];

  const salinAlamat = async () => {
    try {
      await navigator.clipboard.writeText(ALAMAT);
      setSalin('Alamat tersalin');
    } catch {
      setSalin('Ketik danawarga.id di Safari');
    }
  };

  return (
    <div role="dialog" aria-modal="true" aria-label="Pasang di iPhone atau iPad" onClick={onTutup}
      style={{ position: 'fixed', inset: 0, background: 'rgba(15, 23, 42, 0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16, zIndex: 10001 }}>
      <KembaliTutup onTutup={onTutup} />
      <div onClick={e => e.stopPropagation()}
        style={{ width: 'min(420px, 100%)', maxHeight: '100%', overflowY: 'auto', boxSizing: 'border-box', background: '#fff', borderRadius: 24, padding: 20, textAlign: 'left', boxShadow: '0 24px 60px rgba(15, 23, 42, 0.24)' }}>
        <div style={{ fontSize: 18, fontWeight: 900, color: '#0f172a' }}>Pasang di iPhone / iPad</div>
        <ol style={{ listStyle: 'none', margin: '16px 0', padding: 0, display: 'grid', gap: 14 }}>
          {langkah.map((l, i) => (
            <li key={l.judul} style={{ display: 'flex', gap: 12 }}>
              <Ikon>{IKON[l.ikon]}</Ikon>
              <div style={{ minWidth: 0 }}>
                <div style={{ fontSize: 15, fontWeight: 800, color: '#0f172a', lineHeight: 1.4 }}>{i + 1}. {l.judul}</div>
                <div style={{ fontSize: 13, color: '#475569', lineHeight: 1.5, marginTop: 2 }}>{l.isi}</div>
              </div>
            </li>
          ))}
        </ol>
        <div style={{ fontSize: 13, color: '#475569', lineHeight: 1.5, background: '#f8fafc', borderRadius: 12, padding: '10px 12px' }}>
          Setelah itu buka DANAWARGA dari ikon di layar utama. Saat pertama dibuka, masuk sekali lagi dengan akun yang sama.
          {!perluSafari && ' Menunya tidak ada? Salin alamatnya lalu buka di Safari.'}
        </div>
        <div style={{ display: 'flex', gap: 10, marginTop: 16 }}>
          <button type="button" onClick={salinAlamat} style={{ flex: 1, minHeight: 44, padding: '10px 12px', borderRadius: 12, border: '1px solid #cbd5e1', background: '#fff', color: '#0f172a', fontSize: 13, fontWeight: 800, cursor: 'pointer' }}>
            <span aria-live="polite">{salin || 'Salin alamat'}</span>
          </button>
          <button type="button" onClick={onTutup} style={{ flex: 1, minHeight: 44, padding: '10px 12px', borderRadius: 12, border: 'none', background: '#dc2626', color: '#fff', fontSize: 13, fontWeight: 800, cursor: 'pointer' }}>Tutup</button>
        </div>
      </div>
    </div>
  );
}
