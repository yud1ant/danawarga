import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { BRAND_NAME, LOGO_SRC } from '../constants';
import './SeoArticlePage.css';

const pageTitle = 'Tentang DANAWARGA | Kontak Pengembang';
const pageDescription = 'Kenali DANAWARGA, aplikasi pencatatan keuangan komunitas untuk pengurus dan warga. Hubungi pengembang melalui dev@danawarga.id.';
const pageUrl = 'https://danawarga.id/about';

export default function AboutPage() {
  useEffect(() => {
    const previousTitle = document.title;
    document.title = pageTitle;
    const tags = [
      ['name', 'description', pageDescription],
      ['property', 'og:title', pageTitle],
      ['property', 'og:description', pageDescription],
      ['property', 'og:url', pageUrl],
      ['name', 'twitter:title', pageTitle],
      ['name', 'twitter:description', pageDescription],
    ];
    const restoreTags = tags.map(([attribute, name, content]) => {
      const existing = document.head.querySelector(`meta[${attribute}="${name}"]`);
      const element = existing || document.createElement('meta');
      const previousContent = element.getAttribute('content');
      if (!existing) {
        element.setAttribute(attribute, name);
        document.head.appendChild(element);
      }
      element.setAttribute('content', content);
      return () => {
        if (!existing) element.remove();
        else if (previousContent === null) element.removeAttribute('content');
        else element.setAttribute('content', previousContent);
      };
    });
    return () => {
      document.title = previousTitle;
      restoreTags.forEach(restore => restore());
    };
  }, []);

  return (
    <main className="seo-article-page">
      <header className="seo-article-hero">
        <nav className="seo-article-nav" aria-label="Navigasi tentang Danawarga">
          <Link to="/" className="seo-brand">
            <img src={LOGO_SRC} alt="Logo DANAWARGA" />
            <span>{BRAND_NAME}</span>
          </Link>
        </nav>
        <section className="seo-hero-content">
          <p className="seo-eyebrow">Dari Warga, untuk Komunitas</p>
          <h1>Tentang DANAWARGA</h1>
          <p className="seo-lead">
            Pencatatan keuangan komunitas yang lebih mudah dan terbuka.
          </p>
          <div className="seo-hero-cta">
            <Link to="/" className="seo-button seo-button-primary">Kembali ke Beranda</Link>
            <a href="mailto:dev@danawarga.id" className="seo-button seo-button-secondary">Hubungi Kami</a>
          </div>
        </section>
      </header>

      <article className="seo-article-shell">
        <aside className="seo-article-aside" aria-label="Ringkasan tentang Danawarga">
          <div>
            <span>Untuk</span>
            <strong>Pengurus dan warga komunitas</strong>
          </div>
          <div>
            <span>Kontak Pengembang</span>
            <strong><a href="mailto:dev@danawarga.id">dev@danawarga.id</a></strong>
          </div>
        </aside>

        <div className="seo-article-content">
          <p>
            DANAWARGA hadir untuk membantu pengurus dan warga mengelola pencatatan keuangan
            bersama. Mulai dari iuran, kas RT/RW, simpan pinjam, arisan, hingga donasi,
            semuanya dapat dicatat dan dipantau dalam satu aplikasi.
          </p>
          <h2>Berawal dari Kebutuhan Komunitas</h2>
          <p>
            Kami percaya keterbukaan dimulai dari pencatatan yang rapi. Pengurus lebih mudah
            menyusun laporan, dan warga lebih mudah mengetahui penggunaan dana komunitasnya.
            DANAWARGA dikembangkan untuk membantu pekerjaan sehari-hari tersebut menjadi
            lebih sederhana dan tertib.
          </p>
          <p>
            DANAWARGA merupakan alat bantu pencatatan. Pengelolaan dana dan keputusan
            komunitas tetap berada di tangan pengurus dan anggota masing-masing.
          </p>
          <h2>Tumbuh Bersama Warga</h2>
          <p>
            DANAWARGA terus dikembangkan berdasarkan kebutuhan dan masukan dari penggunanya.
            Saran, pengalaman, dan laporan kendala membantu kami membuat aplikasi ini
            semakin bermanfaat bagi komunitas warga.
          </p>

          <section className="seo-cta-panel" aria-labelledby="about-contact">
            <h2 id="about-contact">Hubungi Kami</h2>
            <p>
              Untuk pertanyaan, saran pengembangan, laporan kendala, atau kerja sama,
              silakan hubungi pengembang DANAWARGA melalui email berikut.
            </p>
            <div>
              <a href="mailto:dev@danawarga.id" className="seo-button seo-button-primary">dev@danawarga.id</a>
            </div>
          </section>

          <section className="seo-related-links" aria-labelledby="about-related">
            <h2 id="about-related">Kenali DANAWARGA Lebih Dekat</h2>
            <div>
              <Link to="/apa-itu-danawarga">Apa Itu DANAWARGA?</Link>
              <Link to="/aplikasi-iuran-kas-rt-rw">Aplikasi Iuran Kas RT RW</Link>
              <Link to="/aplikasi-simpan-pinjam-warga">Simpan Pinjam Warga</Link>
            </div>
          </section>
        </div>
      </article>
    </main>
  );
}
