// Patungan Kurban masjid (SQL 57): hitungan dan teksnya. Murni, diuji di scripts/test-kurban-57.mjs.
// Memesan slot bukan uang. "Dibayar" selalu dihitung server dari transaksi yang sungguh tercatat.
import { fmt } from '../utils';

const angka = v => Number(v) || 0;

export const JENIS_HEWAN = [
  { id: 'sapi', nama: 'Sapi', slot: 7 },
  { id: 'kambing', nama: 'Kambing', slot: 1 },
];
export const slotMaks = jenis => JENIS_HEWAN.find(j => j.id === jenis)?.slot || 1;

export const urlKurban = kode => (kode ? `https://danawarga.id/kurban/${kode}` : '');

// Sama dengan danawarga_private.kurban_per_slot: dibulatkan ke atas ke ribuan, lalu ditambah operasional.
export const perSlot = h => {
  const harga = angka(h?.harga_asli) || angka(h?.harga);
  const slot = angka(h?.slot);
  return harga && slot ? Math.ceil(harga / slot / 1000) * 1000 + angka(h?.operasional) : 0;
};
export const sisaSlot = h => Math.max(0, angka(h?.slot) - angka(h?.terisi));

export const ringkasKurban = k => {
  const jumlah = f => (k?.hewan || []).reduce((s, h) => s + f(h), 0);
  const slot = jumlah(h => angka(h.slot));
  const terisi = jumlah(h => angka(h.terisi));
  return { ekor: (k?.hewan || []).length, slot, terisi, sisa: jumlah(sisaSlot), penuh: slot > 0 && terisi >= slot };
};

// Uang seorang peserta terhadap tagihan slotnya yang berlaku sekarang.
export const uangPeserta = (p, h) => {
  const tagihan = angka(h?.per_slot);
  const dibayar = angka(p?.dibayar);
  const menunggu = angka(p?.menunggu);
  return { tagihan, dibayar, menunggu, kurang: Math.max(0, tagihan - dibayar - menunggu), lebih: Math.max(0, dibayar - tagihan) };
};
export const statusPeserta = (p, h) => {
  if (!p?.masuk) return p?.anggota ? { id: 'belum', teks: 'Belum dapat slot, sudah penuh' } : { id: 'daftar', teks: 'Menunggu disetujui bergabung' };
  const u = uangPeserta(p, h);
  if (u.lebih > 0) return { id: 'lunas', teks: p.ikhlas ? `Lunas, sisa ${fmt(u.lebih)} diikhlaskan` : `Lunas, ada sisa ${fmt(u.lebih)}` };
  if (u.dibayar >= u.tagihan) return { id: 'lunas', teks: 'Lunas' };
  if (u.menunggu > 0) return { id: 'tunggu', teks: `Bukti ${fmt(u.menunggu)} sedang diperiksa` };
  if (u.dibayar > 0) return { id: 'belum', teks: `Baru dibayar ${fmt(u.dibayar)}` };
  return { id: 'belum', teks: 'Belum dibayar' };
};

// Pilihan "hewan → jumlah slot" yang masih mungkin.
export const susunSlot = (k, pilih) => {
  const baris = (k?.hewan || []).map(h => ({ ...h, ambil: Math.min(Math.floor(angka(pilih?.[h.id])), sisaSlot(h)) })).filter(h => h.ambil > 0);
  return { baris, slot: baris.reduce((s, h) => s + h.ambil, 0), total: baris.reduce((s, h) => s + h.ambil * angka(h.per_slot), 0) };
};

export const teksBagikanKurban = (k, masjid) => {
  const r = ringkasKurban(k);
  return [
    `*${k.judul}*`, masjid, '',
    ...(k.keterangan ? [k.keterangan, ''] : []),
    ...(k.hewan || []).map(h => `• ${h.nama} ${fmt(h.per_slot)} per slot: ${sisaSlot(h) ? `sisa ${sisaSlot(h)} dari ${h.slot} slot` : 'penuh'}`),
    '', r.penuh ? 'Alhamdulillah, semua slot sudah terisi.' : 'Yang ingin ikut, silakan ambil slotnya di sini:',
    urlKurban(k.kode),
  ].join('\n');
};

export const teksIkutKurbanWa = (k, baris) => `Assalamualaikum, saya ingin ikut patungan kurban "${k.judul}" di ${k.nama}.\n\n${baris.map(h => `• ${h.nama}: ${h.ambil} slot (${fmt(h.ambil * h.per_slot)})`).join('\n')}\n\nKurban atas nama: `;

export const teksIngatkanKurban = ({ p, h, k, masjid, tanggal }) => {
  const u = uangPeserta(p, h);
  return `Assalamualaikum ${p.pemesan}, terima kasih sudah ikut "${k.judul}" di ${masjid}.\n\n${h.nama}, atas nama ${p.atas_nama}.\nBiaya: ${fmt(u.tagihan)}\nSudah dibayar: ${fmt(u.dibayar)}\nKekurangan: ${fmt(u.kurang)}\n\n${tanggal ? `Mohon dilunasi paling lambat ${tanggal}, boleh dicicil. ` : 'Boleh dicicil. '}Semoga kurbannya diterima Allah.`;
};

// Daftar nama per hewan, untuk dibacakan saat penyembelihan atau dikirim ke grup panitia.
export const daftarNama = k => (k?.hewan || []).map(h => ({ hewan: h, orang: (k.peserta || []).filter(p => p.masuk && p.hewan_id === h.id) }));
export const teksDaftarNama = (k, masjid) => [`*${k.judul}*`, masjid, ...daftarNama(k).flatMap(({ hewan, orang }) => [
  '', `*${hewan.nama}* (${orang.length} dari ${hewan.slot})`, ...(orang.length ? orang.map((p, i) => `${i + 1}. ${p.atas_nama}`) : ['Belum ada peserta']),
])].join('\n');

// Isian laporan transfer. Dana tujuannya dibaca server saat pengurus menyetujui (SQL 55).
export const itemKurban = ({ k, p, h, dana, nominal }) => ({
  jenis: 'donasi',
  label: `Kurban ${h.nama}: ${p.atas_nama}`,
  nominal,
  meta: { fund_id: k.fund_id, dana_nama: dana?.nama || '', income_category: { id: 'KURBAN', name: 'Kurban' }, kurban_id: k.id, kurban_peserta_id: p.id },
});

export const cekFormKurban = f => {
  if (!String(f.judul || '').trim()) return 'Isi namanya, contoh: Kurban 1448 H';
  if (!f.fund_id) return 'Pilih dana tujuannya';
  if (f.wa && !/^62\d{7,13}$/.test(f.wa)) return 'Nomor WA panitia belum benar';
  if (!(f.hewan || []).length) return 'Isi minimal satu hewan';
  for (const h of f.hewan) {
    if (!String(h.nama || '').trim()) return 'Isi nama tiap hewan, contoh: Sapi 1';
    if (!(angka(h.slot) >= 1 && angka(h.slot) <= slotMaks(h.jenis))) return `Slot ${h.nama} harus 1 sampai ${slotMaks(h.jenis)}`;
    if (!(angka(h.harga) >= 1)) return `Isi harga perkiraan ${h.nama}`;
  }
  return '';
};
