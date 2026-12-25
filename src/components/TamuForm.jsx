import { useEffect, useId, useRef, useState } from 'react';
import { siapkanFotoKtp, teksTandaAir } from '../lib/fotoKtp';
import { HUBUNGAN, periksaIsian } from '../lib/tamu';
import { fmtDate } from '../utils';
import './TamuForm.css';

function Isian({ label, opsional, children }) {
  const id = useId();
  return (
    <div className="tm-isian">
      <label htmlFor={id}>{label}{opsional && <small> (boleh kosong)</small>}</label>
      {children(id)}
    </div>
  );
}

// Foto dikecilkan dan diberi tanda air begitu dipilih; baru dikirim ke server saat formulir dikirim.
function IsianKtp({ wajib, sudahAda, komunitas, hariIni, onFoto, onGalat }) {
  const id = useId();
  const [url, setUrl] = useState('');
  const [sibuk, setSibuk] = useState(false);
  useEffect(() => () => { if (url) URL.revokeObjectURL(url); }, [url]);

  const pilih = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setSibuk(true);
    onGalat('');
    try {
      const blob = await siapkanFotoKtp(file, teksTandaAir(komunitas, fmtDate(hariIni)));
      onFoto({ blob });
      setUrl(URL.createObjectURL(blob));
    } catch {
      onGalat('Foto itu tidak bisa dibaca. Coba foto ulang atau pilih foto lain.');
    }
    setSibuk(false);
  };

  return (
    <div className="tm-isian tm-ktp">
      <span>Foto KTP tamu utama{!wajib && <small> (boleh kosong)</small>}</span>
      <p>Tidak punya KTP? Pakai SIM atau paspor. Foto otomatis diberi tanda air, hanya dilihat pengurus, dan dihapus 7 hari setelah pulang.</p>
      {url && <img src={url} alt="Foto KTP yang akan dikirim" />}
      <label htmlFor={id} className="tm-tambah">{sibuk ? 'Menyiapkan foto…' : url || sudahAda ? 'Ganti foto KTP' : '📷 Ambil atau pilih foto KTP'}</label>
      <input id={id} type="file" accept="image/*" disabled={sibuk} onChange={pilih} />
      {!url && sudahAda && <small>Foto sudah ada, tidak perlu dikirim lagi.</small>}
    </div>
  );
}

// Formulir yang sama untuk warga, pengurus, dan tamu lewat link.
// ktp = { wajib, sudahAda, komunitas } bila komunitas meminta foto KTP; kosong bila tidak.
// onKirim(isi, foto) mengembalikan pesan galat, atau '' bila berhasil.
export default function TamuForm({ awal, hariIni, tombol = 'Kirim', atas, bawah, ktp, onKirim, onBatal }) {
  const [isi, setIsi] = useState(() => ({
    nama: awal?.nama || '', tamu_lain: awal?.tamu_lain || [], anak: Number(awal?.anak || 0), asal: awal?.asal || '', hubungan: awal?.hubungan || '',
    datang: awal?.datang || hariIni || '', pulang: awal?.pulang || '', hp: awal?.hp || '', plat: awal?.plat || '', catatan: awal?.catatan || '',
  }));
  const [galat, setGalat] = useState('');
  const [sibuk, setSibuk] = useState(false);
  const mengirim = useRef(false);
  const foto = useRef(null); // { blob, tiket }
  const idAnak = useId();
  const ubah = (nama) => (e) => setIsi(x => ({ ...x, [nama]: e.target.value }));

  const kirim = async (e) => {
    e.preventDefault();
    if (mengirim.current) return;
    const salah = periksaIsian(isi) || (ktp?.wajib && !ktp.sudahAda && !foto.current ? 'Foto KTP tamu utama wajib dilampirkan.' : '');
    if (salah) { setGalat(salah); return; }
    mengirim.current = true;
    setGalat('');
    setSibuk(true);
    const pesan = await onKirim(isi, foto.current);
    mengirim.current = false;
    setSibuk(false);
    if (pesan) setGalat(pesan);
  };

  return (
    <form className="tm-form" onSubmit={kirim} onChange={() => setGalat('')} noValidate data-sibuk={sibuk ? 'true' : undefined}>
      {atas}
      <Isian label="Nama tamu utama">{id => <input id={id} value={isi.nama} onChange={ubah('nama')} maxLength={80} autoComplete="off" />}</Isian>

      {isi.tamu_lain.map((nama, i) => (
        <Isian key={i} label={`Nama tamu dewasa ke-${i + 2}`}>
          {id => (
            <div className="tm-baris">
              <input id={id} value={nama} maxLength={80} autoComplete="off" onChange={e => setIsi(x => ({ ...x, tamu_lain: x.tamu_lain.map((n, j) => (j === i ? e.target.value : n)) }))} />
              <button type="button" className="tm-buang" aria-label={`Hapus tamu ke-${i + 2}`} onClick={() => { setGalat(''); setIsi(x => ({ ...x, tamu_lain: x.tamu_lain.filter((_, j) => j !== i) })); }}>×</button>
            </div>
          )}
        </Isian>
      ))}
      {isi.tamu_lain.length < 20 && (
        <button type="button" className="tm-tambah" onClick={() => setIsi(x => ({ ...x, tamu_lain: [...x.tamu_lain, ''] }))}>+ Tambah tamu dewasa</button>
      )}

      <div className="tm-isian tm-anak">
        <span id={idAnak}>Jumlah anak-anak<small> (tanpa nama)</small></span>
        <div className="tm-hitung" role="group" aria-labelledby={idAnak}>
          <button type="button" aria-label="Kurangi" disabled={isi.anak <= 0} onClick={() => setIsi(x => ({ ...x, anak: Math.max(0, x.anak - 1) }))}>−</button>
          <output>{isi.anak}</output>
          <button type="button" aria-label="Tambah" disabled={isi.anak >= 20} onClick={() => setIsi(x => ({ ...x, anak: Math.min(20, x.anak + 1) }))}>+</button>
        </div>
      </div>

      <Isian label="Asal kota">{id => <input id={id} value={isi.asal} onChange={ubah('asal')} maxLength={80} placeholder="Contoh: Semarang" />}</Isian>
      <Isian label="Hubungan dengan tuan rumah">
        {id => (
          <select id={id} value={isi.hubungan} onChange={ubah('hubungan')}>
            <option value="">Pilih</option>
            {HUBUNGAN.map(h => <option key={h}>{h}</option>)}
          </select>
        )}
      </Isian>
      <div className="tm-dua">
        <Isian label="Tanggal datang">{id => <input id={id} type="date" value={isi.datang} onChange={ubah('datang')} />}</Isian>
        <Isian label="Perkiraan pulang">{id => <input id={id} type="date" value={isi.pulang} min={isi.datang || undefined} onChange={ubah('pulang')} />}</Isian>
      </div>
      <Isian label="Nomor HP" opsional>{id => <input id={id} type="tel" inputMode="tel" value={isi.hp} onChange={ubah('hp')} maxLength={20} />}</Isian>
      <Isian label="Plat kendaraan" opsional>{id => <input id={id} value={isi.plat} onChange={ubah('plat')} maxLength={15} autoCapitalize="characters" placeholder="Contoh: H 1234 AB" />}</Isian>
      <Isian label="Catatan" opsional>{id => <textarea id={id} rows={2} value={isi.catatan} onChange={ubah('catatan')} maxLength={300} />}</Isian>

      {ktp && <IsianKtp {...ktp} hariIni={hariIni} onGalat={setGalat} onFoto={f => { foto.current = f; }} />}
      {bawah}
      {galat && <p className="tm-galat" role="alert">{galat}</p>}
      <div className="tm-aksi">
        {onBatal && <button type="button" className="tm-tombol tepi" disabled={sibuk} onClick={onBatal}>Batal</button>}
        <button type="submit" className="tm-tombol" disabled={sibuk}>{sibuk ? 'Mengirim…' : tombol}</button>
      </div>
    </form>
  );
}
