import { useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import useAppStore from '../../store/appStore';
import { arisanSudahJalan, pilihanAwal, ringkasArisanLama } from '../../lib/arisanLama';
import { bulanMulaiArisan, namaBulan } from '../../lib/arisanView';
import { fmt } from '../../utils';
import { FormGrup } from './ArisanParts';
import '../../pages/DaftarWarga.css';
import '../../pages/ArisanPage.css';

const pilihStyle = { flex: 1, minWidth: 0, minHeight: 44, fontSize: 16, border: '1px solid #cbd5e1', borderRadius: 10, background: '#fff', padding: '0 8px', color: '#0f172a' };
const angkaSampai = (n, mulai) => Array.from({ length: n - mulai + 1 }, (_, i) => i + mulai);

// Memindahkan arisan yang sedang berjalan: buat grup, centang peserta dan yang sudah dapat, lalu setoran yang sudah masuk.
export default function ArisanLama({ onDone }) {
  const { arisans, wargaList, createArisan, updateArisan, simpanArisanLama, closeModal, setModal, setToast, navigateTo } = useAppStore(useShallow(s => ({
    arisans: s.arisans, wargaList: s.wargaList, createArisan: s.createArisan, updateArisan: s.updateArisan, simpanArisanLama: s.simpanArisanLama,
    closeModal: s.closeModal, setModal: s.setModal, setToast: s.setToast, navigateTo: s.modal?.data?.navigate,
  })));
  const hidup = (arisans || []).filter(a => a && a.status !== 'DELETED');
  const [id, setId] = useState(() => hidup[0]?.id || '');
  const arisan = hidup.find(a => a.id === id) || null;
  const [form, setForm] = useState(null);
  const [pilihan, setPilihan] = useState(() => (arisan ? pilihanAwal(arisan) : {}));
  const [cari, setCari] = useState('');
  const [error, setError] = useState('');
  const [sibuk, setSibuk] = useState(false);
  const [beres, setBeres] = useState(false);

  const warga = (wargaList || []).filter(w => w && (pilihan[w.id] || (w.aktif !== false && w.status !== 'pending_join')))
    .sort((a, b) => (a.nama || '').localeCompare(b.nama || '', 'id-ID'));
  const kata = cari.trim().toLowerCase();
  const tampil = kata ? warga.filter(w => String(w.nama || '').toLowerCase().includes(kata)) : warga;
  const r = ringkasArisanLama(pilihan, arisan || {});
  const mulai = arisan ? bulanMulaiArisan(arisan) : '';
  const terkunci = arisan ? arisanSudahJalan(arisan) : false;

  const ubah = (wid, isi) => { setError(''); setPilihan(p => ({ ...p, [wid]: { ...p[wid], ...isi } })); };
  const centang = (wid) => {
    setError('');
    setPilihan(p => { const { [wid]: ada, ...lain } = p; return ada ? lain : { ...p, [wid]: { slots: 1, dapat: 0 } }; });
  };
  const simpanGrup = (isi) => {
    if (form === 'edit') updateArisan(arisan.id, isi);
    else {
      const h = createArisan(isi);
      if (!h?.success) return;
      setId(h.arisan.id);
    }
    setForm(null);
  };
  const simpan = async () => {
    if (sibuk) return;
    setSibuk(true);
    setError('');
    const h = await simpanArisanLama(arisan.id, pilihan);
    setSibuk(false);
    if (!h.ok) return setError(h.pesan);
    onDone({ arisanCocok: true });
    setBeres(true);
  };

  const judul = (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, marginBottom: 10 }}>
      <h2 style={{ fontSize: 18, fontWeight: 800, color: '#0f172a', margin: 0 }}>{beres ? 'Peserta tersimpan' : 'Pindahkan arisan'}</h2>
      <button type="button" className="btn-sm btn-ghost" aria-label="Tutup" onClick={closeModal}>✕</button>
    </div>
  );

  if (beres) {
    const bulan = mulai ? ` ${namaBulan(mulai)}` : ' berikutnya';
    return (
      <div>
        {judul}
        <p className="ar-ket">{r.dapat} giliran sudah dapat, {r.sisa} masih ikut dikocok.</p>
        <p style={{ fontSize: 16, fontWeight: 800, color: '#0f172a', margin: '14px 0 4px' }}>Sudah ada yang setor untuk kocokan{bulan}?</p>
        <p className="ar-ket">Kalau ada, catat seperti setoran biasa atas nama pesertanya. Kas arisan jadi sama dengan uang yang sudah terkumpul.</p>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginTop: 14 }}>
          <button type="button" className="btn-ghost" onClick={() => { setToast('Arisan siap dipakai'); closeModal(); }}>Tidak ada</button>
          <button type="button" className="btn-primary" onClick={() => setModal({ type: 'masuk_pilih' })}>Ada, catat</button>
        </div>
      </div>
    );
  }

  return (
    <div>
      {judul}
      <p className="ar-ket" style={{ marginBottom: 10 }}>Pindahkan setelah kocokan terakhir selesai dan uangnya sudah diserahkan ke pemenang.</p>

      <div style={{ borderTop: '1px solid #f1f5f9', padding: '12px 0', display: 'flex', alignItems: 'center', gap: 10 }}>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontSize: 14, fontWeight: 700, color: '#0f172a', overflowWrap: 'anywhere' }}>1. {arisan ? arisan.nama : 'Buat grupnya'}</div>
          <div className="ar-ket">{arisan ? `${fmt(arisan.nominal)} per bulan${mulai ? `, mulai ${namaBulan(mulai)}` : ''}` : 'Nama, setoran, dan bulan kocokan berikutnya'}</div>
        </div>
        <button type="button" className={`btn-sm ${arisan ? 'btn-ghost' : 'btn-primary'}`} onClick={() => setForm(arisan ? 'edit' : 'baru')}>{arisan ? 'Ubah' : 'Buat'}</button>
      </div>

      {arisan && terkunci && (
        <>
          <p className="ar-ket">Grup ini sudah dikocok di aplikasi. Pesertanya diubah lewat halaman Arisan.</p>
          <button type="button" className="btn-primary btn-block" style={{ marginTop: 12 }} onClick={() => { onDone({ arisanCocok: true }); closeModal(); navigateTo?.('/arisan'); }}>Buka Arisan</button>
        </>
      )}

      {arisan && !terkunci && (
        <div style={{ borderTop: '1px solid #f1f5f9', padding: '12px 0' }}>
          <div style={{ fontSize: 14, fontWeight: 700, color: '#0f172a' }}>2. Centang pesertanya</div>
          <p className="ar-ket" style={{ marginBottom: 8 }}>Termasuk yang sudah pernah dapat, karena mereka tetap setor. Yang ikut dua nama, pilih 2 slot/nama.</p>
          {warga.length > 8 && <input type="search" aria-label="Cari nama warga" placeholder="Cari nama" value={cari} onChange={e => setCari(e.target.value)} style={{ ...pilihStyle, width: '100%', marginBottom: 6 }} />}
          {tampil.map(w => {
            const p = pilihan[w.id];
            return (
              <div key={w.id} style={{ borderBottom: '1px solid #f1f5f9', padding: '4px 0 8px' }}>
                <label style={{ display: 'flex', alignItems: 'center', gap: 10, minHeight: 44, fontSize: 15, fontWeight: 600, color: '#0f172a' }}>
                  <input type="checkbox" checked={Boolean(p)} onChange={() => centang(w.id)} style={{ width: 20, height: 20, minHeight: 0, flexShrink: 0 }} />
                  <span style={{ minWidth: 0, overflowWrap: 'anywhere' }}>{w.nama}</span>
                </label>
                {p && (
                  <div style={{ display: 'flex', gap: 8, paddingLeft: 30 }}>
                    <select aria-label={`Slot/nama ${w.nama}`} value={p.slots} style={{ ...pilihStyle, flex: '0 0 128px' }}
                      onChange={e => ubah(w.id, { slots: Number(e.target.value), dapat: Math.min(p.dapat, Number(e.target.value)) })}>
                      {angkaSampai(Math.max(10, p.slots), 1).map(n => <option key={n} value={n}>{n} slot/nama</option>)}
                    </select>
                    <select aria-label={`Giliran ${w.nama}`} value={p.dapat} onChange={e => ubah(w.id, { dapat: Number(e.target.value) })}
                      style={{ ...pilihStyle, ...(p.dapat ? { background: '#f0fdf4', borderColor: '#86efac', fontWeight: 700 } : {}) }}>
                      {angkaSampai(p.slots, 0).map(n => <option key={n} value={n}>{n === 0 ? 'Belum dapat' : p.slots === 1 ? 'Sudah dapat' : `Sudah dapat ${n}`}</option>)}
                    </select>
                  </div>
                )}
              </div>
            );
          })}
          {tampil.length === 0 && <p className="ar-ket">{kata ? 'Nama tidak ditemukan.' : 'Belum ada warga. Isi nama warganya dulu.'}</p>}
          {r.orang > 0 && (
            <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: 14, padding: 12, marginTop: 12, fontSize: 14, lineHeight: 1.6, color: '#334155' }}>
              <b>{r.orang} peserta{r.slot !== r.orang ? ` (${r.slot} slot/nama)` : ''}</b>, {r.dapat} sudah dapat, {r.sisa} masih ikut dikocok.
              <br />Pemenang berikutnya menerima <b style={{ whiteSpace: 'nowrap' }}>{fmt(r.jatah)}</b>.
              <br />Cocokkan dengan buku sebelum disimpan.
            </div>
          )}
          <p className="ar-salah" role="alert" style={{ minHeight: 18 }}>{error}</p>
          <button type="button" className="btn-primary btn-block" disabled={sibuk || r.orang === 0} style={{ opacity: sibuk || r.orang === 0 ? 0.5 : 1 }} onClick={simpan}>{sibuk ? 'Menyimpan…' : 'Simpan peserta'}</button>
        </div>
      )}
      <button type="button" className="btn-ghost btn-block" style={{ marginTop: 4 }} disabled={sibuk} onClick={closeModal}>Lanjutkan nanti</button>
      {form && <FormGrup awal={form === 'edit' ? arisan : null} berjalan onSimpan={simpanGrup} onClose={() => setForm(null)} />}
    </div>
  );
}
