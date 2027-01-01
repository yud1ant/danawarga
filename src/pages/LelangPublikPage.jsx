import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import useAuthStore from '../store/authStore';
import PilihBarang, { BatangLelang } from '../components/masjid/PilihBarang';
import { membershipCache } from '../lib/accountMembership';
import { bacaPilihan, ringkasLelang, susunPilihan, teksIkutWa, tulisPilihan } from '../lib/lelang';
import { lihatLelang } from '../lib/lelangRpc';
import { useHeadRingan } from '../seo/pasangHead';
import { fmt, fmtDate } from '../utils';
import './BuktiPage.css';
import './LaporanJumatPublikPage.css';

// Halaman publik lelang amal, dibuka dari WA tanpa login. Tanpa nama peserta.
export default function LelangPublikPage() {
  const { kode } = useParams();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { user, isLoggedIn } = useAuthStore();
  useHeadRingan('/lelang', { title: 'Lelang Amal Masjid | DANAWARGA', description: 'Galang dana kebutuhan masjid.', robots: 'noindex, nofollow', skipSchema: true });
  const [hasil, setHasil] = useState({ status: 'muat' });
  const [pilih, setPilih] = useState(() => bacaPilihan(params.get('pilih')));

  const muat = useCallback(async () => {
    try {
      const data = await lihatLelang(kode);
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
  const r = data && ringkasLelang(data);
  const { baris, total } = susunPilihan(data, pilih);
  const bawa = tulisPilihan(Object.fromEntries(baris.map(b => [b.id, b.ambil])));
  const anggota = !!(isLoggedIn && data && membershipCache.findByAccount(user?.account_id).some(m => m.tenant_id === data.tenant && m.aktif !== false && !['pending', 'pending_join', 'rejected', 'ditolak'].includes(m.status)));
  const tujuan = data && `/lelang?${new URLSearchParams({ buka: data.kode, k: data.tenant, ...(bawa && { pilih: bawa }) })}`;
  const gabung = data && `/join?${new URLSearchParams({ tenant: data.tenant, ref: data.ref || '', lelang: data.kode, ...(bawa && { pilih: bawa }) })}`;
  const sebutan = (data?.sebutan || 'Jamaah').toLowerCase();
  const terbuka = data && !data.tutup && !r.lengkap;

  return (
    <main className="bukti">
      <div className="bukti-isi">
        <div className="bukti-kartu" aria-live="polite">
          {status === 'muat' && <div className="bukti-tunggu">Membuka lelang…</div>}
          {status === 'gagal' && <div className="bukti-tunggu">Lelang belum bisa dibuka karena koneksi bermasalah.<button type="button" className="bukti-tombol" onClick={ulang}>Coba lagi</button></div>}
          {status === 'kosong' && <div className="bukti-tunggu"><h1 className="lapj-judul">Lelang tidak ditemukan</h1>Link mungkin terpotong saat disalin, atau lelangnya sudah dihapus. Minta link terbaru ke pengurus masjid.</div>}
          {status === 'ada' && (
            <>
              <header className="lapj-kepala">
                <span className="lapj-ikon" aria-hidden="true">🕌</span>
                <h1>{data.judul}</h1>
                <p>Lelang Amal {data.nama}</p>
                {data.batas && <small>Sampai {fmtDate(data.batas)}</small>}
              </header>
              <div style={{ padding: 16 }}>
                {data.keterangan && <p style={{ margin: '0 0 14px', fontSize: 14, lineHeight: 1.6, color: '#334155', whiteSpace: 'pre-line', overflowWrap: 'anywhere' }}>{data.keterangan}</p>}
                <div style={{ fontSize: 26, fontWeight: 900, color: '#15803d' }}>{fmt(r.sanggup)}</div>
                <div style={{ fontSize: 13, color: '#475569' }}>disanggupi dari {fmt(r.target)} ({r.persenSanggup}%)</div>
                <BatangLelang target={r.target} sanggup={r.sanggup} terima={r.terima} />
                <div className="lel-kunci"><span>Disanggupi</span><span>Sudah diterima {fmt(r.terima)}</span></div>
                {data.tutup && <p style={{ margin: '12px 0 0', fontSize: 14, fontWeight: 700, color: '#b45309' }}>Lelang ini sudah selesai. Terima kasih untuk semua yang ikut.</p>}
                {!data.tutup && r.lengkap && <p style={{ margin: '12px 0 0', fontSize: 14, fontWeight: 700, color: '#15803d' }}>Alhamdulillah, semua kebutuhan sudah disanggupi.</p>}
                <h2 style={{ margin: '18px 0 10px', fontSize: 15, fontWeight: 800 }}>{terbuka ? 'Pilih yang ingin Anda bantu' : 'Kebutuhan'}</h2>
                <PilihBarang barang={data.barang} pilih={pilih} onUbah={terbuka ? (id, n) => setPilih(p => ({ ...p, [id]: n })) : undefined} />
                {terbuka && (
                  <>
                    <div className="lel-total"><span>Total</span><b>{fmt(total)}</b></div>
                    {anggota ? (
                      <button type="button" className="lel-tombol" onClick={() => navigate('/hub', { state: { tujuan } })}>Ikut lelang</button>
                    ) : (
                      <>
                        {data.ref && <Link className="lel-tombol" to={gabung}>Gabung jadi {sebutan}</Link>}
                        {!isLoggedIn && <Link className="lel-tombol kedua" to="/login" state={{ tujuan }}>Sudah jadi {sebutan}? Masuk</Link>}
                        {data.wa && (baris.length > 0
                          ? <a className="lel-wa" href={`https://wa.me/${data.wa}?text=${encodeURIComponent(teksIkutWa(data, baris))}`} target="_blank" rel="noopener noreferrer">Ikut tanpa daftar, lewat WA panitia</a>
                          : <p className="lel-wa redup">Tidak mau mendaftar? Isi jumlahnya dulu, lalu kirim lewat WA panitia.</p>)}
                      </>
                    )}
                  </>
                )}
              </div>
            </>
          )}
        </div>
        {status === 'ada' && <p className="bukti-ket">Angka dibaca langsung dari catatan masjid saat halaman ini dibuka. Nama peserta tidak ditampilkan.</p>}
        <footer className="bukti-kaki">Dicatat dengan DANAWARGA, aplikasi kas masjid gratis<Link className="bukti-tombol" to="/">Buka DANAWARGA</Link></footer>
      </div>
    </main>
  );
}
