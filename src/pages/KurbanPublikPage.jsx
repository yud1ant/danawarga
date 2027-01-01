import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import useAuthStore from '../store/authStore';
import PilihSlot from '../components/masjid/PilihSlot';
import { membershipCache } from '../lib/accountMembership';
import { ringkasKurban, susunSlot, teksIkutKurbanWa } from '../lib/kurban';
import { lihatKurban } from '../lib/kurbanRpc';
import { bacaPilihan, tulisPilihan } from '../lib/lelang';
import { useHeadRingan } from '../seo/pasangHead';
import { fmt, fmtDate } from '../utils';
import './BuktiPage.css';
import './LaporanJumatPublikPage.css';

// Halaman publik patungan kurban, dibuka dari WA tanpa login. Tanpa nama peserta.
export default function KurbanPublikPage() {
  const { kode } = useParams();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { user, isLoggedIn } = useAuthStore();
  useHeadRingan('/kurban', { title: 'Patungan Kurban Masjid | DANAWARGA', description: 'Slot kurban yang masih tersedia.', robots: 'noindex, nofollow', skipSchema: true });
  const [hasil, setHasil] = useState({ status: 'muat' });
  const [pilih, setPilih] = useState(() => bacaPilihan(params.get('pilih')));

  const muat = useCallback(async () => {
    try {
      const data = await lihatKurban(kode);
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
  const r = data && ringkasKurban(data);
  const { baris, slot, total } = susunSlot(data, pilih);
  const bawa = tulisPilihan(Object.fromEntries(baris.map(h => [h.id, h.ambil])));
  const anggota = !!(isLoggedIn && data && membershipCache.findByAccount(user?.account_id).some(m => m.tenant_id === data.tenant && m.aktif !== false && !['pending', 'pending_join', 'rejected', 'ditolak'].includes(m.status)));
  const tujuan = data && `/kurban?${new URLSearchParams({ buka: data.kode, k: data.tenant, ...(bawa && { pilih: bawa }) })}`;
  const gabung = data && `/join?${new URLSearchParams({ tenant: data.tenant, ref: data.ref || '', kurban: data.kode, ...(bawa && { pilih: bawa }) })}`;
  const sebutan = (data?.sebutan || 'Jamaah').toLowerCase();
  const terbuka = data && !data.tutup && !r.penuh;

  return (
    <main className="bukti">
      <div className="bukti-isi">
        <div className="bukti-kartu" aria-live="polite">
          {status === 'muat' && <div className="bukti-tunggu">Membuka patungan kurban…</div>}
          {status === 'gagal' && <div className="bukti-tunggu">Belum bisa dibuka karena koneksi bermasalah.<button type="button" className="bukti-tombol" onClick={ulang}>Coba lagi</button></div>}
          {status === 'kosong' && <div className="bukti-tunggu"><h1 className="lapj-judul">Kurban tidak ditemukan</h1>Link mungkin terpotong saat disalin, atau datanya sudah dihapus. Minta link terbaru ke pengurus masjid.</div>}
          {status === 'ada' && (
            <>
              <header className="lapj-kepala">
                <span className="lapj-ikon" aria-hidden="true">🐄</span>
                <h1>{data.judul}</h1>
                <p>Patungan kurban {data.nama}</p>
                {data.batas && <small>Mendaftar sampai {fmtDate(data.batas)}</small>}
              </header>
              <div style={{ padding: 16 }}>
                {data.keterangan && <p style={{ margin: '0 0 14px', fontSize: 14, lineHeight: 1.6, color: '#334155', whiteSpace: 'pre-line', overflowWrap: 'anywhere' }}>{data.keterangan}</p>}
                <div style={{ fontSize: 22, fontWeight: 900, color: '#15803d' }}>{r.penuh ? 'Semua slot sudah terisi' : `Sisa ${r.sisa} slot`}</div>
                <div style={{ fontSize: 13, color: '#475569' }}>Terisi {r.terisi} dari {r.slot} slot, {r.ekor} hewan{data.batas_lunas && `. Boleh dicicil, lunas sampai ${fmtDate(data.batas_lunas)}`}</div>
                {data.tutup && <p style={{ margin: '12px 0 0', fontSize: 14, fontWeight: 700, color: '#b45309' }}>Pendaftaran kurban ini sudah ditutup.</p>}
                <h2 style={{ margin: '18px 0 10px', fontSize: 15, fontWeight: 800 }}>{terbuka ? 'Pilih slot kurban' : 'Hewan kurban'}</h2>
                <PilihSlot hewan={data.hewan} pilih={pilih} onUbah={terbuka ? (id, n) => setPilih(p => ({ ...p, [id]: n })) : undefined} />
                {terbuka && (
                  <>
                    <div className="lel-total"><span>Total{slot > 0 && ` ${slot} slot`}</span><b>{fmt(total)}</b></div>
                    {anggota ? (
                      <button type="button" className="lel-tombol" onClick={() => navigate('/hub', { state: { tujuan } })}>Ambil slot</button>
                    ) : (
                      <>
                        {data.ref && <Link className="lel-tombol" to={gabung}>Gabung jadi {sebutan}</Link>}
                        {!isLoggedIn && <Link className="lel-tombol kedua" to="/login" state={{ tujuan }}>Sudah jadi {sebutan}? Masuk</Link>}
                        {data.wa && (baris.length > 0
                          ? <a className="lel-wa" href={`https://wa.me/${data.wa}?text=${encodeURIComponent(teksIkutKurbanWa(data, baris))}`} target="_blank" rel="noopener noreferrer">Ikut tanpa daftar, lewat WA panitia</a>
                          : <p className="lel-wa redup">Tidak mau mendaftar? Pilih slotnya dulu, lalu kirim lewat WA panitia.</p>)}
                      </>
                    )}
                  </>
                )}
              </div>
            </>
          )}
        </div>
        {status === 'ada' && <p className="bukti-ket">Slot dibaca langsung dari catatan masjid saat halaman ini dibuka. Nama peserta tidak ditampilkan.</p>}
        <footer className="bukti-kaki">Dicatat dengan DANAWARGA, aplikasi kas masjid gratis<Link className="bukti-tombol" to="/">Buka DANAWARGA</Link></footer>
      </div>
    </main>
  );
}
