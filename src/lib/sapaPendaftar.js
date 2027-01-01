// Nomor WhatsApp pendaftar dan "Bingung di langkah ini?" (SQL 71). Tidak menyentuh saldo.
// Diuji: scripts/test-sapa-pendaftar.mjs dan scripts/test-sapa-pendaftar-71.mjs.
import { nomorWa } from './daftarWarga.js';

const HARI = 86400000;

// { wa } siap disimpan ('' bila dikosongkan), atau { salah } bila diisi tetapi bukan nomor HP.
export const periksaWa = (teks) => {
  const isi = String(teks || '').trim();
  if (!isi) return { wa: '' };
  const wa = nomorWa({ hp2: isi });
  return wa ? { wa } : { wa: '', salah: 'Nomor WhatsApp belum benar. Perbaiki, atau kosongkan saja.' };
};

const kirim = async (fungsi, isi) => {
  try {
    const { supabase, isSupabaseConfigured } = await import('./supabase.js');
    if (!isSupabaseConfigured()) return false;
    const { data, error } = await supabase.rpc(fungsi, isi);
    return !error && data?.ok === true;
  } catch { return false; }
};
// Dikirim sesudah komunitasnya jadi. Gagal di sini tidak pernah membatalkan pendaftaran.
export const simpanKontakPendaftar = (tenantId, wa) => (tenantId && wa ? kirim('dw_kontak_pendaftar', { p_tenant: tenantId, p_wa: wa }) : Promise.resolve(false));
export const catatBingung = (tenantId, langkah, alasan = '') => kirim('dw_bingung_mulai', { p_tenant: tenantId, p_langkah: langkah, p_alasan: alasan });

// Penjelasan per langkah kartu Mulai. Langkah yang tidak ada di sini tidak punya tautan "Bingung".
const VIDEO = { daftar: 'zGJ2xs8PVac', pindah: 'iAoswXc8ClY', warga: '11G8Kszyrm8', catat: 'sD8k7cFdD4Q' };
export const penjelasanLangkah = (langkah, { lama = false } = {}) => ({
  asal: {
    judul: 'Pilih yang mana?',
    isi: ['Kasnya baru dibuat dan belum ada uangnya: pilih Mulai dari nol.', 'Sudah ada uang kas atau catatan di buku, Excel, atau aplikasi lain: pilih Lanjut dari catatan lama. Catatan lamanya tidak perlu diketik ulang.'],
    video: VIDEO.pindah,
  },
  iuran: {
    judul: 'Iuran bulanan itu apa?',
    isi: ['Uang yang dibayar tiap bulan dengan jumlah tetap. Contoh: iuran sampah Rp20.000 per bulan.', 'Kalau kasnya hanya dari sumbangan atau kegiatan, pilih Tidak ada iuran. Bisa dinyalakan nanti.'],
    video: VIDEO.daftar,
  },
  kas: lama ? {
    judul: 'Saldo akhir itu apa?',
    isi: ['Sisa uang di baris terakhir buku kas. Contoh: tertulis Rp2.500.000, isi 2.500.000.', 'Kalau uangnya dipisah, misalnya kas RT dan kas sosial, isi satu per satu.'],
    video: VIDEO.pindah,
  } : {
    judul: 'Uang kas mana yang diisi?',
    isi: ['Uang milik bersama yang ada sekarang, baik yang dipegang tunai maupun di rekening.', 'Contoh: tunai Rp500.000 dan di rekening Rp1.000.000, berarti jumlahnya Rp1.500.000.'],
    video: VIDEO.pindah,
  },
  ajak: {
    judul: 'Apakah warga harus memasang aplikasi?',
    isi: ['Tidak harus. Salin link undangan, lalu tempel di grup WhatsApp. Yang mau ikut tinggal menekan link itu dan mendaftar sendiri.', 'Yang tidak memakai aplikasi cukup diketik namanya lewat Atau tempel daftar nama.'],
    video: VIDEO.warga,
  },
  catat: {
    judul: 'Apa yang dicatat pertama?',
    isi: ['Uang yang baru diterima. Contoh: Pak Budi membayar iuran Rp20.000. Tekan Catat, pilih jenisnya, lalu isi jumlahnya.', 'Uang yang sudah ada sebelum memakai DANAWARGA tidak perlu dicatat lagi di sini.'],
    video: VIDEO.catat,
  },
}[langkah] || null);

export const ALASAN_BINGUNG = [['istilah', 'Istilahnya'], ['isi', 'Tidak tahu harus isi apa'], ['coba', 'Saya cuma mencoba']];

// ── Superadmin ──
export const LANGKAH_MULAI = { asal: 'Sudah punya catatan kas?', iuran: 'Iuran bulanan', kas: 'Isi saldo atau uang kas', ajak: 'Undang warga', catat: 'Mulai catat kas' };
export const JAWABAN_SAPA = [['belum_dibalas', 'Belum dibalas'], ['coba', 'Coba-coba'], ['bingung', 'Bingung'], ['fitur', 'Fitur kurang'], ['rapat', 'Tunggu rapat']];

// Punya nomor, daftar 1-14 hari lalu, masih hanya admin, dan belum disapa.
export const perluDisapa = (t, kini = Date.now()) => {
  const umur = (kini - Date.parse(t?.created_at || '')) / HARI;
  return !!t?.kontak?.wa && !t.kontak.disapa_at && !t.nonaktif && Number(t.warga_aktif || 0) <= 1 && umur >= 1 && umur <= 14;
};

export const pesanSapa = (t) => `Halo Pak/Bu ${String(t?.admin_nama || '').trim()}`.trim()
  + `, saya dari DANAWARGA. Terima kasih sudah mendaftarkan *${t?.nama || 'komunitasnya'}*.\n\n`
  + 'Boleh tahu, apakah ada bagian yang membingungkan, atau masih mencoba-coba dulu? Jawabannya membantu kami memperbaiki aplikasi.';

// Bingung = memilih "Istilahnya" atau "Tidak tahu harus isi apa". Yang paling banyak di atas.
export const rekapBingung = (baris) => (baris || []).filter(b => LANGKAH_MULAI[b.langkah]).map(b => ({
  langkah: b.langkah, nama: LANGKAH_MULAI[b.langkah], dibuka: Number(b.dibuka) || 0, istilah: Number(b.istilah) || 0, isi: Number(b.isi) || 0, coba: Number(b.coba) || 0,
  bingung: (Number(b.istilah) || 0) + (Number(b.isi) || 0),
})).sort((a, b) => b.bingung - a.bingung || b.dibuka - a.dibuka);
