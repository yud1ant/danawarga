// ── Tombol Kembali & perubahan yang belum disimpan ─────────────────
// Aplikasi memakai BrowserRouter (tanpa useBlocker). Berkas ini satu-satunya yang menahan tombol Kembali:
// 1. ada dialog terbuka: dialog paling atas ditutup, halaman tetap (pasangDialog);
// 2. halaman Setting punya perubahan: ditanya dulu (pasangPenjaga);
// 3. selain itu: router pindah halaman seperti biasa.
// ──────────────────────────────────────────────────────────────────

let penjagaAktif = null;
let tanganiKembali = null;
let pemulihan = null; // alamat sedang dikembalikan: { posisi, lalu }
const dialogTerbuka = []; // paling atas = paling akhir

// Saat popstate, alamat sudah terlanjur berubah. Kembalikan dulu; `lalu` baru jalan sesudah alamatnya benar.
const pulihkan = (win, posisi, lalu) => {
  pemulihan = { posisi, lalu };
  win.history.go(posisi - win.history.state.idx);
};

const saatPopstate = (event, win) => {
  const idx = win.history.state?.idx;
  if (pemulihan) {
    event.stopImmediatePropagation();
    // Tombol Kembali ditekan lagi sebelum selesai: ulangi sampai benar-benar di tempatnya.
    if (Number.isInteger(idx) && idx !== pemulihan.posisi) { win.history.go(pemulihan.posisi - idx); return; }
    const { lalu } = pemulihan;
    pemulihan = null;
    lalu?.();
    return;
  }
  const dialog = dialogTerbuka[dialogTerbuka.length - 1];
  if (dialog && Number.isInteger(idx) && Number.isInteger(dialog.posisi) && idx !== dialog.posisi) {
    event.stopImmediatePropagation();
    pulihkan(win, dialog.posisi, () => dialog.tutup());
    return;
  }
  if (tanganiKembali?.(event)) return;
  // Salinan halaman pertama (lihat pasangDialog) dilewati supaya tidak perlu menekan Kembali dua kali.
  if (win.history.state?.salinan) {
    event.stopImmediatePropagation();
    win.history.back();
  }
};

// Browser menjalankan pendengar popstate menurut urutan pendaftaran, dan router langsung mengganti
// halaman. Jadi pendengar ini harus terdaftar SEBELUM router: berkas ini diimpor paling awal di main.jsx.
export const dengarkanKembali = (win) => win.addEventListener('popstate', event => saatPopstate(event, win), true);
if (typeof window !== 'undefined') dengarkanKembali(window);

export function pasangDialog(tutup, win = window) {
  const { state } = win.history;
  // Di halaman pertama tidak ada halaman sebelumnya, jadi tombol Kembali langsung menutup aplikasi.
  // Halaman yang sama ditambahkan sekali supaya ada yang bisa ditahan.
  if (state?.idx === 0) win.history.pushState({ ...state, idx: 1, salinan: true }, '', win.location.href);
  const butir = { tutup, posisi: win.history.state?.idx };
  dialogTerbuka.push(butir);
  return () => {
    const i = dialogTerbuka.indexOf(butir);
    if (i >= 0) dialogTerbuka.splice(i, 1);
  };
}

// Untuk tindakan yang mengubah keadaan SEBELUM pindah halaman (ganti mode, keluar akun).
export const lewatPenjaga = (lanjut) => (penjagaAktif ? penjagaAktif(lanjut) : lanjut());

const pathDari = (to) => (typeof to === 'string' ? to.split(/[?#]/)[0] : to?.pathname) || '';

// Selama penjaga terpasang, setiap perpindahan halaman di dalam aplikasi ditahan dan ditanyakan dulu.
// `tanya(lanjut)` menerima fungsi untuk meneruskan perpindahan yang ditahan.
export function pasangPenjaga(navigator, tanya, win = window) {
  const { push, replace } = navigator;
  const posisi = win.history.state?.idx;
  const keadaan = win.history.state;
  const alamat = win.location.href;
  const halaman = win.location.pathname;
  let terpasang = true;

  const lepas = () => {
    if (!terpasang) return;
    terpasang = false;
    navigator.push = push;
    navigator.replace = replace;
    if (tanganiKembali === saatKembali) tanganiKembali = null;
    if (penjagaAktif === tahan) penjagaAktif = null;
  };
  const tahan = (lanjut) => tanya(() => { lepas(); lanjut(); });
  const jaga = (asli) => (to, ...sisa) => {
    const path = pathDari(to);
    if (!path || path === halaman) return asli.call(navigator, to, ...sisa);
    return tahan(() => asli.call(navigator, to, ...sisa));
  };

  function saatKembali(event) {
    if (win.location.pathname === halaman) return false;
    event.stopImmediatePropagation();
    const tujuan = win.history.state?.idx;
    const selisih = Number.isInteger(tujuan) && Number.isInteger(posisi) ? tujuan - posisi : 0;
    if (selisih) {
      pulihkan(win, posisi, () => tahan(() => win.history.go(selisih)));
    } else {
      win.history.pushState(keadaan, '', alamat);
      tahan(() => win.history.back());
    }
    return true;
  }

  navigator.push = jaga(push);
  navigator.replace = jaga(replace);
  tanganiKembali = saatKembali;
  penjagaAktif = tahan;
  return lepas;
}
