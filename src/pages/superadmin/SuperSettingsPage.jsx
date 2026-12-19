import { useState, useEffect } from 'react';
import useAppStore from '../../store/appStore';
import { useShallow } from 'zustand/react/shallow';
import { fmt, fmtDate, compressImage, ls } from '../../utils';

export default function SuperSettingsPage() {
  const { superSettings, setSuperSettings, platformDonations, setPlatformDonations } = useAppStore(useShallow(s => ({ superSettings: s.superSettings, setSuperSettings: s.setSuperSettings, platformDonations: s.platformDonations, setPlatformDonations: s.setPlatformDonations })));
  const [qris, setQris] = useState(superSettings.qris || '');
  const [msg, setMsg] = useState(superSettings.msg || '');
  const [viewBukti, setViewBukti] = useState(null);
  const [resetArmed, setResetArmed] = useState(false);

  // Force refresh from localStorage to ensure we see all global donations
  useEffect(() => {
    const saved = ls.g('platformDonations', []);
    setPlatformDonations(saved);
  }, []);

  const handleSave = () => {
    setSuperSettings({ qris, msg });
    alert('Pengaturan Super Admin berhasil disimpan!');
  };

  const handleUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const b64 = await compressImage(file);
    setQris(b64);
  };

  const totalDukungan = platformDonations.reduce((s, d) => s + d.nominal, 0);

  const handleFactoryReset = () => {
    if (!resetArmed) {
      setResetArmed(true);
      return;
    }
    
    // Hapus SEMUA isi localStorage tanpa kecuali
    localStorage.clear();
    sessionStorage.clear();
    
    // Force hard navigation keluar dari React SPA
    window.location.replace('/register');
  };

  return (
    <div style={{ paddingBottom: 40 }}>
      {/* Overlay Bukti */}
      {viewBukti && (
        <div onClick={() => setViewBukti(null)} style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,.9)', zIndex: 9999, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: 20, cursor: 'pointer' }}>
          <img src={viewBukti} style={{ maxWidth: '100%', maxHeight: '80vh', borderRadius: 12, objectFit: 'contain', boxShadow: '0 0 40px rgba(0,0,0,.5)' }} alt="Bukti Transfer" />
          <div style={{ color: '#fff', marginTop: 16, fontWeight: 700 }}>Bukti Transfer Dukungan</div>
          <div style={{ color: '#94a3b8', fontSize: 12, marginTop: 4 }}>Ketuk di mana saja untuk menutup</div>
        </div>
      )}

      <div style={{ background: 'linear-gradient(135deg, #1e1b4b, #312e81)', padding: '32px 24px', color: 'white', borderRadius: '0 0 32px 32px', marginBottom: 28, boxShadow: '0 10px 30px rgba(0,0,0,.2)' }}>
        <div style={{ fontSize: 13, opacity: 0.8, marginBottom: 4, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '1px' }}>Total Pendapatan SaaS</div>
        <div style={{ fontSize: 36, fontWeight: 900 }}>{fmt(totalDukungan)}</div>
        <div style={{ fontSize: 12, marginTop: 8, opacity: 0.7 }}>Akumulasi dari {platformDonations.length} dukungan warga</div>
      </div>

      <div style={{ padding: '0 16px', display: 'flex', flexDirection: 'column', gap: 28 }}>
        
        {/* Config Section */}
        <div style={{ background: '#ffffff', borderRadius: 24, padding: 28, boxShadow: '0 4px 20px rgba(0,0,0,.05)', border: '1px solid rgba(0,0,0,.05)' }}>
          <h3 style={{ fontSize: 18, fontWeight: 800, margin: '0 0 20px 0', color: '#1e293b', display: 'flex', alignItems: 'center', gap: 10 }}>
            <span style={{ background: '#eff6ff', padding: '8px', borderRadius: '10px', fontSize: 18 }}>⚙️</span> Platform Setting
          </h3>
          
          <div style={{ marginBottom: 20 }}>
            <label style={{ display: 'block', fontSize: 12, fontWeight: 700, color: '#64748b', marginBottom: 8, textTransform: 'uppercase' }}>Pesan Dukungan (Public)</label>
            <textarea 
              style={{ width: '100%', padding: '14px', borderRadius: 12, border: '2px solid #f1f5f9', background: '#f8fafc', fontSize: 14, color: '#1e293b', outline: 'none', transition: 'border-color .2s', boxSizing: 'border-box' }}
              value={msg} 
              onChange={e => setMsg(e.target.value)} 
              rows={3} 
              placeholder="Tulis pesan ajakan donasi..."
            />
          </div>

          <div style={{ marginBottom: 24 }}>
            <label style={{ display: 'block', fontSize: 12, fontWeight: 700, color: '#64748b', marginBottom: 8, textTransform: 'uppercase' }}>QRIS DanaWarga (Global)</label>
            <div style={{ border: '2px dashed #e2e8f0', borderRadius: 16, padding: 24, textAlign: 'center', background: '#f8fafc', transition: 'all .2s' }}>
              {qris ? (
                <div style={{ position: 'relative', display: 'inline-block' }}>
                  <img src={qris} style={{ width: 180, height: 'auto', borderRadius: 12, boxShadow: '0 10px 25px rgba(0,0,0,.1)', marginBottom: 12, background: '#fff', padding: 10 }} alt="QRIS Super" />
                </div>
              ) : (
                <div style={{ padding: '30px 0' }}>
                  <div style={{ fontSize: 48, marginBottom: 12 }}>🖼️</div>
                  <div style={{ fontSize: 14, color: '#94a3b8' }}>Belum ada QRIS yang diupload</div>
                </div>
              )}
              
              <div style={{ marginTop: 12 }}>
                <input 
                  type="file" 
                  id="qris-upload"
                  accept="image/*" 
                  onChange={handleUpload} 
                  style={{ display: 'none' }} 
                />
                <label htmlFor="qris-upload" style={{ display: 'inline-block', padding: '10px 20px', background: '#fff', border: '2px solid #e2e8f0', borderRadius: 10, fontSize: 13, fontWeight: 700, color: '#1e293b', cursor: 'pointer', transition: 'all .2s' }}>
                  {qris ? '🔄 Ganti QRIS' : '📤 Upload QRIS'}
                </label>
              </div>
            </div>
          </div>

          <button className="btn-primary btn-block" style={{ padding: '16px', fontSize: 15, fontWeight: 800, borderRadius: 14, boxShadow: '0 4px 12px rgba(220,38,38,.2)' }} onClick={handleSave}>
            Simpan Perubahan
          </button>
        </div>

        {/* Donations Log */}
        <div style={{ paddingBottom: 20 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
            <h3 style={{ fontSize: 18, fontWeight: 800, color: '#f8fafc', margin: 0 }}>💰 Log Dukungan Masuk</h3>
            <span style={{ background: '#312e81', color: '#e2e8f0', padding: '4px 10px', borderRadius: 8, fontSize: 11, fontWeight: 700 }}>{platformDonations.length} Transaksi</span>
          </div>

          {platformDonations.length === 0 ? (
            <div style={{ background: 'rgba(255,255,255,.05)', borderRadius: 20, padding: 40, textAlign: 'center', color: '#64748b', border: '2px dashed rgba(255,255,255,.1)' }}>
              Belum ada dukungan yang masuk.
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              {platformDonations.map(d => (
                <div key={d.id} style={{ background: '#ffffff', borderRadius: 20, padding: 20, boxShadow: '0 4px 15px rgba(0,0,0,.05)', border: '1px solid rgba(0,0,0,.05)' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 }}>
                    <div style={{ flex: 1 }}>
                      <div style={{ fontWeight: 800, fontSize: 15, color: '#1e293b' }}>{d.nama}</div>
                      <div style={{ fontSize: 11, color: '#64748b', marginTop: 4, display: 'flex', gap: 8 }}>
                        <span>📅 {fmtDate(d.created_at?.slice(0, 10))}</span>
                        <span>🏢 {d.community_id}</span>
                      </div>
                      <div style={{ fontSize: 13, color: '#475569', marginTop: 10, padding: '8px 12px', background: '#f1f5f9', borderRadius: 8, fontStyle: 'italic' }}>
                        "{d.pesan}"
                      </div>
                    </div>
                    <div style={{ textAlign: 'right' }}>
                      <div style={{ fontWeight: 900, color: '#059669', fontSize: 16 }}>+{fmt(d.nominal)}</div>
                      {d.bukti && (
                        <button 
                          onClick={() => setViewBukti(d.bukti)}
                          style={{ marginTop: 8, padding: '6px 12px', background: '#eff6ff', color: '#1d4ed8', border: 'none', borderRadius: 8, fontSize: 11, fontWeight: 700, cursor: 'pointer' }}
                        >
                          👁️ Bukti
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Factory Reset Section */}
        <div style={{ background: resetArmed ? '#7f1d1d' : '#fef2f2', borderRadius: 24, padding: 28, boxShadow: '0 4px 20px rgba(0,0,0,.05)', border: resetArmed ? '2px solid #ef4444' : '1px solid #fca5a5', marginTop: 8, transition: 'all .3s' }}>
          <h3 style={{ fontSize: 18, fontWeight: 800, margin: '0 0 10px 0', color: resetArmed ? '#fca5a5' : '#991b1b', display: 'flex', alignItems: 'center', gap: 10 }}>
            <span style={{ fontSize: 18 }}>🚨</span> Danger Zone
          </h3>
          <p style={{ fontSize: 13, color: resetArmed ? '#fecaca' : '#b91c1c', marginBottom: 20 }}>
            {resetArmed 
              ? '⚠️ PERINGATAN: Klik sekali lagi untuk menghapus SEMUA data secara permanen. Tidak bisa dibatalkan!'
              : <>Tindakan ini akan menghapus <strong>semua data secara permanen</strong>, termasuk semua tenant, data user, kas, dan transaksi. Aplikasi akan kembali seperti saat baru pertama kali diinstall.</>
            }
          </p>
          <div style={{ display: 'flex', gap: 12 }}>
            <button 
              onClick={handleFactoryReset}
              style={{ 
                flex: 1, background: resetArmed ? '#ef4444' : '#dc2626', padding: '16px', fontSize: 15, fontWeight: 800, 
                borderRadius: 14, boxShadow: '0 4px 12px rgba(220,38,38,.2)', border: 'none', cursor: 'pointer', color: 'white',
                animation: resetArmed ? 'pulse 1s infinite' : 'none'
              }}
            >
              {resetArmed ? '💣 KONFIRMASI — HAPUS SEMUA DATA' : '🔥 Factory Reset Aplikasi'}
            </button>
            {resetArmed && (
              <button 
                onClick={() => setResetArmed(false)}
                style={{ padding: '16px 24px', fontSize: 14, fontWeight: 700, borderRadius: 14, background: 'rgba(255,255,255,.2)', color: '#fff', border: 'none', cursor: 'pointer' }}
              >
                Batal
              </button>
            )}
          </div>
        </div>

      </div>
    </div>
  );
}
