import { useState } from 'react';
import useKembaliMenutup from '../../lib/useKembaliMenutup';
import { isTampilDiDirektori } from '../../lib/daftarWarga';
import { tanpaAplikasi } from '../../lib/wargaTanpaAplikasi';
import { petugasSurat } from '../../lib/surat/suratRpc';
import { PilihWarga } from '../datawarga/FormKeluarga';
import { Kepala } from './Umum';

// Admin menunjuk sekretaris surat. Izinnya hanya di halaman Surat, bukan peran akun baru.
export default function Sekretaris({ tenant, petugas, wargaList, setToast, onSimpan, onKembali }) {
  const [sibuk, setSibuk] = useState(false);
  const [galat, setGalat] = useState('');
  useKembaliMenutup(true, onKembali);
  const simpan = async (baru, pesan) => {
    setSibuk(true); setGalat('');
    const h = await petugasSurat(tenant, baru);
    if (h.ok) { await onSimpan(); setToast(pesan, 'success'); } else setGalat(h.pesan);
    setSibuk(false);
  };
  const tambah = w => { if (!sibuk && window.confirm(`Jadikan ${w.nama} sekretaris surat? Ia bisa melihat isian semua permohonan surat, termasuk NIK.`)) simpan([...petugas, w.id], `${w.nama} sekarang bisa mengurus surat`); };
  const lepas = (id, nama) => { if (window.confirm(`Hentikan ${nama} sebagai sekretaris surat?`)) simpan(petugas.filter(x => x !== id), 'Sekretaris dihentikan'); };
  return (
    <>
      <Kepala judul="Sekretaris surat" ket="Bisa memeriksa, menyetujui, membuat, dan mencetak surat. Tidak bisa mengubah kop, jenis surat, atau membuka keuangan." onKembali={onKembali} />
      {galat && <p className="tm-galat" role="alert">{galat}</p>}
      {petugas.length > 0 && <ul className="dw-list">{petugas.map(id => { const nama = wargaList.find(w => w.id === id)?.nama || 'Warga yang sudah dihapus'; return (
        <li key={id}><div className="dw-row"><span className="dw-main"><span className="dw-name">{nama}</span></span><button type="button" className="dt-tautan buang" disabled={sibuk} onClick={() => lepas(id, nama)}>Hentikan</button></div></li>); })}</ul>}
      {petugas.length < 5 && <><h2 className="dw-sec">{petugas.length ? 'Tambah sekretaris' : 'Pilih dari daftar warga'}</h2>
        <section className="dw-panel"><PilihWarga daftar={wargaList.filter(w => isTampilDiDirektori(w) && !tanpaAplikasi(w) && !(w.roles || []).includes('admin') && !petugas.includes(w.id))} onPilih={tambah} /></section></>}
    </>
  );
}
