import { useEffect, useMemo, useState } from 'react';
import { todayStr } from '../../utils';
import { idBaru } from '../../lib/lelang';
import useKembaliMenutup from '../../lib/useKembaliMenutup';
import { DATA_DIRI, ditanyakan, JENIS_KOLOM, keLayar, kolomBaru, nilaiContoh, periksaTemplate, rapikanTemplate } from '../../lib/surat/template';
import { dariSiapPakai } from '../../lib/surat/siapPakai';
import IsianTeks, { FormKolom, PilihKolom } from './IsianTeks';
import KertasSurat from './KertasSurat';

const NAMA_BLOK = { paragraf: 'Kalimat', isian: 'Daftar isian', subjudul: 'Subjudul', pilihan: 'Daftar centang' };
const pindah = (daftar, i, arah) => { const d = [...daftar]; [d[i], d[i + arah]] = [d[i + arah], d[i]]; return d; };

function Geser({ i, jumlah, nama, onPindah, onHapus }) {
  return (
    <span className="sr-geser">
      <button type="button" disabled={!i} aria-label={`Naikkan ${nama}`} onClick={() => onPindah(-1)}>↑</button>
      <button type="button" disabled={i === jumlah - 1} aria-label={`Turunkan ${nama}`} onClick={() => onPindah(1)}>↓</button>
      <button type="button" className="buang" aria-label={`Hapus ${nama}`} onClick={onHapus}>×</button>
    </span>
  );
}

function DaftarIsian({ t, blok, onUbah, onKolom }) {
  const [buka, setBuka] = useState('');
  const ganti = (id, isi) => onUbah({ baris: blok.baris.map(x => (x.id === id ? { ...x, ...isi } : x)) });
  return (
    <>
      <ul className="sr-baris">
        {blok.baris.map((x, i) => (
          <li key={x.id}>
            <button type="button" className="sr-baris-kepala" aria-expanded={buka === x.id} onClick={() => setBuka(buka === x.id ? '' : x.id)}><span><b>{x.label || 'Tanpa label'}</b>{keLayar(x.nilai, t) || 'Belum ada isian'}</span><i>{buka === x.id ? 'Tutup' : 'Ubah'}</i></button>
            {buka === x.id && (
              <div className="tm-form sr-baris-isi">
                <div className="tm-isian"><label htmlFor={`l${x.id}`}>Tulisan di surat</label><input id={`l${x.id}`} maxLength={80} value={x.label} onChange={e => ganti(x.id, { label: e.target.value })} /></div>
                <IsianTeks t={t} label="Isinya" value={x.nilai} maxLength={300} onChange={nilai => ganti(x.id, { nilai })} onKolom={onKolom} />
                <Geser i={i} jumlah={blok.baris.length} nama={x.label || 'baris'} onPindah={a => onUbah({ baris: pindah(blok.baris, i, a) })} onHapus={() => onUbah({ baris: blok.baris.filter(y => y.id !== x.id) })} />
              </div>
            )}
          </li>
        ))}
      </ul>
      <PilihKolom t={t} label="+ Tambah baris" onPilih={(k, baru) => { if (baru) onKolom(k); onUbah({ baris: [...blok.baris, { id: idBaru(), label: k.label, nilai: `{{${k.id}}}` }] }); }} />
      <label className="sr-cek"><input type="checkbox" checked={Boolean(blok.bernomor)} onChange={e => onUbah({ bernomor: e.target.checked })} /><span>Beri nomor 1, 2, 3</span></label>
    </>
  );
}

export default function EditorTemplate({ awal, kop, baru, foto, onSimpan, onBatal, onHapus }) {
  const [t, setT] = useState(awal);
  const [urlFoto, setUrlFoto] = useState('');
  useEffect(() => { // foto asli hanya ada di memori selama halaman ini terbuka
    if (!foto) return undefined;
    const url = URL.createObjectURL(foto);
    Promise.resolve().then(() => setUrlFoto(url));
    return () => URL.revokeObjectURL(url);
  }, [foto]);
  const [tab, setTab] = useState('ubah');
  const [ubahKolom, setUbahKolom] = useState('');
  const [galat, setGalat] = useState([]);
  const [sibuk, setSibuk] = useState(false);
  const isi = x => { setGalat([]); setT(s => ({ ...s, ...x })); };
  const tambahKolom = k => setT(s => (s.kolom.some(x => x.id === k.id) ? s : { ...s, kolom: [...s.kolom, k] }));
  const ubahBlok = (id, x) => { setGalat([]); return setT(s => ({ ...s, isi: s.isi.map(b => (b.id === id ? { ...b, ...x } : b)) })); };
  const ubahTtd = (id, x) => setT(s => ({ ...s, ttd: s.ttd.map(b => (b.id === id ? { ...b, ...x } : b)) }));
  const nilai = useMemo(() => nilaiContoh(t, kop, todayStr()), [t, kop]);
  const periksa = periksaTemplate(t);
  const tanya = ditanyakan(t);

  const tambahBlok = jenis => {
    const id = idBaru();
    if (jenis === 'pilihan') {
      let n = 1; while (t.kolom.some(x => x.label === `Pilihan ${n}`)) n++;
      const k = kolomBaru(`Pilihan ${n}`, 'pilihan');
      return setT(s => ({ ...s, kolom: [...s.kolom, k], isi: [...s.isi, { id, jenis, kolom: k.id, butir: ['', ''] }] }));
    }
    return isi({ isi: [...t.isi, { id, jenis, ...(jenis === 'isian' ? { baris: [] } : { teks: '' }) }] });
  };
  const hapusBlok = b => {
    if ((b.teks || b.baris?.length || b.butir?.some(Boolean)) && !window.confirm(`Hapus bagian "${NAMA_BLOK[b.jenis]}" ini?`)) return;
    isi({ isi: t.isi.filter(x => x.id !== b.id) });
  };
  const simpan = async () => {
    setGalat(periksa.galat);
    if (periksa.galat.length) { setTab('ubah'); return; }
    if (periksa.ingat.length && !window.confirm(`Periksa lagi:\n\n- ${periksa.ingat.join('\n- ')}\n\nTetap simpan?`)) return;
    setSibuk(true);
    const pesan = await onSimpan(rapikanTemplate(t));
    if (pesan) { setGalat([pesan]); setSibuk(false); }
  };
  const awalLagi = () => {
    if (!window.confirm('Kembalikan surat ini ke template awal? Semua perubahan Anda di surat ini hilang.')) return;
    setT(dariSiapPakai(t.asal, t));
  };
  const batal = () => { if ((!foto && JSON.stringify(t) === JSON.stringify(awal)) || window.confirm(foto ? 'Keluar tanpa menyimpan? Hasil bacaan foto ini hilang.' : 'Keluar tanpa menyimpan perubahan?')) onBatal(); };

  useKembaliMenutup(true, batal);

  return (
    <>
      <header className="dw-head"><div><button type="button" className="dw-link" onClick={batal}>‹ Kembali</button><h1>{baru ? 'Jenis surat baru' : t.nama || 'Ubah surat'}</h1></div></header>
      <div className="dt-tab" style={{ gridTemplateColumns: foto ? '1fr 1fr 1fr' : '1fr 1fr' }} role="group" aria-label="Tampilan">
        <button type="button" aria-pressed={tab === 'ubah'} onClick={() => setTab('ubah')}>Ubah</button>
        <button type="button" aria-pressed={tab === 'lihat'} onClick={() => setTab('lihat')}>Pratinjau</button>
        {foto && <button type="button" aria-pressed={tab === 'foto'} onClick={() => setTab('foto')}>Foto asli</button>}
      </div>

      {foto && tab !== 'foto' && <p className="dw-info">Ini hasil bacaan AI dan bisa salah. Cocokkan dengan foto asli sebelum disimpan.</p>}
      {tab === 'foto' && urlFoto && <img className="sr-foto" src={urlFoto} alt="Foto surat asli" />}

      {tab === 'lihat' && <><p className="dw-info">Data karangan. Yang berwarna kuning diisi aplikasi.</p><KertasSurat template={t} kop={kop} nilai={nilai} tandai /></>}

      {tab === 'ubah' && (
        <>
          <section className="dw-panel tm-form">
            <div className="tm-isian"><label htmlFor="sr-nama">Nama jenis surat <small>(dilihat warga saat memilih)</small></label><input id="sr-nama" maxLength={80} placeholder="Contoh: Surat Pengantar Nikah" value={t.nama} onChange={e => isi({ nama: e.target.value })} /></div>
            <div className="tm-isian"><label htmlFor="sr-judul">Judul di surat</label><input id="sr-judul" maxLength={100} value={t.judul} onChange={e => isi({ judul: e.target.value })} /></div>
            <IsianTeks t={t} label="Nomor surat" baris={2} value={t.nomor} maxLength={150} onChange={nomor => isi({ nomor: nomor.replace(/\n/g, '') })} onKolom={tambahKolom} tanpaBaru />
          </section>

          <h2 className="dw-sec">Isi surat</h2>
          <p className="dw-info">Tulisan di dalam kurung siku, seperti [Nama], diganti data warga secara otomatis.</p>
          {t.isi.map((b, i) => (
            <section key={b.id} className="dw-panel tm-form">
              <div className="sr-blok"><h3>{NAMA_BLOK[b.jenis]}</h3><Geser i={i} jumlah={t.isi.length} nama={NAMA_BLOK[b.jenis]} onPindah={a => isi({ isi: pindah(t.isi, i, a) })} onHapus={() => hapusBlok(b)} /></div>
              {b.jenis === 'paragraf' && <IsianTeks t={t} label="Kalimatnya" baris={3} maxLength={3000} value={b.teks} onChange={teks => ubahBlok(b.id, { teks })} onKolom={tambahKolom} />}
              {b.jenis === 'subjudul' && <div className="tm-isian"><label htmlFor={b.id}>Tulisannya</label><input id={b.id} maxLength={100} placeholder="Contoh: DATA ANAK" value={b.teks} onChange={e => ubahBlok(b.id, { teks: e.target.value })} /></div>}
              {b.jenis === 'isian' && <DaftarIsian t={t} blok={b} onUbah={x => ubahBlok(b.id, x)} onKolom={tambahKolom} />}
              {b.jenis === 'pilihan' && <div className="tm-isian"><label htmlFor={b.id}>Pilihannya <small>(satu baris satu pilihan)</small></label><textarea id={b.id} rows={4} maxLength={1000} placeholder={'Beasiswa\nPengobatan'} value={b.butir.join('\n')} onChange={e => ubahBlok(b.id, { butir: e.target.value.split('\n') })} /></div>}
            </section>
          ))}
          <div className="sr-tambah">{Object.entries(NAMA_BLOK).map(([jenis, nama]) => <button key={jenis} type="button" className="tm-tambah" onClick={() => tambahBlok(jenis)}>+ {nama}</button>)}</div>

          <h2 className="dw-sec">Tanda tangan</h2>
          {t.ttd.map((x, i) => (
            <section key={x.id} className="dw-panel tm-form">
              <div className="sr-blok"><h3>Tanda tangan {i + 1}</h3><button type="button" className="dt-tautan buang" onClick={() => isi({ ttd: t.ttd.filter(y => y.id !== x.id) })}>Hapus</button></div>
              <div className="tm-isian"><label htmlFor={`p${x.id}`}>Letaknya</label><select id={`p${x.id}`} value={x.posisi} onChange={e => ubahTtd(x.id, { posisi: e.target.value })}><option value="kiri">Kiri</option><option value="kanan">Kanan</option><option value="tengah">Tengah bawah</option></select></div>
              <IsianTeks t={t} label="Tulisan di atasnya" baris={2} maxLength={300} value={x.atas} onChange={atas => ubahTtd(x.id, { atas })} onKolom={tambahKolom} />
              <IsianTeks t={t} label="Nama" ket="(kosong = titik-titik)" maxLength={100} value={x.nama} onChange={nama => ubahTtd(x.id, { nama })} onKolom={tambahKolom} />
            </section>
          ))}
          {t.ttd.length < 4 && <button type="button" className="tm-tambah" onClick={() => isi({ ttd: [...t.ttd, { id: idBaru(), posisi: 'tengah', atas: 'Mengetahui,', nama: '' }] })}>+ Tanda tangan</button>}

          <section className="dw-panel tm-form"><IsianTeks t={t} label="Catatan paling bawah" ket="(boleh kosong)" baris={2} maxLength={500} value={t.catatan} onChange={catatan => isi({ catatan })} onKolom={tambahKolom} /></section>

          <section className="dw-panel">
            <h2 className="dw-sec" style={{ marginTop: 0 }}>Yang ditanyakan ke warga</h2>
            <p>Data diri diambil dari Data Warga bila sudah ada. Warga tinggal memeriksa.</p>
            {tanya.map(k => {
              const sendiri = t.kolom.find(x => x.id === k.id);
              if (sendiri && ubahKolom === k.id) return <div key={k.id} className="tm-form"><FormKolom t={t} awal={sendiri} onBatal={() => setUbahKolom('')} onSimpan={x => { isi({ kolom: t.kolom.map(y => (y.id === x.id ? x : y)) }); setUbahKolom(''); }} /></div>;
              const centang = t.isi.some(b => b.jenis === 'pilihan' && b.kolom === k.id);
              return <div key={k.id} className="dt-kolom"><span style={{ flex: 1 }}><b>{k.label}</b><small>{DATA_DIRI.some(d => d.id === k.id) ? 'Data warga' : centang ? 'Daftar centang' : JENIS_KOLOM.find(j => j[0] === k.jenis)?.[1]}</small></span>{sendiri && !centang && <button type="button" className="dw-link" aria-label={`Ubah ${k.label}`} onClick={() => setUbahKolom(k.id)}>Ubah</button>}</div>;
            })}
            {!tanya.length && <p>Belum ada.</p>}
          </section>

          {(!baru && dariSiapPakai(t.asal)) && <button type="button" className="dt-tautan" onClick={awalLagi}>Kembalikan ke template awal</button>}
          {!baru && <button type="button" className="dt-tautan buang" onClick={() => onHapus(t)}>Hapus jenis surat ini</button>}
        </>
      )}

      <div className="sr-bawah">{galat.length > 0 && <p className="tm-galat" role="alert">{galat.join(' ')}</p>}<button type="button" className="tm-tombol tepi" onClick={batal}>Batal</button><button type="button" className="tm-tombol" disabled={sibuk} onClick={simpan}>Simpan</button></div>
    </>
  );
}
