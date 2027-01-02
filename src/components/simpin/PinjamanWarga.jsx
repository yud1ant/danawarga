import { useState } from 'react';
import { fmt, fmtDate, resolveImageUrl, stripBatchMarker } from '../../utils';
import { sisaBunga } from '../../lib/bungaPinjaman';
import { getJadwalCicilan, getTanggalTampilPinjaman, getTunggakan } from '../../lib/tunggakanPinjaman';
import { Panah } from '../HalamanDaftar';
import { JadwalCicilan, TunggakanBadge } from '../KartuPinjaman';
import './SimpinAdmin.css';
import './SimpinWarga.css';

const STATUS = {
  PENDING: ['Menunggu', 'tunggu'], MENUNGGU_BENDAHARA: ['Menunggu bendahara', 'tunggu'], DISETUJUI: ['Disetujui, belum cair', 'tunggu'],
  AKTIF: ['Berjalan', 'jalan'], TERLAMBAT: ['Terlambat', 'gagal'], LUNAS: ['Lunas', 'lunas'], DITOLAK: ['Ditolak', 'gagal'],
};
const BERJALAN = ['AKTIF', 'TERLAMBAT'];
const tgl = t => (t ? fmtDate(String(t).slice(0, 10)) : '-');

// Pinjaman milik warga sendiri. `kartu` dari getKartuPinjaman, sama dengan kartu pinjaman yang dilihat pengurus.
// `pengajuan`: { teks, tombol, onTekan } menurut syarat komunitas; null bila bukan mode warga.
export default function PinjamanWarga({ kartu, payments, today, pengajuan, bisaBayar, sedangDiperiksa, onBayar, onBuka }) {
  const [jadwal, setJadwal] = useState('');
  const [riwayat, setRiwayat] = useState(false);
  const [cicilan, setCicilan] = useState('');
  const jalan = l => BERJALAN.includes(l.loan.status);
  const daftar = [...kartu.loans.filter(jalan), ...kartu.loans.filter(l => !jalan(l))];
  const adaBayar = bisaBayar && daftar.some(({ loan }) => loan.status === 'AKTIF' && !sedangDiperiksa(loan.id));
  const nunggak = daftar.map(({ loan }) => getTunggakan(loan, payments, today)).filter(t => t.nunggak);
  return (
    <div className="simw">
      <section className="hd-kartu simw-saldo" aria-label="Ringkasan pinjaman">
        {kartu.totalDipinjam > 0 ? (
          <>
            <small>Sisa pinjaman Anda</small>
            <b>{fmt(kartu.totalSisa)}</b>
            <div className="simw-pecah">
              <div><small>Sudah dibayar</small><b>{fmt(kartu.totalDibayar)}</b></div>
              <div><small>Total dipinjam</small><b>{fmt(kartu.totalDipinjam)}</b></div>
            </div>
            {kartu.countJasa > 0 && <p>Jasa/admin dibayar {fmt(kartu.totalJasa)} ({kartu.countJasa} kali)</p>}
            {nunggak.length > 1 && <p className="telat">Total menunggak {fmt(nunggak.reduce((n, t) => n + t.nominal, 0))} dari {nunggak.length} pinjaman</p>}
          </>
        ) : <b className="biasa">Belum ada pinjaman berjalan</b>}
        {pengajuan?.teks && <p>{pengajuan.teks}</p>}
        {pengajuan?.tombol && <div className="simw-tombol"><button type="button" className={adaBayar ? 'hd-garis' : 'hd-buat'} onClick={pengajuan.onTekan}>{pengajuan.tombol}</button></div>}
      </section>

      {daftar.length > 0 && (
        <section className="hd-kartu" aria-label="Pinjaman saya">
          <h2 className="simw-judul">Pinjaman saya</h2>
          <ul className="hd-daftar">{daftar.map(({ loan, jumlah, sisa, pct }) => {
            const [label, warna] = STATUS[loan.status] || [loan.status, ''];
            const t = getTanggalTampilPinjaman(loan), bunga = sisaBunga(loan), aktif = BERJALAN.includes(loan.status);
            return (
              <li key={loan.id}>
                <button type="button" className="hd-baris" onClick={() => onBuka(loan.id)}>
                  <span className="hd-isi"><b>{fmt(jumlah)}</b><small>{loan.tujuan || 'Pinjaman'}, {t.label.toLowerCase()} {tgl(t.tanggal)}</small>{loan.alasan_tolak && <small className="alasan">Alasan: {loan.alasan_tolak}</small>}</span>
                  <span className={`sim-tanda ${warna}`}>{label}</span><Panah />
                </button>
                {aktif && (
                  <div className="simw-pinjam">
                    <div className="simw-batang"><i style={{ width: `${pct}%` }} /></div>
                    <div className="simw-sisa">
                      <span>Sisa {fmt(sisa)}{bunga > 0 && ` + bunga ${fmt(bunga)}`}</span>
                      <button type="button" aria-expanded={jadwal === loan.id} onClick={() => setJadwal(j => (j === loan.id ? '' : loan.id))}>{jadwal === loan.id ? 'Tutup jadwal' : 'Lihat jadwal cicilan'}</button>
                    </div>
                    <TunggakanBadge tunggakan={getTunggakan(loan, payments, today)} style={{ fontSize: 13 }} />
                    {jadwal === loan.id && <JadwalCicilan loan={loan} jadwal={getJadwalCicilan(loan, payments, today)} />}
                    {bisaBayar && loan.status === 'AKTIF' && (sedangDiperiksa(loan.id)
                      ? <div className="simw-tunggu">Pembayaran sedang diperiksa pengurus</div>
                      : <button type="button" className="hd-buat" onClick={() => onBayar(loan)}>Bayar angsuran</button>)}
                  </div>
                )}
              </li>
            );
          })}</ul>
        </section>
      )}

      {kartu.cicilan.length > 0 && (
        <section className="hd-kartu" aria-label="Riwayat cicilan">
          <div className="hd-daftar"><button type="button" className="hd-baris simw-buka" aria-expanded={riwayat} onClick={() => setRiwayat(r => !r)}>
            <span className="hd-isi"><b>Riwayat cicilan</b><small>{kartu.cicilan.length} pembayaran, {fmt(kartu.totalDibayar)}</small></span><Panah />
          </button></div>
          {riwayat && <ul className="hd-daftar">{[...kartu.cicilan].reverse().map(({ id, payment: p, loan, tanggal, jumlah, sisa, sebelumAplikasi }) => {
            const isi = <><span className="hd-isi"><b>{sebelumAplikasi ? 'Dibayar sebelum aplikasi' : tgl(tanggal)}</b><small>Pinjaman {fmt(loan.jumlah || 0)}{loan.tujuan && `, ${loan.tujuan}`}</small></span><span className="simw-kanan"><span className="hd-uang">{fmt(jumlah)}</span><small>{sisa > 0 ? `Sisa ${fmt(sisa)}` : 'Lunas'}</small></span></>;
            if (!p) return <li key={id}><div className="hd-baris">{isi}</div></li>;
            const ket = stripBatchMarker(p.keterangan), bukti = p.bukti || p.bukti_url;
            return (
              <li key={id}>
                <button type="button" className="hd-baris" aria-expanded={cicilan === id} onClick={() => setCicilan(c => (c === id ? '' : id))}>{isi}</button>
                {cicilan === id && <div className="simw-bukti">Metode: {p.metode || '-'}{ket && <div>Keterangan: {ket}</div>}{bukti && <img src={resolveImageUrl(bukti)} alt="Bukti cicilan" />}</div>}
              </li>
            );
          })}</ul>}
        </section>
      )}
    </div>
  );
}
