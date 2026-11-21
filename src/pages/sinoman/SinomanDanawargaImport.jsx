import { useMemo, useState } from 'react';
import { supabase } from '../../lib/supabase';

function fmt(n) { return 'Rp ' + Math.round(Math.abs(n || 0)).toLocaleString('id-ID'); }

const DANAWARGA_NOT_FOUND_MESSAGE = 'Data warga tidak ditemukan. Cek kembali ID Komunitas dan ID Iuran, atau mungkin komunitas RT Anda belum memakai DANAWARGA untuk manajemen iuran. DANAWARGA membantu pengurus mencatat iuran rutin, kas RT/RW, tunggakan, laporan keuangan, dan riwayat pembayaran warga secara rapi dan transparan.';

function ImportErrorCard({ error }) {
  if (!error) return null;
  if (error !== DANAWARGA_NOT_FOUND_MESSAGE) {
    return (
      <div style={{ padding: '10px 14px', borderRadius: 10, background: '#fef2f2', border: '1px solid #fecaca', color: '#b91c1c', fontSize: 12, lineHeight: 1.5 }}>
        {error}
      </div>
    );
  }
  return (
    <div style={{
      padding: 14,
      borderRadius: 18,
      border: '1px solid #fecdd3',
      background: 'linear-gradient(135deg, #fff7f8 0%, #ffffff 55%, #f0fdf4 100%)',
      boxShadow: '0 14px 34px rgba(225, 29, 72, 0.10)',
      display: 'grid',
      gap: 10,
    }}>
      <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
        <span style={{
          width: 42,
          height: 42,
          borderRadius: 14,
          background: '#fff',
          border: '1px solid #ffe4e6',
          boxShadow: '0 8px 20px rgba(15, 23, 42, 0.08)',
          display: 'grid',
          placeItems: 'center',
          flex: '0 0 auto',
        }}>
          <img src="/logo-danawarga-192.png" alt="DANAWARGA" style={{ width: 30, height: 30, objectFit: 'contain' }} />
        </span>
        <div>
          <div style={{ fontSize: 10, fontWeight: 900, color: '#e11d48', letterSpacing: 0.7, textTransform: 'uppercase' }}>Aplikasi DANAWARGA</div>
          <strong style={{ display: 'block', fontSize: 14, color: '#0f172a', lineHeight: 1.25 }}>Data iuran belum ditemukan</strong>
        </div>
      </div>
      <div style={{ display: 'grid', gap: 7, fontSize: 12.5, lineHeight: 1.55, color: '#475569' }}>
        <span>Komunitas RT Anda belum menggunakan <strong style={{ color: '#e11d48' }}>Aplikasi DANAWARGA</strong> untuk manajemen iuran.</span>
        <span>DANAWARGA membantu pengurus mencatat berbagai jenis iuran, kas RT/RW, tunggakan, laporan keuangan, dan riwayat pembayaran warga secara rapi dan transparan.</span>
        <span style={{ color: '#0f766e', fontWeight: 800 }}>
          Silakan hubungi pengurus Komunitas RT Anda, atau pelajari aplikasi{' '}
          <a href="https://danawarga.id/" target="_blank" rel="noreferrer" style={{ color: '#e11d48', textDecoration: 'underline', textUnderlineOffset: 3 }}>
            Aplikasi Danawarga
          </a>.
        </span>
      </div>
    </div>
  );
}

function DanawargaConnectionCard() {
  return (
    <div style={{
      padding: '10px 12px',
      borderRadius: 16,
      border: '1px solid #bbf7d0',
      background: 'linear-gradient(135deg, #f0fdf4 0%, #ffffff 55%, #fdf2f8 100%)',
      display: 'flex',
      alignItems: 'center',
      gap: 10,
      boxShadow: '0 10px 28px rgba(16, 185, 129, 0.10)',
    }}>
      <div style={{ display: 'flex', alignItems: 'center', flex: '0 0 auto' }}>
        <span style={{
          width: 34,
          height: 34,
          borderRadius: 12,
          background: '#fff',
          border: '1px solid #dbeafe',
          display: 'grid',
          placeItems: 'center',
          boxShadow: '0 8px 18px rgba(15, 23, 42, 0.08)',
          overflow: 'hidden',
        }}>
          <img src="/logo-sinoman-192.png" alt="Sinoman" style={{ width: 28, height: 28, objectFit: 'contain' }} />
        </span>
        <span style={{ width: 22, height: 2, background: '#10b981', display: 'block' }} />
        <span style={{
          width: 34,
          height: 34,
          borderRadius: 12,
          background: '#fff',
          border: '1px solid #ffe4e6',
          display: 'grid',
          placeItems: 'center',
          boxShadow: '0 8px 18px rgba(15, 23, 42, 0.08)',
          overflow: 'hidden',
        }}>
          <img src="/logo-danawarga-192.png" alt="DANAWARGA" style={{ width: 28, height: 28, objectFit: 'contain' }} />
        </span>
      </div>
      <div style={{ minWidth: 0 }}>
        <strong style={{ display: 'block', fontSize: 13, color: '#0f172a', lineHeight: 1.25 }}>SINOMAN terhubung ke DANAWARGA</strong>
        <span style={{ display: 'block', fontSize: 11.5, color: '#64748b', lineHeight: 1.35 }}>Data iuran dapat diambil otomatis dari Aplikasi DANAWARGA.</span>
      </div>
    </div>
  );
}

export default function SinomanDanawargaImport({ sinomanState, rtScope, onImportToKasKoordinator, onClose, onSaveSetting }) {
  const normalizedRtScope = rtScope || '';
  const existingConfig = sinomanState?.settings?.auditMetadata?.danawargaByRt?.[normalizedRtScope] || {};

  const [tenantId, setTenantId] = useState(existingConfig.tenantId || 'id_danawarga');
  const [iuranId, setIuranId] = useState(existingConfig.iuranId || 'id_iuran');
  const [showSetting, setShowSetting] = useState(false);
  const [saving, setSaving] = useState(false);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [selectedMonth, setSelectedMonth] = useState(() => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`; });
  const [data, setData] = useState(null);
  const [importing, setImporting] = useState(false);
  const [importDone, setImportDone] = useState(false);
  const [previewPage, setPreviewPage] = useState(1);

  const memberBySinomanNo = useMemo(() => {
    const m = new Map();
    (sinomanState?.members || []).forEach((x) => {
      const n = String(x.number || '').trim();
      if (n) m.set(n.toUpperCase(), x);
    });
    return m;
  }, [sinomanState?.members]);

  async function handleSaveSetting() {
    if (!tenantId.trim() || !iuranId.trim()) { setError('ID Komunitas dan ID Iuran wajib diisi.'); return; }
    setSaving(true); setError('');
    const conf = { tenantId: tenantId.trim(), iuranId: iuranId.trim() };
    if (onSaveSetting) await onSaveSetting(normalizedRtScope, conf);
    setShowSetting(false); setSaving(false);
  }

  async function handleLoad() {
    const tid = existingConfig.tenantId || tenantId.trim();
    const iid = existingConfig.iuranId || iuranId.trim();
    if (!tid || !iid) { setShowSetting(true); return; }
    setLoading(true); setError(''); setData(null); setImportDone(false); setPreviewPage(1);
    const startedAt = Date.now();
    const finishLoading = async () => {
      const remaining = 3000 - (Date.now() - startedAt);
      if (remaining > 0) await new Promise((resolve) => setTimeout(resolve, remaining));
      setLoading(false);
    };
    try {
      const [{ data: warga }, { data: txns }] = await Promise.all([
        supabase.from('warga').select('*').eq('tenant_id', tid).order('nama').limit(2000),
        supabase.from('transaksi').select('id,warga_id,dana,bulan,jumlah').eq('tenant_id', tid).eq('dana', iid).eq('jenis_txn', 'IURAN').eq('bulan', selectedMonth).order('bulan', { ascending: false }).limit(500),
      ]);
      if (!warga?.length) { setError(DANAWARGA_NOT_FOUND_MESSAGE); await finishLoading(); return; }

      let sfId = '';
      for (const w of warga) {
        const cv = w?.custom_values || {};
        for (const [k, v] of Object.entries(cv)) { if (k.startsWith('cf_') && typeof v === 'string' && /^SR-/i.test(v.trim())) { sfId = k; break; } }
        if (sfId) break;
      }
      if (!sfId) { setError('Belum ada warga dengan nomor SINOMAN (format SR-xxx).'); await finishLoading(); return; }

      const txnByWarga = new Map();
      (txns || []).forEach((t) => { if (t.warga_id) { if (!txnByWarga.has(t.warga_id)) txnByWarga.set(t.warga_id, {}); txnByWarga.get(t.warga_id)[t.bulan] = Number(t.jumlah || 0); } });

      const rows = []; let total = 0;
      for (const w of warga) {
        const no = w?.custom_values?.[sfId]?.toString()?.trim();
        if (!no || w.aktif === false) continue;
        total++;
        const member = memberBySinomanNo.get(no.toUpperCase());
        const paidMonths = txnByWarga.get(w.id) || {};
        const bulanIni = selectedMonth;
        const amount = paidMonths[bulanIni] || 0;
        const paid = Number(amount || 0) > 0;
        if (paid && member) {
          rows.push({ noSinoman: no, nama: member.name || w.nama, paid, amount, member, wargaId: w.id });
        }
      }
      setData({ rows, total, paid: rows.length, sfId, month: selectedMonth });
      await finishLoading();
    } catch (err) { setError(err?.message); await finishLoading(); }
  }

  async function handleImport() {
    if (!data?.rows?.length) return;
    const toImport = data.rows.filter((r) => r.paid && r.member && Number(r.amount || 0) > 0).map((r) => ({
      warga_id: r.member.id,
      nama: r.member.name || r.nama,
      no_anggota_sinoman: r.noSinoman,
      nominal: r.amount,
      bulan: selectedMonth,
    }));
    if (!toImport.length) { setError('Tidak ada anggota yang sudah bayar bulan ini.'); return; }
    setImporting(true);
    try { await onImportToKasKoordinator(toImport, selectedMonth); setImportDone(true); }
    catch (err) { setError(err?.message); }
    setImporting(false);
  }

  const fmtMonth = (ym) => { if (!ym) return ''; const [y, m] = ym.split('-'); return `${['','Jan','Feb','Mar','Apr','Mei','Jun','Jul','Agu','Sep','Okt','Nov','Des'][+m]} ${y}`; };
  const previewPageSize = 10;
  const previewRows = data?.rows || [];
  const previewTotalPages = Math.max(1, Math.ceil(previewRows.length / previewPageSize));
  const safePreviewPage = Math.min(previewPage, previewTotalPages);
  const visiblePreviewRows = previewRows.slice((safePreviewPage - 1) * previewPageSize, safePreviewPage * previewPageSize);
  const previewStart = previewRows.length ? (safePreviewPage - 1) * previewPageSize + 1 : 0;
  const previewEnd = Math.min(safePreviewPage * previewPageSize, previewRows.length);

  return (
    <div style={{ display: 'grid', gap: 16, position: 'relative' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <h2 style={{ fontSize: 16, fontWeight: 900, margin: 0 }}>Data DANAWARGA {rtScope ? `· RT ${rtScope}` : ''}</h2>
        {onClose && <button type="button" className="small-button" onClick={onClose}>Tutup</button>}
      </div>

      {/* Setting */}
      {showSetting && (
        <div style={{ padding: 14, borderRadius: 12, border: '1px solid #fde68a', background: '#fffbeb', display: 'grid', gap: 10 }}>
          <strong style={{ fontSize: 13, color: '#92400e' }}>Konfigurasi DANAWARGA — RT {normalizedRtScope}</strong>
          <div className="field" style={{ margin: 0 }}><label className="lbl" style={{ fontSize: 11 }}>ID Komunitas</label><input value={tenantId} onChange={(e) => setTenantId(e.target.value)} placeholder="ID Komunitas" /></div>
          <div className="field" style={{ margin: 0 }}><label className="lbl" style={{ fontSize: 11 }}>ID Iuran</label><input value={iuranId} onChange={(e) => setIuranId(e.target.value)} placeholder="ID Iuran" /></div>
          <ImportErrorCard error={error} />
          <button className="small-button accent" onClick={handleSaveSetting} disabled={saving} style={{ width: '100%', minHeight: 44 }}>{saving ? 'Menyimpan...' : 'Simpan'}</button>
        </div>
      )}

      {/* Sudah ada config — bar info + tombol */}
      {!showSetting && (
        <>
          <DanawargaConnectionCard />
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <span style={{ fontSize: 12, color: '#64748b' }}>ID Komunitas: {existingConfig.tenantId || tenantId} · ID Iuran: {existingConfig.iuranId || iuranId}</span>
          </div>

          <div style={{ display: 'flex', gap: 10, alignItems: 'flex-end' }}>
            <div className="field" style={{ flex: 1, margin: 0 }}>
              <label className="lbl" style={{ fontSize: 12, fontWeight: 800 }}>Bulan</label>
              <input type="month" value={selectedMonth} onChange={(e) => { setSelectedMonth(e.target.value); setPreviewPage(1); setImportDone(false); }} />
            </div>
            <button className="small-button accent" onClick={handleLoad} disabled={loading} style={{ minHeight: 44, padding: '0 20px', whiteSpace: 'nowrap' }}>
              {loading ? 'Mengambil...' : 'Ambil Data'}
            </button>
          </div>

          {loading && (
            <div className="danawarga-import-loading danawarga-import-loading--overlay">
              <div className="danawarga-import-loading__logos">
                <span><img src="/logo-sinoman-192.png" alt="" /></span>
                <i />
                <span><img src="/logo-danawarga-192.png" alt="" /></span>
              </div>
              <div>
                <strong>Mengambil data dari DANAWARGA</strong>
                <small>Mencocokkan iuran, anggota, dan periode pembayaran<span className="loading-dots" /></small>
              </div>
            </div>
          )}

          <ImportErrorCard error={error} />

          {data && (
            <>
              <div style={{ fontSize: 12, color: '#64748b' }}>
                {data.total} anggota SINOMAN · {fmtMonth(data.month)} · {data.paid} sudah bayar di DANAWARGA
              </div>

              <div style={{ maxHeight: 360, overflow: 'auto', border: '1px solid #e2e8f0', borderRadius: 12 }}>
                <table style={{ width: '100%', fontSize: 12, borderCollapse: 'collapse' }}>
                  <thead><tr style={{ background: '#f8fafc', borderBottom: '1px solid #e2e8f0' }}>
                    <th style={{ padding: '8px 10px', textAlign: 'left', color: '#64748b' }}>No SINOMAN</th>
                    <th style={{ padding: '8px 10px', textAlign: 'left', color: '#64748b' }}>Nama</th>
                    <th style={{ padding: '8px 10px', textAlign: 'center', color: '#64748b' }}>Status</th>
                    <th style={{ padding: '8px 10px', textAlign: 'right', color: '#64748b' }}>Nominal</th>
                  </tr></thead>
                  <tbody>
                    {visiblePreviewRows.map((r, i) => {
                      const inS = r.member ? r.member.number || r.noSinoman : null;
                      return (
                        <tr key={`${r.noSinoman}-${r.wargaId || i}-${r.member?.id || ''}`} style={{ borderBottom: '1px solid #f1f5f9', background: '#f0fdf4' }}>
                          <td style={{ padding: '7px 10px', fontWeight: 700 }}>{r.noSinoman}</td>
                          <td style={{ padding: '7px 10px' }}>{r.nama}</td>
                          <td style={{ padding: '7px 10px', textAlign: 'center' }}>
                            {r.paid ? <span style={{ color: '#047857', fontWeight: 800 }}>✓ Lunas</span> : <span style={{ color: '#94a3b8' }}>Belum</span>}
                          </td>
                          <td style={{ padding: '7px 10px', textAlign: 'right', fontWeight: r.paid ? 700 : 400 }}>{r.paid ? fmt(r.amount) : '-'}</td>
                          <td hidden style={{ padding: '7px 10px' }}>
                            {inS ? <span style={{ color: '#047857', fontWeight: 700 }}>✓ {inS}</span> : <span style={{ color: '#d97706', fontSize: 11 }}>Belum ada</span>}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              {previewRows.length > previewPageSize && (
                <div className="pagination-bar" style={{ marginTop: -4 }}>
                  <div className="pagination-info">{previewStart}-{previewEnd} dari {previewRows.length}</div>
                  <div className="pagination-pages">
                    <button type="button" className="page-button" disabled={safePreviewPage <= 1} onClick={() => setPreviewPage((p) => Math.max(1, p - 1))}>Prev</button>
                    <span className="page-button active">{safePreviewPage}/{previewTotalPages}</span>
                    <button type="button" className="page-button" disabled={safePreviewPage >= previewTotalPages} onClick={() => setPreviewPage((p) => Math.min(previewTotalPages, p + 1))}>Next</button>
                  </div>
                </div>
              )}

              {!importDone && data.paid > 0 && (
                <button className="primary-button" onClick={handleImport} disabled={importing} style={{ width: '100%' }}>
                  {importing ? 'Mengimpor...' : `Import ${data.paid} yang sudah bayar ke Kas Koordinator`}
                </button>
              )}
              {data.paid === 0 && !importDone && (
                <div style={{ textAlign: 'center', color: '#94a3b8', fontSize: 13, padding: 10 }}>Belum ada yang bayar bulan ini di DANAWARGA.</div>
              )}
              {importDone && <div style={{ padding: '10px 14px', borderRadius: 10, background: '#ecfdf5', border: '1px solid #a7f3d0', color: '#047857', fontSize: 13, fontWeight: 700 }}>Berhasil diimport.</div>}
            </>
          )}
        </>
      )}
    </div>
  );
}

