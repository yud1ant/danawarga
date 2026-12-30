import { useCallback, useEffect, useState } from 'react';
import { fmtDate } from '../../utils';
import useKembaliMenutup from '../../lib/useKembaliMenutup';
import { unduhExcel } from '../../lib/excelSederhana';
import { bukuSurat } from '../../lib/surat/suratRpc';
import { barisBuku, nomorLengkap, STATUS_BUKU } from '../../lib/surat/permohonan';
import { Gagal, Kepala, Tunggu } from './Umum';

// Buku surat keluar: semua surat yang sudah bernomor dalam satu tahun, juga yang dibatalkan.
export default function BukuSurat({ tenant, onBuka, onKembali }) {
  const [tahun, setTahun] = useState(null);
  const [d, setD] = useState(null);
  const [cari, setCari] = useState('');
  const muat = useCallback(() => bukuSurat(tenant, tahun).then(setD), [tenant, tahun]);
  useEffect(() => { muat(); }, [muat]);
  useKembaliMenutup(true, onKembali);
  if (!d) return <Tunggu />;
  if (!d.ok) return <><Kepala judul="Buku surat" onKembali={onKembali} /><Gagal pesan={d.pesan} onUlang={() => { setD(null); muat(); }} /></>;
  const kata = cari.trim().toLowerCase();
  const daftar = d.daftar.filter(p => !kata || `${nomorLengkap(p)} ${p.nama} ${p.jenis} ${p.keperluan}`.toLowerCase().includes(kata)).reverse();
  return (
    <>
      <Kepala judul="Buku surat" ket="Terisi sendiri setiap surat disetujui." onKembali={onKembali} />
      <section className="dw-panel tm-form">
        <div className="tm-isian"><label htmlFor="buku-tahun">Tahun</label><select id="buku-tahun" value={d.tahun} onChange={e => { setD(null); setTahun(Number(e.target.value)); }}>{d.pilihan_tahun.map(t => <option key={t} value={t}>{t}</option>)}</select></div>
        {d.daftar.length > 0 && <>
          <div className="tm-isian"><label htmlFor="buku-cari">Cari</label><input id="buku-cari" type="search" autoComplete="off" placeholder="Nama, nomor, atau jenis surat" value={cari} onChange={e => setCari(e.target.value)} /></div>
          <button type="button" className="dw-btn ghost" onClick={() => unduhExcel(barisBuku(d.daftar), `buku-surat-${d.tahun}.xlsx`, `Buku Surat ${d.tahun}`)}>Unduh Excel ({d.daftar.length} surat)</button>
        </>}
      </section>
      {daftar.length ? <ul className="dw-list">{daftar.map(p => (
        <li key={p.id}><div className="dw-row"><button type="button" className="dw-main" onClick={() => onBuka(p.id)}><span className="dw-name">{nomorLengkap(p)}</span><span className="dw-sub">{[p.nama || 'Tanpa nama', p.jenis].join(', ')}</span>{p.keperluan && <span className="dw-sub">{p.keperluan}</span>}<span className="dw-tags"><span className={`dw-tag ${STATUS_BUKU[p.status].kelas}`}>{STATUS_BUKU[p.status].label}</span><span className="dw-tag">{fmtDate(p.tanggal)}</span></span></button><span className="dw-caret" aria-hidden="true">›</span></div></li>
      ))}</ul> : <div className="dw-empty"><strong>{kata ? 'Tidak ada yang cocok' : `Belum ada surat di tahun ${d.tahun}`}</strong>{kata ? 'Coba kata lain.' : 'Surat yang disetujui otomatis tercatat di sini.'}</div>}
    </>
  );
}
