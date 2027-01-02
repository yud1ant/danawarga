import useAppStore from '../../store/appStore';
import { PESAN_METODE, metodeAwal, metodeSah } from '../../lib/kasTunai';
import { useState } from 'react';
import { fmt, todayStr } from '../../utils';
import RupiahInput from '../RupiahInput';
import useUnggahBukti from '../../lib/useUnggahBukti';
import HalamanForm, { FotoBukti, Kolom, Pilihan, Salah } from '../HalamanForm';
import KembaliTutup from '../KembaliTutup';
import PilihWarga from '../PilihWarga';
import { HAMBA_ALLAH, KATEGORI_INFAQ, susunInfaq } from '../../lib/masjid';

// Pemasukan khusus masjid: jenis infaq, dana tujuan, donatur, dan saksi hitung kotak.
export default function InfaqForm({ dana = [], wargaList = [], sebutan = 'Jamaah', onSubmit, onPilihDana }) {
  const [f, setF] = useState(() => ({
    kategori: '', dana: dana[0]?.id || '', jumlah: '', ket: '', tgl: todayStr(), warga_id: '', nama_pemberi: '', hamba: false, saksi: '', metode: metodeAwal(useAppStore.getState().settings)
  }));
  const [pilihNama, setPilihNama] = useState(false);
  const [error, setError] = useState('');
  const { bukti, mengunggah, galatUnggah, pilihFoto, pasangBukti } = useUnggahBukti('danawarga/lain-lain');
  const set = patch => { setError(''); setF(p => ({ ...p, ...patch })); };
  const kategori = KATEGORI_INFAQ.find(k => k.id === f.kategori);
  const simpan = () => {
    if (mengunggah) return;
    const { error: salah, data } = susunInfaq({ ...f, bukti: bukti?.url || '' });
    if (salah) return setError(salah);
    if (!metodeSah(f.metode)) return setError(PESAN_METODE);
    onSubmit(data);
  };

  if (!dana.length) return (
    <HalamanForm judul="Infaq dan donasi" ket="Uang masuk kas masjid" kaki={<button type="button" className="hd-buat" onClick={onPilihDana}>Pilih dana masjid</button>}>
      <p className="hf-ingat">Pilih dana masjid dulu, misalnya Operasional dan Pembangunan, supaya uangnya masuk ke tempat yang benar.</p>
    </HalamanForm>
  );

  if (pilihNama) return (
    <div className="hf-bungkus">
      <KembaliTutup onTutup={() => setPilihNama(false)} />
      <PilihWarga
        judul="Dari siapa?" ket={`Pilih ${sebutan.toLowerCase()}`} daftar={wargaList.map(w => ({ id: w.id, nama: w.nama, alamat: w.alamat, ket: w.alamat }))}
        onPilih={id => { set({ warga_id: id, nama_pemberi: wargaList.find(w => w.id === id)?.nama || '' }); setPilihNama(false); }}
      />
    </div>
  );

  const jumlah = Number(f.jumlah) || 0;
  const siap = !susunInfaq(f).error && metodeSah(f.metode);
  const tujuan = dana.find(d => d.id === f.dana);
  return (
    <HalamanForm
      judul="Infaq dan donasi" ket="Uang masuk kas masjid"
      kaki={<>
        <div><small>Uang masuk</small><b>{fmt(jumlah)}</b></div>
        <button type="button" className="hd-buat" disabled={!siap || mengunggah} onClick={simpan}>{mengunggah ? 'Menunggu foto...' : siap ? 'Simpan' : 'Lengkapi data'}</button>
      </>}
    >
      <section className="hf-kartu">
        <div className="hf-kolom" role="group" aria-label="Jenis">
          <span className="hf-label">Jenis</span>
          <div className="hf-cip">{KATEGORI_INFAQ.map(k => <button key={k.id} type="button" aria-pressed={f.kategori === k.id} onClick={() => set({ kategori: k.id })}>{k.nama}</button>)}</div>
        </div>
        <Kolom label="Masuk ke dana" ket={tujuan ? `Saldo sekarang ${fmt(tujuan.saldo)}.` : ''}>{id => <select id={id} value={f.dana} onChange={e => set({ dana: e.target.value })}>{dana.map(d => <option key={d.id} value={d.id}>{d.nama}</option>)}</select>}</Kolom>
        <Kolom label="Jumlah">{id => <RupiahInput id={id} className="hf-besar" value={f.jumlah} onChange={e => set({ jumlah: e.target.value })} placeholder="0" />}</Kolom>
      </section>
      <section className="hf-kartu">
        <Pilihan label="Diterima lewat" nilai={f.metode} daftar={[['cash', 'Tunai'], ['transfer', 'Transfer']]} onPilih={metode => set({ metode })} />
        <Kolom label="Tanggal diterima">{id => <input id={id} type="date" max={todayStr()} value={f.tgl} onChange={e => set({ tgl: e.target.value })} />}</Kolom>
      </section>
      <section className="hf-kartu">
        {kategori?.pemberi && (
          <div>
            {!f.hamba && <Kolom label="Dari siapa? (boleh kosong)" ket="Nama ini terlihat di rincian laporan kas.">{id => <input id={id} type="text" autoComplete="off" value={f.nama_pemberi} onChange={e => set({ nama_pemberi: e.target.value, warga_id: '' })} placeholder="Ketik nama donatur" />}</Kolom>}
            {!f.hamba && wargaList.length > 0 && <button type="button" className="hf-taut" onClick={() => setPilihNama(true)}>Pilih dari daftar {sebutan.toLowerCase()}</button>}
            <div className="hf-cip hf-jarak"><button type="button" role="checkbox" aria-checked={f.hamba} onClick={() => set({ hamba: !f.hamba })}>{f.hamba ? '✓ ' : ''}{HAMBA_ALLAH}</button></div>
            {f.hamba && <p className="hf-teks hf-jarak">Nama asli tidak disimpan, jadi pengurus juga tidak bisa melihatnya lagi.</p>}
          </div>
        )}
        {kategori?.saksi && <Kolom label="Dihitung bersama (boleh kosong)">{id => <input id={id} type="text" value={f.saksi} onChange={e => set({ saksi: e.target.value })} placeholder="Contoh: Pak Hasan, Pak Umar" />}</Kolom>}
        <Kolom label={f.kategori === 'LAINNYA' ? 'Keterangan' : 'Keterangan (boleh kosong)'}>{id => <input id={id} type="text" value={f.ket} onChange={e => set({ ket: e.target.value })} placeholder="Tulis keterangan" />}</Kolom>
        <FotoBukti label="Foto bukti (boleh kosong)" bukti={bukti} mengunggah={mengunggah} galat={galatUnggah} onPilih={pilihFoto} onHapus={() => pasangBukti('')} />
      </section>
      <Salah>{error}</Salah>
    </HalamanForm>
  );
}
