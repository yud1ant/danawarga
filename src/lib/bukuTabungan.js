// Buku tabungan satu warga: setoran dan penarikan simpanan (dana SP) dengan saldo berjalan.
// Rumus saldo sama dengan "Rekap Simpanan per Warga" di halaman SIMPIN:
// SIMPANAN MASUK dikurangi PENARIKAN, keduanya dana SP milik warga itu.
// Hanya membaca data; tidak mengubah apa pun.

const toAmount = (value) => {
  const amount = Number(value);
  return Number.isFinite(amount) ? amount : 0;
};

export const isSetoranSimpanan = (txn = {}) => (
  txn?.dana === 'SP' && txn?.jenis_txn === 'SIMPANAN' && txn?.jenis === 'MASUK'
);

export const isPenarikanSimpanan = (txn = {}) => (
  txn?.dana === 'SP' && txn?.jenis_txn === 'PENARIKAN'
);

// Urutan buku: tanggal paling lama dulu; tanggal sama diurutkan menurut waktu input.
const compareBuku = (a, b) => (
  String(a?.tanggal || '').slice(0, 10).localeCompare(String(b?.tanggal || '').slice(0, 10))
  || String(a?.created_at || '').localeCompare(String(b?.created_at || ''))
  || String(a?.id || '').localeCompare(String(b?.id || ''))
);

// Bulan transaksi (YYYY-MM), sama dengan getTxnMonth di halaman Laporan.
const txnMonth = (txn = {}) => String(txn?.tanggal || txn?._date || txn?.created_at || '').slice(0, 7);

// options.sampaiBulan ('YYYY-MM'): hanya transaksi sampai akhir bulan itu (untuk Laporan per periode).
// Penarikan yang menunggu hanya ditampilkan untuk buku terkini (tanpa sampaiBulan).
export const getBukuTabungan = (txns = [], withdrawals = [], wargaId = '', options = {}) => {
  const sampaiBulan = options?.sampaiBulan || '';
  const empty = {
    rows: [], totalSetor: 0, countSetor: 0, totalTarik: 0, countTarik: 0, saldo: 0,
    menunggu: [], totalMenunggu: 0,
  };
  if (!wargaId) return empty;

  const entries = (txns || [])
    .filter(txn => txn?.warga_id === wargaId && (isSetoranSimpanan(txn) || isPenarikanSimpanan(txn)))
    .filter(txn => !sampaiBulan || txnMonth(txn) <= sampaiBulan)
    .sort(compareBuku);

  let saldo = 0;
  const result = { ...empty, rows: [] };
  entries.forEach(txn => {
    const amount = toAmount(txn.jumlah);
    const isSetor = isSetoranSimpanan(txn);
    if (isSetor) {
      saldo += amount;
      result.totalSetor += amount;
      result.countSetor += 1;
    } else {
      saldo -= amount;
      result.totalTarik += amount;
      result.countTarik += 1;
    }
    result.rows.push({
      txn,
      setor: isSetor ? amount : 0,
      tarik: isSetor ? 0 : amount,
      saldo,
      keluarga: txn.jenis_simpanan === 'keluarga',
    });
  });
  result.saldo = saldo;
  if (sampaiBulan) return result;

  // Pengajuan yang belum cair: belum ada uang keluar, jadi tidak mengurangi saldo buku.
  // Penarikan keluarga bisa dibagi ke beberapa anggota (allocation): ambil porsi warga ini saja.
  result.menunggu = (withdrawals || [])
    .filter(wd => wd?.status === 'PENDING' || wd?.status === 'DISETUJUI')
    .map(wd => {
      const allocation = Array.isArray(wd.allocation) ? wd.allocation : [];
      if (allocation.length > 0) {
        const part = allocation
          .filter(item => item?.warga_id === wargaId)
          .reduce((sum, item) => sum + toAmount(item.jumlah), 0);
        return part > 0 ? { ...wd, jumlah: part } : null;
      }
      return wd.warga_id === wargaId ? wd : null;
    })
    .filter(Boolean)
    .sort(compareBuku);
  result.totalMenunggu = result.menunggu.reduce((sum, wd) => sum + toAmount(wd.jumlah), 0);
  return result;
};

// Saldo tabungan beberapa warga sekaligus (misal seluruh anggota keluarga untuk kepala keluarga).
// Dipakai untuk syarat "minimal saldo tabungan" saat mengajukan pinjaman.
// Sama dengan saldo buku tabungan: angsuran dan pencairan pinjaman tidak ikut.
export const getSaldoTabunganGabungan = (txns = [], wargaIds = []) => (
  [...new Set((wargaIds || []).filter(Boolean))]
    .reduce((total, wargaId) => total + getBukuTabungan(txns, [], wargaId).saldo, 0)
);
