// Kartu Mulai menampilkan satu langkah. Kembali membuka langkah sebelumnya, Lanjut kembali ke langkah yang sedang dikerjakan.
// Hanya mengatur apa yang tampil, jawabannya tidak dihapus. mundur: kunci tujuan atau ''. maju: null berarti tidak ada tombolnya.
export const langkahTampil = (steps, utama, lihat) => {
  const dibuka = steps.find(s => s.key === lihat);
  const tampil = dibuka || utama;
  const i = steps.indexOf(tampil);
  const mundur = i > 0 ? steps[i - 1].key : '';
  if (!dibuka || dibuka === utama) return { tampil, mundur, maju: null };
  const berikut = steps[i + 1];
  return { tampil, mundur, maju: !berikut || berikut === utama ? '' : berikut.key };
};
