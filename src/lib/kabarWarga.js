import { supabase } from './supabase';
import { sendPushBroadcast } from './pushNotifications';

// Notifikasi HP untuk warga sesudah pengurus memproses pembayaran, pinjaman, atau penarikannya.
// Tanpa jumlah uang dan tanpa alasan penolakan, karena layar kunci HP bisa dilihat orang lain.
const TRANSFER = '/transaksi', PINJAMAN = '/pinjaman', TABUNGAN = '/simpanan';
export const KABAR_WARGA = {
  transfer_dicatat: { title: 'Pembayaran sudah dicatat', body: 'Transfer Anda sudah diterima dan dicatat pengurus. Ketuk untuk melihat.', url: TRANSFER, tabel: 'transfer_reports', status: 'DIPROSES' },
  transfer_ditolak: { title: 'Bukti transfer perlu diperiksa', body: 'Pengurus belum bisa mencatat transfer Anda. Ketuk untuk melihat alasannya.', url: `${TRANSFER}?buka=laporan`, tabel: 'transfer_reports', status: 'DRAFT' },
  pinjaman_disetujui: { title: 'Pinjaman disetujui', body: 'Pengajuan pinjaman Anda disetujui dan menunggu dicairkan. Ketuk untuk melihat.', url: PINJAMAN, tabel: 'loans', status: 'DISETUJUI' },
  pinjaman_ditolak: { title: 'Pengajuan pinjaman belum disetujui', body: 'Ketuk untuk melihat keterangan dari pengurus.', url: PINJAMAN, tabel: 'loans', status: 'DITOLAK' },
  pinjaman_cair: { title: 'Pinjaman sudah dicairkan', body: 'Pengurus sudah mencatat pencairan pinjaman Anda. Ketuk untuk melihat.', url: PINJAMAN },
  penarikan_disetujui: { title: 'Penarikan disetujui', body: 'Penarikan tabungan Anda disetujui dan menunggu dicairkan. Ketuk untuk melihat.', url: TABUNGAN, tabel: 'withdrawals', status: 'DISETUJUI' },
  penarikan_ditolak: { title: 'Penarikan belum disetujui', body: 'Ketuk untuk melihat keterangan dari pengurus.', url: TABUNGAN, tabel: 'withdrawals', status: 'DITOLAK' },
  penarikan_cair: { title: 'Penarikan sudah dicairkan', body: 'Pengurus sudah mencatat pencairan tabungan Anda. Ketuk untuk melihat.', url: TABUNGAN },
};

const bacaStatus = async (tabel, tenantId, id) => {
  const { data, error } = await supabase.from(tabel).select('status').eq('tenant_id', tenantId).eq('id', id).maybeSingle();
  if (error) throw error;
  return data?.status;
};

// Jenis yang punya `tabel` disimpan di belakang layar, jadi statusnya dipastikan dulu di server.
// Gagal mengirim tidak membatalkan apa pun: statusnya tetap terlihat di aplikasi.
export async function kabariWarga(jenis, { tenantId, wargaId, id }, { baca = bacaStatus, kirim = sendPushBroadcast, tunggu = ms => new Promise(r => setTimeout(r, ms)) } = {}) {
  const k = KABAR_WARGA[jenis];
  if (!k || !tenantId || !wargaId) return false;
  try {
    let pasti = !k.tabel;
    for (let i = 0; !pasti && i < 5; i++) {
      await tunggu(600 * (i + 1));
      pasti = await baca(k.tabel, tenantId, id).then(s => s === k.status, () => false);
    }
    if (!pasti) return false;
    await kirim({ tenant_id: tenantId, target_mode: 'user_ids', user_ids: [wargaId], type: jenis, title: k.title, body: k.body, url: k.url });
    return true;
  } catch (err) {
    console.warn('[Push] Kabar ke warga tidak terkirim:', err?.message || err);
    return false;
  }
}
