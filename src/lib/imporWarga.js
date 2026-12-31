// Mengubah berkas Excel (atau CSV lama) menjadi baris warga untuk pratinjau impor. Tidak menyimpan apa pun.
import { adalahExcelLama, adalahXlsx, bacaExcel } from './bacaExcel.js';

export const JUDUL_KOLOM = ['Nama', 'Username', 'No HP', 'Alamat', 'Tanggal lahir', 'Koordinator', 'Password awal'];
export const BARIS_CONTOH = [
  ['Budi Sudarsono', 'budi_sudarsono', '081234567890', 'Jl. Mawar No. 1', '1980-05-07', '', ''],
  ['Siti Aminah', 'siti_aminah', '081234567891', 'Jl. Mawar No. 2', '1984-08-12', '', ''],
];

// Urutan = prioritas. Kolom nik dan hp dipakai sebagai username oleh berkas lama.
const KOLOM = {
  nama: ['nama', 'nama_warga', 'nama_lengkap', 'nama_anggota'],
  username: ['username', 'user_name', 'nik', 'hp'],
  no_hp: ['no_hp', 'hp2', 'nomor_hp', 'no_wa', 'nomor_wa', 'no_whatsapp', 'no_telepon', 'nomor_telepon', 'no_telp'],
  alamat: ['alamat'],
  tanggal_lahir: ['tanggal_lahir', 'tgl_lahir'],
  dawis: ['koordinator', 'dawis'],
  password_default: ['password_default', 'password_awal'],
  lunas: ['lunas_sampai', 'iuran_lunas_sampai', 'lunas_sampai_bulan'],
};

const bersih = v => String(v ?? '').replace(/^\uFEFF/, '').trim().replace(/^['"]|['"]$/g, '').trim();
const judul = v => bersih(v).toLowerCase().replace(/\(.*?\)/g, '').replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '');

// Excel membuang angka 0 di depan nomor HP yang diketik sebagai angka. NIK 16 angka sudah dibulatkan Excel, jadi tidak dipakai.
const nomor = v => {
  if (typeof v !== 'number') return bersih(v);
  if (Math.abs(v) >= 1e15) return '';
  return String(v).replace(/^8\d{8,11}$/, '0$&');
};
const duaAngka = n => String(n).padStart(2, '0');
const tanggal = (v, sejak1904) => {
  if (typeof v === 'number') {
    if (v < 1 || v > 80000) return String(v);
    return new Date((Math.floor(v) + (sejak1904 ? 1462 : 0) - 25569) * 86400000).toISOString().slice(0, 10);
  }
  const m = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/.exec(bersih(v));
  return m && +m[1] >= 1 && +m[1] <= 31 && +m[2] >= 1 && +m[2] <= 12 ? `${m[3]}-${duaAngka(m[2])}-${duaAngka(m[1])}` : bersih(v);
};

const barisCsv = (teks) => {
  const lines = teks.replace(/^\uFEFF/, '').split(/\r?\n/).filter(l => l.trim());
  const sep = (lines[0] || '').includes(';') ? ';' : ',';
  return lines.map((line) => {
    const cols = []; let cur = ''; let inQ = false;
    for (const char of line) {
      if (char === '"') inQ = !inQ;
      else if (char === sep && !inQ) { cols.push(cur); cur = ''; } else cur += char;
    }
    return [...cols, cur];
  });
};

const cariJudul = baris => {
  for (let i = 0; i < Math.min(baris.length, 15); i += 1) {
    const ada = baris[i].map(judul);
    const letak = Object.fromEntries(Object.entries(KOLOM).map(([k, nama]) => [k, nama.map(n => ada.indexOf(n)).filter(x => x >= 0)]));
    if (letak.nama.length) return { i, letak };
  }
  return null;
};

// → { warga, dilewati } atau { galat }. tanpaUsername: file hanya berisi nama, akunnya dibuat belakangan.
export const bacaBerkasWarga = (buffer) => {
  const b = new Uint8Array(buffer);
  if (!b.length) return { galat: 'File kosong.' };
  if (adalahExcelLama(b)) return { galat: 'File ini memakai format Excel lama atau dikunci password. Buka di Excel, pilih Simpan Sebagai "Excel Workbook (.xlsx)" tanpa password, lalu unggah lagi.' };
  let lembar; let sejak1904 = false;
  const excel = adalahXlsx(b);
  if (excel) {
    try { ({ lembar, sejak1904 } = bacaExcel(b)); } catch (error) {
      console.warn('[Impor warga] Excel tidak terbaca:', error?.message || error);
      return { galat: 'File Excel tidak terbaca. Buka filenya, simpan ulang sebagai Excel (.xlsx), lalu unggah lagi.' };
    }
  } else {
    if (b.subarray(0, 2000).includes(0)) return { galat: 'File ini bukan Excel. Pakai template yang disediakan.' };
    lembar = [{ baris: barisCsv(new TextDecoder().decode(b)) }];
  }

  const calon = lembar.map(l => ({ ...l, kepala: cariJudul(l.baris) })).filter(l => l.kepala);
  if (!calon.length) return { galat: 'Kolom Nama tidak ditemukan. Samakan judul kolomnya dengan template, lalu unggah lagi.' };
  const pakai = calon.find(l => l.kepala.letak.username.length) || calon[0];

  const { baris, kepala: { i, letak } } = pakai;
  const tanpaUsername = !letak.username.length;
  const warga = []; let dilewati = 0;
  baris.slice(i + 1).forEach((kolom) => {
    if (!kolom.some(v => bersih(v))) return;
    const ambil = (k, ubah = bersih) => { for (const x of letak[k]) { const v = ubah(kolom[x]); if (v) return v; } return ''; };
    const nama = ambil('nama'); const username = ambil('username', nomor);
    if (!nama || (!username && !tanpaUsername)) { dilewati += 1; return; }
    warga.push({
      nama,
      username,
      no_hp: ambil('no_hp', nomor),
      alamat: ambil('alamat'),
      tanggal_lahir: ambil('tanggal_lahir', v => (excel ? (v === '' || v == null ? '' : tanggal(v, sejak1904)) : bersih(v))),
      dawis: ambil('dawis'),
      password_default: ambil('password_default'),
      ...(tanpaUsername && ambil('lunas') ? { lunas: ambil('lunas', v => (excel ? tanggal(v, sejak1904) : bersih(v))) } : {}),
    });
  });
  if (!warga.length) return { galat: `Belum ada warga yang bisa dibaca. Pastikan kolom Nama${tanpaUsername ? '' : ' dan Username'} sudah terisi.` };
  return { warga, dilewati, ...(tanpaUsername ? { tanpaUsername } : {}) };
};

// Isi berkas unduhan; judulnya sama dengan template supaya bisa langsung diimpor lagi.
export const barisUnduhWarga = wargaList => [JUDUL_KOLOM, ...wargaList
  .filter(w => (w.roles || ['warga']).includes('warga') && !w.is_sub_account)
  .map(w => [w.nama || '', w.hp || '', w.hp2 || '', w.alamat || '', w.custom_values?.tanggal_lahir || '', w.dawis || '', ''])];
