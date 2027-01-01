// Aturan Data Warga: kolom, umur, statistik, saringan, dan pesan. Tanpa jaringan dan tanpa penyimpanan.
// Hanya yang umum yang langsung tercentang; sisanya tersedia dan dicentang admin bila perlu.
const UMUM = ['alamat', 'pekerjaan'];
const pilihan = (id, label, untuk, isi) => ({ id, label, jenis: 'pilihan', untuk, pilihan: isi, aktif: UMUM.includes(id), bawaan: true });
const isian = (id, label, untuk, jenis = 'teks') => ({ id, label, jenis, untuk, pilihan: [], aktif: UMUM.includes(id), bawaan: true });

export const KOLOM_BAWAAN = [
  isian('kk', 'Nomor KK', 'keluarga'),
  isian('alamat', 'Alamat rumah', 'keluarga'),
  pilihan('rumah', 'Status rumah', 'keluarga', ['Milik sendiri', 'Kontrak / sewa', 'Kos', 'Menumpang keluarga', 'Rumah dinas']),
  isian('nik', 'NIK', 'orang'),
  pilihan('kelamin', 'Jenis kelamin', 'orang', ['Laki-laki', 'Perempuan']),
  isian('lahir', 'Tanggal lahir', 'orang', 'tanggal'),
  pilihan('agama', 'Agama', 'orang', ['Islam', 'Kristen', 'Katolik', 'Hindu', 'Buddha', 'Konghucu', 'Kepercayaan']),
  pilihan('pekerjaan', 'Pekerjaan', 'orang', ['Belum / tidak bekerja', 'Pelajar / mahasiswa', 'Ibu rumah tangga', 'Karyawan swasta', 'Wiraswasta', 'PNS', 'TNI / Polri', 'Guru / dosen', 'Tenaga kesehatan', 'Buruh', 'Petani', 'Nelayan', 'Pensiunan', 'Lainnya']),
  pilihan('pendidikan', 'Pendidikan terakhir', 'orang', ['Belum sekolah', 'SD', 'SMP', 'SMA / SMK', 'D1 - D3', 'D4 / S1', 'S2', 'S3']),
  pilihan('kawin', 'Status perkawinan', 'orang', ['Belum kawin', 'Kawin', 'Cerai hidup', 'Cerai mati']),
];
export const NOMOR_RAHASIA = ['kk', 'nik'];
export const JENIS_KOLOM = [['teks', 'Teks bebas'], ['angka', 'Angka'], ['tanggal', 'Tanggal'], ['pilihan', 'Pilihan'], ['yatidak', 'Ya / Tidak']];
export const HUBUNGAN = { kepala: 'Kepala keluarga', istri: 'Istri', suami: 'Suami', anak: 'Anak', menantu: 'Menantu', cucu: 'Cucu', orang_tua: 'Orang tua', mertua: 'Mertua', famili: 'Famili lain', lainnya: 'Lainnya' };
export const STATUS = { tetap: 'Tinggal tetap', sementara: 'Tinggal sementara', pindah: 'Sudah pindah', meninggal: 'Meninggal dunia' };
export const KELOMPOK_UMUR = [['Balita', 0, 4], ['Anak dan remaja', 5, 17], ['Dewasa', 18, 59], ['Lansia', 60, 200]];
export const KOSONG = '(belum diisi)';

// Kolom yang tampil di Atur: yang tersimpan, lalu bawaan yang belum ada.
// `lama` = label kolom lama yang akan dipindah server. Isi NIK / No KK lama masuk ke kolom bawaan, jadi kolomnya harus tercentang supaya tidak tersembunyi.
const punyaLama = (id, lama) => NOMOR_RAHASIA.includes(id) && lama.some(l => new RegExp(`^\\s*(no\\.?|nomor)?\\s*${id}\\s*$`, 'i').test(l));
export const gabungKolom = (tersimpan, lama = []) => [...tersimpan, ...KOLOM_BAWAAN.filter(b => !tersimpan.some(k => k.id === b.id))
  .map(b => ({ ...b, aktif: tersimpan.length ? false : b.aktif || punyaLama(b.id, lama) }))];
export const kolomAktif = (kolom, untuk) => (kolom || []).filter(k => k.aktif && (!untuk || k.untuk === untuk));
export const bisaDipilih = k => (k.jenis === 'yatidak' ? ['Ya', 'Tidak'] : k.pilihan || []);

// Umur pada tanggal hari ini (YYYY-MM-DD); null bila tanggal lahirnya belum ada.
export const umur = (lahir, hariIni) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(lahir || '') || lahir > hariIni) return null;
  return Number(hariIni.slice(0, 4)) - Number(lahir.slice(0, 4)) - (hariIni.slice(5) < lahir.slice(5) ? 1 : 0);
};
export const kelompokUmur = (lahir, hariIni) => {
  const n = umur(lahir, hariIni);
  return n === null ? '' : KELOMPOK_UMUR.find(([, a, b]) => n >= a && n <= b)?.[0] || '';
};

export const kepala = kel => kel.isi.orang.find(o => o.hubungan === 'kepala') || kel.isi.orang[0];
const tinggal = o => o.status === 'tetap' || o.status === 'sementara';

// Satu baris per orang. Yang sudah pindah atau meninggal tidak ikut dihitung kecuali diminta.
export const daftarOrang = (keluarga, { semua = false } = {}) => (keluarga || []).flatMap(kel => (
  kel.isi.orang.filter(o => semua || tinggal(o)).map(o => ({ kel, o }))));

// Kolom yang bisa disaring dan diunduh, termasuk yang dihitung sendiri (umur) dan yang selalu ada.
export const kolomLengkap = kolom => {
  const aktif = kolomAktif(kolom);
  return [
    { id: '_nama', label: 'Nama', jenis: 'teks', untuk: 'orang' },
    { id: '_kepala', label: 'Kepala keluarga', jenis: 'teks', untuk: 'keluarga' },
    { id: '_jumlah', label: 'Jumlah anggota', jenis: 'angka', untuk: 'keluarga' },
    ...aktif.filter(k => k.untuk === 'keluarga'),
    { id: '_hubungan', label: 'Hubungan keluarga', jenis: 'pilihan', untuk: 'orang', pilihan: Object.values(HUBUNGAN) },
    ...aktif.filter(k => k.untuk === 'orang').flatMap(k => (k.id === 'lahir' ? [k,
      { id: '_umur', label: 'Umur', jenis: 'angka', untuk: 'orang' },
      { id: '_kelompok', label: 'Kelompok umur', jenis: 'pilihan', untuk: 'orang', pilihan: KELOMPOK_UMUR.map(x => x[0]) }] : [k])),
    { id: '_status', label: 'Status tinggal', jenis: 'pilihan', untuk: 'orang', pilihan: Object.values(STATUS) },
  ];
};

export const nilaiKolom = (k, { kel, o }, hariIni) => {
  switch (k.id) {
    case '_nama': return o.nama;
    case '_kepala': return kepala(kel).nama;
    case '_jumlah': return String(kel.isi.orang.filter(tinggal).length);
    case '_hubungan': return HUBUNGAN[o.hubungan] || '';
    case '_umur': { const n = umur(o.n.lahir, hariIni); return n === null ? '' : String(n); }
    case '_kelompok': return kelompokUmur(o.n.lahir, hariIni);
    case '_status': return STATUS[o.status] || '';
    default: return (k.untuk === 'keluarga' ? kel.isi.k[k.id] : o.n[k.id]) || '';
  }
};

// Saringan: { kolom, nilai } untuk pilihan dan teks, { kolom, dari, sampai } untuk angka dan tanggal.
const lolos = (s, k, baris, hariIni) => {
  const v = nilaiKolom(k, baris, hariIni);
  if (s.nilai === KOSONG) return !v;
  if (k.jenis === 'angka') return (!s.dari && !s.sampai) || (v !== '' && (!s.dari || Number(v) >= Number(s.dari)) && (!s.sampai || Number(v) <= Number(s.sampai)));
  if (k.jenis === 'tanggal') return (!s.dari && !s.sampai) || (v !== '' && (!s.dari || v >= s.dari) && (!s.sampai || v <= s.sampai));
  if (!s.nilai) return true;
  if (k.jenis === 'teks') return v.toLowerCase().includes(s.nilai.trim().toLowerCase());
  return v === s.nilai;
};
export const saring = (keluarga, kolom, saringan, hariIni) => {
  const semuaKolom = kolomLengkap(kolom);
  const pakai = saringan.map(s => [s, semuaKolom.find(k => k.id === s.kolom)]).filter(([, k]) => k);
  // Menyaring status "Sudah pindah" harus bisa menemukan orangnya.
  const semua = pakai.some(([s, k]) => k.id === '_status' && s.nilai);
  return daftarOrang(keluarga, { semua }).filter(b => pakai.every(([s, k]) => lolos(s, k, b, hariIni)));
};
// Satu baris per keluarga: keluarga yang punya paling sedikit satu orang yang cocok.
export const perKeluarga = baris => baris.filter((b, i) => baris.findIndex(x => x.kel === b.kel) === i).map(b => ({ kel: b.kel, o: kepala(b.kel) }));

const hitung = (daftar, label, urutan) => {
  const jumlah = new Map(urutan.map(x => [x, 0]));
  daftar.forEach(v => { const x = v || KOSONG; jumlah.set(x, (jumlah.get(x) || 0) + 1); });
  const kosong = jumlah.get(KOSONG) || 0; jumlah.delete(KOSONG);
  return { ...label, isi: [...jumlah].map(([nama, n]) => ({ nama, n })).filter(x => x.n > 0), kosong, total: daftar.length };
};
export const statistik = (keluarga, kolom, hariIni) => {
  const orang = daftarOrang(keluarga);
  const kk = perKeluarga(orang);
  const kolomHitung = kolomLengkap(kolom).filter(k => k.id === '_kelompok' || (!k.id.startsWith('_') && ['pilihan', 'yatidak', 'angka'].includes(k.jenis)));
  const urut = k => (k.id === '_kelompok' ? 0 : k.id === 'kelamin' ? 1 : k.untuk === 'keluarga' ? 3 : 2);
  return {
    kk: kk.length, jiwa: orang.length, tetap: orang.filter(b => b.o.status === 'tetap').length, sementara: orang.filter(b => b.o.status === 'sementara').length,
    bagian: [...kolomHitung].sort((a, b) => urut(a) - urut(b)).map(k => {
      const baris = k.untuk === 'keluarga' ? kk : orang;
      const nilai = baris.map(b => nilaiKolom(k, b, hariIni));
      const label = { id: k.id, label: k.label, jenis: k.jenis, satuan: k.untuk === 'keluarga' ? 'KK' : 'orang' };
      if (k.jenis === 'angka') return { ...label, isi: [], jumlah: nilai.reduce((a, v) => a + (Number(v) || 0), 0), kosong: nilai.filter(v => !v).length, total: nilai.length };
      return hitung(nilai, label, bisaDipilih(k));
    }),
  };
};

export const tampilNilai = (k, v) => {
  if (!v) return '';
  if (k.jenis === 'tanggal') return v.split('-').reverse().join('/');
  if (k.jenis === 'angka') return Number(v).toLocaleString('id-ID');
  return v;
};
export const samarkan = v => (v ? `${'•'.repeat(Math.max(0, v.length - 4))}${v.slice(-4)}` : '');

// Baris siap Excel. Angka ditulis sebagai angka; NIK dan KK sebagai teks supaya 16 angkanya utuh.
export const barisExcel = (baris, kolomPilih, hariIni) => [
  ['No', ...kolomPilih.map(k => k.label)],
  ...baris.map((b, i) => [i + 1, ...kolomPilih.map(k => {
    const v = nilaiKolom(k, b, hariIni);
    return k.jenis === 'angka' && v !== '' ? Number(v) : tampilNilai(k, v);
  })]),
];

// Warga aktif yang belum masuk keluarga mana pun. Sub-akun anak ikut keluarganya, jadi tidak ditagih sendiri.
export const belumMengisi = (wargaList, keluarga) => {
  const sudah = new Set((keluarga || []).flatMap(k => k.anggota));
  return (wargaList || []).filter(w => !sudah.has(w.id) && !w.is_sub_account && !w.penabung_external);
};

export const orangBaru = (id, isi = {}) => ({ id, nama: '', hubungan: 'anak', status: 'tetap', warga_id: null, n: {}, ...isi });

// Pesan salah sebelum dikirim; server tetap memeriksa ulang. '' bila sudah benar.
export const cekIsian = (isi, kolom, hariIni) => {
  if (!isi.orang.length) return 'Isi minimal satu orang.';
  if (isi.orang.some(o => !o.nama.trim())) return 'Isi nama tiap orang.';
  if (isi.orang.filter(o => o.hubungan === 'kepala').length !== 1) return 'Pilih tepat satu orang sebagai kepala keluarga.';
  const cek = (k, v, siapa) => {
    const isiNilai = String(v || '').trim();
    if (!isiNilai) return '';
    if (NOMOR_RAHASIA.includes(k.id) && isiNilai.replace(/\D/g, '').length !== 16) return `${siapa}${k.label} harus 16 angka. Sekarang ${isiNilai.replace(/\D/g, '').length} angka.`;
    if (k.jenis === 'angka' && !/^\d{1,12}([.,]\d{1,2})?$/.test(isiNilai)) return `${siapa}${k.label} harus berupa angka.`;
    if (k.id === 'lahir' && isiNilai > hariIni) return `${siapa}tanggal lahir belum benar.`;
    return '';
  };
  for (const k of kolomAktif(kolom, 'keluarga')) { const g = cek(k, isi.k[k.id], ''); if (g) return g; }
  for (const o of isi.orang) for (const k of kolomAktif(kolom, 'orang')) { const g = cek(k, o.n[k.id], `${o.nama.trim()}: `); if (g) return g; }
  return '';
};

export const ALAMAT_ISI = 'https://danawarga.id/data-warga';
export const teksMohonIsi = (komunitas, nama = '') => `${nama ? `Bapak/Ibu ${nama}` : 'Bapak/Ibu'}, mohon lengkapi data Anda di aplikasi, untuk keperluan administrasi ${komunitas || 'RT'}.\n\n${ALAMAT_ISI}\n\nIsiannya hanya bisa dilihat admin dan orang di data itu sendiri.`;
export const teksRingkas = (s, komunitas) => [`*Data warga ${komunitas || ''}*`.replace(' *', '*'), `${s.kk} KK, ${s.jiwa} jiwa`,
  ...s.bagian.filter(b => b.isi.length).slice(0, 2).flatMap(b => ['', `${b.label}:`, ...b.isi.map(x => `- ${x.nama}: ${x.n}`)])].join('\n');
