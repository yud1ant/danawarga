// Template siap pakai. Yang dipilih admin disalin menjadi milik komunitasnya, jadi bebas diubah.
import { idBaru } from '../lelang.js';

const par = teks => ({ jenis: 'paragraf', teks });
const isian = (...baris) => ({ jenis: 'isian', baris: baris.map(([label, nilai]) => ({ label, nilai })) });
const DIRI = [['Nama', '{{nama}}'], ['NIK', '{{nik}}'], ['Tempat, tanggal lahir', '{{tempat_lahir}}, {{tanggal_lahir}}'], ['Jenis kelamin', '{{kelamin}}'], ['Agama', '{{agama}}'], ['Pekerjaan', '{{pekerjaan}}']];
const PEMBUKA = par('Yang bertanda tangan di bawah ini, Ketua RT {{rt}} RW {{rw}} Kelurahan {{kelurahan}} Kecamatan {{kecamatan}}, menerangkan bahwa:');
const PENUTUP = par('Demikian surat ini dibuat dengan sebenarnya untuk dipergunakan sebagaimana mestinya.');
const RT = { posisi: 'kanan', atas: '{{tempat_surat}}, {{tanggal_surat}}\nKetua RT {{rt}}', nama: '{{ketua_rt}}' };
const RW = { posisi: 'kiri', atas: 'Mengetahui,\nKetua RW {{rw}}', nama: '{{ketua_rw}}' };
const PEMOHON = { posisi: 'kiri', atas: 'Pemohon,', nama: '{{nama}}' };
const nomor = kode => `Nomor: {{nomor_urut}}/${kode}/RT.{{rt}}-RW.{{rw}}/{{bulan_romawi}}/{{tahun}}`;
const kolom = (id, label, contoh, jenis = 'teks', pilihan = []) => ({ id, label, contoh, jenis, pilihan });

export const SIAP_PAKAI = [
  {
    asal: 'pengantar', nama: 'Surat Pengantar', ket: 'Untuk KTP, KK, SKCK, nikah, dan keperluan lain', judul: 'SURAT PENGANTAR', nomor: nomor('SP'), kolom: [],
    isi: [PEMBUKA, isian(...DIRI, ['Status perkawinan', '{{status_kawin}}'], ['Nomor KK', '{{kk}}'], ['Alamat', '{{alamat}}'], ['Keperluan', '{{keperluan}}']),
      par('Orang tersebut di atas adalah benar warga kami yang bertempat tinggal di lingkungan RT {{rt}} RW {{rw}}.'), PENUTUP],
    ttd: [RW, RT],
  },
  {
    asal: 'domisili', nama: 'Surat Keterangan Domisili', ket: 'Untuk warga yang tinggal di alamat berbeda dari KTP', judul: 'SURAT KETERANGAN DOMISILI', nomor: nomor('SKD'),
    kolom: [kolom('x_domisili_alamat', 'Alamat tinggal sekarang', 'Jl. Melati No. 7'), kolom('x_domisili_sejak', 'Tinggal sejak', '1 Maret 2024', 'tanggal')],
    isi: [PEMBUKA, isian(...DIRI, ['Alamat sesuai KTP', '{{alamat}}']),
      par('Orang tersebut benar bertempat tinggal di {{x_domisili_alamat}}, RT {{rt}} RW {{rw}} Kelurahan {{kelurahan}}, sejak {{x_domisili_sejak}} sampai surat ini dibuat.'),
      par('Surat keterangan ini diberikan untuk keperluan: {{keperluan}}.'), PENUTUP],
    ttd: [RW, RT],
  },
  {
    asal: 'tidak_mampu', nama: 'Surat Keterangan Tidak Mampu', ket: 'Untuk beasiswa, pengobatan, atau bantuan', judul: 'SURAT KETERANGAN TIDAK MAMPU', nomor: nomor('SKTM'),
    kolom: [kolom('x_penghasilan', 'Penghasilan per bulan', '1.500.000', 'angka'), kolom('x_tanggungan', 'Jumlah tanggungan', '3', 'angka')],
    isi: [PEMBUKA, isian(...DIRI, ['Alamat', '{{alamat}}'], ['Penghasilan per bulan', 'Rp {{x_penghasilan}}'], ['Jumlah tanggungan', '{{x_tanggungan}} orang']),
      par('Sepengetahuan kami, keluarga tersebut tergolong keluarga tidak mampu. Surat keterangan ini diberikan untuk keperluan: {{keperluan}}.'), PENUTUP],
    ttd: [PEMOHON, RT, { ...RW, posisi: 'tengah' }],
  },
  {
    asal: 'usaha', nama: 'Surat Keterangan Usaha', ket: 'Untuk warga yang punya warung atau usaha kecil', judul: 'SURAT KETERANGAN USAHA', nomor: nomor('SKU'),
    kolom: [kolom('x_usaha_nama', 'Nama usaha', 'Warung Bu Budi'), kolom('x_usaha_jenis', 'Jenis usaha', 'Warung kelontong'), kolom('x_usaha_alamat', 'Alamat usaha', 'Jl. Melati No. 7'), kolom('x_usaha_sejak', 'Tahun mulai usaha', '2021', 'angka')],
    isi: [PEMBUKA, isian(...DIRI, ['Alamat', '{{alamat}}']), par('Orang tersebut benar memiliki usaha di lingkungan kami, yaitu:'),
      isian(['Nama usaha', '{{x_usaha_nama}}'], ['Jenis usaha', '{{x_usaha_jenis}}'], ['Alamat usaha', '{{x_usaha_alamat}}'], ['Berjalan sejak', 'tahun {{x_usaha_sejak}}']),
      par('Surat keterangan ini diberikan untuk keperluan: {{keperluan}}.'), PENUTUP],
    ttd: [RW, RT],
  },
  {
    asal: 'skck', nama: 'Surat Pengantar SKCK', ket: 'Untuk mengurus SKCK di kepolisian', judul: 'SURAT PENGANTAR SKCK', nomor: nomor('SP-SKCK'), kolom: [],
    isi: [PEMBUKA, isian(...DIRI, ['Alamat', '{{alamat}}']),
      par('Orang tersebut benar warga kami dan, sepanjang pengetahuan kami, berkelakuan baik di lingkungan RT {{rt}} RW {{rw}}.'),
      par('Surat pengantar ini diberikan untuk mengurus SKCK dengan keperluan: {{keperluan}}.'), PENUTUP],
    ttd: [RW, RT],
  },
  {
    asal: 'beasiswa', nama: 'Surat Pengantar Beasiswa', ket: 'Untuk pelajar atau mahasiswa', judul: 'SURAT PENGANTAR BEASISWA', nomor: nomor('SPB'),
    kolom: [kolom('x_sekolah', 'Sekolah atau kampus', 'SMA Negeri 1'), kolom('x_kelas', 'Kelas atau semester', 'Kelas XI'), kolom('x_orang_tua', 'Nama orang tua atau wali', 'Hasan')],
    isi: [PEMBUKA, isian(...DIRI.filter(x => x[0] !== 'Pekerjaan'), ['Sekolah atau kampus', '{{x_sekolah}}'], ['Kelas atau semester', '{{x_kelas}}'], ['Orang tua atau wali', '{{x_orang_tua}}'], ['Alamat', '{{alamat}}']),
      par('Orang tersebut benar warga kami dan surat ini diberikan sebagai pengantar untuk keperluan: {{keperluan}}.'), PENUTUP],
    ttd: [RW, RT],
  },
  {
    asal: 'pindah', nama: 'Surat Pengantar Pindah', ket: 'Untuk warga yang pindah alamat', judul: 'SURAT PENGANTAR PINDAH', nomor: nomor('SPP'),
    kolom: [kolom('x_pindah_ke', 'Alamat tujuan', 'Jl. Kenanga No. 3, Kota Malang'), kolom('x_pindah_tanggal', 'Tanggal pindah', '15 Januari 2027', 'tanggal'), kolom('x_pindah_alasan', 'Alasan pindah', 'Pekerjaan'), kolom('x_pindah_jumlah', 'Jumlah keluarga yang ikut', '3', 'angka')],
    isi: [PEMBUKA, isian(...DIRI, ['Nomor KK', '{{kk}}'], ['Alamat asal', '{{alamat}}']), par('Orang tersebut benar warga kami dan akan pindah dengan keterangan sebagai berikut:'),
      isian(['Alamat tujuan', '{{x_pindah_ke}}'], ['Tanggal pindah', '{{x_pindah_tanggal}}'], ['Alasan pindah', '{{x_pindah_alasan}}'], ['Keluarga yang ikut', '{{x_pindah_jumlah}} orang']), PENUTUP],
    ttd: [RW, RT],
  },
  {
    asal: 'kelahiran', nama: 'Surat Pengantar Kelahiran', ket: 'Untuk mengurus akta lahir anak', judul: 'SURAT PENGANTAR KELAHIRAN', nomor: nomor('SPKL'),
    kolom: [kolom('x_anak_nama', 'Nama anak', 'Citra Santoso'), kolom('x_anak_kelamin', 'Jenis kelamin anak', 'Perempuan', 'pilihan', ['Laki-laki', 'Perempuan']), kolom('x_anak_tempat', 'Tempat lahir anak', 'RSUD Kota'), kolom('x_anak_tanggal', 'Tanggal lahir anak', '2 Januari 2027', 'tanggal'), kolom('x_anak_ayah', 'Nama ayah', 'Budi Santoso'), kolom('x_anak_ibu', 'Nama ibu', 'Siti Aminah')],
    isi: [PEMBUKA, isian(['Nama pelapor', '{{nama}}'], ['NIK', '{{nik}}'], ['Alamat', '{{alamat}}']), par('Orang tersebut benar warga kami dan melaporkan kelahiran seorang anak:'),
      isian(['Nama anak', '{{x_anak_nama}}'], ['Jenis kelamin', '{{x_anak_kelamin}}'], ['Tempat, tanggal lahir', '{{x_anak_tempat}}, {{x_anak_tanggal}}'], ['Nama ayah', '{{x_anak_ayah}}'], ['Nama ibu', '{{x_anak_ibu}}']), PENUTUP],
    ttd: [RW, RT],
  },
  {
    asal: 'kematian', nama: 'Surat Pengantar Kematian', ket: 'Untuk mengurus akta kematian', judul: 'SURAT PENGANTAR KEMATIAN', nomor: nomor('SPKM'),
    kolom: [kolom('x_alm_nama', 'Nama almarhum atau almarhumah', 'Karto Wijaya'), kolom('x_alm_nik', 'NIK almarhum atau almarhumah', '3578000000000003'), kolom('x_alm_tanggal', 'Tanggal meninggal', '2 Januari 2027', 'tanggal'), kolom('x_alm_tempat', 'Tempat meninggal', 'Rumah'), kolom('x_alm_hubungan', 'Hubungan pelapor dengan yang meninggal', 'Anak')],
    isi: [PEMBUKA, isian(['Nama pelapor', '{{nama}}'], ['NIK', '{{nik}}'], ['Alamat', '{{alamat}}'], ['Hubungan', '{{x_alm_hubungan}}']), par('Orang tersebut benar warga kami dan melaporkan meninggalnya:'),
      isian(['Nama', '{{x_alm_nama}}'], ['NIK', '{{x_alm_nik}}'], ['Tanggal meninggal', '{{x_alm_tanggal}}'], ['Tempat meninggal', '{{x_alm_tempat}}']), PENUTUP],
    ttd: [RW, RT],
  },
];

const denganId = x => ({ id: idBaru(), ...x });
// Salinan baru untuk komunitas. `lama` = template yang sedang dikembalikan ke awal: id dan statusnya tetap.
// Isi awal setiap komunitas: semua template sudah ada dan aktif. Id-nya tetap supaya sama setiap kali dimuat.
export const daftarAwal = () => SIAP_PAKAI.map(s => dariSiapPakai(s.asal, { id: s.asal }));

export const dariSiapPakai = (asal, lama) => {
  const s = SIAP_PAKAI.find(x => x.asal === asal);
  if (!s) return null;
  return { id: lama?.id || idBaru(), asal, aktif: lama?.aktif ?? true, nama: s.nama, judul: s.judul, nomor: s.nomor, catatan: '', kolom: s.kolom.map(x => ({ ...x, pilihan: [...x.pilihan] })),
    isi: s.isi.map(b => denganId({ ...b, ...(b.baris && { baris: b.baris.map(denganId) }) })), ttd: s.ttd.map(denganId) };
};
