import { useState } from 'react';
import CustomSelect from '../CustomSelect';
import RupiahInput from '../RupiahInput';
import { fmt, todayStr } from '../../utils';
import { nomorWa } from '../../lib/daftarWarga';
import { cekFormLelang, idBaru } from '../../lib/lelang';
import { danaInfaq } from '../../lib/masjid';

const barangBaru = () => ({ id: idBaru(), nama: '', satuan: '', jumlah: '', harga: '' });

// Form admin: membuat atau mengubah lelang. Tidak menyentuh saldo.
export default function FormLelang({ awal, settings, funds, txns, waSaya, sibuk, onSimpan, onBatal }) {
  const [id] = useState(() => awal?.id || idBaru());
  const [f, setF] = useState(() => (awal
    ? { ...awal, batas: awal.batas || '', wa: awal.wa ? awal.wa.replace(/^62/, '0') : '' }
    : { judul: '', keterangan: '', fund_id: '', batas: '', wa: waSaya ? waSaya.replace(/^62/, '0') : '', barang: [barangBaru()] }));
  const set = patch => setF(p => ({ ...p, ...patch }));
  const ubah = (i, patch) => set({ barang: f.barang.map((b, n) => (n === i ? { ...b, ...patch } : b)) });
  const adaPeserta = (awal?.ikut || []).length > 0;
  const total = f.barang.reduce((s, b) => s + (Number(b.jumlah) || 0) * (Number(b.harga) || 0), 0);
  const simpan = () => {
    const wa = f.wa.trim() ? nomorWa({ hp: f.wa }) || 'salah' : '';
    const data = {
      judul: f.judul.trim(), keterangan: f.keterangan.trim(), fund_id: f.fund_id, batas: f.batas, wa,
      barang: f.barang.map(b => ({ id: b.id, nama: b.nama.trim(), satuan: b.satuan.trim(), jumlah: Number(b.jumlah) || 0, harga: Number(b.harga) || 0 })),
    };
    const salah = cekFormLelang(data);
    if (salah) return alert(salah);
    return onSimpan(id, data);
  };
  return (
    <div className="card" style={{ padding: 16 }}>
      <h2 style={{ margin: '0 0 12px', fontSize: 16, fontWeight: 900, color: '#0f172a' }}>{awal ? 'Ubah lelang' : 'Lelang baru'}</h2>
      <div className="field"><label className="lbl" htmlFor="lel-judul">Untuk apa?</label><input id="lel-judul" type="text" maxLength={80} value={f.judul} onChange={e => set({ judul: e.target.value })} placeholder="Contoh: Pengecoran lantai 2" /></div>
      <div className="field"><label className="lbl" htmlFor="lel-ket">Penjelasan (opsional)</label><textarea id="lel-ket" rows={2} maxLength={500} value={f.keterangan} onChange={e => set({ keterangan: e.target.value })} placeholder="Contoh: Dikerjakan mulai bulan Februari" style={{ width: '100%', boxSizing: 'border-box', fontSize: 16, fontFamily: 'inherit' }} /></div>
      {adaPeserta
        ? <p style={{ fontSize: 13, color: '#475569', margin: '0 0 12px' }}>Dana tujuan: <b>{funds.find(x => x.id === f.fund_id)?.nama || '-'}</b>. Tidak bisa diganti karena sudah ada peserta.</p>
        : <CustomSelect label="Uangnya masuk ke dana" placeholder="Pilih dana" options={danaInfaq({ funds, txns, settings }).map(d => ({ id: d.id, nama: d.nama }))} value={f.fund_id} onChange={fund_id => set({ fund_id })} />}
      <div className="field"><label className="lbl" htmlFor="lel-batas">Sampai tanggal (opsional)</label><input id="lel-batas" type="date" min={awal ? undefined : todayStr()} value={f.batas} onChange={e => set({ batas: e.target.value })} /></div>
      <div className="field"><label className="lbl" htmlFor="lel-wa">Nomor WA panitia (opsional)</label><input id="lel-wa" type="tel" inputMode="tel" value={f.wa} onChange={e => set({ wa: e.target.value })} placeholder="08..." />
        <div style={{ fontSize: 12, lineHeight: 1.5, color: '#64748b', marginTop: 4 }}>Dipakai orang yang ikut tanpa mendaftar. Siapa pun yang membuka link bisa melihat nomor ini.</div></div>

      <div style={{ fontSize: 14, fontWeight: 900, color: '#0f172a', margin: '16px 0 6px' }}>Yang dibutuhkan</div>
      {f.barang.map((b, i) => (
        <div key={b.id} className="lel-isian">
          <div style={{ marginTop: 0, gridTemplateColumns: f.barang.length > 1 ? '1fr 44px' : '1fr' }}>
            <input aria-label={`Nama kebutuhan ${i + 1}`} type="text" maxLength={60} value={b.nama} onChange={e => ubah(i, { nama: e.target.value })} placeholder="Nama, contoh: Semen" />
            {f.barang.length > 1 && <button type="button" className="btn-ghost" aria-label={`Hapus kebutuhan ${b.nama || i + 1}`} style={{ padding: 0, minHeight: 44 }} onClick={() => set({ barang: f.barang.filter((_, n) => n !== i) })}>✕</button>}
          </div>
          <div>
            <input aria-label={`Jumlah kebutuhan ${i + 1}`} inputMode="numeric" maxLength={7} value={b.jumlah} onChange={e => ubah(i, { jumlah: e.target.value.replace(/\D/g, '') })} placeholder="Jumlah: 200" />
            <input aria-label={`Satuan kebutuhan ${i + 1}`} type="text" maxLength={20} value={b.satuan} onChange={e => ubah(i, { satuan: e.target.value })} placeholder="Satuan: sak" />
          </div>
          <div style={{ gridTemplateColumns: '1fr' }}><RupiahInput aria-label={`Harga satuan kebutuhan ${i + 1}`} value={b.harga} onChange={e => ubah(i, { harga: e.target.value })} placeholder="Harga per satuan (Rp)" /></div>
          {Number(b.harga) > 0 && <p style={{ margin: '6px 2px 0', fontSize: 13, color: '#475569' }}>{fmt(b.harga)} per {b.satuan.trim() || 'satuan'}{Number(b.jumlah) > 0 && <>, jadi <b>{fmt(b.jumlah * b.harga)}</b></>}</p>}
        </div>
      ))}
      {f.barang.length < 30 && <button type="button" className="btn-ghost btn-block" style={{ minHeight: 44 }} onClick={() => set({ barang: [...f.barang, barangBaru()] })}>+ Tambah kebutuhan</button>}
      <div className="lel-total" style={{ borderTop: 'none' }}><span>Total kebutuhan</span><b>{fmt(total)}</b></div>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
        <button type="button" className="btn-ghost" style={{ minHeight: 46 }} onClick={onBatal}>Batal</button>
        <button type="button" className="btn-primary" style={{ minHeight: 46 }} disabled={sibuk} onClick={simpan}>{sibuk ? 'Menyimpan…' : 'Simpan'}</button>
      </div>
    </div>
  );
}
