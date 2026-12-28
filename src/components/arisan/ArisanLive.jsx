import { useEffect, useState } from 'react';
import ArisanBottle from '../ArisanBottle';
import HitungMundur from './HitungMundur';
import { PUTARAN_LIVE, jedaLive, lihatLive, pemenangLive, tahapLive } from '../../lib/arisanLive';

const kunciLive = l => `${l.sesi}-${l.putaran}`;

// Kocokan yang sedang ditayangkan pengurus. Tidak menampilkan apa pun bila tidak ada.
export default function ArisanLive({ tenantId, arisans = [], wargaId }) {
  const [daftar, setDaftar] = useState([]);
  const [kini, setKini] = useState(() => Date.now());
  const [ditutup, setDitutup] = useState('');
  const [ditonton, setDitonton] = useState('');
  const ada = arisans.some(a => a.status !== 'CLOSED' || daftar.some(l => l.arisan_id === a.id));

  useEffect(() => {
    if (!tenantId || !ada) return undefined;
    let hidup = true;
    let jam;
    let nomor = 0;
    const muat = async () => {
      clearTimeout(jam);
      if (document.hidden) return; // dilanjutkan saat aplikasi dibuka lagi
      const ini = ++nomor;
      const r = await lihatLive(tenantId);
      if (!hidup || ini !== nomor) return;
      if (r.ok) {
        setKini(Date.now());
        setDaftar(r.live);
        const jalan = r.live.find(l => l.status === 'putar');
        if (jalan) setDitonton(kunciLive(jalan));
      }
      else if (['ditolak', 'belum_siap'].includes(r.alasan)) { setDaftar([]); return; }
      jam = setTimeout(muat, r.ok ? jedaLive(r.live, Date.now()) : 3000);
    };
    const kembali = () => { if (!document.hidden) muat(); };
    jam = setTimeout(muat, 600); // memberi waktu ruang yang baru ditutup pengurus
    document.addEventListener('visibilitychange', kembali);
    return () => { hidup = false; clearTimeout(jam); document.removeEventListener('visibilitychange', kembali); };
  }, [tenantId, ada]);

  const live = daftar.find(l => arisans.some(a => a.id === l.arisan_id));
  const berjalan = live?.status === 'putar';
  useEffect(() => {
    if (!berjalan) return undefined;
    const t = setInterval(() => setKini(Date.now()), 250);
    return () => clearInterval(t);
  }, [berjalan]);

  if (!live) return null;
  const tahap = tahapLive(live, kini);
  const nama = arisans.find(a => a.id === live.arisan_id)?.nama || 'Arisan';
  const kunci = kunciLive(live);
  const pemenang = pemenangLive(live);
  const saya = pemenang?.warga_id === wargaId;

  // Hasil sah hanya untuk yang tadi menonton; yang lain melihatnya di riwayat pemenang.
  if (tahap === 'sah' && (ditutup === kunci || ditonton !== kunci)) return null;
  if (tahap === 'siap' || tahap === 'ulang' || ditutup === kunci) {
    return (
      <div className="dw ar-live-kartu" role="status">
        <span className="ar-live-titik">LIVE</span>
        <div>
          <b>{ditutup === kunci && live.status === 'putar' ? `Kocokan ${nama} sedang berlangsung` : tahap === 'ulang' ? `Kocokan ${nama} akan diulang` : `Kocokan ${nama} segera dimulai`}</b>
          <span>{tahap === 'ulang' ? 'Hasil tadi tidak disahkan pengurus. ' : ''}{ditutup === kunci && live.status === 'putar' ? '' : 'Tetap di halaman ini, botolnya akan muncul sendiri.'}</span>
          {ditutup === kunci && live.status === 'putar' && <button type="button" className="dw-link" onClick={() => setDitutup('')}>Tonton lagi</button>}
        </div>
      </div>
    );
  }

  return (
    <div className="ar-live" role="dialog" aria-modal="true" aria-label={`Kocokan live ${nama}`}>
      <div className="ar-kocok">
        <span className="ar-live-titik">LIVE</span>
        <h1>Kocokan {nama}</h1>
        <p className="ar-ket">{live.judul}</p>
        {tahap === 'mundur' ? <HitungMundur mulaiPada={live.mulaiPada} /> : (
          <ArisanBottle key={kunci} participants={live.peserta} targetWinnerId={live.tiket} mulaiPada={live.mulaiPada} putaranPenuh={PUTARAN_LIVE} />
        )}
        <div aria-live="polite">
          {tahap === 'tunggu' && pemenang && <p className="ar-ket">Menunggu pengurus mengesahkan hasilnya.</p>}
          {tahap === 'sah' && pemenang && <p className="ar-tanya">{saya ? 'Selamat, Anda dapat arisan!' : `${pemenang.name} sah sebagai pemenang.`}</p>}
        </div>
        <button type="button" className={`dw-btn ${tahap === 'sah' ? 'main' : 'ghost'} ar-full`} onClick={() => setDitutup(kunci)}>Tutup</button>
      </div>
    </div>
  );
}
