import { useState } from 'react';
import { fmt, fmtMonth } from '../../utils';
import { gabungBulan } from '../../lib/gabungBulan';
import { KotakCari } from '../DaftarWargaParts';
import '../HalamanDaftar.css';
import '../../pages/DaftarWarga.css';
import './DaftarTunggakan.css';

// Satu warga satu baris; rinciannya terbuka saat namanya ditekan. `rekap` sudah dihitung computeTunggakanIuran.
export default function DaftarTunggakan({ rekap, menyimpan, onMulai, bukaAwal = '' }) {
  const [cari, setCari] = useState('');
  const [buka, setBuka] = useState(bukaAwal);
  const q = cari.trim().toLowerCase();
  const cocok = q ? rekap.filter(w => `${w.nama || ''} ${w.alamat || ''}`.toLowerCase().includes(q)) : rekap;
  return (
    <section className="hd-kartu" aria-label="Daftar tunggakan">
      <div className="hd-cari"><KotakCari value={cari} onChange={setCari} placeholder="Cari nama warga" /></div>
      {cocok.length ? (
        <ul className="hd-daftar">{cocok.map(w => {
          const jenis = w.tPerJenis.filter(j => j.tunggakan.length > 0);
          const sejak = jenis.flatMap(j => j.tunggakan).sort()[0];
          const terbuka = buka === w.id;
          return (
            <li key={w.id} className={terbuka ? 'tgk-buka' : undefined}>
              <button type="button" className="hd-baris" aria-expanded={terbuka} onClick={() => setBuka(terbuka ? '' : w.id)}>
                <span className="hd-isi"><b>{w.nama}</b><small>{jenis.length} iuran, sejak {fmtMonth(sejak)}</small>{w.usulanMulai && <span className="dw-tag">Warga baru?</span>}</span>
                <span className="hd-uang keluar">{fmt(w.total)}</span><span className="hd-panah tgk-panah" aria-hidden="true">›</span>
              </button>
              {terbuka && (
                <div className="tgk-rinci">
                  <dl>
                    {w.alamat && <div><dt>Alamat</dt><dd>{w.alamat}</dd></div>}
                    {jenis.map(j => <div key={j.id}><dt>{j.nama}</dt><dd>{gabungBulan(j.tunggakan)}<small>{j.tunggakan.length} bulan, {fmt(j.total)}</small></dd></div>)}
                  </dl>
                  {w.usulanMulai && (
                    <div className="tgk-baru">
                      <p>Pembayaran pertamanya {fmtMonth(w.usulanMulai)}. Kalau warga baru, bulan sebelumnya tidak perlu ditagih.</p>
                      <button type="button" className="hd-garis" disabled={menyimpan === w.id} onClick={() => onMulai(w, w.usulanMulai)}>{menyimpan === w.id ? 'Menyimpan...' : `Mulai ditagih ${fmtMonth(w.usulanMulai)}`}</button>
                    </div>
                  )}
                </div>
              )}
            </li>
          );
        })}</ul>
      ) : <div className="hd-kosong"><b>Nama tidak ditemukan</b>Mungkin sudah lunas, atau coba nama lain.</div>}
    </section>
  );
}
