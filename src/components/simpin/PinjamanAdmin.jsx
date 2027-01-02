import { useState } from 'react';
import { fmt, fmtDate } from '../../utils';
import { sisaBunga } from '../../lib/bungaPinjaman';
import { getRekapPinjamanPerWarga } from '../../lib/kartuPinjaman';
import { getWargaTerkunci } from '../../lib/kunciPinjaman';
import { getRingkasanTunggakan, getTanggalTampilPinjaman, getTunggakan } from '../../lib/tunggakanPinjaman';
import { KotakCari } from '../DaftarWargaParts';
import { Panah, TabDaftar } from '../HalamanDaftar';
import { TunggakanBadge } from '../KartuPinjaman';
import { KunciBadge } from '../KunciPinjaman';
import GantiHalaman from './GantiHalaman';
import '../../pages/DaftarWarga.css';
import './SimpinAdmin.css';

const PER_HALAMAN = 10;
const STATUS = {
  SEMUA: ['Semua'], NUNGGAK: ['Menunggak'],
  PENDING: ['Menunggu', 'tunggu'], MENUNGGU_BENDAHARA: ['Menunggu bendahara', 'tunggu'], DISETUJUI: ['Disetujui, belum cair', 'tunggu'],
  AKTIF: ['Berjalan', 'jalan'], TERLAMBAT: ['Terlambat', 'gagal'], LUNAS: ['Lunas', 'lunas'], DITOLAK: ['Ditolak', 'gagal'],
};
const Kosong = ({ q }) => <div className="hd-kosong"><b>{q ? 'Nama tidak ditemukan' : 'Tidak ada pinjaman'}</b>{q ? 'Coba nama lain.' : 'Belum ada yang cocok dengan status ini.'}</div>;

// Pinjaman untuk admin dan bendahara. Semua angka dari hitungan yang sama dengan kartu pinjaman.
export default function PinjamanAdmin({ loans, payments, loanUnlocks, settings, today, statuses, isAdmin, isBendahara, setModal, onKartu }) {
  const [fs, setFs] = useState('SEMUA');
  const [mode, setMode] = useState('pinjaman');
  const [cari, setCari] = useState('');
  const [halaman, setHalaman] = useState(1);
  const ganti = atur => nilai => { atur(nilai); setHalaman(1); };
  const pilihStatus = ganti(setFs);

  const tunggakan = getRingkasanTunggakan(loans, payments, today);
  const nunggak = new Map(tunggakan.warga.map(row => [row.warga_id, row]));
  const rekap = getRekapPinjamanPerWarga(loans, fs === 'NUNGGAK' ? 'SEMUA' : fs);
  const q = cari.trim().toLowerCase();

  let semua;
  if (mode === 'warga') {
    semua = fs === 'NUNGGAK'
      ? rekap.rows.filter(row => nunggak.has(row.warga_id)).sort((a, b) => nunggak.get(b.warga_id).nominal - nunggak.get(a.warga_id).nominal)
      : rekap.rows;
    if (q) semua = semua.filter(row => row.nama.toLowerCase().includes(q));
  } else {
    semua = loans
      .filter(l => fs === 'SEMUA' || (fs === 'NUNGGAK' ? getTunggakan(l, payments, today).nunggak : l.status === fs))
      .sort((a, b) => (b.tanggal || '').localeCompare(a.tanggal || '') || (b.created_at || b.id || '').localeCompare(a.created_at || a.id || ''));
  }
  const jumlah = Math.max(1, Math.ceil(semua.length / PER_HALAMAN));
  const kini = Math.min(halaman, jumlah);
  const tampil = semua.slice((kini - 1) * PER_HALAMAN, kini * PER_HALAMAN);
  const terkunci = mode === 'warga' ? getWargaTerkunci({ loans, payments, unlocks: loanUnlocks, settings, today }) : null;
  const telat = tunggakan.countPenunggak > 0;

  const barisPinjaman = l => {
    const pct = l.jumlah > 0 ? Math.round((l.jumlah - l.sisa) / l.jumlah * 100) : 100;
    const tgl = getTanggalTampilPinjaman(l);
    const [label, warna] = STATUS[l.status] || [l.status];
    const perluSetuju = (l.status === 'PENDING' && (isAdmin || (!settings?.approval_2tahap && isBendahara)))
      || (settings?.approval_2tahap && isBendahara && l.status === 'MENUNGGU_BENDAHARA');
    const bisaCair = l.status === 'DISETUJUI' && (settings?.approval_2tahap ? isBendahara : (isAdmin || isBendahara));
    const buka = () => setModal({ type: 'pinjaman_detail', id: l.id });
    return (
      <li key={l.id}>
        <button type="button" className="hd-baris sim-pinjam" onClick={buka}>
          <span className="hd-isi">
            <b>{l.nama_peminjam}</b>
            <small>{fmt(l.jumlah)}, {String(tgl.label).toLowerCase()} {fmtDate(tgl.tanggal)}</small>
            {l.tujuan && <small>{l.tujuan}</small>}
            {l.alasan_tolak && <small className="alasan">Ditolak: {l.alasan_tolak}</small>}
            <TunggakanBadge tunggakan={getTunggakan(l, payments, today)} style={{ marginTop: 6, fontSize: 13 }} />
          </span>
          <span className={`sim-tanda ${warna || ''}`}>{label}</span>
          {['AKTIF', 'TERLAMBAT', 'LUNAS'].includes(l.status) && (
            <span className="sim-bayar">
              <span className="sim-batang"><i style={{ width: `${pct}%` }} /></span>
              <span>Terbayar {pct}%</span>
              <b>{l.status === 'LUNAS' ? 'Lunas' : `Sisa ${fmt(l.sisa)}${sisaBunga(l) > 0 ? ` + bunga ${fmt(sisaBunga(l))}` : ''}`}</b>
            </span>
          )}
        </button>
        {perluSetuju && <div className="sim-aksi"><button type="button" className="sim-garis" onClick={buka}>Periksa pengajuan</button></div>}
        {bisaCair && <div className="sim-aksi"><button type="button" className="sim-garis" onClick={() => setModal({ type: 'pinjaman_cairkan', id: l.id })}>Cairkan pinjaman</button></div>}
      </li>
    );
  };
  const barisWarga = row => (
    <li key={row.warga_id}>
      <button type="button" className="hd-baris" onClick={() => onKartu(row)}>
        <span className="hd-isi">
          <b>{row.nama || '-'}</b>
          <small>{[`${row.countPinjaman} pinjaman`, row.countAktif > 0 && `${row.countAktif} berjalan`, row.countLunas > 0 && `${row.countLunas} lunas`, row.countDitolak > 0 && `${row.countDitolak} ditolak`].filter(Boolean).join(', ')}</small>
          <small>Total dipinjam {fmt(row.totalDipinjam)}</small>
          {nunggak.has(row.warga_id) && <TunggakanBadge tunggakan={{ nunggak: true, ...nunggak.get(row.warga_id) }} style={{ marginTop: 6, marginRight: 4, fontSize: 13 }} />}
          <KunciBadge status={terkunci.get(row.warga_id)} style={{ marginTop: 6, fontSize: 13 }} />
        </span>
        <span className={`sim-uang${row.totalSisa > 0 ? ' sisa' : ''}`}>{row.totalSisa > 0 ? fmt(row.totalSisa) : row.countLunas > 0 ? 'Lunas' : '-'}</span><Panah />
      </button>
    </li>
  );

  return (
    <div className="sim">
      <section className="sim-total" aria-label="Ringkasan pinjaman">
        <div><small>Sisa pinjaman</small><b>{fmt(rekap.ringkasan.totalSisa)}</b><small>{rekap.ringkasan.countPeminjamAktif} peminjam</small></div>
        {telat
          ? <button type="button" aria-label="Tampilkan yang menunggak" onClick={() => pilihStatus('NUNGGAK')}><small>Tunggakan</small><b className="telat">{fmt(tunggakan.totalNominal)}</b><small>{tunggakan.countPenunggak} penunggak ›</small></button>
          : <div><small>Tunggakan</small><b>{fmt(0)}</b><small>Semua lancar</small></div>}
      </section>
      {isAdmin && settings?.pinjaman_aktif !== false && (
        <button type="button" className="hd-buat" onClick={() => setModal({ type: 'pinjaman_atas_nama' })}>+ Ajukan pinjaman untuk warga</button>
      )}
      <section className="hd-kartu" aria-label="Daftar pinjaman">
        <TabDaftar label="Bentuk daftar" nilai={mode} onPilih={ganti(setMode)} pilihan={[{ id: 'pinjaman', label: 'Per pinjaman' }, { id: 'warga', label: 'Per warga' }]} />
        <label className="sim-status">Status
          <select value={fs} onChange={e => pilihStatus(e.target.value)}>{statuses.map(s => <option key={s} value={s}>{STATUS[s]?.[0] || s}</option>)}</select>
        </label>
        {mode === 'warga' && <div className="hd-cari"><KotakCari value={cari} onChange={ganti(setCari)} placeholder="Cari nama warga" /></div>}
        {tampil.length ? <ul className="hd-daftar">{tampil.map(mode === 'warga' ? barisWarga : barisPinjaman)}</ul> : <Kosong q={mode === 'warga' && q} />}
        <GantiHalaman halaman={kini} total={jumlah} onGanti={setHalaman} />
        {mode === 'warga' && <p className="sim-catatan">Total pernah dipinjam {fmt(rekap.ringkasan.totalDipinjam)} dari {rekap.ringkasan.countDipinjam} pinjaman.</p>}
      </section>
    </div>
  );
}
