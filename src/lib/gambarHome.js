import danawarga from '../assets/home-danawarga.webp';
import ubahGambar from '../assets/home-ubah-gambar.webp';

// Gambar DANAWARGA selalu ikut tampil di Home semua komunitas (keputusan bos, 31 Des 2026). Gambarnya bagian
// dari aplikasi, tidak pernah ditulis ke setelan, jadi tidak bisa diubah atau dihapus lewat Pengaturan.
const TETAP = { url: danawarga, caption: '', alt: 'DANAWARGA untuk Indonesia', bawaan: true };
const AJAKAN = { url: ubahGambar, caption: '', alt: 'Ubah gambar atau foto ini lewat Pengaturan', bawaan: true, ajakan: true };

// foto = foto milik komunitas. Ajakan hanya untuk admin yang komunitasnya memang belum punya foto.
export const susunGambarHome = ({ foto = [], admin = false, setelanSiap = false }) => {
  if (foto.length) return [...foto, TETAP];
  return admin && setelanSiap ? [TETAP, AJAKAN] : [TETAP];
};
