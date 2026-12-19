import { useState } from 'react';
import useAppStore from '../store/appStore';
import { useShallow } from 'zustand/react/shallow';
import useAuthStore from '../store/authStore';
import { fmt, compressImage, resolveImageUrl } from '../utils';
import { uploadImage } from '../lib/mediaUpload';
import RupiahInput from '../components/RupiahInput';

export default function SupportPage() {
  const { superSettings, addPlatformDonation } = useAppStore(useShallow(s => ({ superSettings: s.superSettings, addPlatformDonation: s.addPlatformDonation })));
  const { user } = useAuthStore();
  
  const [step, setStep] = useState('input'); // input -> qris -> upload -> done
  const [nominal, setNominal] = useState('25000');
  const [pesan, setPesan] = useState('');
  const [bukti, setBukti] = useState('');

  const submitBukti = () => {
    if (!bukti) return alert('Upload foto bukti transfer terlebih dahulu');
    const realWargaId = user?.warga_id || user?.id;
    const finalLabel = pesan ? `${user?.nama || 'Donatur'} - ${pesan}` : (user?.nama || 'Donatur');

    addPlatformDonation({
      warga_id: realWargaId,
      nama: user?.nama || 'Unknown',
      nominal: +nominal,
      pesan: finalLabel,
      bukti,
      community_id: useAppStore.getState().activeCommunityId
    });
    setStep('done');
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      {step === 'input' && (
        <div className="card" style={{ padding: 24 }}>
          <div style={{ textAlign: 'center', marginBottom: 24 }}>
            <div style={{ fontSize: 60, marginBottom: 12 }}>🚀</div>
            <div style={{ fontSize: 20, fontWeight: 900, color: '#1e293b' }}>Support DanaWarga</div>
            <div style={{ fontSize: 13, color: '#64748b', marginTop: 8, lineHeight: 1.6 }}>
              {superSettings?.msg || 'Dukung pengembangan DanaWarga agar tetap gratis dan bisa melayani lebih banyak warga di seluruh Indonesia.'}
            </div>
          </div>

          <div className="form-group">
            <label style={{ fontWeight: 800 }}>Pilih Nominal Dukungan</label>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginTop: 8 }}>
              {[10000, 25000, 50000, 100000].map(n => (
                <button key={n} type="button" onClick={() => setNominal(String(n))} 
                  style={{ padding: '12px 0', fontSize: 14, fontWeight: 800, background: nominal === String(n) ? '#1e1b4b' : '#f8fafc', border: '2px solid', borderColor: nominal === String(n) ? '#1e1b4b' : '#e2e8f0', borderRadius: 12, cursor: 'pointer', color: nominal === String(n) ? '#fff' : '#64748b', transition: 'all 0.2s' }}>
                  {fmt(n)}
                </button>
              ))}
            </div>
            <div style={{ marginTop: 12 }}>
              <RupiahInput inputMode="numeric" value={nominal} onChange={e => setNominal(e.target.value)} placeholder="Nominal lainnya..." style={{ width: '100%', padding: '12px 16px', fontSize: 15, fontWeight: 700, borderRadius: 12, border: '2px solid #e2e8f0', boxSizing: 'border-box' }} />
            </div>
          </div>

          <div className="form-group" style={{ marginTop: 20 }}>
            <label style={{ fontWeight: 800 }}>Pesan Semangat (Opsional)</label>
            <textarea value={pesan} onChange={e => setPesan(e.target.value)} placeholder="Tuliskan pesan atau masukan untuk pengembang..." rows={3} style={{ width: '100%', padding: '12px 16px', fontSize: 13, borderRadius: 12, border: '2px solid #e2e8f0', boxSizing: 'border-box' }}></textarea>
          </div>

          <button 
            className="btn-primary btn-block" 
            disabled={!nominal || +nominal <= 0}
            style={{ 
              marginTop: 10, padding: '16px', borderRadius: 16, fontSize: 16, 
              background: 'linear-gradient(135deg, #1e1b4b, #312e81)',
              opacity: (!nominal || +nominal <= 0) ? 0.5 : 1,
              cursor: (!nominal || +nominal <= 0) ? 'not-allowed' : 'pointer'
            }} 
            onClick={() => setStep('qris')}
          >
            {!nominal || +nominal <= 0 ? 'Masukkan Nominal' : 'Lanjutkan Dukungan →'}
          </button>
        </div>
      )}

      {step === 'qris' && (
        <div className="card" style={{ padding: 24, textAlign: 'center' }}>
          <div style={{ fontWeight: 800, fontSize: 16, marginBottom: 20 }}>Scan QRIS untuk Dukungan</div>
          
          <div style={{ background: '#f8fafc', borderRadius: 16, padding: 20, marginBottom: 24, border: '1px solid #e2e8f0' }}>
            <div style={{ fontSize: 12, color: '#64748b', marginBottom: 4 }}>Nominal Dukungan</div>
            <div style={{ fontSize: 28, fontWeight: 900, color: '#1e1b4b' }}>{fmt(+nominal)}</div>
          </div>
          
          {superSettings?.qris ? (
            <div style={{ marginBottom: 24 }}>
              <img src={superSettings.qris} style={{ width: '100%', maxWidth: 240, height: 'auto', margin: '0 auto', display: 'block', borderRadius: 16, border: '4px solid #fff', boxShadow: '0 10px 25px rgba(0,0,0,0.05)' }} alt="QRIS Support" />
              <div style={{ fontSize: 12, color: '#94a3b8', marginTop: 12 }}>Klik gambar untuk memperbesar</div>
            </div>
          ) : (
            <div className="alert-w" style={{ marginBottom: 24 }}>⚠ QRIS Support belum diatur oleh pengembang.</div>
          )}
          
          <button className="btn-primary btn-block" style={{ background: '#1e1b4b' }} onClick={() => setStep('upload')}>Sudah Bayar, Upload Bukti →</button>
          <button className="btn-ghost btn-block" style={{ marginTop: 8 }} onClick={() => setStep('input')}>← Kembali</button>
        </div>
      )}

      {step === 'upload' && (
        <div className="card" style={{ padding: 24 }}>
          <div style={{ fontWeight: 800, fontSize: 16, marginBottom: 16 }}>📎 Konfirmasi Dukungan</div>
          <p style={{ fontSize: 13, color: '#64748b', marginBottom: 20 }}>Silakan upload bukti transfer agar pengembang bisa mendata dukungan Anda.</p>
          
          {bukti && <img src={resolveImageUrl(bukti, 'thumb')} style={{ width: '100%', maxWidth: 300, height: 'auto', borderRadius: 12, marginBottom: 16, display: 'block' }} alt="Bukti" />}
          
          <label style={{ display: 'block', border: '2px dashed #e2e8f0', borderRadius: 16, padding: '30px', textAlign: 'center', cursor: 'pointer', marginBottom: 20, background: '#f8fafc' }}>
            <div style={{ fontSize: 32, marginBottom: 8 }}>📷</div>
            <div style={{ fontSize: 14, fontWeight: 700, color: '#475569' }}>{bukti ? 'Ganti Foto Bukti' : 'Upload Foto Bukti'}</div>
            <input type="file" accept="image/*" style={{ display: 'none' }} onChange={async e => {
              const file = e.target.files[0]; if (!file) return;
              try {
                const media = await uploadImage(file, { folder: 'danawarga/support', maxW: 1000, maxH: 1000 });
                setBukti(media);
              } catch(err) { alert('Gagal mengupload gambar'); }
            }} />
          </label>

          <button 
            className="btn-primary btn-block" 
            disabled={!bukti}
            style={{ 
              background: '#1e1b4b',
              opacity: !bukti ? 0.5 : 1,
              cursor: !bukti ? 'not-allowed' : 'pointer'
            }} 
            onClick={submitBukti}
          >
            {!bukti ? 'Silakan Upload Bukti' : 'Kirim Bukti Dukungan'}
          </button>
          <button className="btn-ghost btn-block" style={{ marginTop: 8 }} onClick={() => setStep('qris')}>← Kembali</button>
        </div>
      )}

      {step === 'done' && (
        <div className="card" style={{ textAlign: 'center', padding: '40px 24px' }}>
          <div style={{ fontSize: 64, marginBottom: 16 }}>🙏</div>
          <div style={{ fontSize: 22, fontWeight: 900, color: '#1e1b4b', marginBottom: 12 }}>Terima Kasih Banyak!</div>
          <div style={{ fontSize: 14, color: '#64748b', lineHeight: 1.6, marginBottom: 32 }}>
            Dukungan Anda sangat berarti bagi kelangsungan DanaWarga. Kami akan terus berupaya memberikan layanan terbaik untuk warga Indonesia.
          </div>
          <button className="btn-primary" style={{ padding: '12px 30px', borderRadius: 12, background: '#1e1b4b' }} onClick={() => { setStep('input'); setBukti(''); setPesan(''); }}>Kembali</button>
        </div>
      )}
    </div>
  );
}
