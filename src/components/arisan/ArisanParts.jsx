import { useState } from 'react';
import { createPortal } from 'react-dom';
import RupiahInput from '../RupiahInput';
import { STATUS_ARISAN, bulanMulaiArisan, geserBulan, mulaiArisan, namaBulan } from '../../lib/arisanView';
import KembaliTutupForm from '../KembaliTutupForm';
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

export function Lembar({ label, onSubmit, onClose, children }) {
  return createPortal(
    <div className="ar-lembar dw-lembar" role="dialog" aria-modal="true" aria-label={label}>
      <KembaliTutupForm onTutup={onClose} />
      <form onSubmit={e => { e.preventDefault(); onSubmit(); }}>{children}</form>
    </div>,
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
  return (
    <Lembar label={awal ? 'Edit grup arisan' : 'Buat grup arisan'} onSubmit={simpan} onClose={onClose}>
      <h2>{awal ? 'Edit grup arisan' : 'Buat grup arisan'}</h2>
      <div className="field">
        <label className="lbl" htmlFor="ar-nama">Nama grup</label>
        <input id="ar-nama" value={f.nama} onChange={isi('nama')} placeholder="Misal: Arisan Ibu-Ibu RT 01" required />
      </div>
      <div className="field">
        <label className="lbl" htmlFor="ar-nominal">Setoran per slot/nama setiap bulan (Rp)</label>
        <RupiahInput id="ar-nominal" value={f.nominal} onChange={isi('nominal')} placeholder="50.000" required />
        {nominalBerubah && <p className="ar-salah">Sudah ada setoran di grup ini. Bila nominal diubah, bulan yang sudah lunas bisa kembali terhitung kurang.</p>}
      </div>
      <div className="field">
        <label className="lbl" htmlFor="ar-tgl">Tanggal kocokan setiap bulan (1-31)</label>
        <input id="ar-tgl" type="number" inputMode="numeric" min="1" max="31" value={f.tgl_kocok} onChange={isi('tgl_kocok')} required />
      </div>
      {jumlah > 0 && (
        <div className="field">
          <label className="lbl" htmlFor="ar-orang">Jumlah orang yang ikut</label>
          <input id="ar-orang" type="number" inputMode="numeric" min="2" value={f.orang} onChange={isi('orang')} />
          <p className="ar-ket">Peserta tidak bisa lebih dari ini. Kosongkan bila tidak mau dibatasi.</p>
        </div>
      )}
      {tanyaMulai && (
        <div className="field">
          <label className="lbl" htmlFor="ar-mulai">{berjalan ? 'Kocokan berikutnya bulan apa?' : 'Setoran mulai bulan'}</label>
          <select id="ar-mulai" value={f.mulai} onChange={isi('mulai')} style={{ width: '100%', minHeight: 46, fontSize: 16 }}>
            {!f.mulai && <option value="">Ikut bulan mulai iuran</option>}
            {pilihanMulai.map(b => <option key={b} value={b}>{namaBulan(b)}</option>)}
          </select>
          <p className="ar-ket">{berjalan ? 'Setoran dicatat di aplikasi mulai bulan ini. Bulan sebelumnya tidak ditagih.' : 'Bulan sebelumnya tidak ditagih.'}</p>
        </div>
      )}
      <div className="field">
        <label className="lbl" htmlFor="ar-menang">Jumlah pemenang setiap kocokan</label>
        <input id="ar-menang" type="number" inputMode="numeric" min="1" value={f.winners_per_draw} onChange={isi('winners_per_draw')} required />
        <p className="ar-ket">Isi 2 bila setiap bulan ada dua pemenang. Uang terkumpul dibagi rata.</p>
      </div>
      <div className="dw-actions">
        <button type="button" className="dw-btn ghost" onClick={onClose}>Batal</button>
        <button type="submit" className="dw-btn main">{awal ? 'Simpan' : 'Buat grup'}</button>
      </div>
    </Lembar>
  );
}
