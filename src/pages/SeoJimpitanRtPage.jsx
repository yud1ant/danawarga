import { Link } from 'react-router-dom';
import { BRAND_NAME, LOGO_SRC } from '../constants';
import { HOME_COMPARISON_TABLE, getSeoPage } from '../seo/seoCatalog';
import { useSeoHead } from '../seo/useSeoHead';
import { SeoComparisonTable, SeoFaqSection, SeoTldr } from '../seo/SeoBlocks';
import './SeoArticlePage.css';

const seoEntry = getSeoPage('/iuran-jimpitan-rt-digital');
const pageTitle = seoEntry.title;

export default function SeoJimpitanRtPage() {
  useSeoHead('/iuran-jimpitan-rt-digital');

  return (
    <main className="seo-article-page">
      <header className="seo-article-hero">
        <nav className="seo-article-nav" aria-label="Navigasi artikel">
          <Link to="/" className="seo-brand">
            <img src={LOGO_SRC} alt="Logo DANAWARGA" />
            <span>{BRAND_NAME} <small>Aplikasi iuran warga</small></span>
          </Link>
        </nav>

        <section className="seo-hero-content">
          <p className="seo-eyebrow">Iuran Warga Digital</p>
          <h1>{pageTitle}</h1>
          <p className="seo-lead">
            Jimpitan adalah kebiasaan gotong royong yang sederhana, tetapi pencatatannya tetap
            perlu rapi agar dana warga mudah dipantau dan dipertanggungjawabkan.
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
            <strong>Iuran jimpitan RT, kas lingkungan, dan pencatatan warga</strong>
          </div>
          <div>
            <span>Untuk</span>
            <strong>Ketua RT, bendahara, koordinator, dan pengurus lingkungan</strong>
          </div>
          <div>
            <span>Terakhir diperbarui</span>
            <strong>Desember 2026</strong>
          </div>
        </aside>

        <div className="seo-article-content">
          <SeoTldr text={seoEntry.tldr} />
          <p>
            Di banyak lingkungan, <strong>jimpitan</strong> menjadi cara sederhana untuk
            mengumpulkan dana warga. Bentuknya bisa iuran kecil harian, mingguan, atau bulanan
            yang dipakai untuk kebutuhan lingkungan seperti keamanan, kebersihan, sosial,
            perlengkapan kegiatan, atau dana kas RT.
          </p>
          <p>
            Walaupun nominalnya sering kecil, jimpitan tetap membutuhkan pencatatan yang rapi.
            Jika hanya dicatat di buku tulis, chat, atau ingatan pengurus, data setoran bisa
            tercecer. Pengurus juga bisa kesulitan saat ingin melihat siapa yang sudah setor,
            siapa yang belum, dan berapa saldo kas yang terkumpul.
          </p>

          <h2>Apa Itu Iuran Jimpitan RT Digital?</h2>
          <p>
            Iuran jimpitan RT digital adalah cara mencatat jimpitan warga memakai aplikasi atau
            sistem online. Pengurus tetap menjalankan kebiasaan gotong royong seperti biasa, tetapi
            data pembayaran, kas, dan laporan disimpan lebih tertib.
          </p>
          <p>
            Dengan pencatatan digital, bendahara atau koordinator bisa memasukkan setoran warga,
            melihat rekap pembayaran, memantau tunggakan, dan membuat laporan kas tanpa harus
            membuka banyak catatan manual.
          </p>

          <h2>Kenapa Jimpitan Perlu Dicatat Rapi?</h2>
          <p>
            Jimpitan biasanya berasal dari banyak warga dengan nominal yang berulang. Justru karena
            transaksinya kecil dan sering, catatan mudah berantakan jika tidak dikelola sejak awal.
            Selisih sedikit demi sedikit bisa membuat laporan sulit dijelaskan.
          </p>
          <div className="seo-feature-grid">
            <span>Setoran warga lebih mudah dicek</span>
            <span>Tunggakan jimpitan terlihat jelas</span>
            <span>Kas RT lebih transparan</span>
            <span>Laporan bulanan lebih cepat dibuat</span>
            <span>Pengurus baru mudah melanjutkan data</span>
            <span>Warga lebih percaya pada pencatatan</span>
          </div>

          <h2>Masalah Umum Jika Masih Manual</h2>
          <p>
            Pencatatan manual tetap bisa digunakan, tetapi sering menimbulkan kendala saat data
            semakin banyak. Buku catatan bisa rusak atau hilang, spreadsheet bisa tersimpan di
            perangkat pribadi, dan informasi di grup chat sulit dicari kembali.
          </p>
          <p>
            Masalah lain muncul saat pengurus perlu membuat laporan. Bendahara harus menghitung
            ulang setoran, mencocokkan uang masuk dan keluar, lalu menjelaskan saldo kepada warga.
            Jika datanya tidak rapi, pekerjaan sederhana bisa berubah menjadi melelahkan.
          </p>

          <h2>DANAWARGA untuk Pencatatan Jimpitan</h2>
          <p>
            DANAWARGA dapat membantu pengurus RT/RW mencatat iuran warga, termasuk iuran kecil
            seperti jimpitan. Pengurus dapat membuat jenis iuran sesuai kebutuhan komunitas,
            mencatat pembayaran, melihat status warga, dan memantau kas masuk maupun kas keluar.
          </p>
          <p>
            Jika jimpitan dikumpulkan oleh koordinator RT atau petugas tertentu, pencatatan juga
            bisa dibuat lebih tertib. Dana yang terkumpul dapat dicatat terlebih dahulu, lalu
            diserahkan ke bendahara untuk masuk ke kas komunitas.
          </p>

          <h2>Transparansi untuk Pengurus dan Warga</h2>
          <p>
            Salah satu manfaat utama iuran jimpitan RT digital adalah transparansi. Pengurus bisa
            menunjukkan rekap pemasukan dan pengeluaran dengan lebih mudah. Warga juga dapat
            mengetahui informasi penting tanpa harus menunggu laporan manual yang lama dibuat.
          </p>
          <p>
            Transparansi bukan berarti semua hal harus rumit. Justru dengan sistem yang rapi,
            pengurus dapat bekerja lebih tenang, warga lebih percaya, dan dana lingkungan bisa
            digunakan sesuai kebutuhan bersama.
          </p>

          <h2>Bisa Disesuaikan dengan Kebiasaan RT</h2>
          <p>
            Setiap lingkungan punya cara sendiri dalam menjalankan jimpitan. Ada yang nominalnya
            tetap, ada yang sukarela, ada yang ditarik mingguan, dan ada juga yang digabung dengan
            iuran keamanan atau kebersihan.
          </p>
          <p>
            Karena itu, aplikasi pencatatan jimpitan sebaiknya fleksibel. DANAWARGA dapat dipakai
            untuk kebutuhan iuran yang berbeda-beda, sehingga pengurus tidak harus mengubah budaya
            gotong royong yang sudah berjalan.
          </p>

          <h2>Mulai dari Pencatatan Sederhana</h2>
          <p>
            Digitalisasi jimpitan tidak harus langsung besar. Pengurus bisa mulai dari pencatatan
            setoran warga, rekap kas, dan laporan bulanan. Setelah terbiasa, fitur lain seperti
            arsip, pengumuman, direktori warga, atau broadcast informasi dapat digunakan sesuai
            kebutuhan.
          </p>
          <p>
            Untuk RT/RW yang ingin menata pencatatan dana warga dengan lebih rapi, iuran jimpitan
            RT digital bisa menjadi langkah awal yang ringan tetapi bermanfaat.
          </p>

          <SeoComparisonTable table={HOME_COMPARISON_TABLE} />

          <SeoFaqSection faqs={seoEntry.faqs} id="jimpitan-faq" />

          <section className="seo-cta-panel">
            <h2>Coba Catat Iuran Warga dengan DANAWARGA</h2>
            <p>
              Buka landing page DANAWARGA untuk melihat fitur iuran, kas, laporan, dan mencoba
              akun demo sebelum digunakan untuk lingkungan atau komunitas warga.
            </p>
            <div>
              <Link to="/login" className="seo-button seo-button-primary">Coba Akun Demo</Link>
              <Link to="/download-aplikasi-rt/" className="seo-button seo-button-secondary">Download Aplikasi RT</Link>
            </div>
          </section>

          <section className="seo-related-links" aria-labelledby="related-articles">
            <h2 id="related-articles">Artikel Terkait</h2>
            <div>
              <Link to="/aplikasi-rt-online-gratis/">Aplikasi RT Online Gratis (Web/PWA)</Link>
              <Link to="/aplikasi-iuran-kas-rt-rw/">Aplikasi Iuran RT Gratis &amp; Kas RT/RW</Link>
              <Link to="/aplikasi-iuran-bulanan-warga/">Aplikasi Iuran Bulanan Warga</Link>
              <Link to="/aplikasi-manajemen-iuran-warga/">Aplikasi Iuran Warga Gratis</Link>
              <Link to="/apa-itu-danawarga/">Apa Itu DANAWARGA?</Link>
            </div>
          </section>
        </div>
      </article>
    </main>
  );
}
