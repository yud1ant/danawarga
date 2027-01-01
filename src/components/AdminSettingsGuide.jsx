import { TUTORIAL_PLAYLIST_URL } from '../lib/tutorial';

const guideSections = [
  {
    title: 'Mulai dari mana?',
    items: [
      'Isi identitas komunitas di tab Umum.',
      'Buat jenis iuran di menu Iuran bulanan. Kasnya dibuat otomatis.',
      'Tambahkan warga lewat menu Warga atau impor dari Excel.',
      'Isi nominal default di jenis iuran agar warga otomatis punya nominal awal.',
      'Ubah nominal khusus per warga dari menu Warga jika ada pengecualian.',
      'Aktifkan modul tambahan seperti Simpan Pinjam atau Arisan hanya jika memang dipakai.',
      'Tekan Simpan Perubahan setelah selesai mengubah pengaturan.',
    ],
  },
  {
    title: 'Warga, Anggota, dan Role',
    items: [
      'Warga baru ditambahkan dari menu Warga, bukan dari tab Pengaturan.',
      'Gunakan + Tambah Warga untuk input satu per satu.',
      'Kalau warganya banyak, impor daftarnya dari Excel lewat menu Warga, titik tiga, Import / Export.',
      'Role bendahara, koordinator, penabung, dan fotografer diatur dari form edit warga.',
      'Lencana komunitas hanya identitas publik, bukan hak akses.',
      'Jika warga lupa password, admin bisa mengganti password dari form edit warga.',
    ],
  },
  {
    title: 'Iuran',
    items: [
      'Kas tiap iuran dibuat otomatis. Tambah kas sendiri hanya untuk uang di luar iuran, misalnya Kas Sosial.',
      'Jenis iuran dibuat di Pengaturan > Finansial > Kelola Jenis Iuran.',
      'Nominal default iuran diisi di jenis iuran agar tidak perlu input satu per satu.',
      'Nominal dan status aktif iuran per warga tetap bisa diubah dari menu Warga: ketuk namanya, lalu Atur iuran.',
      'Bulan Mulai Penagihan Iuran menjadi dasar perhitungan tunggakan.',
      'Warga bisa membayar beberapa iuran sekaligus dengan cash maupun transfer jika transfer diaktifkan.',
    ],
  },
  {
    title: 'Transaksi dan Tunggakan',
    items: [
      'Menu Transaksi dipakai untuk mencatat iuran, simpanan, dana masuk, pengeluaran, angsuran, dan verifikasi transfer.',
      'Gunakan keterangan transaksi yang jelas agar laporan mudah dibaca.',
      'Menu Tunggakan membaca data dari bulan mulai penagihan, jenis iuran aktif, nominal warga, dan riwayat pembayaran.',
      'Cek data iuran warga sebelum mulai mencatat pembayaran besar.',
    ],
  },
  {
    title: 'Simpan Pinjam',
    items: [
      'Aktifkan atau nonaktifkan modul Simpan Pinjam dari tab Simpan Pinjam.',
      'Admin fee pinjaman dapat diatur dalam persen dan nominal minimal.',
      'Approval 2 tahap membuat pinjaman harus disetujui admin lalu dicairkan bendahara.',
      'Syarat wajib menabung dapat dipakai jika komunitas hanya mengizinkan peminjam yang punya saldo tabungan.',
      'DANAWARGA hanya alat pencatatan. Keputusan pinjaman dan pengelolaan dana tetap tanggung jawab komunitas.',
    ],
  },
  {
    title: 'Menu Operasional',
    items: [
      'Arisan dipakai untuk membuat grup, peserta, pembayaran, dan kocokan arisan.',
      'Polling dipakai untuk pengambilan keputusan bersama warga.',
      'Broadcast dipakai untuk pengumuman penting dan notifikasi.',
      'Inventaris dipakai untuk mencatat aset komunitas dan listing barang warga.',
      'Keluarga dipakai untuk menghubungkan kepala keluarga dan anggota keluarga.',
      'Nomor Penting, Kata Warga, FAQ, pengumuman, dan banner membantu komunikasi komunitas.',
    ],
  },
];

export default function AdminSettingsGuide() {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div className="card" style={{ padding: 24 }}>
        <div style={{ fontSize: 11, fontWeight: 900, color: '#dc2626', textTransform: 'uppercase', letterSpacing: 1, marginBottom: 8 }}>
          Panduan Admin
        </div>
        <h3 style={{ fontSize: 22, fontWeight: 900, color: '#0f172a', margin: '0 0 8px' }}>
          Baca Ini Dulu, Biar Setting Tidak Bikin Pusing
        </h3>
        <p style={{ fontSize: 14, color: '#64748b', lineHeight: 1.7, margin: 0 }}>
          Panduan singkat untuk memahami urutan setup, fungsi menu, dan hal-hal yang perlu diperhatikan admin saat mengelola komunitas di DANAWARGA.
        </p>
        <div style={{ marginTop: 16, padding: '14px 16px', borderRadius: 16, background: '#f0f9ff', border: '1px solid #bae6fd', color: '#075985', fontSize: 13, lineHeight: 1.7, fontWeight: 600 }}>
          Beberapa fitur atau menu mungkin tidak sesuai dengan kebutuhan komunitas Anda. Silahkan lakukan penyesuaian atau cukup gunakan yang diperlukan. DANAWARGA dibuat fleksibel, bukan untuk membuat pengurus tambah sibuk.
        </div>
        <a href={TUTORIAL_PLAYLIST_URL} target="_blank" rel="noopener noreferrer" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, marginTop: 14, padding: '13px 16px', borderRadius: 14, background: '#dc2626', color: '#fff', fontSize: 14, fontWeight: 800, textDecoration: 'none' }}>
          <span aria-hidden="true">▶</span> Tonton video tutorial
        </a>
      </div>

      {guideSections.map(section => (
        <div key={section.title} className="card" style={{ padding: 20 }}>
          <h4 style={{ fontSize: 16, fontWeight: 900, color: '#0f172a', margin: '0 0 12px' }}>
            {section.title}
          </h4>
          <ul style={{ margin: 0, paddingLeft: 20, color: '#475569', fontSize: 13, lineHeight: 1.7 }}>
            {section.items.map(item => (
              <li key={item} style={{ marginBottom: 7 }}>
                {item}
              </li>
            ))}
          </ul>
        </div>
      ))}

      <div className="card" style={{ padding: 20, background: '#fffbeb', borderColor: '#fde68a' }}>
        <h4 style={{ fontSize: 15, fontWeight: 900, color: '#92400e', margin: '0 0 8px' }}>
          Catatan Penting
        </h4>
        <p style={{ fontSize: 13, color: '#92400e', lineHeight: 1.7, margin: 0 }}>
          Jangan langsung mengaktifkan semua fitur jika pengurus belum siap. Mulai dari Warga, Iuran, Transaksi, dan Laporan dulu. Fitur lain bisa menyusul setelah alur dasar komunitas sudah rapi.
        </p>
      </div>
    </div>
  );
}
