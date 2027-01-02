import { useState } from 'react';
import RupiahInput from '../RupiahInput';
import { fmt, todayStr } from '../../utils';
import { belumCair, namaBulan } from '../../lib/arisanView';
import { Lembar } from './ArisanParts';
import useUnggahBukti from '../../lib/useUnggahBukti';
import { FotoBukti, Kolom, Pilihan } from '../HalamanForm';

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
  const { bukti, mengunggah, galatUnggah, pilihFoto, pasangBukti } = useUnggahBukti('danawarga/arisan');
  const [sibuk, setSibuk] = useState(false);
  const row = bisa.find(r => r.key === key) || awal;
  const nilai = Number(jumlah || 0);
  const salah = !row ? '' : nilai > saldo ? `Saldo arisan hanya ${fmt(saldo)}.` : nilai > row.sisa ? `Sisa jatah pemenang hanya ${fmt(row.sisa)}.` : '';
  const siap = Boolean(row && nilai > 0 && !salah && tanggal && metode && !mengunggah && !sibuk);

  const kirim = async () => {
    if (!siap) return;
    setSibuk(true);
    try {
      await onSubmit({
        warga_id: row.winner_id, nama: row.nama, history_id: row.history_id, jumlah: nilai, tanggal, ket: ket.trim(), metode, bukti: bukti?.url || '',
        payout_due: row.due, payout_paid_before: row.paid, payout_remaining_before: row.sisa,
      });
    } finally {
      setSibuk(false);
    }
  };
  const rincian = r => `${r.bulan ? namaBulan(r.bulan) : 'Putaran ini'}${r.manual ? ', ditandai manual' : ''}${r.paid > 0 ? `, sudah cair ${fmt(r.paid)}` : ''}`;

  return (
    <Lembar
      judul="Cairkan ke pemenang" ket={`${arisan.nama}, saldo ${fmt(saldo)}`} sibuk={sibuk} onSubmit={kirim} onClose={onClose}
      kaki={<>
        <div><small>Diserahkan</small><b>{fmt(nilai)}</b></div>
        <button type="submit" className="hd-buat" disabled={!siap}>{sibuk ? 'Menyimpan...' : mengunggah ? 'Menunggu foto...' : siap ? 'Cairkan' : 'Lengkapi data'}</button>
      </>}
    >
      {!row ? <div className="hd-kartu hd-kosong">Belum ada jatah pemenang yang perlu dicairkan.</div> : <>
        <section className="hf-kartu">
          <div className="hf-kolom" role="group" aria-label="Diserahkan ke">
            <span className="hf-label">Diserahkan ke</span>
            <div className="fa-terima">{bisa.map(r => (
              <button key={r.key} type="button" aria-pressed={r.key === row.key} onClick={() => { setKey(r.key); setJumlah(String(batas(r) || '')); }}>
                <span className="hd-isi"><b>{r.nama}</b><small>{rincian(r)}</small></span><strong>{fmt(r.sisa)}</strong>
              </button>
            ))}</div>
          </div>
        </section>
        <section className="hf-kartu">
          <Kolom label="Jumlah yang diserahkan" salah={salah} ket={saldo < row.sisa ? 'Saldo belum cukup untuk jatah penuh. Sisanya bisa dicairkan setelah setoran masuk.' : ''}>{id => <RupiahInput id={id} className="hf-besar" value={jumlah} onChange={e => setJumlah(e.target.value)} placeholder="0" />}</Kolom>
          <Pilihan label="Diserahkan lewat" nilai={metode} daftar={[['cash', 'Tunai'], ['transfer', 'Transfer']]} onPilih={setMetode} />
          <Kolom label="Tanggal">{id => <input id={id} type="date" value={tanggal} onChange={e => setTanggal(e.target.value)} />}</Kolom>
        </section>
        <section className="hf-kartu">
          <Kolom label="Keterangan (boleh kosong)">{id => <input id={id} type="text" value={ket} onChange={e => setKet(e.target.value)} placeholder={`Pencairan arisan ${row.nama || ''}`} />}</Kolom>
          <FotoBukti label="Foto bukti (boleh kosong)" bukti={bukti} mengunggah={mengunggah} galat={galatUnggah} onPilih={pilihFoto} onHapus={() => pasangBukti('')} />
        </section>
      </>}
    </Lembar>
  );
}
