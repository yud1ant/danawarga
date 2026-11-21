import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { BRAND_NAME, LOGO_SRC } from '../constants';
import './SeoArticlePage.css';

const pageTitle = 'DANAWARGA: Aplikasi Online Iuran Kas RT RW untuk Mengelola Keuangan Warga Gratis';
const pageDescription = 'DANAWARGA adalah aplikasi online iuran kas RT RW gratis untuk membantu pengurus mengelola iuran warga, kas komunitas, simpan pinjam, arisan, laporan, dan administrasi warga.';
const pageUrl = 'https://danawarga.id/aplikasi-iuran-kas-rt-rw';

function setMeta(name, content, attr = 'name') {
  let element = document.head.querySelector(`meta[${attr}="${name}"]`);
  if (!element) {
    element = document.createElement('meta');
    element.setAttribute(attr, name);
    document.head.appendChild(element);
  }
  element.setAttribute('content', content);
}

export default function SeoArticlePage() {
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
          <p className="seo-eyebrow">Panduan Keuangan Warga</p>
          <h1>{pageTitle}</h1>
          <p className="seo-lead">
            Kelola iuran warga, kas RT/RW, simpan pinjam, arisan, laporan keuangan, dan
            administrasi komunitas dalam satu aplikasi yang rapi, transparan, dan mudah dipakai.
          </p>
          <div className="seo-hero-cta">
            <Link to="/" className="seo-button seo-button-primary">Lihat DANAWARGA</Link>
            <Link to="/" className="seo-button seo-button-secondary">Coba Akun Demo</Link>
          </div>
        </section>
      </header>

      <article className="seo-article-shell">
        <aside className="seo-article-aside" aria-label="Ringkasan artikel">
          <div>
            <span>Topik</span>
            <strong>Iuran, Kas RT/RW, Simpan Pinjam</strong>
          </div>
          <div>
            <span>Untuk</span>
            <strong>Pengurus RT/RW dan komunitas warga</strong>
          </div>
          <div>
            <span>Terakhir diperbarui</span>
            <strong>Mei 2026</strong>
          </div>
        </aside>

        <div className="seo-article-content">
          <p>
            Mengelola keuangan RT/RW bukan pekerjaan kecil. Ada iuran bulanan, kas masuk,
            pengeluaran kegiatan, tunggakan warga, laporan keuangan, simpan pinjam, arisan,
            sampai kebutuhan administrasi warga. Kalau semua masih dicatat manual di buku,
            spreadsheet terpisah, atau chat grup, pengurus sering kesulitan menjaga data tetap
            rapi dan transparan.
          </p>
          <p>
            Karena itu, banyak komunitas mulai membutuhkan <strong>aplikasi iuran kas RT RW</strong>
            {' '}yang bisa membantu pencatatan keuangan warga secara lebih mudah. Dengan sistem
            digital, pengurus bisa mencatat pemasukan dan pengeluaran, melihat saldo kas, mengecek
            warga yang belum bayar iuran, serta membuat laporan yang lebih jelas untuk dibagikan
            kepada warga.
          </p>
          <p>
            <strong>DANAWARGA</strong> hadir sebagai aplikasi keuangan komunitas yang dirancang
            untuk membantu pengurus RT/RW, arisan, koperasi kecil, paguyuban, dan komunitas warga
            mengelola administrasi keuangan secara lebih tertib.
          </p>

          <h2>Kenapa RT/RW Membutuhkan Aplikasi Iuran dan Kas?</h2>
          <p>
            Iuran warga biasanya terlihat sederhana, tetapi dalam praktiknya bisa menjadi rumit.
            Pengurus perlu mencatat siapa yang sudah membayar, siapa yang menunggak, berapa saldo
            kas saat ini, uang keluar untuk apa saja, dan bagaimana laporan akhir bulan disusun.
          </p>
          <ul>
            <li>Catatan pembayaran tercecer.</li>
            <li>Data tunggakan sulit dilacak.</li>
            <li>Saldo kas tidak langsung terlihat.</li>
            <li>Laporan keuangan butuh waktu lama dibuat.</li>
            <li>Warga sulit memantau transparansi keuangan.</li>
            <li>Pengurus lama kesulitan menyerahkan data ke pengurus baru.</li>
          </ul>
          <p>
            Dengan <strong>aplikasi iuran warga</strong>, semua transaksi masuk dan keluar dicatat
            dalam satu tempat, sehingga pengurus tidak perlu mencari data dari banyak file atau
            percakapan.
          </p>

          <h2>Fitur Penting dalam Aplikasi Kas RT RW</h2>
          <p>
            Aplikasi kas RT RW yang baik sebaiknya tidak hanya mencatat uang masuk dan keluar.
            Pengurus biasanya membutuhkan fitur yang lebih lengkap agar pengelolaan komunitas
            berjalan lebih lancar.
          </p>
          <div className="seo-feature-grid">
            <span>Pencatatan iuran warga</span>
            <span>Rekap tunggakan</span>
            <span>Kas masuk dan kas keluar</span>
            <span>Laporan keuangan RT/RW</span>
            <span>Data warga dan keluarga</span>
            <span>Simpan pinjam warga</span>
            <span>Arisan komunitas</span>
            <span>Pengumuman warga</span>
            <span>Arsip dokumen kegiatan</span>
          </div>
          <p>
            DANAWARGA menggabungkan berbagai kebutuhan tersebut dalam satu aplikasi, sehingga
            pengurus bisa mengelola iuran, kas, laporan, dan administrasi warga tanpa harus
            berpindah-pindah alat.
          </p>

          <h2>Mengelola Iuran Warga dengan Lebih Transparan</h2>
          <p>
            Salah satu manfaat utama menggunakan aplikasi iuran RT RW adalah transparansi. Setiap
            pembayaran iuran dapat dicatat dengan detail, termasuk nama warga, periode pembayaran,
            nominal, tanggal, dan keterangan transaksi.
          </p>
          <p>
            Dengan data yang rapi, pengurus lebih mudah mengetahui total iuran yang sudah masuk,
            warga yang belum membayar, riwayat pembayaran setiap warga, rekap iuran per bulan, dan
            saldo kas komunitas. Transparansi ini penting karena dana RT/RW adalah dana bersama.
          </p>

          <h2>Aplikasi Simpan Pinjam Warga dalam Satu Sistem</h2>
          <p>
            Selain iuran dan kas, beberapa komunitas juga memiliki kegiatan simpan pinjam.
            Pencatatan simpanan, pinjaman, angsuran, biaya admin, dan sisa pinjaman bisa menjadi
            rumit jika masih dikelola manual.
          </p>
          <p>
            DANAWARGA dapat digunakan sebagai <strong>aplikasi simpan pinjam warga</strong> untuk
            membantu mencatat saldo simpanan warga, pengajuan pinjaman, nominal pinjaman, angsuran
            yang sudah dibayar, sisa pinjaman, dan riwayat transaksi simpan pinjam.
          </p>

          <h2>Cocok untuk RT/RW, Arisan, Koperasi Kecil, dan Komunitas</h2>
          <p>
            Walaupun keyword utamanya adalah aplikasi iuran kas RT RW, kebutuhan seperti ini tidak
            hanya dimiliki oleh RT/RW. Banyak komunitas lain juga menghadapi masalah serupa.
          </p>
          <p>
            DANAWARGA dapat digunakan oleh RT/RW, arisan warga, koperasi kecil, paguyuban,
            komunitas masjid, kelompok sosial, komunitas keluarga besar, dan organisasi warga.
            Untuk arisan, aplikasi dapat membantu mencatat peserta, pembayaran, dan riwayat
            kegiatan. Untuk koperasi kecil atau komunitas simpan pinjam, aplikasi membantu
            mengelola simpanan, pinjaman, dan angsuran.
          </p>

          <h2>Lebih dari Sekadar Catatan Keuangan</h2>
          <p>
            Pengelolaan RT/RW tidak hanya soal uang. Pengurus juga sering perlu mengelola data
            warga, pengumuman, dokumen, polling, galeri kegiatan, hingga nomor penting. Karena itu,
            aplikasi administrasi RT RW yang baik sebaiknya membantu pekerjaan pengurus secara
            lebih menyeluruh.
          </p>
          <p>
            DANAWARGA tidak hanya berfungsi sebagai aplikasi kas RT, tetapi juga sebagai alat bantu
            administrasi komunitas untuk data warga, pengumuman, direktori, polling, arsip dokumen,
            galeri kegiatan, nomor penting, dan laporan RT/RW.
          </p>

          <h2>Kenapa Memilih DANAWARGA?</h2>
          <p>
            DANAWARGA dibuat untuk membantu komunitas mengelola dana dan administrasi secara lebih
            rapi, transparan, dan mudah dipantau. Fokusnya bukan menjadi lembaga keuangan,
            melainkan alat bantu pencatatan untuk pengurus dan warga.
          </p>
          <ul>
            <li>Cocok untuk kebutuhan RT/RW dan komunitas warga.</li>
            <li>Bisa mencatat iuran, kas, arisan, dan simpan pinjam.</li>
            <li>Membantu membuat laporan keuangan lebih rapi.</li>
            <li>Mendukung transparansi pengelolaan dana.</li>
            <li>Memiliki fitur administrasi warga.</li>
            <li>Berbasis web sehingga mudah diakses.</li>
          </ul>

          <section className="seo-cta-panel">
            <h2>Mulai Rapikan Keuangan Warga dengan DANAWARGA</h2>
            <p>
              Jika komunitas masih mengelola iuran, kas, simpan pinjam, arisan, dan administrasi
              warga secara manual, DANAWARGA bisa menjadi langkah awal untuk membuat pencatatan
              lebih rapi dan transparan.
            </p>
            <div>
              <Link to="/" className="seo-button seo-button-primary">Baca Landing Page</Link>
              <Link to="/" className="seo-button seo-button-secondary">Lihat Akun Demo</Link>
            </div>
          </section>

          <section className="seo-related-links" aria-labelledby="related-articles">
            <h2 id="related-articles">Artikel Terkait</h2>
            <div>
              <Link to="/apa-itu-danawarga">Apa Itu DANAWARGA?</Link>
              <Link to="/danawarga-bukan-aplikasi-pinjol">DANAWARGA Bukan Aplikasi Pinjol</Link>
              <Link to="/aplikasi-android-pencatatan-kas-iuran-laporan-rt">Aplikasi Android Pencatatan Kas, Iuran, dan Laporan RT</Link>
              <Link to="/aplikasi-rt-pintar">DANAWARGA - Aplikasi RT Pintar Terlengkap yang Gratis</Link>
              <Link to="/aplikasi-rt-rw-resmi-indonesia">DANAWARGA: Aplikasi RT RW Resmi di Indonesia</Link>
            </div>
          </section>
        </div>
      </article>
    </main>
  );
}
