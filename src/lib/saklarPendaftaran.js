// Saklar pendaftaran komunitas baru (SQL 47), diatur dari Superadmin > Platform Setting.
// Di sini hanya untuk tampilan: bila server belum menjawab, dianggap dibuka dan
// keputusan akhirnya tetap di server (dw_register_community menolak saat ditutup).
export const PENDAFTARAN_DIBUKA = { dibuka: true, pesan: '' };

let terakhir = PENDAFTARAN_DIBUKA;
export const pendaftaranTerakhir = () => terakhir;

export const bacaSaklar = (jawaban) => (
  jawaban?.ok === true && jawaban.dibuka === false
    ? { dibuka: false, pesan: String(jawaban.pesan || '') }
    : PENDAFTARAN_DIBUKA
);

export async function cekPendaftaran({ batasMs = 4000 } = {}) {
  let timer;
  const habis = new Promise(resolve => { timer = setTimeout(() => resolve(null), batasMs); });
  const tanya = import('./registrationRpc').then(m => m.pendaftaranInfo()).catch(() => null);
  terakhir = bacaSaklar(await Promise.race([tanya, habis]));
  clearTimeout(timer);
  return terakhir;
}
