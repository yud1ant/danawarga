import { useRef, useState } from 'react';
import { KotakCari } from '../DaftarWargaParts';
import { todayStr } from '../../utils';
import { cocokCari } from '../../lib/daftarWarga';
import { bisaDipilih, cekIsian, HUBUNGAN, kolomAktif, NOMOR_RAHASIA, orangBaru, samarkan, STATUS } from '../../lib/dataWarga';
import { idBaru } from '../../lib/lelang';

// NIK dan KK yang sudah tersimpan tampil samar sampai diminta.
function IsianNomor({ id, value, onChange }) {
  const [buka, setBuka] = useState(!value);
  if (!buka) return <div className="dt-nomor"><input id={id} readOnly value={samarkan(value)} /><button type="button" onClick={() => setBuka(true)}>Tampilkan</button></div>;
  return <input id={id} inputMode="numeric" autoComplete="off" maxLength={24} placeholder="16 angka" value={value} onChange={e => onChange(e.target.value.replace(/[^\d ]/g, ''))} />;
}

function Isian({ kolom: k, awalan, value = '', onChange }) {
  const id = `${awalan}-${k.id}`;
  const daftar = bisaDipilih(k);
  let isi;
  if (NOMOR_RAHASIA.includes(k.id)) isi = <IsianNomor id={id} value={value} onChange={onChange} />;
  else if (k.jenis === 'pilihan' || k.jenis === 'yatidak') {
    isi = (
      <select id={id} value={value} onChange={e => onChange(e.target.value)}>
        <option value="">Belum diisi</option>
        {[...daftar, ...(value && !daftar.includes(value) ? [value] : [])].map(p => <option key={p} value={p}>{p}</option>)}
      </select>
    );
  } else if (k.jenis === 'tanggal') isi = <input id={id} type="date" min="1900-01-01" max={k.id === 'lahir' ? todayStr() : '2100-12-31'} value={value} onChange={e => onChange(e.target.value)} />;
  else isi = <input id={id} inputMode={k.jenis === 'angka' ? 'decimal' : undefined} maxLength={k.jenis === 'angka' ? 15 : 300} value={value} onChange={e => onChange(e.target.value)} />;
  return <div className="tm-isian"><label htmlFor={id}>{k.label}</label>{isi}</div>;
}

export function PilihWarga({ daftar, onPilih, placeholder = 'Cari nama warga' }) {
  const [cari, setCari] = useState('');
  const hasil = daftar.filter(w => cocokCari(w, cari));
  return (
    <div>
      <KotakCari value={cari} onChange={setCari} placeholder={placeholder} />
      <div className="tm-hasil">
        {hasil.slice(0, 30).map(w => <button key={w.id} type="button" onClick={() => onPilih(w)}>{w.nama}{w.alamat && <small>{w.alamat}</small>}</button>)}
        {!hasil.length && <p>Tidak ada nama yang cocok.</p>}
        {hasil.length > 30 && <p>Ketik nama untuk melihat yang lain.</p>}
      </div>
    </div>
  );
}

// Satu keluarga: isian keluarga lalu tiap orang. `pemilik` = id warga yang tidak boleh dikeluarkan.
export default function FormKeluarga({ kolom, awal, pemilik, calon, onSimpan, onBatal, onHapus }) {
  const [isi, setIsi] = useState(awal);
  const [buka, setBuka] = useState(awal.orang.length === 1 ? awal.orang[0].id : '');
  const [taut, setTaut] = useState('');
  const [galat, setGalat] = useState('');
  const [sibuk, setSibuk] = useState(false);
  const kunci = useRef(false);
  const kolomKeluarga = kolomAktif(kolom, 'keluarga');
  const kolomOrang = kolomAktif(kolom, 'orang');
  const ubahOrang = (id, ubah) => setIsi(s => ({ ...s, orang: s.orang.map(o => (o.id === id ? { ...o, ...ubah } : o)) }));
  // Kepala keluarga hanya satu: memilih yang baru menggeser yang lama.
  const ubahHubungan = (id, hubungan) => setIsi(s => ({ ...s, orang: s.orang.map(o => {
    if (o.id === id) return { ...o, hubungan };
    return hubungan === 'kepala' && o.hubungan === 'kepala' ? { ...o, hubungan: 'lainnya' } : o;
  }) }));
  const tambah = () => { const o = orangBaru(idBaru()); setIsi(s => ({ ...s, orang: [...s.orang, o] })); setBuka(o.id); setTaut(''); };
  const buang = o => {
    if (o.nama.trim() && !window.confirm(`Keluarkan ${o.nama} dari daftar keluarga ini? Isiannya ikut terhapus saat Anda menekan Simpan.`)) return;
    setIsi(s => ({ ...s, orang: s.orang.filter(x => x.id !== o.id) }));
  };
  const jalankan = async tugas => {
    if (kunci.current) return;
    kunci.current = true; setSibuk(true); setGalat('');
    const pesan = await tugas();
    kunci.current = false;
    if (pesan || pesan === false) setSibuk(false); // false = dibatalkan sendiri
    if (pesan) setGalat(pesan);
  };
  const simpan = () => {
    const salah = cekIsian(isi, kolom, todayStr());
    if (salah) return setGalat(salah);
    return jalankan(() => onSimpan(isi));
  };
  const terpakai = isi.orang.map(o => o.warga_id);

  return (
    <div className="tm-form">
      {kolomKeluarga.length > 0 && <h3 className="dw-sec">Data keluarga</h3>}
      {kolomKeluarga.map(k => <Isian key={k.id} kolom={k} awalan="kel" value={isi.k[k.id]} onChange={v => setIsi(s => ({ ...s, k: { ...s.k, [k.id]: v } }))} />)}
      <h3 className="dw-sec">Anggota keluarga ({isi.orang.length})</h3>
      {isi.orang.map(o => {
        const terisi = kolomOrang.filter(k => o.n[k.id]).length;
        const terbuka = buka === o.id;
        return (
          <section key={o.id} className="dt-orang">
            <button type="button" aria-expanded={terbuka} onClick={() => { setBuka(terbuka ? '' : o.id); setTaut(''); }}>
              <span>{o.nama.trim() || 'Anggota baru'}<small>{HUBUNGAN[o.hubungan]}{o.status !== 'tetap' ? `, ${STATUS[o.status].toLowerCase()}` : ''}{kolomOrang.length ? `, terisi ${terisi} dari ${kolomOrang.length}` : ''}</small></span>
              <b>{terbuka ? 'Tutup' : o.nama.trim() && terisi === kolomOrang.length ? 'Ubah' : 'Isi'}</b>
            </button>
            {terbuka && (
              <div className="dt-orang-isi">
                <div className="tm-isian"><label htmlFor={`${o.id}-nama`}>Nama lengkap</label><input id={`${o.id}-nama`} maxLength={100} value={o.nama} onChange={e => ubahOrang(o.id, { nama: e.target.value })} /></div>
                <div className="tm-dua">
                  <div className="tm-isian"><label htmlFor={`${o.id}-hub`}>Hubungan</label><select id={`${o.id}-hub`} value={o.hubungan} onChange={e => ubahHubungan(o.id, e.target.value)}>{Object.entries(HUBUNGAN).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></div>
                  <div className="tm-isian"><label htmlFor={`${o.id}-status`}>Status tinggal</label><select id={`${o.id}-status`} value={o.status} onChange={e => ubahOrang(o.id, { status: e.target.value })}>{Object.entries(STATUS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></div>
                </div>
                {kolomOrang.map(k => <Isian key={k.id} kolom={k} awalan={o.id} value={o.n[k.id]} onChange={v => ubahOrang(o.id, { n: { ...o.n, [k.id]: v } })} />)}
                {o.warga_id !== pemilik && (
                  <>
                    {o.warga_id
                      ? <button type="button" className="dt-tautan" onClick={() => ubahOrang(o.id, { warga_id: null })}>Terhubung ke daftar warga. Ketuk untuk melepas.</button>
                      : taut === o.id
                        ? <PilihWarga daftar={calon.filter(w => !terpakai.includes(w.id))} onPilih={w => { ubahOrang(o.id, { warga_id: w.id, nama: o.nama.trim() ? o.nama : w.nama }); setTaut(''); }} />
                        : <button type="button" className="dt-tautan" onClick={() => setTaut(o.id)}>Sudah ada di daftar warga? Pilih namanya</button>}
                    <button type="button" className="dt-tautan buang" onClick={() => buang(o)}>Keluarkan dari keluarga ini</button>
                  </>
                )}
              </div>
            )}
          </section>
        );
      })}
      <button type="button" className="tm-tambah" disabled={isi.orang.length >= 30} onClick={tambah}>+ Tambah anggota keluarga</button>
      {galat && <p className="tm-galat" role="alert">{galat}</p>}
      <div className="tm-aksi">
        {onBatal && <button type="button" className="tm-tombol tepi" disabled={sibuk} onClick={() => onBatal(isi !== awal)}>Batal</button>}
        <button type="button" className="tm-tombol" disabled={sibuk} onClick={simpan}>{sibuk ? 'Menyimpan…' : 'Simpan'}</button>
      </div>
      {onHapus && <button type="button" className="dt-tautan buang" disabled={sibuk} onClick={() => jalankan(onHapus)}>Hapus data keluarga ini</button>}
    </div>
  );
}
