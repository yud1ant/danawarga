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
  if (jumlah <= 0) return { error: 'Isi pokok awal pinjaman' };
  if (sudah > jumlah) return { error: 'Pokok yang sudah dibayar tidak boleh melebihi pokok awal' };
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

// Ringkasan simpan pinjam untuk dicocokkan. saldo = saldo kas SP (uang yang ada + yang sedang dipinjam).
export const ringkasSpLama = ({ txns = [], loans = [], saldo = 0, piutang = 0 } = {}) => {
  const simpanan = t => t?.jenis_txn === 'SIMPANAN' && t.dana === 'SP';
  const aktif = (loans || []).filter(l => ['AKTIF', 'TERLAMBAT'].includes(l?.status));
  return {
    penabung: new Set((txns || []).filter(simpanan).map(t => t.warga_id)).size,
    tabungan: sumTxn(txns, simpanan),
    peminjam: new Set(aktif.map(l => l.warga_id)).size,
    dipinjam: aktif.reduce((n, l) => n + (Number(l.sisa) || 0), 0),
    menurut: Math.round((Number(saldo) || 0) - (Number(piutang) || 0)),
    saldoAwal: (txns || []).some(t => t?.jenis_txn === 'SALDO_AWAL' && t.dana === 'SP'),
  };
};

// Selisih uang yang ada dengan catatan: > 0 dicatat sebagai saldo awal, 0 cocok, < 0 bukunya diperiksa dulu.
export const selisihSpLama = (ringkas, ada) => angka(ada) - ringkas.menurut;
