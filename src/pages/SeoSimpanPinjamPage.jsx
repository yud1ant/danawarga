import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { BRAND_NAME, LOGO_SRC } from '../constants';
import './SeoArticlePage.css';

const pageTitle = 'Aplikasi Simpan Pinjam Warga untuk Komunitas: Catat Simpanan, Pinjaman, dan Angsuran Lebih Rapi';
const pageDescription = 'DANAWARGA membantu komunitas warga mencatat simpanan, pengajuan pinjaman, angsuran, sisa pinjaman, dan laporan simpan pinjam secara rapi. Bukan aplikasi pinjol, hanya alat pencatatan internal komunitas.';
const pageUrl = 'https://danawarga.id/aplikasi-simpan-pinjam-warga';

function setMeta(name, content, attr = 'name') {
  let element = document.head.querySelector(`meta[${attr}="${name}"]`);
  if (!element) {
    element = document.createElement('meta');
    element.setAttribute(attr, name);
    document.head.appendChild(element);
  }
  element.setAttribute('content', content);
}

export default function SeoSimpanPinjamPage() {
  useEffect(() => {
    const previousTitle = document.title;
    document.title = pageTitle;
    setMeta('description', pageDescription);
    setMeta('og:title', pageTitle, 'property');
    setMeta('og:description', pageDescription, 'property');
    setMeta('og:url', pageUrl, 'property');
    setMeta('twitter:title', pageTitle);
    setMeta('twitter:description', pageDescription);
    return () => {
      document.title = previousTitle;
    };
  }, []);

  return (
    <main className="seo-article-page">
      <header className="seo-article-hero">
        <nav className="seo-article-nav" aria-label="Navigasi artikel">
          <Link to="/" className="seo-brand">
            <img src={LOGO_SRC} alt="Logo DANAWARGA" />
            <span>{BRAND_NAME}</span>
          </Link>
        </nav>

        <section className="seo-hero-content">
          <p className="seo-eyebrow">Panduan Simpan Pinjam Warga</p>
          <h1>{pageTitle}</h1>
          <p className="seo-lead">
            Kelola catatan simpanan, pengajuan pinjaman, angsuran, dan sisa pinjaman komunitas
            secara lebih tertib tanpa mengubah DANAWARGA menjadi layanan pinjaman online.
          </p>
          <div className="seo-hero-cta">
            <Link to="/" className="seo-button seo-button-primary">Lihat DANAWARGA</Link>
            <Link to="/danawarga-bukan-aplikasi-pinjol" className="seo-button seo-button-secondary">Bukan Aplikasi Pinjol</Link>
          </div>
        </section>
      </header>

      <article className="seo-article-shell">
        <aside className="seo-article-aside" aria-label="Ringkasan artikel">
          <div>
            <span>Topik</span>
            <strong>Aplikasi simpan pinjam warga dan pencatatan komunitas</strong>
          </div>
          <div>
            <span>Untuk</span>
            <strong>RT/RW, koperasi kecil, paguyuban, arisan, dan komunitas warga</strong>
          </div>
          <div>
            <span>Terakhir diperbarui</span>
            <strong>Mei 2026</strong>
          </div>
        </aside>

        <div className="seo-article-content">
          <p>
            Mengelola simpan pinjam warga terlihat sederhana di awal. Ada anggota yang menabung,
            ada yang mengajukan pinjaman, lalu ada angsuran yang harus dicatat setiap bulan.
            Namun setelah berjalan beberapa waktu, data bisa mulai bercampur: siapa yang masih
            punya pinjaman, berapa sisa angsuran, berapa saldo simpanan, dan transaksi mana yang
            sudah dibayar.
          </p>
          <p>
            Karena itu, komunitas warga seperti RT/RW, paguyuban, koperasi kecil, arisan, atau
            kelompok sosial membutuhkan pencatatan yang lebih rapi. Salah satu caranya adalah
            menggunakan <strong>aplikasi simpan pinjam warga</strong> yang membantu pengurus
            mencatat transaksi secara lebih tertib dan transparan.
          </p>

          <h2>Apa Itu Aplikasi Simpan Pinjam Warga?</h2>
          <p>
            Aplikasi simpan pinjam warga adalah alat bantu untuk mencatat kegiatan simpanan dan
            pinjaman internal komunitas. Aplikasi seperti ini membantu pengurus mencatat saldo
            simpanan, pengajuan pinjaman, pencairan pinjaman, pembayaran angsuran, biaya admin
            jika ada, dan sisa pinjaman setiap anggota.
          </p>
          <p>
            Dalam konteks komunitas, aplikasi simpan pinjam bukan berarti aplikasi pinjaman
            online. Aplikasi ini hanya membantu pencatatan. Dana, aturan, persetujuan, dan
            tanggung jawab tetap berada di komunitas masing-masing.
          </p>

          <h2>Masalah yang Sering Terjadi Jika Dicatat Manual</h2>
          <p>
            Banyak komunitas masih mencatat simpan pinjam menggunakan buku tulis, spreadsheet,
            atau chat grup. Cara ini bisa berjalan, tetapi sering menimbulkan masalah ketika data
            semakin banyak.
          </p>
          <ul>
            <li>Riwayat angsuran sulit dicari.</li>
            <li>Sisa pinjaman tidak langsung terlihat.</li>
            <li>Saldo simpanan anggota harus dihitung manual.</li>
            <li>Bukti pembayaran tercecer.</li>
            <li>Laporan keuangan membutuhkan waktu lama.</li>
            <li>Pengurus baru sulit melanjutkan data dari pengurus lama.</li>
          </ul>
          <p>
            Dengan aplikasi pencatatan simpan pinjam, data bisa tersimpan dalam satu tempat
            sehingga pengurus lebih mudah memantau kondisi keuangan komunitas.
          </p>

          <h2>Apa Saja yang Perlu Dicatat?</h2>
          <p>
            Agar simpan pinjam komunitas berjalan rapi, pengurus sebaiknya mencatat beberapa data
            penting. Data tersebut meliputi nama anggota, jumlah simpanan, tanggal transaksi,
            nominal pinjaman, status pengajuan, tanggal pencairan, jumlah angsuran, sisa pinjaman,
            biaya admin jika ada, dan keterangan pembayaran.
          </p>
          <div className="seo-feature-grid">
            <span>Saldo simpanan anggota</span>
            <span>Pengajuan pinjaman</span>
            <span>Pencairan pinjaman</span>
            <span>Angsuran dan pelunasan</span>
            <span>Sisa pinjaman</span>
            <span>Laporan simpan pinjam</span>
          </div>

          <h2>Bagaimana DANAWARGA Membantu Simpan Pinjam Komunitas?</h2>
          <p>
            DANAWARGA menyediakan fitur simpan pinjam untuk membantu komunitas warga mencatat
            transaksi secara lebih tertib. Pengurus dapat menggunakan DANAWARGA untuk mencatat
            simpanan warga, pengajuan pinjaman, angsuran, pelunasan, dan riwayat transaksi.
          </p>
          <p>
            Fitur ini dirancang agar pengurus tidak perlu lagi mencari data dari banyak tempat.
            Riwayat transaksi dapat dilihat kembali, laporan lebih mudah disusun, dan status
            pinjaman anggota bisa dipantau dengan lebih jelas.
          </p>
          <p>
            Selain simpan pinjam, DANAWARGA juga mendukung pencatatan iuran warga, kas masuk dan
            keluar, arisan, laporan keuangan, data warga, pengumuman, galeri, polling, dan
            administrasi komunitas lainnya.
          </p>

          <h2>DANAWARGA Bukan Aplikasi Pinjol</h2>
          <p>
            Penting untuk dipahami bahwa <strong>DANAWARGA bukan aplikasi pinjaman online atau
            pinjol</strong>. DANAWARGA tidak menyediakan dana pinjaman, tidak menawarkan kredit,
            tidak menentukan bunga, tidak menagih pinjaman, dan tidak mengambil keputusan atas
            pengajuan pinjaman warga.
          </p>
          <p>
            Jika sebuah komunitas menggunakan fitur simpan pinjam di DANAWARGA, semua aturan tetap
            ditentukan oleh komunitas tersebut. Pengurus dan anggota komunitas menentukan sendiri
            siapa yang boleh meminjam, berapa nominal pinjaman, bagaimana cara angsuran, dan kapan
            pinjaman dianggap lunas.
          </p>

          <h2>Cocok untuk RT/RW, Koperasi Kecil, dan Paguyuban</h2>
          <p>
            Fitur simpan pinjam DANAWARGA cocok digunakan oleh berbagai komunitas yang memiliki
            kegiatan keuangan internal. Misalnya RT/RW yang memiliki dana sosial, koperasi kecil
            warga, arisan keluarga, paguyuban, komunitas masjid, kelompok sosial, atau komunitas
            lokal lain.
          </p>
          <p>
            Dengan pencatatan digital, pengurus bisa lebih mudah menjaga kepercayaan anggota.
            Setiap transaksi dapat dicatat dengan jelas sehingga laporan keuangan tidak hanya
            bergantung pada ingatan atau catatan terpisah.
          </p>

          <h2>Tips agar Simpan Pinjam Komunitas Lebih Transparan</h2>
          <p>
            Aplikasi hanya alat bantu. Agar simpan pinjam komunitas berjalan sehat, komunitas
            tetap perlu memiliki aturan yang jelas. Beberapa hal yang sebaiknya disepakati sejak
            awal adalah batas maksimal pinjaman, cara persetujuan, jadwal angsuran, biaya admin
            jika ada, mekanisme pelunasan, dan cara menyelesaikan keterlambatan pembayaran.
          </p>
          <p>
            Selain itu, pengurus sebaiknya rutin membuat laporan agar anggota mengetahui kondisi
            kas, total simpanan, total pinjaman berjalan, dan riwayat pembayaran.
          </p>

          <section className="seo-cta-panel">
            <h2>Kelola Simpan Pinjam Warga dengan Lebih Rapi</h2>
            <p>
              Lihat DANAWARGA dan coba akun demo untuk memahami bagaimana pencatatan iuran, kas,
              dan simpan pinjam komunitas bisa dibuat lebih tertib.
            </p>
            <div>
              <Link to="/" className="seo-button seo-button-primary">Lihat DANAWARGA</Link>
              <Link to="/login" className="seo-button seo-button-secondary">Coba Akun Demo</Link>
            </div>
          </section>

          <section className="seo-related-links" aria-labelledby="related-articles-simpan-pinjam">
            <h2 id="related-articles-simpan-pinjam">Artikel Terkait</h2>
            <div>
              <Link to="/danawarga-bukan-aplikasi-pinjol">DANAWARGA Bukan Aplikasi Pinjol</Link>
              <Link to="/aplikasi-arisan-gratis">Aplikasi Arisan Gratis</Link>
              <Link to="/buku-kas-rt-excel">Buku Kas RT Excel dan Alternatifnya</Link>
              <Link to="/apa-itu-danawarga">Apa Itu DANAWARGA?</Link>
              <Link to="/aplikasi-iuran-kas-rt-rw">DANAWARGA: Aplikasi Online Iuran Kas RT RW Gratis</Link>
              <Link to="/aplikasi-rt-pintar">DANAWARGA - Aplikasi RT Pintar Terlengkap yang Gratis</Link>
            </div>
          </section>
        </div>
      </article>
    </main>
  );
}
