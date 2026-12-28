import { useState } from 'react';
import { fmt } from '../../utils';
import { nomorWa } from '../../lib/daftarWarga';
import { susunPilihan } from '../../lib/lelang';
import { HAMBA_ALLAH } from '../../lib/masjid';
import PilihBarang from './PilihBarang';

// Catat cepat saat acara: pengurus menulis nama, barang, dan jumlah. Uang dicatat terpisah.
export default function CatatPeserta({ lelang, wargaList, sibuk, onSimpan, onBatal }) {
  const [nama, setNama] = useState('');
  const [hp, setHp] = useState('');
  const [hamba, setHamba] = useState(false);
  const [tunai, setTunai] = useState(false);
  const [pilih, setPilih] = useState({});
  const { baris, total } = susunPilihan(lelang, pilih);
  // Nama yang sama persis dengan satu jamaah ditautkan, supaya tampil juga di HP jamaah itu.
  const cocok = hamba ? [] : wargaList.filter(w => w.nama?.trim().toLowerCase() === nama.trim().toLowerCase());
  const jamaah = cocok.length === 1 ? cocok[0] : null;
  const simpan = async () => {
    if (!hamba && !nama.trim()) return alert('Isi nama penyumbangnya');
    if (!baris.length) return alert('Isi jumlah yang disanggupi');
    if (hp.trim() && !nomorWa({ hp })) return alert('Nomor WA belum benar');
    const selesai = await onSimpan({ baris, tunai, nama: hamba ? HAMBA_ALLAH : nama.trim(), hp: hp.trim(), wargaId: jamaah?.id || null });
    if (selesai) { setNama(''); setHp(''); setPilih({}); }
    return undefined;
  };
  return (
    <div className="card" style={{ padding: 16 }}>
      <h2 style={{ margin: '0 0 12px', fontSize: 16, fontWeight: 900, color: '#0f172a' }}>Catat peserta</h2>
      <label style={{ display: 'flex', alignItems: 'center', gap: 10, minHeight: 44, fontSize: 14, fontWeight: 700, color: '#0f172a' }}>
        <input type="checkbox" checked={hamba} onChange={e => setHamba(e.target.checked)} style={{ width: 20, height: 20, flex: 'none' }} />Tulis sebagai Hamba Allah
      </label>
      {!hamba && (
        <div className="field"><label className="lbl" htmlFor="cat-nama">Nama</label>
          <input id="cat-nama" type="text" maxLength={100} list="cat-jamaah" autoComplete="off" value={nama} onChange={e => setNama(e.target.value)} placeholder="Ketik nama" />
          <datalist id="cat-jamaah">{wargaList.map(w => <option key={w.id} value={w.nama} />)}</datalist>
          {jamaah && <div style={{ fontSize: 12, color: '#15803d', marginTop: 4 }}>Jamaah terdaftar, kesanggupannya tampil juga di HP-nya.</div>}
        </div>
      )}
      {!jamaah && <div className="field"><label className="lbl" htmlFor="cat-hp">Nomor WA (opsional)</label><input id="cat-hp" type="tel" inputMode="tel" value={hp} onChange={e => setHp(e.target.value)} placeholder="Untuk mengirim pengingat" /></div>}
      <PilihBarang barang={lelang.barang} pilih={pilih} onUbah={(id, n) => setPilih(p => ({ ...p, [id]: n }))} />
      <div className="lel-total"><span>Total</span><b>{fmt(total)}</b></div>
      <label style={{ display: 'flex', alignItems: 'center', gap: 10, minHeight: 44, marginBottom: 8, fontSize: 14, fontWeight: 700, color: '#0f172a' }}>
        <input type="checkbox" checked={tunai} onChange={e => setTunai(e.target.checked)} style={{ width: 20, height: 20, flex: 'none' }} />Uang tunainya sudah diterima
      </label>
      <button type="button" className="lel-tombol" disabled={sibuk} onClick={simpan}>{sibuk ? 'Menyimpan…' : 'Simpan'}</button>
      <button type="button" className="lel-tombol kedua" disabled={sibuk} onClick={onBatal}>Selesai mencatat</button>
    </div>
  );
}
