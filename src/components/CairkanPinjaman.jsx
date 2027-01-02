import { useState } from 'react';
import { fmt } from '../utils';
import { PESAN_METODE, metodeAwal, metodeSah } from '../lib/kasTunai';
import { wajibTransferPinjaman } from '../lib/batasCashPinjaman';
import useUnggahBukti from '../lib/useUnggahBukti';
import HalamanForm, { Angka, FotoBukti, Pilihan, TujuanTransfer } from './HalamanForm';

// Pengurus menyerahkan uang pinjaman. Cara penyerahan sengaja tidak terisi dari permintaan peminjam,
// karena yang dicatat adalah cara uangnya benar-benar keluar.
export default function CairkanPinjaman({ loan, settings, memproses = false, onSimpan }) {
  const [cara, setCara] = useState(metodeAwal(settings));
  const { bukti, mengunggah, galatUnggah, pilihFoto } = useUnggahBukti('danawarga/pinjaman');
  if (!loan) return <HalamanForm judul="Cairkan pinjaman"><p className="hf-ingat">Pinjaman ini tidak ditemukan. Kembali, lalu coba lagi.</p></HalamanForm>;

  const nama = loan.nama_peminjam || 'peminjam';
  const jumlah = Number(loan.jumlah) || 0;
  const potong = loan.admin_fee_dipotong === true && !loan.admin_fee_lunas ? (Number(loan.admin_fee) || 0) : 0;
  const diserahkan = Math.max(0, jumlah - potong);
  const wajibTransfer = wajibTransferPinjaman(loan.jumlah, settings);
  const lengkap = metodeSah(cara) && Boolean(bukti);

  const simpan = () => {
    if (memproses || mengunggah) return;
    if (!metodeSah(cara)) return alert(PESAN_METODE);
    if (!bukti) return alert('Mohon pilih foto bukti penyerahan.');
    onSimpan(bukti, cara);
  };

  return (
    <div className="hf-bungkus" data-sibuk={memproses}>
      <HalamanForm
        judul="Cairkan pinjaman" ket="Kas berkurang setelah disimpan"
        kaki={<>
          <div><small>Uang diserahkan</small><b>{fmt(diserahkan)}</b></div>
          <button type="button" className="hd-buat" disabled={!lengkap || mengunggah || memproses} onClick={simpan}>
            {memproses ? 'Memproses...' : mengunggah ? 'Menunggu foto...' : lengkap ? 'Simpan pencairan' : 'Lengkapi data'}
          </button>
        </>}
      >
        <section className="hf-kartu">
          <div className="hf-nominal"><small>Serahkan ke {nama}</small><b>{fmt(diserahkan)}</b></div>
          {potong > 0 && <>
            <Angka baris={[['Pinjaman', fmt(jumlah)], ['Biaya admin, dipotong', fmt(potong)]]} />
            <p className="hf-teks">Biaya admin masuk kas Jasa Admin. {nama} tetap mengembalikan {fmt(jumlah)}.</p>
          </>}
        </section>
        <section className="hf-kartu">
          <Pilihan
            label="Uang diserahkan lewat" nilai={cara} onPilih={setCara}
            daftar={[['cash', 'Tunai', wajibTransfer], ['transfer', 'Transfer']]}
            ket={wajibTransfer ? 'Pinjaman sebesar ini wajib lewat Transfer.' : `${nama} meminta ${loan.metode === 'transfer' ? 'Transfer' : 'Tunai'}. Pilih sesuai cara uangnya benar-benar diserahkan.`}
          />
        </section>
        {cara !== 'cash' && (loan.rek_nomor
          ? <TujuanTransfer label={`Rekening ${nama}${loan.rek_bank ? `, ${loan.rek_bank}` : ''}`} nomor={loan.rek_nomor} atasNama={loan.rek_nama} />
          : cara === 'transfer' && <p className="hf-ingat">{nama} belum mengisi nomor rekening. Tanyakan dulu sebelum transfer.</p>)}
        <section className="hf-kartu">
          <FotoBukti label="Foto bukti penyerahan" ket="Struk transfer, atau foto saat uang diserahkan." bukti={bukti} mengunggah={mengunggah} galat={galatUnggah} mati={memproses} onPilih={pilihFoto} />
        </section>
      </HalamanForm>
    </div>
  );
}
