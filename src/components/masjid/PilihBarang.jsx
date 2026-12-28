import { fmt } from '../../utils';
import { banyak, sisaBarang } from '../../lib/lelang';
import './Lelang.css';

// Batang kemajuan: warna muda = disanggupi, warna tua = sudah diterima.
export function BatangLelang({ target, sanggup, terima }) {
  const lebar = n => `${target ? Math.min(100, (n / target) * 100) : 0}%`;
  return <div className="lel-batang" aria-hidden="true"><i style={{ width: lebar(sanggup) }} /><b style={{ width: lebar(terima) }} /></div>;
}

// Daftar kebutuhan. Dengan onUbah, tiap barang punya tombol − jumlah +.
export default function PilihBarang({ barang, pilih = {}, onUbah }) {
  return barang.map(b => {
    const sisa = sisaBarang(b);
    const isi = Number(pilih[b.id]) || 0;
    const ubah = n => onUbah(b.id, Math.max(0, Math.min(sisa, Math.floor(Number(n) || 0))));
    return (
      <div key={b.id} className="lel-barang">
        <div className="lel-baris"><strong>{b.nama}</strong><span>{fmt(b.harga)}/{b.satuan}</span></div>
        <BatangLelang target={b.jumlah} sanggup={b.disanggupi} terima={b.diterima} />
        <p>
          Disanggupi {banyak(b.disanggupi)} dari {banyak(b.jumlah, b.satuan)}{Number(b.diterima) > 0 && `, ${banyak(b.diterima)} sudah diterima`}.{' '}
          <b className={sisa ? 'lel-cari' : 'lel-penuh'}>{sisa ? `Masih dicari ${banyak(sisa, b.satuan)}` : 'Terpenuhi'}</b>
        </p>
        {onUbah && sisa > 0 && (
          <div className="lel-atur">
            <button type="button" aria-label={`Kurangi ${b.nama}`} disabled={!isi} onClick={() => ubah(isi - 1)}>−</button>
            <input inputMode="numeric" aria-label={`Jumlah ${b.nama} dalam ${b.satuan}`} value={isi || ''} placeholder="0" onFocus={e => e.target.select()} onChange={e => ubah(e.target.value.replace(/\D/g, ''))} />
            <button type="button" aria-label={`Tambah ${b.nama}`} disabled={isi >= sisa} onClick={() => ubah(isi + 1)}>+</button>
            <span>{isi ? fmt(isi * b.harga) : b.satuan}</span>
          </div>
        )}
      </div>
    );
  });
}
