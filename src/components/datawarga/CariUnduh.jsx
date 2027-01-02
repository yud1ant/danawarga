import { useMemo, useState } from 'react';
import { barisExcel, bisaDipilih, kolomLengkap, KOSONG, NOMOR_RAHASIA, nilaiKolom, perKeluarga, samarkan, saring, tampilNilai } from '../../lib/dataWarga';
import { unduhExcel } from '../../lib/excelSederhana';
import { todayStr } from '../../utils';

function Saringan({ s, daftar, onUbah, onBuang }) {
  const k = daftar.find(x => x.id === s.kolom);
  const batas = k.jenis === 'angka' || k.jenis === 'tanggal';
  const bolehKosong = !k.id.startsWith('_') || ['_umur', '_kelompok'].includes(k.id);
  return (
    <div className="dt-saring tm-form">
      <div className="dt-atas">
        <select aria-label="Data yang dicari" value={s.kolom} onChange={e => onUbah({ kolom: e.target.value })}>{daftar.map(x => <option key={x.id} value={x.id}>{x.label}</option>)}</select>
        <button type="button" className="tm-buang" aria-label={`Hapus kriteria ${k.label}`} onClick={onBuang}>×</button>
      </div>
      {(k.jenis === 'pilihan' || k.jenis === 'yatidak') && (
        <select aria-label={`Isi ${k.label}`} value={s.nilai || ''} onChange={e => onUbah({ kolom: s.kolom, nilai: e.target.value })}>
          <option value="">Semua</option>{bisaDipilih(k).map(p => <option key={p} value={p}>{p}</option>)}{bolehKosong && <option value={KOSONG}>Belum diisi</option>}
        </select>
      )}
      {k.jenis === 'teks' && <input aria-label={`Isi ${k.label}`} placeholder="Ketik sebagian isinya" value={s.nilai === KOSONG ? '' : s.nilai || ''} onChange={e => onUbah({ kolom: s.kolom, nilai: e.target.value })} />}
      {batas && (
        <div className="tm-dua">
          {[['dari', 'Dari'], ['sampai', 'Sampai']].map(([n, label]) => <input key={n} type={k.jenis === 'tanggal' ? 'date' : 'text'} inputMode={k.jenis === 'angka' ? 'numeric' : undefined} aria-label={`${k.label} ${label.toLowerCase()}`} placeholder={label} value={s[n] || ''} onChange={e => onUbah({ kolom: s.kolom, dari: s.dari, sampai: s.sampai, [n]: k.jenis === 'angka' ? e.target.value.replace(/[^\d.]/g, '') : e.target.value })} />)}
        </div>
      )}
    </div>
  );
}

export default function CariUnduh({ keluarga, kolom, komunitas, saringan, setSaringan }) {
  const daftar = useMemo(() => kolomLengkap(kolom), [kolom]);
  const [per, setPer] = useState(() => (saringan.length && saringan.every(s => daftar.find(k => k.id === s.kolom)?.untuk === 'keluarga') ? 'keluarga' : 'orang'));
  // null = pilihan bawaan: mengikuti saringan. NIK dan KK tidak pernah ikut kecuali dicentang.
  const [pilih, setPilih] = useState(null);
  const [atur, setAtur] = useState(false);
  const boleh = daftar.filter(k => per === 'orang' || k.untuk === 'keluarga');
  const bawaan = [per === 'orang' ? '_nama' : '_kepala', per === 'orang' ? '_hubungan' : '_jumlah', 'alamat', ...saringan.map(s => s.kolom)].filter(id => !NOMOR_RAHASIA.includes(id));
  const dipilih = boleh.filter(k => (pilih || bawaan).includes(k.id));
  const hariIni = todayStr();
  const cocok = useMemo(() => saring(keluarga, kolom, saringan, hariIni), [keluarga, kolom, saringan, hariIni]);
  const baris = per === 'keluarga' ? perKeluarga(cocok) : cocok;
  const utama = per === 'keluarga' ? '_kepala' : '_nama';
  const isi = (k, b) => { const v = tampilNilai(k, nilaiKolom(k, b, hariIni)); return NOMOR_RAHASIA.includes(k.id) ? samarkan(v) : v; };
  const ubah = (i, s) => { setSaringan(saringan.map((x, n) => (n === i ? s : x))); };
  const unduh = () => {
    const rahasia = dipilih.filter(k => NOMOR_RAHASIA.includes(k.id));
    if (rahasia.length && !window.confirm(`Berkas ini memuat ${rahasia.map(k => k.label).join(' dan ')}. Kirim hanya kepada yang berhak, jangan ke grup. Lanjut unduh?`)) return;
    unduhExcel(barisExcel(baris, dipilih, hariIni), `data-warga-${hariIni}.xlsx`, `Data ${komunitas || 'warga'}`);
  };
  return (
    <>
      <section className="dw-panel">
        <h2 className="dw-sec" style={{ marginTop: 0 }}>Cari data apa?</h2>
        {!saringan.length && <p>Sekarang semua data tampil. Tambah kriteria untuk mencari yang tertentu, misalnya {daftar.some(k => k.id === '_umur') ? 'umur di atas 60 tahun' : 'menurut status tinggal'}.</p>}
        {saringan.map((s, i) => daftar.some(k => k.id === s.kolom) && <Saringan key={i} s={s} daftar={daftar} onUbah={x => ubah(i, x)} onBuang={() => setSaringan(saringan.filter((_, n) => n !== i))} />)}
        <button type="button" className="tm-tambah" style={{ width: '100%', marginTop: 10 }} onClick={() => setSaringan([...saringan, { kolom: daftar.find(k => !k.id.startsWith('_') && k.jenis === 'pilihan')?.id || '_hubungan' }])}>+ Tambah kriteria</button>
      </section>
      <div className="dt-tab" style={{ gridTemplateColumns: '1fr 1fr' }} role="group" aria-label="Bentuk daftar">
        {[['orang', 'Per orang'], ['keluarga', 'Per keluarga']].map(([k, label]) => <button key={k} type="button" aria-pressed={per === k} onClick={() => { setPer(k); setPilih(null); }}>{label}</button>)}
      </div>
      <section className="dw-panel">
        <h2 className="dw-sec" style={{ marginTop: 0 }}>{baris.length} {per === 'keluarga' ? 'keluarga' : 'orang'}</h2>
        <button type="button" className="dt-tautan" aria-expanded={atur} onClick={() => setAtur(!atur)}>{atur ? 'Tutup pilihan data' : `Pilih data yang ditampilkan (${dipilih.length})`}</button>
        {atur && <div className="dt-pilih">{boleh.map(k => <label key={k.id}><input type="checkbox" checked={dipilih.includes(k)} disabled={k.id === utama} onChange={e => setPilih(e.target.checked ? [...dipilih.map(x => x.id), k.id] : dipilih.map(x => x.id).filter(id => id !== k.id))} />{k.label}</label>)}</div>}
        <button type="button" className="tm-tombol" style={{ width: '100%', margin: '8px 0' }} disabled={!baris.length} onClick={unduh}>Unduh Excel ({baris.length} baris)</button>
        <ul className="dt-hasil">
          {baris.slice(0, 100).map(b => <li key={b.o.id}><b>{isi(daftar.find(k => k.id === utama), b)}</b>{dipilih.filter(k => k.id !== utama).map(k => `${k.label}: ${isi(k, b) || '-'}`).join(' · ')}</li>)}
        </ul>
        {baris.length > 100 && <p>Menampilkan 100 baris pertama. Berkas Excel memuat semuanya.</p>}
        {!baris.length && <p>Tidak ada yang cocok dengan kriteria ini.</p>}
      </section>
    </>
  );
}
