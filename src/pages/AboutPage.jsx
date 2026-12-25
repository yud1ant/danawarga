import { Link } from 'react-router-dom';
import { CONTACT_EMAIL } from '../lib/kontak';
import { BRAND_NAME, LOGO_SRC } from '../constants';
import { useSeoHead } from '../seo/useSeoHead';
import './SeoArticlePage.css';

export default function AboutPage() {
  useSeoHead('/about');

  return (
    <main className="seo-article-page">
      <header className="seo-article-hero">
        <nav className="seo-article-nav" aria-label="Navigasi tentang Danawarga">
          <Link to="/" className="seo-brand">
            <img src={LOGO_SRC} alt="Logo DANAWARGA" />
            <span>{BRAND_NAME} <small>Aplikasi iuran warga</small></span>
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
            <a href={`mailto:${CONTACT_EMAIL}`} className="seo-button seo-button-secondary">Hubungi Kami</a>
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
            <strong><a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a></strong>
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
              <a href={`mailto:${CONTACT_EMAIL}`} className="seo-button seo-button-primary">{CONTACT_EMAIL}</a>
            </div>
          </section>

          <h2>Komitmen Transparansi, Privasi &amp; Bukan Pinjol</h2>
          <p>
            Banyak pengurus bertanya: <strong>kenapa DANAWARGA gratis?</strong> DANAWARGA
            adalah proyek sosial nonkomersial dari aktivis kemasyarakatan Indonesia. Berawal dari
            kebutuhan mencatat kas di lingkungan sendiri, aplikasi ini terus dikembangkan dan
            dibagikan <strong>100% gratis</strong> agar pengurus RT/RW, masjid,
            PKK, dan paguyuban lain bisa mengelola kas bersama tanpa terbebani biaya langganan
            bulanan, tanpa batas anggota/transaksi, dan tanpa rencana untuk menjadikannya
            berbayar.
          </p>
          <ul>
            <li><strong>100% gratis tanpa batas:</strong> seluruh fitur pencatatan iuran warga, iuran bulanan, kas RT/RW, arisan, simpan pinjam internal, dan laporan PDF QR dapat digunakan gratis tanpa langganan dan tanpa kuota.</li>
            <li><strong>Data terpisah antar komunitas:</strong> DANAWARGA menggunakan arsitektur multi-komunitas sehingga catatan setiap RT, RW, atau paguyuban tersimpan terpisah sesuai komunitasnya.</li>
            <li><strong>Bukan aplikasi pinjol:</strong> DANAWARGA tidak menyalurkan pinjaman publik, tidak menyimpan dana pengguna, dan tidak melakukan penagihan. Semua transaksi dan keputusan dana sepenuhnya di tangan komunitas.</li>
            <li><strong>Akses aman lewat web (PWA):</strong> selalu gunakan domain resmi <strong>danawarga.id</strong>; DANAWARGA tidak mendistribusikan file APK tidak resmi.</li>
          </ul>
          <section className="seo-related-links" aria-labelledby="about-related">
            <h2 id="about-related">Kenali DANAWARGA Lebih Dekat</h2>
            <div>
              <Link to="/aplikasi-rt-gratis-proyek-sosial/">Proyek Sosial DANAWARGA: Kenapa Gratis?</Link>
              <Link to="/apa-itu-danawarga/">Apa Itu DANAWARGA?</Link>
              <Link to="/panduan/">Semua Panduan</Link>
              <Link to="/aplikasi-iuran-kas-rt-rw/">Aplikasi Iuran RT Gratis &amp; Kas RT/RW</Link>
              <Link to="/aplikasi-iuran-bulanan-warga/">Aplikasi Iuran Bulanan Warga</Link>
              <Link to="/download-aplikasi-rt/">Download Aplikasi RT Gratis</Link>
              <Link to="/aplikasi-simpan-pinjam-warga/">Simpan Pinjam Warga</Link>
              <Link to="/danawarga-bukan-aplikasi-pinjol/">Bukan Aplikasi Pinjol</Link>
              <Link to="/syarat-ketentuan/">Syarat &amp; Ketentuan</Link>
              <Link to="/kebijakan-privasi/">Kebijakan Privasi</Link>
            </div>
          </section>
        </div>
      </article>
    </main>
  );
}
