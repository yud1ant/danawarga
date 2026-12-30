import { Link } from 'react-router-dom';
import { BRAND_NAME, LOGO_SRC } from '../constants';
import { useSeoHead } from '../seo/useSeoHead';
import { SeoFaqSection, SeoGambar, SeoUnduhan } from '../seo/SeoBlocks';
import { gambarArtikel, getSeoPage } from '../seo/seoCatalog';
import './SeoArticlePage.css';

const articles = {
  arisan: {
    slug: 'aplikasi-arisan-gratis',
    title: 'Aplikasi Arisan Gratis: Setoran Rapi, Kocokan Lebih Praktis',
    description: 'Cari aplikasi arisan gratis? Kenali DANAWARGA untuk mencatat setoran, mengelola peserta dan slot, mengocok pemenang, serta mencatat pencairan arisan.',
    eyebrow: 'Arisan Komunitas',
    lead: 'Kocokan sudah selesai, tetapi catatan setoran masih tercecer? Kelola peserta, pembayaran, pemenang, dan pencairan arisan dalam satu aplikasi.',
    audience: 'Pengurus arisan PKK, RT/RW, keluarga, dan paguyuban',
    topic: 'Pencatatan dan kocokan arisan',
    intro: 'Aplikasi arisan gratis paling terasa manfaatnya ketika pengurus tidak lagi harus mencari pembayaran di chat, menghitung slot satu per satu, lalu mencocokkan nama pemenang dengan buku catatan. DANAWARGA membantu menyatukan pekerjaan tersebut agar riwayat arisan lebih mudah diikuti oleh pengurus.',
    sections: [
      {
        heading: 'Arisan Bukan Cuma Soal Siapa yang Menang',
        paragraphs: [
          'Saat jumlah peserta bertambah, pekerjaan pengurus ikut bertambah. Ada peserta yang mengambil dua slot, ada setoran untuk bulan berikutnya, dan ada pemenang yang uangnya belum dicairkan. Daftar nama saja belum cukup untuk menjelaskan keadaan kas arisan.',
          'Karena itu, aplikasi pencatatan arisan sebaiknya menghubungkan peserta, kewajiban setoran, hasil kocokan, dan pembayaran kepada pemenang. Pengurus bisa memeriksa setiap bagian tanpa mengandalkan ingatan atau menelusuri percakapan lama.',
        ],
      },
      {
        heading: 'Satu Peserta Bisa Punya Lebih dari Satu Slot',
        paragraphs: [
          'Jumlah orang dan jumlah slot arisan tidak selalu sama. Sebagai ilustrasi, 20 orang dengan total 24 slot dan setoran Rp50.000 per slot memiliki target setoran Rp1.200.000 per periode. Peserta dengan dua slot mempunyai kewajiban Rp100.000 untuk periode tersebut.',
          'DANAWARGA mendukung pencatatan slot peserta, sehingga pengurus dapat membedakan jumlah anggota dan jumlah hak arisan. Riwayat kemenangan juga perlu dilihat per slot: peserta yang sudah memperoleh satu kemenangan masih mungkin mempunyai slot lain yang belum mendapat giliran.',
        ],
      },
      {
        heading: 'Catat Setoran dan Pantau Status Pembayaran',
        paragraphs: [
          'Pilih periode untuk melihat setoran arisan bulan yang sedang diperiksa. Nama peserta, jumlah slot, dan status pembayaran membantu pengurus mengetahui siapa yang sudah melunasi kewajibannya dan siapa yang perlu dihubungi.',
          'Pembayaran yang dilaporkan melalui transfer tetap perlu diperiksa pengurus. Bukti transfer dan catatan aplikasi membantu proses pemeriksaan; keduanya tidak menggantikan pengecekan uang yang benar-benar masuk ke rekening komunitas.',
        ],
        gambar: 0,
      },
      {
        heading: 'Kocok Arisan dan Simpan Hasil yang Disahkan',
        paragraphs: [
          'Sebagai aplikasi kocok arisan, DANAWARGA menyediakan animasi botol berputar serta pencatatan hasil pemenang. Pengurus dapat mengatur jumlah pemenang per kocokan sesuai aturan kelompok, termasuk jika satu periode memiliki dua pemenang.',
          'Jika kelompok menerapkan aturan wajib hadir, tersedia tindakan kocok ulang saat calon pemenang tidak hadir. Hasil yang disahkan menjadi riwayat arisan. Mode simulasi dapat digunakan untuk mencoba kocokan tanpa menyimpan hasil sebagai pemenang sebenarnya.',
        ],
        gambar: 1,
        tautan: ['Belum punya akun, atau ingin spin arisan dengan roda putar? Pakai alat', '/aplikasi-kocok-arisan-online/', 'Kocok Arisan Online', 'gratis, langsung di browser dan tanpa login.'],
      },
      {
        heading: 'Pemenang Sudah Ada, Pencairan Tetap Perlu Dicatat',
        paragraphs: [
          'Mengumumkan pemenang dan menyerahkan uang adalah dua kejadian yang berbeda. Setelah hasil disahkan, catat pencairan kepada penerima agar riwayat uang keluar dan sisa jatah pemenang bisa diperiksa.',
          'Biasakan mencocokkan catatan setoran dan pencairan dengan kas atau rekening yang digunakan. Target pot merupakan jumlah yang diharapkan terkumpul, sedangkan uang tersedia bergantung pada pembayaran dan pencairan yang benar-benar terjadi.',
        ],
      },
      {
        heading: 'Mulai Mengelola Arisan di DANAWARGA',
        steps: [
          'Daftarkan komunitas dan aktifkan fitur arisan sesuai kebutuhan.',
          'Buat kelompok arisan, nominal setoran per slot, dan jumlah pemenang.',
          'Tambahkan peserta dan pastikan jumlah slot masing-masing benar.',
          'Catat pembayaran, periksa setoran, lalu lakukan kocokan sesuai kesepakatan kelompok.',
          'Sahkan hasil dan catat pencairan kepada pemenang.',
        ],
      },
    ],
    ctaTitle: 'Biar Pengurus Tidak Sibuk Mencari Catatan',
    ctaText: 'Kenali fitur arisan DANAWARGA dan lihat bagaimana pencatatan peserta, setoran, kocokan, serta pencairan dapat dikelola bersama fitur keuangan komunitas lainnya.',
    related: [
      ['/aplikasi-kocok-arisan-online/', 'Kocok Arisan Online'],
      ['/panduan/arisan-pkk/', 'Panduan Arisan PKK'],
      ['/aplikasi-iuran-anggota/', 'Aplikasi Iuran Anggota Gratis'],
      ['/buku-kas-rt-excel/', 'Masih Pakai Buku Kas RT Excel?'],
      ['/aplikasi-iuran-kas-rt-rw/', 'Aplikasi Iuran dan Kas RT RW'],
      ['/aplikasi-simpan-pinjam-warga/', 'Pencatatan Simpan Pinjam Warga'],
    ],
  },
};

function SeoGuide({ article }) {
  // FAQ dan gambar diambil dari katalog supaya sama dengan data terstruktur dan sitemap.
  const halaman = getSeoPage(`/${article.slug}`);
  const gambar = gambarArtikel(halaman);
  useSeoHead(`/${article.slug}`, {
    title: `${article.title} | DANAWARGA`,
    description: article.description,
    type: 'article',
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
            <Link to="/" className="seo-button seo-button-primary">Kenali DANAWARGA</Link>
            <a href="#panduan" className="seo-button seo-button-secondary">Baca Panduan</a>
          </div>
        </section>
      </header>
      <article className="seo-article-shell" id="panduan">
        <aside className="seo-article-aside" aria-label="Ringkasan artikel">
          <div><span>Topik</span><strong>{article.topic}</strong></div>
          <div><span>Untuk</span><strong>{article.audience}</strong></div>
          <div><span>Ditulis oleh</span><strong><Link to="/about/">DANAWARGA</Link></strong></div>
        </aside>
        <div className="seo-article-content">
          <p>{article.intro}</p>
          <SeoUnduhan unduhan={halaman?.unduhan} />
          {article.sections.map(section => (
            <section key={section.heading}>
              <h2>{section.heading}</h2>
              {section.paragraphs?.map(paragraph => <p key={paragraph}>{paragraph}</p>)}
              {section.tautan && <p>{section.tautan[0]} <Link to={section.tautan[1]} className="seo-tautan">{section.tautan[2]}</Link> {section.tautan[3]}</p>}
              {section.bullets && <ul>{section.bullets.map(item => <li key={item}>{item}</li>)}</ul>}
              {section.gambar !== undefined && <SeoGambar gambar={[gambar[section.gambar]]} />}
              {section.steps && <ol>{section.steps.map(item => <li key={item}>{item}</li>)}</ol>}
            </section>
          ))}
          <SeoFaqSection faqs={halaman?.faqs} id={`${article.slug}-faq`} />
          <section className="seo-cta-panel">
            <h2>{article.ctaTitle}</h2>
            <p>{article.ctaText}</p>
            <div><Link to="/" className="seo-button seo-button-primary">Lihat Aplikasi DANAWARGA</Link></div>
          </section>
          <section className="seo-related-links" aria-labelledby={`${article.slug}-related`}>
            <h2 id={`${article.slug}-related`}>Baca Juga</h2>
            <div>{article.related.map(([href, label]) => <Link key={href} to={href}>{label}</Link>)}</div>
          </section>
        </div>
      </article>
    </main>
  );
}

export function SeoArisanGratisPage() {
  return <SeoGuide article={articles.arisan} />;
}
