import { useCallback, useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import TamuForm from '../components/TamuForm';
import { unggahKtp } from '../lib/fotoKtp';
import { bukaFormTamu, daftarHimbauan, kirimFormTamu, waktu } from '../lib/tamu';
import { useSeoHead } from '../seo/useSeoHead';
import './BuktiPage.css';

const SEBAB = {
  sudah_diisi: ['Formulir sudah diisi', 'Data tamu untuk link ini sudah dikirim. Bila ada yang perlu diubah, hubungi tuan rumah.'],
  hangus: ['Link sudah tidak berlaku', 'Batas waktu mengisi sudah lewat. Minta link baru ke tuan rumah atau pengurus.'],
  tidak_ada: ['Link tidak berlaku', 'Link mungkin terpotong saat disalin atau sudah dibatalkan. Minta link baru ke tuan rumah atau pengurus.'],
};

// Halaman publik: tamu mengisi sendiri tanpa akun. Data yang sudah masuk tidak bisa dibaca lagi dari sini.
export default function TamuIsiPage() {
  const { kode } = useParams();
  useSeoHead('/tamu', { title: 'Isi Data Tamu | DANAWARGA', description: 'Formulir data tamu menginap.', robots: 'noindex, nofollow', skipSchema: true });
  const [hasil, setHasil] = useState({ status: 'muat' });
  const [setuju, setSetuju] = useState(false);

  const muat = useCallback(async () => {
    const data = await bukaFormTamu(kode);
    if (data.ada) return { status: 'isi', data };
    return data.putus ? { status: 'gagal' } : { status: 'tutup', alasan: data.alasan };
  }, [kode]);

  useEffect(() => {
    let aktif = true;
    muat().then(h => { if (aktif) setHasil(h); });
    return () => { aktif = false; };
  }, [muat]);

  const ulang = async () => { setHasil({ status: 'muat' }); setHasil(await muat()); };
  const { status, data } = hasil;

  const kirim = async (isi, foto) => {
    if (!setuju) return 'Baca himbauan di atas, lalu centang persetujuannya.';
    const k = await unggahKtp(data.wajib_ktp ? foto : null, { kode });
    if (k.galat) return k.galat;
    const h = await kirimFormTamu(kode, { ...isi, ktp: k.tiket, setuju: true });
    if (h.ktp_ulang && foto) foto.tiket = '';
    if (h.ok) { setHasil({ status: 'selesai', data }); window.scrollTo(0, 0); return ''; }
    if (h.sudah) { setHasil({ status: 'tutup', alasan: 'sudah_diisi' }); window.scrollTo(0, 0); return ''; }
    return h.galat || 'Belum terkirim. Coba lagi.';
  };

  const [judul, sebab] = SEBAB[hasil.alasan] || SEBAB.tidak_ada;
  return (
    <main className="bukti">
      <div className="bukti-isi">
        <div className="bukti-merek"><img src="/logo-danawarga-192.png" alt="" width="28" height="28" />DANAWARGA</div>
        <div className="bukti-kartu">
          {status === 'muat' && <div className="bukti-tunggu" role="status">Membuka formulir…</div>}
          {status === 'gagal' && (
            <div className="bukti-tunggu" role="alert">
              Formulir belum bisa dibuka karena koneksi bermasalah.
              <button type="button" className="bukti-tombol" onClick={ulang}>Coba lagi</button>
            </div>
          )}
          {status === 'tutup' && <div className="tm-badan" role="status"><h1>{judul}</h1><p>{sebab}</p></div>}
          {status === 'selesai' && (
            <div className="tm-badan" role="status">
              <h1>Terima kasih, data sudah terkirim</h1>
              <p>Pengurus {data.komunitas} akan memeriksanya. Beri tahu {data.tuan_rumah} bahwa formulir sudah diisi. Halaman ini boleh ditutup.</p>
            </div>
          )}
          {status === 'isi' && (
            <>
              <div className="tm-kepala">
                <h1>Data tamu menginap</h1>
                <p>Tuan rumah: <b>{data.tuan_rumah}</b><br />{data.komunitas}</p>
              </div>
              <div className="tm-badan">
                <TamuForm
                  hariIni={data.hari_ini}
                  tombol="Kirim data tamu"
                  onKirim={kirim}
                  ktp={data.wajib_ktp ? { wajib: true, komunitas: data.komunitas } : undefined}
                  atas={<p>Cukup satu orang yang mengisi untuk satu rombongan. {data.wajib_ktp ? 'Siapkan KTP tamu utama untuk difoto.' : 'Tidak perlu NIK atau foto KTP.'} Link berlaku sampai {waktu(data.sampai)}.</p>}
                  bawah={(
                    <>
                      <section className="tm-himbauan" aria-labelledby="tm-himbauan">
                        <h2 id="tm-himbauan">Himbauan untuk tamu</h2>
                        <ol>{daftarHimbauan(data.himbauan).map((b, i) => <li key={i}>{b}</li>)}</ol>
                      </section>
                      <label className="tm-setuju">
                        <input type="checkbox" checked={setuju} onChange={e => setSetuju(e.target.checked)} />
                        <span>Saya sudah membaca dan akan mematuhi himbauan di atas. Saya setuju data ini dilihat tuan rumah dan pengurus {data.komunitas}, lalu dihapus otomatis 90 hari setelah pulang.{data.wajib_ktp && ' Foto KTP hanya dilihat pengurus dan dihapus 7 hari setelah pulang.'}</span>
                      </label>
                    </>
                  )}
                />
              </div>
            </>
          )}
        </div>
        <footer className="bukti-kaki">Formulir dari DANAWARGA, aplikasi kas dan data warga gratis</footer>
      </div>
    </main>
  );
}
