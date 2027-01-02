import { useId, useState } from 'react';
import { resolveImageUrl } from '../utils';
import { copyText } from '../lib/inviteLink';
import './HalamanDaftar.css';
import './HalamanForm.css';

// Panah kembali sama dengan tombol Kembali HP: penjaga formulir yang memutuskan perlu bertanya dulu atau tidak.
const mundur = () => window.history.back();

// Formulir satu layar penuh. `kaki` berisi jumlah dan satu tombol utama; kosong bila belum ada yang bisa dikirim.
export default function HalamanForm({ judul, ket, kaki, children }) {
  const id = useId();
  return (
    <div className="hf" role="dialog" aria-modal="true" aria-labelledby={id}>
      <header className="hf-kepala">
        <button type="button" className="hf-kembali" data-kembali aria-label="Kembali" onClick={mundur}>
          <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M19 12H5M11 6l-6 6 6 6" /></svg>
        </button>
        <div><h2 id={id}>{judul}</h2>{ket && <p>{ket}</p>}</div>
      </header>
      <div className="hf-isi">{children}</div>
      {kaki && <footer className="hf-kaki">{kaki}</footer>}
    </div>
  );
}

// Warga yang sedang diisikan. Ganti = mundur ke daftar warga.
export const OrangDipilih = ({ nama, ket }) => (
  <section className="hf-orang" aria-label="Warga yang dipilih">
    <span className="hd-isi"><b>{nama}</b>{ket && <small>{ket}</small>}</span>
    <button type="button" data-kembali onClick={mundur}>Ganti</button>
  </section>
);

// `isi` menerima id kolomnya, supaya tulisan di atasnya ikut bisa ditekan.
export function Kolom({ label, ket, salah, children }) {
  const id = useId();
  return (
    <div className="hf-kolom">
      <label htmlFor={id}>{label}</label>
      {children(id)}
      {salah ? <small className="salah" role="alert">{salah}</small> : ket && <small>{ket}</small>}
    </div>
  );
}

// Dua tombol pilihan. Tidak ada yang terpilih sendiri selama nilainya kosong.
export function Pilihan({ label, ket, nilai, daftar, onPilih }) {
  return (
    <div className="hf-kolom" role="group" aria-label={label}>
      <span className="hf-label">{label}</span>
      <div className="hf-pilih">{daftar.map(([id, nama, mati]) => <button key={id} type="button" aria-pressed={nilai === id} disabled={Boolean(mati)} onClick={() => onPilih(id)}>{nama}</button>)}</div>
      {ket && <small>{ket}</small>}
    </div>
  );
}

export const Rekening = ({ nilai, nama, onUbah }) => (
  <>
    {[['bank', 'Nama bank', 'BCA, Mandiri, BRI'], ['nomor', 'Nomor rekening', '1234567890'], ['nama', 'Nama pemilik rekening', 'Sesuai buku tabungan']].map(([k, label, contoh]) => (
      <Kolom key={k} label={label} ket={k === 'bank' ? `Uang ditransfer ke rekening ${nama}.` : ''}>{id => (
        <input id={id} type="text" inputMode={k === 'nomor' ? 'numeric' : undefined} autoComplete="off" value={nilai[k]} placeholder={contoh} onChange={e => onUbah(k, e.target.value)} />
      )}</Kolom>
    ))}
  </>
);

// Baris keterangan dan nilainya: [label, nilai, kelas]. Baris yang tidak ada dilewati.
export const Angka = ({ baris }) => (
  <dl className="hf-angka">
    {baris.filter(Boolean).map(([label, nilai, kelas]) => <div key={label} className={kelas}><dt>{label}</dt><dd>{nilai}</dd></div>)}
  </dl>
);

// Nomor rekening yang dituju, dengan tombol salin.
export function TujuanTransfer({ label, nomor, atasNama }) {
  const [hasil, setHasil] = useState('Salin');
  const salin = async () => {
    setHasil(await copyText(String(nomor).replace(/[\s.-]/g, '')) ? 'Tersalin' : 'Gagal menyalin');
  };
  return (
    <section className="hf-kartu hf-rek">
      <div><small>{label}</small><b>{nomor}</b>{atasNama && <small>a.n. {atasNama}</small>}</div>
      <button type="button" data-salin aria-live="polite" onClick={salin}>{hasil}</button>
    </section>
  );
}

export function FotoBukti({ label, ket, bukti, mengunggah, galat, mati, onPilih, onHapus }) {
  return (
    <div className="hf-kolom">
      <span className="hf-label">{label}</span>
      <label className="hf-foto">
        {bukti && !mengunggah && <img src={resolveImageUrl(bukti, 'thumb')} alt="Foto bukti yang dipilih" />}
        <span>
          <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 8h3l2-3h6l2 3h3v11H4z" /><circle cx="12" cy="13" r="3.5" /></svg>
          {mengunggah ? 'Mengunggah foto...' : bukti ? 'Ganti foto' : 'Ambil atau pilih foto'}
        </span>
        <input type="file" accept="image/*" aria-label={label} disabled={mati} onChange={e => onPilih(e)} />
      </label>
      {galat ? <small className="salah" role="alert">{galat}</small> : ket && <small>{ket}</small>}
      {bukti && !mengunggah && onHapus && <button type="button" className="hf-taut" onClick={onHapus}>Hapus foto</button>}
    </div>
  );
}

// Kotak centang persetujuan; seluruh barisnya bisa ditekan.
export const Centang = ({ nilai, onUbah, polos, children }) => (
  <button type="button" role="checkbox" aria-checked={nilai} className={polos ? 'hf-centang' : 'hf-kartu hf-centang'} onClick={() => onUbah(!nilai)}>
    <span className="hf-tanda" aria-hidden="true">{nilai && '✓'}</span><span>{children}</span>
  </button>
);

// Hidup atau mati; seluruh barisnya bisa ditekan.
export const Saklar = ({ judul, ket, nilai, onUbah }) => (
  <button type="button" role="switch" aria-checked={nilai} aria-label={judul} className="hf-saklar" onClick={() => onUbah(!nilai)}>
    <span className="hd-isi"><b>{judul}</b><small>{ket}</small></span><i aria-hidden="true" />
  </button>
);

// Pesan gagal simpan di akhir isian; digulir ke layar supaya terlihat walau formulirnya panjang.
export const Salah = ({ children }) => (children ? <p className="hf-ingat hf-bahaya" role="alert" ref={el => el?.scrollIntoView?.({ block: 'nearest' })}>{children}</p> : null);
