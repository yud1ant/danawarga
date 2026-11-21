import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { BRAND_NAME, LOGO_SRC } from '../constants';
import './SeoArticlePage.css';

const pageTitle = 'Apa Itu DANAWARGA? Platform Pencatatan Keuangan Komunitas untuk Warga';
const pageDescription = 'DANAWARGA adalah platform pencatatan keuangan komunitas untuk membantu RT/RW, arisan, paguyuban, dan komunitas warga mengelola iuran, kas, laporan, dan administrasi.';
const pageUrl = 'https://danawarga.id/apa-itu-danawarga';

function setMeta(name, content, attr = 'name') {
  let element = document.head.querySelector(`meta[${attr}="${name}"]`);
  if (!element) {
    element = document.createElement('meta');
    element.setAttribute(attr, name);
    document.head.appendChild(element);
  }
  element.setAttribute('content', content);
}

export default function SeoApaItuDanawargaPage() {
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
          <p className="seo-eyebrow">Tentang DANAWARGA</p>
          <h1>{pageTitle}</h1>
          <p className="seo-lead">
            Penjelasan sederhana tentang peran DANAWARGA sebagai alat bantu pencatatan
            administrasi dan keuangan komunitas warga.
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
            <strong>Definisi, peran, data, privasi, dan tanggung jawab</strong>
          </div>
          <div>
            <span>Untuk</span>
            <strong>Pengurus komunitas dan warga pengguna DANAWARGA</strong>
          </div>
          <div>
            <span>Terakhir diperbarui</span>
            <strong>Mei 2026</strong>
          </div>
        </aside>

        <div className="seo-article-content">
          <p>
            DANAWARGA dibuat untuk membantu komunitas mencatat dan mengelola administrasi
            keuangan secara lebih rapi. Aplikasi ini dirancang untuk kebutuhan komunitas warga
            seperti RT/RW, arisan, paguyuban, koperasi kecil, komunitas masjid, dan kelompok
            sosial yang membutuhkan pencatatan iuran, kas, simpanan, pinjaman, serta laporan
            keuangan yang lebih transparan.
          </p>
          <p>
            Agar tidak terjadi salah paham, penting untuk memahami apa itu DANAWARGA, bagaimana
            perannya, dan siapa yang bertanggung jawab atas data maupun pengelolaan dana di dalam
            komunitas.
          </p>

          <h2>DANAWARGA Adalah Alat Bantu Pencatatan</h2>
          <p>
            DANAWARGA adalah platform yang dikembangkan untuk membantu pengurus komunitas
            mengelola pencatatan administrasi dan keuangan. Melalui aplikasi ini, komunitas dapat
            mencatat iuran warga, kas masuk dan keluar, simpanan, pinjaman, laporan, data anggota,
            serta kebutuhan administrasi lainnya.
          </p>
          <p>
            Namun, DANAWARGA bukan pihak yang mengelola dana komunitas. DANAWARGA tidak menyimpan,
            memegang, menyalurkan, menjamin, atau mengambil keputusan atas dana yang dimiliki
            komunitas. Seluruh pengelolaan dana tetap berada di tangan komunitas dan pengurus
            masing-masing.
          </p>

          <h2>DANAWARGA Bukan Lembaga Keuangan</h2>
          <p>
            DANAWARGA bukan lembaga keuangan, bukan koperasi, bukan layanan pinjaman online,
            bukan penyelenggara pinjaman, dan bukan penjamin transaksi. Jika suatu komunitas
            menggunakan fitur simpan pinjam, keputusan terkait persetujuan, pencairan, penagihan,
            pelunasan, dan aturan pinjaman tetap menjadi tanggung jawab komunitas tersebut.
          </p>
          <p>
            Aplikasi ini hanya membantu mencatat data agar lebih rapi dan mudah dipantau. Aturan
            internal komunitas tetap ditentukan oleh pengurus dan anggota komunitas masing-masing.
          </p>

          <h2>Siapa yang Bertanggung Jawab atas Data Komunitas?</h2>
          <p>
            Setiap komunitas yang menggunakan DANAWARGA memiliki admin komunitas. Admin komunitas
            adalah perwakilan resmi yang bertanggung jawab mengelola akun, data anggota, dan data
            keuangan komunitas di dalam aplikasi.
          </p>
          <p>
            Admin komunitas bertanggung jawab memastikan data yang dimasukkan benar, menjaga
            kerahasiaan username dan password, serta menggunakan aplikasi sesuai tujuan
            pengelolaan komunitas yang sah.
          </p>

          <h2>Penggunaan DANAWARGA</h2>
          <p>
            DANAWARGA hanya boleh digunakan untuk keperluan pengelolaan komunitas yang sah.
            Contohnya adalah pencatatan iuran warga, kas RT/RW, simpanan, pinjaman, arisan,
            laporan keuangan, pengumuman, dan administrasi warga.
          </p>
          <p>
            Komunitas dilarang menggunakan DANAWARGA untuk kegiatan yang melanggar hukum,
            penipuan, penggelapan dana, atau tindakan lain yang merugikan anggota komunitas.
            Aplikasi ini juga tidak boleh digunakan untuk menyimpan atau memproses data yang tidak
            berkaitan dengan kebutuhan pengelolaan komunitas.
          </p>

          <h2>Data dan Privasi Komunitas</h2>
          <p>
            Data yang dimasukkan ke dalam DANAWARGA adalah milik komunitas yang bersangkutan.
            DANAWARGA berkomitmen untuk tidak menjual atau menyebarkan data komunitas kepada
            pihak ketiga tanpa izin.
          </p>
          <p>
            Untuk pengembangan layanan, DANAWARGA dapat menggunakan data dalam bentuk agregat dan
            anonim, tanpa menampilkan identitas pribadi anggota atau komunitas secara langsung.
          </p>

          <h2>Ketersediaan Layanan dan Biaya</h2>
          <p>
            DANAWARGA berusaha menjaga layanan agar tetap dapat digunakan dengan baik. Meski
            begitu, seperti layanan digital lainnya, gangguan teknis, pemeliharaan, atau
            pembaruan sistem tetap dapat terjadi sewaktu-waktu.
          </p>
          <p>
            DANAWARGA merupakan proyek sosial untuk membantu pengelolaan keuangan komunitas warga
            Indonesia. Layanan inti DANAWARGA disediakan secara gratis. Jika di kemudian hari
            tersedia fitur tambahan berbayar, hal tersebut akan diinformasikan terlebih dahulu.
          </p>

          <h2>Batasan Tanggung Jawab</h2>
          <p>
            Karena DANAWARGA hanya berperan sebagai alat bantu pencatatan, DANAWARGA tidak
            bertanggung jawab atas kesalahan input data, perselisihan internal komunitas,
            keputusan pinjaman, penggunaan dana, atau kerugian yang timbul akibat kelalaian
            pengurus maupun penyalahgunaan akun.
          </p>
          <p>
            Setiap keputusan terkait iuran, kas, simpanan, pinjaman, pencairan, penagihan, dan
            penggunaan dana tetap menjadi tanggung jawab komunitas masing-masing.
          </p>

          <section className="seo-cta-panel">
            <h2>Lihat DANAWARGA Lebih Lengkap</h2>
            <p>
              Buka landing page DANAWARGA untuk melihat fitur, membaca penjelasan lengkap, dan
              mencoba akun demo sebelum menggunakan aplikasi untuk komunitas warga.
            </p>
            <div>
              <Link to="/" className="seo-button seo-button-primary">Baca Landing Page</Link>
              <Link to="/" className="seo-button seo-button-secondary">Coba Akun Demo</Link>
            </div>
          </section>

          <section className="seo-related-links" aria-labelledby="related-articles-apa">
            <h2 id="related-articles-apa">Artikel Terkait</h2>
            <div>
              <Link to="/danawarga-bukan-aplikasi-pinjol">DANAWARGA Bukan Aplikasi Pinjol</Link>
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
