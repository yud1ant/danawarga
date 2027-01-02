import { fmt, fmtDate, fmtMonth } from '../../utils';
import { KotakCari } from '../DaftarWargaParts';
import { GantiHalaman, Panah, PilihSaring } from '../HalamanDaftar';
import '../../pages/DaftarWarga.css';
import './DaftarTransaksi.css';

// Bulan yang dilihat beserta uang masuk dan keluarnya. `total` kosong selama pencarian belum selesai.
export function RingkasanPeriode({ dari, sampai, bulan, semuaBulan, total, onGanti }) {
  const pilihan = bulan.map(id => ({ id, label: fmtMonth(id) }));
  const isi = daftar => daftar.map(p => <option key={p.id} value={p.id}>{p.label}</option>);
  return (
    <section className="trx-ringkas" aria-label="Ringkasan uang">
      {semuaBulan ? <p className="trx-bulan semua">Semua bulan</p> : (
        <div className="trx-bulan" role="group" aria-label="Periode transaksi">
          <select aria-label="Bulan mulai" value={dari} onChange={e => onGanti('from', e.target.value)}>{isi(pilihan)}</select>
          <span>sampai</span>
          <select aria-label="Bulan sampai" value={sampai} onChange={e => onGanti('to', e.target.value)}>{isi(pilihan.filter(p => p.id >= dari))}</select>
        </div>
      )}
      <div className="trx-uang">
        <div><small>Masuk</small><b className="masuk">{total ? fmt(total.masuk) : '-'}</b></div>
        <div><small>Keluar</small><b className="keluar">{total ? fmt(total.keluar) : '-'}</b></div>
      </div>
    </section>
  );
}

// Daftar transaksi untuk admin dan bendahara. `cari` kosong berarti perannya tidak punya pencarian.
export default function DaftarTransaksi({ cari, jenis, iuran, pesan, jumlah, items, namaKas, namaWarga, keterangan, onBuka, halaman, totalHalaman, onHalaman }) {
  const mencari = Boolean(cari?.teks.trim());
  return (
    <section className="hd-kartu" aria-label="Daftar transaksi">
      {cari && <div className="hd-cari"><KotakCari value={cari.teks} onChange={cari.onTeks} placeholder="Cari nama atau keterangan" /></div>}
      {mencari && <label className="trx-cek"><input type="checkbox" checked={cari.semuaBulan} onChange={e => cari.onSemuaBulan(e.target.checked)} />Cari di semua bulan</label>}
      <PilihSaring label="Jenis" nilai={jenis.nilai} pilihan={jenis.pilihan} onPilih={jenis.onPilih} />
      {iuran && iuran.pilihan.length > 0 && (
        <>
          <PilihSaring label="Iuran" nilai={iuran.nilai} pilihan={[{ id: 'SEMUA', label: 'Semua' }, ...iuran.pilihan.map(o => ({ id: o.id, label: o.nama }))]} onPilih={iuran.onPilih} />
          <PilihSaring label="Bulan" nilai={iuran.dasar} pilihan={[{ id: 'PAYMENT', label: 'Saat dibayar' }, { id: 'IURAN', label: 'Bulan iurannya' }]} onPilih={iuran.onDasar} />
        </>
      )}
      {pesan ? <div className="hd-kosong" role="status">{pesan}</div> : jumlah === 0 ? (
        <div className="hd-kosong" role="status"><b>{mencari ? 'Tidak ada yang cocok' : 'Belum ada transaksi'}</b>{mencari ? 'Coba kata lain, atau cari di semua bulan.' : 'Tidak ada transaksi di bulan dan jenis ini.'}</div>
      ) : (
        <>
          <p className="trx-jumlah" role="status">{jumlah} transaksi{mencari && cari.semuaBulan ? ', semua bulan' : ''}</p>
          <ul className="hd-daftar">{items.map((t, i) => {
            const masuk = t.jenis === 'MASUK';
            return (
              <li key={t.id} className={t._date !== items[i - 1]?._date ? 'trx-baru' : undefined}>
                {t._date !== items[i - 1]?._date && <h2 className="trx-tanggal">{fmtDate(t._date)}</h2>}
                <button type="button" className="hd-baris" onClick={() => onBuka(t)}>
                  <span className="hd-isi">
                    <b>{keterangan(t)}</b>
                    <small>{[namaKas[t.dana] || t.dana, t.warga_id && (t.search_warga_name || namaWarga(t.warga_id))].filter(Boolean).join(', ')}</small>
                    {t.talangan && <small className="trx-talangan">{t.talangan.type === 'BAILOUT' ? 'Ditalangi oleh' : 'Pelunasan ke'} {t.talangan.source}</small>}
                  </span>
                  <span className={`hd-uang${masuk ? '' : ' keluar'}`}>{masuk ? '+' : '−'}{fmt(t.jumlah)}</span><Panah />
                </button>
              </li>
            );
          })}</ul>
          <GantiHalaman halaman={halaman} total={totalHalaman} onGanti={onHalaman} />
        </>
      )}
    </section>
  );
}
