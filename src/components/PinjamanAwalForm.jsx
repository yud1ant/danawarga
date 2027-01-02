import { useMemo, useState } from 'react';
import { fmt, todayStr } from '../utils';
import { bungaJatuhTempo } from '../lib/bungaPinjaman';
import { sisaBungaHitung, susunPinjamanLama } from '../lib/pinjamanLama';
import HalamanForm, { Angka, Kolom, OrangDipilih, Pilihan, Salah } from './HalamanForm';
import KembaliTutupForm from './KembaliTutupForm';
import PilihWarga from './PilihWarga';
import RupiahInput from './RupiahInput';

const kosong = () => ({
  id: crypto.randomUUID(), warga_id: '', tanggal: '', tgl_lunas: '', jumlah: '', sudah_bayar: '', cicilan: '',
  admin: 'tidak', admin_status: '', admin_jumlah: '', bunga: 'tidak', bunga_bulan: '', bunga_sudah: '', bunga_sisa: '', catatan: '',
});

// Pinjaman yang sudah berjalan sebelum memakai aplikasi: hanya sisanya yang dicatat.
export default function PinjamanAwalForm({ wargaList = [], jasaAdminAktif = false, onSubmit }) {
  const [f, setF] = useState(kosong);
  const [error, setError] = useState('');
  const [sibuk, setSibuk] = useState(false);
  const isi = patch => { setError(''); setF(p => ({ ...p, ...patch })); };
  // Sisa bunga mengikuti hitungan lagi setiap kali angka asalnya diganti.
  const isiBunga = patch => isi({ ...patch, bunga_sisa: '' });

  const daftar = useMemo(() => (wargaList || [])
    .filter(w => w.aktif !== false && w.status !== 'pending_join' && (w.roles || ['warga']).includes('warga'))
    .map(w => ({ id: w.id, nama: w.nama, alamat: w.alamat, ket: w.alamat })), [wargaList]);
  const warga = daftar.find(w => w.id === f.warga_id);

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

  if (!warga) return <PilihWarga judul="Pinjaman dari buku lama" catatan="Hanya untuk pinjaman sebelum memakai DANAWARGA." daftar={daftar} onPilih={id => setF({ ...kosong(), warga_id: id })} />;

  const uang = (key, label, { onChange = v => isi({ [key]: v }), nilai = f[key], ket = '', besar } = {}) => (
    <Kolom label={label} ket={ket}>{id => <RupiahInput id={id} className={besar ? 'hf-besar' : undefined} value={nilai} onChange={e => onChange(e.target.value)} placeholder="0" />}</Kolom>
  );
  const rincian = [
    baris?.admin_fee > 0 && ['Biaya admin belum dibayar', fmt(baris.admin_fee)],
    baris?.bunga_total > 0 && ['Sisa bunga', fmt(baris.bunga_total - baris.bunga_terbayar)],
    pokokBerikut > 0 && baris.jumlah_cicilan > 1 && ['Cicilan berikutnya', fmt(pokokBerikut + bungaBerikut)],
  ].filter(Boolean);

  return (
    <div className="hf-bungkus" data-sibuk={sibuk}>
      <KembaliTutupForm hitungKlik onTutup={() => { setError(''); setF(kosong()); }} />
      <HalamanForm
        judul="Pinjaman dari buku lama" ket="Saldo kas tidak berubah"
        kaki={<>
          <div><small>Sisa pinjaman</small><b>{fmt(sisaPokok)}</b></div>
          <button type="button" className="hd-buat" disabled={sibuk} onClick={submit}>{sibuk ? 'Menyimpan...' : 'Simpan pinjaman'}</button>
        </>}
      >
        <OrangDipilih nama={warga.nama} ket={warga.alamat} />
        <section className="hf-kartu">
          {uang('jumlah', 'Jumlah pinjaman awal', { besar: true })}
          {uang('sudah_bayar', 'Yang sudah dibayar', { ket: 'Pokoknya saja, tanpa bunga dan biaya admin.' })}
          <Kolom label="Tanggal pinjam">{id => <input id={id} type="date" value={f.tanggal} max={todayStr()} onChange={e => isi({ tanggal: e.target.value })} />}</Kolom>
          <Kolom label="Dicicil berapa bulan?" ket={f.bunga === 'ada' ? '' : 'Kosongkan kalau dibayar sekaligus.'}>{id => <input id={id} type="number" inputMode="numeric" min="1" max="120" value={f.cicilan} placeholder="Contoh: 6" onChange={e => isiBunga({ cicilan: e.target.value })} />}</Kolom>
        </section>
        <section className="hf-kartu">
          <Pilihan label="Ada biaya admin?" nilai={f.admin} daftar={[['tidak', 'Tidak ada'], ['ada', 'Ada']]} onPilih={v => isi({ admin: v, admin_status: '', admin_jumlah: '' })} />
          {f.admin === 'ada' && <Pilihan label="Biaya adminnya sudah dibayar?" nilai={f.admin_status} daftar={[['sudah', 'Sudah'], ['belum', 'Belum']]} onPilih={v => isi({ admin_status: v, admin_jumlah: '' })} />}
          {f.admin === 'ada' && f.admin_status === 'belum' && uang('admin_jumlah', 'Biaya admin yang belum dibayar', { ket: jasaAdminAktif ? 'Ditagih saat pelunasan.' : 'Jasa admin belum aktif, jadi belum ikut ditagih. Nyalakan di Setting, Aturan pinjaman.' })}
          <Pilihan label="Ada bunga?" nilai={f.bunga} daftar={[['tidak', 'Tidak ada'], ['ada', 'Ada']]} onPilih={v => isi({ bunga: v, bunga_bulan: '', bunga_sudah: '', bunga_sisa: '' })} />
          {f.bunga === 'ada' && <>
            {uang('bunga_bulan', 'Bunga per bulan', { onChange: v => isiBunga({ bunga_bulan: v }) })}
            {uang('bunga_sudah', 'Bunga yang sudah dibayar', { onChange: v => isiBunga({ bunga_sudah: v }) })}
            {uang('bunga_sisa', 'Sisa bunga (boleh diubah)', { nilai: f.bunga_sisa === '' ? String(hitungBunga) : f.bunga_sisa })}
            {f.bunga_sisa !== '' && Number(f.bunga_sisa) !== hitungBunga && (
              <div>
                <p className="hf-teks">Hitungan aplikasi {fmt(hitungBunga)}. Yang dipakai angka Anda.</p>
                <button type="button" className="hf-taut" onClick={() => isi({ bunga_sisa: '' })}>Pakai hitungan aplikasi</button>
              </div>
            )}
          </>}
        </section>
        <section className="hf-kartu">
          <Kolom label="Catatan (boleh kosong)">{id => <input id={id} type="text" autoComplete="off" value={f.catatan} onChange={e => isi({ catatan: e.target.value })} />}</Kolom>
        </section>
        {rincian.length > 0 && <section className="hf-kartu"><Angka baris={rincian} /></section>}
        <Salah>{error}</Salah>
      </HalamanForm>
    </div>
  );
}
