import { useState } from 'react';
import { gabungKolom, JENIS_KOLOM, NOMOR_RAHASIA } from '../../lib/dataWarga';
import { idBaru } from '../../lib/lelang';

const KOSONG = { label: '', jenis: 'pilihan', untuk: 'keluarga', pilihan: '' };
const pecah = teks => [...new Set(teks.split(/[,\n]/).map(x => x.trim()).filter(Boolean))];

function IsianKolom({ awal, lama, onSimpan, onBatal }) {
  const [f, setF] = useState(awal);
  const simpan = () => {
    if (!f.label.trim()) return alert('Isi nama isiannya');
    const pilihan = pecah(f.pilihan);
    if (f.jenis === 'pilihan' && !pilihan.length) return alert('Isi pilihannya, pisahkan dengan koma');
    if (pilihan.length > 40 || pilihan.some(p => p.length > 60)) return alert('Paling banyak 40 pilihan, masing-masing 60 huruf.');
    return onSimpan({ label: f.label.trim(), jenis: f.jenis, untuk: f.untuk, pilihan: f.jenis === 'pilihan' ? pilihan : [] });
  };
  return (
    <div className="tm-form" style={{ padding: '14px 0', borderTop: '1px solid #f1f5f9' }}>
      <div className="tm-isian"><label htmlFor="kolom-nama">Nama isian</label><input id="kolom-nama" maxLength={60} placeholder="Contoh: Daya listrik PLN" value={f.label} onChange={e => setF({ ...f, label: e.target.value })} /></div>
      {!lama && (
        <div className="tm-dua">
          <div className="tm-isian"><label htmlFor="kolom-jenis">Jenis isian</label><select id="kolom-jenis" value={f.jenis} onChange={e => setF({ ...f, jenis: e.target.value })}>{JENIS_KOLOM.map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></div>
          <div className="tm-isian"><label htmlFor="kolom-untuk">Diisi</label><select id="kolom-untuk" value={f.untuk} onChange={e => setF({ ...f, untuk: e.target.value })}><option value="keluarga">Sekali saja</option><option value="orang">Tiap orang</option></select></div>
        </div>
      )}
      {f.jenis === 'pilihan' && <div className="tm-isian"><label htmlFor="kolom-pilihan">Pilihannya <small>(pisahkan dengan koma)</small></label><textarea id="kolom-pilihan" rows={3} placeholder="450 VA, 900 VA, 1300 VA, 2200 VA" value={f.pilihan} onChange={e => setF({ ...f, pilihan: e.target.value })} /></div>}
      <div className="tm-aksi"><button type="button" className="tm-tombol tepi" onClick={onBatal}>Batal</button><button type="button" className="tm-tombol" onClick={simpan}>{lama ? 'Pakai' : 'Tambah'}</button></div>
    </div>
  );
}

// Menyalakan fitur, memilih kolom, dan membuat kolom sendiri. Baru tersimpan saat tombol Simpan ditekan.
export default function AturKolom({ data, sibuk, onSimpan, onBatal }) {
  const [kolom, setKolom] = useState(() => gabungKolom(data.kolom, data.kolom_lama || []));
  const [hapus, setHapus] = useState([]);
  const [ubah, setUbah] = useState(''); // id kolom yang sedang diubah, atau 'baru'
  const nyala = data.aktif;
  const ganti = (id, isi) => setKolom(s => s.map(k => (k.id === id ? { ...k, ...isi } : k)));
  const buang = k => {
    if (data.kolom.some(x => x.id === k.id)) {
      if (!window.confirm(`Hapus isian "${k.label}" beserta semua isinya? Setelah Anda menekan Simpan, isinya tidak bisa dikembalikan. Kalau hanya ingin menyembunyikan, cukup hilangkan centangnya.`)) return;
      setHapus(h => [...h, k.id]);
    }
    setKolom(s => s.filter(x => x.id !== k.id));
  };
  const simpan = aktif => {
    if (ubah) return alert('Selesaikan dulu isian yang sedang diisi.');
    if (aktif && !kolom.some(k => k.aktif)) return alert('Centang minimal satu data.');
    if (!aktif && !window.confirm('Sembunyikan menu Data Warga? Menunya hilang dari semua warga dan pengurus. Data yang sudah diisi tetap tersimpan dan muncul lagi saat ditampilkan lewat Pengaturan.')) return undefined;
    return onSimpan({ aktif, kolom, hapus });
  };
  const kelompok = (untuk, judul) => {
    const isi = kolom.filter(k => k.untuk === untuk);
    return isi.length > 0 && (
      <section className="dw-panel">
        <h2 className="dw-sec">{judul}</h2>
        {isi.map(k => (ubah === k.id
          ? <IsianKolom key={k.id} lama awal={{ ...k, pilihan: k.pilihan.join(', ') }} onBatal={() => setUbah('')} onSimpan={b => { ganti(k.id, { label: b.label, pilihan: b.pilihan }); setUbah(''); }} />
          : (
            <div key={k.id} className="dt-kolom">
              <label><input type="checkbox" checked={k.aktif} onChange={e => ganti(k.id, { aktif: e.target.checked })} /><span>{k.label}<small>{NOMOR_RAHASIA.includes(k.id) ? '16 angka' : JENIS_KOLOM.find(j => j[0] === k.jenis)?.[1]}{k.jenis === 'pilihan' ? `: ${k.pilihan.slice(0, 3).join(', ')}${k.pilihan.length > 3 ? ', …' : ''}` : ''}</small></span></label>
              {(!k.bawaan || k.jenis === 'pilihan') && <button type="button" className="dw-link" aria-label={`Ubah ${k.label}`} onClick={() => setUbah(k.id)}>Ubah</button>}
              {!k.bawaan && <button type="button" className="dw-link" style={{ color: '#b91c1c' }} aria-label={`Hapus ${k.label}`} onClick={() => buang(k)}>Hapus</button>}
            </div>
          )))}
      </section>
    );
  };

  return (
    <>
      <section className="dw-panel">
        <h2 className="dw-sec" style={{ marginTop: 0 }}>{nyala ? 'Centang yang ingin diminta' : 'Pengaturan Data Warga'}</h2>
        <p style={{ marginTop: 4 }}>Warga mengisi datanya sendiri lewat aplikasi, dan admin bisa mengisikan untuk yang tidak memakai aplikasi.</p>
        <div className="dt-aman">
          <b>Keamanan data</b>
          <p>Data tersimpan di server dalam keadaan terenkripsi. Di aplikasi, yang bisa melihat hanya Anda (admin) dan warga yang bersangkutan.</p>
          {data.admin?.length > 1 && <p>Admin komunitas ini ada {data.admin.length}: {data.admin.join(', ')}. Semuanya bisa melihat data ini.</p>}
          <p>Keamanan data sepenuhnya menjadi tanggung jawab Anda (admin), termasuk file Excel yang diunduh.</p>
        </div>
        {!nyala && data.kolom_lama?.length > 0 && <p style={{ marginTop: 8 }}>Isian lama <b>{data.kolom_lama.join(', ')}</b> beserta isinya otomatis dipindah ke sini.</p>}
        <p style={{ marginTop: 8 }}>Centang data yang ingin Anda minta dari warga. Nama, hubungan, dan status tinggal pasti diminta, jadi tidak ada di daftar.</p>
      </section>
      {kelompok('keluarga', 'Diisi sekali saja')}
      {kelompok('orang', 'Diisi untuk tiap orang')}
      <section className="dw-panel">
        {ubah === 'baru'
          ? <IsianKolom awal={KOSONG} onBatal={() => setUbah('')} onSimpan={b => { setKolom(s => [...s, { ...b, id: `x_${idBaru().replace(/-/g, '').slice(0, 16)}`, aktif: true, bawaan: false }]); setUbah(''); }} />
          : <button type="button" className="tm-tambah" style={{ width: '100%' }} onClick={() => setUbah('baru')}>+ Tambah isian sendiri</button>}
      </section>
      <div className="tm-aksi tm-form" style={{ flexDirection: 'row' }}>
        <button type="button" className="tm-tombol tepi" disabled={sibuk} onClick={onBatal}>Batal</button>
        <button type="button" className="tm-tombol" disabled={sibuk} onClick={() => simpan(true)}>{sibuk ? 'Menyimpan…' : nyala ? 'Simpan' : 'Mulai pakai'}</button>
      </div>
      {nyala && (
        <div className="dt-sembunyi">
          <button type="button" className="dt-tautan" disabled={sibuk} onClick={() => simpan(false)}>Sembunyikan menu Data Warga</button>
          <p>Kalau belum ingin dipakai. Data yang sudah diisi tidak hilang.</p>
        </div>
      )}
    </>
  );
}
