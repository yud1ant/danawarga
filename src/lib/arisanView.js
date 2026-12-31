// Rumus tampilan halaman Arisan. Hanya membaca data; tidak pernah menulis saldo,
// transaksi, atau data arisan.
import {
  fmt,
  getArisanAcceptedParticipants,
  getArisanHistoryMonth,
  getArisanMonthlyDrawHistory,
  getArisanParticipantSlots,
  getArisanPayoutDue,
  getArisanRemainingSlots,
  getArisanRoundHistory,
  getArisanRoundNo,
  getArisanWinnersPerDraw,
} from '../utils.js';

const BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
const angka = (v) => Number(v) || 0;
const txnMonth = (t = {}) => t.bulan || t.tanggal?.slice(0, 7) || t.tgl?.slice(0, 7) || t.created_at?.slice(0, 7) || '';

export const fundIdArisan = (arisan = {}) => arisan?.fund_id || (arisan?.id ? `FUND-${arisan.id}` : '');
export const namaBulan = (ym = '') => {
  const [y, m] = String(ym).split('-');
  return BULAN[Number(m) - 1] ? `${BULAN[Number(m) - 1]} ${y}` : '-';
};
export const namaTanggal = (ymd = '') => `${Number(String(ymd).slice(8, 10))} ${namaBulan(String(ymd).slice(0, 7))}`;
export const geserBulan = (ym, n) => {
  const [y, m] = ym.split('-').map(Number);
  const total = y * 12 + (m - 1) + n;
  return `${Math.floor(total / 12)}-${String((total % 12) + 1).padStart(2, '0')}`;
};

// Bulan setoran pertama putaran ini di aplikasi. Kosong = ikut bulan mulai iuran komunitas (grup lama).
export const bulanMulaiArisan = (arisan) => String(arisan?.round_started_at || '').slice(0, 7);
// Jumlah orang pada arisan yang dilanjutkan dari buku. Disimpan di entri iuran arisannya (settings.jenis_iuran)
// dan hanya berlaku untuk putaran saat angka itu diisi. 0 = tidak dikunci.
export const jumlahOrang = (settings, arisan) => {
  const j = (settings?.jenis_iuran || []).find(x => x?.arisan_id && x.arisan_id === arisan?.id)?.jumlah_peserta;
  return j && j.putaran === getArisanRoundNo(arisan) ? j.n : 0;
};
// Pesan penolakan bila menambah ids membuat peserta melebihi angka itu. Kosong = boleh.
export const pesanPenuh = (settings, arisan, ids = []) => {
  const n = jumlahOrang(settings, arisan);
  if (!n) return '';
  const ikut = new Set(getArisanAcceptedParticipants(arisan).map(p => p.warga_id));
  const sudah = ikut.size;
  ids.forEach(id => ikut.add(id));
  return ikut.size > n && ikut.size > sudah ? `Arisan ini diisi ${n} orang. Ubah dulu jumlahnya di Edit grup.` : '';
};

// Saran bulan kocokan berikutnya: tanggal kocok bulan ini yang sudah lewat berarti bulan depan.
export const bulanKocokBerikut = (hariIni, tgl) => geserBulan(hariIni.slice(0, 7), Number(tgl) >= 1 && Number(hariIni.slice(8, 10)) > Number(tgl) ? 1 : 0);
export const mulaiArisan = (ym) => `${ym}-01T12:00:00.000Z`; // tengah hari UTC: bulannya sama di HP dan di server

export const STATUS_ARISAN = { RECRUITING: 'Mencari peserta', ACTIVE: 'Berjalan', CLOSED: 'Putaran selesai' };
export const STATUS_PESERTA = { ACCEPTED: 'Ikut', INVITED: 'Diundang', REJECTED: 'Menolak', EXPIRED: 'Undangan lewat' };

// Satu laporan bisa membayar beberapa bulan sekaligus, dan bisa dikirim untuk anggota keluarga lain.
const pemilikItem = (report, item) => item.meta?.target_warga_id || report.warga_id;
const jumlahBulan = (item) => (Array.isArray(item.meta?.bulan) ? Math.max(1, item.meta.bulan.length) : 1);

const itemLaporanCocok = (report, item, arisan, month) => {
  const fundId = fundIdArisan(arisan);
  const meta = item.meta || {};
  const cocok = (
    (item.jenis === 'arisan' && meta.arisan_id === arisan.id) ||
    (item.jenis === 'iuran' && (meta.arisan_id === arisan.id || meta.dana === fundId)) ||
    item.arisan_id === arisan.id ||
    item.dana === fundId
  );
  if (!cocok) return false;
  const bulanItem = meta.bulan || item.bulan || report.submitted_at?.slice(0, 7) || report.created_at?.slice(0, 7) || '';
  if (!(Array.isArray(bulanItem) ? bulanItem : [bulanItem]).includes(month)) return false;
  return !meta.round_no || Number(meta.round_no) === getArisanRoundNo(arisan);
};

// Status setoran setiap peserta untuk satu bulan, yang belum setor di atas.
export const setoranBulan = ({ arisan, month, txns = [], transferReports = [], wargaList = [] }) => {
  const fundId = fundIdArisan(arisan);
  const roundNo = getArisanRoundNo(arisan);
  // Hanya setoran (IURAN); pencairan ke pemenang di dompet yang sama bukan setoran.
  const setoran = (txns || []).filter(t => t.jenis_txn === 'IURAN' && t.dana === fundId && txnMonth(t) === month
    && (!t.arisan_id || t.arisan_id === arisan.id) && (!t.round_no || Number(t.round_no) === roundNo));
  const menunggu = (transferReports || []).filter(r => r.status === 'MENUNGGU_KONFIRMASI');
  const rank = { unpaid: 0, pending: 1, paid: 2 };

  return getArisanAcceptedParticipants(arisan).map(p => {
    const milik = setoran.filter(t => t.warga_id === p.warga_id);
    const slots = getArisanParticipantSlots(p);
    const wajib = angka(arisan.nominal) * slots;
    const masuk = milik.reduce((s, t) => s + angka(t.jumlah), 0);
    const pending = menunggu.reduce((s, r) => s + (r.items || [])
      .filter(it => pemilikItem(r, it) === p.warga_id && itemLaporanCocok(r, it, arisan, month))
      .reduce((n, it) => n + angka(it.nominal) / jumlahBulan(it), 0), 0);
    return {
      id: p.warga_id,
      nama: wargaList.find(w => w.id === p.warga_id)?.nama || 'Warga',
      slots,
      menang: slots - getArisanRemainingSlots(arisan, p, roundNo),
      wajib,
      masuk,
      pending,
      kurang: Math.max(0, wajib - masuk - pending),
      tanggal: milik.map(t => t.tanggal || t.tgl || '').sort().at(-1) || '',
      status: masuk >= wajib ? 'paid' : masuk + pending >= wajib ? 'pending' : 'unpaid',
    };
  }).sort((a, b) => rank[a.status] - rank[b.status] || a.nama.localeCompare(b.nama, 'id-ID'));
};

// Jatah dan pencairan setiap pemenang putaran ini. Jumlah cair dihitung dari transaksi,
// jadi tetap benar walau catatan di data arisan tertinggal.
export const barisPencairan = ({ arisan, txns = [], wargaList = [] }) => {
  const fundId = fundIdArisan(arisan);
  const roundNo = getArisanRoundNo(arisan);
  const jatahBawaan = getArisanPayoutDue(arisan);
  const cair = (txns || []).filter(t => t.jenis_txn === 'PENGELUARAN' && t.dana === fundId
    && (t.arisan_id === arisan?.id || t.metadata?.arisan?.arisan_id === arisan?.id)
    && (!t.round_no || Number(t.round_no) === roundNo));

  return getArisanRoundHistory(arisan, roundNo).filter(h => h?.winner_id).map((h, idx) => {
    // Yang dapat di buku lama sudah menerima uangnya, jadi tidak punya jatah lagi di sini.
    const due = h.source === 'buku_lama' ? 0 : Math.max(0, angka(h.payout_due || jatahBawaan || h.amount));
    const dariTxn = cair.filter(t => (
      (h.id && t.metadata?.arisan?.history_id === h.id) ||
      (!h.id && t.warga_id === h.winner_id && !t.metadata?.arisan?.history_id)
    )).reduce((s, t) => s + angka(t.jumlah), 0);
    const paid = Math.max(angka(h.payout_paid), dariTxn);
    return {
      key: h.id || `${h.round_no || roundNo}-${h.period_no || idx + 1}-${h.winner_id}`,
      history_id: h.id || '',
      winner_id: h.winner_id,
      nama: wargaList.find(w => w.id === h.winner_id)?.nama || 'Pemenang',
      urutan: Number(h.winner_order || idx + 1),
      bulan: getArisanHistoryMonth(h),
      manual: Boolean(h.source && h.source !== 'draw'),
      due,
      paid,
      sisa: Math.max(0, due - paid),
    };
  });
};

// Pemenang yang ditandai manual dan tidak punya pencairan dianggap sudah menerima di luar aplikasi.
export const belumCair = (row) => row.sisa > 0 && !(row.manual && row.paid === 0);

// Pemenang putaran ini per bulan kocokan, terbaru di atas.
export const riwayatPemenang = (arisan, wargaList = []) => {
  const grup = [];
  getArisanRoundHistory(arisan).filter(h => h?.winner_id).forEach((h, idx) => {
    const bulan = getArisanHistoryMonth(h);
    const key = h.event_id || bulan || h.period_no || h.id || idx;
    let g = grup.find(x => x.key === key);
    if (!g) { g = { key, judul: h.source === 'buku_lama' ? 'Sudah dapat di buku lama' : bulan ? namaBulan(bulan) : `Kocokan ke-${h.period_no || idx + 1}`, items: [] }; grup.push(g); }
    g.items.push({ id: h.id || `${h.winner_id}-${idx}`, winner_id: h.winner_id, urutan: Number(h.winner_order || h.period_no || idx + 1), nama: wargaList.find(w => w.id === h.winner_id)?.nama || 'Pemenang' });
  });
  grup.forEach(g => g.items.sort((a, b) => a.urutan - b.urutan));
  return grup.reverse();
};

export const sisaTiket = (arisan) => getArisanAcceptedParticipants(arisan)
  .reduce((s, p) => s + getArisanRemainingSlots(arisan, p), 0);

export const tanggalKocok = (arisan, month) => {
  const tgl = Math.floor(Number(arisan?.tgl_kocok));
  if (!(tgl >= 1 && tgl <= 31)) return '';
  const [y, m] = month.split('-').map(Number);
  return `${month}-${String(Math.min(tgl, new Date(y, m, 0).getDate())).padStart(2, '0')}`;
};

// Jadwal kocokan berikutnya: bulan ini bila belum selesai, selain itu bulan depan.
export const kocokanBerikutnya = (arisan, today) => {
  if (arisan?.status === 'CLOSED' || sisaTiket(arisan) === 0) return null;
  const month = today.slice(0, 7);
  const selesai = getArisanMonthlyDrawHistory(arisan, month).length >= getArisanWinnersPerDraw(arisan);
  const tanggal = tanggalKocok(arisan, selesai ? geserBulan(month, 1) : month);
  return tanggal ? { tanggal, lewat: tanggal < today } : null;
};

// Bulan sebelum bulan berjalan yang belum lunas, dihitung sejak putaran dimulai.
// Aturannya sama dengan halaman bayar iuran: setoran dijumlah per bulan tagihan.
export const tunggakanSaya = ({ arisan, wargaId, today, txns = [], transferReports = [] }) => {
  const mulai = String(arisan?.round_started_at || '').slice(0, 7);
  const peserta = getArisanAcceptedParticipants(arisan).find(p => p.warga_id === wargaId);
  if (!mulai || !peserta) return [];
  const wajib = angka(arisan.nominal) * getArisanParticipantSlots(peserta);
  const hasil = [];
  for (let bulan = mulai, i = 0; bulan < today.slice(0, 7) && i < 120; bulan = geserBulan(bulan, 1), i += 1) {
    const b = bulan;
    const masuk = (txns || []).filter(t => t.jenis_txn === 'IURAN' && t.dana === fundIdArisan(arisan) && t.warga_id === wargaId && t.bulan === b)
      .reduce((s, t) => s + angka(t.jumlah), 0);
    const pending = (transferReports || []).some(r => r.status === 'MENUNGGU_KONFIRMASI'
      && (r.items || []).some(it => pemilikItem(r, it) === wargaId && itemLaporanCocok(r, it, arisan, b)));
    if (masuk < wajib && !pending) hasil.push(b);
  }
  return hasil;
};

export const pesanPengingat = ({ arisan, month, rows = [] }) => {
  const belum = rows.filter(r => r.status === 'unpaid');
  const tanggal = tanggalKocok(arisan, month);
  return [
    `*Pengingat setoran ${arisan.nama}*`,
    `Bulan ${namaBulan(month)}`,
    '',
    'Yang belum setor:',
    ...belum.map((r, i) => `${i + 1}. ${r.nama}${r.slots > 1 ? ` (${r.slots} slot/nama)` : ''}: ${fmt(r.kurang)}`),
    '',
    ...(tanggal ? [`Jadwal kocokan: ${namaTanggal(tanggal)}`] : []),
    'Mohon segera disetor. Abaikan pesan ini bila sudah membayar. Terima kasih.',
  ].join('\n');
};

export const pesanHasil = ({ arisan, month, winners = [] }) => [
  `*Hasil kocokan ${arisan.nama}*`,
  namaBulan(month),
  '',
  ...winners.map((w, i) => (winners.length > 1 ? `${i + 1}. ${w.nama}` : `Pemenang: ${w.nama}`)),
  '',
  `Jatah ${winners.length > 1 ? 'masing-masing ' : ''}${fmt(winners[0]?.due || getArisanPayoutDue(arisan))}`,
  'Selamat kepada pemenang!',
].join('\n');
