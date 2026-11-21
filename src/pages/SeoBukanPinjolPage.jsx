import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { BRAND_NAME, LOGO_SRC } from '../constants';
import './SeoArticlePage.css';

const pageTitle = 'DANAWARGA Bukan Aplikasi Pinjol: Ini Peran Sebenarnya';
const pageDescription = 'DANAWARGA bukan aplikasi pinjol. Fitur simpan pinjam hanya alat pencatatan internal komunitas untuk mencatat simpanan, pinjaman, angsuran, dan riwayat transaksi.';
const pageUrl = 'https://danawarga.id/danawarga-bukan-aplikasi-pinjol';

function setMeta(name, content, attr = 'name') {
  let element = document.head.querySelector(`meta[${attr}="${name}"]`);
  if (!element) {
    element = document.createElement('meta');
    element.setAttribute(attr, name);
    document.head.appendChild(element);
  }
  element.setAttribute('content', content);
}

export default function SeoBukanPinjolPage() {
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
          <p className="seo-eyebrow">Penjelasan Fitur Simpan Pinjam</p>
          <h1>{pageTitle}</h1>
          <p className="seo-lead">
            DANAWARGA tidak menyediakan pinjaman, tidak menentukan bunga, tidak menagih, dan tidak
            memegang dana warga. Fitur simpan pinjam hanya untuk pencatatan komunitas.
          </p>
          <div className="seo-hero-cta">
            <Link to="/" className="seo-button seo-button-primary">Lihat DANAWARGA</Link>
            <Link to="/apa-itu-danawarga" className="seo-button seo-button-secondary">Apa Itu DANAWARGA?</Link>
          </div>
        </section>
      </header>

      <article className="seo-article-shell">
        <aside className="seo-article-aside" aria-label="Ringkasan artikel">
          <div>
            <span>Topik</span>
            <strong>Batasan fitur simpan pinjam dan peran DANAWARGA</strong>
          </div>
          <div>
            <span>Untuk</span>
            <strong>Pengurus dan warga yang ingin memahami fitur simpan pinjam</strong>
          </div>
          <div>
            <span>Terakhir diperbarui</span>
            <strong>Mei 2026</strong>
          </div>
        </aside>

        <div className="seo-article-content">
          <p>
            DANAWARGA memiliki fitur simpan pinjam untuk komunitas warga. Namun, penting untuk
            dipahami bahwa <strong>DANAWARGA bukan aplikasi pinjaman online atau pinjol</strong>.
          </p>
          <p>
            DANAWARGA tidak menyediakan dana pinjaman, tidak menawarkan kredit, tidak menentukan
            bunga, tidak menagih pinjaman, dan tidak mengambil keputusan atas pengajuan pinjaman
            warga. DANAWARGA hanya berfungsi sebagai alat bantu pencatatan administrasi dan
            keuangan komunitas.
          </p>

          <h2>DANAWARGA Adalah Alat Bantu Pencatatan</h2>
          <p>
            DANAWARGA dibuat untuk membantu komunitas mencatat keuangan dan administrasi secara
            lebih rapi. Di dalam aplikasi, pengurus dapat mencatat iuran warga, kas komunitas,
            laporan keuangan, data warga, arisan, dan simpan pinjam internal komunitas.
          </p>
          <p>
            Semua fitur tersebut bertujuan membantu pencatatan. DANAWARGA tidak mengelola dana
            komunitas dan tidak memegang uang warga.
          </p>

          <h2>Fitur Simpan Pinjam Hanya untuk Catatan Internal</h2>
          <p>
            Beberapa komunitas memiliki kegiatan simpan pinjam antar anggota. Dalam kegiatan
            seperti ini, pengurus biasanya perlu mencatat simpanan, pengajuan pinjaman, angsuran,
            sisa pinjaman, dan riwayat pembayaran.
          </p>
          <p>
            DANAWARGA menyediakan fitur simpan pinjam untuk membantu pencatatan tersebut. Namun,
            fitur ini bukan layanan pinjaman online. Seluruh aturan simpan pinjam tetap ditentukan
            oleh komunitas masing-masing.
          </p>
          <ul>
            <li>Siapa yang boleh meminjam.</li>
            <li>Berapa nominal pinjaman.</li>
            <li>Apakah ada biaya admin atau tidak.</li>
            <li>Bagaimana cara membayar angsuran.</li>
            <li>Kapan pinjaman dianggap lunas.</li>
            <li>Apa yang terjadi jika ada keterlambatan.</li>
          </ul>

          <h2>DANAWARGA Tidak Menyediakan Pinjaman</h2>
          <p>
            DANAWARGA tidak memberikan dana pinjaman kepada warga atau komunitas. Jika ada pinjaman
            di dalam komunitas, dana tersebut berasal dari komunitas itu sendiri, sesuai aturan
            yang disepakati oleh pengurus dan anggota.
          </p>
          <p>
            DANAWARGA juga tidak menawarkan limit kredit, tidak mencairkan dana, tidak
            menghubungkan pengguna dengan pemberi pinjaman, dan tidak menjadi perantara pinjaman.
            Tidak ada proses pinjaman dari DANAWARGA kepada warga.
          </p>

          <h2>DANAWARGA Tidak Menentukan Bunga atau Biaya</h2>
          <p>
            DANAWARGA tidak menentukan bunga, biaya admin, denda, atau aturan pembayaran. Jika
            komunitas memiliki aturan tertentu, aturan tersebut sepenuhnya menjadi keputusan
            komunitas.
          </p>

          <h2>DANAWARGA Tidak Menagih Pinjaman</h2>
          <p>
            DANAWARGA bukan pihak penagih. Jika terdapat pinjaman internal komunitas, komunikasi,
            pengingat, dan penagihan menjadi tanggung jawab pengurus komunitas sesuai kesepakatan
            bersama.
          </p>
          <p>
            DANAWARGA tidak melakukan penagihan langsung kepada anggota, tidak menghubungi kontak
            pribadi untuk menagih, dan tidak melakukan tindakan penagihan dalam bentuk apa pun.
          </p>

          <h2>Keputusan Pinjaman Ada di Komunitas</h2>
          <p>
            Setiap keputusan terkait simpan pinjam berada di tangan komunitas. Pengurus dan
            anggota menentukan sendiri aturan, persetujuan, pencairan, angsuran, pelunasan, dan
            penyelesaian apabila terjadi masalah.
          </p>
          <p>
            DANAWARGA tidak menyetujui atau menolak pinjaman. Aplikasi hanya membantu mencatat
            status dan riwayat transaksi agar pengurus lebih mudah memantau kondisi simpan pinjam
            komunitas.
          </p>

          <h2>Kenapa Penjelasan Ini Penting?</h2>
          <p>
            Istilah simpan pinjam sering disalahpahami. Sebagian orang bisa mengira bahwa aplikasi
            dengan fitur pinjaman berarti aplikasi tersebut adalah aplikasi pinjol. Padahal, dalam
            konteks DANAWARGA, fitur simpan pinjam hanya ditujukan untuk pencatatan internal
            komunitas.
          </p>
          <div className="seo-feature-grid">
            <span>Bukan aplikasi pinjol</span>
            <span>Tidak memberikan pinjaman</span>
            <span>Tidak menagih pinjaman</span>
            <span>Tidak menentukan bunga</span>
            <span>Tidak mengelola dana warga</span>
            <span>Keputusan ada di komunitas</span>
          </div>

          <section className="seo-cta-panel">
            <h2>Lihat Peran DANAWARGA dengan Lebih Jelas</h2>
            <p>
              Buka landing page DANAWARGA untuk melihat fitur, membaca penjelasan lengkap, dan
              mencoba akun demo sebelum menggunakan aplikasi untuk komunitas warga.
            </p>
            <div>
              <Link to="/" className="seo-button seo-button-primary">Baca Landing Page</Link>
              <Link to="/" className="seo-button seo-button-secondary">Coba Akun Demo</Link>
            </div>
          </section>

          <section className="seo-related-links" aria-labelledby="related-articles-pinjol">
            <h2 id="related-articles-pinjol">Artikel Terkait</h2>
            <div>
              <Link to="/apa-itu-danawarga">Apa Itu DANAWARGA?</Link>
              <Link to="/aplikasi-android-pencatatan-kas-iuran-laporan-rt">Aplikasi Android Pencatatan Kas, Iuran, dan Laporan RT</Link>
              <Link to="/aplikasi-iuran-kas-rt-rw">DANAWARGA: Aplikasi Online Iuran Kas RT RW Gratis</Link>
              <Link to="/aplikasi-rt-pintar">DANAWARGA - Aplikasi RT Pintar Terlengkap yang Gratis</Link>
              <Link to="/aplikasi-rt-rw-resmi-indonesia">DANAWARGA: Aplikasi RT RW Resmi di Indonesia</Link>
            </div>
          </section>
        </div>
      </article>
    </main>
  );
}
