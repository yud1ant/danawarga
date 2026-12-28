import { fmt } from '../../utils';
import { sisaSlot } from '../../lib/kurban';
import './Lelang.css';
import './Kurban.css';

// Kotak slot: hijau = terisi, putus-putus = masih kosong.
export function KotakSlot({ hewan }) {
  return <div className="kur-slot" aria-hidden="true">{Array.from({ length: Number(hewan.slot) }, (_, i) => <i key={i} className={i < hewan.terisi ? 'isi' : ''} />)}</div>;
}

// Daftar hewan. Dengan onUbah, tiap hewan yang belum penuh punya tombol − jumlah slot +.
export default function PilihSlot({ hewan, pilih = {}, onUbah }) {
  return hewan.map(h => {
    const sisa = sisaSlot(h);
    const isi = Math.min(sisa, Number(pilih[h.id]) || 0);
    return (
      <div key={h.id} className="lel-barang">
        <div className="lel-baris"><strong>{h.nama}</strong><span>{fmt(h.per_slot)}/slot</span></div>
        <KotakSlot hewan={h} />
        <p>Terisi {h.terisi} dari {h.slot}. <b className={sisa ? 'lel-cari' : 'lel-penuh'}>{sisa ? `Sisa ${sisa} slot` : 'Slot penuh'}</b></p>
        <p>{h.harga_asli ? 'Harga' : 'Perkiraan harga'} {fmt(h.harga_asli || h.harga)}{h.slot > 1 && ` dibagi ${h.slot}`}{h.operasional > 0 && `, ditambah operasional ${fmt(h.operasional)}`}</p>
        {onUbah && sisa > 0 && (
          <div className="lel-atur">
            <button type="button" aria-label={`Kurangi slot ${h.nama}`} disabled={!isi} onClick={() => onUbah(h.id, isi - 1)}>−</button>
            <b className="kur-jumlah" aria-live="polite">{isi} slot</b>
            <button type="button" aria-label={`Tambah slot ${h.nama}`} disabled={isi >= sisa} onClick={() => onUbah(h.id, isi + 1)}>+</button>
            {isi > 0 && <span>{fmt(isi * h.per_slot)}</span>}
          </div>
        )}
      </div>
    );
  });
}
