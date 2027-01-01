import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { lihatBukti } from '../lib/linkBukti';
import { useHeadRingan } from '../seo/pasangHead';
import { fmt, fmtDate, fmtMonth } from '../utils';
import './BuktiPage.css';

const Ikon = ({ d }) => (
  <span aria-hidden="true">
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d={d} /></svg>
  </span>
);

// Halaman publik: siapa pun yang memegang link bisa mengecek bahwa setoran benar tercatat.
export default function BuktiPage() {
  const { kode } = useParams();
  useHeadRingan('/bukti', { title: 'Bukti Setoran | DANAWARGA', description: 'Cek keaslian bukti setoran yang dicatat di DANAWARGA.', robots: 'noindex, nofollow', skipSchema: true });
  const [hasil, setHasil] = useState({ status: 'muat' });

  const muat = useCallback(async () => {
    try {
      const data = await lihatBukti(kode);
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
  const keluar = data?.arah === 'keluar'; // pencairan arisan

  return (
    <main className="bukti">
      <div className="bukti-isi">
        <div className="bukti-merek"><img src="/logo-danawarga-192.png" alt="" width="28" height="28" />DANAWARGA</div>

        <div className="bukti-kartu" aria-live="polite">
          {status === 'muat' && <div className="bukti-tunggu">Memeriksa bukti…</div>}

          {status === 'gagal' && (
            <div className="bukti-tunggu">
              Bukti belum bisa diperiksa karena koneksi bermasalah.
              <button type="button" className="bukti-tombol" onClick={ulang}>Coba lagi</button>
            </div>
          )}

          {status === 'kosong' && (
            <>
              <div className="bukti-status bukti-kosong">
                <Ikon d="M6 6l12 12M18 6L6 18" />
                <div><h1>Bukti tidak ditemukan</h1><p>Tidak ada transaksi tercatat dengan link ini</p></div>
              </div>
              <div className="bukti-sebab">
                <p>Kemungkinan penyebabnya:</p>
                <ul>
                  <li>Transaksinya sudah dibatalkan pengurus</li>
                  <li>Link terpotong saat disalin</li>
                  <li>Komunitas menonaktifkan link bukti</li>
                  <li>Pesannya bukan dari pengurus</li>
                </ul>
                <p>Tanyakan ke bendahara komunitas Anda dan sebutkan kode di pesan.</p>
              </div>
            </>
          )}

          {status === 'ada' && (
            <>
              <div className="bukti-status bukti-asli">
                <Ikon d="M5 13l4 4L19 7" />
                <div><h1>Bukti asli</h1><p>{keluar ? 'Pencairan arisan' : 'Setoran'} ini tercatat di kas komunitas</p></div>
              </div>
              <div className="bukti-total"><small>{keluar ? 'Total dicairkan' : 'Total diterima'}</small><strong>{fmt(data.total)}</strong></div>
              <dl className="bukti-data">
                <div><dt>Komunitas</dt><dd>{data.komunitas}</dd></div>
                <div><dt>{keluar ? 'Penerima' : 'Penyetor'}</dt><dd>{data.warga}</dd></div>
                <div><dt>Tanggal</dt><dd>{fmtDate(data.tanggal)}</dd></div>
                <div><dt>Metode</dt><dd>{data.metode === 'transfer' ? 'Transfer' : 'Tunai'}</dd></div>
                <div><dt>Kode</dt><dd>{data.kode}</dd></div>
              </dl>
              <dl className="bukti-data bukti-item">
                {(data.item || []).map((item, i) => (
                  <div key={i}>
                    <dt>{item.jenis}{item.nama ? `: ${item.nama}` : ''}{item.bulan?.length > 0 && <small>{item.bulan.map(fmtMonth).join(', ')}</small>}</dt>
                    <dd>{fmt(item.jumlah)}</dd>
                  </div>
                ))}
                <div className="bukti-jumlah"><dt>Total</dt><dd>{fmt(data.total)}</dd></div>
              </dl>
            </>
          )}
        </div>

        {status === 'ada' && <p className="bukti-ket">Cocokkan total dan kode di atas dengan pesan yang Anda terima. Nama disamarkan untuk menjaga privasi.</p>}

        <footer className="bukti-kaki">
          Dicatat dengan DANAWARGA, aplikasi kas warga gratis
          <Link className="bukti-tombol" to="/">Buka DANAWARGA</Link>
        </footer>
      </div>
    </main>
  );
}
