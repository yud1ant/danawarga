// Tamu menginap (SQL 50). Semua lewat fungsi server; tabelnya tidak bisa dibaca langsung.
// Tidak menyentuh saldo atau transaksi.
import { panggil } from './linkBukti';
import { fmtDate } from '../utils';

export const HUBUNGAN = ['Orang tua', 'Anak', 'Saudara', 'Teman', 'Rekan kerja', 'Lainnya'];
export const BATAS_LAMA = 7; // lebih dari ini diberi tanda di daftar

export const HIMBAUAN_BAWAAN = [
  'Menjaga ketertiban, kesopanan, dan menghormati warga sekitar.',
  'Tidak membuat kebisingan, terutama pukul 22.00 sampai 05.00.',
  'Dilarang membawa, memakai, atau mengedarkan narkoba dan minuman keras.',
  'Dilarang berjudi, berbuat asusila, dan melakukan perbuatan lain yang melanggar hukum.',
  'Dilarang membawa senjata, petasan, atau bahan berbahaya.',
  'Kunci kendaraan, jaga barang bawaan, dan parkir tanpa menutup jalan warga.',
  'Buang sampah pada tempatnya dan jaga kebersihan lingkungan.',
  'Segera beri tahu tuan rumah atau pengurus bila ada kejadian darurat atau hal yang mencurigakan.',
  'Lapor lagi bila menginap lebih lama atau ada tamu tambahan.',
];
// Satu baris = satu butir. Nomor atau tanda daftar yang diketik admin dibuang supaya tidak dobel.
export const daftarHimbauan = (teks) => {
  const butir = String(teks || '').split('\n').map(b => b.replace(/^\s*(?:[-•*]|\d{1,2}[.)])\s+/, '').trim()).filter(Boolean);
  return butir.length ? butir : HIMBAUAN_BAWAAN;
};
// Yang disimpan di pengaturan: kosong bila sama dengan bawaan.
export const himbauanUntukSimpan = (teks) => {
  const rapi = String(teks || '').trim();
  return rapi && rapi !== HIMBAUAN_BAWAAN.join('\n') ? rapi : null;
};

export const waktu = (iso) => {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '-' : d.toLocaleString('id-ID', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
};

export const urlTamu = (kode) => (kode ? `https://danawarga.id/tamu/${kode}` : '');
export const kodeSah = (kode) => /^[0-9a-f]{20}$/.test(String(kode || ''));
export const teksLinkTamu = ({ kode, tuanRumah, komunitas, sampai }) => [
  `Halo, mohon isi data tamu yang akan menginap di rumah ${tuanRumah}${komunitas ? ` (${komunitas})` : ''}:`,
  urlTamu(kode),
  '',
  `Cukup satu orang yang mengisi untuk satu rombongan. Link hanya bisa diisi sekali${sampai ? `, paling lambat ${waktu(sampai)}` : ''}.`,
].join('\n');

export const lamaMenginap = (t) => Math.round((Date.parse(t.pulang) - Date.parse(t.datang)) / 864e5);
export const teksTanggal = (t) => {
  const malam = lamaMenginap(t);
  return `${fmtDate(t.datang)}${malam ? ` sampai ${fmtDate(t.pulang)} (${malam} malam)` : ''}`;
};
export const jumlahDewasa = (t) => 1 + (t.tamu_lain || []).length;
export const jumlahOrang = (t) => jumlahDewasa(t) + Number(t.anak || 0);

export const kelompokTamu = (t, hariIni) => {
  if (t.status === 'link') return 'link';
  return t.status === 'ditolak' || t.sudah_pulang || t.pulang < hariIni ? 'riwayat' : 'menginap';
};
export const perluDicek = (t, hariIni) => t.status === 'menunggu' && kelompokTamu(t, hariIni) === 'menginap';

// Rekap jumlah saja, menurut bulan kedatangan. Yang ditolak tidak dihitung.
export const rekapBulan = (daftar, bulan) => (daftar || [])
  .filter(t => t.status !== 'link' && t.status !== 'ditolak' && String(t.datang || '').startsWith(bulan))
  .reduce((r, t) => ({ laporan: r.laporan + 1, dewasa: r.dewasa + jumlahDewasa(t), anak: r.anak + Number(t.anak || 0) }), { laporan: 0, dewasa: 0, anak: 0 });

// Pemeriksaan ringan di HP; server memeriksa ulang semuanya.
export const periksaIsian = (isi) => {
  if (isi.nama.trim().length < 2) return 'Nama tamu utama wajib diisi.';
  if (isi.tamu_lain.some(n => n.trim().length < 2)) return 'Nama setiap tamu dewasa wajib diisi.';
  if (isi.asal.trim().length < 2) return 'Asal kota wajib diisi.';
  if (!isi.hubungan) return 'Pilih hubungan dengan tuan rumah.';
  if (!isi.datang || !isi.pulang) return 'Tanggal datang dan pulang wajib diisi.';
  if (isi.pulang < isi.datang) return 'Tanggal pulang tidak boleh sebelum tanggal datang.';
  return '';
};

const PESAN_KONEKSI = 'Belum tersambung ke server. Periksa sinyal, lalu coba lagi.';
const pesanGalat = (error) => {
  if (error?.code === '42501') return 'HP ini perlu konfirmasi password dulu. Tutup lalu buka lagi aplikasinya, masukkan password, kemudian ulangi.';
  if (error?.code === 'PGRST202') return 'Fitur tamu belum siap di server.';
  return PESAN_KONEKSI;
};
// Tidak pernah melempar: selalu { ok, galat? } supaya pemanggil cukup membaca hasilnya.
const minta = async (fungsi, isi) => {
  try {
    return (await panggil(fungsi, isi)) || { ok: false, galat: PESAN_KONEKSI, putus: true };
  } catch (error) {
    console.warn('[Tamu]', fungsi, error?.message || error);
    return { ok: false, galat: pesanGalat(error), putus: true };
  }
};

export const muatDaftarTamu = (tenantId) => minta('dw_tamu_daftar', { p_tenant_id: tenantId });
export const simpanTamu = ({ tenantId, wargaId, isi, id = null }) => minta('dw_tamu_simpan', { p_tenant_id: tenantId, p_warga_id: wargaId, p_isi: isi, p_id: id });
export const buatLinkTamu = ({ tenantId, wargaId }) => minta('dw_tamu_link', { p_tenant_id: tenantId, p_warga_id: wargaId });
export const aksiTamu = ({ tenantId, id, aksi }) => minta('dw_tamu_aksi', { p_tenant_id: tenantId, p_id: id, p_aksi: aksi });
export const bukaFormTamu = async (kode) => (kodeSah(kode) ? minta('dw_tamu_form', { p_kode: kode }) : { ada: false, alasan: 'tidak_ada' });
export const kirimFormTamu = (kode, isi) => minta('dw_tamu_isi', { p_kode: kode, p_isi: isi });
