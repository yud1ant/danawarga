// Kartu pinjaman per warga dan rekap pinjaman per warga. Hanya membaca data.
// Cicilan pokok diambil dari tabel payments (semua punya loan_id).
// Jasa/admin diambil dari transaksi dana JASA_ADMIN milik warga (tidak selalu punya loan_id).

const toAmount = (value) => {
  const amount = Number(value);
  return Number.isFinite(amount) ? amount : 0;
};

// Sama dengan aturan lama di PinjamanDetail: nilai pertama yang > 0.
export const getPaymentAmount = (payment = {}) => {
  const values = [payment.jumlah_bayar, payment.jumlah, payment.total_bayar, payment.pokok, payment.nominal]
    .map(v => Number(v))
    .filter(v => Number.isFinite(v) && v > 0);
  return values[0] || 0;
};

export const ACTIVE_LOAN_STATUSES = ['AKTIF', 'TERLAMBAT'];
// Pinjaman yang uangnya sudah keluar: dihitung ke "total dipinjam".
export const DISBURSED_LOAN_STATUSES = ['AKTIF', 'TERLAMBAT', 'LUNAS'];

const byOldest = (a, b) => (
  String(a?.tanggal || '').slice(0, 10).localeCompare(String(b?.tanggal || '').slice(0, 10))
  || String(a?.created_at || '').localeCompare(String(b?.created_at || ''))
  || String(a?.id || '').localeCompare(String(b?.id || ''))
);
const byNewest = (a, b) => byOldest(b, a);

const isJasaAdmin = (txn = {}) => txn?.dana === 'JASA_ADMIN' && txn?.jenis === 'MASUK';

export const getKartuPinjaman = (loans = [], payments = [], txns = [], wargaId = '') => {
  const result = {
    loans: [],
    cicilan: [],
    totalDipinjam: 0,
    totalDibayar: 0,
    totalSisa: 0,
    countAktif: 0,
    countLunas: 0,
    countDitolak: 0,
    countProses: 0,
    totalJasa: 0,
    countJasa: 0,
  };
  if (!wargaId) return result;

  const myLoans = (loans || []).filter(loan => loan?.warga_id === wargaId);
  const loanById = new Map(myLoans.map(loan => [loan.id, loan]));
  const paymentsByLoan = new Map();
  (payments || []).forEach(payment => {
    if (!loanById.has(payment?.loan_id)) return;
    const list = paymentsByLoan.get(payment.loan_id) || [];
    list.push(payment);
    paymentsByLoan.set(payment.loan_id, list);
  });

  const cicilan = [];
  result.loans = [...myLoans].sort(byNewest).map(loan => {
    const jumlah = toAmount(loan.jumlah);
    const sisa = Math.max(0, toAmount(loan.sisa));
    const disbursed = DISBURSED_LOAN_STATUSES.includes(loan.status);
    const loanPayments = [...(paymentsByLoan.get(loan.id) || [])].sort(byOldest);
    const dibayarSistem = loanPayments.reduce((sum, p) => sum + getPaymentAmount(p), 0);
    const dibayar = disbursed ? Math.max(0, jumlah - sisa) : 0;
    const sebelumAplikasi = disbursed ? Math.max(0, dibayar - dibayarSistem) : 0;

    if (disbursed) {
      result.totalDipinjam += jumlah;
      result.totalDibayar += dibayar;
      if (ACTIVE_LOAN_STATUSES.includes(loan.status)) {
        result.totalSisa += sisa;
        result.countAktif += 1;
      } else {
        result.countLunas += 1;
      }
    } else if (loan.status === 'DITOLAK') {
      result.countDitolak += 1;
    } else {
      result.countProses += 1;
    }

    // Riwayat cicilan dengan sisa pinjaman itu setelah tiap pembayaran.
    let sisaBerjalan = jumlah;
    if (sebelumAplikasi > 0) {
      sisaBerjalan -= sebelumAplikasi;
      cicilan.push({
        id: `${loan.id}:sebelum-aplikasi`, loan, payment: null, tanggal: '', created_at: '',
        jumlah: sebelumAplikasi, sisa: Math.max(0, sisaBerjalan), sebelumAplikasi: true,
      });
    }
    loanPayments.forEach(payment => {
      const amount = getPaymentAmount(payment);
      sisaBerjalan -= amount;
      cicilan.push({
        id: payment.id, loan, payment, tanggal: payment.tanggal, created_at: payment.created_at,
        jumlah: amount, sisa: Math.max(0, sisaBerjalan), sebelumAplikasi: false,
      });
    });

    return {
      loan,
      jumlah,
      sisa: disbursed ? sisa : 0,
      dibayar,
      pct: disbursed && jumlah > 0 ? Math.round((dibayar / jumlah) * 100) : 0,
      countCicilan: loanPayments.length,
    };
  });

  // Baris "sebelum aplikasi" diletakkan sebelum cicilan pertama pinjamannya:
  // pakai tanggal pinjaman sebagai tanggal urutnya.
  result.cicilan = cicilan.sort((a, b) => {
    const key = (row) => (row.sebelumAplikasi ? { ...row, tanggal: row.loan.tanggal, created_at: '' } : row);
    return byOldest(key(a), key(b));
  });

  (txns || []).forEach(txn => {
    if (txn?.warga_id !== wargaId || !isJasaAdmin(txn)) return;
    result.totalJasa += toAmount(txn.jumlah);
    result.countJasa += 1;
  });
  return result;
};

// Rekap per warga untuk daftar admin/bendahara.
// statusFilter: 'SEMUA' atau status pinjaman; warga ditampilkan bila punya pinjaman berstatus itu.
export const getRekapPinjamanPerWarga = (loans = [], statusFilter = 'SEMUA') => {
  const byWarga = new Map();
  (loans || []).forEach(loan => {
    if (!loan?.warga_id) return;
    const row = byWarga.get(loan.warga_id) || {
      warga_id: loan.warga_id,
      nama: loan.nama_peminjam || '',
      statuses: new Set(),
      countPinjaman: 0,
      countAktif: 0,
      countLunas: 0,
      countDitolak: 0,
      totalDipinjam: 0,
      totalSisa: 0,
      terbaru: '',
    };
    row.statuses.add(loan.status);
    row.countPinjaman += 1;
    const jumlah = toAmount(loan.jumlah);
    if (DISBURSED_LOAN_STATUSES.includes(loan.status)) row.totalDipinjam += jumlah;
    if (ACTIVE_LOAN_STATUSES.includes(loan.status)) {
      row.countAktif += 1;
      row.totalSisa += Math.max(0, toAmount(loan.sisa));
    }
    if (loan.status === 'LUNAS') row.countLunas += 1;
    if (loan.status === 'DITOLAK') row.countDitolak += 1;
    if (String(loan.tanggal || '') >= row.terbaru) {
      row.terbaru = String(loan.tanggal || '');
      if (loan.nama_peminjam) row.nama = loan.nama_peminjam;
    }
    byWarga.set(loan.warga_id, row);
  });

  const rows = [...byWarga.values()]
    .filter(row => statusFilter === 'SEMUA' || row.statuses.has(statusFilter))
    .map(row => {
      const clean = { ...row };
      delete clean.statuses;
      return clean;
    })
    .sort((a, b) => (b.totalSisa - a.totalSisa) || (b.totalDipinjam - a.totalDipinjam) || a.nama.localeCompare(b.nama));

  const disbursed = (loans || []).filter(loan => DISBURSED_LOAN_STATUSES.includes(loan?.status));
  const active = disbursed.filter(loan => ACTIVE_LOAN_STATUSES.includes(loan.status));
  return {
    rows,
    ringkasan: {
      totalDipinjam: disbursed.reduce((sum, loan) => sum + toAmount(loan.jumlah), 0),
      countDipinjam: disbursed.length,
      totalSisa: active.reduce((sum, loan) => sum + Math.max(0, toAmount(loan.sisa)), 0),
      countAktif: active.length,
      countPeminjamAktif: new Set(active.map(loan => loan.warga_id)).size,
    },
  };
};
