import { useState } from 'react';
import '../pages/DaftarWarga.css';
import HalamanForm from './HalamanForm';
import { Panah } from './HalamanDaftar';
import { KotakCari } from './DaftarWargaParts';

// Langkah pertama formulir pengurus: pilih warga dari daftar.
// daftar: [{ id, nama, alamat, ket, beres, kanan, mati }]. beres = keterangannya hijau; mati = tidak bisa dipilih lagi.
export default function PilihWarga({ judul, ket = 'Pilih warga', catatan, daftar, kosong = 'Belum ada warga yang bisa dipilih.', onPilih }) {
  const [cari, setCari] = useState('');
  const kata = cari.trim().toLowerCase();
  const cocok = daftar.filter(w => `${w.nama || ''} ${w.alamat || ''}`.toLowerCase().includes(kata));
  return (
    <HalamanForm judul={judul} ket={ket}>
      {catatan && <p className="hf-teks">{catatan}</p>}
      {daftar.length > 0 && <KotakCari value={cari} onChange={setCari} placeholder="Cari nama warga" />}
      {cocok.length > 0
        ? <ul className="hd-kartu hd-daftar">{cocok.map(w => {
          const isi = <>
            <span className="hd-isi"><b>{w.nama}</b>{w.ket && <small className={w.beres ? 'hf-beres' : undefined}>{w.ket}</small>}</span>
            {w.kanan && <span className="hd-uang">{w.kanan}</span>}
          </>;
          return <li key={w.id}>{w.mati ? <div className="hd-baris">{isi}</div> : <button type="button" className="hd-baris" onClick={() => onPilih(w.id)}>{isi}<Panah /></button>}</li>;
        })}</ul>
        : <div className="hd-kartu hd-kosong">{daftar.length > 0 ? 'Nama itu tidak ditemukan.' : kosong}</div>}
    </HalamanForm>
  );
}
