import { useMemo, useRef, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { useShallow } from 'zustand/react/shallow';
import useAppStore from '../store/appStore';
import { fmt, fmtMonth, todayStr } from '../utils';
import CustomSelect from '../components/CustomSelect';
import RupiahInput from '../components/RupiahInput';
import { copyText } from '../lib/inviteLink';
import { danaMasjid, dataMasjid, isMasjid, jenisKeluarMasjid } from '../lib/masjid';
import { simpanDanaMasjid, simpanDataMasjid, useMasjidSiap } from '../lib/masjidSimpan';
import { cekPos, hitungAnggaran, hitungTarget, teksTarget } from '../lib/rencanaMasjid';

// Rencana Keuangan masjid. Hanya angka pembanding: halaman ini tidak membuat transaksi
// dan tidak mengubah saldo. Jamaah hanya melihat.
const WARNA = { aman: '#16a34a', hampir: '#d97706', lewat: '#dc2626' };
const BARU = '__baru__';
const judul = { fontSize: 15, fontWeight: 900, color: '#0f172a' };
const kecil = { fontSize: 12, color: '#64748b', lineHeight: 1.5 };

function Batang({ persen, warna }) {
  return <div style={{ height: 8, borderRadius: 6, background: '#f1f5f9', overflow: 'hidden', margin: '6px 0' }}><div style={{ height: 8, width: `${Math.min(100, persen)}%`, background: warna, borderRadius: 6 }} /></div>;
}

function FormAnggaran({ awal, jenis, tahun, sibuk, onSimpan, onBatal }) {
  const [pos, setPos] = useState(() => (awal.length ? awal : jenis.filter(j => ['PEMELIHARAAN', 'LISTRIK_AIR', 'HONOR'].includes(j.id)).map(j => ({ nama: j.nama, jumlah: '' }))));
  const ubah = (i, patch) => setPos(p => p.map((x, n) => (n === i ? { ...x, ...patch } : x)));
  const sisaJenis = jenis.filter(j => !pos.some(p => p.nama === j.nama));
  const simpan = () => {
    const salah = cekPos(pos);
    if (salah) return alert(salah);
    onSimpan(pos.map(p => ({ nama: p.nama.trim(), jumlah: Number(p.jumlah) || 0 })));
  };
  return (
    <div className="card" style={{ padding: 14 }}>
      <div style={judul}>Anggaran {tahun}</div>
      <p style={{ ...kecil, margin: '4px 0 12px' }}>Isi rencana pengeluaran satu tahun untuk tiap pos.</p>
      {pos.map((p, i) => (
        <div key={p.nama} style={{ display: 'grid', gridTemplateColumns: '1fr 130px 36px', gap: 8, alignItems: 'center', marginBottom: 8 }}>
          <span style={{ fontSize: 13, fontWeight: 700, overflowWrap: 'anywhere' }}>{p.nama}</span>
          <RupiahInput aria-label={`Rencana ${p.nama}`} value={p.jumlah} placeholder="0" onChange={e => ubah(i, { jumlah: e.target.value })} />
          <button type="button" className="btn-sm btn-ghost" aria-label={`Hapus pos ${p.nama}`} style={{ padding: 0, height: 36 }} onClick={() => setPos(x => x.filter((_, n) => n !== i))}>✕</button>
        </div>
      ))}
      {sisaJenis.length > 0 && <CustomSelect placeholder="+ Tambah pos" options={sisaJenis.map(j => ({ id: j.id, nama: j.nama }))} value="" onChange={id => { const j = sisaJenis.find(x => x.id === id); if (j) setPos(p => [...p, { nama: j.nama, jumlah: '' }]); }} />}
      <p style={kecil}>Pos mengikuti jenis pengeluaran. Jenis baru bisa dibuat di form Pengeluaran, tombol "Kelola jenis".</p>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
        <button type="button" className="btn-ghost" onClick={onBatal}>Batal</button>
        <button type="button" className="btn-primary" disabled={sibuk} onClick={simpan}>{sibuk ? 'Menyimpan…' : 'Simpan'}</button>
      </div>
    </div>
  );
}

function FormTarget({ awal, dana, terpakai, sibuk, onSimpan, onBatal }) {
  const [f, setF] = useState(() => ({ nama: awal?.nama || '', jumlah: awal?.jumlah || '', batas: awal?.batas || '', fund_id: awal?.fund_id || BARU }));
  const set = patch => setF(p => ({ ...p, ...patch }));
  const pilihan = [{ id: BARU, nama: 'Dana baru', sub: 'Saldonya mulai dari nol' }, ...dana.filter(d => !terpakai.includes(d.id) && !['LL', 'DONASI'].includes(d.id)).map(d => ({ id: d.id, nama: d.nama, sub: `Saldo ${fmt(d.saldo)} ikut dihitung` }))];
  const simpan = () => {
    if (!f.nama.trim()) return alert('Isi nama kebutuhannya, contoh: Ganti karpet');
    if (!(Number(f.jumlah) > 0)) return alert('Isi jumlah target dananya');
    onSimpan({ ...f, nama: f.nama.trim(), jumlah: Number(f.jumlah) });
  };
  return (
    <div className="card" style={{ padding: 14 }}>
      <div style={{ ...judul, marginBottom: 10 }}>{awal ? 'Ubah target' : 'Target dana baru'}</div>
      <div className="field"><label className="lbl" htmlFor="tg-nama">Untuk apa?</label><input id="tg-nama" type="text" maxLength={50} value={f.nama} onChange={e => set({ nama: e.target.value })} placeholder="Contoh: Ganti karpet" /></div>
      <div className="field"><label className="lbl" htmlFor="tg-jumlah">Dana yang dibutuhkan (Rp)</label><RupiahInput id="tg-jumlah" value={f.jumlah} onChange={e => set({ jumlah: e.target.value })} placeholder="0" /></div>
      <div className="field"><label className="lbl" htmlFor="tg-batas">Sampai bulan (opsional)</label><input id="tg-batas" type="month" min={todayStr().slice(0, 7)} value={f.batas} onChange={e => set({ batas: e.target.value })} /></div>
      {!awal && <CustomSelect label="Uangnya disimpan di dana" options={pilihan} value={f.fund_id} onChange={fund_id => set({ fund_id })} />}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
        <button type="button" className="btn-ghost" onClick={onBatal}>Batal</button>
        <button type="button" className="btn-primary" disabled={sibuk} onClick={simpan}>{sibuk ? 'Menyimpan…' : 'Simpan'}</button>
      </div>
    </div>
  );
}

export default function RencanaKeuanganPage() {
  const { effectiveMode } = useOutletContext() || {};
  const { settings, funds, txns, setToast } = useAppStore(useShallow(s => ({ settings: s.settings, funds: s.funds, txns: s.txns, setToast: s.setToast })));
  const siap = useMasjidSiap();
  const bolehUbah = siap && ['admin', 'bendahara'].includes(effectiveMode);
  const hariIni = todayStr();
  const tahunIni = Number(hariIni.slice(0, 4));
  const [tahun, setTahun] = useState(tahunIni);
  const [form, setForm] = useState(null); // 'anggaran' | { target } | null
  const [sibuk, setSibuk] = useState(false);
  const danaDibuat = useRef(null); // dana sudah jadi tapi targetnya gagal tersimpan: dipakai lagi, tidak dobel
  const data = useMemo(() => dataMasjid(settings), [settings]);
  const pos = useMemo(() => data.anggaran?.[tahun] || [], [data, tahun]);
  const anggaran = useMemo(() => hitungAnggaran({ pos, txns, tahun }), [pos, txns, tahun]);
  const target = useMemo(() => (data.target || []).map(t => hitungTarget({ target: t, funds, txns, hariIni })), [data, funds, txns, hariIni]);
  const namaMasjid = settings?.nama_komunitas || 'Masjid';

  if (!isMasjid(settings)) return <div className="card" style={{ padding: 16 }}>Menu ini hanya untuk komunitas jenis Masjid.</div>;

  const simpan = async (ubah, pesan, sesudah) => {
    if (sibuk) return;
    setSibuk(true);
    const hasil = await simpanDataMasjid(ubah);
    setSibuk(false);
    if (!hasil.success) return setToast('Belum tersimpan. Periksa sinyal lalu coba lagi.', 'error');
    sesudah?.();
    setForm(null);
    setToast(pesan, 'success');
  };
  const simpanTarget = async f => {
    const lama = form?.target;
    if (lama) return simpan(m => ({ ...m, target: (m.target || []).map(t => (t.id === lama.id ? { ...t, nama: f.nama, jumlah: f.jumlah, batas: f.batas } : t)) }), 'Target diperbarui');
    const kode = Date.now().toString(36).toUpperCase();
    let fund_id = f.fund_id;
    if (fund_id === BARU) {
      if (sibuk) return undefined;
      setSibuk(true);
      fund_id = danaDibuat.current || `MSJ_T${kode}`;
      const hasil = await simpanDanaMasjid([{ id: fund_id, nama: f.nama, saldo: 0 }]);
      setSibuk(false);
      if (!hasil.success) return setToast('Dana belum tersimpan. Periksa sinyal lalu coba lagi.', 'error');
      danaDibuat.current = fund_id;
    }
    return simpan(m => ({ ...m, target: [...(m.target || []), { id: `T${kode}`, nama: f.nama, jumlah: f.jumlah, batas: f.batas, fund_id, mulai: hariIni }] }), 'Target dana dibuat', () => { danaDibuat.current = null; });
  };
  const hapusTarget = t => {
    if (!window.confirm(`Hapus target "${t.nama}"? Dana dan uangnya tidak ikut terhapus.`)) return;
    simpan(m => ({ ...m, target: (m.target || []).filter(x => x.id !== t.id) }), 'Target dihapus');
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <div style={kecil}>Rencana hanya sebagai pembanding. Saldo kas tidak berubah.</div>

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
        <div style={judul}>🎯 Target dana</div>
        {bolehUbah && !form && <button type="button" className="btn-sm btn-ghost" onClick={() => setForm({ target: null })}>+ Target</button>}
      </div>
      {form && form !== 'anggaran' && <FormTarget awal={form.target} dana={danaMasjid({ funds, txns, settings })} terpakai={(data.target || []).map(t => t.fund_id)} sibuk={sibuk} onSimpan={simpanTarget} onBatal={() => setForm(null)} />}
      {target.length === 0 && !form && <div className="card" style={{ padding: 14, ...kecil }}>Belum ada target. Contohnya ganti karpet, cat ulang, atau renovasi atap.</div>}
      {target.map(t => {
        const teks = teksTarget(t, namaMasjid, t.batas ? fmtMonth(t.batas) : '');
        return (
          <div key={t.id} className="card" style={{ padding: 14 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
              <b style={{ fontSize: 14, minWidth: 0, overflowWrap: 'anywhere' }}>{t.nama}</b>
              <b style={{ fontSize: 14, color: '#16a34a' }}>{t.persen}%</b>
            </div>
            <Batang persen={t.persen} warna="#16a34a" />
            <div style={{ fontSize: 13, fontWeight: 700 }}>{fmt(t.terkumpul)} <span style={{ color: '#64748b', fontWeight: 500 }}>dari {fmt(t.jumlah)}</span></div>
            <div style={{ ...kecil, marginTop: 4 }}>
              {t.tercapai ? 'Target sudah tercapai.' : `Kurang ${fmt(t.kurang)}${t.batas ? `, sampai ${fmtMonth(t.batas)}` : ''}.`}
              {t.perBulan > 0 && ` Perlu sekitar ${fmt(t.perBulan)} per bulan.`}
              {t.lewatBatas && ' Batas waktunya sudah lewat.'}
              {t.dipakai > 0 && ` Sudah dipakai ${fmt(t.dipakai)}.`}
              <br />Dana: {t.danaNama}
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 10 }}>
              <a className="btn-sm btn-ghost" style={{ textDecoration: 'none' }} href={`https://wa.me/?text=${encodeURIComponent(teks)}`} target="_blank" rel="noopener noreferrer">Kirim ke WA</a>
              <button type="button" className="btn-sm btn-ghost" onClick={async () => setToast(await copyText(teks) ? 'Teks tersalin' : 'Teks gagal disalin', 'info')}>Salin</button>
              {bolehUbah && <button type="button" className="btn-sm btn-ghost" onClick={() => setForm({ target: t })}>Ubah</button>}
              {bolehUbah && <button type="button" className="btn-sm btn-ghost" style={{ color: '#dc2626' }} onClick={() => hapusTarget(t)}>Hapus</button>}
            </div>
          </div>
        );
      })}

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginTop: 6 }}>
        <div style={judul}>📋 Anggaran</div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <button type="button" className="btn-sm btn-ghost" aria-label="Tahun sebelumnya" disabled={!!form} onClick={() => setTahun(t => t - 1)}>‹</button>
          <b style={{ fontSize: 14 }}>{tahun}</b>
          <button type="button" className="btn-sm btn-ghost" aria-label="Tahun berikutnya" disabled={!!form || tahun > tahunIni} onClick={() => setTahun(t => t + 1)}>›</button>
        </div>
      </div>
      {form === 'anggaran' ? (
        <FormAnggaran awal={pos} jenis={jenisKeluarMasjid(settings?.jenis_pengeluaran).filter(j => j.aktif !== false)} tahun={tahun} sibuk={sibuk}
          onSimpan={baru => simpan(m => ({ ...m, anggaran: { ...(m.anggaran || {}), [tahun]: baru } }), `Anggaran ${tahun} tersimpan`)} onBatal={() => setForm(null)} />
      ) : (
        <div className="card" style={{ padding: 14 }}>
          {anggaran.baris.length === 0 && <div style={kecil}>Belum ada anggaran {tahun}. Contoh pos: pemeliharaan, listrik dan air, honor marbot.</div>}
          {anggaran.baris.map(b => (
            <div key={b.nama} style={{ paddingBottom: 10, marginBottom: 10, borderBottom: '1px solid #f1f5f9' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, fontSize: 13, fontWeight: 800 }}><span style={{ minWidth: 0, overflowWrap: 'anywhere' }}>{b.nama}</span><span style={{ color: WARNA[b.status] }}>{b.persen}%</span></div>
              <Batang persen={b.persen} warna={WARNA[b.status]} />
              <div style={kecil}>Terpakai {fmt(b.terpakai)} dari {fmt(b.rencana)}. <b style={{ color: b.sisa < 0 ? '#dc2626' : '#334155' }}>{b.sisa < 0 ? `Lewat ${fmt(-b.sisa)}` : `Sisa ${fmt(b.sisa)}`}</b></div>
            </div>
          ))}
          {anggaran.baris.length > 0 && <div style={{ fontSize: 13, fontWeight: 800 }}>Total: {fmt(anggaran.terpakai)} dari {fmt(anggaran.rencana)}</div>}
          {anggaran.baris.length > 0 && anggaran.diLuar > 0 && <div style={{ ...kecil, marginTop: 4 }}>Pengeluaran di luar anggaran: {fmt(anggaran.diLuar)}</div>}
          {bolehUbah && !form && <button type="button" className="btn-ghost btn-block" style={{ marginTop: 12 }} onClick={() => setForm('anggaran')}>{pos.length ? 'Ubah anggaran' : 'Buat anggaran'}</button>}
        </div>
      )}
    </div>
  );
}
