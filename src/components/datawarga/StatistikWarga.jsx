import { useMemo } from 'react';
import { copyText } from '../../lib/inviteLink';
import { KOSONG, statistik, teksRingkas } from '../../lib/dataWarga';
import { todayStr } from '../../utils';

export default function StatistikWarga({ keluarga, kolom, komunitas, belum, onBuka, setToast }) {
  const s = useMemo(() => statistik(keluarga, kolom, todayStr()), [keluarga, kolom]);
  if (!s.jiwa) return <div className="dw-empty"><strong>Belum ada data</strong>Statistik muncul setelah ada keluarga yang mengisi.</div>;
  const terisi = s.bagian.filter(b => b.kosong < b.total);
  const kosong = s.bagian.filter(b => b.kosong === b.total);
  return (
    <>
      <div className="dt-angka">
        <div><b>{s.kk}</b>KK</div>
        <div><b>{s.jiwa}</b>jiwa{s.sementara ? `, ${s.sementara} tinggal sementara` : ''}</div>
      </div>
      <p className="dw-info">{belum ? `${belum} warga belum masuk hitungan karena belum mengisi. ` : ''}Yang sudah pindah atau meninggal tidak dihitung. Ketuk satu baris untuk melihat namanya.</p>
      {terisi.map(b => {
        const terbesar = Math.max(1, b.kosong, ...b.isi.map(x => x.n));
        return (
          <section key={b.id} className="dw-panel">
            <h2 className="dw-sec" style={{ marginTop: 0 }}>{b.label} <span style={{ fontWeight: 500, color: '#64748b' }}>({b.total} {b.satuan})</span></h2>
            {b.jenis === 'angka' && <p style={{ margin: '6px 0', fontSize: 14 }}>Jumlah semuanya <b style={{ color: '#0f172a' }}>{b.jumlah.toLocaleString('id-ID')}</b></p>}
            {b.isi.map(x => <button key={x.nama} type="button" className="dt-batang" onClick={() => onBuka({ kolom: b.id, nilai: x.nama })}><span>{x.nama}<b>{x.n}</b></span><i style={{ width: `${(x.n / terbesar) * 100}%` }} /></button>)}
            {b.kosong > 0 && <button type="button" className="dt-batang kosong" onClick={() => onBuka({ kolom: b.id, nilai: KOSONG })}><span>Belum diisi<b>{b.kosong}</b></span><i style={{ width: `${(b.kosong / terbesar) * 100}%` }} /></button>}
          </section>
        );
      })}
      {kosong.length > 0 && <p className="dw-info">Belum ada yang mengisi: {kosong.map(b => b.label).join(', ')}.</p>}
      <button type="button" className="dw-btn ghost" onClick={async () => setToast(await copyText(teksRingkas(s, komunitas)) ? 'Ringkasan disalin. Isinya angka saja, tanpa nama.' : 'Belum bisa menyalin', 'success')}>Salin ringkasan angka</button>
    </>
  );
}
