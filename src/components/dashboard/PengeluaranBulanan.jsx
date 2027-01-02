import { useMemo, useState } from 'react';
import { fmt, fmtDate, fmtMonth } from '../../utils';
import '../HalamanDaftar.css';
import './Dashboard.css';

const AWAL = 5;
const tanggalTxn = t => String(t.tanggal || t.tgl || t.date || t.created_at || '');
const pengeluaranKomunitas = t => {
  const arisan = Boolean(t.arisan_id || t.metadata?.arisan || String(t.dana || '').startsWith('FUND-AR'));
  return t.jenis_txn === 'PENGELUARAN' && t.dana !== 'SAWERAN' && !arisan && !/pencairan\s+pinjaman/i.test(String(t.keterangan || t.ket || ''));
};

export default function PengeluaranBulanan({ txns, funds, bulanIni }) {
  const [bulan, setBulan] = useState(bulanIni);
  const [semua, setSemua] = useState(false);
  const keluar = useMemo(() => (txns || []).filter(pengeluaranKomunitas), [txns]);
  const pilihan = [...new Set([bulanIni, ...keluar.map(t => tanggalTxn(t).slice(0, 7)).filter(b => /^\d{4}-\d{2}$/.test(b))])].sort().reverse();
  const isi = keluar.filter(t => tanggalTxn(t).startsWith(bulan))
    .sort((a, b) => String(b.tanggal || b.tgl || b.created_at || '').localeCompare(String(a.tanggal || a.tgl || a.created_at || '')));
  return (
    <section className="hd-kartu" aria-label="Pengeluaran">
      <div className="dash-kepala">
        <h2>Pengeluaran</h2>
        <select aria-label="Pilih bulan pengeluaran" value={bulan} onChange={e => { setBulan(e.target.value); setSemua(false); }}>{pilihan.map(b => <option key={b} value={b}>{fmtMonth(b)}</option>)}</select>
      </div>
      {isi.length === 0 ? <div className="dash-ket">Belum ada pengeluaran pada {fmtMonth(bulan)}.</div> : (
        <>
          <div className="dash-jumlah"><span>{isi.length} transaksi</span><b>{fmt(isi.reduce((n, t) => n + Number(t.jumlah || 0), 0))}</b></div>
          <ul className="hd-daftar">{(semua ? isi : isi.slice(0, AWAL)).map((t, i) => (
            <li key={t.id || i}><div className="hd-baris">
              <span className="hd-isi"><b>{t.keterangan || t.ket || 'Pengeluaran'}</b><small>{fmtDate(tanggalTxn(t).slice(0, 10))}, {funds.find(f => f.id === t.dana)?.nama || t.dana || 'kas tidak tercatat'}</small></span>
              <span className="hd-uang sisa">{fmt(t.jumlah)}</span>
            </div></li>
          ))}</ul>
          {isi.length > AWAL && <button type="button" className="dash-teks" onClick={() => setSemua(s => !s)}>{semua ? 'Tampilkan 5 terbaru saja' : `Lihat semua (${isi.length})`}</button>}
        </>
      )}
    </section>
  );
}
