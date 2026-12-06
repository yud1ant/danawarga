import { useState } from 'react';
import { fmt, fmtDate } from '../utils';

const dateOf = (value) => (value ? fmtDate(String(value).slice(0, 10)) : '-');

// Satu baris rincian cicilan telat.
const teksRincian = (item) => {
  const awal = `Pinjaman cair ${dateOf(item.loan?.tanggal_dicairkan)}, cicilan ke-${item.ke}: jatuh tempo ${dateOf(item.jatuhTempo)}`;
  return item.belum
    ? `${awal}, belum dibayar ${fmt(item.kurang ?? item.nominal)} (lewat ${item.hariTerlambat} hari)`
    : `${awal}, dibayar ${dateOf(item.tanggalLunas)} (terlambat ${item.hariTerlambat} hari)`;
};

export function RincianTelat({ rincian = [], color = '#7f1d1d' }) {
  if (rincian.length === 0) return null;
  return (
    <ul style={{ margin: '6px 0 0', paddingLeft: 18, fontSize: 12, color, lineHeight: 1.6, textAlign: 'left' }}>
      {rincian.map(item => <li key={`${item.loan?.id}:${item.ke}`}>{teksRincian(item)}</li>)}
    </ul>
  );
}

export function KunciBadge({ status, style }) {
  if (!status?.terkunci) return null;
  return (
    <div style={{ display: 'inline-block', fontSize: 11, fontWeight: 800, color: '#7f1d1d', background: '#fee2e2', border: '1px solid #fca5a5', borderRadius: 8, padding: '3px 8px', ...style }}>
      🔒 Terkunci · telat {status.kali}×
    </div>
  );
}

// Kotak untuk warga yang terkunci, menggantikan tombol "Ajukan Pinjaman".
export function KunciPinjamanNotice({ status }) {
  if (!status?.terkunci) return null;
  return (
    <div className="card" style={{ background: 'linear-gradient(135deg, #fef2f2 0%, #fee2e2 100%)', border: '1px solid #fca5a5', padding: '16px 20px' }}>
      <div style={{ textAlign: 'center', fontSize: 32, marginBottom: 8 }}>🔒</div>
      <div style={{ textAlign: 'center', fontSize: 14, fontWeight: 800, color: '#7f1d1d', marginBottom: 8 }}>Pengajuan Pinjaman Dikunci Sementara</div>
      <div style={{ fontSize: 12, color: '#7f1d1d', lineHeight: 1.6 }}>
        Berdasarkan riwayat pembayaran cicilan sebelumnya, Bapak/Ibu tercatat <b>terlambat {status.kali} kali</b> melewati jatuh tempo:
      </div>
      <RincianTelat rincian={status.rincian} />
      <div style={{ fontSize: 12, color: '#7f1d1d', lineHeight: 1.6, marginTop: 10 }}>
        Dana pinjaman ini adalah <b>uang bersama warga</b> dan dipinjamkan <b>tanpa bunga</b>, sehingga ketepatan membayar sangat penting agar warga lain juga bisa terbantu.
      </div>
      <div style={{ fontSize: 12, color: '#7f1d1d', lineHeight: 1.6, marginTop: 10, fontWeight: 700 }}>
        Untuk sementara pengajuan pinjaman belum dapat dilakukan. Silakan hubungi admin.
      </div>
    </div>
  );
}

// Bagian kunci di Kartu Pinjaman (admin/bendahara): rincian, tombol buka kunci (admin), riwayat.
export function KunciPinjamanAdmin({ status, canBukaKunci = false, onBukaKunci }) {
  const [form, setForm] = useState(false);
  const [alasan, setAlasan] = useState('');
  const [simpan, setSimpan] = useState(false);
  const [pesan, setPesan] = useState('');
  if (!status?.aktif) return null;
  const riwayat = status.riwayatBuka || [];
  if (!status.terkunci && riwayat.length === 0) return null;

  const kirim = async () => {
    if (alasan.trim().length < 3) { setPesan('Alasan wajib diisi (minimal 3 huruf).'); return; }
    setSimpan(true);
    setPesan('');
    const result = await onBukaKunci?.(alasan.trim());
    setSimpan(false);
    if (result?.success) { setForm(false); setAlasan(''); } else setPesan(result?.msg || 'Gagal membuka kunci.');
  };

  return (
    <div style={{ display: 'grid', gap: 8 }}>
      {status.terkunci && (
        <div style={{ background: '#fef2f2', border: '1px solid #fca5a5', borderRadius: 12, padding: '10px 12px' }}>
          <div style={{ fontSize: 13, fontWeight: 800, color: '#7f1d1d' }}>
            🔒 Pengajuan pinjaman terkunci · telat {status.kali}× (batas {status.batas}×)
          </div>
          <RincianTelat rincian={status.rincian} />
          {canBukaKunci && !form && (
            <button type="button" className="btn-ghost" onClick={() => { setForm(true); setPesan(''); }}
              style={{ marginTop: 10, border: '1.5px solid #b91c1c', color: '#b91c1c', background: '#fff', fontSize: 12, fontWeight: 800, padding: '6px 12px' }}>
              🔓 Buka Kunci
            </button>
          )}
          {canBukaKunci && form && (
            <div style={{ marginTop: 10, display: 'grid', gap: 6 }}>
              <label className="lbl" style={{ fontSize: 11 }}>Alasan membuka kunci (wajib)</label>
              <textarea
                value={alasan}
                onChange={e => setAlasan(e.target.value)}
                rows={2}
                placeholder="Contoh: Sudah dinasihati dan berjanji tertib membayar."
                style={{ fontSize: 13, padding: '8px 10px' }}
              />
              <div style={{ fontSize: 11, color: '#64748b' }}>Setelah dibuka, hitungan telat warga ini mulai dari nol.</div>
              {pesan && <div style={{ fontSize: 12, color: '#b91c1c', fontWeight: 700 }}>{pesan}</div>}
              <div style={{ display: 'flex', gap: 8 }}>
                <button type="button" className="btn-primary" disabled={simpan} onClick={kirim} style={{ fontSize: 12, padding: '6px 12px' }}>
                  {simpan ? 'Menyimpan…' : 'Buka Kunci'}
                </button>
                <button type="button" className="btn-ghost" disabled={simpan} onClick={() => { setForm(false); setPesan(''); }} style={{ fontSize: 12, padding: '6px 12px' }}>
                  Batal
                </button>
              </div>
            </div>
          )}
        </div>
      )}
      {riwayat.length > 0 && (
        <div style={{ fontSize: 11, color: '#64748b', lineHeight: 1.6 }}>
          <b>Riwayat buka kunci:</b>
          {riwayat.map(row => (
            <div key={row.id}>{dateOf(row.tanggal)} · {row.created_by_nama || 'Admin'} · {row.alasan}</div>
          ))}
        </div>
      )}
    </div>
  );
}
