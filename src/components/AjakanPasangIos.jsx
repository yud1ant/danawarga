// Ajakan kecil di Beranda untuk pengguna iPhone/iPad yang belum memasang DANAWARGA.
// Di Android ajakannya datang dari browser (lihat App.jsx).
import { useState } from 'react';
import PanduanPasangIos from './PanduanPasangIos';
import { ajakanPasangDitutup, isIos, sudahDipasang, tutupAjakanPasang } from '../lib/pasangIos';

export default function AjakanPasangIos() {
  const [tampil, setTampil] = useState(() => isIos() && !sudahDipasang() && !ajakanPasangDitutup());
  const [panduan, setPanduan] = useState(false);
  if (!tampil) return null;
  return (
    <>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, background: '#eff6ff', border: '1px solid #bfdbfe', borderRadius: 16, padding: '10px 14px' }}>
        <div style={{ flex: 1, minWidth: 0, fontSize: 13, color: '#334155', lineHeight: 1.45 }}>
          Pasang di layar utama iPhone agar mudah dibuka dan dapat notifikasi.
        </div>
        <button type="button" onClick={() => setPanduan(true)} style={{ minHeight: 44, padding: '10px 12px', borderRadius: 12, border: 'none', background: '#2563eb', color: '#fff', fontSize: 13, fontWeight: 800, cursor: 'pointer', whiteSpace: 'nowrap' }}>Lihat caranya</button>
        <button type="button" aria-label="Tutup ajakan pasang" onClick={() => { tutupAjakanPasang(); setTampil(false); }} style={{ width: 36, height: 44, marginRight: -8, flexShrink: 0, border: 'none', background: 'none', color: '#64748b', fontSize: 20, lineHeight: 1, cursor: 'pointer' }}>×</button>
      </div>
      {panduan && <PanduanPasangIos onTutup={() => setPanduan(false)} />}
    </>
  );
}
