// Menyimpan simpan pinjam dari buku lama lewat jalur transaksi resmi, menunggu jawaban server.
// Diuji: scripts/test-pinjaman-lama.mjs.
import useAppStore from '../store/appStore';
import { postBalanceTransaction } from './financialLedgerRpc';
import { postFinancialTransaction } from './financialTransactionRpc';
import { isKasTunaiAktif, lihatKas, ringkasKas } from './kasTunai';
import { ringkasSpLama, selisihSpLama } from './pinjamanLama';
import { simpanTempatUang } from './tempatUangAwal';

const GAGAL = 'Belum tersimpan. Periksa sinyal lalu coba lagi.';
const pelaku = user => ({ id: user?.account_id || user?.warga_id || user?.id || '', nama: user?.nama || user?.name || '', roles: user?.roles || [] });
const muatUlang = tenant => useAppStore.getState().refreshCommunityFromCloud(tenant).then(h => h?.success !== false, () => false);

export const lihatSpLama = () => {
  const s = useAppStore.getState();
  const fin = s.getFin();
  return ringkasSpLama({
    txns: s.txns, loans: s.loans,
    saldo: (fin.funds || []).find(f => f.id === 'SP')?.saldo || 0, piutang: fin.piutangByFund?.SP || 0,
  });
};

// Kuncinya per warga, jadi server menolak tabungan lama yang sama dicatat dua kali.
// kas_tempat 'sudah': uangnya baru disebut tempatnya saat dicocokkan, tidak ditambahkan ke tunai atau bank di sini.
export const simpanTabunganLama = async (tenant, { warga_id, jumlah, tanggal, user }) => {
  try {
    const h = await postFinancialTransaction({
      tenantId: tenant, transactionType: 'SIMPANAN', direction: 'MASUK', fundId: 'SP', amount: jumlah, date: tanggal,
      description: 'Saldo tabungan dari buku lama', wargaId: warga_id, requestId: `BUKU-LAMA-${warga_id}`, actor: pelaku(user),
      metadata: { source: 'buku_lama', entry_source: 'ADMIN_MANUAL', buku_lama: true, kas_tempat: 'sudah' },
    });
    await muatUlang(tenant);
    return h.duplicate ? { ok: false, pesan: 'Tabungan lama warga ini sudah tercatat. Periksa di riwayat transaksi.' } : { ok: true };
  } catch (error) {
    await muatUlang(tenant);
    return { ok: false, pesan: error?.hint === 'kunci_uang' ? error.message : GAGAL };
  }
};

// ada = uang simpan pinjam yang benar-benar ada sekarang. Kekurangannya dicatat sebagai saldo awal, sekali saja.
// ulang = sudah pernah dicocokkan lalu ada catatan lama yang terlewat: selisihnya, lebih atau kurang, jadi penyesuaian saldo.
export const cocokkanSpLama = async (tenant, { ada, menurut, tempat, tanggal, id, user, ulang = false }) => {
  if (!await muatUlang(tenant) || useAppStore.getState().activeCommunityId !== tenant) return { ok: false, pesan: GAGAL };
  const kini = lihatSpLama();
  if (kini.saldoAwal && !ulang) return { ok: false, pesan: 'Kas simpan pinjam sudah pernah dicocokkan.' };
  if (kini.menurut !== menurut) return { ok: false, pesan: 'Catatannya baru saja berubah. Periksa angkanya lalu simpan lagi.' };
  const selisih = selisihSpLama(kini, ada);
  if (selisih < 0 && !ulang) return { ok: false, pesan: 'Uangnya kurang dari catatan. Periksa tabungan dan pinjamannya dulu.' };
  if (selisih !== 0) {
    try {
      await postBalanceTransaction({
        tenantId: tenant, fundId: 'SP', amount: Math.abs(selisih), date: tanggal, submissionId: id, currentBalance: kini.saldo,
        ...(ulang
          ? { transactionType: 'PENYESUAIAN_REKONSILIASI', direction: selisih > 0 ? 'MASUK' : 'KELUAR', reason: 'Hitung ulang uang simpan pinjam dari buku lama' }
          : { transactionType: 'SALDO_AWAL', direction: 'MASUK', reason: 'Uang simpan pinjam dari buku lama' }),
        actor: pelaku(user),
        metadata: { source: 'buku_lama_sp' },
      }, useAppStore.getState().txns);
    } catch (error) {
      return { ok: false, pesan: error?.hint === 'kunci_uang' ? error.message : GAGAL };
    }
    if (!await muatUlang(tenant)) return { ok: true, pesan: 'Tersimpan, tetapi tampilannya belum diperbarui. Muat ulang halaman.' };
  }
  // Kas & Bank sudah berjalan: uangnya ditambahkan hanya bila memang belum disebut tempatnya.
  const s = useAppStore.getState();
  if (!tempat || !isKasTunaiAktif(s.settings) || ada <= 0) return { ok: true };
  const data = await lihatKas(tenant);
  const belum = data.ok && data.siap ? -ringkasKas({ ...s.getFin(), activeLoans: s.loans }, data).selisih : 0;
  const h = belum >= ada ? await simpanTempatUang(tenant, { id, ...tempat, tambah: true }) : null;
  return h?.ok ? { ok: true } : { ok: true, pesan: 'Tersimpan. Periksa tunai dan banknya di Dashboard, Kas & Bank.' };
};
