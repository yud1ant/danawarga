import { Link } from 'react-router-dom';
import { BRAND_NAME, LOGO_SRC } from '../constants';
import { HOME_COMPARISON_TABLE, getSeoPage } from '../seo/seoCatalog';
import { useSeoHead } from '../seo/useSeoHead';
import { SeoComparisonTable, SeoFaqSection, SeoTldr } from '../seo/SeoBlocks';
import './SeoArticlePage.css';

const articles = {
  iuranLingkungan: {
    title: 'Aplikasi Iuran Lingkungan Digital untuk RT, RW, dan Komunitas',
    description: 'Aplikasi iuran lingkungan digital membantu pengurus RT/RW mencatat pembayaran warga, tunggakan, kas, dan laporan komunitas secara lebih rapi.',
    url: 'https://danawarga.id/aplikasi-iuran-lingkungan-digital',
    eyebrow: 'Iuran Lingkungan Digital',
    lead: 'Iuran lingkungan lebih mudah dipantau jika pembayaran warga, tunggakan, kas, dan laporan dicatat dalam satu sistem yang rapi.',
    topic: 'Aplikasi iuran lingkungan digital',
    audience: 'Bendahara, ketua RT/RW, koordinator, dan pengurus komunitas',
    sections: [
      {
        heading: 'Kenapa Iuran Lingkungan Perlu Digital?',
        paragraphs: [
          'Iuran lingkungan biasanya dipakai untuk keamanan, kebersihan, kegiatan sosial, perawatan fasilitas, atau kebutuhan bersama lain. Karena transaksinya berulang, pencatatan manual sering membuat pengurus harus mengecek ulang buku, spreadsheet, dan chat.',
          'Dengan aplikasi iuran lingkungan digital, pengurus dapat melihat siapa yang sudah membayar, siapa yang belum, berapa total uang masuk, dan bagaimana saldo kas komunitas bergerak dari waktu ke waktu.',
        ],
      },
      {
        heading: 'Masalah yang Sering Terjadi Jika Masih Manual',
        paragraphs: [
          'Pencatatan manual bukan salah, tetapi rawan tercecer ketika jumlah warga bertambah. Ada pembayaran beberapa bulan sekaligus, ada warga yang menunggak, dan ada pengeluaran mendadak yang harus segera dicatat.',
          'Jika data tidak rapi, laporan ke warga menjadi lambat. Pengurus juga bisa kesulitan menjelaskan saldo akhir atau mencari riwayat pembayaran tertentu.',
        ],
        chips: ['Status bayar warga', 'Tunggakan iuran', 'Kas masuk', 'Pengeluaran lingkungan', 'Laporan bulanan', 'Riwayat pembayaran'],
      },
      {
        heading: 'DANAWARGA untuk Iuran Lingkungan',
        paragraphs: [
          'DANAWARGA membantu komunitas mencatat iuran lingkungan dalam satu aplikasi. Pengurus bisa membuat jenis iuran sesuai kebutuhan, mencatat pembayaran, melihat tunggakan, dan mengelola kas komunitas.',
          'Warga juga dapat memperoleh informasi yang lebih jelas karena catatan iuran dan laporan tidak hanya tersimpan di perangkat pribadi pengurus.',
        ],
      },
      {
        heading: 'Cocok untuk RT/RW dan Komunitas Kecil',
        paragraphs: [
          'Setiap lingkungan punya aturan iuran berbeda. Ada yang bulanan, mingguan, sukarela, atau memakai beberapa jenis iuran sekaligus. Sistem yang baik sebaiknya fleksibel mengikuti kebiasaan komunitas.',
          'DANAWARGA dibuat untuk membantu pencatatan itu tanpa memaksa komunitas memakai alur yang terlalu rumit.',
        ],
      },
    ],
    related: [
      ['/aplikasi-manajemen-iuran-warga/', 'Aplikasi Manajemen Iuran Warga'],
      ['/iuran-jimpitan-rt-digital/', 'Iuran Jimpitan RT Digital'],
      ['/aplikasi-iuran-kas-rt-rw/', 'Aplikasi Iuran RT Online Gratis & Kas RT/RW'],
      ['/aplikasi-rt-pintar/', 'Aplikasi RT Pintar Terlengkap yang Gratis'],
      ['/apa-itu-danawarga/', 'Apa Itu DANAWARGA?'],
    ],
  },
  manajemenIuran: {
    title: 'Aplikasi Pembayaran Iuran Warga Gratis: Wajib, Sukarela & Kas',
    description: 'Aplikasi pembayaran iuran warga gratis (Rp 0, tanpa batas anggota & tanpa biaya transaksi/MDR). Dukung tunai, transfer/QRIS, Mode Warga & laporan PDF QR.',
    url: 'https://danawarga.id/aplikasi-manajemen-iuran-warga',
    eyebrow: 'Aplikasi Pembayaran Iuran Warga Gratis',
    lead: 'Aplikasi pembayaran iuran warga bukan hanya mencatat uang masuk, tetapi juga menjaga agar kewajiban warga, bukti bayar tunai/transfer/QRIS, dan laporan kas komunitas mudah dipahami tanpa potongan biaya layanan/MDR.',
    topic: 'Aplikasi pembayaran dan manajemen iuran warga',
    audience: 'Pengurus RT/RW, bendahara, koperasi kecil, arisan, dan komunitas warga',
    sections: [
      {
        heading: 'Apa Itu Aplikasi Manajemen Iuran?',
        paragraphs: [
          'Aplikasi manajemen iuran adalah alat bantu untuk mencatat kewajiban pembayaran anggota komunitas. Iuran bisa berupa iuran kas RT, keamanan, kebersihan, sosial, arisan, simpanan, atau jenis pembayaran lain yang disepakati bersama.',
          'Dengan sistem yang rapi, pengurus dapat memantau status pembayaran tanpa harus menghitung ulang catatan manual setiap kali membuat laporan.',
        ],
      },
      {
        heading: 'Fitur yang Dibutuhkan dalam Manajemen Iuran',
        paragraphs: [
          'Pengurus biasanya membutuhkan pencatatan multi iuran, status lunas atau belum, pembayaran beberapa periode sekaligus, tunggakan, dan rekap kas. Semua ini akan lebih mudah jika berada dalam satu sistem.',
          'DANAWARGA membantu menyatukan pencatatan tersebut dengan fitur iuran, kas, laporan, dan data warga.',
        ],
        chips: ['Multi iuran', 'Pembayaran tunai', 'Transfer/QRIS', 'Tunggakan', 'Rekap kas', 'Laporan PDF'],
      },
      {
        heading: 'Membantu Bendahara Bekerja Lebih Tenang',
        paragraphs: [
          'Bendahara sering menjadi pusat pertanyaan warga: sudah bayar atau belum, uangnya masuk ke kas mana, dan laporan bulan ini seperti apa. Jika catatan iuran rapi, jawaban bisa diberikan lebih cepat.',
          'Pengurus juga lebih mudah melakukan pergantian tugas karena data tidak hanya tersimpan di satu buku atau satu file pribadi.',
        ],
      },
      {
        heading: 'DANAWARGA sebagai Sistem Iuran Komunitas',
        paragraphs: [
          'DANAWARGA bukan hanya aplikasi catatan kas, tetapi juga membantu menghubungkan data warga dengan status iuran. Dengan begitu, pengurus bisa melihat hubungan antara anggota, pembayaran, tunggakan, dan laporan.',
          'Fitur dapat disesuaikan dengan kebutuhan komunitas, sehingga komunitas kecil tetap bisa mulai dari alur sederhana.',
        ],
      },
    ],
    related: [
      ['/aplikasi-iuran-lingkungan-digital/', 'Aplikasi Iuran Lingkungan Digital'],
      ['/aplikasi-iuran-kas-rt-rw/', 'Aplikasi Iuran RT Online Gratis & Kas RT/RW'],
      ['/aplikasi-simpan-pinjam-warga/', 'Aplikasi Simpan Pinjam Warga'],
      ['/danawarga-bukan-aplikasi-pinjol/', 'DANAWARGA Bukan Aplikasi Pinjol'],
      ['/apa-itu-danawarga/', 'Apa Itu DANAWARGA?'],
    ],
  },
  dataWarga: {
    title: 'Aplikasi Data Warga untuk RT RW dan Komunitas Lingkungan',
    description: 'Aplikasi data warga membantu RT/RW mengelola data anggota, keluarga, kontak, status iuran, direktori, arsip, dan laporan komunitas.',
    url: 'https://danawarga.id/aplikasi-data-warga-rt-digital',
    eyebrow: 'Data Warga Digital',
    lead: 'Data warga yang rapi membuat pengurus lebih mudah mengelola iuran, pengumuman, laporan, dan administrasi lingkungan.',
    topic: 'Aplikasi data warga RT/RW',
    audience: 'Ketua RT/RW, sekretaris, bendahara, dan pengurus komunitas',
    sections: [
      {
        heading: 'Data Warga Bukan Sekadar Nama dan Alamat',
        paragraphs: [
          'Dalam kegiatan RT/RW, data warga sering dipakai untuk banyak kebutuhan: iuran, keluarga, kontak darurat, pengumuman, arsip, dan laporan. Karena itu, data warga sebaiknya tidak hanya disimpan di catatan yang sulit dicari.',
          'Aplikasi data warga membantu pengurus menyimpan informasi penting dalam format yang lebih mudah dirapikan dan diperbarui.',
        ],
      },
      {
        heading: 'Masalah Data Warga Jika Tersebar',
        paragraphs: [
          'Data yang tersebar di buku, spreadsheet, dan chat membuat pengurus kesulitan saat mencari informasi. Ketika ada pergantian pengurus, data lama juga sering tidak lengkap atau sulit diteruskan.',
          'Dengan sistem digital, data komunitas dapat menjadi aset bersama yang tetap bisa dilanjutkan oleh pengurus berikutnya.',
        ],
        chips: ['Data anggota', 'Data keluarga', 'Kontak warga', 'Direktori', 'Status iuran', 'Arsip komunitas'],
      },
      {
        heading: 'DANAWARGA untuk Mengelola Data Warga',
        paragraphs: [
          'DANAWARGA menyediakan pengelolaan data warga yang terhubung dengan fitur komunitas lain seperti iuran, kas, laporan, direktori, keluarga, dan pengumuman.',
          'Dengan hubungan data seperti ini, pengurus tidak perlu mencatat hal yang sama berulang kali di banyak tempat.',
        ],
      },
      {
        heading: 'Lebih Mudah untuk Warga dan Pengurus',
        paragraphs: [
          'Pengurus bisa merapikan data, sementara warga dapat melihat informasi yang relevan dengan komunitasnya. Data yang jelas membantu komunikasi menjadi lebih tertib.',
          'Untuk komunitas yang baru mulai digital, data warga adalah fondasi penting sebelum fitur lain seperti iuran, laporan, arsip, atau broadcast digunakan lebih luas.',
        ],
      },
    ],
    related: [
      ['/aplikasi-sapa-warga-rt-digital/', 'Aplikasi Sapa Warga dan Komunikasi RT Digital'],
      ['/aplikasi-sayang-warga-rt-digital/', 'Aplikasi Sayang Warga dan Pendataan RT Digital'],
      ['/sistem-informasi-manajemen-rt/', 'Sistem Informasi Manajemen RT'],
      ['/aplikasi-rt-pintar/', 'Aplikasi RT Pintar Terlengkap yang Gratis'],
      ['/apa-itu-danawarga/', 'Apa Itu DANAWARGA?'],
    ],
  },
  simRt: {
    title: 'Sistem Informasi Manajemen RT untuk Administrasi dan Keuangan Warga',
    description: 'Sistem informasi manajemen RT membantu pengurus mengelola data warga, iuran, kas, laporan, arsip, pengumuman, dan administrasi komunitas.',
    url: 'https://danawarga.id/sistem-informasi-manajemen-rt',
    eyebrow: 'Sistem Informasi RT',
    lead: 'Pengurus RT membutuhkan sistem yang membantu administrasi warga, pencatatan kas, laporan, dan komunikasi komunitas berjalan lebih tertib.',
    topic: 'Sistem informasi manajemen RT',
    audience: 'Ketua RT/RW, sekretaris, bendahara, dan pengurus lingkungan',
    sections: [
      {
        heading: 'Apa Itu Sistem Informasi Manajemen RT?',
        paragraphs: [
          'Sistem informasi manajemen RT adalah alat bantu digital untuk mengelola data dan kegiatan administrasi di lingkungan RT/RW. Isinya dapat mencakup data warga, iuran, kas, laporan, pengumuman, arsip, dan kebutuhan komunitas lain.',
          'Tujuannya bukan membuat pengurus menjadi rumit, tetapi membantu pekerjaan yang berulang agar lebih tertib dan mudah dipertanggungjawabkan.',
        ],
      },
      {
        heading: 'Kebutuhan Pengurus RT yang Sering Muncul',
        paragraphs: [
          'Pengurus RT biasanya harus menangani banyak hal sekaligus. Ada iuran warga, pengeluaran kegiatan, tunggakan, data keluarga, laporan kas, nomor penting, dan pengumuman lingkungan.',
          'Jika semuanya dicatat terpisah, pekerjaan menjadi lebih berat. Sistem yang terpusat membantu pengurus melihat gambaran komunitas dengan lebih jelas.',
        ],
        chips: ['Data warga', 'Iuran RT', 'Kas lingkungan', 'Laporan keuangan', 'Arsip RT', 'Pengumuman warga'],
      },
      {
        heading: 'DANAWARGA sebagai Sistem Informasi Komunitas',
        paragraphs: [
          'DANAWARGA dapat digunakan sebagai sistem informasi komunitas untuk RT/RW, arisan, paguyuban, koperasi kecil, dan kelompok warga. Fitur utamanya berfokus pada data warga, iuran, kas, laporan, arsip, dan komunikasi komunitas.',
          'Karena berbasis web, DANAWARGA dapat dibuka dari perangkat warga atau pengurus tanpa instalasi yang rumit.',
        ],
      },
      {
        heading: 'Mulai dari Fitur yang Dibutuhkan Saja',
        paragraphs: [
          'Tidak semua RT harus memakai semua fitur sejak awal. Komunitas bisa mulai dari data warga, iuran, dan kas, lalu menambahkan fitur lain ketika sudah dibutuhkan.',
          'Pendekatan bertahap seperti ini membuat digitalisasi administrasi RT terasa lebih ringan dan tidak menakutkan untuk pengurus yang baru mulai.',
        ],
      },
    ],
    related: [
      ['/aplikasi-rt-pintar/', 'Aplikasi RT Pintar Terlengkap yang Gratis'],
      ['/aplikasi-data-warga-rt-digital/', 'Aplikasi Data Warga untuk RT Digital'],
      ['/aplikasi-iuran-lingkungan-digital/', 'Aplikasi Iuran Lingkungan Digital'],
      ['/aplikasi-android-pencatatan-kas-iuran-laporan-rt/', 'Aplikasi Android Pencatatan Kas, Iuran, dan Laporan RT'],
      ['/apa-itu-danawarga/', 'Apa Itu DANAWARGA?'],
    ],
  },
};

function SeoKeywordArticle({ article }) {
  const path = new URL(article.url).pathname;
  const catalogEntry = getSeoPage(path);
  useSeoHead(path, {
    title: article.title,
    description: article.description,
  });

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
          <p className="seo-eyebrow">{article.eyebrow}</p>
          <h1>{article.title}</h1>
          <p className="seo-lead">{article.lead}</p>
          <div className="seo-hero-cta">
            <Link to="/download-aplikasi-rt/" className="seo-button seo-button-primary">Download Aplikasi RT</Link>
            <Link to="/login" className="seo-button seo-button-secondary">Coba Akun Demo</Link>
          </div>
        </section>
      </header>

      <article className="seo-article-shell">
        <aside className="seo-article-aside" aria-label="Ringkasan artikel">
          <div>
            <span>Topik</span>
            <strong>{article.topic}</strong>
          </div>
          <div>
            <span>Untuk</span>
            <strong>{article.audience}</strong>
          </div>
          <div>
            <span>Terakhir diperbarui</span>
            <strong>Desember 2026</strong>
          </div>
        </aside>

        <div className="seo-article-content">
          <SeoTldr text={catalogEntry?.tldr} />
          {article.sections.map((section) => (
            <section key={section.heading}>
              <h2>{section.heading}</h2>
              {section.paragraphs.map((paragraph) => (
                <p key={paragraph}>{paragraph}</p>
              ))}
              {section.chips && (
                <div className="seo-feature-grid">
                  {section.chips.map((chip) => <span key={chip}>{chip}</span>)}
                </div>
              )}
            </section>
          ))}

          {path === '/aplikasi-manajemen-iuran-warga' && (
            <>
              <SeoComparisonTable table={HOME_COMPARISON_TABLE} />
              <SeoFaqSection faqs={catalogEntry?.faqs} id="iuran-warga-faq" />
            </>
          )}
          <section className="seo-cta-panel">
            <h2>Coba DANAWARGA untuk Komunitas Anda</h2>
            <p>
              Buka landing page DANAWARGA untuk melihat fitur, membaca penjelasan, dan mencoba
              akun demo sebelum digunakan untuk RT/RW atau komunitas warga.
            </p>
            <div>
              <Link to="/login" className="seo-button seo-button-primary">Coba Akun Demo</Link>
              <Link to="/download-aplikasi-rt/" className="seo-button seo-button-secondary">Download Aplikasi RT</Link>
            </div>
          </section>

          <section className="seo-related-links" aria-labelledby={`${article.url}-related`}>
            <h2 id={`${article.url}-related`}>Artikel Terkait</h2>
            <div>
              {article.related.map(([to, label]) => (
                <Link to={to} key={to}>{label}</Link>
              ))}
            </div>
          </section>
        </div>
      </article>
    </main>
  );
}

export function SeoIuranLingkunganPage() {
  return <SeoKeywordArticle article={articles.iuranLingkungan} />;
}

export function SeoManajemenIuranPage() {
  return <SeoKeywordArticle article={articles.manajemenIuran} />;
}

export function SeoDataWargaPage() {
  return <SeoKeywordArticle article={articles.dataWarga} />;
}

export function SeoSistemInformasiRtPage() {
  return <SeoKeywordArticle article={articles.simRt} />;
}
