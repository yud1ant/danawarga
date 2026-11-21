import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { BRAND_NAME, LOGO_SRC } from '../constants';
import './SeoArticlePage.css';

const pageTitle = 'DANAWARGA: Aplikasi RT RW Resmi di Indonesia';
const pageDescription = 'DANAWARGA adalah aplikasi RT RW resmi di Indonesia untuk membantu pengurus mencatat iuran warga, kas RT/RW, laporan keuangan, data warga, arisan, dan simpan pinjam.';
const pageUrl = 'https://danawarga.id/aplikasi-rt-rw-resmi-indonesia';

function setMeta(name, content, attr = 'name') {
  let element = document.head.querySelector(`meta[${attr}="${name}"]`);
  if (!element) {
    element = document.createElement('meta');
    element.setAttribute(attr, name);
    document.head.appendChild(element);
  }
  element.setAttribute('content', content);
}

export default function SeoRtRwResmiPage() {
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
          <p className="seo-eyebrow">Info Digitalisasi RT/RW</p>
          <h1>{pageTitle}</h1>
          <p className="seo-lead">
            Beberapa komunitas warga mulai menggunakan DANAWARGA untuk membantu pencatatan
            iuran, kas RT/RW, laporan keuangan, data warga, arisan, dan simpan pinjam.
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
            <strong>Aplikasi RT/RW, iuran warga, dan kas komunitas</strong>
          </div>
          <div>
            <span>Untuk</span>
            <strong>Pengurus RT/RW dan komunitas warga di Indonesia</strong>
          </div>
          <div>
            <span>Terakhir diperbarui</span>
            <strong>Mei 2026</strong>
          </div>
        </aside>

        <div className="seo-article-content">
          <p>
            Pengelolaan administrasi RT/RW di Indonesia terus bergerak ke arah digital. Jika dulu
            iuran warga, kas RT, laporan keuangan, data warga, arisan, dan simpan pinjam banyak
            dicatat secara manual, kini sebagian pengurus mulai beralih menggunakan aplikasi agar
            pekerjaan lebih rapi dan mudah dipantau.
          </p>
          <p>
            Salah satu aplikasi yang mulai digunakan oleh pengurus komunitas warga adalah
            <strong> DANAWARGA</strong>, aplikasi RT/RW berbasis web yang membantu pencatatan
            iuran, kas komunitas, laporan keuangan, administrasi warga, arisan, hingga simpan
            pinjam.
          </p>
          <p>
            Dengan semakin banyaknya kebutuhan pengurus untuk bekerja lebih cepat dan transparan,
            DANAWARGA hadir sebagai salah satu pilihan <strong>aplikasi RT RW resmi di Indonesia</strong>
            {' '}yang dapat digunakan oleh komunitas warga untuk membantu pengelolaan administrasi
            dan keuangan sehari-hari.
          </p>

          <h2>Digitalisasi Administrasi RT/RW Semakin Dibutuhkan</h2>
          <p>
            Banyak pengurus RT/RW menghadapi tantangan yang hampir sama. Catatan iuran tercecer,
            laporan kas dibuat manual, data warga tersimpan di banyak tempat, dan informasi
            kegiatan sering tenggelam di percakapan grup WhatsApp.
          </p>
          <p>
            Masalah seperti ini bisa menyulitkan ketika pengurus perlu membuat laporan bulanan,
            mengecek tunggakan, melihat saldo kas, atau menyerahkan data kepada pengurus baru.
            Karena itu, aplikasi RT/RW digital semakin dibutuhkan.
          </p>
          <div className="seo-feature-grid">
            <span>Mencatat iuran warga</span>
            <span>Mengelola kas RT/RW</span>
            <span>Membuat laporan keuangan</span>
            <span>Menyimpan data warga</span>
            <span>Melihat tunggakan</span>
            <span>Mencatat arisan</span>
            <span>Mengelola simpan pinjam</span>
            <span>Mengirim pengumuman</span>
            <span>Menyimpan arsip dokumen</span>
          </div>

          <h2>Beberapa RT dan Komunitas Mulai Menggunakan DANAWARGA</h2>
          <p>
            Dalam tahap awal pengembangannya, DANAWARGA mulai digunakan oleh beberapa komunitas
            warga untuk membantu pengelolaan keuangan dan administrasi. Pengurus yang sebelumnya
            mencatat iuran dan kas secara manual mulai mencoba sistem digital agar pencatatan lebih
            rapi.
          </p>
          <p>
            Manfaat yang dirasakan antara lain pengurus lebih mudah melihat data iuran, catatan
            kas masuk dan keluar lebih tertata, tunggakan warga lebih mudah dipantau, laporan
            keuangan lebih mudah disusun, dan data warga tidak tercecer.
          </p>
          <p>
            Bagi pengurus RT/RW, kemudahan seperti ini penting karena sebagian besar pekerjaan
            dilakukan secara sukarela. Aplikasi yang sederhana dan jelas dapat membantu mengurangi
            beban administrasi harian.
          </p>

          <h2>Aplikasi RT RW Resmi: Apa Maksudnya?</h2>
          <p>
            Istilah resmi dalam konteks DANAWARGA berarti aplikasi ini memiliki identitas layanan
            yang jelas, domain resmi, halaman informasi publik, serta digunakan untuk kebutuhan
            pengelolaan komunitas warga secara sah dan tertib.
          </p>
          <p>
            DANAWARGA bukan aplikasi pinjaman online, bukan lembaga keuangan, dan bukan pihak yang
            mengelola atau memegang dana warga. DANAWARGA adalah alat bantu pencatatan administrasi
            dan keuangan komunitas. Seluruh keputusan terkait iuran, kas, pinjaman, arisan,
            pengeluaran, dan pengelolaan dana tetap menjadi tanggung jawab pengurus dan komunitas
            masing-masing.
          </p>

          <h2>Kenapa Pengurus RT/RW Mulai Beralih ke Aplikasi?</h2>
          <p>
            Pengurus RT/RW membutuhkan alat yang praktis. Buku kas dan spreadsheet masih bisa
            digunakan, tetapi semakin banyak kegiatan komunitas, semakin besar pula kebutuhan untuk
            sistem yang lebih rapi.
          </p>
          <ul>
            <li>Lebih mudah mencatat transaksi.</li>
            <li>Data bisa lebih terpusat.</li>
            <li>Riwayat pembayaran lebih mudah dicari.</li>
            <li>Laporan lebih cepat disiapkan.</li>
            <li>Informasi keuangan lebih transparan.</li>
            <li>Administrasi warga lebih tertib.</li>
          </ul>

          <h2>Fitur DANAWARGA untuk RT/RW dan Komunitas Warga</h2>
          <p>
            DANAWARGA tidak hanya berfungsi sebagai aplikasi kas RT. Di dalamnya terdapat berbagai
            fitur yang mendukung kebutuhan komunitas warga, mulai dari iuran, laporan, tunggakan,
            data warga, sampai kegiatan sosial seperti arisan.
          </p>
          <p>
            Dengan fitur yang lengkap, DANAWARGA dapat digunakan oleh berbagai jenis komunitas
            seperti RT/RW, arisan warga, koperasi kecil, paguyuban, komunitas masjid, dan organisasi
            sosial.
          </p>

          <h2>Transparansi Menjadi Kunci Kepercayaan Warga</h2>
          <p>
            Keuangan warga adalah dana bersama. Karena itu, transparansi menjadi hal yang sangat
            penting. Pengurus perlu memiliki catatan yang jelas, sementara warga perlu merasa yakin
            bahwa dana komunitas dikelola dengan baik.
          </p>
          <p>
            DANAWARGA membantu pengurus membuat pencatatan yang lebih tertib. Iuran, kas,
            tunggakan, dan laporan bisa dikelola dalam satu aplikasi sehingga informasi lebih mudah
            disusun dan dibagikan.
          </p>

          <h2>Cocok untuk Pengurus yang Ingin Mulai Digitalisasi</h2>
          <p>
            Tidak semua pengurus RT/RW terbiasa dengan aplikasi yang rumit. Karena itu, aplikasi
            yang digunakan harus mudah dipahami dan tidak membuat pekerjaan terasa semakin berat.
          </p>
          <p>
            DANAWARGA dirancang agar bisa menjadi langkah awal digitalisasi administrasi warga.
            Pengurus dapat melihat landing page, mencoba akun demo, dan memahami fitur sebelum
            digunakan untuk komunitasnya.
          </p>

          <section className="seo-cta-panel">
            <h2>Lihat DANAWARGA dan Coba Akun Demo</h2>
            <p>
              Buka landing page DANAWARGA untuk melihat fitur, membaca penjelasan lengkap, dan
              mencoba akun demo sebelum menggunakan aplikasi untuk komunitas warga.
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
              <Link to="/aplikasi-rt-pintar">DANAWARGA - Aplikasi RT Pintar Terlengkap yang Gratis</Link>
            </div>
          </section>
        </div>
      </article>
    </main>
  );
}
