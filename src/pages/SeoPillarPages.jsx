import { Suspense, lazy, useState } from 'react';
import { Link } from 'react-router-dom';
import { BRAND_NAME, LOGO_SRC } from '../constants';
import { getSeoPage, pageHref } from '../seo/seoCatalog';
import { useSeoHead } from '../seo/useSeoHead';
import { TUTORIAL_PLAYLIST_URL } from '../lib/tutorial';
import { SeoComparisonTable, SeoFaqSection, SeoGambar, SeoJalur, SeoSumber, SeoTldr, SeoUnduhan, SeoVideo } from '../seo/SeoBlocks';
import { ArisanCalculator, WaMessageGenerator } from '../seo/SeoTools';
import './SeoArticlePage.css';

const KocokArisanGratis = lazy(() => import('../components/kocok/KocokArisanGratis'));

function SeoQuoteBoxes({ boxes = [] }) {
  const [copiedTitle, setCopiedTitle] = useState('');
  if (!boxes.length) return null;

  const handleCopy = async (title, text) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedTitle(title);
      setTimeout(() => setCopiedTitle((prev) => (prev === title ? '' : prev)), 2000);
    } catch {
      // Fallback tidak memutus halaman bila clipboard ditolak browser.
    }
  };

  return (
    <div className="seo-quote-list">
      {boxes.map((box) => (
        <div className="seo-quote-card" key={box.title}>
          <div className="seo-quote-head">
            <strong>{box.title}</strong>
            <button
              type="button"
              className="seo-copy-btn"
              onClick={() => handleCopy(box.title, box.text)}
            >
              {copiedTitle === box.title ? 'Tersalin!' : (box.tombol || 'Salin Pesan')}
            </button>
          </div>
          <pre>{box.text}</pre>
        </div>
      ))}
    </div>
  );
}

// alat: alat yang langsung bisa dipakai, tampil tepat di bawah judul menggantikan tombol ajakan.
function SeoPillarArticle({ path, primaryCta, secondaryCta, audience, topic, alat = null }) {
  const page = getSeoPage(path);
  useSeoHead(path);

  if (!page) return null;

  return (
    <main className={`seo-article-page${alat ? ' seo-berisi-alat' : ''}`}>
      <header className="seo-article-hero">
        <nav className="seo-article-nav" aria-label="Navigasi artikel">
          <Link to="/" className="seo-brand">
            <img src={LOGO_SRC} alt="Logo DANAWARGA" />
            <span>{BRAND_NAME} <small>Aplikasi iuran warga</small></span>
          </Link>
          <div className="seo-nav-actions">
            <Link to="/download-aplikasi-rt/">Download App</Link>
            <Link to="/login" className="seo-nav-primary">Masuk</Link>
          </div>
        </nav>

        <section className="seo-hero-content">
          <p className="seo-eyebrow">{page.eyebrow}</p>
          <h1>{page.h1 || page.title}</h1>
          {page.tagline && <p className="seo-tagline">{page.tagline}</p>}
          <p className="seo-lead">{page.description}</p>
          {!alat && <div className="seo-hero-cta">
            {primaryCta.unduh ? (
              <a href={primaryCta.unduh} download className="seo-button seo-button-primary">{primaryCta.label}</a>
            ) : (
              <Link to={primaryCta.to} className="seo-button seo-button-primary">
                {primaryCta.label}
              </Link>
            )}
            {secondaryCta.href ? (
              <a href={secondaryCta.href} target="_blank" rel="noopener noreferrer" className="seo-button seo-button-secondary">
                {secondaryCta.label}
              </a>
            ) : (
              <Link to={secondaryCta.to} className="seo-button seo-button-secondary">
                {secondaryCta.label}
              </Link>
            )}
          </div>}
        </section>
      </header>

      {alat}

      <article className="seo-article-shell">
        <aside className="seo-article-aside" aria-label="Ringkasan artikel">
          <div>
            <span>Topik</span>
            <strong>{topic}</strong>
          </div>
          <div>
            <span>Untuk</span>
            <strong>{audience}</strong>
          </div>
          <div>
            <span>Diperbarui</span>
            <strong>{page.dateModified >= '2027-01' ? new Date(`${page.dateModified}T12:00:00`).toLocaleDateString('id-ID', { month: 'long', year: 'numeric' }) : 'Desember 2026'}</strong>
          </div>
          <div>
            <span>Ditulis oleh</span>
            <strong><Link to="/about/">Tim DANAWARGA</Link></strong>
          </div>
        </aside>

        <div className="seo-article-content">
          <SeoTldr text={page.tldr} label={page.labelRingkasan} />
          <SeoUnduhan unduhan={page.unduhan} id={`${path.slice(1)}-unduhan`} />

          {page.sections?.map((section) => (
            <section key={section.heading}>
              <h2>{section.heading}</h2>
              {section.paragraphs?.map((p) => <p key={p}>{p}</p>)}
              {section.bullets && (
                <ul className={section.daftarFitur ? 'seo-fitur-list' : undefined}>
                  {section.bullets.map((item) => {
                    const titik = section.daftarFitur ? item.indexOf(': ') : -1;
                    return <li key={item}>{titik > 0 ? <><strong>{item.slice(0, titik)}</strong>{item.slice(titik + 2, titik + 3).toUpperCase()}{item.slice(titik + 3)}</> : item}</li>;
                  })}
                </ul>
              )}
              {section.steps && (
                <ol>
                  {section.steps.map((item) => <li key={item}>{item}</li>)}
                </ol>
              )}
              <SeoJalur jalur={section.jalur} />
              <SeoVideo video={section.video} />
              {section.catatan && <p>{section.catatan}</p>}
              {section.tautan && (
                <p>
                  {section.tautan[0]}{' '}
                  <Link to={`${section.tautan[1]}/`} className="seo-tautan">{section.tautan[2]}</Link>{' '}
                  {section.tautan[3]}
                </p>
              )}
              <SeoComparisonTable table={section.tabel} />
              {section.gambar && <SeoGambar gambar={section.gambar} />}
              <SeoUnduhan unduhan={section.unduhan} />
              {section.quoteBoxes && <SeoQuoteBoxes boxes={section.quoteBoxes} />}
            </section>
          ))}

          <SeoComparisonTable table={page.comparisonTable} />

          {path === '/contoh-pesan-tagih-iuran-rt-wa' && <WaMessageGenerator />}
          {path === '/aplikasi-kocok-arisan-online' && <ArisanCalculator />}

          <SeoFaqSection faqs={page.faqs} id={`${path.slice(1)}-faq`} />
          <SeoSumber sumber={page.sumber} catatan={page.catatanAkhir} />

          {!page.tanpaCta && (
            <section className="seo-cta-panel">
              <h2>{page.ctaPanel?.judul || 'Siap Mencoba Aplikasi Iuran & Kas Gratis?'}</h2>
              <p>
                {page.ctaPanel?.isi || 'Masuk dengan akun demo untuk mencoba pencatatan iuran, kas, arisan, simpan pinjam, dan laporan dari HP Android, iPhone, maupun laptop. Cocok untuk RT/RW, masjid, kelas, dan komunitas.'}
              </p>
              <div>
                <Link to="/login" className="seo-button seo-button-primary">Coba Akun Demo</Link>
                <Link to="/#install-app" className="seo-button seo-button-secondary">Pasang di HP</Link>
              </div>
            </section>
          )}

          <section className="seo-related-links" aria-labelledby={`${path.slice(1)}-related`}>
            <h2 id={`${path.slice(1)}-related`}>{page.tanpaCta ? 'Halaman Terkait' : 'Artikel Terkait'}</h2>
            <div>
              {page.related?.map((relPath) => {
                const rel = getSeoPage(relPath);
                if (!rel) return null;
                return (
                  <Link key={relPath} to={pageHref(relPath)}>
                    {rel.shortTitle || rel.title}
                  </Link>
                );
              })}
              <Link to="/panduan/">Lihat Semua Panduan</Link>
            </div>
          </section>
        </div>
      </article>
    </main>
  );
}

export function SeoIuranBulananPage() {
  return (
    <SeoPillarArticle
      path="/aplikasi-iuran-bulanan-warga"
      topic="Aplikasi iuran bulanan warga, Multi Payment & tunggakan"
      audience="Pengurus RT/RW, bendahara, koordinator wilayah (Dawis)"
      primaryCta={{ to: '/login', label: 'Coba Akun Demo Gratis' }}
      secondaryCta={{ to: '/download-aplikasi-rt/', label: 'Download Aplikasi RT' }}
    />
  );
}

export function SeoDownloadAplikasiRtPage() {
  return (
    <SeoPillarArticle
      path="/download-aplikasi-rt"
      topic="Download aplikasi RT (PWA Android, iPhone & laptop)"
      audience="Pengurus RT/RW dan warga yang ingin pasang di HP"
      primaryCta={{ to: '/#install-app', label: 'Pasang Sekarang (Gratis)' }}
      secondaryCta={{ to: '/login', label: 'Coba Akun Demo' }}
    />
  );
}

export function SeoIplPerumahanPage() {
  return (
    <SeoPillarArticle
      path="/aplikasi-ipl-perumahan"
      topic="Aplikasi iuran IPL, iuran perumahan, cluster & bukti QRIS"
      audience="Pengurus perumahan, cluster, kompleks & paguyuban"
      primaryCta={{ to: '/login', label: 'Coba Akun Demo Gratis' }}
      secondaryCta={{ to: '/download-aplikasi-rt/', label: 'Download Aplikasi' }}
    />
  );
}

export function SeoBukuKasExcelPage() {
  return (
    <SeoPillarArticle
      path="/buku-kas-rt-excel"
      topic="Template buku kas, contoh pembukuan, dan laporan keuangan RT"
      audience="Bendahara & pengurus RT/RW"
      primaryCta={{ unduh: '/unduhan/buku-kas-rt-tahunan.xlsx', label: 'Unduh Template Gratis' }}
      secondaryCta={{ to: '/aplikasi-iuran-kas-rt-rw/', label: 'Lihat Aplikasi Kas RT' }}
    />
  );
}

export function SeoKapanPindahPage() {
  return (
    <SeoPillarArticle
      path="/kapan-waktu-tepat-beralih-ke-danawarga"
      topic="Waktu pindah serta kas, iuran, simpan pinjam, dan arisan"
      audience="Ketua, bendahara & pengurus komunitas"
      primaryCta={{ to: '/login', label: 'Coba Akun Demo Gratis' }}
      secondaryCta={{ to: '/cara-pindah-catatan-manual-ke-digital/', label: 'Lihat Cara Pindah' }}
    />
  );
}

export function SeoArisanPkkPage() {
  return (
    <SeoPillarArticle
      path="/panduan/arisan-pkk"
      topic="Aturan, susunan acara, undangan, dan buku arisan PKK"
      audience="Ketua, bendahara & pengurus arisan PKK"
      primaryCta={{ to: '/aplikasi-kocok-arisan-online/', label: 'Kocok Arisan Gratis' }}
      secondaryCta={{ to: '/aplikasi-arisan-gratis/', label: 'Lihat Aplikasi Arisan' }}
    />
  );
}

export function SeoPanduanIplPage() {
  return (
    <SeoPillarArticle
      path="/panduan/ipl-perumahan"
      topic="Arti, dasar hukum, biaya, dan cara menghitung IPL"
      audience="Penghuni, pengurus paguyuban & pengelola perumahan"
      primaryCta={{ to: '/aplikasi-iuran-kas-rt-rw/', label: 'Lihat Aplikasi Iuran Gratis' }}
      secondaryCta={{ to: '/login', label: 'Coba Akun Demo' }}
    />
  );
}

export function SeoKasMasjidPage() {
  return (
    <SeoPillarArticle
      path="/aplikasi-kas-masjid-gratis"
      topic="Kas masjid, infaq, donatur & laporan Jumat"
      audience="Takmir & bendahara masjid atau mushola"
      primaryCta={{ to: '/login', label: 'Coba Akun Demo Gratis' }}
      secondaryCta={{ to: '/download-aplikasi-rt/', label: 'Pasang di HP' }}
    />
  );
}

export function SeoContohLaporanKasPage() {
  return (
    <SeoPillarArticle
      path="/contoh-laporan-kas-rt-bulanan"
      topic="Contoh laporan kas RT bulanan & aplikasi bendahara RT"
      audience="Bendahara & ketua RT/RW"
      primaryCta={{ to: '/login', label: 'Buat Laporan Otomatis' }}
      secondaryCta={{ to: '/buku-kas-rt-excel/', label: 'Excel vs Aplikasi' }}
    />
  );
}

export function SeoKocokArisanPage() {
  return (
    <SeoPillarArticle
      path="/aplikasi-kocok-arisan-online"
      topic="Kocok arisan dan spin arisan online"
      audience="Pengurus arisan PKK, RT/RW, keluarga & paguyuban"
      alat={<Suspense fallback={<div className="ka-tunggu" style={{ minHeight: 700 }} aria-busy="true" />}><KocokArisanGratis /></Suspense>}
    />
  );
}

export function SeoContohPesanWaPage() {
  return (
    <SeoPillarArticle
      path="/contoh-pesan-tagih-iuran-rt-wa"
      topic="Template pesan tagih iuran RT sopan di WhatsApp"
      audience="Pengurus RT/RW, bendahara & pengelola IPL"
      primaryCta={{ to: '/login', label: 'Coba Pengingat Otomatis' }}
      secondaryCta={{ to: '/aplikasi-iuran-bulanan-warga/', label: 'Aplikasi Iuran Bulanan' }}
    />
  );
}

export function SeoKasRtVsExcelPage() {
  return (
    <SeoPillarArticle
      path="/aplikasi-kas-rt-vs-excel"
      topic="Perbandingan aplikasi kas RT gratis vs Excel"
      audience="Ketua & bendahara RT/RW yang sedang mengevaluasi alat catat"
      primaryCta={{ to: '/login', label: 'Coba Akun Demo Gratis' }}
      secondaryCta={{ to: '/buku-kas-rt-excel/', label: 'Download Template Excel' }}
    />
  );
}

export function SeoMigrasiExcelPage() {
  return (
    <SeoPillarArticle
      path="/panduan-migrasi-excel-ke-danawarga"
      topic="Migrasi data warga & saldo dari Excel ke DANAWARGA"
      audience="Bendahara RT/RW yang sudah punya buku kas Excel"
      primaryCta={{ to: '/login', label: 'Mulai Migrasi Gratis' }}
      secondaryCta={{ to: '/download-aplikasi-rt/', label: 'Download Aplikasi RT' }}
    />
  );
}

export function SeoKoperasiPage() {
  return (
    <SeoPillarArticle
      path="/aplikasi-koperasi-simpan-pinjam-gratis"
      topic="Aplikasi koperasi simpan pinjam kecil, Buku Tabungan & Kartu Pinjaman"
      audience="Pengurus koperasi kecil, kelompok simpan pinjam & komunitas"
      primaryCta={{ to: '/login', label: 'Coba Akun Demo Gratis' }}
      secondaryCta={{ to: '/danawarga-bukan-aplikasi-pinjol/', label: 'Bukan Aplikasi Pinjol' }}
    />
  );
}

export function SeoSapaWargaPage() {
  return (
    <SeoPillarArticle
      path="/aplikasi-sapa-warga-rt-digital"
      topic="Pengumuman, broadcast, polling & aspirasi warga"
      audience="Ketua, sekretaris, dan pengurus RT/RW"
      primaryCta={{ to: '/login', label: 'Coba Akun Demo Gratis' }}
      secondaryCta={{ to: '/apa-itu-danawarga/', label: 'Apa Itu DANAWARGA?' }}
    />
  );
}

export function SeoPaguyubanPage() {
  return (
    <SeoPillarArticle
      path="/aplikasi-kas-paguyuban-gratis"
      topic="Kas paguyuban: iuran anggota, dana sosial & kas acara"
      audience="Pengurus paguyuban perantau, trah keluarga & alumni"
      primaryCta={{ to: '/login', label: 'Coba Akun Demo Gratis' }}
      secondaryCta={{ to: '/download-aplikasi-rt/', label: 'Pasang di HP' }}
    />
  );
}

export function SeoRtOnlinePage() {
  return (
    <SeoPillarArticle
      path="/aplikasi-rt-online-gratis"
      topic="Aplikasi RT online gratis berbasis web/PWA, kas tanpa batas & TTD QR"
      audience="Pengurus RT/RW, bendahara, sekretaris & warga"
      primaryCta={{ to: '/login', label: 'Coba Akun Demo Gratis' }}
      secondaryCta={{ to: '/download-aplikasi-rt/', label: 'Download Aplikasi RT' }}
    />
  );
}

export function SeoIuranOnlinePage() {
  return (
    <SeoPillarArticle
      path="/aplikasi-iuran-online"
      topic="Aplikasi iuran online gratis: bayar transfer/QRIS dengan bukti foto, tanpa MDR"
      audience="Pengurus & anggota RT/RW, arisan, PKK, kelas, masjid & paguyuban"
      primaryCta={{ to: '/login', label: 'Coba Akun Demo Gratis' }}
      secondaryCta={{ to: '/download-aplikasi-rt/', label: 'Pasang di HP' }}
    />
  );
}

export function SeoIuranAnggotaPage() {
  return (
    <SeoPillarArticle
      path="/aplikasi-iuran-anggota"
      topic="Aplikasi iuran anggota gratis untuk komunitas, arisan, PKK, kelas & paguyuban"
      audience="Pengurus & anggota komunitas, arisan, PKK, kelas, alumni & RT/RW"
      primaryCta={{ to: '/login', label: 'Coba Akun Demo Gratis' }}
      secondaryCta={{ to: '/download-aplikasi-rt/', label: 'Pasang di HP' }}
    />
  );
}

export function SeoBendaharaRtRwPage() {
  return (
    <SeoPillarArticle
      path="/aplikasi-bendahara-rt-rw-terlengkap"
      topic="Aplikasi bendahara RT RW: iuran, kas, tunggakan, simpan pinjam, arisan & laporan"
      audience="Bendahara & pengurus RT/RW"
      primaryCta={{ to: '/login', label: 'Coba Akun Demo Gratis' }}
      secondaryCta={{ to: '/contoh-laporan-kas-rt-bulanan/', label: 'Lihat Contoh Laporan' }}
    />
  );
}

export function SeoPengingatTagihanPage() {
  return (
    <SeoPillarArticle
      path="/aplikasi-pengingat-tagihan-iuran-otomatis"
      topic="Pengingat iuran dan cicilan otomatis lewat aplikasi & notifikasi HP"
      audience="Admin & bendahara RT/RW, perumahan, dan komunitas"
      primaryCta={{ to: '/login', label: 'Coba Akun Demo Gratis' }}
      secondaryCta={{ to: '/contoh-pesan-tagih-iuran-rt-wa/', label: 'Lihat Contoh Pesan WA' }}
    />
  );
}

export function SeoDanakuPage() {
  return (
    <SeoPillarArticle
      path="/danaku-aplikasi-catatan-keuangan-pribadi"
      topic="Catatan keuangan pribadi: pemasukan, pengeluaran, anggaran & batas belanja harian"
      audience="Semua warga dan anggota komunitas"
      primaryCta={{ to: '/login', label: 'Coba Danaku Gratis' }}
      secondaryCta={{ to: '/apa-itu-danawarga/', label: 'Kenali DANAWARGA' }}
    />
  );
}

export function SeoInventarisRtPage() {
  return (
    <SeoPillarArticle
      path="/pencatatan-inventaris-barang-rt"
      topic="Pencatatan inventaris barang RT: data yang dicatat, contoh daftar & aplikasinya"
      audience="Pengurus RT/RW, sekretaris, dan seksi perlengkapan"
      primaryCta={{ to: '/login', label: 'Coba Akun Demo Gratis' }}
      secondaryCta={{ to: '/aplikasi-bendahara-rt-rw-terlengkap/', label: 'Lihat Fitur Lain' }}
    />
  );
}

export function SeoLpjBendaharaPage() {
  return (
    <SeoPillarArticle
      path="/contoh-laporan-pertanggungjawaban-bendahara-rt"
      topic="Laporan pertanggungjawaban bendahara RT: isi, contoh tabel & naskah"
      audience="Bendahara dan pengurus RT/RW"
      primaryCta={{ to: '/login', label: 'Coba Akun Demo Gratis' }}
      secondaryCta={{ to: '/contoh-laporan-kas-rt-bulanan/', label: 'Contoh Laporan Bulanan' }}
    />
  );
}

export function SeoSerahTerimaBendaharaPage() {
  return (
    <SeoPillarArticle
      path="/contoh-berita-acara-serah-terima-bendahara-rt"
      topic="Serah terima bendahara RT: langkah, daftar cek & berita acara"
      audience="Bendahara lama, bendahara baru, dan ketua RT"
      primaryCta={{ to: '/login', label: 'Coba Akun Demo Gratis' }}
      secondaryCta={{ to: '/contoh-laporan-pertanggungjawaban-bendahara-rt/', label: 'Lihat Contoh LPJ' }}
    />
  );
}

export function SeoTunggakanIuranPage() {
  return (
    <SeoPillarArticle
      path="/cara-mengatasi-warga-menunggak-iuran-rt"
      topic="Mengatasi tunggakan iuran RT: sebab, langkah menagih & contoh pesan"
      audience="Bendahara, koordinator, dan pengurus RT/RW"
      primaryCta={{ to: '/login', label: 'Coba Akun Demo Gratis' }}
      secondaryCta={{ to: '/contoh-pesan-tagih-iuran-rt-wa/', label: 'Lihat Contoh Pesan WA' }}
    />
  );
}

export function SeoKasTunaiBankPage() {
  return (
    <SeoPillarArticle
      path="/cara-mencocokkan-kas-tunai-dan-bank"
      topic="Mencocokkan kas tunai dan saldo bank, mencari selisih kas"
      audience="Bendahara RT/RW, masjid, kelas, dan komunitas"
      primaryCta={{ to: '/login', label: 'Coba Akun Demo Gratis' }}
      secondaryCta={{ to: '/tugas-bendahara-rt/', label: 'Tugas Bendahara RT' }}
    />
  );
}

export function SeoTugasBendaharaPage() {
  return (
    <SeoPillarArticle
      path="/tugas-bendahara-rt"
      topic="Tugas bendahara RT dan contoh pembukuan kas sederhana"
      audience="Bendahara RT/RW, terutama yang baru ditunjuk"
      primaryCta={{ to: '/login', label: 'Coba Akun Demo Gratis' }}
      secondaryCta={{ to: '/aplikasi-bendahara-rt-rw-terlengkap/', label: 'Lihat Aplikasi Bendahara' }}
    />
  );
}

export function SeoKasPkkPage() {
  return (
    <SeoPillarArticle
      path="/aplikasi-kas-pkk-dasawisma"
      topic="Kas PKK dan dasawisma: iuran, setoran kelompok, arisan & tabungan"
      audience="Bendahara PKK dan ketua dasawisma"
      primaryCta={{ to: '/login', label: 'Coba Akun Demo Gratis' }}
      secondaryCta={{ to: '/aplikasi-arisan-gratis/', label: 'Lihat Fitur Arisan' }}
    />
  );
}

export function SeoBungaSimpanPinjamPage() {
  return (
    <SeoPillarArticle
      path="/contoh-perhitungan-bunga-simpan-pinjam-rt"
      topic="Perhitungan bunga simpan pinjam RT: flat, menurun & pembagian hasil"
      audience="Pengurus simpan pinjam RT, PKK, dan koperasi kecil"
      primaryCta={{ to: '/login', label: 'Coba Akun Demo Gratis' }}
      secondaryCta={{ to: '/aplikasi-simpan-pinjam-warga/', label: 'Lihat Fitur Simpan Pinjam' }}
    />
  );
}

export function SeoProyekSosialPage() {
  return (
    <SeoPillarArticle
      path="/aplikasi-rt-gratis-proyek-sosial"
      topic="Proyek sosial DANAWARGA: pembuat, alasan gratis & batasannya"
      audience="Pengurus RT/RW, PKK, masjid, dan komunitas di Indonesia"
      primaryCta={{ to: '/login', label: 'Coba Akun Demo Gratis' }}
      secondaryCta={{ to: '/about/', label: 'Tentang DANAWARGA' }}
    />
  );
}

export function SeoApaItuDanawargaPage() {
  return (
    <SeoPillarArticle
      path="/apa-itu-danawarga"
      topic="Pengertian, fungsi, data, dan tanggung jawab"
      audience="Pengurus komunitas dan warga pengguna DANAWARGA"
      primaryCta={{ to: '/login', label: 'Coba Akun Demo Gratis' }}
      secondaryCta={{ to: '/aplikasi-rt-gratis-proyek-sosial/', label: 'Kenapa Gratis?' }}
    />
  );
}

export function KebijakanPrivasiPage() {
  return (
    <SeoPillarArticle
      path="/kebijakan-privasi"
      topic="Data warga: apa yang dicatat, siapa yang melihat, dan hak Anda"
      audience="Warga dan pengurus komunitas"
      primaryCta={{ to: '/syarat-ketentuan/', label: 'Syarat & Ketentuan' }}
      secondaryCta={{ to: '/about/', label: 'Hubungi Kami' }}
    />
  );
}

export function SeoPengurusSajaPage() {
  return (
    <SeoPillarArticle
      path="/aplikasi-kas-rt-tanpa-warga-pakai-aplikasi"
      topic="Memakai DANAWARGA oleh pengurus atau bendahara saja, tanpa warga login"
      audience="Pengurus dan bendahara yang warganya belum memakai aplikasi"
      primaryCta={{ to: '/login', label: 'Coba Akun Demo Gratis' }}
      secondaryCta={{ to: '/cara-pindah-catatan-manual-ke-digital/', label: 'Cara Pindah dari Buku' }}
    />
  );
}

export function SeoKeamananPage() {
  return (
    <SeoPillarArticle
      path="/aplikasi-iuran-warga-rt-yang-aman"
      topic="Keamanan dana iuran dan data warga di DANAWARGA"
      audience="Warga dan pengurus yang ingin memastikan aplikasinya aman"
      primaryCta={{ to: '/login', label: 'Coba Akun Demo Gratis' }}
      secondaryCta={{ to: '/kebijakan-privasi/', label: 'Kebijakan Privasi' }}
    />
  );
}

export function SeoKelolaSimpanPinjamPage() {
  return (
    <SeoPillarArticle
      path="/mengelola-simpan-pinjam-warga-rt"
      topic="Sumber dana, cadangan, dan aturan simpan pinjam tingkat RT"
      audience="Pengurus RT, paguyuban, dan kelompok kecil"
      primaryCta={{ to: '/login', label: 'Coba Akun Demo Gratis' }}
      secondaryCta={{ to: '/contoh-perhitungan-bunga-simpan-pinjam-rt/', label: 'Hitung Bunga' }}
    />
  );
}

export function SeoPendataanWargaPage() {
  return (
    <SeoPillarArticle
      path="/aplikasi-pendataan-warga-gratis"
      topic="Pendataan warga RT: KK, NIK, anggota keluarga, dan statistik"
      audience="Ketua RT/RW, sekretaris, dan pengurus lingkungan"
      primaryCta={{ to: '/login', label: 'Coba Akun Demo Gratis' }}
      secondaryCta={{ to: '/aplikasi-lapor-tamu-rt/', label: 'Lapor Tamu Menginap' }}
    />
  );
}

export function SeoDataWargaPage() {
  return (
    <SeoPillarArticle
      path="/aplikasi-data-warga-rt-digital"
      topic="Database warga RT/RW dan hubungannya dengan iuran"
      audience="Ketua RT/RW, sekretaris, bendahara, dan pengurus lingkungan"
      primaryCta={{ to: '/login', label: 'Coba Akun Demo Gratis' }}
      secondaryCta={{ to: '/aplikasi-pendataan-warga-gratis/', label: 'Cara Mendata Warga' }}
    />
  );
}

export function SeoDataWargaExcelPage() {
  return (
    <SeoPillarArticle
      path="/panduan/data-warga-rt-excel"
      topic="Format, buku, dan formulir data warga RT di Excel"
      audience="Sekretaris dan ketua RT/RW"
      primaryCta={{ unduh: '/unduhan/format-data-warga-rt.xlsx', label: 'Unduh Format Gratis' }}
      secondaryCta={{ to: '/aplikasi-pendataan-warga-gratis/', label: 'Lihat Versi Aplikasi' }}
    />
  );
}

export function SeoCaraMendataPage() {
  return (
    <SeoPillarArticle
      path="/panduan/cara-mendata-warga-rt"
      topic="Langkah, jadwal, dan pengumuman pendataan warga RT"
      audience="Ketua RT, sekretaris, dan petugas pendataan"
      primaryCta={{ to: '/login', label: 'Coba Akun Demo Gratis' }}
      secondaryCta={{ to: '/panduan/data-warga-rt-excel/', label: 'Unduh Formulir' }}
    />
  );
}

export function SeoBuatDatabasePage() {
  return (
    <SeoPillarArticle
      path="/panduan/cara-membuat-database-warga-rt"
      topic="Susunan dan contoh database warga RT di Excel"
      audience="Sekretaris dan ketua RT/RW"
      primaryCta={{ unduh: '/unduhan/contoh-database-warga-rt.xlsx', label: 'Unduh Contoh Gratis' }}
      secondaryCta={{ to: '/aplikasi-data-warga-rt-digital/', label: 'Lihat Versi Aplikasi' }}
    />
  );
}

export function SeoRtExcelPage() {
  return (
    <SeoPillarArticle
      path="/aplikasi-rt-rw-excel-gratis"
      topic="Kumpulan berkas Excel untuk data warga, kas, dan administrasi RT"
      audience="Ketua RT/RW, sekretaris, dan bendahara"
      primaryCta={{ to: '/buku-kas-rt-excel/', label: 'Buku Kas RT Excel' }}
      secondaryCta={{ to: '/panduan/data-warga-rt-excel/', label: 'Data Warga Excel' }}
    />
  );
}

export function SeoDataPendudukPage() {
  return (
    <SeoPillarArticle
      path="/aplikasi-data-penduduk-rt-rw"
      topic="Rekap penduduk tingkat RT dan RW, biaya, dan cara memilih aplikasi"
      audience="Ketua RT, ketua RW, dan sekretaris"
      primaryCta={{ to: '/login', label: 'Coba Akun Demo Gratis' }}
      secondaryCta={{ to: '/panduan/cara-mendata-warga-rt/', label: 'Cara Mendata Warga' }}
    />
  );
}

export function SeoRekomendasiDataWargaPage() {
  return (
    <SeoPillarArticle
      path="/rekomendasi-aplikasi-data-warga-rt"
      topic="Memilih aplikasi data warga RT menurut kebutuhan"
      audience="Ketua RT/RW dan sekretaris"
      primaryCta={{ to: '/login', label: 'Coba Akun Demo Gratis' }}
      secondaryCta={{ to: '/aplikasi-pendataan-warga-gratis/', label: 'Lihat Fiturnya' }}
    />
  );
}

export function SeoSuratPage() {
  return (
    <SeoPillarArticle
      path="/surat"
      topic="Pengajuan, template, nomor, dan buku surat RT/RW"
      audience="Warga, ketua RT/RW, dan sekretaris"
      primaryCta={{ to: '/login', label: 'Mulai Gratis' }}
      secondaryCta={{ to: '/contoh-surat-pengantar-rt/', label: 'Unduh Contoh Surat' }}
    />
  );
}

export function SeoSuratPengantarPage() {
  return (
    <SeoPillarArticle
      path="/contoh-surat-pengantar-rt"
      topic="Contoh surat pengantar umum, nikah, dan tidak mampu"
      audience="Warga dan pengurus RT/RW"
      primaryCta={{ unduh: '/unduhan/contoh-surat-pengantar-rt.docx', label: 'Unduh Word Gratis' }}
      secondaryCta={{ to: '/surat/', label: 'Buat Lewat Aplikasi' }}
    />
  );
}

export function SeoSuratDomisiliPage() {
  return (
    <SeoPillarArticle
      path="/contoh-surat-keterangan-domisili-rt"
      topic="Contoh surat domisili untuk warga, kos, dan kontrakan"
      audience="Warga, penghuni kos, dan pengurus RT/RW"
      primaryCta={{ unduh: '/unduhan/contoh-surat-keterangan-domisili-rt.docx', label: 'Unduh Word Gratis' }}
      secondaryCta={{ to: '/surat/', label: 'Buat Lewat Aplikasi' }}
    />
  );
}

export function SeoSuratIzinKerjaPage() {
  return (
    <SeoPillarArticle
      path="/contoh-surat-keterangan-rt-tidak-masuk-kerja"
      topic="Surat keterangan RT untuk izin kerja"
      audience="Karyawan dan pengurus RT"
      primaryCta={{ unduh: '/unduhan/contoh-surat-rt-tidak-masuk-kerja.docx', label: 'Unduh Word Gratis' }}
      secondaryCta={{ to: '/surat/', label: 'Buat Lewat Aplikasi' }}
    />
  );
}

export function SeoNomorSuratPage() {
  return (
    <SeoPillarArticle
      path="/contoh-nomor-surat-rt"
      topic="Nomor, kop, stempel, dan buku surat keluar RT"
      audience="Sekretaris dan ketua RT/RW"
      primaryCta={{ unduh: '/unduhan/buku-surat-rt.xlsx', label: 'Unduh Buku Surat Gratis' }}
      secondaryCta={{ to: '/surat/', label: 'Nomor Otomatis' }}
    />
  );
}

export function SeoSuratMasihWajibPage() {
  return (
    <SeoPillarArticle
      path="/surat-pengantar-rt-masih-wajib"
      topic="Kapan surat pengantar RT/RW masih diperlukan"
      audience="Warga dan pengurus RT/RW"
      primaryCta={{ to: '/contoh-surat-pengantar-rt/', label: 'Lihat Contoh Surat' }}
      secondaryCta={{ to: '/surat/', label: 'Ajukan dari HP' }}
    />
  );
}

export function SeoAdministrasiRtPage() {
  return (
    <SeoPillarArticle
      path="/administrasi-rt"
      topic="Buku administrasi RT, pembagian tugas, dan contohnya"
      audience="Ketua, sekretaris, dan bendahara RT"
      primaryCta={{ unduh: '/unduhan/buku-administrasi-rt.xlsx', label: 'Unduh Buku Gratis' }}
      secondaryCta={{ to: '/surat/', label: 'Aplikasi Surat RT' }}
    />
  );
}

export function SeoManajemenMasjidPage() {
  return (
    <SeoPillarArticle
      path="/aplikasi-manajemen-masjid-gratis"
      topic="Kas, infaq, laporan Jumat, patungan kurban & lelang amal"
      audience="Takmir, DKM, dan panitia kurban masjid atau mushola"
      primaryCta={{ to: '/login', label: 'Coba Akun Demo Gratis' }}
      secondaryCta={{ to: '/aplikasi-kas-masjid-gratis/', label: 'Contoh Buku Kas Masjid' }}
    />
  );
}

export function SeoLaporTamuPage() {
  return (
    <SeoPillarArticle
      path="/aplikasi-lapor-tamu-rt"
      topic="Lapor tamu menginap, link isian tamu, dan aturan 1x24 jam"
      audience="Pengurus RT/RW dan warga yang menerima tamu"
      primaryCta={{ to: '/login', label: 'Coba Akun Demo Gratis' }}
      secondaryCta={{ to: '/aplikasi-data-warga-rt-digital/', label: 'Data Warga Digital' }}
    />
  );
}

export function SeoVerifikasiPage() {
  return (
    <SeoPillarArticle
      path="/perlukah-verifikasi-pembayaran-iuran-rt-otomatis"
      topic="Verifikasi pembayaran iuran dan peran bendahara"
      audience="Pengurus RT/RW dan warga"
      primaryCta={{ to: '/login', label: 'Coba Akun Demo Gratis' }}
      secondaryCta={{ to: '/aplikasi-kas-rt-tanpa-warga-pakai-aplikasi/', label: 'Untuk Pengurus Saja' }}
    />
  );
}

export function SeoPindahDigitalPage() {
  return (
    <SeoPillarArticle
      path="/cara-pindah-catatan-manual-ke-digital"
      topic="Pindah dari buku kas ke aplikasi: impor warga, isi manual & Saldo Awal"
      audience="Pengurus dan bendahara yang masih memakai catatan manual"
      primaryCta={{ to: '/login', label: 'Coba Akun Demo Gratis' }}
      secondaryCta={{ to: '/panduan-migrasi-excel-ke-danawarga/', label: 'Panduan dari Excel' }}
    />
  );
}

export function SeoKartuIuranPage() {
  return (
    <SeoPillarArticle
      path="/contoh-kartu-iuran-rt"
      topic="Kartu iuran bulanan, sampah, dan kematian"
      audience="Bendahara, koordinator, dan pengurus RT"
      primaryCta={{ to: '/login', label: 'Coba Akun Demo Gratis' }}
      secondaryCta={{ to: '/aplikasi-iuran-bulanan-warga/', label: 'Lihat Iuran di Aplikasi' }}
    />
  );
}

export function SeoSuratEdaranIuranPage() {
  return (
    <SeoPillarArticle
      path="/contoh-surat-edaran-iuran-rt"
      topic="Surat edaran iuran, kenaikan iuran, dan undangan musyawarah"
      audience="Ketua, sekretaris, dan bendahara RT"
      primaryCta={{ to: '/login', label: 'Coba Akun Demo Gratis' }}
      secondaryCta={{ to: '/iuran-rt-wajib-atau-pungli/', label: 'Aturan Iuran RT' }}
    />
  );
}

export function SeoIuranPungliPage() {
  return (
    <SeoPillarArticle
      path="/iuran-rt-wajib-atau-pungli"
      topic="Dasar iuran RT, hak warga, dan cara menetapkannya"
      audience="Warga dan pengurus RT"
      primaryCta={{ to: '/login', label: 'Coba Akun Demo Gratis' }}
      secondaryCta={{ to: '/contoh-surat-edaran-iuran-rt/', label: 'Contoh Surat Edaran' }}
    />
  );
}

export function SeoKasKarangTarunaPage() {
  return (
    <SeoPillarArticle
      path="/buku-kas-karang-taruna"
      topic="Buku kas, rekap, dan laporan kegiatan karang taruna"
      audience="Ketua, bendahara, dan panitia karang taruna"
      primaryCta={{ to: '/login', label: 'Coba Akun Demo Gratis' }}
      secondaryCta={{ to: '/contoh-laporan-kas-rt-bulanan/', label: 'Contoh Laporan Kas RT' }}
    />
  );
}

export function SeoTutorialPage() {
  return (
    <SeoPillarArticle
      path="/tutorial-danawarga"
      topic="Petunjuk penggunaan dan pengaturan aplikasi"
      audience="Admin, bendahara, koordinator, dan warga"
      primaryCta={{ to: '/login', label: 'Coba Akun Demo Gratis' }}
      secondaryCta={{ href: TUTORIAL_PLAYLIST_URL, label: 'Buka Playlist YouTube' }}
    />
  );
}

export function SeoIuranKelasPage() {
  return (
    <SeoPillarArticle
      path="/aplikasi-iuran-kas-kelas-gratis"
      topic="Iuran dan kas kelas, kas angkatan, himpunan mahasiswa, UKM & alumni"
      audience="Bendahara kelas, pengurus himpunan & UKM, wali kelas"
      primaryCta={{ to: '/login', label: 'Coba Akun Demo Gratis' }}
      secondaryCta={{ to: '/buku-kas-kelas/', label: 'Contoh Buku Kas Kelas' }}
    />
  );
}

export function SeoKasKelasPage() {
  return (
    <SeoPillarArticle
      path="/buku-kas-kelas"
      topic="Setoran mingguan, buku kas, dan laporan kas kelas"
      audience="Bendahara kelas, wali kelas, dan orang tua"
      primaryCta={{ to: '/login', label: 'Coba Akun Demo Gratis' }}
      secondaryCta={{ to: '/buku-kas-karang-taruna/', label: 'Buku Kas Karang Taruna' }}
    />
  );
}
