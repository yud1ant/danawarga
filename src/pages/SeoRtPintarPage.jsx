import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { BRAND_NAME, LOGO_SRC } from '../constants';
import './SeoArticlePage.css';

const pageTitle = 'DANAWARGA - Aplikasi RT Pintar Terlengkap yang Gratis';
const pageDescription = 'DANAWARGA adalah aplikasi RT pintar gratis untuk membantu pengurus mengelola iuran warga, kas RT/RW, simpan pinjam, arisan, laporan, data warga, dan administrasi komunitas.';
const pageUrl = 'https://danawarga.id/aplikasi-rt-pintar';

function setMeta(name, content, attr = 'name') {
  let element = document.head.querySelector(`meta[${attr}="${name}"]`);
  if (!element) {
    element = document.createElement('meta');
    element.setAttribute(attr, name);
    document.head.appendChild(element);
  }
  element.setAttribute('content', content);
}

export default function SeoRtPintarPage() {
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
          <p className="seo-eyebrow">Aplikasi RT/RW Digital</p>
          <h1>{pageTitle}</h1>
          <p className="seo-lead">
            Satu aplikasi untuk membantu pengurus RT/RW mencatat iuran, kas, laporan,
            data warga, arisan, simpan pinjam, pengumuman, dan administrasi komunitas.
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
            <strong>Aplikasi RT Pintar dan Administrasi Warga</strong>
          </div>
          <div>
            <span>Untuk</span>
            <strong>Ketua RT/RW, bendahara, sekretaris, dan pengurus komunitas</strong>
          </div>
          <div>
            <span>Terakhir diperbarui</span>
            <strong>Mei 2026</strong>
          </div>
        </aside>

        <div className="seo-article-content">
          <p>
            Pengurus RT/RW sekarang tidak hanya mengurus surat menyurat atau kegiatan warga.
            Banyak pengurus juga perlu mencatat iuran, kas masuk dan keluar, tunggakan, laporan
            keuangan, arisan, simpan pinjam, data warga, pengumuman, sampai arsip dokumen.
            Kalau semuanya dikerjakan manual, pekerjaan pengurus bisa terasa berat dan mudah
            tercecer.
          </p>
          <p>
            Karena itu, komunitas warga membutuhkan <strong>aplikasi RT pintar</strong> yang
            dapat membantu pekerjaan administrasi dan keuangan dalam satu tempat. DANAWARGA
            dibuat untuk membantu pengurus RT/RW bekerja lebih rapi, transparan, dan mudah
            dipantau oleh warga.
          </p>
          <p>
            Dengan DANAWARGA, pengurus bisa mulai menata pencatatan komunitas secara digital
            tanpa harus langsung memakai sistem yang rumit. Aplikasi ini berbasis web, bisa
            dibuka dari browser, dan dapat dicoba melalui landing page DANAWARGA.
          </p>

          <h2>Apa Itu Aplikasi RT Pintar?</h2>
          <p>
            Aplikasi RT pintar adalah alat bantu digital untuk memudahkan pengurus RT/RW mengelola
            kegiatan administrasi warga. Di dalamnya, pengurus bisa mencatat data warga, iuran,
            kas RT, laporan, pengumuman, hingga kebutuhan komunitas lain seperti arisan dan simpan
            pinjam.
          </p>
          <p>
            Tujuannya bukan mengganti peran pengurus, melainkan membantu supaya pekerjaan lebih
            tertib. Catatan yang sebelumnya tersebar di buku, file spreadsheet, atau chat grup
            dapat dikumpulkan dalam satu sistem yang lebih mudah dibaca.
          </p>

          <h2>Fitur yang Dibutuhkan Pengurus RT/RW</h2>
          <p>
            Setiap RT/RW punya kebutuhan yang berbeda, tetapi ada beberapa fitur yang hampir selalu
            dibutuhkan oleh pengurus. DANAWARGA mencoba menyatukan fitur-fitur penting tersebut
            agar pengurus tidak perlu berpindah-pindah alat.
          </p>
          <div className="seo-feature-grid">
            <span>Aplikasi iuran warga</span>
            <span>Aplikasi kas RT/RW</span>
            <span>Laporan keuangan warga</span>
            <span>Data warga dan keluarga</span>
            <span>Tunggakan iuran</span>
            <span>Simpan pinjam warga</span>
            <span>Arisan komunitas</span>
            <span>Broadcast pengumuman</span>
            <span>Arsip dokumen RT/RW</span>
          </div>

          <h2>Membantu Bendahara Mengelola Kas RT</h2>
          <p>
            Salah satu pekerjaan paling penting di lingkungan RT/RW adalah mengelola kas. Bendahara
            perlu mengetahui berapa uang masuk, uang keluar, saldo akhir, dan transaksi apa saja
            yang terjadi dalam satu periode. Jika dicatat manual, laporan kas bisa memakan waktu
            lama dan rawan lupa.
          </p>
          <p>
            DANAWARGA membantu pencatatan kas RT/RW agar lebih rapi. Pengurus dapat mencatat iuran
            warga, pemasukan lain, pengeluaran kegiatan, serta melihat rekap yang lebih mudah
            disampaikan kepada warga.
          </p>

          <h2>Iuran Warga Lebih Mudah Dipantau</h2>
          <p>
            Selain kas, iuran warga juga sering menjadi pekerjaan rutin pengurus. Ada warga yang
            membayar tepat waktu, ada yang menunggak, dan ada juga pembayaran untuk beberapa bulan
            sekaligus. Dengan aplikasi iuran warga, pengurus dapat memantau status pembayaran
            dengan lebih jelas.
          </p>
          <p>
            Pencatatan iuran yang rapi membantu pengurus membuat laporan bulanan, melihat warga
            yang belum membayar, dan menjaga transparansi dana bersama. Warga pun lebih mudah
            percaya karena data dikelola secara tertib.
          </p>

          <h2>Bisa untuk Arisan dan Simpan Pinjam</h2>
          <p>
            Banyak komunitas warga tidak hanya memiliki kas RT, tetapi juga kegiatan arisan atau
            simpan pinjam. Kegiatan seperti ini membutuhkan catatan peserta, pembayaran, saldo,
            pinjaman, angsuran, dan riwayat transaksi.
          </p>
          <p>
            DANAWARGA dapat membantu komunitas mencatat arisan dan simpan pinjam warga dalam satu
            sistem. Dengan begitu, pengurus tidak perlu membuat catatan terpisah untuk setiap
            kegiatan komunitas.
          </p>

          <h2>Administrasi Warga dalam Satu Tempat</h2>
          <p>
            Aplikasi RT pintar yang baik tidak hanya bicara soal uang. Pengurus juga membutuhkan
            data warga, direktori, pengumuman, nomor penting, polling, galeri kegiatan, dan arsip
            dokumen. Kebutuhan seperti ini sering muncul dalam kegiatan sehari-hari RT/RW.
          </p>
          <p>
            Dengan sistem yang terpusat, pengurus baru juga lebih mudah melanjutkan pekerjaan
            pengurus lama. Data tidak hilang di perangkat pribadi atau percakapan chat yang sulit
            dicari kembali.
          </p>

          <h2>Gratis untuk Mulai Digunakan</h2>
          <p>
            DANAWARGA dirancang sebagai aplikasi yang bisa membantu komunitas warga mulai menata
            administrasi keuangan dengan lebih mudah. Pengurus dapat melihat landing page, membaca
            penjelasan fitur, dan mencoba akun demo sebelum memutuskan apakah aplikasi ini cocok
            untuk komunitasnya.
          </p>
          <p>
            Untuk pengurus RT/RW yang ingin bekerja lebih praktis, DANAWARGA bisa menjadi pilihan
            awal sebagai <strong>aplikasi RT pintar gratis</strong> yang membantu iuran, kas,
            laporan, arisan, simpan pinjam, dan administrasi warga.
          </p>

          <section className="seo-cta-panel">
            <h2>Lihat Cara DANAWARGA Membantu Pengurus RT/RW</h2>
            <p>
              Buka landing page DANAWARGA untuk melihat fitur, membaca penjelasan, dan mencoba
              akun demo sebelum menggunakan aplikasi untuk komunitas warga.
            </p>
            <div>
              <Link to="/" className="seo-button seo-button-primary">Baca Landing Page</Link>
              <Link to="/" className="seo-button seo-button-secondary">Coba Akun Demo</Link>
            </div>
          </section>

          <section className="seo-related-links" aria-labelledby="related-articles">
            <h2 id="related-articles">Artikel Terkait</h2>
            <div>
              <Link to="/apa-itu-danawarga">Apa Itu DANAWARGA?</Link>
              <Link to="/danawarga-bukan-aplikasi-pinjol">DANAWARGA Bukan Aplikasi Pinjol</Link>
              <Link to="/aplikasi-android-pencatatan-kas-iuran-laporan-rt">Aplikasi Android Pencatatan Kas, Iuran, dan Laporan RT</Link>
              <Link to="/aplikasi-iuran-kas-rt-rw">DANAWARGA: Aplikasi Online Iuran Kas RT RW Gratis</Link>
              <Link to="/aplikasi-rt-rw-resmi-indonesia">DANAWARGA: Aplikasi RT RW Resmi di Indonesia</Link>
            </div>
          </section>
        </div>
      </article>
    </main>
  );
}
