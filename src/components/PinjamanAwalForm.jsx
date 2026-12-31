import { useMemo, useState } from 'react';
import { fmt, todayStr } from '../utils';
import { bungaJatuhTempo } from '../lib/bungaPinjaman';
import { sisaBungaHitung, susunPinjamanLama } from '../lib/pinjamanLama';
import CustomSelect from './CustomSelect';
import RupiahInput from './RupiahInput';

function Pilihan({ label, nilai, opsi, onChange }) {
  return (
    <div role="group" aria-label={label} style={{ marginBottom: 12 }}>
      <div className="lbl">{label}</div>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginTop: 4 }}>
        {opsi.map(([id, teks]) => (
          <button key={id} type="button" aria-pressed={nilai === id} className={nilai === id ? 'btn-primary' : 'btn-ghost'} onClick={() => onChange(id)}>{teks}</button>
        ))}
      </div>
    </div>
  );
}

const Baris = ({ label, nilai, tebal }) => (
  <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, fontSize: tebal ? 14 : 13, fontWeight: tebal ? 800 : 400, padding: '3px 0', color: '#0f172a' }}>
    <span>{label}</span><b style={{ whiteSpace: 'nowrap' }}>{fmt(nilai)}</b>
  </div>
);

export default function PinjamanAwalForm({ wargaList = [], jasaAdminAktif = false, onSubmit, onClose }) {
  const [f, setF] = useState(() => ({
    id: crypto.randomUUID(), warga_id: '', tanggal: '', tgl_lunas: '', jumlah: '', sudah_bayar: '', cicilan: '',
    admin: 'tidak', admin_status: '', admin_jumlah: '', bunga: 'tidak', bunga_bulan: '', bunga_sudah: '', bunga_sisa: '', catatan: '',
  }));
  const [error, setError] = useState('');
  const [sibuk, setSibuk] = useState(false);
  const isi = patch => { setError(''); setF(p => ({ ...p, ...patch })); };
  // Sisa bunga mengikuti hitungan lagi setiap kali angka asalnya diganti.
  const isiBunga = patch => isi({ ...patch, bunga_sisa: '' });

  const wargaOpts = useMemo(() => (wargaList || [])
    .filter(w => w.aktif !== false && w.status !== 'pending_join' && (w.roles || ['warga']).includes('warga'))
    .map(w => ({ id: w.id, nama: w.nama })), [wargaList]);

  const sisaPokok = Math.max(0, (Number(f.jumlah) || 0) - (Number(f.sudah_bayar) || 0));
  const hitungBunga = sisaBungaHitung(f);
  const { baris } = susunPinjamanLama(f);
  const pokokBerikut = baris ? Math.min(baris.sisa, Math.ceil(baris.jumlah / baris.jumlah_cicilan)) : 0;
  const bungaBerikut = baris?.bunga_total ? bungaJatuhTempo(baris, pokokBerikut) : 0;

  const submit = async () => {
    if (sibuk) return;
    const hasil = susunPinjamanLama(f);
    if (hasil.error) return setError(hasil.error);
    setSibuk(true);
    const res = await onSubmit?.(f);
    setSibuk(false);
    if (res && !res.success) setError(res.msg || 'Belum tersimpan. Coba lagi.');
  };

  const uang = (key, label, onChange = v => isi({ [key]: v }), nilai = f[key]) => (
    <div className="field">
      <label className="lbl" htmlFor={`pl-${key}`}>{label}</label>
      <RupiahInput id={`pl-${key}`} inputMode="numeric" value={nilai} onChange={e => onChange(e.target.value)} placeholder="0" />
    </div>
  );

  return (
    <div data-sibuk={sibuk}>
      <h2 style={{ fontSize: 17, fontWeight: 800, marginBottom: 4 }}>Pinjaman dari buku lama</h2>
      <p style={{ fontSize: 13, color: '#64748b', lineHeight: 1.5, marginBottom: 14 }}>Hanya mencatat sisa pinjamannya. Saldo kas tidak berubah.</p>

      <CustomSelect
        label="Warga Peminjam" placeholder="-- Pilih warga --" searchable searchPlaceholder="Cari nama warga..."
        options={wargaOpts} value={f.warga_id} onChange={val => isi({ warga_id: val })}
      />
      <div className="field">
        <label className="lbl" htmlFor="pl-tanggal">Tanggal pinjam</label>
        <input id="pl-tanggal" type="date" value={f.tanggal} max={todayStr()} onChange={e => isi({ tanggal: e.target.value })} />
      </div>
      {uang('jumlah', 'Pokok awal pinjaman')}
      {uang('sudah_bayar', 'Pokok yang sudah dibayar')}
      <div className="field">
        <label className="lbl" htmlFor="pl-cicilan">Dicicil berapa bulan? {f.bunga === 'ada' ? '' : '(kosongkan bila sekali bayar)'}</label>
        <input id="pl-cicilan" type="number" inputMode="numeric" min="1" max="120" value={f.cicilan} placeholder="Contoh: 6" onChange={e => isiBunga({ cicilan: e.target.value })} />
      </div>

      <Pilihan label="Ada biaya admin?" nilai={f.admin} opsi={[['tidak', 'Tidak ada'], ['ada', 'Ada']]} onChange={v => isi({ admin: v, admin_status: '', admin_jumlah: '' })} />
      {f.admin === 'ada' && (
        <Pilihan label="Biaya adminnya sudah dibayar?" nilai={f.admin_status} opsi={[['sudah', 'Sudah'], ['belum', 'Belum']]} onChange={v => isi({ admin_status: v, admin_jumlah: '' })} />
      )}
      {f.admin === 'ada' && f.admin_status === 'belum' && (
        <>
          {uang('admin_jumlah', 'Biaya admin yang belum dibayar')}
          <p style={{ fontSize: 12, color: jasaAdminAktif ? '#64748b' : '#92400e', lineHeight: 1.5, margin: '-6px 0 12px' }}>
            {jasaAdminAktif ? 'Ditagih saat pelunasan.' : 'Jasa admin belum aktif, jadi belum ikut ditagih. Nyalakan di Setting, Aturan pinjaman.'}
          </p>
        </>
      )}

      <Pilihan label="Ada bunga?" nilai={f.bunga} opsi={[['tidak', 'Tidak ada'], ['ada', 'Ada']]} onChange={v => isi({ bunga: v, bunga_bulan: '', bunga_sudah: '', bunga_sisa: '' })} />
      {f.bunga === 'ada' && (
        <>
          {uang('bunga_bulan', 'Bunga per bulan', v => isiBunga({ bunga_bulan: v }))}
          {uang('bunga_sudah', 'Bunga yang sudah dibayar', v => isiBunga({ bunga_sudah: v }))}
          {uang('bunga_sisa', 'Sisa bunga (boleh diubah)', v => isi({ bunga_sisa: v }), f.bunga_sisa === '' ? String(hitungBunga) : f.bunga_sisa)}
          {f.bunga_sisa !== '' && Number(f.bunga_sisa) !== hitungBunga && (
            <p style={{ fontSize: 12, color: '#92400e', lineHeight: 1.5, margin: '-6px 0 12px' }}>
              Hitungan aplikasi {fmt(hitungBunga)}. Yang dipakai angka Anda.{' '}
              <button type="button" onClick={() => isi({ bunga_sisa: '' })} style={{ border: 'none', background: 'none', padding: '4px 0', color: '#e11d48', fontWeight: 800, fontSize: 12, cursor: 'pointer' }}>Pakai hitungan aplikasi</button>
            </p>
          )}
        </>
      )}

      <div className="field">
        <label className="lbl" htmlFor="pl-catatan">Catatan (boleh kosong)</label>
        <input id="pl-catatan" type="text" value={f.catatan} onChange={e => isi({ catatan: e.target.value })} />
      </div>

      <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: 14, padding: 12, marginBottom: 12 }}>
        <Baris label="Sisa pokok" nilai={sisaPokok} tebal />
        {baris?.admin_fee > 0 && <Baris label="Biaya admin belum dibayar" nilai={baris.admin_fee} />}
        {baris?.bunga_total > 0 && <Baris label="Sisa bunga" nilai={baris.bunga_total - baris.bunga_terbayar} />}
        {pokokBerikut > 0 && baris.jumlah_cicilan > 1 && <Baris label="Cicilan berikutnya" nilai={pokokBerikut + bungaBerikut} />}
      </div>
      {error && <div role="alert" style={{ fontSize: 13, color: '#dc2626', marginBottom: 10 }}>{error}</div>}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
        <button type="button" className="btn-ghost" onClick={onClose} disabled={sibuk}>Batal</button>
        <button type="button" className="btn-primary" disabled={sibuk} onClick={submit}>{sibuk ? 'Menyimpan...' : 'Simpan'}</button>
      </div>
    </div>
  );
}
