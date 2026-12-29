// Daftar kabupaten/kota se-Indonesia (514, di 38 provinsi) menurut kode wilayah Kemendagri,
// diambil dari wilayah.id (data 4 Juli 2025). Disimpan di sini supaya pendaftaran tidak bergantung situs lain.
// Tiap baris: provinsi, kabupaten, kota.
import { tanpaJenis } from './namaKota.js';

const WILAYAH = [
  ['Aceh', 'Aceh Barat|Aceh Barat Daya|Aceh Besar|Aceh Jaya|Aceh Selatan|Aceh Singkil|Aceh Tamiang|Aceh Tengah|Aceh Tenggara|Aceh Timur|Aceh Utara|Bener Meriah|Bireuen|Gayo Lues|Nagan Raya|Pidie|Pidie Jaya|Simeulue', 'Banda Aceh|Langsa|Lhokseumawe|Sabang|Subulussalam'],
  ['Sumatera Utara', 'Asahan|Batu Bara|Dairi|Deli Serdang|Humbang Hasundutan|Karo|Labuhanbatu|Labuhanbatu Selatan|Labuhanbatu Utara|Langkat|Mandailing Natal|Nias|Nias Barat|Nias Selatan|Nias Utara|Padang Lawas|Padang Lawas Utara|Pakpak Bharat|Samosir|Serdang Bedagai|Simalungun|Tapanuli Selatan|Tapanuli Tengah|Tapanuli Utara|Toba', 'Binjai|Gunungsitoli|Medan|Padangsidimpuan|Pematangsiantar|Sibolga|Tanjungbalai|Tebing Tinggi'],
  ['Sumatera Barat', 'Agam|Dharmasraya|Kepulauan Mentawai|Lima Puluh Kota|Padang Pariaman|Pasaman|Pasaman Barat|Pesisir Selatan|Sijunjung|Solok|Solok Selatan|Tanah Datar', 'Bukittinggi|Padang|Padang Panjang|Pariaman|Payakumbuh|Sawahlunto|Solok'],
  ['Riau', 'Bengkalis|Indragiri Hilir|Indragiri Hulu|Kampar|Kepulauan Meranti|Kuantan Singingi|Pelalawan|Rokan Hilir|Rokan Hulu|Siak', 'Dumai|Pekanbaru'],
  ['Jambi', 'Batanghari|Bungo|Kerinci|Merangin|Muaro Jambi|Sarolangun|Tanjung Jabung Barat|Tanjung Jabung Timur|Tebo', 'Jambi|Sungai Penuh'],
  ['Sumatera Selatan', 'Banyuasin|Empat Lawang|Lahat|Muara Enim|Musi Banyuasin|Musi Rawas|Musi Rawas Utara|Ogan Ilir|Ogan Komering Ilir|Ogan Komering Ulu|Ogan Komering Ulu Selatan|Ogan Komering Ulu Timur|Penukal Abab Lematang Ilir', 'Lubuk Linggau|Pagar Alam|Palembang|Prabumulih'],
  ['Bengkulu', 'Bengkulu Selatan|Bengkulu Tengah|Bengkulu Utara|Kaur|Kepahiang|Lebong|Mukomuko|Rejang Lebong|Seluma', 'Bengkulu'],
  ['Lampung', 'Lampung Barat|Lampung Selatan|Lampung Tengah|Lampung Timur|Lampung Utara|Mesuji|Pesawaran|Pesisir Barat|Pringsewu|Tanggamus|Tulang Bawang|Tulang Bawang Barat|Way Kanan', 'Bandar Lampung|Metro'],
  ['Kepulauan Bangka Belitung', 'Bangka|Bangka Barat|Bangka Selatan|Bangka Tengah|Belitung|Belitung Timur', 'Pangkal Pinang'],
  ['Kepulauan Riau', 'Bintan|Karimun|Kepulauan Anambas|Lingga|Natuna', 'Batam|Tanjung Pinang'],
  ['DKI Jakarta', 'Kepulauan Seribu', 'Jakarta Barat|Jakarta Pusat|Jakarta Selatan|Jakarta Timur|Jakarta Utara'],
  ['Jawa Barat', 'Bandung|Bandung Barat|Bekasi|Bogor|Ciamis|Cianjur|Cirebon|Garut|Indramayu|Karawang|Kuningan|Majalengka|Pangandaran|Purwakarta|Subang|Sukabumi|Sumedang|Tasikmalaya', 'Bandung|Banjar|Bekasi|Bogor|Cimahi|Cirebon|Depok|Sukabumi|Tasikmalaya'],
  ['Jawa Tengah', 'Banjarnegara|Banyumas|Batang|Blora|Boyolali|Brebes|Cilacap|Demak|Grobogan|Jepara|Karanganyar|Kebumen|Kendal|Klaten|Kudus|Magelang|Pati|Pekalongan|Pemalang|Purbalingga|Purworejo|Rembang|Semarang|Sragen|Sukoharjo|Tegal|Temanggung|Wonogiri|Wonosobo', 'Magelang|Pekalongan|Salatiga|Semarang|Surakarta|Tegal'],
  ['Daerah Istimewa Yogyakarta', 'Bantul|Gunungkidul|Kulon Progo|Sleman', 'Yogyakarta'],
  ['Jawa Timur', 'Bangkalan|Banyuwangi|Blitar|Bojonegoro|Bondowoso|Gresik|Jember|Jombang|Kediri|Lamongan|Lumajang|Madiun|Magetan|Malang|Mojokerto|Nganjuk|Ngawi|Pacitan|Pamekasan|Pasuruan|Ponorogo|Probolinggo|Sampang|Sidoarjo|Situbondo|Sumenep|Trenggalek|Tuban|Tulungagung', 'Batu|Blitar|Kediri|Madiun|Malang|Mojokerto|Pasuruan|Probolinggo|Surabaya'],
  ['Banten', 'Lebak|Pandeglang|Serang|Tangerang', 'Cilegon|Serang|Tangerang|Tangerang Selatan'],
  ['Bali', 'Badung|Bangli|Buleleng|Gianyar|Jembrana|Karangasem|Klungkung|Tabanan', 'Denpasar'],
  ['Nusa Tenggara Barat', 'Bima|Dompu|Lombok Barat|Lombok Tengah|Lombok Timur|Lombok Utara|Sumbawa|Sumbawa Barat', 'Bima|Mataram'],
  ['Nusa Tenggara Timur', 'Alor|Belu|Ende|Flores Timur|Kupang|Lembata|Malaka|Manggarai|Manggarai Barat|Manggarai Timur|Nagekeo|Ngada|Rote Ndao|Sabu Raijua|Sikka|Sumba Barat|Sumba Barat Daya|Sumba Tengah|Sumba Timur|Timor Tengah Selatan|Timor Tengah Utara', 'Kupang'],
  ['Kalimantan Barat', 'Bengkayang|Kapuas Hulu|Kayong Utara|Ketapang|Kubu Raya|Landak|Melawi|Mempawah|Sambas|Sanggau|Sekadau|Sintang', 'Pontianak|Singkawang'],
  ['Kalimantan Tengah', 'Barito Selatan|Barito Timur|Barito Utara|Gunung Mas|Kapuas|Katingan|Kotawaringin Barat|Kotawaringin Timur|Lamandau|Murung Raya|Pulang Pisau|Seruyan|Sukamara', 'Palangkaraya'],
  ['Kalimantan Selatan', 'Balangan|Banjar|Barito Kuala|Hulu Sungai Selatan|Hulu Sungai Tengah|Hulu Sungai Utara|Kotabaru|Tabalong|Tanah Bumbu|Tanah Laut|Tapin', 'Banjarbaru|Banjarmasin'],
  ['Kalimantan Timur', 'Berau|Kutai Barat|Kutai Kartanegara|Kutai Timur|Mahakam Ulu|Paser|Penajam Paser Utara', 'Balikpapan|Bontang|Samarinda'],
  ['Kalimantan Utara', 'Bulungan|Malinau|Nunukan|Tana Tidung', 'Tarakan'],
  ['Sulawesi Utara', 'Bolaang Mongondow|Bolaang Mongondow Selatan|Bolaang Mongondow Timur|Bolaang Mongondow Utara|Kep. Siau Tagulandang Biaro|Kepulauan Sangihe|Kepulauan Talaud|Minahasa|Minahasa Selatan|Minahasa Tenggara|Minahasa Utara', 'Bitung|Kotamobagu|Manado|Tomohon'],
  ['Sulawesi Tengah', 'Banggai|Banggai Kepulauan|Banggai Laut|Buol|Donggala|Morowali|Morowali Utara|Parigi Moutong|Poso|Sigi|Tojo Una Una|Toli-Toli', 'Palu'],
  ['Sulawesi Selatan', 'Bantaeng|Barru|Bone|Bulukumba|Enrekang|Gowa|Jeneponto|Kepulauan Selayar|Luwu|Luwu Timur|Luwu Utara|Maros|Pangkajene dan Kepulauan|Pinrang|Sidenreng Rappang|Sinjai|Soppeng|Takalar|Tana Toraja|Toraja Utara|Wajo', 'Makassar|Palopo|Parepare'],
  ['Sulawesi Tenggara', 'Bombana|Buton|Buton Selatan|Buton Tengah|Buton Utara|Kolaka|Kolaka Timur|Kolaka Utara|Konawe|Konawe Kepulauan|Konawe Selatan|Konawe Utara|Muna|Muna Barat|Wakatobi', 'Bau Bau|Kendari'],
  ['Gorontalo', 'Boalemo|Bone Bolango|Gorontalo|Gorontalo Utara|Pohuwato', 'Gorontalo'],
  ['Sulawesi Barat', 'Majene|Mamasa|Mamuju|Mamuju Tengah|Pasangkayu|Polewali Mandar', ''],
  ['Maluku', 'Buru|Buru Selatan|Kepulauan Aru|Kepulauan Tanimbar|Maluku Barat Daya|Maluku Tengah|Maluku Tenggara|Seram Bagian Barat|Seram Bagian Timur', 'Ambon|Tual'],
  ['Maluku Utara', 'Halmahera Barat|Halmahera Selatan|Halmahera Tengah|Halmahera Timur|Halmahera Utara|Kepulauan Sula|Pulau Morotai|Pulau Taliabu', 'Ternate|Tidore Kepulauan'],
  ['Papua', 'Biak Numfor|Jayapura|Keerom|Kepulauan Yapen|Mamberamo Raya|Sarmi|Supiori|Waropen', 'Jayapura'],
  ['Papua Barat', 'Fak Fak|Kaimana|Manokwari|Manokwari Selatan|Pegunungan Arfak|Teluk Bintuni|Teluk Wondama', ''],
  ['Papua Selatan', 'Asmat|Boven Digoel|Mappi|Merauke', ''],
  ['Papua Tengah', 'Deiyai|Dogiyai|Intan Jaya|Mimika|Nabire|Paniai|Puncak|Puncak Jaya', ''],
  ['Papua Pegunungan', 'Jayawijaya|Lanny Jaya|Mamberamo Tengah|Nduga|Pegunungan Bintang|Tolikara|Yahukimo|Yalimo', ''],
  ['Papua Barat Daya', 'Maybrat|Raja Ampat|Sorong|Sorong Selatan|Tambrauw', 'Sorong'],
];

// Sebutan sehari-hari yang sering diketik orang.
const SEBUTAN = { 'Kota Surakarta': 'solo', 'Kota Yogyakarta': 'jogja yogya', 'Kabupaten Banyumas': 'purwokerto', 'Kota Makassar': 'ujung pandang' };

const pilihan = (jenis, provinsi, teks) => (teks ? teks.split('|') : []).map(nama => {
  const lengkap = `${jenis} ${nama}`;
  return { id: lengkap, nama: lengkap, sub: provinsi, cari: `${lengkap} ${provinsi} ${jenis === 'Kabupaten' ? 'kab' : ''} ${SEBUTAN[lengkap] || ''}`.toLowerCase() };
});

// Diurutkan menurut namanya ("Kabupaten Bandung" berdekatan dengan "Kota Bandung").
export const PILIHAN_KOTA = WILAYAH
  .flatMap(([provinsi, kabupaten, kota]) => [...pilihan('Kota', provinsi, kota), ...pilihan('Kabupaten', provinsi, kabupaten)])
  .sort((a, b) => tanpaJenis(a.nama).localeCompare(tanpaJenis(b.nama), 'id') || b.nama.localeCompare(a.nama, 'id'));

const PROVINSI = new Map(PILIHAN_KOTA.map(o => [o.id, o.sub]));
export const kotaDikenal = nama => PROVINSI.has(nama);

// Tulisan bebas dari Setting lama dicocokkan hanya bila tidak meragukan: "Sleman" dikenal,
// "Bekasi" tidak (bisa kota, bisa kabupaten).
export function bacaKota(teks) {
  const asli = String(teks || '').trim().replace(/\s+/g, ' ');
  if (!asli) return { kota: '', provinsi: '' };
  if (PROVINSI.has(asli)) return { kota: asli, provinsi: PROVINSI.get(asli) };
  const rapi = asli.toLowerCase().replace(/^kab\.?\s+/, 'kabupaten ');
  const cocok = PILIHAN_KOTA.filter(o => o.id.toLowerCase() === rapi || tanpaJenis(o.id).toLowerCase() === rapi);
  if (cocok.length === 1) return { kota: cocok[0].id, provinsi: cocok[0].sub };
  const provinsi = [...new Set(cocok.map(o => o.sub))];
  return { kota: asli.toLowerCase().replace(/(^|[\s/-])\S/g, h => h.toUpperCase()), provinsi: provinsi.length === 1 ? provinsi[0] : '' };
}

// Jumlah komunitas per kota dan per provinsi, terbanyak dulu.
export function rekapKota(komunitas) {
  const kota = new Map(), provinsi = new Map();
  let kosong = 0;
  (komunitas || []).forEach(k => {
    const b = bacaKota(k.kota);
    if (!b.kota) { kosong += 1; return; }
    kota.set(b.kota, { nama: b.kota, provinsi: b.provinsi, jumlah: (kota.get(b.kota)?.jumlah || 0) + 1 });
    const p = b.provinsi || 'Provinsi belum jelas';
    provinsi.set(p, { nama: p, jumlah: (provinsi.get(p)?.jumlah || 0) + 1 });
  });
  const urut = m => [...m.values()].sort((a, b) => b.jumlah - a.jumlah || a.nama.localeCompare(b.nama, 'id'));
  return { kota: urut(kota), provinsi: urut(provinsi), kosong };
}
