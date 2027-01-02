import { useState } from 'react';
import useAppStore from '../../store/appStore';
import { PESAN_METODE, metodeAwal, metodeSah } from '../../lib/kasTunai';
import { fmt, todayStr } from '../../utils';
import useUnggahBukti from '../../lib/useUnggahBukti';
import HalamanForm, { FotoBukti, Kolom, Pilihan, Salah } from '../HalamanForm';
import KembaliTutup from '../KembaliTutup';
import PilihWarga from '../PilihWarga';
import RupiahInput from '../RupiahInput';

// Sumbangan, hibah, sewa, atau penerimaan lain yang bukan iuran.
export default function PemasukanLainForm({ wargaList = [], onSubmit }) {
  const [f, setF] = useState(() => ({ jenisPenerimaan: '', jumlah: '', ket: '', tgl: todayStr(), warga_id: '', nama_pemberi: '', metode: metodeAwal(useAppStore.getState().settings) }));
  const [pilihWarga, setPilihWarga] = useState(false);
  const [error, setError] = useState('');
  const { bukti, mengunggah, galatUnggah, pilihFoto, pasangBukti } = useUnggahBukti('danawarga/lain-lain');
  const isi = patch => { setError(''); setF(p => ({ ...p, ...patch })); };
  const jumlah = Number(f.jumlah) || 0;
  const lengkap = Boolean(f.jenisPenerimaan && f.ket.trim() && jumlah > 0 && f.tgl && metodeSah(f.metode));

  const simpan = () => {
    if (mengunggah) return;
    if (!metodeSah(f.metode)) return setError(PESAN_METODE);
    if (!lengkap) return setError('Lengkapi dulu isiannya.');
    onSubmit({ ...f, bukti: bukti?.url || '', ket: f.ket + (f.nama_pemberi ? ' - dari: ' + f.nama_pemberi : '') });
  };

  if (pilihWarga) return (
    <div className="hf-bungkus">
      <KembaliTutup onTutup={() => setPilihWarga(false)} />
      <PilihWarga
        judul="Dari siapa?" daftar={wargaList.filter(w => w.aktif !== false).map(w => ({ id: w.id, nama: w.nama, alamat: w.alamat, ket: w.alamat }))}
        onPilih={id => { isi({ warga_id: id, nama_pemberi: wargaList.find(w => w.id === id)?.nama || '' }); setPilihWarga(false); }}
      />
    </div>
  );

  return (
    <HalamanForm
      judul="Pemasukan lain" ket="Sumbangan, hibah, sewa, dan lainnya"
      kaki={<>
        <div><small>Uang masuk</small><b>{fmt(jumlah)}</b></div>
        <button type="button" className="hd-buat" disabled={!lengkap || mengunggah} onClick={simpan}>{mengunggah ? 'Menunggu foto...' : lengkap ? 'Simpan' : 'Lengkapi data'}</button>
      </>}
    >
      <section className="hf-kartu">
        <Pilihan label="Jenis penerimaan" nilai={f.jenisPenerimaan} daftar={[['DONASI', 'Donasi'], ['UMUM', 'Umum']]} onPilih={v => isi({ jenisPenerimaan: v })} />
        <Kolom label="Jumlah">{id => <RupiahInput id={id} className="hf-besar" value={f.jumlah} onChange={e => isi({ jumlah: e.target.value })} placeholder="0" />}</Kolom>
        <Kolom label="Keterangan">{id => <input id={id} type="text" autoComplete="off" value={f.ket} onChange={e => isi({ ket: e.target.value })} placeholder="Contoh: sewa tenda" />}</Kolom>
      </section>
      <section className="hf-kartu">
        <Pilihan label="Diterima lewat" nilai={f.metode} daftar={[['cash', 'Tunai'], ['transfer', 'Transfer']]} onPilih={v => isi({ metode: v })} />
        <Kolom label="Tanggal">{id => <input id={id} type="date" value={f.tgl} onChange={e => isi({ tgl: e.target.value })} />}</Kolom>
      </section>
      <section className="hf-kartu">
        <div>
          <Kolom label="Dari siapa? (boleh kosong)">{id => <input id={id} type="text" autoComplete="off" value={f.nama_pemberi} onChange={e => isi({ nama_pemberi: e.target.value, warga_id: '' })} placeholder="Ketik nama" />}</Kolom>
          {wargaList.length > 0 && <button type="button" className="hf-taut" onClick={() => setPilihWarga(true)}>Pilih dari daftar warga</button>}
        </div>
        <FotoBukti label="Foto bukti (boleh kosong)" bukti={bukti} mengunggah={mengunggah} galat={galatUnggah} onPilih={pilihFoto} onHapus={() => pasangBukti('')} />
      </section>
      <Salah>{error}</Salah>
    </HalamanForm>
  );
}
