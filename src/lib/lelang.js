// Lelang Amal masjid (SQL 56): hitungan dan teksnya. Murni, diuji di scripts/test-lelang-56.mjs.
// Kesanggupan bukan uang. "Diterima" selalu dihitung server dari transaksi yang sungguh tercatat.
import { fmt } from '../utils';

const angka = v => Number(v) || 0;

// crypto.randomUUID belum ada di HP lama (Android WebView < 92, iOS < 15.4).
export const idBaru = () => {
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6] & 15) | 64; b[8] = (b[8] & 63) | 128;
  return [...b].map((x, i) => ([4, 6, 8, 10].includes(i) ? '-' : '') + x.toString(16).padStart(2, '0')).join('');
};

export const urlLelang = kode => (kode ? `https://danawarga.id/lelang/${kode}` : '');
export const sisaBarang = b => Math.max(0, angka(b?.jumlah) - angka(b?.disanggupi));
export const banyak = (jumlah, satuan) => `${angka(jumlah).toLocaleString('id-ID')} ${satuan || ''}`.trim();

export const ringkasLelang = l => {
  const jumlahkan = kunci => (l?.barang || []).reduce((s, b) => s + angka(b[kunci]) * angka(b.harga), 0);
  const target = jumlahkan('jumlah');
  const sanggup = jumlahkan('disanggupi');
  const terima = jumlahkan('diterima');
  // Dibulatkan ke bawah: 99,6% belum boleh tertulis 100%.
  const persen = n => (target ? Math.min(100, Math.floor((n / target) * 100)) : 0);
  return { target, sanggup, terima, kurang: Math.max(0, target - sanggup), persenSanggup: persen(sanggup), persenTerima: persen(terima), lengkap: target > 0 && sanggup >= target };
};

export const nilaiIkut = i => angka(i?.jumlah) * angka(i?.harga);
export const kurangBayar = i => (i?.barang ? 0 : Math.max(0, nilaiIkut(i) - angka(i?.dibayar) - angka(i?.menunggu)));
export const statusIkut = i => {
  if (i?.sah === false) return { id: 'daftar', teks: 'Menunggu disetujui bergabung' };
  if (i?.barang) return { id: 'lunas', teks: 'Diterima berupa barang' };
  if (angka(i?.dibayar) >= nilaiIkut(i)) return { id: 'lunas', teks: 'Lunas' };
  if (angka(i?.menunggu) > 0) return { id: 'tunggu', teks: 'Bukti sedang diperiksa' };
  if (angka(i?.dibayar) > 0) return { id: 'belum', teks: `Baru dibayar ${fmt(i.dibayar)}` };
  return { id: 'belum', teks: 'Belum dibayar' };
};

// Pilihan "barang → jumlah" dibawa di alamat link: ?pilih=<id>:10,<id>:2
const POLA_ID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
export const tulisPilihan = pilih => Object.entries(pilih || {}).filter(([, n]) => angka(n) > 0).map(([id, n]) => `${id}:${angka(n)}`).join(',');
export const bacaPilihan = teks => Object.fromEntries(String(teks || '').split(',').slice(0, 30).map(x => x.split(':'))
  .filter(([id, n]) => POLA_ID.test(id) && /^[1-9]\d{0,6}$/.test(n || '')).map(([id, n]) => [id, Number(n)]));

// Pilihan yang masih mungkin: jumlahnya dibatasi sisa kebutuhan.
export const susunPilihan = (l, pilih) => {
  const baris = (l?.barang || []).map(b => ({ ...b, ambil: Math.min(Math.floor(angka(pilih?.[b.id])), sisaBarang(b)) })).filter(b => b.ambil > 0);
  return { baris, total: baris.reduce((s, b) => s + b.ambil * angka(b.harga), 0) };
};

export const teksBagikan = (l, masjid) => {
  const r = ringkasLelang(l);
  return [
    `*${l.judul}*`, masjid, '',
    ...(l.keterangan ? [l.keterangan, ''] : []),
    ...(l.barang || []).map(b => `• ${b.nama} @${fmt(b.harga)}/${b.satuan}: ${sisaBarang(b) ? `masih dicari ${banyak(sisaBarang(b), b.satuan)}` : 'sudah terpenuhi'}`),
    '', r.lengkap ? 'Alhamdulillah, semua kebutuhan sudah disanggupi.' : `Sudah disanggupi ${r.persenSanggup}%. Yuk ikut, bisa mulai dari 1 satuan:`,
    urlLelang(l.kode),
  ].join('\n');
};

export const teksIkutWa = (l, baris) => `Assalamualaikum, saya ingin ikut lelang amal "${l.judul}" di ${l.nama}.\n\nSaya sanggup:\n${baris.map(b => `• ${b.nama} ${banyak(b.ambil, b.satuan)} (${fmt(b.ambil * b.harga)})`).join('\n')}\n\nAtas nama: `;

export const teksIngatkan = ({ i, l, barang, masjid }) => `Assalamualaikum ${i.nama}, terima kasih sudah ikut lelang amal "${l.judul}" di ${masjid}.\n\nKesanggupan: ${barang.nama} ${banyak(i.jumlah, barang.satuan)}, ${fmt(nilaiIkut(i))}.\nBelum dibayar: ${fmt(kurangBayar(i))}.\n\nBila sudah longgar, bisa disalurkan lewat bendahara. Semoga menjadi amal jariyah.`;

// Isian laporan transfer. Dana tujuannya dibaca server saat pengurus menyetujui (SQL 55).
export const itemLelang = ({ l, i, barang, dana }) => ({
  jenis: 'donasi',
  label: `Lelang Amal: ${barang.nama} ${banyak(i.jumlah, barang.satuan)}`,
  nominal: kurangBayar(i),
  meta: { fund_id: l.fund_id, dana_nama: dana?.nama || '', income_category: { id: 'DONASI', name: 'Donasi' }, lelang_id: l.id, lelang_ikut_id: i.id },
});

export const cekFormLelang = f => {
  if (!String(f.judul || '').trim()) return 'Isi nama lelangnya, contoh: Pengecoran lantai 2';
  if (!f.fund_id) return 'Pilih dana tujuannya';
  if (f.wa && !/^62\d{7,13}$/.test(f.wa)) return 'Nomor WA panitia belum benar';
  if (!(f.barang || []).length) return 'Isi minimal satu kebutuhan';
  for (const b of f.barang) {
    if (!String(b.nama || '').trim() || !String(b.satuan || '').trim()) return 'Lengkapi nama dan satuan tiap kebutuhan';
    if (!(angka(b.jumlah) >= 1 && angka(b.jumlah) <= 1000000)) return `Isi jumlah untuk ${b.nama}`;
    if (!(angka(b.harga) >= 1)) return `Isi harga satuan untuk ${b.nama}`;
  }
  return '';
};
