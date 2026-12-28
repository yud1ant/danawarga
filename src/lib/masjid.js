// Fitur khusus komunitas jenis "Masjid". Komunitas lain tidak melewati berkas ini.
// Murni (tanpa React/store) supaya bisa diuji: scripts/test-masjid.mjs.

export const isMasjid = settings => settings?.jenis_komunitas === 'Masjid';

const rapi = value => String(value || '').trim().toLowerCase().replace(/\s+/g, ' ');
const arsip = fund => rapi(fund?.nama).startsWith('arsip -');

// Pilihan dana di "Mulai di sini". ID tetap, jadi memilih dua kali tidak membuat dompet ganda.
export const DANA_MASJID = [
  { id: 'MSJ_OPERASIONAL', nama: 'Operasional', desc: 'Infaq Jumat, listrik, kebersihan, honor', awal: true },
  { id: 'MSJ_PEMBANGUNAN', nama: 'Pembangunan', desc: 'Renovasi dan perlengkapan besar', awal: true },
  { id: 'MSJ_YATIM', nama: 'Santunan Yatim', desc: 'Anak yatim dan dhuafa' },
  { id: 'MSJ_ZAKAT', nama: 'Zakat', desc: 'Selalu dipisah dari kas masjid' },
  { id: 'MSJ_KURBAN', nama: 'Kurban', desc: 'Setoran peserta kurban' },
  { id: 'MSJ_RAMADAN', nama: 'Ramadan', desc: 'Takjil, tarawih, dan kegiatan' },
];

export const KATEGORI_INFAQ = [
  { id: 'INFAQ_JUMAT', nama: 'Infaq Jumat', saksi: true },
  { id: 'KOTAK_AMAL', nama: 'Kotak Amal', saksi: true },
  { id: 'DONATUR_TETAP', nama: 'Donatur Tetap', donasi: true, pemberi: true },
  { id: 'DONASI', nama: 'Donasi', donasi: true, pemberi: true },
  { id: 'ZAKAT', nama: 'Zakat', pemberi: true },
  { id: 'LAINNYA', nama: 'Lainnya', pemberi: true },
];

// ID sama dengan normalizeExpenseTypeId(nama) supaya anggaran cocok dengan transaksinya.
export const KATEGORI_KELUAR = [
  { id: 'LISTRIK_AIR', nama: 'Listrik & Air' },
  { id: 'KEBERSIHAN', nama: 'Kebersihan' },
  { id: 'HONOR', nama: 'Honor' },
  { id: 'KEGIATAN', nama: 'Kegiatan' },
  { id: 'SANTUNAN', nama: 'Santunan' },
  { id: 'PEMELIHARAAN', nama: 'Pemeliharaan' },
  { id: 'PEMBANGUNAN', nama: 'Pembangunan' },
];

export const HAMBA_ALLAH = 'Hamba Allah';
export const JABATAN_KETUA = ['Ketua Takmir', 'Ketua DKM', 'Ketua Pengurus'];

// Jenis pengeluaran bawaan masjid + yang disimpan admin. Yang sudah dihapus admin tidak muncul lagi.
export const jenisKeluarMasjid = (saved = []) => {
  const ada = new Set((saved || []).map(item => item?.id));
  return [...KATEGORI_KELUAR.filter(k => !ada.has(k.id)), ...(saved || [])];
};

// Dompet "Dana Iuran ..." yang selalu dibuat server saat mendaftar, padahal masjid tidak memakainya.
// Hanya dianggap kosong bila benar-benar belum dipakai: saldo 0, tanpa transaksi, bukan dompet iuran.
export const danaIuranKosong = ({ funds = [], txns = [], settings = {} } = {}) => {
  const fund = (funds || []).find(f => f?.id === 'DANA_IURAN1');
  if (!fund || !rapi(fund.nama).startsWith('dana iuran') || Number(fund.saldo || 0) !== 0) return null;
  if ((settings?.jenis_iuran || []).some(j => j?.fund_id === fund.id)) return null;
  if ((txns || []).some(t => t?.dana === fund.id)) return null;
  return fund;
};

// Dana yang ditampilkan ke pengurus masjid (Home, form infaq, saldo awal).
export const danaMasjid = ({ funds = [], txns = [], settings = {} } = {}) => {
  const kosong = danaIuranKosong({ funds, txns, settings });
  const dipakai = fund => Number(fund.saldo || 0) !== 0 || (txns || []).some(t => t?.dana === fund.id);
  const semua = (funds || []).filter(fund => {
    if (!fund?.id || arsip(fund) || fund.is_arisan || fund.arisan_id || String(fund.id).startsWith('FUND-')) return false;
    if (kosong && fund.id === kosong.id) return false;
    if (['SP', 'JASA_ADMIN', 'BUNGA'].includes(fund.id)) return false;
    return true;
  });
  // Dompet bawaan hanya tampil bila sudah terpakai: Dana Lain-Lain, Donasi, dan dompet iuran
  // (termasuk "Dana Iuran Utama" yang hanya ada di HP saat daftar iuran kosong).
  const bawaan = fund => ['LL', 'DONASI'].includes(fund.id)
    || (settings?.iuran_aktif === false && rapi(fund.nama).startsWith('dana iuran'));
  return semua.filter(fund => !bawaan(fund) || dipakai(fund));
};

// Dompet yang perlu dibuat / diganti nama untuk pilihan dana. Saldo selalu 0 dan tidak pernah
// mengubah dompet yang sudah terpakai.
export const rencanaDanaMasjid = ({ pilihan = [], funds = [], txns = [], settings = {} } = {}) => {
  const namaAda = new Set((funds || []).filter(f => !arsip(f)).map(f => rapi(f.nama).replace(/^dana /, '')));
  const idAda = new Set((funds || []).map(f => f.id));
  const baru = DANA_MASJID.filter(d => pilihan.includes(d.id) && !idAda.has(d.id) && !namaAda.has(rapi(d.nama)));
  const kosong = danaIuranKosong({ funds, txns, settings });
  return baru.map((dana, index) => (index === 0 && kosong
    ? { ...kosong, nama: dana.nama, saldo: 0 }
    : { id: dana.id, nama: dana.nama, saldo: 0 }));
};

export const danaSudahAda = (dana, funds = []) => (funds || []).some(f => (
  f?.id === dana.id || (!arsip(f) && rapi(f?.nama).replace(/^dana /, '') === rapi(dana.nama))
));

// Sudah memilih dana sendiri? (Dana Lain-Lain dan Donasi tidak dihitung.)
export const sudahPilihDana = (dana = []) => dana.some(f => !['LL', 'DONASI'].includes(f.id));

// Isi form infaq → data yang disimpan. "Hamba Allah": nama asli dan ID jamaah sengaja tidak ikut.
export const susunInfaq = f => {
  const kategori = KATEGORI_INFAQ.find(k => k.id === f?.kategori);
  if (!kategori) return { error: 'Pilih jenis infaq atau donasi.' };
  if (!f.dana) return { error: 'Pilih dana tujuannya.' };
  const jumlah = Number(f.jumlah) || 0;
  if (!(jumlah > 0)) return { error: 'Isi jumlahnya.' };
  if (!f.tgl) return { error: 'Isi tanggalnya.' };
  const rincian = String(f.ket || '').trim();
  if (kategori.id === 'LAINNYA' && !rincian) return { error: 'Isi keterangan untuk jenis Lainnya.' };
  const nama = !kategori.pemberi ? '' : f.hamba ? HAMBA_ALLAH : String(f.nama_pemberi || '').trim();
  const saksi = kategori.saksi ? String(f.saksi || '').trim() : '';
  const judul = [kategori.id === 'LAINNYA' ? '' : kategori.nama, rincian].filter(Boolean).join(' - ');
  return {
    data: {
      dana: f.dana,
      jumlah,
      tgl: f.tgl,
      metode: f.metode || 'cash',
      bukti: f.bukti || '',
      warga_id: kategori.pemberi && !f.hamba ? (f.warga_id || '') : '',
      ket: [judul, nama && `dari: ${nama}`, saksi && `dihitung bersama: ${saksi}`].filter(Boolean).join(' - '),
      jenisPenerimaan: kategori.donasi ? 'DONASI' : 'UMUM',
      income_category: { id: kategori.id, name: kategori.nama },
    },
  };
};

// Dana yang bisa dipilih jamaah saat infaq lewat transfer. Belum ada dana sendiri = Dana Lain-Lain.
export const danaInfaq = ({ funds = [], txns = [], settings = {} } = {}) => {
  if (!isMasjid(settings)) return [];
  const iuran = new Set((settings?.jenis_iuran || []).map(j => j?.fund_id).filter(Boolean));
  const dana = danaMasjid({ funds, txns, settings }).filter(f => !['LL', 'DONASI'].includes(f.id) && !iuran.has(f.id));
  return dana.length ? dana : (funds || []).filter(f => f?.id === 'LL');
};

// Nama dana dalam bahasa jamaah: "Operasional" → "Infaq Operasional", "Zakat" tetap "Zakat".
export const judulInfaq = fund => {
  if (fund?.id === 'LL') return 'Infaq';
  const nama = String(fund?.nama || '').trim().replace(/^dana\s+/i, '');
  return /^(infaq|infak|zakat|santunan|sedekah|shadaqah|wakaf|kurban|qurban|fidyah|donasi)/i.test(nama) ? nama : `Infaq ${nama}`;
};
const CONTOH_INFAQ = {
  MSJ_OPERASIONAL: 'Infaq Jumat, listrik, kebersihan',
  MSJ_PEMBANGUNAN: 'Renovasi dan perlengkapan',
  MSJ_YATIM: 'Anak yatim dan dhuafa',
  MSJ_ZAKAT: 'Zakat mal atau zakat fitrah',
  MSJ_KURBAN: 'Setoran peserta kurban',
  MSJ_RAMADAN: 'Takjil dan kegiatan Ramadan',
};
export const contohInfaq = fund => CONTOH_INFAQ[fund?.id] || '';

// Laporan transfer infaq dari jamaah: satu baris per tujuan yang diisi, dalam satu transfer.
// Dana tujuannya dibaca server saat pengurus menyetujui (SQL 55).
export const susunInfaqJamaah = ({ isian = {}, dana = [], keterangan = '' } = {}) => {
  const rincian = String(keterangan).trim();
  const items = dana.filter(f => Number(isian[f.id]) > 0).map(f => {
    const judul = judulInfaq(f);
    const kategori = KATEGORI_INFAQ.find(k => k.id === (/^zakat/i.test(judul) ? 'ZAKAT' : 'DONASI'));
    return {
      jenis: 'donasi',
      label: [judul, rincian].filter(Boolean).join(' - '),
      nominal: Number(isian[f.id]),
      meta: { fund_id: f.id, dana_nama: f.nama, income_category: { id: kategori.id, name: kategori.nama } },
    };
  });
  return { items, total: items.reduce((jumlah, item) => jumlah + item.nominal, 0) };
};

// Label menu: "Warga" → sebutan masjid. Komunitas lain menerima label apa adanya.
export const labelMasjid = (label, settings) => (
  !isMasjid(settings) ? label
    : label === 'Donasi' ? 'Infaq'
      : String(label).replace('Warga', settings?.sebutan_anggota || 'Jamaah')
);

// Data khusus masjid di kolom settings.masjid (SQL 53): { jabatan_ketua, anggaran, target }.
export const dataMasjid = settings => (
  settings?.masjid && typeof settings.masjid === 'object' && !Array.isArray(settings.masjid) ? settings.masjid : {}
);
export const jabatanKetua = settings => {
  if (!isMasjid(settings)) return 'Ketua';
  const pilihan = dataMasjid(settings).jabatan_ketua;
  return JABATAN_KETUA.includes(pilihan) ? pilihan : JABATAN_KETUA[0];
};
