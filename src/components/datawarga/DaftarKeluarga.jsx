import { useState } from 'react';
import { KotakCari } from '../DaftarWargaParts';
import { Ikon, Panah, TabDaftar } from '../HalamanDaftar';
import { nomorWa } from '../../lib/daftarWarga';
import { kepala, teksMohonIsi } from '../../lib/dataWarga';
import { linkKirimWa } from '../../lib/linkBukti';

const waktuUbah = iso => new Date(iso).toLocaleString('id-ID', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

// Halaman utama Data Warga untuk admin: isi data, pintu ke statistik dan unduhan, lalu siapa yang sudah dan belum mengisi.
export default function DaftarKeluarga({ keluarga, belum, komunitas, labelIsi = 'Isi data warga', lihat, setLihat, onBuka, onIsi, onStatistik, onCari }) {
  const [cari, setCari] = useState('');
  const q = cari.trim().toLowerCase();
  const sudah = keluarga.filter(k => !q || k.isi.orang.some(o => o.nama.toLowerCase().includes(q)));
  const kurang = belum.filter(w => !q || (w.nama || '').toLowerCase().includes(q));
  const kosong = (judul, ket) => <div className="hd-kosong"><b>{q ? 'Nama tidak ditemukan' : judul}</b>{q ? 'Coba nama lain.' : ket}</div>;
  return (
    <>
      <button type="button" className="hd-buat" onClick={() => onIsi('pilih')}>+ {labelIsi}</button>
      <div className="hd-ubin">
        <button type="button" onClick={onStatistik}><span className="hd-ikon"><Ikon nama="statistik" /></span>Statistik</button>
        <button type="button" onClick={onCari}><span className="hd-ikon"><Ikon nama="unduh" /></span>Cari data dan unduh</button>
      </div>
      <section className="hd-kartu" aria-label="Status isian">
        <TabDaftar label="Status isian" nilai={lihat} onPilih={setLihat} pilihan={[{ id: 'sudah', label: 'Sudah', n: keluarga.length }, { id: 'belum', label: 'Belum', n: belum.length }]} />
        <div className="hd-cari"><KotakCari value={cari} onChange={setCari} placeholder="Cari nama anggota" /></div>
        {lihat === 'sudah' ? (sudah.length ? (
          <ul className="hd-daftar">{sudah.map(k => (
            <li key={k.id}>
              <button type="button" className="hd-baris" onClick={() => onBuka(k)}>
                <span className="hd-isi"><b>{kepala(k).nama}</b><small>{k.isi.orang.length} orang{k.isi.k.alamat ? `, ${k.isi.k.alamat}` : ''}</small><small>Diubah {waktuUbah(k.diubah_at)} oleh {k.diubah_oleh}</small></span>
                <Panah />
              </button>
            </li>
          ))}</ul>
        ) : kosong('Belum ada yang mengisi', 'Buka tab Belum untuk mengajak warga, atau isikan sendiri untuk mereka.')) : (
          <>
            <ul className="hd-daftar">
              {!q && belum.length > 0 && (
                <li><a className="hd-baris hd-hijau" href={linkKirimWa('', teksMohonIsi(komunitas))} target="_blank" rel="noopener noreferrer">
                  <span className="hd-ikon"><Ikon nama="wa" /></span><span className="hd-isi"><b>Ajak isi lewat WA</b><small>Warga mengisi sendiri dari HP</small></span><Panah />
                </a></li>
              )}
              {kurang.map(w => {
                const wa = nomorWa(w);
                return (
                  <li key={w.id}><div className="hd-baris">
                    <span className="hd-isi"><b>{w.nama}</b>{w.alamat && <small>{w.alamat}</small>}</span>
                    <span className="hd-aksi"><button type="button" aria-label={`Isikan data ${w.nama}`} onClick={() => onIsi(w)}>Isikan</button>{wa && <a aria-label={`Ingatkan ${w.nama} lewat WA`} href={linkKirimWa(wa, teksMohonIsi(komunitas, w.nama))} target="_blank" rel="noopener noreferrer">Ingatkan</a>}</span>
                  </div></li>
                );
              })}
            </ul>
            {!kurang.length && kosong('Semua sudah mengisi', '')}
          </>
        )}
      </section>
    </>
  );
}
