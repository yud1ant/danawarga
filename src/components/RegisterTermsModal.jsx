import { useEffect, useState } from 'react';
import { CONTACT_EMAIL } from '../lib/kontak';
import KembaliTutup from './KembaliTutup';

const sectionTitleStyle = {
  color: '#0f172a',
  fontSize: 14,
  fontWeight: 900,
  margin: '0 0 8px',
};

const paragraphStyle = {
  color: '#475569',
  fontSize: 13,
  lineHeight: 1.65,
  margin: '0 0 10px',
};

const listStyle = {
  margin: 0,
  paddingLeft: 18,
  color: '#475569',
  fontSize: 13,
  lineHeight: 1.65,
};

const listItemStyle = {
  marginBottom: 6,
};

export default function RegisterTermsModal({ onClose, onContinue }) {
  const [accepted, setAccepted] = useState(false);

  useEffect(() => {
    setAccepted(false);
  }, []);

  return (
    <div
      role="dialog"
      aria-modal="true"
      onClick={onClose}
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(0,0,0,0.8)',
        backdropFilter: 'blur(5px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 18,
        zIndex: 160,
      }}
    >
      <KembaliTutup onTutup={onClose} />
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          width: '100%',
          maxWidth: 430,
          maxHeight: '88vh',
          background: '#fff',
          borderRadius: 24,
          boxShadow: '0 25px 50px -12px rgba(0,0,0,0.5)',
          display: 'grid',
          gridTemplateRows: 'auto minmax(0, 1fr) auto',
          overflow: 'hidden',
        }}
      >
        <div style={{ padding: '24px 24px 14px' }}>
          <div style={{ color: '#0f172a', fontSize: 22, fontWeight: 900, marginBottom: 6 }}>
            Syarat dan Ketentuan
          </div>
          <div style={{ color: '#64748b', fontSize: 13, lineHeight: 1.6 }}>
            Pendaftaran komunitas DANAWARGA. Berlaku sejak 30 Juni 2026. Versi 1.0.
          </div>
        </div>

        <div
          style={{
            overflowY: 'auto',
            padding: '0 24px',
            borderTop: '1px solid #e2e8f0',
            borderBottom: '1px solid #e2e8f0',
          }}
        >
          <div style={{ padding: '16px 0', display: 'grid', gap: 16 }}>
            <section>
              <h3 style={sectionTitleStyle}>1. Definisi</h3>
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
              <h3 style={sectionTitleStyle}>2. Kewajiban Admin Komunitas</h3>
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
              <h3 style={sectionTitleStyle}>3. Penggunaan Platform</h3>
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
              <h3 style={sectionTitleStyle}>4. Data dan Privasi</h3>
              <p style={paragraphStyle}>4.1 Data yang dimasukkan ke dalam platform (termasuk data anggota dan data keuangan) adalah milik komunitas yang bersangkutan.</p>
              <p style={paragraphStyle}>4.2 DANAWARGA berkomitmen untuk tidak menjual atau menyebarkan data komunitas kepada pihak ketiga tanpa izin.</p>
              <p style={paragraphStyle}>4.3 DANAWARGA berhak menggunakan data secara agregat dan anonim untuk keperluan pengembangan layanan.</p>
              <p style={paragraphStyle}>4.4 Admin Komunitas wajib memperoleh persetujuan dari anggota sebelum memasukkan data pribadi mereka ke dalam platform.</p>
              <p style={paragraphStyle}>4.5 Penjelasan lengkapnya ada di <a href="/kebijakan-privasi/" target="_blank" rel="noopener" style={{ color: '#2563eb', fontWeight: 800 }}>Kebijakan Privasi</a>.</p>
            </section>

            <section>
              <h3 style={sectionTitleStyle}>5. Layanan dan Ketersediaan</h3>
              <p style={paragraphStyle}>5.1 DANAWARGA akan berusaha semaksimal mungkin menjaga ketersediaan layanan, namun tidak menjamin layanan bebas gangguan sepenuhnya.</p>
              <p style={paragraphStyle}>5.2 DANAWARGA berhak melakukan pemeliharaan berkala dengan pemberitahuan terlebih dahulu.</p>
              <p style={paragraphStyle}>5.3 DANAWARGA berhak memperbarui fitur, tampilan, dan ketentuan layanan sewaktu-waktu dengan pemberitahuan kepada Admin Komunitas.</p>
            </section>

            <section>
              <h3 style={sectionTitleStyle}>6. Biaya Layanan</h3>
              <p style={paragraphStyle}>DANAWARGA merupakan proyek sosial yang didedikasikan untuk membantu pengelolaan keuangan komunitas warga Indonesia.</p>
              <p style={paragraphStyle}>Layanan inti DANAWARGA disediakan secara gratis. Jika di kemudian hari terdapat fitur tambahan berbayar, hal tersebut akan diinformasikan terlebih dahulu kepada pengguna.</p>
              <p style={paragraphStyle}>DANAWARGA berkomitmen untuk tetap dapat diakses oleh seluruh komunitas.</p>
            </section>

            <section>
              <h3 style={sectionTitleStyle}>7. Penghentian Akun</h3>
              <p style={paragraphStyle}>7.1 Admin Komunitas dapat mengajukan penghentian akun kapan saja dengan menghubungi tim DANAWARGA.</p>
              <p style={paragraphStyle}>7.2 DANAWARGA berhak menonaktifkan akun komunitas apabila terdapat pelanggaran terhadap ketentuan ini, dengan pemberitahuan terlebih dahulu kecuali dalam kasus pelanggaran berat.</p>
              <p style={paragraphStyle}>7.3 Setelah akun dinonaktifkan, data komunitas tidak langsung dihapus. Admin Komunitas dapat meminta salinan data atau meminta data dihapus permanen dengan menghubungi tim DANAWARGA. Data yang sudah dihapus permanen tidak dapat dikembalikan.</p>
            </section>

            <section>
              <h3 style={sectionTitleStyle}>8. Batasan Tanggung Jawab</h3>
              <p style={paragraphStyle}>DANAWARGA tidak bertanggung jawab atas:</p>
              <ul style={listStyle}>
                <li style={listItemStyle}>Kesalahan input data yang dilakukan oleh Admin Komunitas atau anggota.</li>
                <li style={listItemStyle}>Perselisihan internal komunitas yang berkaitan dengan pengelolaan dana.</li>
                <li style={listItemStyle}>Keputusan simpanan, pinjaman, iuran, pencairan, penagihan, atau penggunaan dana yang dilakukan oleh komunitas.</li>
                <li style={listItemStyle}>Kerugian yang timbul dari penyalahgunaan akun, kelalaian pengurus, atau penggunaan platform di luar tujuan yang sah.</li>
              </ul>
            </section>

            <section>
              <h3 style={sectionTitleStyle}>9. Persetujuan</h3>
              <p style={paragraphStyle}>Dengan mendaftarkan komunitas di DANAWARGA, Admin Komunitas menyatakan bahwa:</p>
              <ol style={listStyle}>
                <li style={listItemStyle}>Telah membaca, memahami, dan menyetujui seluruh syarat dan ketentuan ini.</li>
                <li style={listItemStyle}>Berwenang untuk mendaftarkan komunitas atas nama pengurus yang bersangkutan.</li>
                <li style={listItemStyle}>Bersedia mematuhi ketentuan yang berlaku dan setiap pembaruannya.</li>
              </ol>
            </section>

            <p style={{ ...paragraphStyle, fontStyle: 'italic', marginBottom: 0 }}>
              Ada pertanyaan atau kendala? Hubungi pengembang DANAWARGA lewat <a href={`mailto:${CONTACT_EMAIL}`} style={{ color: '#2563eb', fontWeight: 800 }}>{CONTACT_EMAIL}</a>.
            </p>

            <label
              style={{
                display: 'flex',
                alignItems: 'flex-start',
                gap: 10,
                color: '#334155',
                fontSize: 13,
                lineHeight: 1.5,
                fontWeight: 700,
                padding: '14px 0 2px',
                cursor: 'pointer',
              }}
            >
              <input
                type="checkbox"
                checked={accepted}
                onChange={(e) => setAccepted(e.target.checked)}
                style={{ width: 18, height: 18, marginTop: 1, accentColor: '#dc2626', flexShrink: 0 }}
              />
              <span>Saya telah membaca dan memahami syarat dan ketentuan pendaftaran komunitas DANAWARGA.</span>
            </label>
          </div>
        </div>

        <div style={{ padding: 20 }}>
          <div style={{ display: 'flex', gap: 10 }}>
            <button
              type="button"
              onClick={onClose}
              style={{ flex: 1, padding: 14, borderRadius: 12, border: 'none', background: '#f1f5f9', color: '#64748b', fontWeight: 700, cursor: 'pointer' }}
            >
              Batal
            </button>
            <button
              type="button"
              disabled={!accepted}
              onClick={onContinue}
              style={{
                flex: 2,
                padding: 14,
                borderRadius: 12,
                border: 'none',
                background: accepted ? '#dc2626' : '#fecaca',
                color: '#fff',
                fontWeight: 800,
                cursor: accepted ? 'pointer' : 'not-allowed',
              }}
            >
              Lanjut ke Form
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
