import { useState } from 'react';
import { STATUS_PESERTA } from '../../lib/arisanView';
import { fmt, fmtDate, getArisanParticipantSlots, getArisanWinCount } from '../../utils';
import { Panah } from '../HalamanDaftar';
import HalamanForm, { Angka } from '../HalamanForm';
import KembaliTutup from '../KembaliTutup';
import KembaliTutupForm from '../KembaliTutupForm';
import { KotakCari } from '../DaftarWargaParts';
import PilihWarga from '../PilihWarga';
import '../../pages/DaftarWarga.css';
import './FormArisan.css';

const urut = (a, b) => String(a.nama || '').localeCompare(String(b.nama || ''), 'id-ID');

// Daftar peserta satu grup. Semua tindakan ada di halaman orangnya.
export default function PesertaArisan({ arisan, wargaList = [], addParticipant, setArisans, markArisanWinner, unmarkArisanWinner }) {
  const [buka, setBuka] = useState(''); // '' = daftar, 'tambah' = pilih warga, selain itu id warga
  const [cari, setCari] = useState('');
  if (!arisan) return <HalamanForm judul="Peserta arisan"><div className="hd-kartu hd-kosong">Arisannya tidak ditemukan.</div></HalamanForm>;

  const putaran = Math.max(1, Number(arisan.current_round || 1) || 1);
  const riwayat = new Map((arisan.history || []).filter(h => Number(h.round_no || 1) === putaran).map(h => [h.winner_id, h]));
  const peserta = (arisan.participants || []).map(p => ({
    ...p, nama: wargaList.find(w => w.id === p.warga_id)?.nama || 'Warga',
    slot: getArisanParticipantSlots(p), dapat: getArisanWinCount(arisan, p.warga_id, putaran),
    tanggal: String(riwayat.get(p.warga_id)?.date || '').slice(0, 10),
  })).sort(urut);

  if (buka === 'tambah') {
    const ada = new Set(peserta.map(p => p.warga_id));
    return (
      <div className="hf-bungkus">
        <KembaliTutup onTutup={() => setBuka('')} />
        <PilihWarga
          judul="Tambah peserta" ket={arisan.nama} catatan="Tekan nama untuk menambahkan. Bisa beberapa orang, lalu kembali." kosong="Semua warga sudah masuk."
          daftar={wargaList.filter(w => !ada.has(w.id) && w.aktif !== false).sort(urut).map(w => ({ id: w.id, nama: w.nama, alamat: `${w.alamat || ''} ${w.hp || ''}`, ket: w.alamat }))}
          onPilih={id => addParticipant(arisan.id, id)}
        />
      </div>
    );
  }
  const orang = peserta.find(p => p.warga_id === buka);
  if (orang) return (
    <SatuPeserta
      key={`${orang.warga_id}-${orang.slot}`} p={orang} arisan={arisan} onKembali={() => setBuka('')}
      onSlot={slots => setArisans(list => list.map(a => (a.id === arisan.id ? {
        ...a, participants: (a.participants || []).map(pt => (pt.warga_id === orang.warga_id ? { ...pt, slots } : pt)), updated_at: new Date().toISOString(),
      } : a)))}
      onIkutkan={() => addParticipant(arisan.id, orang.warga_id)}
      onTandai={() => markArisanWinner?.(arisan.id, orang.warga_id, { source: 'manual_offline', note: 'Riwayat offline sebelum aplikasi' })}
      onBatal={() => unmarkArisanWinner?.(arisan.id, orang.warga_id)}
      onKeluarkan={() => { setArisans(list => list.map(a => (a.id === arisan.id ? { ...a, participants: a.participants.filter(pt => pt.warga_id !== orang.warga_id) } : a))); setBuka(''); }}
    />
  );

  const ikut = peserta.filter(p => p.status === 'ACCEPTED');
  const kata = cari.trim().toLowerCase();
  const tampil = peserta.filter(p => p.nama.toLowerCase().includes(kata));
  const ket = p => (p.status !== 'ACCEPTED' ? (p.status === 'INVITED' ? 'Belum menjawab undangan' : STATUS_PESERTA[p.status] || p.status)
    : [p.dapat > 0 ? `Sudah dapat${p.slot > 1 ? ` ${p.dapat} dari ${p.slot}` : ''}` : 'Belum dapat', p.dapat > 0 && p.tanggal ? fmtDate(p.tanggal) : '', p.slot > 1 && !p.dapat ? `${p.slot} slot` : ''].filter(Boolean).join(', '));
  return (
    <HalamanForm judul="Peserta arisan" ket={`${arisan.nama}, putaran ${putaran}`}>
      <button type="button" className="hd-garis" onClick={() => setBuka('tambah')}>+ Tambah peserta</button>
      {peserta.length > 8 && <KotakCari value={cari} onChange={setCari} placeholder="Cari nama" />}
      {tampil.length > 0
        ? <ul className="hd-kartu hd-daftar">{tampil.map(p => (
          <li key={p.warga_id}><button type="button" className="hd-baris" onClick={() => setBuka(p.warga_id)}>
            <span className="hd-isi"><b>{p.nama}</b><small className={p.status === 'ACCEPTED' && p.dapat > 0 ? 'hf-beres' : undefined}>{ket(p)}</small></span><Panah />
          </button></li>
        ))}</ul>
        : <div className="hd-kartu hd-kosong">{peserta.length ? 'Nama itu tidak ditemukan.' : 'Belum ada peserta.'}</div>}
      {ikut.length > 0 && <p className="hf-teks">{ikut.length} peserta, {ikut.reduce((n, p) => n + p.slot, 0)} slot. {ikut.reduce((n, p) => n + p.dapat, 0)} sudah dapat.</p>}
    </HalamanForm>
  );
}

// Slot baru disimpan lewat tombol di bawah, supaya tiap tekanan plus minus tidak langsung mengubah tagihan.
function SatuPeserta({ p, arisan, onKembali, onSlot, onIkutkan, onTandai, onBatal, onKeluarkan }) {
  const [slot, setSlot] = useState(p.slot);
  const berubah = slot !== p.slot;
  const ikut = p.status === 'ACCEPTED';
  const minimal = Math.max(1, p.dapat);
  const jalankan = (kerja, gagal) => { const h = kerja(); if (h && !h.success) alert(h.msg || gagal); };
  return (
    <div className="hf-bungkus">
      <KembaliTutupForm onTutup={onKembali} terisi={berubah} />
      <HalamanForm
        judul={p.nama} ket={arisan.nama}
        kaki={berubah ? <button type="button" className="hd-buat" onClick={() => onSlot(slot)}>Simpan {slot} slot</button>
          : !ikut && p.status === 'INVITED' ? <button type="button" className="hd-buat" onClick={onIkutkan}>Langsung ikutkan</button> : null}
      >
        {!ikut && <p className="hf-ingat">{p.status === 'INVITED' ? 'Belum menjawab undangan. Kalau orangnya sudah setuju, Anda bisa langsung mengikutkannya.' : `Status: ${STATUS_PESERTA[p.status] || p.status}.`}</p>}
        {ikut && <>
          <section className="hf-kartu">
            <div className="hf-kolom" role="group" aria-label="Jumlah slot">
              <span className="hf-label">Ikut berapa slot?</span>
              <div className="fa-slot">
                <button type="button" aria-label="Kurangi slot" disabled={slot <= minimal} onClick={() => setSlot(n => n - 1)}>−</button>
                <b aria-live="polite">{slot} slot</b>
                <button type="button" aria-label="Tambah slot" onClick={() => setSlot(n => n + 1)}>+</button>
              </div>
              <small>Setoran {fmt(slot * (Number(arisan.nominal) || 0))} tiap bulan.</small>
            </div>
          </section>
          <section className="hf-kartu">
            <Angka baris={[['Sudah dapat', p.slot > 1 ? `${p.dapat} dari ${p.slot} kali` : p.dapat ? 'Sudah' : 'Belum'], p.dapat > 0 && p.tanggal && ['Terakhir dapat', fmtDate(p.tanggal)]]} />
            {p.dapat < p.slot && <div className="hf-kolom">
              <button type="button" className="hd-garis hf-lebar" disabled={berubah} onClick={() => jalankan(onTandai, 'Belum berhasil ditandai.')}>Tandai sudah dapat</button>
              <small>Untuk giliran yang terjadi sebelum memakai aplikasi.</small>
            </div>}
            {p.dapat > 0 && <button type="button" className="hd-garis" disabled={berubah} onClick={() => { if (confirm('Batalkan status sudah dapat untuk peserta ini? Ia akan ikut dikocok lagi. Uang yang sudah dicairkan tidak ikut dibatalkan.')) jalankan(onBatal, 'Belum berhasil dibatalkan.'); }}>Batalkan sudah dapat</button>}
          </section>
        </>}
        <button type="button" className="fa-keluar" onClick={() => {
          if (confirm(p.dapat > 0
            ? 'Peserta ini SUDAH DAPAT giliran pada putaran ini. Bila dikeluarkan, uang terkumpul dan jatah pemenang berikutnya berkurang. Tetap keluarkan?'
            : 'Keluarkan warga ini dari grup arisan?')) onKeluarkan();
        }}>Keluarkan dari arisan</button>
      </HalamanForm>
    </div>
  );
}
