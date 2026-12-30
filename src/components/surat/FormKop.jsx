import { useMemo, useState } from 'react';
import { todayStr } from '../../utils';
import { KOP_KOSONG, kopTerisi, nilaiOtomatis } from '../../lib/surat/template';
import { dariSiapPakai } from '../../lib/surat/siapPakai';
import useKembaliMenutup from '../../lib/useKembaliMenutup';
import IsianTeks from './IsianTeks';
import KertasSurat from './KertasSurat';

// Logo dikecilkan dan diberi latar putih supaya ringan dan bisa masuk PDF.
const bacaLogo = berkas => new Promise((ok, gagal) => {
  const url = URL.createObjectURL(berkas), g = new Image();
  g.onload = () => {
    const s = Math.min(1, 320 / Math.max(g.width, g.height)), k = document.createElement('canvas');
    k.width = Math.max(1, Math.round(g.width * s)); k.height = Math.max(1, Math.round(g.height * s));
    const c = k.getContext('2d'); c.fillStyle = '#fff'; c.fillRect(0, 0, k.width, k.height); c.drawImage(g, 0, 0, k.width, k.height);
    URL.revokeObjectURL(url); ok(k.toDataURL('image/jpeg', 0.88));
  };
  g.onerror = () => { URL.revokeObjectURL(url); gagal(new Error('gambar')); };
  g.src = url;
});
const TANPA_KOLOM = { kolom: [] };

export default function FormKop({ awal: asal, onSimpan, onBatal }) {
  const [awal] = useState(() => ({ ...KOP_KOSONG, ...asal }));
  const [f, setF] = useState(awal);
  const [galat, setGalat] = useState('');
  const [sibuk, setSibuk] = useState(false);
  const isi = x => { setGalat(''); setF(s => ({ ...s, ...x })); };
  const contoh = useMemo(() => dariSiapPakai('pengantar'), []);
  const nilai = useMemo(() => ({ ...nilaiOtomatis(f, { nomor: f.nomor.awal || 1, tanggal: todayStr() }), nama: 'BUDI SANTOSO' }), [f]);
  const kotak = (id, label, contohIsi, lain = {}) => <div className="tm-isian"><label htmlFor={`kop-${id}`}>{label}</label><input id={`kop-${id}`} maxLength={80} placeholder={contohIsi} value={f[id]} onChange={e => isi({ [id]: e.target.value })} {...lain} /></div>;
  const batal = () => { if (JSON.stringify(f) === JSON.stringify(awal) || window.confirm('Keluar tanpa menyimpan perubahan?')) onBatal(); };
  useKembaliMenutup(true, batal);
  const pilihLogo = async e => {
    const berkas = e.target.files?.[0]; e.target.value = '';
    if (!berkas) return;
    try { isi({ logo: await bacaLogo(berkas) }); setGalat(''); } catch { setGalat('Gambar itu tidak bisa dibaca. Coba gambar JPG atau PNG.'); }
  };
  const simpan = async () => {
    if (!kopTerisi(f)) { setGalat('Isi RT, kelurahan, kecamatan, dan kota.'); return; }
    if (!(Number(f.nomor.awal) >= 1)) { setGalat('Nomor surat berikutnya minimal 1.'); return; }
    if (f.atas_nama && !f.wakil_nama.trim()) { setGalat('Isi nama yang mewakili ketua RT.'); return; }
    setSibuk(true);
    const pesan = await onSimpan({ ...f, baris: f.baris.filter(b => b.teks.trim()), nomor: { ...f.nomor, awal: Number(f.nomor.awal) } });
    if (pesan) { setGalat(pesan); setSibuk(false); }
  };
  return (
    <>
      <header className="dw-head"><div><button type="button" className="dw-link" onClick={batal}>‹ Kembali</button><h1>Kop dan nomor surat</h1><p>Diisi sekali, dipakai di semua jenis surat.</p></div></header>
      <section className="dw-panel tm-form">
        <div className="tm-dua">{kotak('rt', 'RT', '05', { inputMode: 'numeric' })}{kotak('rw', 'RW', '02', { inputMode: 'numeric' })}</div>
        {kotak('kelurahan', 'Kelurahan / desa', 'Sukamaju')}{kotak('kecamatan', 'Kecamatan', 'Cipta Karya')}{kotak('kota', 'Kota / kabupaten', 'Kota Surabaya')}
        {kotak('ketua_rt', 'Nama ketua RT', 'Dicetak di tempat tanda tangan')}{kotak('ketua_rw', 'Nama ketua RW', 'Boleh kosong')}
      </section>

      <h2 className="dw-sec">Kalau ketua RT berhalangan</h2>
      <section className="dw-panel tm-form">
        {kotak('wakil_nama', 'Nama yang mewakili', 'Misalnya nama sekretaris RT')}{kotak('wakil_jabatan', 'Jabatannya', 'Sekretaris')}
        <label className="sr-cek"><input type="checkbox" checked={f.atas_nama} onChange={e => isi({ atas_nama: e.target.checked })} /><span>Pakai "a.n. Ketua RT" di semua surat baru</span></label>
        <p>Tanpa dicentang pun, pilihan ini tetap ada setiap kali surat disetujui.</p>
      </section>

      <h2 className="dw-sec">Tulisan kop</h2>
      <section className="dw-panel tm-form">
        {f.baris.map((b, i) => (
          <div key={i} className="sr-kop-baris">
            <IsianTeks t={TANPA_KOLOM} label={`Baris ${i + 1}`} baris={2} value={b.teks} maxLength={150} tanpaBaru onChange={teks => isi({ baris: f.baris.map((x, n) => (n === i ? { ...x, teks: teks.replace(/\n/g, '') } : x)) })} />
            <div className="sr-blok"><label className="sr-cek"><input type="checkbox" checked={b.tebal} onChange={e => isi({ baris: f.baris.map((x, n) => (n === i ? { ...x, tebal: e.target.checked } : x)) })} /><span>Besar dan tebal</span></label><button type="button" className="dt-tautan buang" aria-label={`Hapus baris ${i + 1}`} onClick={() => isi({ baris: f.baris.filter((_, n) => n !== i) })}>Hapus</button></div>
          </div>
        ))}
        {f.baris.length < 6 && <button type="button" className="tm-tambah" onClick={() => isi({ baris: [...f.baris, { teks: '', tebal: false }] })}>+ Baris kop, misalnya alamat sekretariat</button>}
        <div className="tm-isian tm-ktp">
          <span>Logo <small>(boleh kosong)</small></span>
          {f.logo && <img src={f.logo} alt="Logo kop surat" style={{ maxHeight: 110 }} />}
          <label className="tm-tambah" htmlFor="kop-logo">{f.logo ? 'Ganti logo' : 'Pilih gambar logo'}</label><input id="kop-logo" type="file" accept="image/*" onChange={pilihLogo} />
          {f.logo && <button type="button" className="dt-tautan buang" onClick={() => isi({ logo: '' })}>Hapus logo</button>}
        </div>
      </section>

      <h2 className="dw-sec">Nomor surat</h2>
      <section className="dw-panel tm-form">
        <div className="tm-isian"><label htmlFor="kop-awal">Nomor surat berikutnya</label><input id="kop-awal" inputMode="numeric" maxLength={5} value={f.nomor.awal} onChange={e => isi({ nomor: { ...f.nomor, awal: e.target.value.replace(/\D/g, '') } })} /><small>Kalau di buku surat terakhir nomor 47, isi 48.</small></div>
        <div className="tm-isian"><label htmlFor="kop-per">Urutan nomor</label><select id="kop-per" value={f.nomor.per} onChange={e => isi({ nomor: { ...f.nomor, per: e.target.value } })}><option value="semua">Satu urutan untuk semua surat</option><option value="jenis">Terpisah per jenis surat</option></select></div>
        <div className="tm-isian"><label htmlFor="kop-ulang">Kembali ke 001</label><select id="kop-ulang" value={f.nomor.ulang} onChange={e => isi({ nomor: { ...f.nomor, ulang: e.target.value } })}><option value="tahun">Setiap tahun baru</option><option value="tidak">Tidak pernah</option></select></div>
      </section>

      <h2 className="dw-sec">Contoh hasil</h2>
      <KertasSurat template={contoh} kop={f} nilai={nilai} />
      <div className="sr-bawah">{galat && <p className="tm-galat" role="alert">{galat}</p>}<button type="button" className="tm-tombol tepi" onClick={batal}>Batal</button><button type="button" className="tm-tombol" disabled={sibuk} onClick={simpan}>Simpan</button></div>
    </>
  );
}
