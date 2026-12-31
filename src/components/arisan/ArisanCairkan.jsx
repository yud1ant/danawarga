import { useState } from 'react';
import RupiahInput from '../RupiahInput';
import { fmt, todayStr } from '../../utils';
import { belumCair, namaBulan } from '../../lib/arisanView';
import { Lembar } from './ArisanParts';
import TransactionProofUpload from '../TransactionProofUpload';

// Mencairkan jatah pemenang. Nominal dibatasi saldo arisan dan sisa jatah pemenang.
export default function ArisanCairkan({ arisan, baris, saldo, keyAwal = '', onSubmit, onClose }) {
  const bisa = baris.filter(r => r.sisa > 0).sort((a, b) => Number(belumCair(b)) - Number(belumCair(a)));
  const batas = (row) => Math.min(saldo, Number(row?.sisa || 0));
  const awal = bisa.find(r => r.key === keyAwal) || bisa[0] || null;
  const [key, setKey] = useState(awal?.key || '');
  const [jumlah, setJumlah] = useState(String(batas(awal) || ''));
  const [tanggal, setTanggal] = useState(todayStr());
  const [ket, setKet] = useState('');
  const [metode, setMetode] = useState('');
  const [bukti, setBukti] = useState('');
  const [mengunggah, setMengunggah] = useState(false);
  const row = bisa.find(r => r.key === key) || awal;
  const nilai = Number(jumlah || 0);
  const salah = !row ? '' : nilai > saldo ? `Saldo arisan hanya ${fmt(saldo)}.` : nilai > row.sisa ? `Sisa jatah pemenang hanya ${fmt(row.sisa)}.` : '';
  const siap = Boolean(row && nilai > 0 && !salah && tanggal && metode && !mengunggah);

  const kirim = () => {
    if (!siap) return;
    onSubmit({
      warga_id: row.winner_id, nama: row.nama, history_id: row.history_id, jumlah: nilai, tanggal, ket: ket.trim(), metode, bukti,
      payout_due: row.due, payout_paid_before: row.paid, payout_remaining_before: row.sisa,
    });
  };

  return (
    <Lembar label="Cairkan dana arisan" onSubmit={kirim} onClose={onClose}>
      <h2>Cairkan ke pemenang</h2>
      <p className="ar-ket">{arisan.nama}, saldo arisan {fmt(saldo)}</p>
      {bisa.length > 1 ? bisa.map(r => (
        <button key={r.key} type="button" className="ar-pilih" aria-pressed={r.key === row?.key} onClick={() => { setKey(r.key); setJumlah(String(batas(r) || '')); }}>
          <span><b>{r.nama}</b><small>{r.bulan ? namaBulan(r.bulan) : 'Putaran ini'}{r.manual ? ', ditandai manual' : ''}{r.paid > 0 ? `, sudah cair ${fmt(r.paid)}` : ''}</small></span>
          <strong>{fmt(r.sisa)}</strong>
        </button>
      )) : row && (
        <p className="ar-ket">Penerima <b>{row.nama}</b>, sisa jatah {fmt(row.sisa)}.</p>
      )}
      <div className="field">
        <label className="lbl" htmlFor="ar-jumlah">Nominal yang diserahkan (Rp)</label>
        <RupiahInput id="ar-jumlah" value={jumlah} onChange={e => setJumlah(e.target.value)} placeholder="0" />
        {salah ? <p className="ar-salah" role="alert">{salah}</p>
          : row && saldo < row.sisa && <p className="ar-ket awas">Saldo belum cukup untuk jatah penuh. Sisanya bisa dicairkan setelah setoran masuk.</p>}
      </div>
      <div className="field">
        <label className="lbl" htmlFor="ar-tanggal">Tanggal cair</label>
        <input id="ar-tanggal" type="date" value={tanggal} onChange={e => setTanggal(e.target.value)} required />
      </div>
      <div className="field" role="group" aria-label="Diserahkan lewat">
        <span className="lbl">Diserahkan lewat{!metode && ' (pilih dulu)'}</span>
        <div className="dw-actions" style={{ marginTop: 4 }}>
          {[['cash', 'Tunai'], ['transfer', 'Transfer']].map(([id, nama]) => (
            <button key={id} type="button" className={`dw-btn ${metode === id ? 'main' : 'ghost'}`} aria-pressed={metode === id} onClick={() => setMetode(id)}>{nama}</button>
          ))}
        </div>
      </div>
      <div className="field">
        <label className="lbl" htmlFor="ar-ket">Keterangan (boleh kosong)</label>
        <input id="ar-ket" value={ket} onChange={e => setKet(e.target.value)} placeholder={`Pencairan arisan ${row?.nama || ''}`} />
      </div>
      <TransactionProofUpload value={bukti} onChange={setBukti} onUploadingChange={setMengunggah} folder="danawarga/arisan" />
      <div className="dw-actions">
        <button type="button" className="dw-btn ghost" onClick={onClose}>Batal</button>
        <button type="submit" className="dw-btn main" disabled={!siap}>Cairkan {nilai > 0 ? fmt(nilai) : ''}</button>
      </div>
    </Lembar>
  );
}
