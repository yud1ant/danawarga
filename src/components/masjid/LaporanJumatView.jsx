import { useEffect, useMemo, useState } from 'react';
import useAppStore from '../../store/appStore';
import { fmt, todayStr } from '../../utils';
import { copyText } from '../../lib/inviteLink';
import { computeLaporanJumat, geserHari, jumatBawaan, jumatBerikut, teksLaporanJumat, tglPanjang } from '../../lib/laporan/laporanJumat';
import { ambilLinkLaporanJumat } from '../../lib/linkLaporanJumat';
import { buildJumatPdf, downloadBlob, pdfContext } from '../../lib/laporan/pdfLaporan';
import { Metric, MetricGrid } from '../laporan/LaporanViews';

const HIJAU = '#15803d';
const MERAH = '#dc2626';

function Daftar({ judul, total, warna, items, kosong }) {
  return (
    <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, padding: '12px 14px 8px', fontSize: 13, fontWeight: 900 }}>
        <span>{judul}</span><span style={{ color: warna }}>{fmt(total)}</span>
      </div>
      {items.length === 0 && <div className="empty" style={{ padding: '10px 14px', borderTop: '1px solid #f1f5f9' }}>{kosong}</div>}
      {items.map(g => (
        <div key={g.nama} style={{ display: 'flex', justifyContent: 'space-between', gap: 10, padding: '9px 14px', borderTop: '1px solid #f1f5f9', fontSize: 13 }}>
          <span style={{ minWidth: 0, overflowWrap: 'anywhere' }}>{g.nama} <span style={{ color: '#64748b', fontSize: 11 }}>({g.transaksi}x)</span></span>
          <b style={{ color: warna, whiteSpace: 'nowrap' }}>{fmt(g.total)}</b>
        </div>
      ))}
    </div>
  );
}

export default function LaporanJumatView({ data, settings, user, setToast, onBack }) {
  const hariIni = todayStr();
  const [jumat, setJumat] = useState(() => {
    // Masjid yang baru mulai: pekan lalu masih kosong, jadi langsung buka pekan yang sudah ada isinya.
    const awal = jumatBawaan(hariIni);
    const isi = j => { const l = computeLaporanJumat({ ...data, jumat: j }); return !!(l.masukPer.length || l.keluarPer.length); };
    return awal < jumatBerikut(hariIni) && !isi(awal) && isi(jumatBerikut(hariIni)) ? jumatBerikut(hariIni) : awal;
  });
  const lap = useMemo(() => computeLaporanJumat({ ...data, jumat }), [data, jumat]);
  const paling = jumatBerikut(hariIni);
  const namaMasjid = settings?.nama_komunitas || 'Masjid';
  const tenantId = useAppStore(s => s.activeCommunityId);
  const [link, setLink] = useState({ jumat: '', url: '' });
  const [coba, setCoba] = useState(0);
  useEffect(() => {
    let aktif = true;
    ambilLinkLaporanJumat({ tenantId, jumat }).then(h => { if (aktif) setLink({ jumat, ...h }); });
    return () => { aktif = false; };
  }, [tenantId, jumat, coba]);
  const tunggu = link.jumat !== jumat;
  const url = tunggu ? '' : link.url;
  const teks = teksLaporanJumat(lap, namaMasjid, url);

  const unduh = () => {
    try {
      const { blob } = buildJumatPdf({ lap, ctx: pdfContext({ settings, user }) });
      downloadBlob(blob, `laporan-jumat-${jumat}.pdf`);
    } catch (error) {
      console.error('Gagal membuat PDF:', error);
      setToast('PDF gagal dibuat. Coba ulangi.', 'error');
    }
  };
  const salin = async () => setToast(await copyText(teks) ? 'Teks laporan tersalin' : 'Teks gagal disalin', 'info');
  const salinLink = async () => setToast(await copyText(url) ? 'Link laporan tersalin' : 'Link gagal disalin', 'info');
  const panah = nonaktif => ({ width: 44, height: 44, borderRadius: 12, border: '1px solid #cbd5e1', background: '#fff', fontSize: 20, fontWeight: 900, color: '#0f172a', opacity: nonaktif ? 0.35 : 1, cursor: nonaktif ? 'default' : 'pointer' });

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <button type="button" onClick={onBack} aria-label="Kembali ke daftar laporan" className="btn-sm btn-ghost" style={{ padding: '6px 10px' }}>←</button>
        <div style={{ fontSize: 16, fontWeight: 900, color: '#0f172a' }}>🕌 Laporan Jumat</div>
      </div>
      <div className="card" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, padding: 10 }}>
        <button type="button" aria-label="Jumat sebelumnya" style={panah(false)} onClick={() => setJumat(j => geserHari(j, -7))}>‹</button>
        <div style={{ textAlign: 'center' }}>
          <div style={{ fontSize: 15, fontWeight: 900, color: '#0f172a' }}>Jumat, {tglPanjang(jumat)}</div>
          <div style={{ fontSize: 12, color: '#64748b', marginTop: 2 }}>Kas {lap.periodLabel}</div>
        </div>
        <button type="button" aria-label="Jumat berikutnya" disabled={jumat >= paling} style={panah(jumat >= paling)} onClick={() => setJumat(j => geserHari(j, 7))}>›</button>
      </div>
      {lap.sampai >= hariIni && <div style={{ fontSize: 12, color: '#b45309', fontWeight: 700 }}>Pekan ini belum selesai. Angkanya masih bisa bertambah.</div>}
      <MetricGrid>
        <Metric label="Saldo awal" value={fmt(lap.awal)} />
        <Metric label="Saldo akhir" value={fmt(lap.akhir)} color="#1d4ed8" />
        <Metric label="Masuk" value={fmt(lap.masuk)} color={HIJAU} />
        <Metric label="Keluar" value={fmt(lap.keluar)} color={MERAH} />
      </MetricGrid>
      <Daftar judul="Pemasukan" total={lap.masuk} warna={HIJAU} items={lap.masukPer} kosong="Belum ada pemasukan pekan ini." />
      <Daftar judul="Pengeluaran" total={lap.keluar} warna={MERAH} items={lap.keluarPer} kosong="Tidak ada pengeluaran pekan ini." />
      <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
        <div style={{ padding: '12px 14px 8px', fontSize: 13, fontWeight: 900 }}>Saldo per dana</div>
        {lap.dana.length === 0 && <div className="empty" style={{ padding: '10px 14px', borderTop: '1px solid #f1f5f9' }}>Belum ada dana yang terisi.</div>}
        {lap.dana.map(d => (
          <div key={d.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, padding: '9px 14px', borderTop: '1px solid #f1f5f9' }}>
            <span style={{ minWidth: 0 }}>
              <span style={{ display: 'block', fontSize: 13, fontWeight: 700, overflowWrap: 'anywhere' }}>{d.nama}</span>
              <span style={{ fontSize: 11, color: '#64748b' }}>Awal {fmt(d.awal)} · +{fmt(d.masuk)} · −{fmt(d.keluar)}</span>
            </span>
            <b style={{ fontSize: 13, whiteSpace: 'nowrap' }}>{fmt(d.akhir)}</b>
          </div>
        ))}
        {lap.adaPindah && <div style={{ fontSize: 11, color: '#64748b', padding: '8px 14px', borderTop: '1px solid #f1f5f9' }}>Uang yang dipindah antar dana tidak dihitung sebagai pemasukan atau pengeluaran.</div>}
      </div>
      {url && (
        <div className="card" style={{ display: 'flex', alignItems: 'center', gap: 10, padding: 12 }}>
          <span aria-hidden="true" style={{ fontSize: 22 }}>🔗</span>
          <span style={{ flex: 1, minWidth: 0 }}>
            <b style={{ display: 'block', fontSize: 13 }}>Link untuk jamaah</b>
            <a href={url} target="_blank" rel="noopener noreferrer" style={{ fontSize: 12, color: '#1d4ed8' }}>Buka tanpa login</a>
          </span>
          <button type="button" className="btn-sm btn-ghost" style={{ minHeight: 40 }} onClick={salinLink}>Salin link</button>
        </div>
      )}
      {!tunggu && link.alasan === 'gagal' && (
        <div style={{ fontSize: 12, color: '#b45309', fontWeight: 700 }}>
          Link untuk jamaah belum bisa dibuat. <button type="button" onClick={() => setCoba(n => n + 1)} style={{ border: 0, background: 'none', padding: '8px 4px', font: 'inherit', color: '#1d4ed8', textDecoration: 'underline', cursor: 'pointer' }}>Coba lagi</button>
        </div>
      )}
      <a className="btn-success btn-block" aria-disabled={tunggu} style={{ textAlign: 'center', textDecoration: 'none', borderRadius: 14, fontWeight: 800, ...(tunggu ? { pointerEvents: 'none', opacity: 0.6 } : {}) }} href={`https://wa.me/?text=${encodeURIComponent(teks)}`} target="_blank" rel="noopener noreferrer">{tunggu ? 'Menyiapkan link…' : 'Kirim ke WA'}</a>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
        <button type="button" className="btn-ghost" onClick={salin} disabled={tunggu}>Salin teks</button>
        <button type="button" className="btn-ghost" onClick={unduh}>Unduh PDF</button>
      </div>
    </div>
  );
}
