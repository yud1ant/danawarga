// Rincian pinjaman untuk halaman "Periksa Pengajuan" sebelum dikirim. Hanya menghitung untuk tampilan:
// memakai rumus bunga, biaya admin, dan jatuh tempo yang sama dengan pinjaman yang sudah cair.
import { jadwalAngsuran, tenorBulan } from './bungaPinjaman.js';
import { addMonths } from './tunggakanPinjaman.js';

const num = v => Math.max(0, Number(v) || 0);

// data: isian form; bunga: hasil bungaUntukPengajuan/bungaUntukEdit ({} bila tanpa bunga);
// biayaAdmin: rupiah (0 bila mati); dipotong: true bila biaya admin dipotong saat cair.
export function rincianPinjaman({ data = {}, bunga = {}, biayaAdmin = 0, dipotong = false } = {}) {
  const pokok = Math.floor(num(data.jumlah));
  const bungaTotal = num(bunga?.bunga_total);
  const biaya = num(biayaAdmin);
  const biayaAkhir = dipotong ? 0 : biaya;
  const angsur = data.jenis_pelunasan === 'angsur';
  const baris = jadwalAngsuran({ ...data, jumlah: pokok, bunga_total: bungaTotal });
  const jadwal = baris.map(r => {
    const akhir = r.ke === baris.length;
    const biayaBaris = akhir ? biayaAkhir : 0; // biaya admin ditagih bersama pelunasan
    return {
      ...r, akhir, biaya: biayaBaris, total: r.total + biayaBaris,
      // Cicilan: tiap bulan sejak cair. Sekaligus: target pelunasan yang dipilih.
      tanggal: angsur ? addMonths(data.tanggal, r.ke) : data.tgl_lunas,
    };
  });
  return {
    pokok, biaya, dipotong: dipotong && biaya > 0, jadwal,
    bunga: bungaTotal, bungaPersen: num(bunga?.bunga_persen), bungaBulan: tenorBulan(data),
    diterima: Math.max(0, pokok - (dipotong ? biaya : 0)),
    totalBayar: pokok + bungaTotal + biayaAkhir,
  };
}
