import { useEffect, useState } from 'react';
import useKembaliMenutup from '../../lib/useKembaliMenutup';
import { bacaFotoSurat, kecilkanFoto } from '../../lib/surat/suratAi';
import ProgresBaca from './ProgresBaca';
import { Kepala } from './Umum';

// Foto surat kosong -> template. `onJadi` menerima { template, kop, foto } dan membuka editor untuk diperiksa.
export default function KirimFoto({ tenant, onJadi, onKembali }) {
  const [foto, setFoto] = useState(null); // { blob, url }
  const [galat, setGalat] = useState('');
  const [sibuk, setSibuk] = useState(false);
  const batal = () => { if (!sibuk || window.confirm('Surat sedang dibaca. Tinggalkan halaman ini?')) onKembali(); };
  useKembaliMenutup(true, batal);
  useEffect(() => () => { if (foto) URL.revokeObjectURL(foto.url); }, [foto]);

  const pilih = async e => {
    const berkas = e.target.files?.[0]; e.target.value = '';
    if (!berkas) return;
    setGalat('');
    try { const blob = await kecilkanFoto(berkas); setFoto({ blob, url: URL.createObjectURL(blob) }); } catch { setGalat('Foto itu tidak bisa dibuka. Pilih foto JPG atau PNG.'); }
  };
  const baca = async () => {
    setSibuk(true); setGalat('');
    const h = await bacaFotoSurat(tenant, foto.blob);
    if (h.galat) { setGalat(h.galat); setSibuk(false); return; }
    onJadi({ ...h, foto: foto.blob });
  };
  return (
    <>
      <Kepala judul="Kirim foto surat" ket="AI menulis ulang suratnya menjadi template. Setelah itu Anda periksa dan perbaiki bila ada yang salah." onKembali={batal} />
      <section className="dw-panel tm-form">
        <ul className="sr-syarat">
          <li><b>Kirim format yang masih kosong.</b> Jangan kirim surat yang berisi nama atau NIK warga.</li>
          <li>Seluruh halaman terlihat, tegak, dan terang.</li>
        </ul>
        {sibuk && <ProgresBaca />}
        {foto && <img className="sr-foto" src={foto.url} alt="Foto surat yang akan dibaca" />}
        {galat && <p className="tm-galat" role="alert">{galat}</p>}
        {!sibuk && (
          <>
            {foto && <button type="button" className="dw-btn main" onClick={baca}>Baca - Jadikan Template</button>}
            <label className={`dw-btn ${foto ? 'ghost' : 'main'} sr-pilih-foto`}>{foto ? 'Ganti foto' : 'Pilih atau ambil foto'}<input type="file" accept="image/*" onChange={pilih} /></label>
          </>
        )}
      </section>
    </>
  );
}
