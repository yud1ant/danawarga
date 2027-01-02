import { useState } from 'react';
import { createPortal } from 'react-dom';
import { BUNGA_FUND_NAMA, hitungBunga, setaraSisaPinjaman } from '../lib/bungaPinjaman';
import { fmt } from '../utils';
import HalamanForm, { Angka } from './HalamanForm';
import KembaliTutup from './KembaliTutup';

// Penjelasan bunga pinjaman. onAktifkan kosong = bunganya sudah aktif, jadi hanya dibaca.
export default function BungaInfo({ persen, onAktifkan, onTutup }) {
  const [semua, setSemua] = useState(false);
  const angka = n => Number(n).toLocaleString('id-ID');
  const contoh = hitungBunga(1000000, persen, 5);
  return createPortal(
    <div className="hf-latar hf-halaman">
      <KembaliTutup onTutup={onTutup} />
      <HalamanForm
        judul="Bunga pinjaman" ket={onAktifkan ? 'Baca dulu sebelum mengaktifkan' : 'Aturan yang berlaku'}
        kaki={onAktifkan && <button type="button" className="hd-buat" onClick={onAktifkan}>Saya mengerti, aktifkan</button>}
      >
        <section className="hf-kartu">
          <span className="hf-label">Contoh pinjam Rp 1.000.000, 5 kali angsuran, bunga {angka(persen)}% per bulan</span>
          <Angka baris={[
            ['Pokok per bulan', fmt(200000)], ['Bunga per bulan', fmt(contoh.bunga_per_bulan)],
            ['Bayar per bulan', fmt(200000 + contoh.bunga_per_bulan), 'jumlah'], ['Total bunga', fmt(contoh.bunga_total)],
          ]} />
        </section>
        <section className="hf-kartu">
          <ul className="hf-aturan">
            <li>Dihitung dari pinjaman awal, bukan dari sisanya, jadi angsuran sama setiap bulan.</li>
            <li>Hanya untuk pinjaman baru. Yang sudah berjalan tidak berubah.</li>
            <li>Tetap dibayar penuh walau lunas lebih cepat.</li>
            <li>Bunga masuk ke kas {BUNGA_FUND_NAMA}, terpisah dari kas lain.</li>
            {semua && <>
              <li>Cara ini disebut bunga flat, yang umum dipakai koperasi dan simpan pinjam warga.</li>
              <li>Bunga per bulan dibulatkan ke atas ke Rp 100.</li>
              <li>Setiap pembayaran melunasi bunga dulu, sisanya untuk pokok. Bunga ikut ditagih saat bayar angsuran.</li>
              <li>Bunga terpisah dari Jasa Admin. Keduanya bisa dipakai bersamaan.</li>
              <li>Mematikan bunga hanya berlaku untuk pengajuan berikutnya.</li>
              <li>Bunga flat {angka(persen)}% per bulan selama 12 bulan setara sekitar {angka(setaraSisaPinjaman(persen, 12))}% per bulan bila dihitung dari sisa pinjaman. Sebaiknya ditulis di Syarat dan Ketentuan supaya terbuka.</li>
              <li>Pemakaian kas {BUNGA_FUND_NAMA} diserahkan ke kebijakan komunitas. Untuk memindahkannya, pakai Pindah uang antar kas.</li>
            </>}
          </ul>
        </section>
        {!semua && <button type="button" className="hf-taut hf-kiri" onClick={() => setSemua(true)}>Lihat aturan lengkapnya</button>}
      </HalamanForm>
    </div>,
    document.body,
  );
}
