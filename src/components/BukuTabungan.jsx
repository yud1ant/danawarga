import { useMemo, useState } from 'react';
import { fmt, fmtDate, fmtMonth, stripBatchMarker } from '../utils';
import { getBukuTabungan } from '../lib/bukuTabungan';
import TxnDetailModal from './TxnDetailModal';
import KembaliTutup from './KembaliTutup';
import HalamanForm from './HalamanForm';

const dateOf = (value) => fmtDate(String(value || '').slice(0, 10));

// Daftar buku tabungan: paling lama di atas, dengan saldo berjalan.
export function BukuTabunganList({ buku, onSelect }) {
  if (buku.rows.length === 0) return <div className="hd-kartu hd-kosong">Belum ada setoran atau penarikan.</div>;
  return (
    <section className="hd-kartu">
      <h3 className="hf-judul">Catatan tabungan</h3>
      <ul className="hd-daftar">
        {buku.rows.map(({ txn, setor, tarik, saldo, keluarga }) => {
          const keluar = tarik > 0;
          return (
            <li key={txn.id}><button type="button" className="hd-baris" onClick={() => onSelect?.(txn)}>
              <span className="hd-isi">
                <b>{stripBatchMarker(txn.keterangan) || (keluar ? 'Penarikan simpanan' : 'Setoran simpanan')}</b>
                <small>{dateOf(txn.tanggal)}{keluarga && ', tabungan keluarga'}</small>
              </span>
              <span className="hf-kanan"><span className={`hd-uang${keluar ? ' keluar' : ''}`}>{keluar ? `−${fmt(tarik)}` : `+${fmt(setor)}`}</span><small>Saldo {fmt(saldo)}</small></span>
            </button></li>
          );
        })}
      </ul>
    </section>
  );
}

// Buku tabungan satu warga (untuk admin dan bendahara).
export default function BukuTabunganModal({ warga, txns, withdrawals, wName, fundNames, sampaiBulan = '', onClose }) {
  const [selected, setSelected] = useState(null);
  const buku = useMemo(
    () => getBukuTabungan(txns, withdrawals, warga?.id, { sampaiBulan }),
    [txns, withdrawals, warga?.id, sampaiBulan],
  );
  if (!warga) return null;

  return (
    <>
      <div className="hf-latar hf-halaman">
        <KembaliTutup onTutup={onClose} />
        <HalamanForm judul="Buku tabungan" ket={`${warga.nama || '-'}${sampaiBulan ? `, sampai akhir ${fmtMonth(sampaiBulan)}` : ''}`}>
          <section className="hf-kartu">
            <div className="hf-nominal"><small>Saldo tabungan</small><b>{fmt(buku.saldo)}</b></div>
            <div className="hf-dua">
              <div><small>Total setor, {buku.countSetor} kali</small><b>{fmt(buku.totalSetor)}</b></div>
              <div><small>Total tarik, {buku.countTarik} kali</small><b>{fmt(buku.totalTarik)}</b></div>
            </div>
          </section>
          {buku.totalMenunggu > 0 && <p className="hf-ingat">Penarikan menunggu pencairan: {fmt(buku.totalMenunggu)}. Belum mengurangi saldo buku.</p>}
          <BukuTabunganList buku={buku} onSelect={setSelected} />
        </HalamanForm>
      </div>
      <TxnDetailModal item={selected} wName={wName} fundNames={fundNames} onClose={() => setSelected(null)} />
    </>
  );
}
