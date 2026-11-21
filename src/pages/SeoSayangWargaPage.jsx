import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { BRAND_NAME, LOGO_SRC } from '../constants';
import './SeoArticlePage.css';

const pageTitle = 'Aplikasi Sayang Warga dan Pentingnya Pendataan RT Digital';
const pageDescription = 'Aplikasi Sayang Warga dikenal untuk pendataan dan pendampingan warga. Untuk komunitas RT/RW, DANAWARGA membantu data warga, iuran, kas, laporan, dan arsip.';
const pageUrl = 'https://danawarga.id/aplikasi-sayang-warga-rt-digital';

function setMeta(name, content, attr = 'name') {
  let element = document.head.querySelector(`meta[${attr}="${name}"]`);
  if (!element) {
    element = document.createElement('meta');
    element.setAttribute(attr, name);
    document.head.appendChild(element);
  }
  element.setAttribute('content', content);
}

export default function SeoSayangWargaPage() {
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
          <p className="seo-eyebrow">Pendataan Warga Digital</p>
          <h1>{pageTitle}</h1>
          <p className="seo-lead">
            Data warga yang rapi membantu pengurus memahami kondisi lingkungan, mengelola iuran,
            dan menyusun laporan komunitas dengan lebih tertib.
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
            <strong>Sayang warga, pendataan RT digital, dan administrasi komunitas</strong>
          </div>
          <div>
            <span>Untuk</span>
            <strong>Pengurus RT/RW, kader lingkungan, bendahara, dan komunitas warga</strong>
          </div>
          <div>
            <span>Terakhir diperbarui</span>
            <strong>Mei 2026</strong>
          </div>
        </aside>

        <div className="seo-article-content">
          <p>
            Istilah <strong>aplikasi sayang warga</strong> banyak dikenal dari konteks layanan
            pendataan dan pendampingan warga, terutama di Surabaya. Gagasan besarnya sederhana:
            warga lebih mudah diperhatikan jika data di lapangan tercatat dengan baik.
          </p>
          <p>
            Dalam skala RT/RW atau komunitas warga, kebutuhan serupa juga terasa. Pengurus perlu
            tahu data warga, status keluarga, iuran, tunggakan, kas lingkungan, dan informasi
            penting lain agar pelayanan komunitas bisa lebih rapi.
          </p>

          <h2>Pendataan Warga Bukan Sekadar Daftar Nama</h2>
          <p>
            Data warga yang baik tidak berhenti pada nama dan alamat. Pengurus sering membutuhkan
            nomor kontak, data keluarga, status anggota, catatan iuran, riwayat pembayaran, dan
            arsip dokumen komunitas.
          </p>
          <p>
            Jika data seperti ini tersebar di buku, file, atau chat, pengurus akan kesulitan saat
            perlu mengambil keputusan cepat. Pendataan digital membantu data lebih mudah dicari,
            diperbarui, dan digunakan.
          </p>

          <div className="seo-feature-grid">
            <span>Data warga dan keluarga</span>
            <span>Status iuran dan tunggakan</span>
            <span>Kas masuk dan keluar</span>
            <span>Direktori warga</span>
            <span>Arsip dokumen komunitas</span>
            <span>Laporan untuk warga</span>
          </div>

          <h2>DANAWARGA Bukan Aplikasi Sayang Warga Pemerintah</h2>
          <p>
            DANAWARGA bukan aplikasi resmi Sayang Warga milik pemerintah dan tidak menggantikan
            layanan publik daerah. DANAWARGA dibuat untuk membantu komunitas mengelola data dan
            keuangan internal secara mandiri.
          </p>
          <p>
            Jadi, jika aplikasi pemerintah berfokus pada pendataan dan intervensi layanan publik,
            DANAWARGA berfokus pada administrasi komunitas: iuran, kas, laporan, data warga,
            pengumuman, arsip, galeri, arisan, dan simpan pinjam sesuai kebutuhan komunitas.
          </p>

          <h2>Membantu Pengurus Lebih Peduli dengan Data</h2>
          <p>
            Rasa sayang kepada warga tidak hanya muncul dalam bentuk bantuan langsung. Dalam
            administrasi RT/RW, kepedulian juga terlihat dari catatan yang rapi, laporan yang
            jelas, dan pengelolaan dana bersama yang transparan.
          </p>
          <p>
            Dengan DANAWARGA, pengurus dapat melihat data warga dan catatan keuangan dalam satu
            tempat. Bendahara lebih mudah membuat laporan, koordinator lebih mudah memantau iuran,
            dan warga dapat memperoleh informasi komunitas dengan lebih jelas.
          </p>

          <h2>Cocok untuk RT/RW dan Komunitas Kecil</h2>
          <p>
            Banyak komunitas belum membutuhkan sistem besar seperti milik pemerintah daerah, tetapi
            tetap membutuhkan pencatatan yang tertib. RT/RW, paguyuban, arisan, koperasi kecil,
            atau komunitas sosial biasanya membutuhkan alat yang mudah dipahami dan tidak terlalu
            rumit.
          </p>
          <p>
            DANAWARGA mencoba menjawab kebutuhan itu dengan fitur yang dapat disesuaikan. Komunitas
            dapat memakai fitur yang diperlukan saja, lalu menonaktifkan fitur yang belum relevan.
          </p>

          <h2>Mulai dari Data Warga dan Iuran</h2>
          <p>
            Langkah awal digitalisasi komunitas bisa dimulai dari dua hal sederhana: merapikan data
            warga dan mencatat iuran. Setelah dua hal ini tertib, laporan kas, arsip, pengumuman,
            dan fitur lain akan lebih mudah dijalankan.
          </p>
          <p>
            Dengan data yang rapi, pengurus tidak perlu selalu mulai dari nol saat ada pergantian
            pengurus. Data komunitas tetap tersimpan dan bisa dilanjutkan oleh tim berikutnya.
          </p>

          <section className="seo-cta-panel">
            <h2>Coba Pendataan Warga yang Lebih Rapi</h2>
            <p>
              Buka landing page DANAWARGA untuk melihat bagaimana data warga, iuran, kas, laporan,
              dan arsip komunitas dapat dikelola dalam satu aplikasi.
            </p>
            <div>
              <Link to="/" className="seo-button seo-button-primary">Baca Landing Page</Link>
              <Link to="/" className="seo-button seo-button-secondary">Coba Akun Demo</Link>
            </div>
          </section>

          <section className="seo-related-links" aria-labelledby="related-articles">
            <h2 id="related-articles">Artikel Terkait</h2>
            <div>
              <Link to="/aplikasi-sapa-warga-rt-digital">Aplikasi Sapa Warga dan Komunikasi RT Digital</Link>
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
