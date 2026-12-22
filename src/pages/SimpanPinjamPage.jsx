import { useState, useRef } from 'react';
import SimpananPage from './SimpananPage';
import PinjamanPage from './PinjamanPage';
import useAppStore from '../store/appStore';
import { useShallow } from 'zustand/react/shallow';
import useAuthStore from '../store/authStore';
import useAdminMode from '../lib/useAdminMode';
import { isPinjamanAktif } from '../lib/fiturKomunitas';

export default function SimpanPinjamPage() {
  const [activeTab, setActiveTab] = useState('simpanan');
  const [showTools, setShowTools] = useState(false);
  const [previewData, setPreviewData] = useState(null);
  const { wargaList, importSPData, settings } = useAppStore(useShallow(s => ({ wargaList: s.wargaList, importSPData: s.importSPData, settings: s.settings })));
  const { user } = useAuthStore();
  const isAdmin = useAdminMode(user?.roles);
  const spAktif = settings?.sp_aktif !== false;
  const pinjamanOn = isPinjamanAktif(settings);
  const showAdminImportTools = settings?.show_sp_import_tools === true;
  const fileInputRef = useRef(null);

  const handleDownloadTemplate = () => {
    // Admin yang juga warga (SQL 31) ikut; admin yang bukan warga tetap tidak.
    const listWarga = wargaList.filter(w => !w.roles?.includes('admin') || w.roles?.includes('warga'));
    if (listWarga.length === 0) {
      alert(`Warga tidak ditemukan! Pastikan warga sudah disetujui.`);
      return;
    }
    const headers = ['warga_id', 'nama_warga', 'saldo_simpanan', 'total_pinjaman', 'sisa_pinjaman'];
    const rows = listWarga.map(w => [w.id, `"${w.nama.replace(/"/g, '""')}"`, 0, 0, 0].join(','));
    const BOM = '\uFEFF';
    const csvContent = BOM + [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8' });
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `template_sp_${new Date().getTime()}.csv`;
    document.body.appendChild(link);
    link.click();
    setTimeout(() => {
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);
    }, 100);
  };

  const handleFileUpload = (e) => {
    const file = e.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const text = event.target.result;
      const lines = text.split(/\r?\n/).filter(l => l.trim());
      
      if (lines.length <= 1) {
        alert('File kosong atau hanya berisi judul.');
        return;
      }

      const sep = lines[0].includes(';') ? ';' : ',';
      const parsed = [];

      for (let i = 1; i < lines.length; i++) {
        const line = lines[i];
        // Split manual yang lebih simpel tapi handle quotes
        const cols = [];
        let cur = '';
        let inQuote = false;
        for (let char of line) {
          if (char === '"') inQuote = !inQuote;
          else if (char === sep && !inQuote) {
            cols.push(cur.trim());
            cur = '';
          } else cur += char;
        }
        cols.push(cur.trim());

        if (cols.length >= 5) {
          parsed.push({
            warga_id: cols[0],
            nama_warga: cols[1].replace(/^"|"$/g, ''),
            saldo_simpanan: Number(cols[2]) || 0,
            total_pinjaman: Number(cols[3]) || 0,
            sisa_pinjaman: Number(cols[4]) || 0,
          });
        }
      }

      if (parsed.length > 0) {
        setPreviewData(parsed);
      } else {
        alert('Gagal membaca data. Pastikan format file CSV benar.');
      }
      e.target.value = '';
    };
    reader.readAsText(file);
  };

  const executeImport = () => {
    if (!previewData) return;
    const res = importSPData(previewData);
    if (res.success) {
      alert(`✅ Sukses! Saldo awal untuk ${res.count} warga berhasil masuk.`);
      setPreviewData(null);
      setShowTools(false);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {/* Admin Tools Header (hidden; logic kept for future use) */}
      {showAdminImportTools && isAdmin && spAktif && (
        <div style={{ background: '#fff', borderRadius: '16px', padding: '12px 16px', boxShadow: '0 4px 12px rgba(0,0,0,0.05)', border: '1px solid #fecaca' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span style={{ fontSize: 18 }}>🛠️</span>
              <span style={{ fontWeight: 800, fontSize: 13, color: '#991b1b' }}>Import Saldo Awal (Admin)</span>
            </div>
            <button 
              onClick={() => { setShowTools(!showTools); setPreviewData(null); }}
              style={{ background: '#fef2f2', border: '1px solid #fecaca', padding: '6px 12px', borderRadius: '8px', fontSize: 11, fontWeight: 700, color: '#991b1b', cursor: 'pointer' }}
            >
              {showTools ? 'Tutup' : 'Mulai'}
            </button>
          </div>

          {showTools && !previewData && (
            <div style={{ marginTop: 12, paddingTop: 12, borderTop: '1px dashed #fecaca', display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <button 
                onClick={handleDownloadTemplate}
                style={{ flex: 1, minWidth: 140, background: '#fff', border: '1.5px solid #dc2626', color: '#dc2626', padding: '10px', borderRadius: '10px', fontSize: 11, fontWeight: 800, cursor: 'pointer' }}
              >
                📥 Download Template
              </button>
              <button 
                onClick={() => fileInputRef.current.click()}
                style={{ flex: 1, minWidth: 140, background: '#dc2626', color: '#fff', border: 'none', padding: '10px', borderRadius: '10px', fontSize: 11, fontWeight: 800, cursor: 'pointer' }}
              >
                📤 Upload CSV Terisi
              </button>
              <input type="file" ref={fileInputRef} onChange={handleFileUpload} accept=".csv" style={{ display: 'none' }} />
            </div>
          )}

          {previewData && (
            <div style={{ marginTop: 12, paddingTop: 12, borderTop: '1px dashed #fecaca' }}>
              <div style={{ fontSize: 12, fontWeight: 700, marginBottom: 8, color: '#1e293b' }}>
                Pratinjau Data ({previewData.length} warga):
              </div>
              <div style={{ overflowX: 'auto', maxHeight: 200, border: '1px solid #e2e8f0', borderRadius: 8, marginBottom: 12 }}>
                <table style={{ width: '100%', fontSize: 11, borderCollapse: 'collapse' }}>
                  <thead style={{ background: '#f8fafc', position: 'sticky', top: 0 }}>
                    <tr>
                      <th style={{ padding: 8, textAlign: 'left', borderBottom: '1px solid #e2e8f0' }}>Nama</th>
                      <th style={{ padding: 8, textAlign: 'right', borderBottom: '1px solid #e2e8f0' }}>Simpanan</th>
                      <th style={{ padding: 8, textAlign: 'right', borderBottom: '1px solid #e2e8f0' }}>Sisa Hutang</th>
                    </tr>
                  </thead>
                  <tbody>
                    {previewData.map((row, idx) => (
                      <tr key={idx}>
                        <td style={{ padding: 8, borderBottom: '1px solid #f1f5f9' }}>{row.nama_warga}</td>
                        <td style={{ padding: 8, borderBottom: '1px solid #f1f5f9', textAlign: 'right' }}>{row.saldo_simpanan.toLocaleString()}</td>
                        <td style={{ padding: 8, borderBottom: '1px solid #f1f5f9', textAlign: 'right', color: row.sisa_pinjaman > 0 ? '#dc2626' : 'inherit' }}>{row.sisa_pinjaman.toLocaleString()}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div style={{ display: 'flex', gap: 8 }}>
                <button onClick={executeImport} style={{ flex: 2, background: '#16a34a', color: '#fff', border: 'none', padding: '10px', borderRadius: '10px', fontSize: 12, fontWeight: 800, cursor: 'pointer' }}>
                  ✅ Simpan ke Sistem
                </button>
                <button onClick={() => setPreviewData(null)} style={{ flex: 1, background: '#f1f5f9', color: '#475569', border: 'none', padding: '10px', borderRadius: '10px', fontSize: 12, fontWeight: 700, cursor: 'pointer' }}>
                  Batal
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Tab Switcher Internal (disembunyikan bila komunitas simpanan saja) */}
      {pinjamanOn && <div style={{ 
        display: 'flex', 
        background: '#fff', 
        padding: '6px', 
        borderRadius: '16px', 
        boxShadow: '0 4px 12px rgba(0,0,0,0.05)',
        position: 'sticky',
        top: 'calc(64px + env(safe-area-inset-top, 0px))',
        zIndex: 5,
        gap: 6
      }}>
        <button 
          onClick={() => setActiveTab('simpanan')}
          style={{ 
            flex: 1, 
            padding: '10px', 
            borderRadius: '12px', 
            border: activeTab === 'simpanan' ? '1px solid #16a34a' : '1px solid #bbf7d0',
            background: activeTab === 'simpanan' ? 'linear-gradient(135deg, #16a34a 0%, #15803d 100%)' : '#ecfdf5',
            color: activeTab === 'simpanan' ? '#fff' : '#15803d',
            fontSize: 13,
            fontWeight: 900,
            cursor: 'pointer',
            transition: 'all 0.3s',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 8,
            boxShadow: activeTab === 'simpanan' ? '0 10px 20px rgba(22, 163, 74, 0.22)' : 'none'
          }}
        >
          💰 Simpanan
        </button>
        <button 
          onClick={() => setActiveTab('pinjaman')}
          style={{ 
            flex: 1, 
            padding: '10px', 
            borderRadius: '12px', 
            border: activeTab === 'pinjaman' ? '1px solid #dc2626' : '1px solid #fecdd3',
            background: activeTab === 'pinjaman' ? 'linear-gradient(135deg, #dc2626 0%, #be123c 100%)' : '#fff1f2',
            color: activeTab === 'pinjaman' ? '#fff' : '#be123c',
            fontSize: 13,
            fontWeight: 900,
            cursor: 'pointer',
            transition: 'all 0.3s',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 8,
            boxShadow: activeTab === 'pinjaman' ? '0 10px 20px rgba(220, 38, 38, 0.22)' : 'none'
          }}
        >
          🤝 Pinjaman
        </button>
      </div>}

      {/* Render the actual page based on tab */}
      <div>
        {activeTab === 'simpanan' || !pinjamanOn ? <SimpananPage /> : <PinjamanPage />}
      </div>
    </div>
  );
}
