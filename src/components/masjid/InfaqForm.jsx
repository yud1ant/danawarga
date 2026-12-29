import useAppStore from '../../store/appStore';
import { PESAN_METODE, metodeAwal, metodeSah } from '../../lib/kasTunai';
import { useState } from 'react';
import { fmt, todayStr } from '../../utils';
import CustomSelect from '../CustomSelect';
import RupiahInput from '../RupiahInput';
import TransactionProofUpload from '../TransactionProofUpload';
import { HAMBA_ALLAH, KATEGORI_INFAQ, susunInfaq } from '../../lib/masjid';

// Pemasukan khusus masjid: jenis infaq, dana tujuan, donatur, dan saksi hitung kotak.
export default function InfaqForm({ dana = [], wargaList = [], sebutan = 'Jamaah', onSubmit, onPilihDana, onClose }) {
  const [f, setF] = useState(() => ({
    kategori: '', dana: dana[0]?.id || '', jumlah: '', ket: '', tgl: todayStr(), warga_id: '', nama_pemberi: '', hamba: false, saksi: '', metode: metodeAwal(useAppStore.getState().settings), bukti: '',
  }));
  const [mengunggah, setMengunggah] = useState(false);
  const set = patch => setF(p => ({ ...p, ...patch }));
  const kategori = KATEGORI_INFAQ.find(k => k.id === f.kategori);
  const simpan = () => {
    if (mengunggah) return alert('Tunggu upload bukti selesai');
    const { error, data } = susunInfaq(f);
    if (error) return alert(error);
    if (!metodeSah(f.metode)) return alert(PESAN_METODE);
    onSubmit(data);
  };
  const chip = on => ({
    padding: '9px 13px', borderRadius: 999, fontSize: 13, fontWeight: 700, cursor: 'pointer',
    border: on ? '2px solid #16a34a' : '1px solid #cbd5e1', background: on ? '#f0fdf4' : '#fff', color: on ? '#166534' : '#334155',
  });

  if (!dana.length) {
    return (
      <div>
        <h2 style={{ fontSize: 17, fontWeight: 800, margin: '0 0 6px' }}>Infaq / Donasi</h2>
        <p style={{ fontSize: 13, color: '#64748b', lineHeight: 1.6 }}>Pilih dana masjid dulu, misalnya Operasional dan Pembangunan, supaya uangnya masuk ke tempat yang benar.</p>
        <button type="button" className="btn-primary btn-block" onClick={onPilihDana}>Pilih dana masjid</button>
        <button type="button" className="btn-ghost btn-block" style={{ marginTop: 8 }} onClick={onClose}>Batal</button>
      </div>
    );
  }

  return (
    <div>
      <h2 style={{ fontSize: 17, fontWeight: 800, margin: '0 0 12px' }}>Infaq / Donasi</h2>
      <div className="field">
        <span className="lbl">Jenis</span>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          {KATEGORI_INFAQ.map(k => (
            <button key={k.id} type="button" aria-pressed={f.kategori === k.id} style={chip(f.kategori === k.id)} onClick={() => set({ kategori: k.id })}>{k.nama}</button>
          ))}
        </div>
      </div>
      <CustomSelect label="Masuk ke dana" options={dana.map(d => ({ id: d.id, nama: d.nama, sub: `Saldo ${fmt(d.saldo)}` }))} value={f.dana} onChange={val => set({ dana: val })} />
      <div className="field"><label className="lbl" htmlFor="infaq-jumlah">Jumlah (Rp)</label><RupiahInput id="infaq-jumlah" inputMode="numeric" value={f.jumlah} onChange={e => set({ jumlah: e.target.value })} placeholder="0" /></div>

      {kategori?.pemberi && (
        <div className="field">
          <span className="lbl">Dari siapa? (opsional)</span>
          <button type="button" role="checkbox" aria-checked={f.hamba} style={{ ...chip(f.hamba), marginBottom: 8 }} onClick={() => set({ hamba: !f.hamba })}>{f.hamba ? '✓ ' : ''}{HAMBA_ALLAH}</button>
          {f.hamba ? (
            <div style={{ fontSize: 12, color: '#64748b', lineHeight: 1.5 }}>Nama asli tidak disimpan, jadi pengurus juga tidak bisa melihatnya lagi.</div>
          ) : (
            <>
              <input type="text" aria-label="Nama donatur" value={f.nama_pemberi} onChange={e => set({ nama_pemberi: e.target.value, warga_id: '' })} placeholder="Ketik nama donatur" />
              {wargaList.length > 0 && (
                <div style={{ marginTop: 8 }}>
                  <CustomSelect
                    placeholder={`Atau pilih dari daftar ${sebutan.toLowerCase()}`} searchable searchPlaceholder="Cari nama..."
                    options={wargaList.map(w => ({ id: w.id, nama: w.nama }))} value={f.warga_id}
                    onChange={val => set({ warga_id: val, nama_pemberi: wargaList.find(w => w.id === val)?.nama || '' })}
                  />
                </div>
              )}
              <div style={{ fontSize: 12, color: '#64748b', lineHeight: 1.5 }}>Nama ini terlihat di rincian laporan kas.</div>
            </>
          )}
        </div>
      )}
      {kategori?.saksi && (
        <div className="field"><label className="lbl" htmlFor="infaq-saksi">Dihitung bersama (opsional)</label><input id="infaq-saksi" type="text" value={f.saksi} onChange={e => set({ saksi: e.target.value })} placeholder="Contoh: Pak Hasan" /></div>
      )}
      <div className="field"><label className="lbl" htmlFor="infaq-ket">Keterangan {f.kategori === 'LAINNYA' ? '' : '(opsional)'}</label><input id="infaq-ket" type="text" value={f.ket} onChange={e => set({ ket: e.target.value })} placeholder="Contoh: kotak pintu utara" /></div>
      <div className="field"><label className="lbl" htmlFor="infaq-tgl">Tanggal diterima</label><input id="infaq-tgl" type="date" max={todayStr()} value={f.tgl} onChange={e => set({ tgl: e.target.value })} /></div>
      <CustomSelect label="Metode" options={[{ id: 'cash', nama: 'Tunai' }, { id: 'transfer', nama: 'Transfer' }]} value={f.metode} onChange={metode => set({ metode })} />
      <TransactionProofUpload value={f.bukti} onChange={bukti => set({ bukti })} onUploadingChange={setMengunggah} folder="danawarga/lain-lain" />
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginTop: 20 }}>
        <button type="button" className="btn-ghost" onClick={onClose}>Batal</button>
        <button type="button" className="btn-success" disabled={mengunggah} style={{ opacity: mengunggah ? 0.5 : 1 }} onClick={simpan}>{mengunggah ? 'Tunggu upload' : 'Simpan'}</button>
      </div>
    </div>
  );
}
