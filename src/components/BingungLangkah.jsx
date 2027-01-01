// "Bingung di langkah ini?" di kartu Mulai: penjelasan singkat, video, lalu satu pertanyaan pilihan.
// Bukan chat: jawabannya hanya dihitung untuk memperbaiki aplikasi (SQL 71).
import { useState } from 'react';
import { ALASAN_BINGUNG, catatBingung, penjelasanLangkah } from '../lib/sapaPendaftar';

const RED = '#e11d48';

export default function BingungLangkah({ tenantId, langkah, lama }) {
  const [buka, setBuka] = useState(false);
  const [jawab, setJawab] = useState('');
  const info = penjelasanLangkah(langkah, { lama });
  if (!info) return null;

  const tekan = () => {
    if (!buka) catatBingung(tenantId, langkah);
    setBuka(v => !v);
  };
  const pilih = alasan => { setJawab(alasan); catatBingung(tenantId, langkah, alasan); };

  return (
    <div style={{ marginTop: 6 }}>
      <button type="button" aria-expanded={buka} onClick={tekan} style={{ display: 'block', width: '100%', minHeight: 44, padding: '8px 0', border: 'none', background: 'none', color: '#475569', fontSize: 13, fontWeight: 700, cursor: 'pointer' }}>
        {buka ? 'Tutup penjelasan' : '❔ Bingung di langkah ini?'}
      </button>
      {buka && (
        <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: 14, padding: '12px 14px', fontSize: 13, lineHeight: 1.55, color: '#334155' }}>
          <div style={{ fontSize: 14, fontWeight: 800, color: '#0f172a' }}>{info.judul}</div>
          {info.isi.map(teks => <p key={teks} style={{ margin: '6px 0 0' }}>{teks}</p>)}
          <a href={`https://www.youtube.com/watch?v=${info.video}`} target="_blank" rel="noopener noreferrer" style={{ display: 'inline-flex', alignItems: 'center', minHeight: 44, color: RED, fontWeight: 800, textDecoration: 'none' }}>▶ Tonton caranya</a>
          <div role="status" style={{ borderTop: '1px solid #e2e8f0', paddingTop: 10, fontWeight: 700 }}>
            {jawab ? 'Terima kasih, ini membantu kami memperbaiki aplikasi.' : 'Masih bingung? Bagian mana?'}
          </div>
          {!jawab && (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 8 }}>
              {ALASAN_BINGUNG.map(([id, teks]) => (
                <button key={id} type="button" onClick={() => pilih(id)} style={{ minHeight: 44, padding: '8px 12px', borderRadius: 12, border: '1px solid #cbd5e1', background: '#fff', color: '#0f172a', fontSize: 13, fontWeight: 700, cursor: 'pointer' }}>{teks}</button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
