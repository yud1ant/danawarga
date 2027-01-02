import { useState } from 'react';
import { fmt, fmtDate, stripBatchMarker } from '../../utils';
import { Panah } from '../HalamanDaftar';
import './SimpinAdmin.css';
import './SimpinWarga.css';

const AWAL = 10;
const STATUS = { PENDING: ['Menunggu', 'tunggu'], DISETUJUI: ['Disetujui, belum cair', 'tunggu'], DITOLAK: ['Ditolak', 'gagal'] };

// Simpanan milik warga sendiri. Semua angka dari buku tabungan yang sama dengan yang dilihat pengurus.
export default function SimpananWarga({ tabungan, buku, pengajuan, menunggu, target, nama, punyaKeluarga, ajakKeluarga, komunitas, onSetor, onTarik, onKeluarga, onBuka }) {
  const [semua, setSemua] = useState(false);
  const baris = [...buku.rows].reverse();
  const persen = target > 0 ? Math.min(100, Math.round(tabungan.pribadi / target * 100)) : 0;
  return (
    <div className="simw">
      <section className="hd-kartu simw-saldo" aria-label="Saldo simpanan">
        <small>Saldo simpanan Anda</small>
        <b>{fmt(tabungan.tercatat)}</b>
        {tabungan.menungguCair > 0 && <small>Menunggu pencairan {fmt(tabungan.menungguCair)}, tersedia {fmt(tabungan.tersedia)}</small>}
        {(punyaKeluarga || tabungan.keluarga > 0) && (
          <div className="simw-pecah">
            <div><small>Pribadi, siap ditarik</small><b>{fmt(tabungan.pribadi)}</b></div>
            <div><small>Tabungan keluarga</small><b>{fmt(tabungan.keluarga)}</b></div>
          </div>
        )}
        {baris.length === 0 && <p>Belum ada tabungan. Mulai menabung di {komunitas}, sedikit demi sedikit.</p>}
        {menunggu && <p className="tunggu">Penarikan {fmt(menunggu.jumlah)} menunggu pengurus.</p>}
        <div className="simw-tombol">
          <button type="button" className="hd-buat" onClick={onSetor}>Setor</button>
          {!menunggu && <button type="button" className="hd-garis" disabled={tabungan.pribadi <= 0} onClick={onTarik}>Tarik</button>}
        </div>
      </section>

      {(nama || target > 0) && (
        <section className="hd-kartu simw-target" aria-label="Tujuan menabung">
          <div><b>{nama || 'Target menabung'}</b>{target > 0 && <span>{persen}%</span>}</div>
          {target > 0 ? (
            <>
              <div className="simw-batang"><i style={{ width: `${persen}%` }} /></div>
              {fmt(tabungan.pribadi)} dari target {fmt(target)}{persen >= 100 && '. Target tercapai, selamat!'}
            </>
          ) : 'Tujuan menabung Anda'}
        </section>
      )}

      {pengajuan.length > 0 && (
        <section className="hd-kartu" aria-label="Pengajuan penarikan">
          <h2 className="simw-judul">Pengajuan penarikan</h2>
          <ul className="hd-daftar">{pengajuan.map(w => {
            const [label, warna] = STATUS[w.status] || [w.status, ''];
            return (
              <li key={w.id}><button type="button" className="hd-baris" onClick={() => onBuka(w)}>
                <span className="hd-isi"><b>{fmt(w.jumlah)}</b><small>{fmtDate(w.tanggal)}, {stripBatchMarker(w.keterangan) || 'Penarikan simpanan'}</small>{w.status === 'DITOLAK' && w.alasan_tolak && <small className="alasan">Alasan: {w.alasan_tolak}</small>}</span>
                <span className={`sim-tanda ${warna}`}>{label}</span><Panah />
              </button></li>
            );
          })}</ul>
        </section>
      )}

      {baris.length > 0 && (
        <section className="hd-kartu" aria-label="Mutasi tabungan">
          <h2 className="simw-judul">Mutasi tabungan</h2>
          <ul className="hd-daftar">{(semua ? baris : baris.slice(0, AWAL)).map(({ txn, setor, tarik, saldo, keluarga }) => (
            <li key={txn.id}><button type="button" className="hd-baris" onClick={() => onBuka(txn)}>
              <span className="hd-isi"><b>{stripBatchMarker(txn.keterangan) || (tarik > 0 ? 'Penarikan simpanan' : 'Setoran simpanan')}</b><small>{fmtDate(String(txn.tanggal || '').slice(0, 10))}{keluarga && ', keluarga'}</small></span>
              <span className="simw-kanan"><span className={`hd-uang ${tarik > 0 ? 'keluar' : ''}`}>{tarik > 0 ? `−${fmt(tarik)}` : `+${fmt(setor)}`}</span><small>Saldo {fmt(saldo)}</small></span>
            </button></li>
          ))}</ul>
          {baris.length > AWAL && <button type="button" className="simw-teks" onClick={() => setSemua(s => !s)}>{semua ? `Tampilkan ${AWAL} terbaru saja` : `Lihat semua (${baris.length})`}</button>}
          <div className="simw-jumlah"><span>Disetor {fmt(buku.totalSetor)}</span><span>Ditarik {fmt(buku.totalTarik)}</span></div>
        </section>
      )}

      {ajakKeluarga && <button type="button" className="hd-buku" onClick={onKeluarga}><span className="hd-isi"><b>Tabungan keluarga</b><small>Menabung bersama untuk rencana keluarga Anda.</small></span><Panah /></button>}
    </div>
  );
}
