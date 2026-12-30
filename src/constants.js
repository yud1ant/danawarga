import { bulanIniStr } from './utils';

// ── Brand (HARDCODE - jangan diubah) ──────────────────────────
export const BRAND_NAME = 'DANAWARGA';
export const BRAND_DOMAIN = 'danawarga.id';
export const BRAND_TAGLINE = 'Aplikasi Keuangan Komunitas Digital';
export const BRAND_COLOR = '#dc2626';
export const BRAND_COPYRIGHT = '© 2026 DANAWARGA';

// ── Logo SVG inline ───────────────────────────────────────────
export const LOGO_SRC = 'data:image/webp;base64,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';

// ── Default data ───────────────────────────────────────────────
export const DEFAULT_JENIS_IURAN = [
  {
    id: 'IURAN_UTAMA',
    nama: 'Iuran Utama',
    fund_id: 'DANA_UTAMA',
    warna: '#dc2626',
    masuk_cadangan: true,
    bisa_dipinjam: true,
    nominal_default: 0,
    berlaku_kk: true,
    berlaku_anggota: false,
  },
];

export const INIT_SETTINGS = {
  nama_komunitas: 'DANAWARGA',
  nama_rt: '',
  kota_komunitas: '',
  ketua_komunitas: '',
  bendahara_komunitas: '',
  tanda_tangan_qr_aktif: true,
  jenis_komunitas: 'RT/RW',
  sebutan_anggota: 'Warga',
  sebutan_koordinator: 'Koordinator',
  cadangan_persen: 30,
  gunakan_koordinator: true,
  jumlah_koordinator: 5,
  koordinator_list: [
    { id: '1', nama: 'Koordinator 1' },
    { id: '2', nama: 'Koordinator 2' },
    { id: '3', nama: 'Koordinator 3' },
    { id: '4', nama: 'Koordinator 4' },
    { id: '5', nama: 'Koordinator 5' },
  ],
  admin_fee_aktif: false,
  admin_fee_persen: 2,
  admin_fee_minimal: 0,
  sp_aktif: false,
  ll_aktif: false,
  arisan_aktif: false,
  approval_2tahap: false,
  iuran_mulai: bulanIniStr(),
  jenis_iuran: DEFAULT_JENIS_IURAN,
  jenis_pengeluaran: [],
  faq: [
    { q: 'Apa itu DANAWARGA?', a: 'DANAWARGA adalah sistem keuangan komunitas yang mengelola berbagai jenis iuran dan Dana Simpan Pinjam secara transparan dan akuntabel.' },
    { q: 'Bagaimana cara mengajukan pinjaman?', a: 'Login sebagai warga, buka menu Pinjaman, klik tombol Ajukan Pinjaman, isi formulir lengkap termasuk tujuan, nominal, dan komitmen pelunasan.' },
    { q: 'Berapa lama proses persetujuan pinjaman?', a: 'Pengajuan pinjaman akan diproses oleh admin. Anda akan dapat melihat status pengajuan di menu Pinjaman.' },
    { q: 'Bagaimana cara membayar angsuran?', a: 'Pembayaran angsuran dilakukan melalui admin. Admin akan menginput pembayaran di sistem setelah menerima uang.' },
    { q: 'Bagaimana cara menyimpan uang?', a: 'Simpanan diinput oleh admin setelah warga menyerahkan uang. Warga dapat memantau saldo di menu Simpanan.' },
  ],
  about_app: 'DANAWARGA adalah sistem keuangan komunitas yang dirancang untuk mengelola berbagai jenis dana dan iuran secara transparan, akuntabel, dan mudah digunakan.',
  birthday_template: 'Selamat ulang tahun untuk {nama} - tanggal {tanggal}. Semoga sehat, berkah, dan selalu guyub bersama warga.',
  qris_image: '',
  rek_aktif: false,
  rek_bank: '',
  rek_nomor: '',
  rek_nama: '',
  syarat_pinjaman_menabung: false,
  pinjaman_min_saldo: 0,
  pinjaman_max_cicilan: 12,
  pinjaman_batas_cash: 500000,
  pinjaman_boleh_aktif_ganda: true,
  kunci_pinjaman_telat: false,
  kunci_pinjaman_telat_batas: 2,
  sk_pinjaman: 'Saya menyetujui bahwa pinjaman ini akan dikembalikan sesuai komitmen yang telah disepakati dan tunduk pada aturan DANAWARGA.',
  sk_penabung: 'Program simpanan ini terbuka untuk seluruh warga. Dengan mendaftar sebagai penabung, Anda dapat menyimpan uang secara aman dan terkelola.',
  slideshow_images: [],
  pengumuman: [],
  badge_defs: [],
  // SHU & Interest System
  shu_aktif: false,
  shu_split_penabung: 60,
  shu_split_peminjam: 30,
  shu_split_pengurus: 10,
  loan_interest_mode: 'admin', // 'admin', 'flat', 'anuitas'
  loan_interest_rate: 0,
};

// ── Pill status classes ────────────────────────────────────────
export const PILL_CLS = {
  PENDING: 'pill pill-yellow',
  MENUNGGU_BENDAHARA: 'pill pill-yellow',
  DISETUJUI: 'pill pill-blue',
  AKTIF: 'pill pill-blue',
  LUNAS: 'pill pill-green',
  TERLAMBAT: 'pill pill-red',
  DITOLAK: 'pill pill-gray',
  DRAFT: 'pill pill-gray',
  APPROVED: 'pill pill-green',
  MENUNGGU_KONFIRMASI: 'pill pill-yellow',
};

// ── Tujuan pinjaman ────────────────────────────────────────────
export const TUJUAN_PINJAMAN = [
  'Kebutuhan rumah tangga', 'Pendidikan', 'Kesehatan', 'Usaha', 'Lainnya',
];

// ── Jenis komunitas options ────────────────────────────────────
// Kartu pilihan saat mendaftar. `id` = nilai yang tersimpan (tidak berubah), `nama` = tulisannya.
export const JENIS_KOMUNITAS_KARTU = [
  { id: 'RT/RW', nama: 'RT/RW/Perumahan', ikon: '🏘️' },
  { id: 'Masjid', nama: 'Masjid / Mushola', ikon: '🕌' },
  { id: 'Arisan', nama: 'Arisan', ikon: '🔄' },
  { id: 'Lainnya', nama: 'Lainnya', ikon: '👥' },
];
// Pilihan di Setting. Jenis lama yang tidak ditawarkan lagi (mis. Koperasi) tetap muncul di komunitasnya.
export const opsiJenisKomunitas = tersimpan => {
  const opsi = JENIS_KOMUNITAS_KARTU.map(({ id, nama }) => ({ id, nama }));
  return !tersimpan || opsi.some(o => o.id === tersimpan) ? opsi : [...opsi, { id: tersimpan, nama: tersimpan }];
};
export const SEBUTAN_ANGGOTA_OPTS = ['Warga', 'Anggota', 'Jamaah', 'Nasabah'];
export const SEBUTAN_KOORDINATOR_OPTS = ['Koordinator', 'Ketua Blok', 'PIC Wilayah'];
