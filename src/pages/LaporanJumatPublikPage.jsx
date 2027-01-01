import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { labelPeriode, tglPanjang } from '../lib/laporan/laporanJumat';
import { lihatLaporanJumat } from '../lib/linkLaporanJumat';
import { useHeadRingan } from '../seo/pasangHead';
import { fmt, todayStr } from '../utils';
import './BuktiPage.css';
import './LaporanJumatPublikPage.css';

const Rincian = ({ judul, total, kelas, items, kosong }) => (
  <dl className="bukti-data bukti-item lapj-rinci">
    <div className={`bukti-jumlah ${kelas}`}><dt>{judul}</dt><dd>{fmt(total)}</dd></div>
    {items.length === 0 && <div><dt className="lapj-redup">{kosong}</dt></div>}
    {items.map(g => <div key={g.nama}><dt>{g.nama}{g.transaksi > 1 && <small>{g.transaksi} kali</small>}</dt><dd>{fmt(g.total)}</dd></div>)}
  </dl>
);

// Halaman publik: jamaah membuka laporan kas satu Jumat dari grup WA tanpa login. Tanpa nama donatur.
export default function LaporanJumatPublikPage() {
  const { kode } = useParams();
  useHeadRingan('/laporan-jumat', { title: 'Laporan Kas Masjid | DANAWARGA', description: 'Laporan kas masjid untuk jamaah.', robots: 'noindex, nofollow', skipSchema: true });
  const [hasil, setHasil] = useState({ status: 'muat' });

  const muat = useCallback(async () => {
    try {
      const data = await lihatLaporanJumat(kode);
      return data.ada ? { status: 'ada', data } : { status: 'kosong' };
    } catch {
      return { status: 'gagal' };
    }
  }, [kode]);

  useEffect(() => {
    let aktif = true;
    muat().then(h => { if (aktif) setHasil(h); });
    return () => { aktif = false; };
  }, [muat]);

  const ulang = async () => { setHasil({ status: 'muat' }); setHasil(await muat()); };
  const { status, data } = hasil;

  return (
    <main className="bukti">
      <div className="bukti-isi">
        <div className="bukti-kartu" aria-live="polite">
          {status === 'muat' && <div className="bukti-tunggu">Membuka laporan…</div>}

          {status === 'gagal' && (
            <div className="bukti-tunggu">
              Laporan belum bisa dibuka karena koneksi bermasalah.
              <button type="button" className="bukti-tombol" onClick={ulang}>Coba lagi</button>
            </div>
          )}

          {status === 'kosong' && (
            <div className="bukti-tunggu">
              <h1 className="lapj-judul">Laporan tidak ditemukan</h1>
              Link mungkin terpotong saat disalin, atau pengurus masjid mematikan link laporan. Minta link terbaru ke bendahara masjid.
            </div>
          )}

          {status === 'ada' && (
            <>
              <header className="lapj-kepala">
                <span className="lapj-ikon" aria-hidden="true">🕌</span>
                <h1>{data.nama}</h1>
                <p>Laporan Jumat, {tglPanjang(data.jumat)}</p>
                <small>Periode {labelPeriode(data.dari, data.sampai)}</small>
              </header>
              <div className="bukti-total"><small>Saldo akhir</small><strong>{fmt(data.akhir)}</strong></div>
              <dl className="bukti-data">
                <div><dt>Saldo awal</dt><dd>{fmt(data.awal)}</dd></div>
                <div><dt>Pemasukan</dt><dd className="lapj-masuk">+ {fmt(data.masuk)}</dd></div>
                <div><dt>Pengeluaran</dt><dd className="lapj-keluar">− {fmt(data.keluar)}</dd></div>
              </dl>
              <Rincian judul="Pemasukan" total={data.masuk} kelas="lapj-masuk" items={data.masukPer || []} kosong="Belum ada pemasukan pekan ini." />
              <Rincian judul="Pengeluaran" total={data.keluar} kelas="lapj-keluar" items={data.keluarPer || []} kosong="Tidak ada pengeluaran pekan ini." />
              {data.dana?.length > 0 && (
                <dl className="bukti-data bukti-item lapj-rinci">
                  <div className="bukti-jumlah"><dt>Saldo per dana</dt></div>
                  {data.dana.map(d => <div key={d.id}><dt>{d.nama}</dt><dd>{fmt(d.akhir)}</dd></div>)}
                </dl>
              )}
            </>
          )}
        </div>

        {status === 'ada' && (
          <p className="bukti-ket">
            {data.sampai >= todayStr() && <b className="lapj-belum">Pekan ini belum selesai, angkanya masih bisa bertambah. </b>}
            Angka dibaca langsung dari catatan kas masjid saat halaman ini dibuka. Nama donatur tidak ditampilkan.
          </p>
        )}

        <footer className="bukti-kaki">
          Dicatat dengan DANAWARGA, aplikasi kas masjid gratis
          <Link className="bukti-tombol" to="/">Buka DANAWARGA</Link>
        </footer>
      </div>
    </main>
  );
}
