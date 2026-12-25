// Inti fungsi pengingat-tagihan. Semua akses luar (database, kirim notifikasi) disuntikkan,
// jadi bisa dites tanpa jaringan: scripts/test-pengingat-tagihan.mjs.
import { isJadwalIuran, isPengingatCicilanAktif, notifikasiHariIni } from '../../../src/lib/pengingatTagihan.js';

// Tanggal & jam WIB (UTC+7, tanpa musim panas).
export const waktuWib = (now = new Date()) => {
  const wib = new Date(now.getTime() + 7 * 3600 * 1000).toISOString();
  return { today: wib.slice(0, 10), jam: Number(wib.slice(11, 13)) };
};

// db.ambil(tabel, kolom, filter) -> semua baris; db.klaim(baris) -> baris yang belum pernah dikirim.
// uji = true: hanya menghitung, tidak mencatat dan tidak mengirim apa pun.
export async function jalankanPengingat({ db, kirim, today, uji = false }) {
  const ringkas = { tanggal: today, uji, komunitas: 0, calon: 0, terkirim: 0, gagal: 0, galat: 0 };
  const pengaturan = (await db.ambil('settings',
    'tenant_id,nama_komunitas,iuran_aktif,sp_aktif,iuran_mulai,jenis_iuran,pengingat_tagihan',
    [['not', 'pengingat_tagihan', null]]))
    .filter(s => isJadwalIuran(s, today) || isPengingatCicilanAktif(s));

  for (const settings of pengaturan) {
    // Satu komunitas bermasalah tidak menghentikan komunitas lain.
    try {
      await kirimKomunitas({ db, kirim, today, uji, settings, ringkas });
      ringkas.komunitas += 1;
    } catch (err) {
      ringkas.galat += 1;
      console.error('[pengingat]', settings.tenant_id, err?.message || err);
    }
  }
  return ringkas;
}

async function kirimKomunitas({ db, kirim, today, uji, settings, ringkas }) {
  const t = ['eq', 'tenant_id', settings.tenant_id];
  const langganan = await db.ambil('push_subscriptions', 'id,user_id,endpoint,subscription', [t, ['eq', 'aktif', true]]);
  const penerima = [...new Set(langganan.map(s => s.user_id).filter(Boolean))];
  if (!penerima.length) return;

  const iuran = isJadwalIuran(settings, today);
  const cicilan = isPengingatCicilanAktif(settings);
  const [wargaList, transferReports, familyGroups, arisans, txns, loans] = await Promise.all([
    db.ambil('warga', 'id,aktif,status,iuran', [t]),
    db.ambil('transfer_reports', 'id,warga_id,status,items', [t]),
    iuran ? db.ambil('family_groups', 'id,admin_id,anggota', [t]) : [],
    iuran ? db.ambil('arisan', 'id,status,fund_id,round_started_at,participants', [t]) : [],
    iuran ? db.ambil('transaksi', 'id,warga_id,jenis_txn,dana,bulan', [t, ['eq', 'jenis_txn', 'IURAN'], ['eq', 'bulan', today.slice(0, 7)]]) : [],
    cicilan ? db.ambil('loans', 'id,warga_id,status,jumlah,sisa,tanggal,tgl_lunas,tanggal_dicairkan,jenis_pelunasan,jumlah_cicilan',
      [t, ['in', 'status', ['AKTIF', 'TERLAMBAT']]]) : [],
  ]);
  const payments = loans.length
    ? await db.ambil('payments', 'id,loan_id,tanggal,jumlah,jumlah_bayar,total_bayar,created_at', [t, ['in', 'loan_id', loans.map(l => l.id)]])
    : [];

  const aktif = new Set(wargaList.filter(w => w.aktif !== false && w.status !== 'pending_join' && w.status !== 'rejected').map(w => w.id));
  const tugas = penerima.filter(id => aktif.has(id)).flatMap(wargaId => notifikasiHariIni({
    wargaId, today, settings, wargaList, familyGroups, arisans, txns, transferReports, loans, payments,
  }).map(n => ({ ...n, wargaId })));
  ringkas.calon += tugas.length;
  if (uji || !tugas.length) return;

  // Dicatat DULU baru dikirim: panggilan ulang di hari yang sama tidak mengirim dua kali.
  const baru = new Set((await db.klaim(tugas.map(n => ({
    tenant_id: settings.tenant_id, user_id: n.wargaId, jenis: n.jenis, kunci: n.kunci,
  })))).map(k => `${k.user_id}|${k.jenis}`));

  for (const n of tugas.filter(x => baru.has(`${x.wargaId}|${x.jenis}`))) {
    for (const sub of langganan.filter(s => s.user_id === n.wargaId)) {
      const hasil = await kirim(sub.subscription, {
        title: settings.nama_komunitas ? `${n.judul} · ${settings.nama_komunitas}` : n.judul,
        body: n.isi, url: n.url, type: `pengingat_${n.jenis}`, badgeCount: 1,
      });
      if (hasil.ok) ringkas.terkirim += 1;
      else {
        ringkas.gagal += 1;
        // 404/410 = langganan sudah dihapus oleh HP-nya.
        if (hasil.status === 404 || hasil.status === 410) await db.matikan(sub.id);
      }
    }
  }
}
