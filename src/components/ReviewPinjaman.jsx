import { useLayoutEffect, useRef, useState } from 'react';
import { fmt, fmtDate } from '../utils';
import KembaliTutup from './KembaliTutup';

const KETENTUAN = 'Saya menyetujui bahwa pinjaman ini akan dikembalikan sesuai komitmen yang telah disepakati dan tunduk pada aturan DANAWARGA.';

function Baris({ label, children, tebal = false }) {
  const uang = typeof children === 'string' && children.startsWith('Rp'); // nominal tidak dipecah dua baris
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, padding: '4px 0', fontSize: tebal ? 15 : 13 }}>
      <span style={{ color: tebal ? '#0f172a' : '#475569', fontWeight: tebal ? 800 : 500 }}>{label}</span>
      <b style={{ color: '#0f172a', textAlign: 'right', overflowWrap: 'anywhere', ...(uang ? { whiteSpace: 'nowrap', flexShrink: 0 } : { minWidth: 0 }) }}>{children}</b>
    </div>
  );
}

const kotak = { background: '#fff', border: '1px solid #e2e8f0', borderRadius: 12, padding: '10px 14px', marginBottom: 12 };
const judul = { fontSize: 13, fontWeight: 800, color: '#0f172a', marginBottom: 6 };

// Langkah terakhir sebelum pengajuan pinjaman dikirim: rincian, jadwal bayar, lalu persetujuan.
export default function ReviewPinjaman({ data, rincian, nama, atasNama = '', ketentuan, edit = false, onUbah, onKirim }) {
  const atas = useRef(null);
  const [teks, setTeks] = useState('');
  const setuju = teks.trim() === 'SAYA SETUJU';
  const angsur = data.jenis_pelunasan === 'angsur';
  const { jadwal } = rincian;

  useLayoutEffect(() => { atas.current?.scrollIntoView({ block: 'start' }); }, []);

  return (
    <div>
      <KembaliTutup onTutup={onUbah} />
      <h2 ref={atas} style={{ fontSize: 17, fontWeight: 800, marginBottom: 4, scrollMarginTop: 40 }}>Periksa Pengajuan Pinjaman</h2>
      <p style={{ fontSize: 13, color: '#475569', lineHeight: 1.5, marginBottom: 14 }}>
        {edit ? 'Perubahan belum disimpan.' : 'Pengajuan belum dikirim.'} Pastikan semua sudah benar.
      </p>

      <div style={kotak}>
        <Baris label="Peminjam">{nama || '-'}</Baris>
        <Baris label="Tujuan">{data.tujuan}</Baris>
        <Baris label="Cara bayar">{angsur ? `Cicilan ${jadwal.length} kali, tiap bulan` : 'Sekaligus'}</Baris>
        <Baris label="Target pelunasan">{fmtDate(data.tgl_lunas)}</Baris>
        {data.penjamin_nama.trim() && (
          <Baris label="Penjamin">{[data.penjamin_nama.trim(), data.penjamin_hp.trim()].filter(Boolean).join(' · ')}</Baris>
        )}
        <Baris label="Pencairan">{data.metode === 'transfer' ? 'Transfer' : 'Cash'}</Baris>
        {data.metode === 'transfer' && (
          <Baris label="Rekening">{data.rek_bank} {data.rek_nomor}<br />a.n. {data.rek_nama}</Baris>
        )}
        {data.keterangan.trim() && <Baris label="Keterangan">{data.keterangan.trim()}</Baris>}
      </div>

      <div style={kotak}>
        <div style={judul}>Yang harus dibayar</div>
        <Baris label="Pokok pinjaman">{fmt(rincian.pokok)}</Baris>
        {rincian.bunga > 0 && <Baris label={`Bunga ${rincian.bungaPersen}% × ${rincian.bungaBulan} bulan`}>{fmt(rincian.bunga)}</Baris>}
        {rincian.biaya > 0 && !rincian.dipotong && <Baris label="Biaya admin (saat pelunasan)">{fmt(rincian.biaya)}</Baris>}
        <div style={{ borderTop: '1px solid #e2e8f0', marginTop: 6, paddingTop: 6 }}>
          <Baris label="Total dibayar" tebal>{fmt(rincian.totalBayar)}</Baris>
        </div>
      </div>

      <div style={kotak}>
        {rincian.dipotong && <Baris label="Biaya admin (dipotong saat cair)">{fmt(rincian.biaya)}</Baris>}
        <Baris label="Dana diterima" tebal>{fmt(rincian.diterima)}</Baris>
      </div>

      <div style={kotak}>
        <div style={judul}>{jadwal.length > 1 ? 'Perkiraan jadwal cicilan' : 'Perkiraan pembayaran'}</div>
        {jadwal.map(r => {
          const bagian = [
            r.bunga > 0 && `bunga ${fmt(r.bunga)}`,
            r.biaya > 0 && `biaya admin ${fmt(r.biaya)}`,
          ].filter(Boolean);
          return (
            <div key={r.ke} data-cicilan={r.ke} style={{ padding: '7px 0', borderTop: r.ke > 1 ? '1px solid #f1f5f9' : 'none' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, fontSize: 13 }}>
                <span style={{ color: '#334155' }}>{jadwal.length > 1 ? `${r.ke}. ` : ''}{fmtDate(r.tanggal)}</span>
                <b style={{ color: '#0f172a', whiteSpace: 'nowrap' }}>{fmt(r.total)}</b>
              </div>
              {bagian.length > 0 && (
                <div style={{ fontSize: 12, color: '#64748b', marginTop: 2 }}>pokok {fmt(r.pokok)} + {bagian.join(' + ')}</div>
              )}
            </div>
          );
        })}
        <div style={{ fontSize: 12, color: '#64748b', lineHeight: 1.5, marginTop: 6 }}>
          {angsur
            ? `Tanggal dihitung bila pinjaman cair pada ${fmtDate(data.tanggal)}. Kalau cairnya lebih lambat, jadwal ikut mundur.`
            : 'Dibayar paling lambat pada target pelunasan.'}
          {rincian.bunga > 0 && ' Bunga dihitung dari pokok awal dan tetap dibayar penuh walau dilunasi lebih cepat.'}
        </div>
      </div>

      <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: 12, padding: 14 }}>
        <div style={{ fontSize: 13, color: '#334155', lineHeight: 1.6, marginBottom: 12, whiteSpace: 'pre-line' }}>{ketentuan || KETENTUAN}</div>
        <label htmlFor="setuju-pinjaman" style={{ display: 'block', fontSize: 13, color: '#334155', lineHeight: 1.5, marginBottom: 8 }}>
          {atasNama ? `Pastikan ${atasNama} sudah menyetujui rincian di atas. ` : ''}Ketik <b>SAYA SETUJU</b> untuk melanjutkan.
        </label>
        <input
          id="setuju-pinjaman" type="text" autoComplete="off" placeholder="SAYA SETUJU"
          value={teks} onChange={e => setTeks(e.target.value.toUpperCase())}
          style={{
            width: '100%', padding: 12, borderRadius: 12, textAlign: 'center', fontSize: 16, fontWeight: 800, letterSpacing: 1,
            border: setuju ? '2px solid #16a34a' : '2px solid #cbd5e1', background: setuju ? '#f0fdf4' : '#fff',
          }}
        />
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginTop: 16 }}>
        <button type="button" className="btn-ghost" onClick={onUbah}>Ubah</button>
        <button
          type="button" className="btn-primary" disabled={!setuju} onClick={() => onKirim(teks.trim())}
          style={{ opacity: setuju ? 1 : 0.5, cursor: setuju ? 'pointer' : 'not-allowed', filter: setuju ? 'none' : 'grayscale(1)' }}
        >
          {edit ? 'Simpan' : 'Ajukan'}
        </button>
      </div>
    </div>
  );
}
