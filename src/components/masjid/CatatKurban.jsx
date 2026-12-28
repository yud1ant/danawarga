import { useState } from 'react';
import RupiahInput from '../RupiahInput';
import { fmt } from '../../utils';
import { nomorWa } from '../../lib/daftarWarga';
import { sisaSlot } from '../../lib/kurban';

// Pengurus mencatat peserta yang datang langsung. Satu kali simpan = satu slot.
export default function CatatKurban({ kurban, wargaList, sibuk, onSimpan, onBatal }) {
  const [pemesan, setPemesan] = useState('');
  const [hp, setHp] = useState('');
  const [atasNama, setAtasNama] = useState('');
  const [hewanId, setHewanId] = useState('');
  const [uang, setUang] = useState('');
  const kosong = kurban.hewan.filter(h => sisaSlot(h) > 0);
  const hewan = kosong.find(h => h.id === hewanId) || kosong[0];
  // Nama yang sama persis dengan satu jamaah ditautkan, supaya slotnya tampil juga di HP jamaah itu.
  const cocok = wargaList.filter(w => w.nama?.trim().toLowerCase() === pemesan.trim().toLowerCase());
  const jamaah = cocok.length === 1 ? cocok[0] : null;
  const simpan = async () => {
    if (!pemesan.trim()) return alert('Isi nama pemesannya');
    if (hp.trim() && !nomorWa({ hp })) return alert('Nomor WA belum benar');
    if (Number(uang) > hewan.per_slot) return alert(`Biaya satu slot ${hewan.nama} ${fmt(hewan.per_slot)}. Uangnya tidak boleh lebih dari itu.`);
    const selesai = await onSimpan({ hewan, uang: Number(uang) || 0, pemesan: pemesan.trim(), atasNama: atasNama.trim() || pemesan.trim(), hp: hp.trim(), wargaId: jamaah?.id || null });
    if (selesai) { setPemesan(''); setHp(''); setAtasNama(''); setUang(''); }
    return undefined;
  };
  return (
    <div className="card" style={{ padding: 16 }}>
      <h2 style={{ margin: '0 0 12px', fontSize: 16, fontWeight: 900, color: '#0f172a' }}>Catat peserta</h2>
      {!hewan ? <p style={{ margin: '0 0 12px', fontSize: 14, color: '#475569' }}>Semua slot sudah penuh. Tambah hewan dulu lewat tombol Ubah.</p> : (
        <>
          <div className="field"><label className="lbl" htmlFor="ck-hewan">Hewan</label>
            <select id="ck-hewan" value={hewan.id} onChange={e => setHewanId(e.target.value)} style={{ width: '100%', fontSize: 16, minHeight: 48 }}>
              {kosong.map(h => <option key={h.id} value={h.id}>{h.nama}, sisa {sisaSlot(h)} slot</option>)}
            </select>
            <div style={{ fontSize: 13, color: '#475569', marginTop: 4 }}>Biaya per slot {fmt(hewan.per_slot)}</div></div>
          <div className="field"><label className="lbl" htmlFor="ck-pemesan">Nama pemesan</label>
            <input id="ck-pemesan" type="text" maxLength={100} list="ck-jamaah" autoComplete="off" value={pemesan} onChange={e => setPemesan(e.target.value)} placeholder="Ketik nama" />
            <datalist id="ck-jamaah">{wargaList.map(w => <option key={w.id} value={w.nama} />)}</datalist>
            {jamaah && <div style={{ fontSize: 12, color: '#15803d', marginTop: 4 }}>Jamaah terdaftar, slotnya tampil juga di HP-nya.</div>}</div>
          <div className="field"><label className="lbl" htmlFor="ck-atas">Kurban atas nama</label><input id="ck-atas" type="text" maxLength={100} value={atasNama} onChange={e => setAtasNama(e.target.value)} placeholder={pemesan.trim() || 'Kosongkan bila sama dengan pemesan'} /></div>
          {!jamaah && <div className="field"><label className="lbl" htmlFor="ck-hp">Nomor WA (opsional)</label><input id="ck-hp" type="tel" inputMode="tel" value={hp} onChange={e => setHp(e.target.value)} placeholder="Untuk mengirim pengingat" /></div>}
          <div className="field"><label className="lbl" htmlFor="ck-uang">Uang tunai diterima (opsional)</label><RupiahInput id="ck-uang" value={uang} onChange={e => setUang(e.target.value)} placeholder="Kosongkan bila belum bayar" /></div>
          <button type="button" className="lel-tombol" disabled={sibuk} onClick={simpan}>{sibuk ? 'Menyimpan…' : 'Simpan'}</button>
        </>
      )}
      <button type="button" className="lel-tombol kedua" disabled={sibuk} onClick={onBatal}>Selesai mencatat</button>
    </div>
  );
}
