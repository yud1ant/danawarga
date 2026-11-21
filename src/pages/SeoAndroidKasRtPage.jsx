import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { BRAND_NAME, LOGO_SRC } from '../constants';
import './SeoArticlePage.css';

const pageTitle = 'Aplikasi Android Pencatatan Kas, Iuran, dan Laporan RT: Bisa Pakai DANAWARGA';
const pageDescription = 'DANAWARGA bisa digunakan di Android, iPhone, tablet, laptop, dan komputer untuk mencatat kas RT, iuran warga, laporan keuangan, arisan, dan simpan pinjam.';
const pageUrl = 'https://danawarga.id/aplikasi-android-pencatatan-kas-iuran-laporan-rt';

function setMeta(name, content, attr = 'name') {
  let element = document.head.querySelector(`meta[${attr}="${name}"]`);
  if (!element) {
    element = document.createElement('meta');
    element.setAttribute(attr, name);
    document.head.appendChild(element);
  }
  element.setAttribute('content', content);
}

export default function SeoAndroidKasRtPage() {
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
          <p className="seo-eyebrow">Aplikasi Kas RT di Berbagai Perangkat</p>
          <h1>{pageTitle}</h1>
          <p className="seo-lead">
            DANAWARGA dapat dipakai di Android, iPhone, tablet, laptop, dan komputer untuk
            membantu pengurus mencatat kas, iuran, laporan, data warga, arisan, dan simpan pinjam.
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
            <strong>Aplikasi Android, kas RT, iuran warga, dan laporan RT</strong>
          </div>
          <div>
            <span>Perangkat</span>
            <strong>Android, iPhone, iPad, tablet, laptop, dan komputer</strong>
          </div>
          <div>
            <span>Terakhir diperbarui</span>
            <strong>Mei 2026</strong>
          </div>
        </aside>

        <div className="seo-article-content">
          <p>
            Banyak pengurus RT/RW mencari aplikasi Android untuk mencatat kas, iuran warga, dan
            laporan keuangan RT. Alasannya sederhana: sebagian besar pengurus lebih sering
            menggunakan HP daripada komputer. Jika pencatatan bisa dilakukan dari HP Android,
            pekerjaan bendahara atau pengurus menjadi lebih praktis.
          </p>
          <p>
            Namun, aplikasi pencatatan kas RT tidak selalu harus berbentuk aplikasi yang diunduh
            dari Play Store. Saat ini, aplikasi berbasis web juga bisa digunakan langsung dari
            browser HP, tablet, laptop, maupun komputer. Salah satunya adalah <strong>DANAWARGA</strong>,
            aplikasi pencatatan keuangan dan administrasi komunitas warga yang dapat digunakan di
            berbagai perangkat.
          </p>

          <h2>DANAWARGA Bisa Digunakan di Android</h2>
          <p>
            DANAWARGA dapat dibuka melalui browser di HP Android. Pengurus cukup membuka alamat
            resmi DANAWARGA, lalu menggunakan aplikasi seperti biasa untuk mencatat iuran, kas,
            laporan, data warga, arisan, dan simpan pinjam komunitas.
          </p>
          <p>
            Karena berbasis web, DANAWARGA tidak bergantung pada satu jenis perangkat saja. Selama
            perangkat memiliki browser dan koneksi internet, aplikasi dapat digunakan.
          </p>

          <h2>Bisa Ditambahkan ke Layar Utama HP</h2>
          <p>
            Walaupun berbasis web, DANAWARGA dapat terasa seperti aplikasi Android karena bisa
            ditambahkan ke layar utama HP. Dengan cara ini, ikon DANAWARGA dapat muncul di layar
            utama seperti aplikasi biasa.
          </p>
          <p>
            Pengurus cukup membuka DANAWARGA melalui browser, lalu memilih opsi untuk menambahkan
            ke layar utama. Setelah itu, DANAWARGA bisa dibuka langsung dari ikon tersebut.
          </p>

          <h2>Tidak Harus Install dari Play Store</h2>
          <p>
            Sebagian orang mengira aplikasi Android harus selalu diunduh dari Play Store. Padahal,
            untuk kebutuhan tertentu, aplikasi berbasis web bisa menjadi pilihan yang lebih ringan
            dan mudah diakses.
          </p>
          <p>
            DANAWARGA dapat digunakan tanpa harus mengunduh aplikasi dari Play Store. Pengurus
            cukup membuka website DANAWARGA, mencoba akun demo, lalu menggunakan fitur yang
            tersedia sesuai kebutuhan komunitas.
          </p>

          <h2>Bisa Digunakan di iPhone, iPad, Laptop, dan Komputer</h2>
          <p>
            Selain Android, DANAWARGA juga dapat digunakan di perangkat Apple seperti iPhone dan
            iPad. Pengurus dapat membuka DANAWARGA melalui browser Safari atau browser lain yang
            tersedia di perangkat tersebut.
          </p>
          <p>
            Untuk pekerjaan yang membutuhkan layar lebih besar, DANAWARGA juga bisa dibuka di
            laptop atau komputer. Ini berguna ketika pengurus ingin mengecek laporan, melihat data
            lebih banyak, mengatur data warga, atau melakukan input yang lebih panjang.
          </p>

          <h2>Cocok untuk Pencatatan Kas dan Iuran RT</h2>
          <p>
            DANAWARGA membantu pengurus mencatat kebutuhan utama keuangan RT/RW, seperti iuran
            warga, kas masuk, kas keluar, tunggakan, dan laporan keuangan.
          </p>
          <div className="seo-feature-grid">
            <span>Mencatat pembayaran iuran warga</span>
            <span>Melihat warga yang belum membayar</span>
            <span>Mencatat pemasukan kas RT</span>
            <span>Mencatat pengeluaran kegiatan</span>
            <span>Melihat saldo kas komunitas</span>
            <span>Membuat laporan keuangan</span>
            <span>Mengelola data warga</span>
            <span>Mencatat arisan</span>
            <span>Mencatat simpan pinjam</span>
          </div>

          <h2>Fleksibel untuk Pengurus yang Sering Berpindah Perangkat</h2>
          <p>
            Dalam praktiknya, pengurus RT/RW tidak selalu bekerja dari satu perangkat. Kadang
            mencatat pembayaran dari HP, mengecek laporan dari laptop, dan membuka data warga dari
            tablet.
          </p>
          <p>
            DANAWARGA mendukung pola kerja seperti ini karena berbasis web. Pengurus dapat
            menggunakan perangkat yang paling nyaman sesuai situasi.
          </p>

          <h2>Bisa Dicoba Lewat Akun Demo</h2>
          <p>
            Sebelum digunakan untuk komunitas, pengurus dapat melihat landing page DANAWARGA dan
            mencoba akun demo. Ini penting agar pengurus bisa memahami tampilan, fitur, dan cara
            kerja aplikasi sebelum memasukkan data komunitas sendiri.
          </p>

          <section className="seo-cta-panel">
            <h2>Lihat Cara DANAWARGA Dipakai di HP dan Komputer</h2>
            <p>
              Buka landing page DANAWARGA untuk melihat fitur, membaca penjelasan, dan mencoba
              akun demo sebelum menggunakan aplikasi untuk komunitas warga.
            </p>
            <div>
              <Link to="/" className="seo-button seo-button-primary">Baca Landing Page</Link>
              <Link to="/" className="seo-button seo-button-secondary">Coba Akun Demo</Link>
            </div>
          </section>

          <section className="seo-related-links" aria-labelledby="related-articles-android">
            <h2 id="related-articles-android">Artikel Terkait</h2>
            <div>
              <Link to="/aplikasi-iuran-kas-rt-rw">DANAWARGA: Aplikasi Online Iuran Kas RT RW Gratis</Link>
              <Link to="/aplikasi-rt-pintar">DANAWARGA - Aplikasi RT Pintar Terlengkap yang Gratis</Link>
              <Link to="/apa-itu-danawarga">Apa Itu DANAWARGA?</Link>
              <Link to="/danawarga-bukan-aplikasi-pinjol">DANAWARGA Bukan Aplikasi Pinjol</Link>
            </div>
          </section>
        </div>
      </article>
    </main>
  );
}
