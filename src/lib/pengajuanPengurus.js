// Pengajuan atas nama warga yang tidak memakai aplikasi: pinjaman hanya oleh admin,
// penarikan tabungan oleh admin atau bendahara. Di sini hanya pengecekan syarat dan catatan pengaju: tidak ada
// yang mengubah saldo. Persetujuan dan pencairan tetap memakai alur yang sama.
import { getSaldoTabunganGabungan } from './bukuTabungan.js';
import { getStatusKunci } from './kunciPinjaman.js';

const STATUS_BERJALAN = ['PENDING', 'MENUNGGU_BENDAHARA', 'DISETUJUI', 'AKTIF', 'TERLAMBAT'];
const rolesOf = warga => (Array.isArray(warga?.roles) && warga.roles.length ? warga.roles : ['warga']);
const urutNama = (a, b) => String(a?.nama || '').localeCompare(String(b?.nama || ''), 'id');

export const bisaAjukanPinjamanWarga = user => rolesOf(user).includes('admin');
export const bisaAjukanPenarikanWarga = user => rolesOf(user).some(role => role === 'admin' || role === 'bendahara');

// Warga aktif yang boleh dipilih sebagai peminjam.
export const calonPeminjam = (wargaList = []) => (wargaList || [])
  .filter(w => w?.id && w.aktif !== false && rolesOf(w).includes('warga'))
  .sort(urutNama);

// Siapa pun yang masih punya tabungan, termasuk penabung tanpa akun dan warga nonaktif (pindah).
export const calonPenarik = (wargaList = [], txns = []) => (wargaList || [])
  .filter(w => w?.id)
  .map(w => ({ ...w, saldo: getSaldoTabunganGabungan(txns, [w.id]) }))
  .filter(w => w.saldo > 0)
  .sort(urutNama);

// Syarat pinjaman untuk warga yang dipilih, sama dengan yang berlaku bila warga mengajukan sendiri.
export function syaratPinjamanWarga({
  warga, loans = [], payments = [], unlocks = [], settings = {}, txns = [], familyGroups = [],
  today = '', fmt = v => `Rp ${v}`,
} = {}) {
  const tolak = (alasan, saldoTabungan = 0) => ({ boleh: false, alasan, saldoTabungan });
  if (!warga?.id) return tolak('Pilih warga peminjam.');
  const roles = rolesOf(warga);
  const pengurus = roles.includes('admin') || roles.includes('bendahara');
  const keluarga = (familyGroups || []).find(f => (f?.anggota || []).some(a => a.id === warga.id));
  const kepala = Boolean(keluarga) && keluarga.admin_id === warga.id;
  if (keluarga && !kepala && !pengurus) {
    return tolak(`${warga.nama} anggota keluarga. Pinjaman diajukan atas nama kepala keluarganya.`);
  }

  // Kepala keluarga memakai saldo gabungan keluarga.
  const ids = kepala ? (keluarga.anggota || []).filter(a => a.status === 'active').map(a => a.id) : [warga.id];
  const saldoTabungan = getSaldoTabunganGabungan(txns, ids);

  if (settings?.syarat_pinjaman_menabung && !roles.includes('admin')) {
    const anggota = new Set(ids);
    const menabung = (txns || []).some(t => anggota.has(t.warga_id) && t.jenis_txn === 'SIMPANAN' && t.dana === 'SP');
    const minimal = Number(settings?.pinjaman_min_saldo) || 0;
    if (!menabung) return tolak(`${warga.nama} belum pernah menabung, padahal pinjaman mensyaratkan tabungan.`, saldoTabungan);
    if (saldoTabungan < minimal) {
      return tolak(`Saldo tabungan ${warga.nama} ${fmt(saldoTabungan)}, syaratnya minimal ${fmt(minimal)}.`, saldoTabungan);
    }
  }

  if (settings?.pinjaman_boleh_aktif_ganda === false
    && (loans || []).some(l => l.warga_id === warga.id && STATUS_BERJALAN.includes(l.status))) {
    return tolak(`${warga.nama} masih punya pinjaman yang berjalan atau sedang diproses.`, saldoTabungan);
  }

  if (!pengurus) {
    const kunci = getStatusKunci({ loans, payments, unlocks, settings, wargaId: warga.id, today });
    if (kunci.terkunci) {
      return tolak(`Pengajuan ${warga.nama} terkunci karena telat ${kunci.kali}× (batas ${kunci.batas}×). Admin bisa membuka kuncinya lewat tab Per Warga.`, saldoTabungan);
    }
  }
  return { boleh: true, alasan: '', saldoTabungan };
}

// Nama pengurus yang memasukkan pengajuan ikut tersimpan di keterangan.
export const catatanPengurus = (keterangan, pengurus) => {
  const isi = String(keterangan || '').trim();
  const catatan = `Diajukan oleh ${String(pengurus?.nama || '').trim() || 'pengurus'} atas permintaan warga`;
  return isi ? `${isi} (${catatan})` : catatan;
};
