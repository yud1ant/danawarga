// ── Simpan warga baru dan tunggu jawaban server ────────────────────
// Urutannya akun → warga → keanggotaan. Warga baru ditampilkan di HP hanya bila ketiganya
// tersimpan. Bila gagal di tengah, tekan Simpan lagi memakai id yang sama (idPercobaan),
// jadi bagian yang sudah tersimpan tidak menjadi dobel.
// ──────────────────────────────────────────────────────────────────

const BATAS_TUNGGU_MS = 20000;

export const PESAN_USERNAME_BENTROK = 'Username ini sudah dipakai orang lain di DANAWARGA. Pakai username lain, lalu tekan Simpan lagi.';
export const PESAN_BELUM_TERSIMPAN = 'Warga belum tersimpan di server (koneksi bermasalah). Periksa sinyal, lalu tekan Simpan lagi.';

const bentrok = (error) => error?.code === '23505';
const pesanGagal = (error) => {
  if (bentrok(error)) return PESAN_USERNAME_BENTROK;
  if (error?.hint === 'kunci_uang' && error.message) return error.message;
  return PESAN_BELUM_TERSIMPAN;
};

const denganBatas = (janji, ms) => {
  let jam;
  return Promise.race([
    janji,
    new Promise((_, tolak) => { jam = setTimeout(() => tolak(new Error('Terlalu lama menunggu server')), ms); }),
  ]).finally(() => clearTimeout(jam));
};

// Id dan percobaan per username, disimpan selama form terbuka.
export const idPercobaan = (catatan, username, buatId) => {
  const kunci = username || '';
  if (!catatan.has(kunci)) catatan.set(kunci, { ...buatId(), wargaDicoba: false, passwordTerkirim: null });
  return catatan.get(kunci);
};

// percobaan: hasil idPercobaan. Mengembalikan { success, msg? }.
export async function simpanWargaBaru({ account, membership, warga, tenantId, percobaan }, { accountsDb, membershipsDb, sync, batasMs = BATAS_TUNGGU_MS }) {
  const tunggu = (janji) => denganBatas(janji, batasMs);
  try {
    if (account) {
      const ada = await tunggu(accountsDb.getByUsername(account.username));
      if (ada && ada.id !== account.id) return { success: false, msg: PESAN_USERNAME_BENTROK };
      // Sudah tersimpan pada percobaan sebelumnya: kirim lagi hanya bila password-nya diganti.
      if (!ada || percobaan.passwordTerkirim !== account.password) {
        percobaan.passwordTerkirim = account.password;
        await tunggu(accountsDb.upsert(account));
      }
    }

    // Percobaan ulang mengirim isi form terbaru; baris yang belum ada di server dibuat utuh.
    const ulang = percobaan.wargaDicoba;
    percobaan.wargaDicoba = true;
    const hasil = await tunggu(ulang ? sync.wargaPatch(warga, warga, tenantId) : sync.wargaBaru(warga, tenantId));
    if (!hasil?.success) throw hasil?.error || new Error('Warga ditolak');

    if (membership) await tunggu(membershipsDb.upsert(membership));
    return { success: true };
  } catch (error) {
    console.warn('[Warga baru] Belum tersimpan:', error?.message || error);
    return { success: false, msg: pesanGagal(error) };
  }
}
