// Aturan permohonan surat: isian warga, isian awal dari Data Warga, status, dan nilai yang dicetak.
import { ditanyakan, nilaiOtomatis, semuaKolom, tanggalPanjang } from './template.js';

export const STATUS = {
  menunggu: { label: 'Menunggu diperiksa', kelas: 'tm-cek', ket: 'Permohonan sudah masuk. Pengurus akan memeriksanya.' },
  disetujui: { label: 'Sedang diproses', kelas: 'tm-cek', ket: 'Sudah disetujui. Surat sedang dicetak dan ditandatangani.' },
  siap: { label: 'Bisa diambil', kelas: 'tm-ok', ket: 'Surat sudah ditandatangani. Silakan diambil.' },
  ditolak: { label: 'Ditolak', kelas: 'tm-no', ket: 'Permohonan ini ditolak.' },
  batal: { label: 'Dibatalkan', kelas: '', ket: 'Permohonan ini dibatalkan pemohon.' },
};
// Permohonan yang dikembalikan untuk dibetulkan tetap berstatus menunggu, tetapi yang ditunggu pemohonnya.
export const statusSurat = (p, pengurus = false) => (p.status === 'menunggu' && p.perbaikan
  ? { label: pengurus ? 'Menunggu dibetulkan pemohon' : 'Perlu dibetulkan', kelas: pengurus ? '' : 'tm-no', ket: 'Ada isian yang perlu dibetulkan.' } : STATUS[p.status]);
export const STATUS_BUKU = { ...STATUS, disetujui: { label: 'Diproses', kelas: 'tm-cek' }, siap: { label: 'Selesai', kelas: 'tm-ok' }, ditolak: { label: 'Dibatalkan', kelas: 'tm-no' } };

const HARI = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
export const jadwalTampil = j => (!j ? '' : [
  j.tanggal && `${HARI[new Date(`${j.tanggal}T00:00:00Z`).getUTCDay()]}, ${tanggalPanjang(j.tanggal)}`, j.jam && `jam ${j.jam}`, j.tempat && `di ${j.tempat}`].filter(Boolean).join(', '));

// Nomor seperti tercetak di surat, tanpa kata "Nomor:". Isian di luar nomor dan identitas RT dikosongkan.
export const nomorLengkap = p => {
  const nilai = nilaiOtomatis(p.kop, { nomor: p.nomor, tanggal: p.tanggal });
  return String(p.pola || '').replace(/\{\{(\w+)\}\}/g, (_, id) => nilai[id] || '').replace(/^\s*(nomor|no)\s*[.:]*\s*/i, '').trim() || String(p.nomor).padStart(3, '0');
};
export const barisBuku = daftar => [['No', 'Tanggal', 'Nomor surat', 'Nama', 'Jenis surat', 'Keperluan', 'Status', 'Disetujui oleh'],
  ...daftar.map((p, i) => [i + 1, tanggalPanjang(p.tanggal), nomorLengkap(p), p.nama, p.jenis, p.keperluan, STATUS_BUKU[p.status].label, p.oleh || ''])];
export const labelKolom = (t, ids) => ids.map(id => isianSurat(t).find(k => k.id === id)?.label || semuaKolom(t).find(k => k.id === id)?.label).filter(Boolean);

export const nomorTampil = p => (p.nomor ? String(p.nomor).padStart(3, '0') : '');

// Isian yang ditanyakan. Daftar centang ditanyakan sebagai pilihan.
export const isianSurat = t => ditanyakan(t).map(k => {
  const centang = t.isi.find(b => b.jenis === 'pilihan' && b.kolom === k.id);
  return centang ? { ...k, jenis: 'pilihan', pilihan: centang.butir, label: /^Pilihan \d+$/.test(k.label) ? 'Pilih salah satu' : k.label } : k;
});

// '' bila sudah benar. Admin boleh membiarkan kosong; di surat menjadi titik-titik.
export const cekNilai = (t, nilai, wajib = true) => {
  for (const k of isianSurat(t)) {
    const v = String(nilai[k.id] || '').trim();
    if (!v && wajib) return `${k.label} belum diisi.`;
    if (v && (k.id === 'nik' || k.id === 'kk') && v.replace(/\D/g, '').length !== 16) return `${k.label} harus 16 angka. Sekarang ${v.replace(/\D/g, '').length} angka.`;
  }
  return '';
};

// Orang yang bisa dibuatkan surat, dari satu keluarga di Data Warga.
export const orangKeluarga = kel => (kel?.isi.orang || []).map(o => ({
  id: o.id, nama: o.nama, warga_id: o.warga_id || kel.warga_id || null, alamat: kel.isi.k.alamat || '',
  isi: { nama: o.nama, nik: o.n.nik, kk: kel.isi.k.kk, kelamin: o.n.kelamin, tanggal_lahir: o.n.lahir, agama: o.n.agama, pekerjaan: o.n.pekerjaan, status_kawin: o.n.kawin, alamat: kel.isi.k.alamat },
}));
export const orangWarga = (w, lahir = '') => ({ id: w.id, nama: w.nama || '', warga_id: w.id, alamat: w.alamat || '', isi: { nama: w.nama, tanggal_lahir: lahir, alamat: w.alamat } });

// Isian awal: dari surat sebelumnya orang yang sama, lalu Data Warga. Keperluan selalu ditanyakan lagi.
export const isianAwal = (t, orang, permohonan = []) => {
  const sama = (permohonan || []).find(p => p.nilai && ((orang.isi.nik && p.nilai.nik === orang.isi.nik) || (p.nilai.nama || '').trim().toLowerCase() === orang.nama.trim().toLowerCase()));
  const lama = { ...(orang.nama ? sama?.nilai : {}) };
  delete lama.keperluan;
  const semua = { kewarganegaraan: 'Indonesia', ...lama, ...Object.fromEntries(Object.entries(orang.isi).filter(([, v]) => v)) };
  return Object.fromEntries(isianSurat(t).map(k => [k.id, semua[k.id] || '']));
};

// Nilai siap cetak. Tanggal ditulis panjang; sebelum disetujui nomornya masih titik-titik.
export const nilaiCetak = (t, kop, nilai, { nomor = null, tanggal }) => ({
  ...Object.fromEntries(isianSurat(t).map(k => [k.id, k.jenis === 'tanggal' && /^\d{4}-\d\d-\d\d$/.test(nilai[k.id] || '') ? tanggalPanjang(nilai[k.id]) : nilai[k.id] || ''])),
  ...nilaiOtomatis(kop, { nomor: nomor || 0, tanggal }),
  ...(!nomor && { nomor_urut: '.......' }),
});
