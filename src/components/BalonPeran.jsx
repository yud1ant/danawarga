import { useEffect, useLayoutEffect, useRef } from 'react';
import { gunaPeran } from '../lib/balonPeran';
import './BalonPeran.css';

// Balon di bawah ikon peran pada header HP. `modes` = [{ id, nama, ikon }]; panahnya menunjuk tombol ber-data-mode `tunjuk`.
export default function BalonPeran({ jenis, modes, sebutan, privat = '', keluarga = false, onPindah, onTutup }) {
  const ref = useRef(null);
  const pengurus = modes.find(m => m.id !== 'warga');
  const adaWarga = modes.some(m => m.id === 'warga');
  const tunjuk = pengurus?.id;
  useLayoutEffect(() => {
    const atur = () => {
      const balon = ref.current, tombol = balon?.parentElement?.querySelector(`[data-mode="${tunjuk}"]`);
      if (!tombol) return;
      const t = tombol.getBoundingClientRect();
      balon.style.setProperty('--panah', `${Math.round(balon.getBoundingClientRect().right - t.left - t.width / 2 - 8)}px`);
    };
    atur();
    window.addEventListener('resize', atur);
    return () => window.removeEventListener('resize', atur);
  }, [tunjuk, modes.length]);
  useEffect(() => {
    const esc = e => { if (e.key === 'Escape') onTutup(); };
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [onTutup]);
  const ikon = m => <span className="bp-ikon" aria-hidden="true">{m.ikon}</span>;
  return (
    <div ref={ref} className="bp" role="dialog" aria-labelledby="bp-judul">
      {jenis === 'warga' ? (
        <>
          <h2 id="bp-judul">Ini tampilan yang dilihat {sebutan}</h2>
          {privat && <p>{ikon({ ikon: '🔒' })}<span>{privat} yang tampil <b>hanya milik Anda{keluarga ? ' dan keluarga' : ''}</b>. {sebutan[0].toUpperCase() + sebutan.slice(1)} lain juga hanya melihat miliknya.</span></p>}
          <p>{ikon(pengurus)}<span>Ketuk ikon ini di atas untuk <b>kembali ke Mode {pengurus.nama}</b></span></p>
          <div className="bp-aksi"><button type="button" className="utama" onClick={onTutup}>Mengerti</button></div>
        </>
      ) : (
        <>
          <h2 id="bp-judul">Anda punya {modes.length} peran</h2>
          {modes.map(m => <p key={m.id}>{ikon(m)}<span><b>{m.nama}</b>, {gunaPeran(m.id, sebutan)}</span></p>)}
          <div className="bp-aksi">
            {adaWarga && <button type="button" className="utama" onClick={() => onPindah('warga')}>Lihat sebagai {sebutan}</button>}
            <button type="button" className={adaWarga ? '' : 'utama'} onClick={onTutup}>Mengerti</button>
          </div>
        </>
      )}
    </div>
  );
}
