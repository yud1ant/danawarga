import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { BRAND_NAME, LOGO_SRC } from '../constants';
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
      },
      {
        heading: 'Kocok Arisan dan Simpan Hasil yang Disahkan',
        paragraphs: [
          'DANAWARGA menyediakan animasi kocokan serta pencatatan hasil pemenang. Pengurus dapat mengatur jumlah pemenang per kocokan sesuai aturan kelompok, termasuk jika satu periode memiliki dua pemenang.',
          'Jika kelompok menerapkan aturan wajib hadir, tersedia tindakan kocok ulang saat calon pemenang tidak hadir. Hasil yang disahkan menjadi riwayat arisan. Mode simulasi dapat digunakan untuk mencoba kocokan tanpa menyimpan hasil sebagai pemenang sebenarnya.',
        ],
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
    faqs: [
      ['Apakah aplikasi arisan DANAWARGA gratis?', 'DANAWARGA menyediakan layanan inti secara gratis, termasuk fitur pencatatan arisan komunitas. Buka halaman utama untuk mengenal fitur dan mencoba akun demo yang tersedia.'],
      ['Apakah aplikasi ini menyediakan kelompok arisan untuk diikuti?', 'DANAWARGA merupakan alat bantu untuk mengelola kelompok arisan Anda sendiri. Pengumpulan dana, aturan kelompok, dan penyerahan uang dilakukan oleh pengurus serta peserta komunitas.'],
      ['Apakah bisa digunakan dari HP?', 'DANAWARGA dapat diakses melalui browser HP. Pengurus dapat membuka catatan arisan tanpa harus menunggu berada di depan komputer.'],
    ],
    ctaTitle: 'Biar Pengurus Tidak Sibuk Mencari Catatan',
    ctaText: 'Kenali fitur arisan DANAWARGA dan lihat bagaimana pencatatan peserta, setoran, kocokan, serta pencairan dapat dikelola bersama fitur keuangan komunitas lainnya.',
    related: [
      ['/buku-kas-rt-excel', 'Masih Pakai Buku Kas RT Excel?'],
      ['/aplikasi-iuran-kas-rt-rw', 'Aplikasi Iuran dan Kas RT RW'],
      ['/aplikasi-simpan-pinjam-warga', 'Pencatatan Simpan Pinjam Warga'],
    ],
  },
  excel: {
    slug: 'buku-kas-rt-excel',
    title: 'Buku Kas RT Excel: Masih Rekap Manual Setiap Bulan?',
    description: 'Buku kas RT Excel mulai merepotkan? Pelajari pencatatan kas dan iuran yang rapi, lalu kenali DANAWARGA sebagai alternatif untuk pengurus dan warga.',
    eyebrow: 'Pembukuan Kas RT',
    lead: 'File bertambah, rumus ikut berubah, dan warga menunggu laporan. Kenali cara mengelola kas RT yang lebih praktis bersama DANAWARGA.',
    audience: 'Bendahara dan pengurus RT/RW',
    topic: 'Dari spreadsheet ke pencatatan kas digital',
    intro: 'Buku kas RT Excel sering menjadi pilihan pertama bendahara: mudah dibuat, kolomnya fleksibel, dan bisa disesuaikan dengan kebiasaan lingkungan. Namun, ketika pembayaran warga dan jenis iuran semakin banyak, waktu pengurus bisa habis untuk mencocokkan data. Artikel ini membahas kapan spreadsheet masih mencukupi dan bagaimana DANAWARGA dapat membantu saat kebutuhan pencatatan berkembang.',
    sections: [
      {
        heading: 'Yang Perlu Ada dalam Buku Kas RT',
        paragraphs: [
          'Apa pun alat yang dipakai, buku kas harus menjelaskan uang masuk, uang keluar, dan saldo yang tersisa. Kolom tanggal, uraian, pemasukan, pengeluaran, dan saldo berjalan menjadi dasar untuk menelusuri transaksi. Tambahkan nomor bukti dan sumber dana jika lingkungan memiliki beberapa kas.',
          'Pisahkan tanggal pembayaran dari bulan iuran. Uang yang diterima pada September untuk iuran Oktober tetap merupakan penerimaan kas September, sementara kewajiban warga yang dilunasi adalah periode Oktober. Pembedaan ini membantu pengurus menjelaskan laporan kas dan status iuran tanpa mencampurkan keduanya.',
        ],
      },
      {
        heading: 'Kenapa Rekap Excel Bisa Makin Merepotkan?',
        paragraphs: [
          'Spreadsheet tetap berguna jika transaksinya sedikit dan file dikelola dengan disiplin. Kesulitan biasanya muncul ketika catatan tersebar: daftar pembayaran ada di satu sheet, bukti transfer ada di chat, sedangkan laporan bulan lalu tersimpan pada perangkat pengurus lain.',
          'Pembayaran beberapa bulan sekaligus perlu dibagi ke periode yang tepat. Koreksi transaksi harus tercermin pada rekap. Saat ada dua versi file, pengurus juga harus memastikan versi mana yang terbaru sebelum membagikan laporan kepada warga.',
        ],
        bullets: [
          'Rumus terlewat saat menambahkan baris transaksi.',
          'Bukti pembayaran sulit ditemukan kembali.',
          'Status iuran perlu dicocokkan dengan buku kas secara manual.',
          'Pergantian pengurus membutuhkan penjelasan banyak file dan sheet.',
        ],
      },
      {
        heading: 'Dari Buku Kas RT Excel ke DANAWARGA',
        paragraphs: [
          'DANAWARGA menghubungkan catatan keuangan dengan data warga dan jenis iuran. Pengurus dapat mencatat pembayaran, memantau tunggakan, mencatat pengeluaran, serta melihat laporan melalui aplikasi yang sama.',
          'Untuk warga, informasi keuangan yang tersedia dalam aplikasi membantu mereka mengikuti kegiatan komunitas. Pengurus tidak perlu mengirim ulang seluruh file pembukuan setiap kali seseorang ingin melihat informasi yang dapat diaksesnya.',
          'Jika komunitas juga memiliki arisan atau simpan pinjam, modul tersebut dapat digunakan sesuai kebutuhan. Mulailah dari pencatatan kas dan iuran yang paling sering dikerjakan, lalu tambahkan fitur ketika pengurus sudah terbiasa.',
        ],
      },
      {
        heading: 'Jangan Sekadar Memindahkan Angka Saldo',
        paragraphs: [
          'Sebelum beralih dari Excel, tentukan tanggal mulai pencatatan dan cocokkan saldo buku dengan uang tunai serta rekening komunitas. Periksa transaksi yang belum dicatat, pisahkan kas menurut peruntukannya, dan simpan file lama sebagai arsip.',
          'Saldo awal perlu mempunyai dasar yang jelas. Sebagai ilustrasi, saldo awal Rp500.000 ditambah penerimaan Rp1.000.000 dan dikurangi pengeluaran Rp300.000 menghasilkan saldo akhir Rp1.200.000. Jika uang nyata berbeda, telusuri transaksi dan bukti yang belum cocok sebelum melakukan koreksi.',
          'Hindari mencatat saldo awal sekaligus seluruh transaksi lama yang sudah membentuk saldo tersebut. Tentukan batas periode bersama pengurus agar pemasukan tidak terhitung dua kali.',
        ],
      },
      {
        heading: 'Mulai dengan Alur yang Sederhana',
        steps: [
          'Rapikan daftar warga, jenis iuran, dan catatan kas yang masih dipakai.',
          'Tentukan tanggal perpindahan dan saldo pembuka yang sudah diperiksa.',
          'Daftarkan komunitas di DANAWARGA dan atur jenis iuran sesuai kesepakatan warga.',
          'Catat transaksi baru beserta keterangan dan bukti yang diperlukan.',
          'Periksa laporan secara berkala dan cocokkan dengan uang tunai serta rekening.',
        ],
      },
    ],
    faqs: [
      ['Apakah buku kas RT Excel harus ditinggalkan?', 'Tidak. Excel tetap bisa dipakai jika sesuai kebutuhan dan dikelola dengan baik. DANAWARGA menjadi pilihan saat pengurus membutuhkan hubungan antara transaksi, status iuran, data warga, dan laporan dalam satu aplikasi.'],
      ['Apakah halaman ini menyediakan download template Excel?', 'Halaman ini berisi panduan dan alternatif pengelolaan buku kas melalui DANAWARGA, bukan file template Excel. Anda dapat mengenal aplikasi melalui halaman utama dan mencoba akun demo yang tersedia.'],
      ['Apakah semua data Excel bisa langsung diimpor?', 'Jangan menganggap seluruh sheet atau rumus bisa dipindahkan langsung. Gunakan fasilitas impor yang tersedia sesuai formatnya, lalu periksa hasilnya. Transaksi dan saldo pembuka perlu disiapkan sesuai alur pencatatan aplikasi.'],
      ['Apakah DANAWARGA bisa digunakan tanpa biaya?', 'Layanan inti DANAWARGA tersedia gratis untuk membantu pencatatan keuangan komunitas. Pengurus dapat mulai dari fitur yang dibutuhkan lingkungannya.'],
    ],
    ctaTitle: 'Rekap Kas Lebih Terarah, Pengurus Lebih Terbantu',
    ctaText: 'Lihat DANAWARGA untuk mengenal pencatatan iuran, pengeluaran, tunggakan, dan laporan komunitas. Coba alurnya melalui akun demo di halaman utama sebelum mulai mencatat data komunitas Anda.',
    related: [
      ['/aplikasi-iuran-kas-rt-rw', 'Aplikasi Iuran dan Kas RT RW'],
      ['/aplikasi-manajemen-iuran-warga', 'Mengelola Iuran Warga'],
      ['/aplikasi-arisan-gratis', 'Aplikasi Arisan Gratis'],
    ],
  },
};

function SeoGuide({ article }) {
  useEffect(() => {
    const url = `https://danawarga.id/${article.slug}`;
    const previousTitle = document.title;
    document.title = `${article.title} | DANAWARGA`;
    const restore = [];
    const setHeadAttribute = (selector, tag, attributes) => {
      const existing = document.head.querySelector(selector);
      const element = existing || document.createElement(tag);
      const previous = Object.fromEntries(Object.keys(attributes).map(key => [key, element.getAttribute(key)]));
      Object.entries(attributes).forEach(([key, value]) => element.setAttribute(key, value));
      if (!existing) document.head.appendChild(element);
      restore.push(() => {
        if (!existing) element.remove();
        else Object.entries(previous).forEach(([key, value]) => {
          if (value === null) element.removeAttribute(key);
          else element.setAttribute(key, value);
        });
      });
    };
    [
      ['name', 'description', article.description],
      ['property', 'og:title', document.title],
      ['property', 'og:description', article.description],
      ['property', 'og:url', url],
      ['property', 'og:type', 'article'],
      ['name', 'twitter:title', document.title],
      ['name', 'twitter:description', article.description],
    ].forEach(([attribute, name, content]) => {
      setHeadAttribute(`meta[${attribute}="${name}"]`, 'meta', { [attribute]: name, content });
    });
    setHeadAttribute('link[rel="canonical"]', 'link', { rel: 'canonical', href: url });
    const structuredData = document.createElement('script');
    structuredData.type = 'application/ld+json';
    structuredData.textContent = JSON.stringify({
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': 'Article', headline: article.title, description: article.description,
          mainEntityOfPage: url, inLanguage: 'id-ID',
          author: { '@type': 'Organization', name: BRAND_NAME, url: 'https://danawarga.id/about' },
          publisher: { '@type': 'Organization', name: BRAND_NAME, url: 'https://danawarga.id/' },
        },
        {
          '@type': 'BreadcrumbList', itemListElement: [
            { '@type': 'ListItem', position: 1, name: 'Beranda', item: 'https://danawarga.id/' },
            { '@type': 'ListItem', position: 2, name: article.title, item: url },
          ],
        },
      ],
    });
    document.head.appendChild(structuredData);
    return () => {
      document.title = previousTitle;
      restore.forEach(fn => fn());
      structuredData.remove();
    };
  }, [article]);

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
          <div><span>Ditulis oleh</span><strong><Link to="/about">DANAWARGA</Link></strong></div>
        </aside>
        <div className="seo-article-content">
          <p>{article.intro}</p>
          {article.sections.map(section => (
            <section key={section.heading}>
              <h2>{section.heading}</h2>
              {section.paragraphs?.map(paragraph => <p key={paragraph}>{paragraph}</p>)}
              {section.bullets && <ul>{section.bullets.map(item => <li key={item}>{item}</li>)}</ul>}
              {section.steps && <ol>{section.steps.map(item => <li key={item}>{item}</li>)}</ol>}
            </section>
          ))}
          <section aria-labelledby={`${article.slug}-faq`}>
            <h2 id={`${article.slug}-faq`}>Pertanyaan yang Sering Diajukan</h2>
            {article.faqs.map(([question, answer]) => (
              <div key={question}>
                <h3 style={{ fontSize: 18, lineHeight: 1.5 }}>{question}</h3>
                <p>{answer}</p>
              </div>
            ))}
          </section>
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

export function SeoBukuKasExcelPage() {
  return <SeoGuide article={articles.excel} />;
}
