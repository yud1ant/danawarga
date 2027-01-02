import { useState } from 'react';
import useAppStore from '../store/appStore';
import { useShallow } from 'zustand/react/shallow';
import useAuthStore from '../store/authStore';
import { fmt, uid, resolveImageUrl } from '../utils';
import useUnggahBukti from '../lib/useUnggahBukti';
import { notifyApprovers } from '../lib/pushNotifications';
import { bungaJatuhTempo } from '../lib/bungaPinjaman';
import BelumAdaRekening from './BelumAdaRekening';
import KembaliTutup from './KembaliTutup';
import HalamanForm, { Angka, FotoBukti, Kolom, TujuanTransfer } from './HalamanForm';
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
      <HalamanForm judul="Bayar angsuran" kaki={<button type="button" className="hd-buat" onClick={onClose}>Selesai</button>}>
        <section data-selesai className="hf-kartu hf-selesai">
          <svg viewBox="0 0 24 24" width="56" height="56" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M8 12.5l2.8 2.8L16.5 9.5" /></svg>
          <b>Bukti terkirim</b>
          <p>Pembayaran {fmt(totalToPay)} sedang diperiksa pengurus. Sisa pinjaman berkurang setelah disetujui.</p>
        </section>
      </HalamanForm>
    );
  }

  const adaTujuan = adaTujuanBayar(settings);
  const totalKaki = <div><small>Total transfer</small><b>{fmt(totalToPay)}</b></div>;

  if (step === 'qris') {
    const salah = isTooLarge ? `Melebihi sisa pinjaman ${fmt(maxNominal)}.` : isTooSmall ? 'Isi jumlah yang dibayar.' : '';
    return (
      <HalamanForm
        judul="Bayar angsuran" ket="Langkah 1 dari 2: transfer"
        kaki={<>{totalKaki}<button type="button" className="hd-buat" disabled={!isValid || !adaTujuan} onClick={() => setStep('upload')}>Sudah transfer</button></>}
      >
        <section className="hf-kartu">
          <Kolom label="Jumlah pokok yang dibayar" salah={salah} ket={isLoanPayment ? `Sisa pinjaman ${fmt(maxNominal)}. Jumlahnya boleh diubah.` : ''}>{id => (
            <div className="hf-uang">
              <input id={id} className="hf-besar" type="text" inputMode="numeric" autoComplete="off" placeholder="0" value={nominalInput ? nominalInput.toLocaleString('id-ID') : ''} onChange={e => handleNominalChange(e.target.value)} />
              {isLoanPayment && !isPayingFull && <button type="button" onClick={() => setNominalInput(maxNominal)}>Lunasi</button>}
            </div>
          )}</Kolom>
        </section>
        <section className="hf-kartu">
          <Angka baris={[
            ['Pokok angsuran', fmt(nominalInput)],
            currentBunga > 0 && [isPayingFull ? 'Sisa bunga' : 'Bunga', fmt(currentBunga)],
            currentAdminFee > 0 && ['Biaya admin pelunasan', fmt(currentAdminFee)],
            ['Total transfer', fmt(totalToPay), 'jumlah'],
          ]} />
        </section>
        {settings?.rek_aktif && settings?.rek_nomor && <TujuanTransfer label={`Transfer ke ${settings.rek_bank || 'rekening'}`} nomor={settings.rek_nomor} atasNama={settings.rek_nama} />}
        {settings?.qris_image && (
          <section className="hf-kartu">
            <span className="hf-label">Atau scan QRIS</span>
            <img className="hf-qris" src={resolveImageUrl(settings.qris_image)} alt="QRIS komunitas" />
          </section>
        )}
        {!adaTujuan && <BelumAdaRekening kerangka />}
      </HalamanForm>
    );
  }

  const mundur = () => {
    if (loading) return;
    batalkanUnggah();
    setGalatKirim('');
    setStep('qris');
  };
  return (
    <div className="hf-bungkus" data-sibuk={loading}>
      <KembaliTutup onTutup={mundur} />
      <HalamanForm
        judul="Bayar angsuran" ket="Langkah 2 dari 2: kirim bukti"
        kaki={<>{totalKaki}<button type="button" className="hd-buat" disabled={loading || mengunggah || !bukti} onClick={submitBukti}>{loading ? 'Mengirim...' : mengunggah ? 'Menunggu foto...' : 'Kirim bukti'}</button></>}
      >
        <section className="hf-kartu">
          <FotoBukti label="Foto bukti transfer" bukti={bukti} mengunggah={mengunggah} galat={galatUnggah || galatKirim} mati={loading} onPilih={pilihFoto} />
        </section>
        <p className="hf-teks">Sisa pinjaman berkurang setelah pengurus memeriksa buktinya.</p>
      </HalamanForm>
    </div>
  );
}
