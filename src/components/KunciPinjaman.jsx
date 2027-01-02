import { useState } from 'react';
import { fmt, fmtDate } from '../utils';
import KembaliTutup from './KembaliTutup';

const dateOf = (value) => (value ? fmtDate(String(value).slice(0, 10)) : '-');

// Satu baris rincian cicilan telat.
const teksRincian = (item) => {
  const awal = `Pinjaman cair ${dateOf(item.loan?.tanggal_dicairkan || item.loan?.tanggal)}, ${item.akhir ? 'pelunasan' : `cicilan ke-${item.ke}`}: jatuh tempo ${dateOf(item.jatuhTempo)}`;
  if (item.akhir) {
    return item.belum
      ? `${awal}, sisa ${fmt(item.kurang ?? item.nominal)} belum lunas (lewat ${item.hariTerlambat} hari)`
      : `${awal}, lunas ${dateOf(item.tanggalLunas)} (terlambat ${item.hariTerlambat} hari)`;
  }
  return item.belum
    ? `${awal}, belum ada pembayaran (lewat ${item.hariTerlambat} hari)`
    : `${awal}, baru dibayar ${dateOf(item.tanggalLunas)} (terlambat ${item.hariTerlambat} hari)`;
};

export function RincianTelat({ rincian = [], color = '#7f1d1d' }) {
  if (rincian.length === 0) return null;
  return (
    <ul style={{ margin: '6px 0 0', paddingLeft: 18, fontSize: 13, color, lineHeight: 1.6, textAlign: 'left' }}>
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

// Isi peringatan kunci untuk warga (dipakai di pop-up).
export function KunciPinjamanNotice({ status }) {
  if (!status?.terkunci) return null;
  return (
    <div className="card" style={{ background: 'linear-gradient(135deg, #fef2f2 0%, #fee2e2 100%)', border: '1px solid #fca5a5', padding: 0 }}>
      <KunciPinjamanIsi status={status} />
    </div>
  );
}

function KunciPinjamanIsi({ status }) {
  return (
    <div style={{ padding: '16px 20px' }}>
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

// Pop-up saat warga terkunci menekan "Ajukan Pinjaman". Tutup hanya lewat tombol.
export function KunciPinjamanPopup({ status, open, onClose }) {
  if (!open || !status?.terkunci) return null;
  return (
    <div
      role="dialog"
      aria-label="Pengajuan pinjaman dikunci"
      className="kartu-sheet-bg"
      style={{ position: 'fixed', inset: 0, background: 'rgba(15,23,42,0.6)', backdropFilter: 'blur(6px)', zIndex: 90, display: 'flex', justifyContent: 'center' }}
    >
      <KembaliTutup onTutup={onClose} />
      <div className="card" style={{ width: '100%', maxWidth: 460, maxHeight: '100%', display: 'flex', flexDirection: 'column', padding: 0, overflow: 'hidden', boxShadow: '0 20px 25px -5px rgba(0,0,0,0.1)' }}>
        <div style={{ padding: '10px 12px 0', display: 'flex', justifyContent: 'flex-end', background: '#fef2f2', flexShrink: 0 }}>
          <button type="button" aria-label="Tutup" onClick={onClose} style={{ background: '#fff', border: 'none', borderRadius: '50%', width: 32, height: 32, cursor: 'pointer', fontSize: 18, color: '#64748b' }}>×</button>
        </div>
        <div style={{ flex: 1, minHeight: 0, overflowY: 'auto', background: '#fef2f2' }}>
          <KunciPinjamanIsi status={status} />
          <div style={{ padding: '0 20px 16px' }}>
            <button type="button" className="btn-primary btn-block" onClick={onClose} style={{ background: '#b91c1c', borderColor: '#b91c1c' }}>Mengerti</button>
          </div>
        </div>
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
          <div style={{ fontSize: 14, fontWeight: 800, color: '#7f1d1d' }}>
            Pengajuan pinjaman terkunci · telat {status.kali}× (batas {status.batas}×)
          </div>
          <RincianTelat rincian={status.rincian} />
          {canBukaKunci && !form && (
            <button type="button" className="btn-ghost" onClick={() => { setForm(true); setPesan(''); }}
              style={{ marginTop: 10, border: '1.5px solid #b91c1c', color: '#b91c1c', background: '#fff', fontSize: 14, minHeight: 44, fontWeight: 800, padding: '6px 16px' }}>
              Buka Kunci
            </button>
          )}
          {canBukaKunci && form && (
            <div style={{ marginTop: 10, display: 'grid', gap: 6 }}>
              <label className="lbl" style={{ fontSize: 13 }}>Alasan membuka kunci (wajib)</label>
              <textarea
                value={alasan}
                onChange={e => setAlasan(e.target.value)}
                rows={2}
                placeholder="Contoh: Sudah dinasihati dan berjanji tertib membayar."
                style={{ fontSize: 16, padding: '10px 12px' }}
              />
              <div style={{ fontSize: 13, color: '#64748b' }}>Setelah dibuka, hitungan telat warga ini mulai dari nol.</div>
              {pesan && <div style={{ fontSize: 13, color: '#b91c1c', fontWeight: 700 }}>{pesan}</div>}
              <div style={{ display: 'flex', gap: 8 }}>
                <button type="button" className="btn-primary" disabled={simpan} onClick={kirim} style={{ fontSize: 14, minHeight: 44, padding: '6px 16px' }}>
                  {simpan ? 'Menyimpan…' : 'Buka Kunci'}
                </button>
                <button type="button" className="btn-ghost" disabled={simpan} onClick={() => { setForm(false); setPesan(''); }} style={{ fontSize: 14, minHeight: 44, padding: '6px 16px' }}>
                  Batal
                </button>
              </div>
            </div>
          )}
        </div>
      )}
      {riwayat.length > 0 && (
        <div style={{ fontSize: 13, color: '#64748b', lineHeight: 1.6 }}>
          <b>Riwayat buka kunci:</b>
          {riwayat.map(row => (
            <div key={row.id}>{dateOf(row.tanggal)} · {row.created_by_nama || 'Admin'} · {row.alasan}</div>
          ))}
        </div>
      )}
    </div>
  );
}
