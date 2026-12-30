// Aturan template surat RT: kolom, penyisipan, pemeriksaan, dan nomor. Tanpa jaringan dan tanpa penyimpanan.
// Di dalam teks, tempat yang diisi aplikasi ditulis {{id}}. Di layar edit tampil sebagai [Nama kolom].
import { idBaru } from '../lelang.js';
import { tanpaJenis } from '../namaKota.js';

const k = (id, label, contoh, jenis = 'teks', pilihan = []) => ({ id, label, contoh, jenis, pilihan });
// Diisi aplikasi: nomor, tanggal, dan identitas RT.
export const OTOMATIS = [
  k('nomor_urut', 'Nomor urut', '012'), k('bulan_romawi', 'Bulan romawi', 'XII'), k('bulan_angka', 'Bulan angka', '12'), k('tahun', 'Tahun', '2026'),
  k('tanggal_surat', 'Tanggal surat', '30 Desember 2026'), k('tempat_surat', 'Tempat surat', ''),
  k('rt', 'RT', '01'), k('rw', 'RW', '01'), k('kelurahan', 'Kelurahan', ''), k('kecamatan', 'Kecamatan', ''), k('kota', 'Kota', ''),
  k('ketua_rt', 'Ketua RT', ''), k('ketua_rw', 'Ketua RW', ''),
];
// Diambil dari Data Warga bila ada, selain itu ditanyakan ke warga.
export const DATA_DIRI = [
  k('nama', 'Nama', 'BUDI SANTOSO'), k('nik', 'NIK', '3578000000000001'), k('kk', 'Nomor KK', '3578000000000002'),
  k('tempat_lahir', 'Tempat lahir', 'Surabaya'), k('tanggal_lahir', 'Tanggal lahir', '12 Mei 1985', 'tanggal'),
  k('kelamin', 'Jenis kelamin', 'Laki-laki', 'pilihan', ['Laki-laki', 'Perempuan']), k('agama', 'Agama', 'Islam'),
  k('pekerjaan', 'Pekerjaan', 'Karyawan swasta'), k('status_kawin', 'Status perkawinan', 'Kawin'), k('kewarganegaraan', 'Kewarganegaraan', 'Indonesia'),
  k('alamat', 'Alamat', 'Jl. Melati No. 7'), k('keperluan', 'Keperluan', 'Pengurusan SKCK'),
];
export const JENIS_KOLOM = [['teks', 'Teks'], ['angka', 'Angka'], ['tanggal', 'Tanggal'], ['pilihan', 'Pilihan']];
const TETAP = [...OTOMATIS, ...DATA_DIRI];
const CONTOH_JENIS = { teks: 'Contoh isian', angka: '10', tanggal: '1 Januari 2026' };

export const semuaKolom = t => [...TETAP, ...(t?.kolom || [])];
export const kolomBaru = (label, jenis = 'teks', pilihan = []) => ({ id: `x_${idBaru().replace(/-/g, '').slice(0, 12)}`, label: rapikanLabel(label), jenis, pilihan });
export const rapikanLabel = s => String(s || '').replace(/[[\]{}]/g, '').replace(/\s+/g, ' ').trim().slice(0, 60);
export const labelDipakai = (t, label, kecuali = '') => semuaKolom(t).some(x => x.id !== kecuali && x.label.toLowerCase() === rapikanLabel(label).toLowerCase());

export const keLayar = (teks, t) => String(teks || '').replace(/\{\{(\w+)\}\}/g, (_, id) => `[${semuaKolom(t).find(x => x.id === id)?.label || id}]`);
export const dariLayar = (teks, t) => String(teks || '').replace(/\[([^[\]\n]{1,60})\]/g, (utuh, label) => {
  const ada = semuaKolom(t).find(x => x.label.toLowerCase() === label.trim().toLowerCase());
  return ada ? `{{${ada.id}}}` : utuh;
});

// Semua potongan teks yang bisa diedit, untuk pemeriksaan dan mencari kolom yang dipakai.
export const teksTemplate = t => [t.nomor, ...t.isi.flatMap(b => [b.teks, ...(b.baris || []).flatMap(x => [x.label, x.nilai]), ...(b.butir || [])]),
  ...t.ttd.flatMap(x => [x.atas, x.nama]), t.catatan].filter(Boolean);
export const kolomDipakai = t => {
  const id = new Set(teksTemplate(t).flatMap(s => [...s.matchAll(/\{\{(\w+)\}\}/g)].map(m => m[1])));
  t.isi.forEach(b => { if (b.jenis === 'pilihan') id.add(b.kolom); });
  return semuaKolom(t).filter(x => id.has(x.id));
};
// Yang ditanyakan ke warga saat mengajukan.
export const ditanyakan = t => kolomDipakai(t).filter(x => !OTOMATIS.some(o => o.id === x.id));

// galat = tidak bisa disimpan; ingat = boleh disimpan, tetapi sebaiknya dilihat lagi.
export const periksaTemplate = t => {
  const galat = [], ingat = [];
  if (!t.nama.trim()) galat.push('Isi nama jenis suratnya.');
  if (!t.judul.trim()) galat.push('Isi judul suratnya.');
  if (!t.isi.length) galat.push('Isi surat masih kosong.');
  t.isi.forEach(b => {
    if (b.jenis === 'pilihan' && b.butir.filter(x => x.trim()).length < 2) galat.push('Daftar centang perlu minimal dua pilihan.');
  });
  const semua = teksTemplate(t);
  if (!/\{\{nomor_urut\}\}/.test(t.nomor)) ingat.push('Nomor surat belum memakai [Nomor urut], jadi nomornya tidak bertambah sendiri.');
  if (semua.some(s => /(\.{4,}|…{2,}|_{4,})/.test(s))) ingat.push('Masih ada titik-titik. Ganti dengan isian supaya terisi sendiri.');
  const asing = [...new Set(semua.flatMap(s => [...s.matchAll(/\[([^[\]\n]{1,60})\]/g)].map(m => m[0])))];
  if (asing.length) ingat.push(`Tidak dikenal: ${asing.join(', ')}. Tulisan itu akan tercetak apa adanya.`);
  if (!ditanyakan(t).some(x => x.id === 'nama')) ingat.push('Surat ini belum memuat [Nama] warga.');
  if (!t.ttd.length) ingat.push('Belum ada tempat tanda tangan.');
  return { galat, ingat };
};
// Dipanggil sebelum menyimpan: kolom buatan yang tidak dipakai lagi dibuang supaya warga tidak ditanya percuma.
export const rapikanTemplate = t => {
  const pakai = new Set(kolomDipakai(t).map(x => x.id));
  return { ...t, nama: t.nama.trim(), judul: t.judul.trim(), kolom: t.kolom.filter(x => pakai.has(x.id)),
    isi: t.isi.map(b => (b.jenis === 'pilihan' ? { ...b, butir: b.butir.map(x => x.trim()).filter(Boolean) } : b)) };
};

const ROMAWI = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'];
const BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
export const tanggalPanjang = iso => { const [y, m, d] = iso.split('-').map(Number); return `${d} ${BULAN[m - 1]} ${y}`; };

export const KOP_KOSONG = {
  rt: '', rw: '', kelurahan: '', kecamatan: '', kota: '', ketua_rt: '', ketua_rw: '', logo: '',
  wakil_nama: '', wakil_jabatan: 'Sekretaris', atas_nama: false, // yang mewakili ketua RT bila berhalangan
  baris: [
    { teks: 'RUKUN TETANGGA {{rt}} RUKUN WARGA {{rw}}', tebal: true },
    { teks: 'KELURAHAN {{kelurahan}} KECAMATAN {{kecamatan}}', tebal: true },
    { teks: '{{kota}}', tebal: true },
  ],
  nomor: { awal: 1, per: 'semua', ulang: 'tahun' },
};
export const kopTerisi = kop => Boolean(kop && kop.rt.trim() && kop.kelurahan.trim() && kop.kecamatan.trim() && kop.kota.trim());
// Tebakan awal dari pengaturan komunitas; admin tetap memeriksanya.
export const kopAwal = settings => {
  const nama = settings?.nama_komunitas || '';
  const angka = jenis => nama.match(new RegExp(`\\b${jenis}\\.?\\s*0*(\\d{1,3})\\b`, 'i'))?.[1]?.padStart(2, '0') || '';
  return { ...KOP_KOSONG, rt: angka('RT'), rw: angka('RW'), kota: settings?.kota_komunitas || '', ketua_rt: settings?.ketua_komunitas || '' };
};
// Tulisan kop dari foto surat; identitas yang sudah diketahui dari pengaturan komunitas tidak ditimpa.
export const kopDariFoto = (kop, foto) => ({ ...kop, ...Object.fromEntries(['rt', 'rw', 'kelurahan', 'kecamatan', 'kota', 'ketua_rt'].filter(k => !kop[k]?.trim() && foto[k]).map(k => [k, foto[k]])),
  ...(foto.baris.length && { baris: foto.baris }) });

// Nilai yang diisi aplikasi untuk satu surat.
export const nilaiOtomatis = (kop, { nomor, tanggal }) => {
  const [y, m] = tanggal.split('-');
  return { nomor_urut: String(nomor).padStart(3, '0'), bulan_romawi: ROMAWI[Number(m) - 1], bulan_angka: m, tahun: y, tanggal_surat: tanggalPanjang(tanggal),
    tempat_surat: tanpaJenis(kop.kota), rt: kop.rt, rw: kop.rw, kelurahan: kop.kelurahan, kecamatan: kop.kecamatan, kota: kop.kota, ketua_rt: kop.ketua_rt, ketua_rw: kop.ketua_rw };
};
// Data karangan untuk pratinjau.
export const nilaiContoh = (t, kop, tanggal) => ({
  ...Object.fromEntries([...DATA_DIRI, ...t.kolom].map(x => [x.id, x.contoh || (x.jenis === 'pilihan' ? x.pilihan[0] : CONTOH_JENIS[x.jenis]) || ''])),
  ...Object.fromEntries(t.isi.filter(b => b.jenis === 'pilihan').map(b => [b.kolom, b.butir[0]])),
  ...nilaiOtomatis(kop, { nomor: kop.nomor.awal || 1, tanggal }),
});

export const templateKosong = () => ({ id: idBaru(), asal: 'kosong', aktif: true, nama: '', judul: 'SURAT KETERANGAN', nomor: 'Nomor: {{nomor_urut}}/RT.{{rt}}/{{bulan_romawi}}/{{tahun}}',
  isi: [{ id: idBaru(), jenis: 'paragraf', teks: '' }], ttd: [{ id: idBaru(), posisi: 'kanan', atas: '{{tempat_surat}}, {{tanggal_surat}}\nKetua RT {{rt}}', nama: '{{ketua_rt}}' }], catatan: '', kolom: [] });
