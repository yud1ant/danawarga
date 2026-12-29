import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import ArisanBottle from '../ArisanBottle';
import RodaPutar from './RodaPutar';
import { copyText } from '../../lib/inviteLink';
import { MAKS_NAMA, acakIndeks, bacaNama, labelNama, muatKocok, pesanMenang, simpanKocok, sisaNama } from '../../lib/kocokGratis';
import './KocokArisanGratis.css';

const TAUTAN = 'https://danawarga.id/aplikasi-kocok-arisan-online/';
const CONTOH = ['Bu Ani', 'Bu Budi', 'Bu Citra', 'Bu Dewi', 'Bu Endah', 'Bu Fitri', 'Bu Gina', 'Bu Hesti'].join('\n');

// Alat kocok arisan untuk umum: tanpa login, nama hanya tersimpan di HP ini, tidak ada data yang dikirim.
export default function KocokArisanGratis() {
  const [awal] = useState(muatKocok);
  const [teks, setTeks] = useState(awal.teks);
  const [menang, setMenang] = useState(awal.menang);
  const [cara, setCara] = useState(awal.cara);
  const [putaran, setPutaran] = useState(null); // { no, pemenang, susunan, berhenti }
  const [pesan, setPesan] = useState('');
  const [yakinHapus, setYakinHapus] = useState(false);
  const panggung = useRef(null);
  const nomor = useRef(0);

  useEffect(() => { simpanKocok({ teks, menang, cara }); }, [teks, menang, cara]);

  const peserta = bacaNama(teks);
  const kebanyakan = peserta.length > MAKS_NAMA;
  const sisa = sisaNama(peserta, menang);
  const berputar = !!putaran && !putaran.berhenti;
  const bolehKocok = !berputar && !kebanyakan && peserta.length >= 2 && sisa.length > 0;
  // Selama dan sesudah berputar, susunan nama dikunci supaya jarum tetap menunjuk pemenangnya.
  const tampil = (putaran?.susunan || sisa).slice(0, MAKS_NAMA);
  const semuaMenang = peserta.length > 0 && sisa.length === 0;

  const kocok = () => {
    if (!bolehKocok) return;
    nomor.current += 1;
    setPesan('');
    setPutaran({ no: nomor.current, pemenang: sisa[acakIndeks(sisa.length)], susunan: sisa, berhenti: false });
    panggung.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };
  const berhenti = () => {
    const p = putaran.pemenang;
    setPutaran(q => ({ ...q, berhenti: true }));
    setMenang(m => (m.some(x => x.id === p.id) ? m : [...m, {
      id: p.id, label: labelNama(p), tanggal: new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' }),
    }]));
  };
  const batalkan = id => { setMenang(m => m.filter(x => x.id !== id)); if (putaran?.pemenang.id === id) setPutaran(null); };
  const salin = async () => setPesan(await copyText(pesanMenang(menang, TAUTAN)) ? 'Hasil disalin. Tempel di grup WhatsApp.' : 'Belum tersalin. Coba tombol Kirim ke WhatsApp.');
  const hapusSemua = () => { setTeks(''); setMenang([]); setPutaran(null); setYakinHapus(false); setPesan(''); };

  return (
    <section className="ka-alat" id="kocok" aria-labelledby="ka-judul">
      <h2 id="ka-judul">Kocok arisan di sini</h2>
      <div className="ka-isi">
        <div className="ka-kiri">
          <div className="ka-cara" role="group" aria-label="Cara mengocok">
            {[['botol', 'Botol'], ['roda', 'Roda putar']].map(([id, nama]) => (
              <button key={id} type="button" aria-pressed={cara === id} disabled={berputar} onClick={() => { setCara(id); setPutaran(null); }}>{nama}</button>
            ))}
          </div>
          <label className="ka-label" htmlFor="ka-nama">Nama peserta, satu baris satu nama</label>
          <textarea id="ka-nama" rows={7} value={teks} disabled={berputar} placeholder={'Bu Ani\nBu Budi\nBu Citra'} onChange={e => { setTeks(e.target.value); setPutaran(null); }} aria-describedby="ka-ket" />
          <p id="ka-ket" className="ka-ket">
            {kebanyakan ? `Maksimal ${MAKS_NAMA} nama. Sekarang ada ${peserta.length}.`
              : peserta.length === 0 ? 'Bisa ditempel langsung dari daftar di WhatsApp.'
                : peserta.length === 1 ? 'Isi minimal 2 nama.'
                  : `${peserta.length} nama${menang.length ? `, ${sisa.length} belum menang` : ''}. Punya dua slot? Tulis namanya dua kali.`}
          </p>
          {!teks && <button type="button" className="ka-tombol polos" onClick={() => setTeks(CONTOH)}>Isi dengan contoh</button>}
        </div>

        <div className={`ka-panggung${tampil.length > 36 ? ' rapat' : ''}`} ref={panggung}>
          {tampil.length === 0 ? (
            <p className="ka-kosong">{semuaMenang ? 'Semua peserta sudah pernah menang.' : 'Isi nama peserta dulu, nanti muncul di sini.'}</p>
          ) : cara === 'roda' ? (
            <RodaPutar key={putaran?.no || 'diam'} peserta={tampil.map(p => ({ id: p.id, label: labelNama(p) }))} pemenang={putaran?.pemenang.id} onSelesai={berhenti} />
          ) : (
            <ArisanBottle key={putaran?.no || 'diam'} participants={tampil.map(p => ({ id: p.id, name: p.nama, slotNo: p.slot, totalSlots: p.totalSlot }))} targetWinnerId={putaran?.pemenang.id} onFinish={berhenti} />
          )}
          <p className={`ka-hasil${cara === 'botol' && !(putaran?.pemenang.totalSlot > 1) ? ' ka-dibaca' : ''}`} aria-live="polite">
            {putaran?.berhenti ? <>Pemenang: <strong>{labelNama(putaran.pemenang)}</strong></> : berputar && cara === 'roda' ? 'Roda sedang berputar...' : ''}
          </p>
          {semuaMenang && !berputar ? (
            <button type="button" className="ka-tombol utama" onClick={() => { setMenang([]); setPutaran(null); }}>Mulai putaran baru</button>
          ) : (
            <button type="button" className="ka-tombol utama" disabled={!bolehKocok} onClick={kocok}>{berputar ? 'Tunggu berhenti...' : menang.length ? 'Kocok berikutnya' : 'Kocok sekarang'}</button>
          )}
          {putaran?.berhenti && (
            <button type="button" className="ka-tombol polos" onClick={() => batalkan(putaran.pemenang.id)}>Tidak hadir? Batalkan</button>
          )}
        </div>
      </div>

      {menang.length > 0 && !berputar && (
        <div className="ka-menang">
          <h3>Sudah menang ({menang.length})</h3>
          <ol>
            {menang.map(m => (
              <li key={m.id}><span><strong>{m.label}</strong> <small>{m.tanggal}</small></span>
                <button type="button" aria-label={`Batalkan kemenangan ${m.label}`} onClick={() => batalkan(m.id)}>Batalkan</button></li>
            ))}
          </ol>
          <div className="ka-baris">
            <a className="ka-tombol wa" href={`https://wa.me/?text=${encodeURIComponent(pesanMenang(menang, TAUTAN))}`} target="_blank" rel="noopener noreferrer">Kirim ke WhatsApp</a>
            <button type="button" className="ka-tombol polos" onClick={salin}>Salin hasil</button>
          </div>
          <p className="ka-ajakan">Setoran, giliran, dan pencairan arisan juga bisa tercatat rapi. <Link to="/aplikasi-arisan-gratis/">Lihat aplikasi arisan gratis</Link></p>
        </div>
      )}
      <p className="ka-pesan" role="status">{pesan}</p>
      <div className="ka-kaki">
        {(teks || menang.length > 0) && !berputar && (yakinHapus
          ? <span className="ka-baris"><button type="button" className="ka-tautan" onClick={hapusSemua}>Ya, hapus semua</button><button type="button" className="ka-tautan" onClick={() => setYakinHapus(false)}>Batal</button></span>
          : <button type="button" className="ka-tautan" onClick={() => setYakinHapus(true)}>Hapus nama dan hasil</button>)}
      </div>
    </section>
  );
}
