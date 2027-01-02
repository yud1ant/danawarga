import { useState } from 'react';
import { createPortal } from 'react-dom';
import RupiahInput from '../RupiahInput';
import { STATUS_ARISAN, bulanMulaiArisan, geserBulan, mulaiArisan, namaBulan } from '../../lib/arisanView';
import KembaliTutupForm from '../KembaliTutupForm';
import HalamanForm, { Kolom } from '../HalamanForm';
import './FormArisan.css';
import { todayStr } from '../../utils';

export function PilStatus({ status }) {
  return <span className={`ar-pil ${status === 'ACTIVE' ? 'ok' : status === 'RECRUITING' ? 'info' : ''}`}>{STATUS_ARISAN[status] || 'Berjalan'}</span>;
}

export function PilihBulan({ month, bulanIni, onChange }) {
  return (
    <div className="ar-bulan">
      <button type="button" aria-label="Bulan sebelumnya" onClick={() => onChange(geserBulan(month, -1))}>‹</button>
      <div aria-live="polite">
        {namaBulan(month)}
        {month !== bulanIni && <button type="button" onClick={() => onChange(bulanIni)}>Ke bulan ini</button>}
      </div>
      <button type="button" aria-label="Bulan berikutnya" onClick={() => onChange(geserBulan(month, 1))}>›</button>
    </div>
  );
}

export function RiwayatPemenang({ grup, wargaId = '' }) {
  const [semua, setSemua] = useState(false);
  const tampil = semua ? grup : grup.slice(0, 3);
  return (
    <section className="ar-card">
      <h2>Pemenang putaran ini</h2>
      {grup.length === 0 && <p className="ar-ket">Belum ada kocokan pada putaran ini.</p>}
      {tampil.map(g => (
        <div key={g.key} className="ar-grup">
          <p>{g.judul}</p>
          <ol>
            {g.items.map((item, i) => (
              <li key={item.id}><i>{i + 1}</i><span>{item.nama}{wargaId && item.winner_id === wargaId ? ' (Anda)' : ''}</span></li>
            ))}
          </ol>
        </div>
      ))}
      {grup.length > 3 && (
        <button type="button" className="dw-btn ghost ar-full" onClick={() => setSemua(v => !v)}>
          {semua ? 'Ringkas lagi' : `Lihat ${grup.length - 3} kocokan sebelumnya`}
        </button>
      )}
    </section>
  );
}

// Form satu layar penuh yang dibuka langsung dari halaman atau dari atas modal.
export function Lembar({ judul, ket, kaki, sibuk = false, onSubmit, onClose, children }) {
  return createPortal(
    <form className="hf-latar hf-atas" data-sibuk={sibuk} onSubmit={e => { e.preventDefault(); onSubmit(); }}>
      <KembaliTutupForm onTutup={onClose} hitungKlik />
      <HalamanForm judul={judul} ket={ket} kaki={kaki}>{children}</HalamanForm>
    </form>,
    document.body,
  );
}

// berjalan: putarannya sudah jalan di buku lama, jadi yang ditanya bulan kocokan berikutnya.
export function FormGrup({ awal = null, jumlah = 0, adaSetoran = false, berjalan = false, onSimpan, onClose }) {
  const bulanIni = todayStr().slice(0, 7);
  const mulaiAwal = awal ? bulanMulaiArisan(awal) : '';
  const tanyaMulai = !awal || Number(awal.current_round || 1) === 1;
  const pilihanMulai = [...new Set([mulaiAwal, ...Array.from({ length: 15 }, (_, i) => geserBulan(bulanIni, i - 12))])].filter(Boolean).sort();
  const [f, setF] = useState({
    nama: awal?.nama || '',
    nominal: awal?.nominal ? String(awal.nominal) : '',
    tgl_kocok: awal?.tgl_kocok ? String(awal.tgl_kocok) : '1',
    winners_per_draw: String(awal?.winners_per_draw || 1),
    mulai: awal ? mulaiAwal : bulanIni,
    orang: jumlah ? String(jumlah) : '',
  });
  const isi = (k) => (e) => setF(p => ({ ...p, [k]: e.target.value }));
  const nominalBerubah = adaSetoran && Number(f.nominal) !== Number(awal?.nominal || 0);
  const simpan = () => {
    const nama = f.nama.trim();
    if (!nama || !(Number(f.nominal) > 0)) return;
    onSimpan({
      nama,
      nominal: Number(f.nominal),
      tgl_kocok: f.tgl_kocok,
      winners_per_draw: Math.max(1, Math.floor(Number(f.winners_per_draw) || 1)),
      // Hanya arisan yang jumlahnya pernah dikunci. Dikosongkan = tidak dikunci lagi.
      ...(jumlah && Number(f.orang) !== jumlah ? { jumlah_peserta: Math.max(0, Math.floor(Number(f.orang) || 0)) } : {}),
      ...(tanyaMulai && f.mulai && f.mulai !== mulaiAwal ? { round_started_at: mulaiArisan(f.mulai) } : {}),
    });
  };
  const tgl = Math.floor(Number(f.tgl_kocok));
  const orangSalah = jumlah > 0 && f.orang !== '' && Number(f.orang) < 2;
  const siap = Boolean(f.nama.trim() && Number(f.nominal) > 0 && tgl >= 1 && tgl <= 31 && Number(f.winners_per_draw) >= 1 && !orangSalah);
  return (
    <Lembar
      judul={awal ? 'Edit grup arisan' : 'Buat grup arisan'} ket={awal ? awal.nama : 'Bisa diubah lagi nanti'} onSubmit={() => { if (siap) simpan(); }} onClose={onClose}
      kaki={<button type="submit" className="hd-buat" disabled={!siap}>{!siap ? 'Lengkapi data' : awal ? 'Simpan perubahan' : 'Buat grup'}</button>}
    >
      <section className="hf-kartu">
        <Kolom label="Nama arisan">{id => <input id={id} type="text" autoComplete="off" value={f.nama} onChange={isi('nama')} placeholder="Contoh: Arisan PKK Melati" />}</Kolom>
        <div>
          <Kolom label="Setoran tiap bulan" ket="Per slot. Yang ikut 2 slot setor dua kali lipat.">{id => <RupiahInput id={id} className="hf-besar" value={f.nominal} onChange={isi('nominal')} placeholder="50.000" />}</Kolom>
          {nominalBerubah && <p className="hf-ingat fa-atas">Sudah ada setoran di grup ini. Bila nominal diubah, bulan yang sudah lunas bisa kembali terhitung kurang.</p>}
        </div>
        {jumlah > 0 && <Kolom label="Jumlah orang yang ikut" ket="Peserta tidak bisa lebih dari ini. Kosongkan kalau tidak mau dibatasi." salah={orangSalah ? 'Paling sedikit 2 orang.' : ''}>{id => <input id={id} type="number" inputMode="numeric" min="2" value={f.orang} onChange={isi('orang')} />}</Kolom>}
      </section>
      <section className="hf-kartu">
        <Kolom label="Dikocok setiap tanggal" salah={f.tgl_kocok !== '' && !(tgl >= 1 && tgl <= 31) ? 'Isi tanggal 1 sampai 31.' : ''}>{id => <input id={id} type="number" inputMode="numeric" min="1" max="31" value={f.tgl_kocok} onChange={isi('tgl_kocok')} />}</Kolom>
        <Kolom label="Pemenang sekali kocok" ket="Isi 2 kalau tiap bulan ada dua pemenang. Uang terkumpul dibagi rata.">{id => <input id={id} type="number" inputMode="numeric" min="1" value={f.winners_per_draw} onChange={isi('winners_per_draw')} />}</Kolom>
        {tanyaMulai && (
          <Kolom label={berjalan ? 'Kocokan berikutnya bulan apa?' : 'Setoran mulai bulan'} ket="Bulan sebelumnya tidak ditagih.">{id => (
            <select id={id} value={f.mulai} onChange={isi('mulai')}>
              {!f.mulai && <option value="">Ikut bulan mulai iuran</option>}
              {pilihanMulai.map(b => <option key={b} value={b}>{namaBulan(b)}</option>)}
            </select>
          )}</Kolom>
        )}
      </section>
    </Lembar>
  );
}
