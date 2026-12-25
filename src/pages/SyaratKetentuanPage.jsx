import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { CONTACT_EMAIL } from '../lib/kontak';
import { BRAND_NAME, LOGO_SRC } from '../constants';
import { useSeoHead } from '../seo/useSeoHead';
import './SeoArticlePage.css';

const sectionTitleStyle = {
  color: '#0f172a',
  fontSize: 16,
  fontWeight: 900,
  margin: '0 0 10px',
};

const paragraphStyle = {
  color: '#475569',
  fontSize: 14,
  lineHeight: 1.75,
  margin: '0 0 12px',
};

const listStyle = {
  margin: 0,
  paddingLeft: 20,
  color: '#475569',
  fontSize: 14,
  lineHeight: 1.75,
};

const listItemStyle = {
  marginBottom: 8,
};

// `publik`: dibuka tanpa login (dari footer landing / Google): berkepala halaman artikel,
// lagu tidak diputar otomatis.
export default function SyaratKetentuanPage({ publik = false }) {
  useSeoHead('/syarat-ketentuan');
  const audioRef = useRef(null);
  const [needsPlayTap, setNeedsPlayTap] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);

  const playMars = async () => {
    const audio = audioRef.current;
    if (!audio) return;
    try {
      await audio.play();
      setIsPlaying(true);
      setNeedsPlayTap(false);
    } catch {
      setNeedsPlayTap(true);
      setIsPlaying(false);
    }
  };

  const toggleMars = () => {
    const audio = audioRef.current;
    if (!audio) return;
    if (audio.paused) {
      playMars();
      return;
    }
    audio.pause();
    setIsPlaying(false);
  };

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return undefined;

    const handlePlay = () => {
      setIsPlaying(true);
      setNeedsPlayTap(false);
    };
    const handlePause = () => setIsPlaying(false);

    audio.addEventListener('play', handlePlay);
    audio.addEventListener('pause', handlePause);
    if (!publik) audio.play().catch(() => setNeedsPlayTap(true));

    return () => {
      audio.removeEventListener('play', handlePlay);
      audio.removeEventListener('pause', handlePause);
      audio.pause();
      audio.currentTime = 0;
    };
  }, [publik]);

  const JudulIsi = publik ? 'h2' : 'h1';
  const isi = (
    <div className="page" style={publik ? { maxWidth: 860, margin: '0 auto' } : undefined}>
      <audio ref={audioRef} src="/DANAWARGA.mp3" loop preload={publik ? 'none' : 'auto'} />
      <div className="card" style={{ padding: 22 }}>
        <div style={{ marginBottom: 20 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, marginBottom: 14 }}>
            <div style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 8,
              color: '#be123c',
              background: '#fff1f2',
              border: '1px solid #fecdd3',
              borderRadius: 999,
              padding: '7px 11px',
              fontSize: 11,
              fontWeight: 900,
              letterSpacing: '.4px',
              textTransform: 'uppercase',
            }}>
              Anda Wajib Tahu
            </div>
            <button
              type="button"
              onClick={toggleMars}
              aria-label={isPlaying ? 'Jeda Mars DANAWARGA' : 'Putar Mars DANAWARGA'}
              title={isPlaying ? 'Jeda Mars DANAWARGA' : 'Putar Mars DANAWARGA'}
              style={{
                border: '1px solid #fecdd3',
                borderRadius: '50%',
                background: needsPlayTap ? '#dc2626' : '#fff1f2',
                color: needsPlayTap ? '#fff' : '#be123c',
                width: 40,
                height: 40,
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: 16,
                fontWeight: 900,
                cursor: 'pointer',
                flexShrink: 0,
              }}
            >
              {isPlaying ? '❚❚' : '▶'}
            </button>
          </div>
          <JudulIsi style={{ color: '#0f172a', fontSize: 22, fontWeight: 900, margin: '0 0 8px' }}>
            Apa, Siapa, dan Bagaimana Danawarga?
          </JudulIsi>
          <div style={{ color: '#64748b', fontSize: 13, lineHeight: 1.6 }}>
            Danawarga dikembangkan oleh aktivis kemasyarakatan Indonesia sebagai alat bantu untuk membantu komunitas kecil mencatat dan mengelola administrasi keuangan. Supaya tidak salah paham, berikut hal-hal penting yang perlu diketahui warga dan pengurus.
          </div>
        </div>

        <div style={{ display: 'grid', gap: 22 }}>
          <section>
            <h2 style={sectionTitleStyle}>1. Definisi</h2>
            <ul style={listStyle}>
              <li style={listItemStyle}><strong>DANAWARGA</strong> - platform yang dikembangkan untuk membantu pengelolaan dan pencatatan keuangan komunitas.</li>
              <li style={listItemStyle}><strong>Batasan Peran DANAWARGA</strong> - DANAWARGA hanya alat pencatatan/pengelolaan administrasi, bukan pihak yang mengelola, menyimpan, memegang, menyalurkan, menjamin, atau bertanggung jawab atas dana komunitas.</li>
              <li style={listItemStyle}><strong>Status DANAWARGA</strong> - DANAWARGA bukan lembaga keuangan, koperasi, layanan pinjaman online, penyelenggara pinjaman, penjamin transaksi, atau pihak yang memberikan keputusan atas simpanan maupun pinjaman di dalam komunitas.</li>
              <li style={listItemStyle}><strong>Komunitas</strong> - organisasi warga yang mendaftarkan diri sebagai pengguna platform.</li>
              <li style={listItemStyle}><strong>Admin Komunitas</strong> - perwakilan resmi komunitas yang bertanggung jawab atas pengelolaan akun dan data komunitas.</li>
              <li style={listItemStyle}><strong>Anggota</strong> - orang terdaftar di dalam komunitas.</li>
            </ul>
          </section>

          <section>
            <h2 style={sectionTitleStyle}>2. Kewajiban Admin Komunitas</h2>
            <p style={paragraphStyle}>Admin Komunitas bertanggung jawab untuk:</p>
            <ol style={listStyle}>
              <li style={listItemStyle}>Memastikan keakuratan data komunitas yang didaftarkan.</li>
              <li style={listItemStyle}>Mengelola data anggota sesuai dengan ketentuan privasi yang berlaku.</li>
              <li style={listItemStyle}>Menjaga kerahasiaan kredensial akun (username dan password).</li>
              <li style={listItemStyle}>Memastikan penggunaan platform sesuai dengan tujuan pengelolaan keuangan komunitas yang sah.</li>
              <li style={listItemStyle}>Menginformasikan kepada anggota mengenai kebijakan privasi dan penggunaan data yang berlaku di DANAWARGA.</li>
            </ol>
          </section>

          <section>
            <h2 style={sectionTitleStyle}>3. Penggunaan Platform</h2>
            <p style={paragraphStyle}>3.1 Platform DANAWARGA <strong>hanya boleh digunakan</strong> untuk keperluan pengelolaan keuangan komunitas yang sah, termasuk namun tidak terbatas pada: iuran warga, simpanan, pinjaman, dan pengelolaan dana komunitas.</p>
            <p style={paragraphStyle}>3.2 Seluruh keputusan, persetujuan, pencairan, penagihan, penyimpanan, dan pengelolaan dana merupakan tanggung jawab komunitas dan pengurus komunitas masing-masing.</p>
            <p style={paragraphStyle}>3.3 Komunitas <strong>dilarang</strong> menggunakan platform untuk:</p>
            <ul style={listStyle}>
              <li style={listItemStyle}>Kegiatan yang melanggar hukum yang berlaku di Indonesia.</li>
              <li style={listItemStyle}>Penipuan, penggelapan dana, atau tindakan merugikan anggota komunitas.</li>
              <li style={listItemStyle}>Menyimpan atau memproses data yang tidak berkaitan dengan pengelolaan komunitas.</li>
            </ul>
          </section>

          <section>
            <h2 style={sectionTitleStyle}>4. Data dan Privasi</h2>
            <p style={paragraphStyle}>4.1 Data yang dimasukkan ke dalam platform (termasuk data anggota dan data keuangan) adalah milik komunitas yang bersangkutan.</p>
            <p style={paragraphStyle}>4.2 DANAWARGA berkomitmen untuk tidak menjual atau menyebarkan data komunitas kepada pihak ketiga tanpa izin.</p>
            <p style={paragraphStyle}>4.3 DANAWARGA berhak menggunakan data secara agregat dan anonim untuk keperluan pengembangan layanan.</p>
            <p style={paragraphStyle}>4.4 Admin Komunitas wajib memperoleh persetujuan dari anggota sebelum memasukkan data pribadi mereka ke dalam platform.</p>
            <p style={paragraphStyle}>4.5 Data setiap komunitas dikelola secara terpisah. Informasi anggota, transaksi, iuran, simpanan, pinjaman, dan data administrasi dari satu komunitas tidak tercampur dengan komunitas lain, serta hanya dapat diakses oleh anggota atau admin komunitas yang bersangkutan.</p>
            <p style={paragraphStyle}>4.6 Penjelasan tentang data yang dicatat, siapa yang bisa melihatnya, dan cara meminta perbaikan atau penghapusan ada di <Link to="/kebijakan-privasi/" style={{ color: '#2563eb', fontWeight: 800 }}>Kebijakan Privasi</Link>.</p>
          </section>

          <section>
            <h2 style={sectionTitleStyle}>5. Layanan dan Ketersediaan</h2>
            <p style={paragraphStyle}>5.1 DANAWARGA akan berusaha semaksimal mungkin menjaga ketersediaan layanan, namun tidak menjamin layanan bebas gangguan sepenuhnya.</p>
            <p style={paragraphStyle}>5.2 DANAWARGA berhak melakukan pemeliharaan berkala dengan pemberitahuan terlebih dahulu.</p>
            <p style={paragraphStyle}>5.3 DANAWARGA berhak memperbarui fitur, tampilan, dan ketentuan layanan sewaktu-waktu dengan pemberitahuan kepada Admin Komunitas.</p>
          </section>

          <section>
            <h2 style={sectionTitleStyle}>6. Biaya Layanan</h2>
            <p style={paragraphStyle}>DANAWARGA merupakan proyek sosial yang dibuat oleh aktivis kemasyarakatan Indonesia dan didedikasikan untuk membantu pengelolaan keuangan komunitas warga Indonesia.</p>
            <p style={paragraphStyle}>Seluruh layanan DANAWARGA disediakan 100% gratis tanpa biaya langganan, tanpa biaya per anggota atau unit, tanpa batas transaksi, dan tanpa rencana untuk dijadikan berbayar.</p>
            <p style={paragraphStyle}>DANAWARGA berkomitmen untuk tetap dapat diakses secara gratis oleh seluruh komunitas.</p>
          </section>

          <section>
            <h2 style={sectionTitleStyle}>7. Penghentian Akun</h2>
            <p style={paragraphStyle}>7.1 Admin Komunitas dapat mengajukan penghentian akun kapan saja dengan menghubungi tim DANAWARGA.</p>
            <p style={paragraphStyle}>7.2 DANAWARGA berhak menonaktifkan akun komunitas apabila terdapat pelanggaran terhadap ketentuan ini, dengan pemberitahuan terlebih dahulu kecuali dalam kasus pelanggaran berat.</p>
            <p style={paragraphStyle}>7.3 Setelah akun dinonaktifkan, data komunitas tidak langsung dihapus. Admin Komunitas dapat meminta salinan data atau meminta data dihapus permanen dengan menghubungi tim DANAWARGA. Data yang sudah dihapus permanen tidak dapat dikembalikan.</p>
          </section>

          <section>
            <h2 style={sectionTitleStyle}>8. Batasan Tanggung Jawab</h2>
            <p style={paragraphStyle}>DANAWARGA tidak bertanggung jawab atas:</p>
            <ul style={listStyle}>
              <li style={listItemStyle}>Kesalahan input data yang dilakukan oleh Admin Komunitas atau anggota.</li>
              <li style={listItemStyle}>Perselisihan internal komunitas yang berkaitan dengan pengelolaan dana.</li>
              <li style={listItemStyle}>Keputusan simpanan, pinjaman, iuran, pencairan, penagihan, atau penggunaan dana yang dilakukan oleh komunitas.</li>
              <li style={listItemStyle}>Kerugian yang timbul dari penyalahgunaan akun, kelalaian pengurus, atau penggunaan platform di luar tujuan yang sah.</li>
            </ul>
          </section>

          <section>
            <h2 style={sectionTitleStyle}>9. Persetujuan</h2>
            <p style={paragraphStyle}>Dengan mendaftarkan komunitas di DANAWARGA, Admin Komunitas menyatakan bahwa:</p>
            <ol style={listStyle}>
              <li style={listItemStyle}>Telah membaca, memahami, dan menyetujui seluruh syarat dan ketentuan ini.</li>
              <li style={listItemStyle}>Berwenang untuk mendaftarkan komunitas atas nama pengurus yang bersangkutan.</li>
              <li style={listItemStyle}>Bersedia mematuhi ketentuan yang berlaku dan setiap pembaruannya.</li>
            </ol>
          </section>

          <p style={{ ...paragraphStyle, fontStyle: 'italic', marginBottom: 0 }}>
            Ada pertanyaan, saran, atau kendala? Hubungi pengembang DANAWARGA lewat <a href={`mailto:${CONTACT_EMAIL}`} style={{ color: '#2563eb', fontWeight: 800 }}>{CONTACT_EMAIL}</a>.
          </p>
        </div>
      </div>
    </div>
  );

  if (!publik) return isi;

  return (
    <main className="seo-article-page">
      <header className="seo-article-hero">
        <nav className="seo-article-nav" aria-label="Navigasi halaman">
          <Link to="/" className="seo-brand">
            <img src={LOGO_SRC} alt="Logo DANAWARGA" />
            <span>{BRAND_NAME} <small>Aplikasi iuran warga</small></span>
          </Link>
          <div className="seo-nav-actions">
            <Link to="/login" className="seo-nav-primary">Masuk</Link>
          </div>
        </nav>
        <section className="seo-hero-content">
          <p className="seo-eyebrow">Ketentuan Layanan</p>
          <h1>Syarat &amp; Ketentuan DANAWARGA</h1>
          <p className="seo-lead">
            Aturan pemakaian dan batasan peran DANAWARGA. Bisa dibaca sebelum mendaftarkan komunitas.
          </p>
          <div className="seo-hero-cta">
            <Link to="/kebijakan-privasi/" className="seo-button seo-button-primary">Kebijakan Privasi</Link>
            <Link to="/about/" className="seo-button seo-button-secondary">Tentang DANAWARGA</Link>
          </div>
        </section>
      </header>
      {isi}
    </main>
  );
}
