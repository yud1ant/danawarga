import { useState } from 'react';
import { fmt, fmtDate } from '../../utils';
import { KotakCari } from '../DaftarWargaParts';
import { Panah } from '../HalamanDaftar';
import GantiHalaman from './GantiHalaman';
import '../../pages/DaftarWarga.css';
import './SimpinAdmin.css';

const PER_HALAMAN = 10;

// Simpanan untuk admin dan bendahara. `rekap` dan `total` sudah dihitung halaman induk; di sini hanya ditampilkan.
export default function SimpananAdmin({ rekap, total, menunggu, onSetor, onTarik, onBuka }) {
  const [cari, setCari] = useState('');
  const [halaman, setHalaman] = useState(1);
  const q = cari.trim().toLowerCase();
  const cocok = q ? rekap.filter(w => (w.nama || '').toLowerCase().includes(q)) : rekap;
  const jumlah = Math.max(1, Math.ceil(cocok.length / PER_HALAMAN));
  const kini = Math.min(halaman, jumlah);
  return (
    <div className="sim">
      <section className="sim-total"><div><small>Total simpanan warga</small><b className="besar">{fmt(total)}</b></div></section>
      <div className="sim-dua">
        <button type="button" className="hd-buat" onClick={onSetor}>+ Catat setoran</button>
        <button type="button" className="sim-garis" onClick={onTarik}>Tarik simpanan</button>
      </div>

      {menunggu.length > 0 && (
        <section className="hd-kartu">
          <h2 className="sim-judul">Pengajuan penarikan ({menunggu.length})</h2>
          <ul className="hd-daftar">{menunggu.map(w => (
            <li key={w.id}><div className="hd-baris"><span className="hd-isi"><b>{w.nama}</b><small>{fmt(w.jumlah)}, {fmtDate(w.tanggal)}</small></span><span className="sim-tanda tunggu">Menunggu</span></div></li>
          ))}</ul>
          <p className="sim-catatan">Setujui atau tolak dari halaman Transaksi.</p>
        </section>
      )}

      <section className="hd-kartu" aria-label="Simpanan per warga">
        {rekap.length > 0 && <div className="hd-cari"><KotakCari value={cari} onChange={v => { setCari(v); setHalaman(1); }} placeholder="Cari nama warga" /></div>}
        {cocok.length ? (
          <ul className="hd-daftar">{cocok.slice((kini - 1) * PER_HALAMAN, kini * PER_HALAMAN).map(w => (
            <li key={w.id}>
              <button type="button" className="hd-baris" onClick={() => onBuka(w)}>
                <span className="hd-isi"><b>{w.nama}</b><small>Setor {fmt(w.totalMasuk)}</small>{w.totalTarik > 0 && <small>Tarik {fmt(w.totalTarik)}</small>}</span>
                <span className="sim-uang">{fmt(w.saldo)}</span><Panah />
              </button>
            </li>
          ))}</ul>
        ) : <div className="hd-kosong"><b>{q ? 'Nama tidak ditemukan' : 'Belum ada simpanan'}</b>{q ? 'Coba nama lain.' : 'Setoran warga akan tampil di sini.'}</div>}
        <GantiHalaman halaman={kini} total={jumlah} onGanti={setHalaman} />
      </section>
    </div>
  );
}
