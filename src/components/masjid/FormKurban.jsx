import { useState } from 'react';
import CustomSelect from '../CustomSelect';
import RupiahInput from '../RupiahInput';
import useAppStore from '../../store/appStore';
import { fmt, todayStr } from '../../utils';
import { nomorWa } from '../../lib/daftarWarga';
import { idBaru } from '../../lib/lelang';
import { cekFormKurban, JENIS_HEWAN, perSlot, slotMaks } from '../../lib/kurban';
import { danaInfaq, rencanaDanaMasjid } from '../../lib/masjid';
import { simpanDanaMasjid } from '../../lib/masjidSimpan';
import './Lelang.css';
import './Kurban.css';

const adalahKurban = d => d.id === 'MSJ_KURBAN' || /kurban|qurban/i.test(d.nama || '');

// Hewan baru meniru harga dan biaya hewan sejenis sebelumnya, supaya admin tidak mengetik ulang.
const hewanBaru = (jenis, daftar) => {
  const sejenis = daftar.filter(h => h.jenis === jenis);
  const contoh = sejenis.at(-1);
  const nama = JENIS_HEWAN.find(j => j.id === jenis).nama;
  let n = sejenis.length + 1;
  while (daftar.some(h => h.nama.trim().toLowerCase() === `${nama} ${n}`.toLowerCase())) n += 1;
  return { id: idBaru(), jenis, nama: `${nama} ${n}`, slot: contoh?.slot || slotMaks(jenis), harga: contoh?.harga || '', operasional: contoh?.operasional || '', harga_asli: '' };
};

// Form admin: membuat atau mengubah patungan kurban. Tidak menyentuh saldo.
export default function FormKurban({ awal, settings, funds, txns, waSaya, sibuk, onSimpan, onBatal }) {
  const setToast = useAppStore(s => s.setToast);
  const [id] = useState(() => awal?.id || idBaru());
  const [membuat, setMembuat] = useState(false);
  const dana = danaInfaq({ funds, txns, settings });
  const danaKurban = dana.find(adalahKurban);
  const [f, setF] = useState(() => (awal
    ? { ...awal, batas: awal.batas || '', batas_lunas: awal.batas_lunas || '', wa: awal.wa ? awal.wa.replace(/^62/, '0') : '' }
    : { judul: '', keterangan: '', fund_id: danaKurban?.id || '', batas: '', batas_lunas: '', wa: waSaya ? waSaya.replace(/^62/, '0') : '', hewan: [hewanBaru('sapi', [])] }));
  const set = patch => setF(p => ({ ...p, ...patch }));
  const ubah = (i, patch) => set({ hewan: f.hewan.map((h, n) => (n === i ? { ...h, ...patch } : h)) });
  const adaPeserta = (awal?.peserta || []).length > 0;
  const terisi = h => Number(awal?.hewan.find(x => x.id === h.id)?.terisi) || 0;

  const buatDana = async () => {
    if (membuat) return;
    setMembuat(true);
    const rencana = rencanaDanaMasjid({ pilihan: ['MSJ_KURBAN'], funds, txns, settings });
    const h = await simpanDanaMasjid(rencana);
    setMembuat(false);
    if (!h.success || !rencana.length) return setToast('Dana Kurban belum tersimpan. Periksa sinyal lalu coba lagi.', 'error');
    set({ fund_id: rencana[0].id });
    setToast('Dana Kurban siap dipakai, saldonya Rp 0', 'success');
  };
  const simpan = () => {
    const wa = f.wa.trim() ? nomorWa({ hp: f.wa }) || 'salah' : '';
    const data = {
      judul: f.judul.trim(), keterangan: f.keterangan.trim(), fund_id: f.fund_id, batas: f.batas, batas_lunas: f.batas_lunas, wa,
      hewan: f.hewan.map(h => ({ id: h.id, jenis: h.jenis, nama: h.nama.trim(), slot: Number(h.slot) || 0, harga: Number(h.harga) || 0, operasional: Number(h.operasional) || 0, harga_asli: Number(h.harga_asli) || 0 })),
    };
    const salah = cekFormKurban(data);
    if (salah) return alert(salah);
    const berubah = adaPeserta && data.hewan.some(h => terisi(h) > 0 && perSlot(h) !== perSlot(awal.hewan.find(x => x.id === h.id)));
    if (berubah && !window.confirm('Biaya per slot berubah, jadi tagihan peserta ikut berubah. Saldo kas tidak berubah. Simpan?')) return undefined;
    return onSimpan(id, data);
  };

  return (
    <div className="card" style={{ padding: 16 }}>
      <h2 style={{ margin: '0 0 12px', fontSize: 16, fontWeight: 900, color: '#0f172a' }}>{awal ? 'Ubah patungan kurban' : 'Patungan kurban baru'}</h2>
      <div className="field"><label className="lbl" htmlFor="kur-judul">Nama</label><input id="kur-judul" type="text" maxLength={80} value={f.judul} onChange={e => set({ judul: e.target.value })} placeholder="Contoh: Kurban 1448 H" /></div>
      <div className="field"><label className="lbl" htmlFor="kur-ket">Penjelasan (opsional)</label><textarea id="kur-ket" rows={2} maxLength={500} value={f.keterangan} onChange={e => set({ keterangan: e.target.value })} placeholder="Contoh: Dipotong di halaman masjid" style={{ width: '100%', boxSizing: 'border-box', fontSize: 16, fontFamily: 'inherit' }} /></div>
      {adaPeserta
        ? <p style={{ fontSize: 13, color: '#475569', margin: '0 0 12px' }}>Dana tujuan: <b>{funds.find(x => x.id === f.fund_id)?.nama || '-'}</b>. Tidak bisa diganti karena sudah ada peserta.</p>
        : (
          <>
            <CustomSelect label="Uangnya masuk ke dana" placeholder="Pilih dana" options={dana.map(d => ({ id: d.id, nama: d.nama }))} value={f.fund_id} onChange={fund_id => set({ fund_id })} />
            {!danaKurban && <button type="button" className="btn-ghost btn-block" style={{ minHeight: 44, margin: '-4px 0 14px' }} disabled={membuat} onClick={buatDana}>{membuat ? 'Menyimpan…' : '+ Buat dana Kurban (saldo Rp 0)'}</button>}
          </>
        )}
      <div className="field"><label className="lbl" htmlFor="kur-batas">Terakhir mendaftar (opsional)</label><input id="kur-batas" type="date" min={awal ? undefined : todayStr()} value={f.batas} onChange={e => set({ batas: e.target.value })} /></div>
      <div className="field"><label className="lbl" htmlFor="kur-lunas">Terakhir melunasi (opsional)</label><input id="kur-lunas" type="date" min={awal ? undefined : todayStr()} value={f.batas_lunas} onChange={e => set({ batas_lunas: e.target.value })} /></div>
      <div className="field"><label className="lbl" htmlFor="kur-wa">Nomor WA panitia (opsional)</label><input id="kur-wa" type="tel" inputMode="tel" value={f.wa} onChange={e => set({ wa: e.target.value })} placeholder="08..." />
        <div style={{ fontSize: 12, lineHeight: 1.5, color: '#64748b', marginTop: 4 }}>Dipakai orang yang ikut tanpa mendaftar. Siapa pun yang membuka link bisa melihat nomor ini.</div></div>

      <div style={{ fontSize: 14, fontWeight: 900, color: '#0f172a', margin: '16px 0 6px' }}>Hewan kurban</div>
      {f.hewan.map((h, i) => (
        <div key={h.id} className="lel-isian">
          <div style={{ marginTop: 0, gridTemplateColumns: f.hewan.length > 1 && !terisi(h) ? '1fr 44px' : '1fr' }}>
            <input aria-label={`Nama hewan ${i + 1}`} type="text" maxLength={40} value={h.nama} onChange={e => ubah(i, { nama: e.target.value })} placeholder="Nama, contoh: Sapi 1" />
            {f.hewan.length > 1 && !terisi(h) && <button type="button" className="btn-ghost" aria-label={`Hapus ${h.nama || `hewan ${i + 1}`}`} style={{ padding: 0, minHeight: 44 }} onClick={() => set({ hewan: f.hewan.filter((_, n) => n !== i) })}>✕</button>}
          </div>
          <div style={{ gridTemplateColumns: '1fr' }}><label><span className="lbl">Harga perkiraan (Rp)</span><RupiahInput aria-label={`Harga perkiraan ${h.nama}`} value={h.harga} onChange={e => ubah(i, { harga: e.target.value })} placeholder="21.000.000" /></label></div>
          <div style={{ alignItems: 'end' }}>
            <label><span className="lbl">{h.jenis === 'sapi' ? 'Jumlah slot (maks. 7)' : 'Jumlah slot'}</span>
              <input aria-label={`Jumlah slot ${h.nama}`} inputMode="numeric" maxLength={1} disabled={h.jenis !== 'sapi'} value={h.slot} onChange={e => ubah(i, { slot: e.target.value.replace(/\D/g, '') })} /></label>
            <label><span className="lbl">Operasional / slot</span><RupiahInput aria-label={`Operasional per slot ${h.nama}`} value={h.operasional} onChange={e => ubah(i, { operasional: e.target.value })} placeholder="0" /></label>
          </div>
          {awal && <div style={{ gridTemplateColumns: '1fr' }}><label><span className="lbl">Harga asli, isi setelah dibeli (Rp)</span><RupiahInput aria-label={`Harga asli ${h.nama}`} value={h.harga_asli || ''} onChange={e => ubah(i, { harga_asli: e.target.value })} placeholder="Kosongkan bila belum dibeli" /></label></div>}
          {perSlot(h) > 0 && <p style={{ margin: '8px 2px 0', fontSize: 13, color: '#475569' }}>Biaya per slot <b style={{ color: '#15803d' }}>{fmt(perSlot(h))}</b></p>}
        </div>
      ))}
      <p style={{ margin: '0 0 10px', fontSize: 12, lineHeight: 1.5, color: '#64748b' }}>Biaya per slot dibulatkan ke atas ke ribuan. Selisih pembulatannya bisa dipakai untuk operasional.</p>
      {f.hewan.length < 60 && (
        <div className="kur-dua">
          {JENIS_HEWAN.map(j => <button key={j.id} type="button" className="btn-ghost" style={{ minHeight: 44, padding: '0 6px', whiteSpace: 'nowrap' }} onClick={() => set({ hewan: [...f.hewan, hewanBaru(j.id, f.hewan)] })}>+ {j.nama}</button>)}
        </div>
      )}
      <div className="kur-dua" style={{ marginTop: 18 }}>
        <button type="button" className="btn-ghost" style={{ minHeight: 46 }} onClick={onBatal}>Batal</button>
        <button type="button" className="btn-primary" style={{ minHeight: 46 }} disabled={sibuk} onClick={simpan}>{sibuk ? 'Menyimpan…' : 'Simpan'}</button>
      </div>
    </div>
  );
}
