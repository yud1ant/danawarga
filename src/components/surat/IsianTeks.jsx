import { useId, useRef, useState } from 'react';
import { DATA_DIRI, dariLayar, JENIS_KOLOM, keLayar, kolomBaru, labelDipakai, OTOMATIS, rapikanLabel } from '../../lib/surat/template';

const pecah = teks => [...new Set(teks.split(/[,\n]/).map(x => x.trim()).filter(Boolean))];

// Nama, jenis, dan pilihan satu isian buatan sendiri.
export function FormKolom({ t, awal, onSimpan, onBatal }) {
  const id = useId();
  const [f, setF] = useState({ label: awal?.label || '', jenis: awal?.jenis || 'teks', pilihan: (awal?.pilihan || []).join(', ') });
  const [galat, setGalat] = useState('');
  const simpan = () => {
    const pilihan = f.jenis === 'pilihan' ? pecah(f.pilihan) : [];
    if (!rapikanLabel(f.label)) return setGalat('Isi nama isiannya.');
    if (labelDipakai(t, f.label, awal?.id)) return setGalat('Nama itu sudah dipakai. Pilih dari daftar, atau pakai nama lain.');
    if (f.jenis === 'pilihan' && pilihan.length < 2) return setGalat('Isi minimal dua pilihan, pisahkan dengan koma.');
    return onSimpan(awal ? { ...awal, label: rapikanLabel(f.label), jenis: f.jenis, pilihan, contoh: undefined } : kolomBaru(f.label, f.jenis, pilihan));
  };
  return (
    <div className="sr-kolom">
      <div className="tm-isian"><label htmlFor={`${id}n`}>Nama isian</label><input id={`${id}n`} autoFocus maxLength={60} placeholder="Contoh: Nomor HP" value={f.label} onChange={e => setF({ ...f, label: e.target.value })} /></div>
      <div className="tm-isian"><label htmlFor={`${id}j`}>Jenis</label><select id={`${id}j`} value={f.jenis} onChange={e => setF({ ...f, jenis: e.target.value })}>{JENIS_KOLOM.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></div>
      {f.jenis === 'pilihan' && <div className="tm-isian"><label htmlFor={`${id}p`}>Pilihannya <small>(pisahkan dengan koma)</small></label><input id={`${id}p`} value={f.pilihan} onChange={e => setF({ ...f, pilihan: e.target.value })} /></div>}
      {galat && <p className="tm-galat" role="alert">{galat}</p>}
      <div className="tm-aksi"><button type="button" className="tm-tombol tepi" onClick={onBatal}>Batal</button><button type="button" className="tm-tombol" onClick={simpan}>{awal ? 'Pakai' : 'Tambah'}</button></div>
    </div>
  );
}

// Memilih isian yang sudah ada atau membuat yang baru. onPilih(kolom, baru).
export function PilihKolom({ t, label, onPilih, tanpaBaru = false }) {
  const [baru, setBaru] = useState(false);
  if (baru) return <FormKolom t={t} onBatal={() => setBaru(false)} onSimpan={k => { setBaru(false); onPilih(k, true); }} />;
  const pilih = e => {
    const v = e.target.value;
    if (v === '+') setBaru(true); else onPilih([...DATA_DIRI, ...OTOMATIS, ...t.kolom].find(x => x.id === v), false);
  };
  const isi = daftar => daftar.map(x => <option key={x.id} value={x.id}>{x.label}</option>);
  return (
    <select className="sr-sisip" aria-label={label} value="" onChange={pilih}>
      <option value="" disabled>{label}</option>
      {!tanpaBaru && <option value="+">Buat isian baru…</option>}
      {t.kolom.length > 0 && <optgroup label="Buatan sendiri">{isi(t.kolom)}</optgroup>}
      <optgroup label="Data warga">{isi(DATA_DIRI)}</optgroup>
      <optgroup label="Diisi otomatis">{isi(OTOMATIS)}</optgroup>
    </select>
  );
}

// Kotak teks yang memuat isian. Tersimpan sebagai {{id}}, tampil sebagai [Nama].
export default function IsianTeks({ t, label, ket, value, onChange, onKolom, baris = 1, tanpaBaru = false, ...lain }) {
  const id = useId();
  const kotak = useRef(null);
  const letak = useRef(null);
  const tampil = keLayar(value, t);
  const catat = e => { letak.current = e.target.selectionStart; };
  const sisip = (k, baru) => {
    const di = Math.min(letak.current ?? tampil.length, tampil.length), depan = tampil.slice(0, di), belakang = tampil.slice(di);
    const sela = depan && !/[\s(/.-]$/.test(depan) ? ' ' : '';
    if (baru) onKolom(k);
    onChange(`${dariLayar(depan, t)}${sela}{{${k.id}}}${dariLayar(belakang, t)}`);
    letak.current = di + sela.length + k.label.length + 2;
    requestAnimationFrame(() => { kotak.current?.focus(); kotak.current?.setSelectionRange(letak.current, letak.current); });
  };
  const sifat = { id, ref: kotak, value: tampil, onChange: e => { catat(e); onChange(dariLayar(e.target.value, t)); }, onSelect: catat, onBlur: catat, ...lain };
  return (
    <div className="tm-isian">
      <label htmlFor={id}>{label}{ket && <small> {ket}</small>}</label>
      {baris > 1 ? <textarea rows={Math.max(baris, Math.min(10, Math.ceil(tampil.length / 36) + tampil.split('\n').length - 1))} {...sifat} /> : <input {...sifat} />}
      <PilihKolom t={t} label="+ Sisipkan isian" onPilih={sisip} tanpaBaru={tanpaBaru} />
    </div>
  );
}
