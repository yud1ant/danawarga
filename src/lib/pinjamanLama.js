// Memindahkan simpan pinjam dari buku lama. Hanya hitungan, tidak menyimpan dan tidak mengubah saldo.
// Diuji: scripts/test-pinjaman-lama.mjs.
export const TANDA_BUKU_LAMA = 'Dari buku lama';
export const dariBukuLama = loan => String(loan?.keterangan || '').startsWith(TANDA_BUKU_LAMA);

const angka = v => Math.max(0, Math.floor(Number(v) || 0));
const cicilan = v => Math.max(1, angka(v) || 1);

// Sisa bunga menurut hitungan bunga tetap. Admin boleh menggantinya bila bukunya berbeda.
export const sisaBungaHitung = f => Math.max(0, angka(f.bunga_bulan) * cicilan(f.cicilan) - angka(f.bunga_sudah));

// Isian formulir -> kolom pinjaman, atau { error }. Yang belum dibayar saja yang nanti ditagih di aplikasi.
export const susunPinjamanLama = (f = {}) => {
  const jumlah = angka(f.jumlah);
  const sudah = angka(f.sudah_bayar);
  const n = cicilan(f.cicilan);
  if (!f.warga_id) return { error: 'Pilih warga peminjam' };
  if (jumlah <= 0) return { error: 'Isi jumlah pinjaman awal' };
  if (sudah > jumlah) return { error: 'Yang sudah dibayar tidak boleh melebihi jumlah pinjaman awal' };
  if (!f.tanggal) return { error: 'Isi tanggal pinjaman' };
  if (f.admin === 'ada' && !f.admin_status) return { error: 'Pilih biaya adminnya sudah dibayar atau belum' };
  const admin = f.admin === 'ada' && f.admin_status === 'belum' ? angka(f.admin_jumlah) : 0;
  if (f.admin === 'ada' && f.admin_status === 'belum' && admin <= 0) return { error: 'Isi biaya admin yang belum dibayar' };

  const sisa = jumlah - sudah;
  let bunga = {};
  let sisaBunga = 0;
  if (f.bunga === 'ada') {
    const perBulan = angka(f.bunga_bulan);
    if (perBulan <= 0) return { error: 'Isi bunga per bulan' };
    if (!angka(f.cicilan)) return { error: 'Isi lama cicilan' };
    const terbayar = angka(f.bunga_sudah);
    const hitung = sisaBungaHitung(f);
    sisaBunga = f.bunga_sisa === '' || f.bunga_sisa == null ? hitung : angka(f.bunga_sisa);
    // Sisa yang diganti admin dibagi rata ke cicilan yang tersisa.
    const cicilanSisa = Math.max(1, n - Math.floor(sudah / (jumlah / n) + 1e-9));
    bunga = {
      bunga_persen: Math.round((perBulan / jumlah) * 10000) / 100,
      bunga_per_bulan: sisaBunga === hitung ? perBulan : Math.ceil(sisaBunga / cicilanSisa),
      bunga_total: terbayar + sisaBunga,
      bunga_terbayar: terbayar,
    };
  }
  // Tagihan di aplikasi selalu mengikuti pembayaran pokok, jadi sisa biaya tanpa sisa pokok tidak bisa ditagih.
  if (sisa === 0 && (admin > 0 || sisaBunga > 0)) {
    return { error: 'Pokoknya sudah lunas, jadi tidak perlu dicatat di sini. Kalau sisa biayanya dibayar, catat sebagai pemasukan Lain-lain.' };
  }
  const catatan = String(f.catatan || '').trim();
  return {
    baris: {
      jumlah, sisa, status: sisa > 0 ? 'AKTIF' : 'LUNAS',
      jenis_pelunasan: 'angsur', jumlah_cicilan: n,
      admin_fee: admin, admin_fee_lunas: admin <= 0,
      ...bunga,
      tujuan: String(f.tujuan || '').trim() || 'Pinjaman lama',
      keterangan: catatan ? `${TANDA_BUKU_LAMA}. ${catatan}` : TANDA_BUKU_LAMA,
    },
  };
};

const sumTxn = (txns, cocok) => (txns || []).reduce((n, t) => n + (cocok(t) ? Number(t.jumlah) || 0 : 0), 0);

// Banyaknya tabungan dan pinjaman yang dicatat dari buku lama. Bertambah sesudah dicocokkan = ada yang terlewat.
export const jumlahCatatanLama = (txns = [], loans = []) => (txns || []).filter(t => t?.jenis_txn === 'SIMPANAN' && t.metadata?.buku_lama).length
  + (loans || []).filter(dariBukuLama).length;

// Status langkah "Pindahkan simpan pinjam" dari penanda kartu: belum | siap (semua dicatat, uang belum dihitung) | terlewat | beres.
export const statusSpLama = (flags = {}, { saldoAwal = false, lama = 0 } = {}) => {
  if (flags.spCocok || saldoAwal) return Number.isFinite(flags.spLama) && lama > flags.spLama ? 'terlewat' : 'beres';
  return flags.spTabungan && flags.spPinjaman ? 'siap' : 'belum';
};

// Warga yang tabungannya belum dicatat, untuk diperiksa dengan buku. nol = id warga yang diisi 0 (tidak punya tabungan).
export const belumAdaTabungan = (wargaList = [], txns = [], nol = []) => {
  const punya = new Set([...(nol || []), ...(txns || []).filter(t => t?.jenis_txn === 'SIMPANAN' && t.dana === 'SP').map(t => t.warga_id)]);
  return (wargaList || []).filter(w => w && w.aktif !== false && !['pending', 'pending_join'].includes(w.status) && !punya.has(w.id))
    .map(w => w.nama || 'Warga').sort((a, b) => a.localeCompare(b, 'id-ID'));
};

// Isi layar pengecekan sebelum "Ya, yakin": siapa saja yang sudah dicatat beserta jumlahnya, dan siapa yang belum.
// jenis = 'tabungan' atau 'pinjaman'. Jumlahnya sama dengan ringkasan di bawah.
export const daftarPeriksaSp = (jenis, { wargaList = [], txns = [], loans = [], nol = [] } = {}) => {
  const jumlah = new Map();
  const tambah = (id, nilai) => jumlah.set(id, (jumlah.get(id) || 0) + (Number(nilai) || 0));
  if (jenis === 'tabungan') {
    (nol || []).forEach(id => tambah(id, 0));
    (txns || []).filter(t => t?.jenis_txn === 'SIMPANAN' && t.dana === 'SP').forEach(t => tambah(t.warga_id, t.jumlah));
  } else (loans || []).filter(l => ['AKTIF', 'TERLAMBAT'].includes(l?.status)).forEach(l => tambah(l.warga_id, l.sisa));
  const nama = new Map((wargaList || []).filter(Boolean).map(w => [w.id, w.nama || 'Warga']));
  const urut = (a, b) => a.localeCompare(b, 'id-ID');
  const sudah = [...jumlah].map(([id, n]) => ({ id, nama: nama.get(id) || 'Warga', jumlah: n })).sort((a, b) => urut(a.nama, b.nama));
  return {
    sudah,
    belum: (wargaList || []).filter(w => w && w.aktif !== false && !['pending', 'pending_join'].includes(w.status) && !jumlah.has(w.id)).map(w => w.nama || 'Warga').sort(urut),
    total: sudah.reduce((n, x) => n + x.jumlah, 0),
  };
};

// Ringkasan simpan pinjam untuk dicocokkan. saldo = saldo kas SP (uang yang ada + yang sedang dipinjam).
export const ringkasSpLama = ({ txns = [], loans = [], saldo = 0, piutang = 0 } = {}) => {
  const simpanan = t => t?.jenis_txn === 'SIMPANAN' && t.dana === 'SP';
  const aktif = (loans || []).filter(l => ['AKTIF', 'TERLAMBAT'].includes(l?.status));
  return {
    penabung: new Set((txns || []).filter(simpanan).map(t => t.warga_id)).size,
    tabungan: sumTxn(txns, simpanan),
    peminjam: new Set(aktif.map(l => l.warga_id)).size,
    dipinjam: aktif.reduce((n, l) => n + (Number(l.sisa) || 0), 0),
    saldo: Number(saldo) || 0,
    menurut: Math.round((Number(saldo) || 0) - (Number(piutang) || 0)),
    lama: jumlahCatatanLama(txns, loans),
    saldoAwal: (txns || []).some(t => t?.jenis_txn === 'SALDO_AWAL' && t.dana === 'SP'),
  };
};

// Selisih uang yang ada dengan catatan: > 0 dicatat sebagai saldo awal, 0 cocok, < 0 bukunya diperiksa dulu.
export const selisihSpLama = (ringkas, ada) => angka(ada) - ringkas.menurut;
