// Pengingat tagihan (iuran & cicilan) tanpa nominal. Hanya membaca data.
// Satu sumber untuk kartu di Beranda DAN fungsi server pengingat-tagihan
// (dibundel oleh scripts/build-pengingat-function.mjs), supaya aturannya tidak pernah beda.
import { computeTunggakanIuran } from './tunggakanIuran.js';
import { addDays, getJadwalCicilan, STATUS_PINJAMAN_BERJALAN } from './tunggakanPinjaman.js';

export const HARI_SEBELUM_CICILAN = 3;
export const MAKS_TANGGAL_PENGINGAT = 2;
export const TANGGAL_TERAKHIR = 28; // Supaya selalu ada di semua bulan.

const BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
const namaBulan = month => `${BULAN[Number(month.slice(5, 7)) - 1]} ${month.slice(0, 4)}`;
const namaTanggal = date => `${Number(date.slice(8, 10))} ${namaBulan(date)}`;

// Bawaan mati: komunitas yang belum mengatur tidak mengirim apa pun.
export const normalisasiPengingat = (raw) => {
  const tanggal = [...new Set((Array.isArray(raw?.tanggal) ? raw.tanggal : [])
    .map(Number)
    .filter(d => Number.isInteger(d) && d >= 1 && d <= TANGGAL_TERAKHIR))]
    .sort((a, b) => a - b)
    .slice(0, MAKS_TANGGAL_PENGINGAT);
  return { iuran: raw?.iuran === true, tanggal: tanggal.length ? tanggal : [5], cicilan: raw?.cicilan === true };
};

export const isPengingatIuranAktif = settings => settings?.iuran_aktif !== false
  && normalisasiPengingat(settings?.pengingat_tagihan).iuran;
export const isPengingatCicilanAktif = settings => settings?.sp_aktif === true
  && normalisasiPengingat(settings?.pengingat_tagihan).cicilan;

export const ringkasanPengingat = (settings) => {
  const p = normalisasiPengingat(settings?.pengingat_tagihan);
  const isi = [
    isPengingatIuranAktif(settings) ? `Iuran tiap tanggal ${p.tanggal.join(' dan ')}` : '',
    isPengingatCicilanAktif(settings) ? 'cicilan' : '',
  ].filter(Boolean).join(', ');
  return isi ? isi[0].toUpperCase() + isi.slice(1) : 'Mati';
};

const laporanMenunggu = (reports = []) => (reports || []).filter(r => (
  String(r?.status || '').trim().toUpperCase().replace(/\s+/g, '_') === 'MENUNGGU_KONFIRMASI'
));

const iuranMenunggu = (reports, wargaId, fundId, month) => reports.some(r => {
  // Laporan lama tanpa rincian: lebih baik tidak mengingatkan daripada menagih yang sudah bayar.
  if (!Array.isArray(r.items) || r.items.length === 0) return r.warga_id === wargaId;
  return r.items.some(it => {
    const meta = it?.meta || {};
    if (it?.jenis !== 'iuran' && it?.jenis !== 'arisan') return false;
    if ((meta.target_warga_id || r.warga_id) !== wargaId) return false;
    if ((meta.dana || `FUND-${meta.arisan_id}`) !== fundId) return false;
    const bulan = [].concat(meta.bulan || []);
    return bulan.length === 0 || bulan.includes(month);
  });
});

const cicilanMenunggu = (reports, loan) => reports.some(r => {
  if (!Array.isArray(r.items) || r.items.length === 0) return r.warga_id === loan.warga_id;
  return r.items.some(it => it?.meta?.loan_id === loan.id);
});

// Iuran arisan hanya untuk peserta arisannya.
const wajibIuran = (jenis, wargaId, arisans) => {
  const arisan = (arisans || []).find(a => a.id === jenis.arisan_id || (a.fund_id || `FUND-${a.id}`) === jenis.fund_id);
  return !arisan || (arisan.participants || []).some(p => p?.warga_id === wargaId && p.status === 'ACCEPTED');
};

// Warga (atau anggota keluarganya, bila ia kepala keluarga) wajib iuran bulan itu dan belum bayar?
export const adaIuranBelumBayar = ({
  wargaId, month, wargaList = [], familyGroups = [], settings = {}, jenisIuran = settings?.jenis_iuran || [],
  arisans = [], txns = [], transferReports = [],
}) => {
  const keluarga = (familyGroups || []).find(f => f.admin_id === wargaId);
  const target = new Set([wargaId, ...(keluarga?.anggota || []).filter(a => a?.status !== 'inactive').map(a => a?.id)]);
  const menunggu = laporanMenunggu(transferReports);
  return (wargaList || [])
    .filter(w => target.has(w.id) && w.aktif !== false)
    .some(w => computeTunggakanIuran({
      warga: [w], txns, settings, arisans, familyGroups, months: [month],
      jenisIuran: jenisIuran.filter(j => wajibIuran(j, w.id, arisans)),
    }).some(r => r.tPerJenis.some(j => j.total > 0 && !iuranMenunggu(menunggu, w.id, j.fund_id, month))));
};

// Cicilan yang belum dibayar, dari H-3 sampai masa tenggang habis.
// Sesudah itu statusnya "nunggak" dan sudah ditampilkan di halaman pinjaman.
export const getCicilanDekat = ({ wargaId, today, loans = [], payments = [], transferReports = [] }) => {
  const menunggu = laporanMenunggu(transferReports);
  return (loans || [])
    .filter(l => l.warga_id === wargaId && STATUS_PINJAMAN_BERJALAN.includes(l.status) && Number(l.sisa) > 0 && !cicilanMenunggu(menunggu, l))
    .flatMap(l => getJadwalCicilan(l, payments, today)
      .filter(c => (c.status === 'mendatang' || c.status === 'tenggang') && addDays(c.jatuhTempo, -HARI_SEBELUM_CICILAN) <= today)
      .map(c => ({ loanId: l.id, ke: c.ke, jatuhTempo: c.jatuhTempo })))
    .sort((a, b) => a.jatuhTempo.localeCompare(b.jatuhTempo));
};

const pesanIuran = month => ({
  jenis: 'iuran', url: '/iuran', judul: 'Pengingat iuran',
  isi: `Iuran bulan ${namaBulan(month)} belum tercatat. Kalau sudah bayar, abaikan pesan ini.`,
});
const pesanCicilan = (c, today) => ({
  jenis: 'cicilan', url: '/pinjaman', judul: 'Pengingat cicilan',
  isi: c.jatuhTempo === today
    ? `Cicilan Anda jatuh tempo hari ini, ${namaTanggal(c.jatuhTempo)}. Kalau sudah bayar, abaikan pesan ini.`
    : `Cicilan Anda jatuh tempo ${namaTanggal(c.jatuhTempo)}. Kalau sudah bayar, abaikan pesan ini.`,
});

// Kartu di Beranda: iuran sejak tanggal pengingat sampai dibayar, cicilan sejak H-3.
// `kunci` berganti di tanggal pengingat berikutnya, jadi kartu yang ditutup muncul lagi saat itu.
export const kartuPengingat = (data) => {
  const { settings, today, wargaId } = data;
  if (!wargaId || !today) return [];
  const month = today.slice(0, 7);
  const hasil = [];
  if (isPengingatIuranAktif(settings)) {
    const tgl = normalisasiPengingat(settings.pengingat_tagihan).tanggal.filter(d => d <= Number(today.slice(8, 10))).pop();
    if (tgl && adaIuranBelumBayar({ ...data, month })) hasil.push({ ...pesanIuran(month), kunci: `iuran:${month}:${tgl}` });
  }
  if (isPengingatCicilanAktif(settings)) {
    getCicilanDekat(data).forEach(c => hasil.push({
      ...pesanCicilan(c, today), kunci: `cicilan:${c.loanId}:${c.jatuhTempo}:${today >= c.jatuhTempo ? 'H' : 'H-3'}`,
    }));
  }
  return hasil;
};

// Notifikasi HP: hanya tepat di tanggal pengingat (iuran) atau H-3 dan hari H (cicilan).
export const isJadwalIuran = (settings, today) => isPengingatIuranAktif(settings)
  && normalisasiPengingat(settings.pengingat_tagihan).tanggal.includes(Number(today.slice(8, 10)));

export const notifikasiHariIni = (data) => {
  const { settings, today } = data;
  const hasil = [];
  if (isJadwalIuran(settings, today) && adaIuranBelumBayar({ ...data, month: today.slice(0, 7) })) {
    hasil.push({ ...pesanIuran(today.slice(0, 7)), kunci: today });
  }
  if (isPengingatCicilanAktif(settings)) {
    // Beberapa cicilan di hari yang sama cukup satu notifikasi.
    const c = getCicilanDekat(data).find(x => x.jatuhTempo === today || addDays(x.jatuhTempo, -HARI_SEBELUM_CICILAN) === today);
    if (c) hasil.push({ ...pesanCicilan(c, today), kunci: today });
  }
  return hasil;
};
