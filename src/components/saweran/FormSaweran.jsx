import { useState } from 'react';
import CustomSelect from '../CustomSelect';
import RupiahInput from '../RupiahInput';
import BelumAdaRekening from '../BelumAdaRekening';
import { fmt, resolveImageUrl, todayStr } from '../../utils';
import { PESAN_METODE, metodeAwal, metodeSah } from '../../lib/kasTunai';
import { idBaru } from '../../lib/lelang';
import { KEPERLUAN, INFO_NOMINAL, bukanTitipan, cekFormSaweran } from '../../lib/saweran';
import { adaTujuanBayar } from '../../lib/tujuanBayar';
import useUnggahBukti from '../../lib/useUnggahBukti';
import './Saweran.css';

const KARTU = { padding: 16 };
const Tombol = ({ sibuk, kirim, onBatal, teks }) => (
  <div className="saw-dua">
    <button type="button" className="btn-ghost" disabled={sibuk} onClick={onBatal}>Batal</button>
    <button type="button" className="btn-primary" disabled={sibuk} onClick={kirim}>{sibuk ? 'Menyimpan…' : teks}</button>
  </div>
);
const Metode = ({ nilai, onUbah }) => (
  <div className="field">
    <span className="lbl">Uangnya tunai atau transfer?</span>
    <div className="saw-pilih" role="group" aria-label="Tunai atau transfer">
      {[['cash', 'Tunai'], ['transfer', 'Transfer']].map(([id, nama]) => <button key={id} type="button" aria-pressed={nilai === id} onClick={() => onUbah(id)}>{nama}</button>)}
    </div>
  </div>
);
const Foto = ({ unggah, label }) => (
  <div className="field">
    <span className="lbl">{label}</span>
    <label className="btn-ghost btn-block" style={{ minHeight: 48, display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', boxSizing: 'border-box' }}>
      {unggah.mengunggah ? 'Mengunggah foto…' : unggah.bukti ? 'Ganti foto' : 'Pilih foto'}
      <input type="file" accept="image/*" style={{ display: 'none' }} onChange={e => unggah.pilihFoto(e)} />
    </label>
    {unggah.galatUnggah && <div className="alert-w" role="alert" style={{ marginTop: 8, fontSize: 13 }}>{unggah.galatUnggah}</div>}
    {unggah.bukti && !unggah.mengunggah && <img className="saw-bukti" src={resolveImageUrl(unggah.bukti, 'thumb')} alt="Foto bukti" />}
  </div>
);

// Membuat atau mengubah saweran. Tidak menyentuh saldo.
export function FormSaweran({ awal, pengurus, sibuk, onSimpan, onBatal }) {
  const [id] = useState(() => awal?.id || idBaru());
  const [f, setF] = useState(() => ({ untuk: awal?.untuk || '', keperluan: awal?.keperluan || '', cerita: awal?.cerita || '', target: awal?.target ? String(awal.target) : '', batas: awal?.batas || '' }));
  const set = patch => setF(p => ({ ...p, ...patch }));
  const simpan = () => {
    const salah = cekFormSaweran(f);
    if (salah) return alert(salah);
    return onSimpan(id, { ...f, untuk: f.untuk.trim(), cerita: f.cerita.trim() });
  };
  return (
    <div className="card" style={KARTU}>
      <h2 className="saw-judul" style={{ marginBottom: 12 }}>{awal ? 'Ubah saweran' : pengurus ? 'Buat saweran' : 'Usulkan saweran'}</h2>
      <div className="field"><label className="lbl" htmlFor="saw-untuk">Untuk siapa?</label><input id="saw-untuk" type="text" maxLength={80} value={f.untuk} onChange={e => set({ untuk: e.target.value })} placeholder="Contoh: Keluarga Pak Budi" /></div>
      <div className="field"><span className="lbl">Keperluan</span>
        <div className="saw-pilih" role="group" aria-label="Keperluan" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr' }}>{KEPERLUAN.map(([k, nama]) => <button key={k} type="button" aria-pressed={f.keperluan === k} onClick={() => set({ keperluan: k })}>{nama}</button>)}</div>
      </div>
      <div className="field"><label className="lbl" htmlFor="saw-cerita">Keterangan singkat (boleh kosong)</label><textarea id="saw-cerita" rows={3} maxLength={500} value={f.cerita} onChange={e => set({ cerita: e.target.value })} placeholder="Contoh: Dirawat di rumah sakit sejak Senin" /></div>
      <div className="field"><label className="lbl" htmlFor="saw-target">Target (boleh kosong)</label><RupiahInput id="saw-target" value={f.target} onChange={e => set({ target: e.target.value })} placeholder="Rp" /></div>
      <div className="field"><label className="lbl" htmlFor="saw-batas">Sampai tanggal (boleh kosong)</label><input id="saw-batas" type="date" min={awal ? undefined : todayStr()} value={f.batas} onChange={e => set({ batas: e.target.value })} /></div>
      <p className="saw-info">Pastikan keluarganya sudah setuju ceritanya dibagikan ke semua anggota.{!pengurus && ' Nama Anda tampil sebagai inisiator. Saweran tampil ke semua anggota setelah disetujui admin atau bendahara.'}</p>
      <Tombol sibuk={sibuk} kirim={simpan} onBatal={onBatal} teks={awal || pengurus ? 'Simpan' : 'Kirim usulan'} />
    </div>
  );
}

// Anggota ikut menyumbang lewat transfer. Masuk kas setelah buktinya diterima pengurus.
export function IkutSaweran({ saweran, settings, sibuk, onSimpan, onBatal }) {
  const [id] = useState(idBaru);
  const [nominal, setNominal] = useState('');
  const [sembunyi, setSembunyi] = useState(false);
  const unggah = useUnggahBukti('danawarga/donations');
  if (!adaTujuanBayar(settings)) {
    return <div className="card" style={KARTU}><h2 className="saw-judul" style={{ marginBottom: 12 }}>Ikut saweran</h2><BelumAdaRekening /><p className="saw-ket" style={{ marginBottom: 12 }}>Sementara ini sumbangan bisa diserahkan tunai ke pengurus, nanti dicatat atas nama Anda.</p><button type="button" className="btn-ghost btn-block" style={{ minHeight: 48 }} onClick={onBatal}>Kembali</button></div>;
  }
  const kirim = () => {
    if (!(Number(nominal) > 0)) return alert('Isi dulu nominalnya.');
    if (unggah.mengunggah) return alert('Tunggu fotonya selesai diunggah.');
    if (!unggah.bukti) return alert('Pilih foto bukti transfernya.');
    return onSimpan({ id, nominal: Number(nominal), metode: 'transfer', bukti: unggah.bukti, sembunyi });
  };
  return (
    <div className="card" style={KARTU}>
      <h2 className="saw-judul">Ikut saweran untuk {saweran.untuk}</h2>
      <p className="saw-ket" style={{ margin: '4px 0 14px' }}>Seikhlasnya, boleh berapa saja.</p>
      <div className="field"><label className="lbl" htmlFor="saw-nominal">Nominal</label>
        <RupiahInput id="saw-nominal" value={nominal} onChange={e => setNominal(e.target.value)} placeholder="Rp" />
        <div className="saw-pilih" role="group" aria-label="Pilihan nominal" style={{ marginTop: 8 }}>{[20000, 50000, 100000].map(n => <button key={n} type="button" aria-pressed={Number(nominal) === n} onClick={() => setNominal(String(n))}>{fmt(n)}</button>)}</div>
      </div>
      <span className="lbl">Transfer ke</span>
      {settings?.rek_aktif && String(settings?.rek_nomor || '').trim() && <div className="saw-rek">{settings.rek_bank}<b>{settings.rek_nomor}</b>a.n. {settings.rek_nama}</div>}
      {settings?.qris_image && <img className="saw-bukti" style={{ width: 220, margin: '0 auto 12px' }} src={resolveImageUrl(settings.qris_image)} alt="QRIS komunitas" />}
      <Foto unggah={unggah} label="Foto bukti transfer" />
      <label className="saw-centang"><input type="checkbox" checked={sembunyi} onChange={e => setSembunyi(e.target.checked)} />Sembunyikan nama saya</label>
      <p className="saw-info">{INFO_NOMINAL}{sembunyi && ' Nama Anda hanya dilihat pengurus.'}</p>
      <Tombol sibuk={sibuk || unggah.mengunggah} kirim={kirim} onBatal={onBatal} teks="Kirim" />
    </div>
  );
}

// Pengurus mencatat uang yang diserahkan langsung.
export function CatatSaweran({ saweran, wargaList, sibuk, onSimpan, onBatal }) {
  const [id, setId] = useState(idBaru);
  const [nama, setNama] = useState('');
  const [nominal, setNominal] = useState('');
  const [metode, setMetode] = useState(metodeAwal);
  const [sembunyi, setSembunyi] = useState(false);
  // Nama yang sama persis dengan satu anggota ditautkan, supaya sumbangannya terlihat juga di HP anggota itu.
  const cocok = wargaList.filter(w => w.nama?.trim().toLowerCase() === nama.trim().toLowerCase());
  const anggota = cocok.length === 1 ? cocok[0] : null;
  const simpan = async () => {
    if (!nama.trim()) return alert('Isi nama penyumbangnya.');
    if (!(Number(nominal) > 0)) return alert('Isi dulu nominalnya.');
    if (!metodeSah(metode)) return alert(PESAN_METODE);
    if (!window.confirm(`Catat ${fmt(Number(nominal))} dari ${nama.trim()} untuk ${saweran.untuk}?`)) return undefined;
    if (await onSimpan({ id, nama: nama.trim(), nominal: Number(nominal), metode, sembunyi, wargaId: anggota?.id || null, orangLain: true })) {
      setId(idBaru()); setNama(''); setNominal(''); setMetode(metodeAwal()); setSembunyi(false);
    }
    return undefined;
  };
  return (
    <div className="card" style={KARTU}>
      <h2 className="saw-judul" style={{ marginBottom: 12 }}>Catat sumbangan untuk {saweran.untuk}</h2>
      <div className="field"><label className="lbl" htmlFor="saw-nama">Nama penyumbang</label>
        <input id="saw-nama" type="text" maxLength={100} list="saw-anggota" autoComplete="off" value={nama} onChange={e => setNama(e.target.value)} placeholder="Ketik nama" />
        <datalist id="saw-anggota">{wargaList.map(w => <option key={w.id} value={w.nama} />)}</datalist>
        {anggota && <p className="saw-ket" style={{ marginTop: 4, color: '#15803d' }}>Anggota terdaftar, sumbangannya terlihat juga di HP-nya.</p>}
      </div>
      <div className="field"><label className="lbl" htmlFor="saw-jumlah">Nominal</label><RupiahInput id="saw-jumlah" value={nominal} onChange={e => setNominal(e.target.value)} placeholder="Rp" /></div>
      <Metode nilai={metode} onUbah={setMetode} />
      <label className="saw-centang"><input type="checkbox" checked={sembunyi} onChange={e => setSembunyi(e.target.checked)} />Sembunyikan namanya dari anggota lain</label>
      <div className="saw-dua">
        <button type="button" className="btn-ghost" disabled={sibuk} onClick={onBatal}>Selesai mencatat</button>
        <button type="button" className="btn-primary" disabled={sibuk} onClick={simpan}>{sibuk ? 'Menyimpan…' : 'Simpan'}</button>
      </div>
    </div>
  );
}

// Uang titipan keluar: diserahkan ke keluarga, atau sisanya dipindahkan ke kas lain.
export function SerahSaweran({ saweran, funds, sibuk, onSimpan, onBatal }) {
  const [id] = useState(idBaru);
  const [f, setF] = useState(() => ({ nominal: String(saweran.sisa), penerima: '', tanggal: todayStr(), metode: metodeAwal() }));
  const [pindah, setPindah] = useState(false);
  const [kas, setKas] = useState('');
  const unggah = useUnggahBukti('danawarga/donations');
  const set = patch => setF(p => ({ ...p, ...patch }));
  const pilihan = funds.filter(x => x?.id && bukanTitipan(x) && !x.is_arisan && !x.arisan_id && !/^FUND-/.test(x.id) && !['SP', 'JASA_ADMIN', 'BUNGA'].includes(x.id) && !/^\s*arsip -/i.test(x.nama || ''));
  const simpan = () => {
    if (pindah) {
      if (!kas) return alert('Pilih kas tujuannya.');
      const nama = pilihan.find(x => x.id === kas)?.nama || 'kas itu';
      return window.confirm(`Pindahkan sisa ${fmt(saweran.sisa)} ke ${nama}?`) && onSimpan(id, { ke_kas: kas });
    }
    if (!(Number(f.nominal) > 0)) return alert('Isi dulu nominalnya.');
    if (Number(f.nominal) > Number(saweran.sisa)) return alert(`Uang titipannya tinggal ${fmt(saweran.sisa)}.`);
    if (!f.penerima.trim()) return alert('Isi siapa yang menerima uangnya.');
    if (!metodeSah(f.metode)) return alert(PESAN_METODE);
    if (unggah.mengunggah) return alert('Tunggu fotonya selesai diunggah.');
    return window.confirm(`Catat ${fmt(Number(f.nominal))} sudah diserahkan ke ${f.penerima.trim()}?`) && onSimpan(id, { ...f, penerima: f.penerima.trim(), nominal: Number(f.nominal), bukti: unggah.bukti });
  };
  return (
    <div className="card" style={KARTU}>
      <h2 className="saw-judul">Uang saweran untuk {saweran.untuk}</h2>
      <p className="saw-ket" style={{ margin: '4px 0 14px' }}>Uang titipan yang belum diserahkan: <b>{fmt(saweran.sisa)}</b></p>
      <div className="saw-pilih" role="group" aria-label="Uangnya ke mana" style={{ marginBottom: 14 }}>
        <button type="button" aria-pressed={!pindah} onClick={() => setPindah(false)}>Serahkan</button>
        <button type="button" aria-pressed={pindah} onClick={() => setPindah(true)}>Pindahkan sisanya ke kas lain</button>
      </div>
      {pindah ? (
        <>
          <CustomSelect label="Ke kas mana?" placeholder="Pilih kas" options={pilihan.map(x => ({ id: x.id, nama: x.nama }))} value={kas} onChange={setKas} />
          <p className="saw-info">Seluruh sisa {fmt(saweran.sisa)} dipindahkan, dan tercatat terbuka di halaman saweran ini.</p>
        </>
      ) : (
        <>
          <div className="field"><label className="lbl" htmlFor="saw-serah">Nominal yang diserahkan</label><RupiahInput id="saw-serah" value={f.nominal} onChange={e => set({ nominal: e.target.value })} /></div>
          <div className="field"><label className="lbl" htmlFor="saw-terima">Diterima oleh</label><input id="saw-terima" type="text" maxLength={80} value={f.penerima} onChange={e => set({ penerima: e.target.value })} placeholder="Contoh: Bu Budi" /></div>
          <div className="field"><label className="lbl" htmlFor="saw-tgl">Tanggal</label><input id="saw-tgl" type="date" max={todayStr()} value={f.tanggal} onChange={e => set({ tanggal: e.target.value })} /></div>
          <Metode nilai={f.metode} onUbah={metode => set({ metode })} />
          <Foto unggah={unggah} label="Foto penyerahan (boleh kosong, terlihat semua anggota)" />
        </>
      )}
      <Tombol sibuk={sibuk} kirim={simpan} onBatal={onBatal} teks={pindah ? 'Pindahkan' : 'Catat'} />
    </div>
  );
}
