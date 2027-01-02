import { useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import useAppStore from '../../store/appStore';
import { arisanSudahJalan, pilihanAwal, ringkasArisanLama } from '../../lib/arisanLama';
import { bulanMulaiArisan, namaBulan } from '../../lib/arisanView';
import { fmt } from '../../utils';
import { FormGrup } from './ArisanParts';
import '../../pages/DaftarWarga.css';
import HalamanForm, { Centang, Salah } from '../HalamanForm';
import { KotakCari } from '../DaftarWargaParts';
import '../FormWarga.css';
import './FormArisan.css';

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

  if (beres) return (
    <HalamanForm judul="Peserta tersimpan" ket={arisan?.nama} kaki={<>
      <button type="button" className="hd-garis" onClick={() => { setToast('Arisan siap dipakai'); closeModal(); }}>Tidak ada</button>
      <button type="button" className="hd-buat" onClick={() => setModal({ type: 'masuk_pilih' })}>Ada, catat</button>
    </>}>
      <section className="hf-kartu" data-selesai>
        <div className="wf-nama"><b>Sudah ada yang setor untuk kocokan{mulai ? ` ${namaBulan(mulai)}` : ' berikutnya'}?</b></div>
        <p className="hf-teks">Kalau ada, catat seperti setoran biasa atas nama pesertanya. Kas arisan jadi sama dengan uang yang sudah terkumpul.</p>
      </section>
      <p className="hf-teks">{r.dapat} giliran sudah dapat, {r.sisa} masih ikut dikocok.</p>
    </HalamanForm>
  );

  const kaki = !arisan ? <button type="button" className="hd-buat" onClick={() => setForm('baru')}>Buat grup arisan</button>
    : terkunci ? <button type="button" className="hd-buat" onClick={() => { onDone({ arisanCocok: true }); closeModal(); navigateTo?.('/arisan'); }}>Buka Arisan</button>
      : <>
        <div><small>Pemenang menerima</small><b>{fmt(r.orang > 0 ? r.jatah : 0)}</b></div>
        <button type="button" className="hd-buat" disabled={sibuk || r.orang === 0} onClick={simpan}>{sibuk ? 'Menyimpan...' : r.orang === 0 ? 'Centang peserta' : 'Simpan peserta'}</button>
      </>;
  return (
    <div className="hf-bungkus" data-sibuk={sibuk}>
      <HalamanForm judul="Pindahkan arisan" ket="Setelah kocokan terakhir selesai" kaki={kaki}>
        {!arisan && <section className="hf-kartu"><p className="hf-teks">Pindahkan setelah kocokan terakhir selesai dan uangnya sudah diserahkan ke pemenang. Pertama, buat grupnya: nama, setoran, dan bulan kocokan berikutnya.</p></section>}
        {arisan && (
          <section className="hd-kartu"><div className="wf-bagian"><button type="button" aria-expanded={Boolean(form)} onClick={() => setForm('edit')}>
            <span className="hd-isi"><b>{arisan.nama}</b><small>{fmt(arisan.nominal)} per bulan{mulai ? `, mulai ${namaBulan(mulai)}` : ''}</small></span><em>Ubah</em>
          </button></div></section>
        )}
        {arisan && terkunci && <p className="hf-ingat">Grup ini sudah dikocok di aplikasi. Pesertanya diubah lewat halaman Arisan.</p>}
        {arisan && !terkunci && <>
          <div>
            <h3 className="hf-bagian fa-judul">Centang pesertanya</h3>
            <p className="hf-teks">Termasuk yang sudah pernah dapat, karena mereka tetap setor.</p>
          </div>
          {warga.length > 8 && <KotakCari value={cari} onChange={setCari} placeholder="Cari nama" />}
          {tampil.length > 0 ? <section className="hd-kartu">{tampil.map(w => {
            const p = pilihan[w.id];
            return (
              <div key={w.id} className="fa-baris">
                <Centang polos nilai={Boolean(p)} onUbah={() => centang(w.id)}>{w.nama}</Centang>
                {p && (
                  <div className="fa-dua">
                    <select aria-label={`Slot ${w.nama}`} value={p.slots} onChange={e => ubah(w.id, { slots: Number(e.target.value), dapat: Math.min(p.dapat, Number(e.target.value)) })}>
                      {angkaSampai(Math.max(10, p.slots), 1).map(n => <option key={n} value={n}>{n} slot</option>)}
                    </select>
                    <select aria-label={`Giliran ${w.nama}`} className={p.dapat ? 'ada' : undefined} value={p.dapat} onChange={e => ubah(w.id, { dapat: Number(e.target.value) })}>
                      {angkaSampai(p.slots, 0).map(n => <option key={n} value={n}>{n === 0 ? 'Belum dapat' : p.slots === 1 ? 'Sudah dapat' : `Dapat ${n}x`}</option>)}
                    </select>
                  </div>
                )}
              </div>
            );
          })}</section> : <div className="hd-kartu hd-kosong">{kata ? 'Nama itu tidak ditemukan.' : 'Belum ada warga. Isi nama warganya dulu.'}</div>}
          {r.orang > 0 && <p className="hf-teks">{r.orang} peserta{r.slot !== r.orang ? ` (${r.slot} slot)` : ''}, {r.dapat} sudah dapat, {r.sisa} masih ikut dikocok. Cocokkan dengan buku sebelum disimpan.</p>}
          <Salah>{error}</Salah>
        </>}
      </HalamanForm>
      {form && <FormGrup awal={form === 'edit' ? arisan : null} berjalan onSimpan={simpanGrup} onClose={() => setForm(null)} />}
    </div>
  );
}
