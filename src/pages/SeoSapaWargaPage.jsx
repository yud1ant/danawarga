import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { BRAND_NAME, LOGO_SRC } from '../constants';
import './SeoArticlePage.css';

const pageTitle = 'Aplikasi Sapa Warga dan Kebutuhan Komunikasi RT Digital';
const pageDescription = 'Aplikasi sapa warga menunjukkan pentingnya komunikasi digital. Untuk RT, RW, dan komunitas, DANAWARGA membantu pengurus mengelola iuran, kas, data warga, dan pengumuman.';
const pageUrl = 'https://danawarga.id/aplikasi-sapa-warga-rt-digital';

function setMeta(name, content, attr = 'name') {
  let element = document.head.querySelector(`meta[${attr}="${name}"]`);
  if (!element) {
    element = document.createElement('meta');
    element.setAttribute(attr, name);
    document.head.appendChild(element);
  }
  element.setAttribute('content', content);
}

export default function SeoSapaWargaPage() {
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
          <p className="seo-eyebrow">Komunikasi Warga Digital</p>
          <h1>{pageTitle}</h1>
          <p className="seo-lead">
            Istilah sapa warga semakin sering dicari karena pengurus dan warga membutuhkan cara
            komunikasi yang lebih rapi, cepat, dan mudah dipantau.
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
            <strong>Sapa warga, komunikasi RT digital, dan administrasi komunitas</strong>
          </div>
          <div>
            <span>Untuk</span>
            <strong>Pengurus RT/RW, koordinator warga, dan komunitas lingkungan</strong>
          </div>
          <div>
            <span>Terakhir diperbarui</span>
            <strong>Mei 2026</strong>
          </div>
        </aside>

        <div className="seo-article-content">
          <p>
            Pencarian tentang <strong>aplikasi sapa warga</strong> biasanya muncul karena warga
            ingin mendapatkan informasi yang lebih mudah, sementara pengurus membutuhkan saluran
            komunikasi yang lebih tertib. Di tingkat daerah, istilah Sapawarga juga dikenal sebagai
            layanan publik digital, terutama di Jawa Barat.
          </p>
          <p>
            Untuk lingkungan RT/RW dan komunitas warga, kebutuhan utamanya sering lebih dekat
            dengan pekerjaan sehari-hari: menyampaikan pengumuman, mendata warga, mengelola iuran,
            melihat kas, dan membagikan laporan yang bisa dipahami anggota.
          </p>

          <h2>Kenapa Komunikasi Warga Perlu Sistem Digital?</h2>
          <p>
            Grup chat memang praktis, tetapi tidak semua informasi cocok disimpan di chat. Pesan
            penting mudah tenggelam, data warga sulit dicari ulang, dan laporan keuangan sering
            bercampur dengan obrolan harian.
          </p>
          <p>
            Sistem komunikasi warga yang baik seharusnya membantu pengurus menyampaikan informasi
            dengan jelas, sekaligus menyimpan data dan catatan penting di tempat yang lebih rapi.
          </p>

          <div className="seo-feature-grid">
            <span>Pengumuman warga lebih tertata</span>
            <span>Data warga mudah dicari</span>
            <span>Iuran dan kas bisa dipantau</span>
            <span>Laporan komunitas lebih jelas</span>
            <span>Arsip dokumen tidak tercecer</span>
            <span>Warga tahu informasi penting</span>
          </div>

          <h2>DANAWARGA Bukan Aplikasi Resmi Pemerintah</h2>
          <p>
            DANAWARGA bukan Sapawarga milik pemerintah daerah dan tidak menggantikan aplikasi
            layanan publik resmi. DANAWARGA adalah aplikasi komunitas untuk membantu pengurus RT,
            RW, arisan, koperasi kecil, paguyuban, dan kelompok warga mengelola administrasi
            internal.
          </p>
          <p>
            Kalau aplikasi layanan publik biasanya menghubungkan warga dengan pemerintah, DANAWARGA
            lebih fokus pada kebutuhan internal komunitas: iuran, kas, data anggota, tunggakan,
            pengumuman, arsip, galeri, laporan, dan fitur komunitas lain.
          </p>

          <h2>Dari Menyapa Warga ke Mengelola Data Warga</h2>
          <p>
            Menyapa warga tidak hanya berarti mengirim pesan. Dalam praktik RT/RW, menyapa warga
            juga berarti memastikan warga tahu kewajibannya, mengetahui agenda lingkungan, melihat
            laporan, dan merasa dilibatkan dalam kegiatan komunitas.
          </p>
          <p>
            Dengan DANAWARGA, pengurus dapat mengelola data warga, keluarga, iuran, transaksi kas,
            laporan, dan broadcast informasi dalam satu tempat. Warga tidak hanya menerima kabar,
            tetapi juga bisa melihat catatan yang berkaitan dengan komunitasnya.
          </p>

          <h2>Cocok untuk Komunitas yang Ingin Lebih Tertib</h2>
          <p>
            Setiap lingkungan punya gaya komunikasi masing-masing. Ada yang nyaman memakai grup
            WhatsApp, ada yang masih mengandalkan pengumuman langsung, dan ada yang mulai ingin
            menata data secara digital.
          </p>
          <p>
            DANAWARGA dapat menjadi pelengkap. Chat tetap bisa dipakai untuk komunikasi cepat,
            sementara data penting seperti iuran, kas, laporan, dan arsip komunitas disimpan di
            aplikasi yang lebih terstruktur.
          </p>

          <section className="seo-cta-panel">
            <h2>Coba Sistem Komunitas Warga yang Lebih Rapi</h2>
            <p>
              Buka landing page DANAWARGA untuk melihat bagaimana pengurus dapat mengelola data
              warga, iuran, kas, pengumuman, dan laporan komunitas dalam satu aplikasi.
            </p>
            <div>
              <Link to="/" className="seo-button seo-button-primary">Baca Landing Page</Link>
              <Link to="/" className="seo-button seo-button-secondary">Coba Akun Demo</Link>
            </div>
          </section>

          <section className="seo-related-links" aria-labelledby="related-articles">
            <h2 id="related-articles">Artikel Terkait</h2>
            <div>
              <Link to="/aplikasi-sayang-warga-rt-digital">Aplikasi Sayang Warga dan Pendataan RT Digital</Link>
              <Link to="/aplikasi-rt-pintar">Aplikasi RT Pintar Terlengkap yang Gratis</Link>
              <Link to="/aplikasi-iuran-kas-rt-rw">Aplikasi Online Iuran Kas RT RW Gratis</Link>
              <Link to="/iuran-jimpitan-rt-digital">Iuran Jimpitan RT Digital</Link>
              <Link to="/apa-itu-danawarga">Apa Itu DANAWARGA?</Link>
            </div>
          </section>
        </div>
      </article>
    </main>
  );
}
