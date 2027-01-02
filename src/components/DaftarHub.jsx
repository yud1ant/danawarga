import { LOGO_SRC } from '../constants';
import { namaPeran, susunHub } from '../lib/hubKomunitas';
import PesanDitutup from './PesanDitutup';
import './DaftarHub.css';

const Orang = ({ warna }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke={warna} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <circle cx="12" cy="7" r="3" /><circle cx="5.5" cy="13" r="2.3" /><circle cx="18.5" cy="13" r="2.3" />
    <path d="M7 20a5 5 0 0 1 10 0M2 19a3.6 3.6 0 0 1 3-2.6M22 19a3.6 3.6 0 0 0-3-2.6" />
  </svg>
);

// Isi halaman pilih komunitas. Hanya menampilkan; memilih, mendaftar, dan keluar diurus HubPage.
export default function DaftarHub({ nama, komunitas, terakhir = '', ditutup = {}, onPilih, onBuat, onKeluar }) {
  const { utama, lain, label } = susunHub(komunitas, terakhir, ditutup);
  return (
    <main className="hub">
      <div className="hub-isi">
        <div className="hub-atas">
          <img src={LOGO_SRC} alt="DANAWARGA" />
          <div><small>Halo,</small><b>{nama || 'Warga'}</b></div>
          <button type="button" className="hub-keluar" onClick={onKeluar} title="Keluar dari akun ini">Keluar</button>
        </div>

        <h1>{komunitas.length > 1 ? 'Pilih komunitas' : 'Komunitas Anda'}</h1>
        {utama && (
          <button type="button" className="hub-utama" onClick={() => onPilih(utama)}>
            <span className="hub-baris">
              <span className="hub-ikon">{utama.icon || <Orang warna="#fff" />}</span>
              <span>{label && <small>{label}</small>}<strong>{utama.nama}</strong><span className="hub-peran">{namaPeran(utama.myRole)}</span></span>
            </span>
            <span className="hub-buka">Buka {utama.nama} ›</span>
          </button>
        )}

        {lain.length > 0 && (
          <>
            {utama && <h2>Komunitas lain</h2>}
            <div className="hub-daftar">
              {lain.map(c => {
                const tutup = Object.hasOwn(ditutup, c.id), warna = tutup ? '#64748b' : c.color || '#e11d48';
                const ikon = <span className="hub-ikon" style={{ background: `${warna}14` }}>{c.icon || <Orang warna={warna} />}</span>;
                return tutup
                  ? <div key={c.id} className="hub-item" aria-disabled="true">{ikon}<span><b>{c.nama}</b><small><PesanDitutup alasan={ditutup[c.id]} /></small></span></div>
                  : <button key={c.id} type="button" className="hub-item" onClick={() => onPilih(c)}>{ikon}<span><b>{c.nama}</b><small>{namaPeran(c.myRole)}</small></span><i aria-hidden="true">›</i></button>;
              })}
            </div>
          </>
        )}

        <p className="hub-kunci">
          <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="#15803d" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="5" y="11" width="14" height="9" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></svg>
          Data tiap komunitas terpisah, tidak tercampur.
        </p>
        <button type="button" className="hub-baru" onClick={onBuat}>
          <span className="hub-ikon" aria-hidden="true">+</span>
          <span><b>Buat komunitas baru</b><small>RT/RW, masjid, arisan, atau perkumpulan</small></span>
        </button>
        <p className="hub-info">Mau gabung ke komunitas yang sudah ada?<br />Minta link undangan ke pengurusnya.</p>
      </div>
    </main>
  );
}
