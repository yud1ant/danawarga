import { useState } from 'react';
import { AngkaKas } from './StatusKas';
import KembaliTutup from './KembaliTutup';
import { useKasSiap } from '../lib/kasSiap';

// Empat angka kas dalam satu kartu: Tercatat besar di atas, rinciannya berjajar di bawah.
// Hanya menampilkan; semua angka dihitung pemanggil dari getFin().
const KETERANGAN = {
  Tercatat: 'Keseluruhan dana tercatat saat ini: kas, simpanan, dan dana yang sedang menjadi piutang.',
  Tersedia: 'Uang kas yang bebas dan siap dipinjamkan ke warga, sesudah dikurangi piutang dan cadangan.',
  Piutang: 'Uang kas yang sedang dipinjam warga dan belum dikembalikan.',
  Cadangan: 'Uang kas yang sengaja ditahan dan TIDAK BOLEH dipakai untuk pinjaman warga.',
};

const Label = ({ isi, warna }) => (
  <div style={{ display: 'flex', alignItems: 'center', gap: 5, minWidth: 0, fontSize: 11, lineHeight: 1.3, fontWeight: 800, color: '#475569' }}>
    <span aria-hidden="true" style={{ width: 8, height: 8, borderRadius: '50%', background: warna, flexShrink: 0 }} />
    {isi}
  </div>
);

export default function RingkasanSaldo({ angka = [] }) {
  const kasSiap = useKasSiap();
  const [info, setInfo] = useState(false);
  const [utama, ...rincian] = angka;
  if (!utama) return null;
  // Huruf mengecil mengikuti angka terpanjang, supaya miliaran tetap muat di HP sempit.
  const terpanjang = Math.max(8, ...rincian.map(r => String(r.value).length));
  const hurufRincian = `clamp(10px, calc((100vw - 96px) / ${(rincian.length * terpanjang * 0.62).toFixed(2)}), 16px)`;

  return (
    <div className="ringkasan-saldo" style={{ background: 'linear-gradient(135deg, #3b82f61f 0%, #ffffff 55%)', border: '1px solid #3b82f633', borderRadius: 20, padding: '11px 16px', boxShadow: '0 8px 32px rgba(15, 23, 42, 0.05)' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
        <Label isi={`${utama.label} · ${utama.sub.toLowerCase()}`} warna={utama.color} />
        <button type="button" onClick={() => setInfo(true)} aria-label="Arti angka ini"
          style={{ width: 40, height: 40, margin: '-9px -9px -9px 0', padding: 0, border: 'none', background: 'none', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', flexShrink: 0 }}>
          <span aria-hidden="true" style={{ width: 22, height: 22, borderRadius: '50%', background: '#f1f5f9', border: '1px solid #cbd5e1', color: '#64748b', fontSize: 11, fontWeight: 900, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>?</span>
        </button>
      </div>
      <div style={{ fontSize: 'clamp(20px, 7vw, 26px)', lineHeight: 1.2, fontWeight: 950, color: '#0f172a', letterSpacing: '-0.5px' }}><AngkaKas>{utama.value}</AngkaKas></div>
      {rincian.length > 0 && (
        <div style={{ display: 'grid', gridTemplateColumns: `repeat(${rincian.length}, minmax(0, 1fr))`, gap: 8, marginTop: 7, paddingTop: 8, borderTop: '1px solid #e2e8f0' }}>
          {rincian.map(r => (
            <div key={r.label} style={{ minWidth: 0 }}>
              <Label isi={r.label} warna={r.color} />
              <div style={{ fontSize: hurufRincian, lineHeight: 1.35, fontWeight: 900, color: '#0f172a', letterSpacing: '-0.3px', whiteSpace: 'nowrap' }}>{kasSiap ? r.value : '…'}</div>
              <div style={{ fontSize: 11, lineHeight: 1.3, fontWeight: 600, color: '#64748b' }}>{kasSiap ? r.sub : ''}</div>
            </div>
          ))}
        </div>
      )}

      {info && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(15,23,42,0.6)', zIndex: 1050, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20 }}>
          <KembaliTutup onTutup={() => setInfo(false)} />
          <div role="dialog" aria-modal="true" aria-label="Arti angka ini" style={{ background: '#fff', borderRadius: 24, padding: 22, width: '100%', maxWidth: 380, maxHeight: '78vh', overflowY: 'auto', boxShadow: '0 20px 40px rgba(0,0,0,0.2)' }}>
            <h3 style={{ fontSize: 18, fontWeight: 900, color: '#0f172a', margin: '0 0 12px' }}>Arti angka ini</h3>
            {angka.map(a => (
              <div key={a.label} style={{ marginBottom: 12 }}>
                <Label isi={a.label} warna={a.color} />
                <p style={{ fontSize: 13, color: '#475569', lineHeight: 1.5, margin: '3px 0 0' }}>{KETERANGAN[a.label]}</p>
              </div>
            ))}
            <button type="button" onClick={() => setInfo(false)} className="btn-primary" style={{ width: '100%', padding: 12, borderRadius: 12, marginTop: 6, fontSize: 14, fontWeight: 800 }}>Mengerti</button>
          </div>
        </div>
      )}
    </div>
  );
}
