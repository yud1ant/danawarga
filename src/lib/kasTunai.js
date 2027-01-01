// Uang kas ada di mana: tunai di bendahara atau di bank (SQL 62). Hanya catatan tempat uang;
// tidak ada fungsi di sini yang mengubah saldo dompet.
import { panggil } from './linkBukti';
import { supabase } from './supabase';
import { fmt, normalizeTxnMetadata } from '../utils';
import { isFundTransferTransaction } from './fundTransfer';

export const isKasTunaiAktif = settings => settings?.kas_tunai_aktif === true;

// Tunai/transfer tidak pernah terisi sendiri, menyala atau tidaknya Kas & Bank: pengurus harus memilih supaya tidak salah catat.
export const metodeAwal = () => '';
export const metodeSah = metode => ['cash', 'transfer', 'qris'].includes(metode);
export const PESAN_METODE = 'Pilih dulu: Tunai (Cash) atau Transfer.';

// Baris Tunai/Transfer di jendela rincian. null = tidak ditampilkan. Kolom metode juga berisi 'reguler' dan 'admin'
// pada banyak catatan; itu bukan cara bayar, jadi dilewati dan tidak pernah ditebak Tunai. Pencairan pinjaman dan
// penarikan menyimpan pilihannya di data pinjaman/penarikan. Saldo awal dan penyesuaian bukan uang masuk atau keluar.
const NAMA_METODE = { cash: 'Tunai', transfer: 'Transfer', qris: 'QRIS' };
const TANPA_UANG = ['SALDO_AWAL', 'PENYESUAIAN_REKONSILIASI'];
export const labelMetode = (item, { loans = [], withdrawals = [] } = {}) => {
  if (!item) return null;
  const meta = normalizeTxnMetadata(item.metadata);
  if (isFundTransferTransaction({ ...item, metadata: meta }) || item.status === 'DITOLAK' || TANPA_UANG.includes(item.jenis_txn)) return null;
  const ket = String(item.keterangan || '');
  const asal = meta.withdrawal_id ? withdrawals?.find(w => w.id === meta.withdrawal_id)
    : item.loan_id && item.jenis === 'KELUAR' ? loans?.find(l => l.id === item.loan_id) : null;
  const metode = [item.metode, meta.payment_method, meta.payment?.metode, asal?.metode]
    .map(m => String(m || '').trim().toLowerCase()).find(metodeSah)
    || (item.source_report_id || meta.source_report_id || /\[TR:[^\]]+\]/i.test(ket) ? 'transfer' : '')
    || (ket.match(/\[(cash|transfer)\]/i) || ket.match(/-\s*(cash|transfer)\s*$/i))?.[1].toLowerCase();
  // Penarikan (punya status) baru dibayar saat APPROVED; DISETUJUI berarti uangnya belum diserahkan.
  const label = item.status
    ? (item.status === 'APPROVED' ? 'Dibayar lewat' : 'Diminta lewat')
    : (item.jenis === 'MASUK' ? 'Diterima lewat' : 'Dibayar lewat');
  return { label, nilai: NAMA_METODE[metode] || 'Tidak dicatat' };
};

const PESAN = {
  ditolak: 'Hanya admin dan bendahara yang bisa membuka catatan ini. Jika Anda pengurus, keluar lalu login lagi.',
  mati: 'Fitur ini belum dinyalakan di Pengaturan.',
  tidak_sah: 'Isiannya belum benar. Periksa lagi lalu coba simpan.',
  berubah: 'Baru saja ada transaksi masuk, jadi catatannya berubah. Periksa angkanya lalu simpan lagi.',
  belum_awal: 'Isi dulu uang tunai dan saldo bank sekarang.',
  hilang: 'Data ini sudah berubah. Muat ulang halamannya.',
  belum_siap: 'Fitur ini belum aktif di server.',
  kurang: 'Tidak bisa, karena uang tunai atau bank yang tercatat akan menjadi minus.',
  gagal: 'Belum terhubung ke server. Periksa sinyal lalu coba lagi.',
};

const jalankan = async (fungsi, isi) => {
  try {
    const data = await panggil(fungsi, isi);
    if (data?.ok) return data;
    return { ...data, ok: false, pesan: PESAN[data?.alasan] || PESAN.gagal };
  } catch (error) {
    console.warn('[Kas tunai]', fungsi, error?.message || error);
    const alasan = error?.code === 'PGRST202' ? 'belum_siap' : 'gagal';
    return { ok: false, alasan, pesan: PESAN[alasan] };
  }
};

export const lihatKas = tenant => jalankan('dw_kas_lihat', { p_tenant: tenant });
export const hitungKas = (tenant, { id, tunai, bank, tunaiLihat = null, bankLihat = null }) => jalankan('dw_kas_hitung', {
  p_tenant: tenant, p_id: id, p_tunai: tunai, p_bank: bank, p_tunai_lihat: tunaiLihat, p_bank_lihat: bankLihat,
});
export const pindahKas = (tenant, { id, arah, jumlah, tanggal, catatan = '' }) => jalankan('dw_kas_pindah', {
  p_tenant: tenant, p_id: id, p_arah: arah, p_jumlah: jumlah, p_tanggal: tanggal, p_catatan: catatan,
});
export const batalPindah = (tenant, id) => jalankan('dw_kas_pindah_batal', { p_tenant: tenant, p_id: id });
export const tandaiKas = (tenant, txn, tempat) => jalankan('dw_kas_tandai', { p_tenant: tenant, p_txn: txn, p_tempat: tempat });

// Pesan bila uangnya tidak cukup, kosong bila boleh. Server tetap memeriksa sekali lagi saat menyimpan.
export const pesanKasKurang = (data, metode, jumlah) => {
  if (!data?.siap || !metodeSah(metode)) return '';
  const tunai = metode === 'cash';
  const ada = Number(tunai ? data.tunai : data.bank) || 0;
  if (Number(jumlah) <= ada) return '';
  return `${tunai ? 'Uang tunai' : 'Uang di bank'} tercatat hanya ${fmt(ada)}, kurang ${fmt(Number(jumlah) - ada)}. ${tunai
    ? 'Catat dulu tarik uang dari bank di Dashboard, Kas & Bank, Kelola, Pindah uang, atau pilih Transfer.'
    : 'Catat dulu setor ke bank di Dashboard, Kas & Bank, Kelola, Pindah uang, atau pilih Tunai.'}`;
};
export const cekKasCukup = async (settings, tenant, metode, jumlah) => {
  if (!isKasTunaiAktif(settings)) return '';
  const h = await lihatKas(tenant);
  if (!h.ok) return h.alasan === 'gagal' ? h.pesan : '';
  return pesanKasKurang(h, metode, jumlah);
};

// Dipanggil tepat sebelum pinjaman/penarikan dicairkan. Cara uang benar-benar diserahkan menggantikan permintaan
// pemohon, karena server membaca tempat uangnya dari sini. Melempar error = pencairan tidak boleh dilanjutkan.
// semula: cara yang sudah tersimpan. Fitur mati dan caranya sama berarti tidak ada yang perlu ditulis.
export const simpanCaraCair = async (tabel, { settings, tenant, id, metode, semula, jumlah }) => {
  if (!isKasTunaiAktif(settings) && (!metode || metode === (semula || 'cash'))) return;
  if (!['cash', 'transfer'].includes(metode)) throw new Error(PESAN_METODE);
  const kurang = await cekKasCukup(settings, tenant, metode, jumlah);
  if (kurang) throw new Error(kurang);
  // Hanya yang belum cair: catatan yang sudah cair tidak boleh berpindah tempat.
  const { data, error } = await supabase.from(tabel).update({ metode })
    .eq('id', id).eq('tenant_id', tenant).eq('status', 'DISETUJUI').select('id');
  if (error) throw new Error(error.hint === 'kunci_uang' ? error.message : 'Belum dicairkan karena server belum menjawab. Periksa sinyal lalu coba lagi.');
  if (!data?.length) throw new Error('Pengajuan ini sudah diproses atau berubah. Muat ulang data lalu periksa lagi.');
};

// Uang yang seharusnya ada = kas tercatat dikurangi yang sedang dipegang peminjam. Pinjaman yang baru
// disetujui belum mengurangi, karena uangnya belum diserahkan.
export const ringkasKas = (fin = {}, data = null) => {
  const dipinjam = (fin.activeLoans || [])
    .filter(l => ['AKTIF', 'TERLAMBAT'].includes(l?.status))
    .reduce((s, l) => s + (Number(l.sisa) || 0), 0);
  const tercatat = Number(fin.totalKas) || 0;
  const seharusnya = Math.round(tercatat - dipinjam);
  const tunai = Number(data?.tunai) || 0;
  const bank = Number(data?.bank) || 0;
  return { dipinjam, tercatat, seharusnya, tunai, bank, ada: tunai + bank, selisih: data?.siap ? Math.round(tunai + bank - seharusnya) : 0 };
};

const ASAL = {
  koordinator: 'Setoran koordinator', lapor: 'Lapor transfer', manual: 'Dicatat pengurus', pinjaman: 'Pencairan pinjaman', penarikan: 'Penarikan simpanan',
};
export const labelAsal = asal => ASAL[asal] || 'Dicatat pengurus';
export const rapikanKet = ket => String(ket || '')
  .replace(/\s*\[(TR:[^\]]*|Cash|Transfer)\]/gi, '').replace(/\s*-\s*(Cash|Transfer)\s*$/i, '').replace(/\s+/g, ' ').trim() || 'Transaksi';

// Riwayat satu tempat. Pindah uang muncul di kedua tempat dengan arah berlawanan.
export const riwayatTempat = (riwayat = [], tempat) => (riwayat || []).flatMap(r => {
  if (r.tempat === tempat) return [{ ...r, judul: rapikanKet(r.ket), sub: labelAsal(r.asal), pindah: false }];
  if (r.tempat !== 'pindah') return [];
  const masuk = (r.asal === 'tarik') === (tempat === 'tunai');
  return [{ ...r, judul: r.asal === 'tarik' ? 'Tarik dari bank' : 'Setor ke bank', sub: r.ket || 'Pindah uang', nilai: masuk ? Number(r.nilai) : -Number(r.nilai), pindah: true }];
});

// Pilihan penyebab selisih. Dicatat sebagai transaksi biasa pada dompet pilihan bendahara, dengan tanda
// kas_tempat 'sudah' karena uangnya sudah ikut terhitung saat mencocokkan.
export const PENYEBAB = [
  { id: 'BIAYA_BANK', nama: 'Biaya bank', ket: 'Biaya administrasi bank', arah: 'KELUAR' },
  { id: 'KELUAR_LAIN', nama: 'Pengeluaran belum dicatat', ket: '', arah: 'KELUAR' },
  { id: 'BUNGA_BANK', nama: 'Bunga bank', ket: 'Bunga bank', arah: 'MASUK' },
  { id: 'MASUK_LAIN', nama: 'Uang belum dicatat', ket: '', arah: 'MASUK' },
];
export const penyebabUntuk = selisih => PENYEBAB.filter(p => p.arah === (selisih < 0 ? 'KELUAR' : 'MASUK'));

export const transaksiSelisih = ({ tenant, id, penyebab, dana, jumlah, ket, tanggal, actor }) => {
  const p = PENYEBAB.find(x => x.id === penyebab);
  const keluar = p.arah === 'KELUAR';
  return {
    tenantId: tenant, requestId: `KAS-SELISIH-${id}`, transactionType: keluar ? 'PENGELUARAN' : 'LAIN_LAIN', direction: p.arah,
    fundId: dana, amount: jumlah, date: tanggal, description: ket, actor,
    metadata: {
      entry_source: 'ADMIN_MANUAL', kas_tempat: 'sudah', source: keluar ? 'admin_expense' : 'admin_other_income',
      ...(p.id.endsWith('_BANK') ? { payment_method: 'transfer' } : {}),
      ...(keluar ? { expense_category: p.id === 'BIAYA_BANK' ? { id: 'BIAYA_BANK', name: 'Biaya Bank' } : { id: 'LAINNYA', name: 'Lainnya' } } : {}),
    },
  };
};
