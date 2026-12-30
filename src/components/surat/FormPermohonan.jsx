import { useId, useMemo, useState } from 'react';
import { todayStr } from '../../utils';
import useKembaliMenutup from '../../lib/useKembaliMenutup';
import { cekNilai, isianSurat, nilaiCetak } from '../../lib/surat/permohonan';
import KertasSurat from './KertasSurat';

function Isian({ k, nilai, onUbah }) {
  const id = useId();
  const angka = k.id === 'nik' || k.id === 'kk';
  return (
    <div className="tm-isian">
      <label htmlFor={id}>{k.label}</label>
      {k.jenis === 'pilihan'
        ? <select id={id} value={nilai} onChange={e => onUbah(e.target.value)}><option value="">Pilih</option>{nilai && !k.pilihan.includes(nilai) && <option value={nilai}>{nilai}</option>}{k.pilihan.map(p => <option key={p} value={p}>{p}</option>)}</select>
        : k.id === 'keperluan'
          ? <textarea id={id} rows={2} maxLength={300} placeholder="Contoh: Pengurusan SKCK" value={nilai} onChange={e => onUbah(e.target.value)} />
          : <input id={id} type={k.jenis === 'tanggal' ? 'date' : 'text'} inputMode={angka || k.jenis === 'angka' ? 'numeric' : undefined} autoComplete="off" maxLength={angka ? 20 : 300} value={nilai} onChange={e => onUbah(e.target.value)} />}
    </div>
  );
}

// Mengisi satu surat, melihat hasilnya, lalu mengirim. onKirim mengembalikan pesan salah, '' bila berhasil.
export default function FormPermohonan({ judul, ket, template: t, kop, awal, wajib = true, tombol = 'Kirim permohonan', hanya = null, catatan = '', onKirim, onBatal }) {
  const [nilai, setNilai] = useState(awal);
  const [lihat, setLihat] = useState(false);
  const [semua, setSemua] = useState(false);
  const [galat, setGalat] = useState('');
  const [sibuk, setSibuk] = useState(false);
  const cetak = useMemo(() => nilaiCetak(t, kop, nilai, { tanggal: todayStr() }), [t, kop, nilai]);
  // Diminta membetulkan: yang ditanyakan hanya isian yang salah.
  const kolom = isianSurat(t), salah = kolom.filter(k => hanya?.includes(k.id)), sebagian = salah.length > 0 && !semua;
  const keluar = () => { if (!sibuk && (JSON.stringify(nilai) === JSON.stringify(awal) || window.confirm('Keluar? Isian di sini belum dikirim.'))) onBatal(); };
  const mundur = () => { if (lihat) { setLihat(false); window.scrollTo(0, 0); } else keluar(); };
  useKembaliMenutup(true, mundur);
  const lanjut = () => { const g = cekNilai(t, nilai, wajib); setGalat(g); if (g) setSemua(true); if (!g) { setLihat(true); window.scrollTo(0, 0); } };
  const kirim = async () => {
    setSibuk(true);
    const g = await onKirim(nilai);
    if (g) { setGalat(g); setSibuk(false); }
  };
  return (
    <>
      <header className="dw-head"><div><button type="button" className="dw-link" onClick={mundur}>‹ Kembali</button><h1>{lihat ? 'Periksa suratnya' : judul}</h1><p>{lihat ? 'Pastikan semua isiannya benar. Nomor surat diisi setelah disetujui.' : ket}</p></div></header>
      {lihat ? <KertasSurat template={t} kop={kop} nilai={cetak} tandai />
        : <section className="dw-panel tm-form">{catatan && <p><b>Catatan pengurus:</b> {catatan}</p>}{(sebagian ? salah : kolom).map(k => <Isian key={k.id} k={k} nilai={nilai[k.id] || ''} onUbah={v => { setGalat(''); setNilai(s => ({ ...s, [k.id]: v })); }} />)}{sebagian && salah.length < kolom.length && <button type="button" className="dt-tautan" onClick={() => setSemua(true)}>Ubah isian lain juga</button>}</section>}
      <div className="sr-bawah">
        {galat && <p className="tm-galat" role="alert">{galat}</p>}
        <button type="button" className="tm-tombol tepi" disabled={sibuk} onClick={lihat ? mundur : keluar}>{lihat ? 'Ubah' : 'Batal'}</button>
        <button type="button" className="tm-tombol" disabled={sibuk} onClick={lihat ? kirim : lanjut}>{lihat ? (sibuk ? 'Mengirim…' : tombol) : 'Lihat surat'}</button>
      </div>
    </>
  );
}
