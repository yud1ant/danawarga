import { useState } from 'react';
import useAppStore from '../store/appStore';
import { useShallow } from 'zustand/react/shallow';
import useAuthStore from '../store/authStore';
import { fmt, uid, resolveImageUrl } from '../utils';
import useUnggahBukti from '../lib/useUnggahBukti';
import { notifyApprovers } from '../lib/pushNotifications';
import { bungaJatuhTempo } from '../lib/bungaPinjaman';
import BelumAdaRekening from './BelumAdaRekening';
import { adaTujuanBayar } from '../lib/tujuanBayar';

export default function BayarTransferForm({ items, total, onClose }) {
  const { settings, kirimLaporanTransfer, activeCommunityId, loans } = useAppStore(useShallow(s => ({ settings: s.settings, kirimLaporanTransfer: s.kirimLaporanTransfer, activeCommunityId: s.activeCommunityId, loans: s.loans })));
  const { user, tenant_id: authTenantId } = useAuthStore();
  const [step, setStep] = useState('qris'); // qris -> upload
  const { bukti, mengunggah, galatUnggah, pilihFoto, batalkanUnggah } = useUnggahBukti('danawarga/bukti');
  const [loading, setLoading] = useState(false);
  const [galatKirim, setGalatKirim] = useState('');
  // Id tetap selama form terbuka, supaya menekan Kirim lagi tidak membuat laporan dobel.
  const [laporanId] = useState(() => uid());

  const realWargaId = user?.warga_id || user?.id;
  const currentTenantId = authTenantId && authTenantId !== 'default' && authTenantId !== 'local' ? authTenantId : activeCommunityId;

  const isAngsuran = items[0]?.jenis === 'angsuran';
  const [nominalInput, setNominalInput] = useState(isAngsuran ? (items[0]?.nominal || total) : total);
  
  // Smart Logic: Deteksi apakah user melunasi sisa pokok
  const principalMax = items[0]?.meta?.max || 0;
  const adminFeeFull = items[0]?.meta?.adminFeeFull || 0;
  const isPayingFull = nominalInput === principalMax && principalMax > 0;
  
  // Jika pelunasan, tambahkan biaya admin ke total bayar
  const currentAdminFee = isPayingFull ? adminFeeFull : 0;
  // Bunga jatuh tempo ikut dibayar bersama pokok (0 untuk pinjaman tanpa bunga).
  const loanForBunga = isAngsuran ? (loans || []).find(l => l.id === items[0]?.meta?.loan_id) : null;
  const currentBunga = loanForBunga && nominalInput > 0 ? bungaJatuhTempo(loanForBunga, Math.min(nominalInput, principalMax || nominalInput)) : 0;
  const totalToPay = nominalInput + currentAdminFee + currentBunga;

  const minNominal = isAngsuran ? 1 : (items[0]?.meta?.min || total); 
  const maxNominal = principalMax;
  const isLoanPayment = maxNominal > 0; // hanya pinjaman yang punya batas max

  const isTooSmall = isLoanPayment && nominalInput < minNominal;
  const isTooLarge = isLoanPayment && nominalInput > maxNominal;
  const isValid = !isTooSmall && !isTooLarge && nominalInput > 0;

  const handleNominalChange = (val) => {
    const n = parseInt(val.replace(/\D/g, '')) || 0;
    setNominalInput(n);
  };

  const submitBukti = async () => {
    if (loading || mengunggah) return;
    if (!currentTenantId || currentTenantId === 'default' || currentTenantId === 'local') {
      return alert('Komunitas belum terbaca. Silakan kembali ke Hub lalu buka komunitas lagi sebelum mengirim bukti transfer.');
    }
    if (!bukti) return alert('Upload foto bukti transfer terlebih dahulu');
    setLoading(true);
    setGalatKirim('');
    const id = laporanId;
    
    // Siapkan item untuk laporan
    const finalItems = [...items.filter(it => it.jenis !== 'biaya_admin' && it.jenis !== 'bunga')]; // Bersihkan biaya admin & bunga lama
    // Update nominal pokok sesuai input user
    finalItems[0] = { ...finalItems[0], nominal: nominalInput };
    if (currentBunga > 0) {
      finalItems.push({ jenis: 'bunga', label: `Bunga: ${loanForBunga?.tujuan || 'Pinjaman'}`, nominal: currentBunga, meta: { loan_id: items[0]?.meta?.loan_id } });
    }
    // Jika pelunasan, tambahkan biaya admin asli
    if (isPayingFull && adminFeeFull > 0) {
      finalItems.push({ jenis: 'biaya_admin', label: 'Biaya Admin (Pelunasan)', nominal: adminFeeFull, meta: { loan_id: items[0]?.meta?.loan_id } });
    }

    const rec = {
      id,
      tenant_id: currentTenantId,
      warga_id: realWargaId,
      nama: user.nama,
      items: finalItems,
      bukti: bukti,
      total: totalToPay,
      status: 'MENUNGGU_KONFIRMASI',
      created_at: new Date().toISOString(),
      submitted_at: new Date().toISOString()
    };
    const hasil = await kirimLaporanTransfer(rec);
    setLoading(false);
    if (!hasil.success) return setGalatKirim(hasil.msg);
    notifyApprovers({
      tenantId: currentTenantId,
      sender: user,
      roles: ['admin', 'bendahara'],
      title: 'Pembayaran Menunggu Konfirmasi',
      body: `${user?.nama || 'Warga'} mengirim bukti pembayaran ${fmt(totalToPay)}.`,
      url: '/transaksi',
    });
    setStep('success');
  };

  if (step === 'success') {
    return (
      <div data-selesai style={{ textAlign: 'center', padding: '20px 0' }}>
        <div style={{ fontSize: 60, marginBottom: 16 }}>✅</div>
        <h2 style={{ fontSize: 18, fontWeight: 800, color: '#1e293b', marginBottom: 8 }}>Bukti Terkirim!</h2>
        <p style={{ fontSize: 14, color: '#64748b', lineHeight: 1.6, marginBottom: 24 }}>
          Pembayaran Anda sedang <strong>menunggu verifikasi Admin</strong>.<br/>
          Status akan diperbarui secara otomatis.
        </p>
        <button className="btn-primary btn-block" onClick={onClose}>Selesai</button>
      </div>
    );
  }

  const adaTujuan = adaTujuanBayar(settings);

  if (step === 'qris') {
    return (
      <div>
        <h2 style={{ fontSize: 16, fontWeight: 700, marginBottom: 12, textAlign: 'center' }}>📱 Pembayaran Transfer</h2>
        
        <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: 8, padding: 16, marginBottom: 12 }}>
          <div style={{ fontSize: 11, fontWeight: 700, color: '#64748b', marginBottom: 8, textTransform: 'uppercase' }}>
            {items[0]?.jenis === 'angsuran' ? 'Nominal Pokok Angsuran:' : items[0]?.jenis === 'arisan' ? 'Nominal Setoran Arisan:' : 'Nominal Pembayaran:'}
          </div>
          <div style={{ position: 'relative' }}>
            <span style={{ position: 'absolute', left: 12, top: 11, fontWeight: 700, color: (isTooSmall || isTooLarge) ? '#ef4444' : '#1e293b' }}>Rp</span>
            <input 
              type="text" 
              inputMode="numeric"
              value={nominalInput.toLocaleString('id-ID')}
              onChange={e => handleNominalChange(e.target.value)}
              style={{ 
                width: '100%', padding: '10px 10px 10px 36px', fontSize: 18, fontWeight: 900, borderRadius: 12, 
                border: (isTooSmall || isTooLarge) ? '2px solid #ef4444' : '2px solid #cbd5e1', 
                color: (isTooSmall || isTooLarge) ? '#ef4444' : '#dc2626', outline: 'none',
                background: (isTooSmall || isTooLarge) ? '#fef2f2' : '#fff'
              }}
            />
          </div>
          {isLoanPayment && (
            <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 8 }}>
              <span style={{ fontSize: 10, color: '#64748b', fontWeight: 700 }}>Nominal fleksibel</span>
              <span style={{ fontSize: 10, color: isTooLarge ? '#ef4444' : '#64748b', fontWeight: isTooLarge ? 700 : 400 }}>Max: {fmt(maxNominal)}</span>
            </div>
          )}
          {isTooSmall && <div style={{ fontSize: 10, color: '#ef4444', marginTop: 4, fontWeight: 700 }}>⚠ Masukkan nominal pembayaran</div>}
          {isTooLarge && <div style={{ fontSize: 10, color: '#ef4444', marginTop: 4, fontWeight: 700 }}>⚠ Nominal melebihi sisa hutang</div>}
        </div>

        <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: 8, padding: 12, marginBottom: 12 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, padding: '3px 0' }}>
            <span>{items[0].label}</span><span style={{ fontWeight: 600 }}>{fmt(nominalInput)}</span>
          </div>
          {currentBunga > 0 && (
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, padding: '3px 0', color: '#b45309' }}>
              <span>Bunga pinjaman{isPayingFull ? ' (sisa bunga)' : ''}</span><span style={{ fontWeight: 600 }}>{fmt(currentBunga)}</span>
            </div>
          )}
          {isPayingFull && adminFeeFull > 0 && (
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, padding: '3px 0', color: '#16a34a' }}>
              <span>Biaya Admin (Pelunasan)</span><span style={{ fontWeight: 600 }}>{fmt(adminFeeFull)}</span>
            </div>
          )}
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, padding: '8px 0 0', marginTop: 8, borderTop: '1px dashed #cbd5e1', fontWeight: 800 }}>
            <span>TOTAL TRANSFER</span><span style={{ color: '#1d4ed8' }}>{fmt(totalToPay)}</span>
          </div>
        </div>
        
        {settings?.qris_image && (
          <div style={{ marginBottom: 12 }}>
            <div style={{ fontSize: 12, fontWeight: 700, color: '#64748b', marginBottom: 6, textAlign: 'center' }}>Scan QR Code</div>
            <img src={resolveImageUrl(settings.qris_image)} style={{ width: '100%', maxWidth: 200, height: 'auto', margin: '0 auto 8px', display: 'block', borderRadius: 8, border: '1px solid #e2e8f0' }} alt="QRIS" />
          </div>
        )}
        
        {settings?.rek_aktif && settings?.rek_nomor && (
          <div style={{ background: '#eff6ff', borderRadius: 8, padding: '10px 12px', marginBottom: 12 }}>
            <div style={{ fontSize: 11, fontWeight: 700, color: '#1d4ed8', marginBottom: 4 }}>Transfer via Rekening Bank</div>
            <div style={{ fontSize: 13, fontWeight: 700, color: '#1e293b' }}>{settings.rek_bank}</div>
            <div style={{ fontSize: 16, fontWeight: 700, color: '#1e293b', letterSpacing: '1px', margin: '2px 0' }}>{settings.rek_nomor}</div>
            <div style={{ fontSize: 12, color: '#64748b' }}>a.n. {settings.rek_nama}</div>
          </div>
        )}
        
        {adaTujuan
          ? <div style={{ fontSize: 12, color: '#64748b', textAlign: 'center', marginBottom: 16 }}>Transfer tepat {fmt(totalToPay)} sesuai nominal di atas</div>
          : <BelumAdaRekening kerangka />}
        <button 
          className="btn-primary btn-block" 
          disabled={!isValid || !adaTujuan}
          style={{ opacity: isValid && adaTujuan ? 1 : 0.45, cursor: isValid && adaTujuan ? 'pointer' : 'not-allowed', filter: adaTujuan ? 'none' : 'grayscale(1)' }}
          onClick={() => setStep('upload')}
        >
          Sudah Transfer, Upload Bukti →
        </button>
        <button className="btn-ghost btn-block" style={{ marginTop: 4 }} onClick={onClose}>Batal</button>
      </div>
    );
  }

  return (
    <div data-sibuk={loading}>
      <h2 style={{ fontSize: 16, fontWeight: 700, marginBottom: 12 }}>📎 Upload Bukti Transfer</h2>
      {bukti && !mengunggah && <img src={resolveImageUrl(bukti, 'thumb')} style={{ width: '100%', maxWidth: 300, height: 'auto', borderRadius: 8, marginBottom: 12, display: 'block' }} alt="Bukti" />}
      <label style={{ display: 'block', border: '2px dashed #e2e8f0', borderRadius: 8, padding: '20px', textAlign: 'center', cursor: 'pointer', marginBottom: 12 }}>
        <div style={{ fontSize: 24, marginBottom: 4 }}>📷</div>
        <div style={{ fontSize: 13, color: '#64748b' }}>{mengunggah ? 'Mengunggah foto...' : (bukti ? 'Ganti foto bukti' : 'Foto bukti transfer')}</div>
        <input type="file" accept="image/*" style={{ display: 'none' }} disabled={loading} onChange={e => pilihFoto(e)} />
      </label>
      {(galatUnggah || galatKirim) && (
        <div className="alert-w" role="alert" style={{ fontSize: 12, lineHeight: 1.5, marginBottom: 12 }}>{galatUnggah || galatKirim}</div>
      )}
      <button 
        className="btn-primary btn-block" 
        onClick={submitBukti} 
        disabled={loading || mengunggah || !bukti}
        style={{ 
          opacity: (loading || mengunggah || !bukti) ? 0.5 : 1, 
          cursor: (loading || mengunggah || !bukti) ? 'not-allowed' : 'pointer',
          filter: (loading || mengunggah || !bukti) ? 'grayscale(0.5)' : 'none'
        }}
      >
        {loading ? 'Mengirim...' : mengunggah ? 'Tunggu foto selesai...' : !bukti ? 'Silakan Upload Bukti' : 'Kirim Bukti Transfer'}
      </button>
      <button className="btn-ghost btn-block" style={{ marginTop: 4 }} onClick={() => { batalkanUnggah(); setGalatKirim(''); setStep('qris'); }} disabled={loading}>← Kembali</button>
    </div>
  );
}
