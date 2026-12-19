import { useState } from 'react';
import useAppStore from '../store/appStore';
import { JENIS_KOMUNITAS_OPTS, SEBUTAN_ANGGOTA_OPTS, SEBUTAN_KOORDINATOR_OPTS } from '../constants';
import { fmt, mergeFundSettingsWithoutSaldo, resolveImageUrl } from '../utils';
import { uploadImage } from '../lib/mediaUpload';
import CustomSelect from '../components/CustomSelect';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import { migrateToSupabase } from '../lib/supabaseInit';
import { loadFromSupabase } from '../lib/supabaseSync';
import AdminSettingsGuide from '../components/AdminSettingsGuide';
import { getTalanganOutstanding } from '../lib/withdrawalLiquidity';
import { MASA_TENGGANG_HARI } from '../lib/tunggakanPinjaman';
import { DEFAULT_BATAS_CASH_PINJAMAN, getBatasCashPinjaman } from '../lib/batasCashPinjaman';
import RupiahInput from '../components/RupiahInput';

const SHOW_HIDDEN_SETTINGS_SECTIONS = false;

const normalizeSlide = slide => {
  if (typeof slide === 'string') return { url: slide, media: null, caption: '' };
  return { 
    url: slide?.media?.url || slide?.url || '', 
    media: slide?.media || null,
    caption: slide?.caption || '' 
  };
};

const OLD_BIRTHDAY_TEMPLATE = 'Selamat ulang tahun untuk {nama}. Semoga sehat, berkah, dan selalu guyub bersama warga.';
const DEFAULT_BIRTHDAY_TEMPLATE = 'Selamat ulang tahun untuk {nama} - tanggal {tanggal}. Semoga sehat, berkah, dan selalu guyub bersama warga.';
const normalizeBirthdayTemplate = template => {
  if (!template || template === OLD_BIRTHDAY_TEMPLATE) return DEFAULT_BIRTHDAY_TEMPLATE;
  return template;
};

// ── Cloud Sync Tab Component ────────────────────────────────────
function CloudSyncTab({ activeCommunityId }) {
  const [status, setStatus] = useState(null); // null=idle, 'loading'=checking, 'ok'=connected, 'error'=failed
  const [migrating, setMigrating] = useState(false);
  const [pulling, setPulling] = useState(false);
  const [msg, setMsg] = useState('');

  const checkConnection = async () => {
    setStatus('loading');
    setMsg('');
    try {
      if (!isSupabaseConfigured()) {
        setStatus('error');
        setMsg('Supabase belum dikonfigurasi. Cek file .env.local');
        return;
      }
      // Try a simple query
      const { error } = await supabase.from('komunitas').select('id').limit(1);
      if (error) {
        setStatus('error');
        setMsg(`Koneksi gagal: ${error.message}`);
      } else {
        setStatus('ok');
        setMsg('Supabase terhubung! ✅');
      }
    } catch (err) {
      setStatus('error');
      setMsg(`Error: ${err.message}`);
    }
  };

  const handleMigrate = async () => {
    if (!window.confirm('Push semua data dari browser ini ke Supabase Cloud?\n\nData di Supabase akan ditimpa/ditambahkan. Lanjutkan?')) return;
    setMigrating(true);
    setMsg('Mengirim data ke cloud...');
    try {
      const state = useAppStore.getState();
      const ok = await migrateToSupabase(state);
      if (ok) {
        setMsg('✅ Semua data berhasil dimigrasi ke Supabase Cloud!');
      } else {
        setMsg('❌ Migrasi gagal. Cek console browser (F12) untuk detail error.');
      }
    } catch (err) {
      setMsg(`❌ Error: ${err.message}`);
    }
    setMigrating(false);
  };

  const handlePull = async () => {
    if (!window.confirm('Tarik data dari Supabase Cloud ke browser ini?\n\nData lokal akan ditimpa dengan data dari cloud. Lanjutkan?')) return;
    setPulling(true);
    setMsg('Menarik data dari cloud...');
    try {
      const data = await loadFromSupabase(activeCommunityId);
      if (data) {
        const store = useAppStore.getState();
        const updates = {};
        if (data.wargaList?.length) updates.wargaList = data.wargaList;
        if (data.settings) updates.settings = { ...store.settings, ...data.settings };
        if (data.funds?.length) updates.funds = data.funds;
        if (data.txns?.length) updates.txns = data.txns;
        if (data.loans?.length) updates.loans = data.loans;
        if (data.payments?.length) updates.payments = data.payments;
        if (data.withdrawals?.length) updates.withdrawals = data.withdrawals;
        if (data.arisans?.length) updates.arisans = data.arisans;
        if (data.kataWarga?.length) updates.kataWarga = data.kataWarga;
        if (data.nomorPenting?.length) updates.nomorPenting = data.nomorPenting;
        if (data.broadcasts?.length) updates.broadcasts = data.broadcasts;
        if (data.pollingList?.length) updates.pollingList = data.pollingList;
        if (data.familyGroups?.length) updates.familyGroups = data.familyGroups;
        if (data.adminNotifs?.length) updates.adminNotifs = data.adminNotifs;
        if (data.transferReports?.length) updates.transferReports = data.transferReports;
        store.setState(updates);
        setMsg(`✅ Data berhasil ditarik dari cloud! (${Object.keys(updates).length} tabel)`);
      } else {
        setMsg('⚠️ Tidak ada data di cloud, atau koneksi gagal.');
      }
    } catch (err) {
      setMsg(`❌ Error: ${err.message}`);
    }
    setPulling(false);
  };

  const statusColor = status === 'ok' ? '#16a34a' : status === 'error' ? '#dc2626' : '#64748b';
  const statusText = status === 'loading' ? '⏳ Mengecek...' : status === 'ok' ? '🟢 Terhubung' : status === 'error' ? '🔴 Gagal' : '⚪ Belum dicek';

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <div className="card" style={{ padding: 24 }}>
        <h3 className="sec-title" style={{ padding: 0, background: 'none', border: 'none', marginBottom: 16 }}>☁️ Sinkronisasi Cloud (Supabase)</h3>
        <div style={{ fontSize: 13, color: '#64748b', marginBottom: 16, lineHeight: 1.6 }}>
          Sinkronkan data antar perangkat. Data disimpan di Supabase Cloud agar bisa diakses dari HP, laptop, atau browser manapun.
        </div>

        {/* Status */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 20, padding: '12px 16px', background: '#f8fafc', borderRadius: 12 }}>
          <span style={{ fontSize: 14, fontWeight: 700, color: statusColor }}>{statusText}</span>
          <button className="btn-ghost btn-sm" onClick={checkConnection} disabled={status === 'loading'}>
            {status === 'loading' ? 'Mengecek...' : '🔄 Cek Koneksi'}
          </button>
        </div>

        {msg && (
          <div style={{ padding: '10px 14px', background: msg.startsWith('✅') ? '#f0fdf4' : msg.startsWith('❌') ? '#fef2f2' : '#fffbeb', borderRadius: 10, fontSize: 13, fontWeight: 600, marginBottom: 16, color: msg.startsWith('✅') ? '#166534' : msg.startsWith('❌') ? '#991b1b' : '#92400e' }}>
            {msg}
          </div>
        )}

        {/* Action Buttons */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ padding: 16, border: '1px solid #e2e8f0', borderRadius: 12 }}>
            <div style={{ fontWeight: 800, fontSize: 14, marginBottom: 4 }}>📤 Migrasi Data ke Cloud</div>
            <div style={{ fontSize: 12, color: '#64748b', marginBottom: 12 }}>Push semua data dari browser ini ke Supabase. Gunakan sekali untuk migrasi awal.</div>
            <button className="btn-primary" onClick={handleMigrate} disabled={migrating || status === 'loading'}>
              {migrating ? '⏳ Mengirim...' : '📤 Migrasi Sekarang'}
            </button>
          </div>

          <div style={{ padding: 16, border: '1px solid #e2e8f0', borderRadius: 12 }}>
            <div style={{ fontWeight: 800, fontSize: 14, marginBottom: 4 }}>📥 Tarik Data dari Cloud</div>
            <div style={{ fontSize: 12, color: '#64748b', marginBottom: 12 }}>Ambil data terbaru dari Supabase ke browser ini. Gunakan jika login dari perangkat baru.</div>
            <button className="btn-primary" onClick={handlePull} disabled={pulling || status === 'loading'} style={{ background: '#2563eb' }}>
              {pulling ? '⏳ Menarik...' : '📥 Tarik Data'}
            </button>
          </div>
        </div>
      </div>

      {SHOW_HIDDEN_SETTINGS_SECTIONS && (
      <div className="card" style={{ padding: 24 }}>
        <h3 className="sec-title" style={{ padding: 0, background: 'none', border: 'none', marginBottom: 12 }}>ℹ️ Info Teknis</h3>
        <div style={{ fontSize: 12, color: '#64748b', lineHeight: 1.8 }}>
          <div><strong>Tenant ID:</strong> <code style={{ background: '#f1f5f9', padding: '2px 6px', borderRadius: 4 }}>{activeCommunityId}</code></div>
          <div><strong>Supabase URL:</strong> {isSupabaseConfigured() ? '✅ Terkonfigurasi' : '❌ Belum'}</div>
          <div><strong>Realtime Sync:</strong> Otomatis saat data diubah</div>
        </div>
      </div>
      )}
    </div>
  );
}

export default function SettingsPage() {
  const { settings, setSettings, activeCommunityId, funds, setFunds, setToast, setModal, closeModal, getFin, txns } = useAppStore();
  
  const [f, setF] = useState({
    // ... (existing state)
    nama_komunitas: settings?.nama_komunitas || '',
    nama_rt: settings?.nama_rt || '',
    kota_komunitas: settings?.kota_komunitas || '',
    ketua_komunitas: settings?.ketua_komunitas || '',
    bendahara_komunitas: settings?.bendahara_komunitas || '',
    tanda_tangan_qr_aktif: settings?.tanda_tangan_qr_aktif !== false,
    jenis_komunitas: settings?.jenis_komunitas || 'RT/RW',
    sebutan_anggota: settings?.sebutan_anggota || 'Warga',
    sebutan_koordinator: settings?.sebutan_koordinator || 'Koordinator',
    
    gunakan_koordinator: settings?.gunakan_koordinator !== false,
    
    admin_fee_aktif: settings?.admin_fee_aktif || false,
    admin_fee_persen: settings?.admin_fee_persen || 2,
    admin_fee_minimal: settings?.admin_fee_minimal || 0,
    sp_aktif: settings?.sp_aktif === true,
    ll_aktif: settings?.ll_aktif === true,
    approval_2tahap: settings?.approval_2tahap || false,
    arisan_aktif: settings?.arisan_aktif === true,
    
    about_app: settings?.about_app || '',
    birthday_template: normalizeBirthdayTemplate(settings?.birthday_template),
    rek_aktif: settings?.rek_aktif || false,
    rek_bank: settings?.rek_bank || '',
    rek_nomor: settings?.rek_nomor || '',
    rek_nama: settings?.rek_nama || '',
    qris_image: settings?.qris_image || '',
    
    sk_pinjaman: settings?.sk_pinjaman || '',
    sk_penabung: settings?.sk_penabung || '',
    syarat_pinjaman_menabung: settings?.syarat_pinjaman_menabung || false,
    pinjaman_min_saldo: settings?.pinjaman_min_saldo || 0,
    pinjaman_max_cicilan: settings?.pinjaman_max_cicilan || 12,
    pinjaman_batas_cash: getBatasCashPinjaman(settings),
    pinjaman_boleh_aktif_ganda: settings?.pinjaman_boleh_aktif_ganda !== false,
    kunci_pinjaman_telat: settings?.kunci_pinjaman_telat === true,
    kunci_pinjaman_telat_batas: settings?.kunci_pinjaman_telat_batas || 2,
    iuran_mulai: settings?.iuran_mulai || new Date().toISOString().slice(0, 7),
  });

  const [pengumuman, setPengumuman] = useState(settings?.pengumuman || []);
  const [slides, setSlides] = useState((settings?.slideshow_images || []).map(normalizeSlide));
  const [koord, setKoord] = useState(settings?.koordinator_list || []);
  const [faq, setFaq] = useState(settings?.faq || []);
  const [customFields, setCustomFields] = useState(settings?.custom_fields || []);
  const [badgeDefs, setBadgeDefs] = useState(settings?.badge_defs || []);
  const [jenisIuran, setJenisIuran] = useState(
    (settings?.jenis_iuran || []).map(j => ({
      ...j,
      berlaku_kk: j?.berlaku_kk !== false,
      berlaku_anggota: j?.berlaku_anggota === true,
      nominal_default: Number(j?.nominal_default || 0),
    }))
  );
  const [fundDraft, setFundDraft] = useState({ tenantId: activeCommunityId, funds: funds || [] });
  const myFunds = fundDraft.tenantId === activeCommunityId ? fundDraft.funds : (funds || []);
  const setMyFunds = updater => setFundDraft(previous => {
    const baseFunds = previous.tenantId === activeCommunityId ? previous.funds : (funds || []);
    const nextFunds = typeof updater === 'function' ? updater(baseFunds) : updater;
    return { tenantId: activeCommunityId, funds: nextFunds };
  });

  const [sinomanInt, setSinomanInt] = useState({
    enabled: settings?.sinoman_integration?.enabled || false,
    iuran_id: settings?.sinoman_integration?.iuran_id || '',
    per_family_member: settings?.sinoman_integration?.per_family_member || false,
    require_sinoman_member_no: settings?.sinoman_integration?.require_sinoman_member_no || false,
  });


  const [activeTab, setActiveTab] = useState('panduan');
  const [backingUp, setBackingUp] = useState(false);

  const saveSettings = () => {
    const fin = getFin();
    const invalidReserve = (myFunds || []).find(nextFund => {
      const prevFund = (funds || []).find(item => item.id === nextFund.id) || {};
      const oldPercent = Number(prevFund.persen_cadangan || 0);
      const newPercent = Number(nextFund.persen_cadangan || 0);
      if (newPercent <= oldPercent) return false;

      const saldo = Number(nextFund.saldo || 0);
      const piutang = Number(fin.piutangByFund?.[nextFund.id] || 0);
      const kasEfektif = Math.max(0, saldo - piutang);
      const cadanganBaru = Math.round((newPercent / 100) * saldo);
      return cadanganBaru > kasEfektif;
    });

    // Talangan SP (SQL 15) yang belum kembali mengunci modul SP dan dompet penalangnya.
    const talangan = getTalanganOutstanding(txns);
    if (talangan.total > 0) {
      if (settings?.sp_aktif === true && f.sp_aktif !== true) {
        setToast(`Modul Simpan Pinjam belum bisa dimatikan. SP masih punya talangan ${fmt(talangan.total)} yang belum kembali ke dompet lain.`, 'error');
        return;
      }
      const lockedFund = Object.keys(talangan.byFund).find(fundId => {
        const next = (myFunds || []).find(item => item.id === fundId);
        return !next || String(next.nama || '').trim().toLowerCase().startsWith('arsip -');
      });
      if (lockedFund) {
        const name = (funds || []).find(item => item.id === lockedFund)?.nama || lockedFund;
        setToast(`Dompet ${name} belum bisa dihapus atau diarsip. Masih ada talangan ${fmt(talangan.byFund[lockedFund].sisa)} yang belum kembali dari SP.`, 'error');
        return;
      }
    }

    if (invalidReserve) {
      const saldo = Number(invalidReserve.saldo || 0);
      const piutang = Number(fin.piutangByFund?.[invalidReserve.id] || 0);
      const kasEfektif = Math.max(0, saldo - piutang);
      const cadanganBaru = Math.round((Number(invalidReserve.persen_cadangan || 0) / 100) * saldo);
      setToast(
        `Cadangan ${invalidReserve.nama || invalidReserve.id} tidak bisa dinaikkan. Kas efektif ${fmt(kasEfektif)}, cadangan baru butuh ${fmt(cadanganBaru)}.`,
        'error'
      );
      return;
    }

    // 1. Save Settings
    setSettings(prev => ({
      ...prev,
      ...f,
      admin_fee_persen: Number(f.admin_fee_persen),
      admin_fee_minimal: Number(f.admin_fee_minimal),
      pinjaman_min_saldo: Number(f.pinjaman_min_saldo),
      pinjaman_max_cicilan: Math.max(1, Number(f.pinjaman_max_cicilan) || 12),
      pinjaman_batas_cash: getBatasCashPinjaman({ pinjaman_batas_cash: Math.floor(Number(f.pinjaman_batas_cash)) }),
      kunci_pinjaman_telat: f.kunci_pinjaman_telat === true,
      kunci_pinjaman_telat_batas: Math.min(99, Math.max(1, Math.floor(Number(f.kunci_pinjaman_telat_batas)) || 2)),
      pinjaman_boleh_aktif_ganda: f.pinjaman_boleh_aktif_ganda !== false,
      pengumuman,
      slideshow_images: slides.map(normalizeSlide).filter(s => s.url),
      koordinator_list: koord,
      faq,
      custom_fields: customFields,
      badge_defs: badgeDefs,
      jenis_iuran: jenisIuran.map(j => ({
        ...j,
        nominal_default: Number(j.nominal_default || 0),
      })),
      sinoman_integration: sinomanInt.enabled ? sinomanInt : { enabled: false, iuran_id: '', per_family_member: false, require_sinoman_member_no: false },
    }));
    
    // 2. Save Funds (Wallet)
    setFunds(mergeFundSettingsWithoutSaldo(myFunds, funds));

    // 3. Show Toast Notification
    setToast('Pengaturan berhasil disimpan!');
  };

  // List helpers
  const addItem = (setter, emptyObj) => setter(p => [emptyObj, ...p]);
  const updateItem = (setter, i, field, val) => setter(p => { const n=[...p]; if(field) n[i][field]=val; else n[i]=val; return n; });
  const removeItem = (setter, i) => setter(p => p.filter((_, idx) => idx !== i));



  const handleFullReset = async () => {
    const resetPass = window.prompt('Masukkan password reset untuk melanjutkan.');
    if (resetPass !== 'DANAWARGA-DEV-2026') {
      setToast('Password reset tidak sesuai.', 'error');
      return;
    }
    if (!window.confirm('🚨 PERINGATAN KERAS: Semua data transaksi, pinjaman, penarikan, dan saldo akan DIHAPUS PERMANEN. Daftar warga dan pengaturan tidak akan dihapus. Lanjutkan?')) return;
    const { resetFinancialData } = useAppStore.getState();
    const resetResult = await resetFinancialData();
    if (resetResult?.success === false) {
      setToast(resetResult.msg || 'Reset ditolak.', 'error');
      return;
    }
    setToast('Seluruh data keuangan telah direset.', 'info');
    window.location.reload();
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <h2 style={{ fontSize: 24, fontWeight: 900, color: '#0f172a', letterSpacing: '-0.5px' }}>Pengaturan Sistem</h2>
        <button className="btn-primary" onClick={saveSettings} style={{ padding: '10px 24px', borderRadius: 100 }}>💾 Simpan Perubahan</button>
      </div>

      <div style={{ display: 'flex', gap: 8, overflowX: 'auto', paddingBottom: 8 }} className="chips">
        {['panduan', 'umum', 'anggota', 'finansial', 'pinjaman', 'koordinator', 'informasi', 'konten', 'sistem'].map(t => (
           <button key={t} onClick={() => setActiveTab(t)} className={`chip ${activeTab === t ? 'active' : ''}`} style={{ textTransform: 'capitalize' }}>{t === 'panduan' ? 'Panduan' : t === 'anggota' ? f.sebutan_anggota : t === 'cloud' ? '☁️ Cloud Sync' : t === 'pinjaman' ? 'Simpan Pinjam' : t}</button>
        ))}
      </div>

      {/* ── TAB PANDUAN ── */}
      {activeTab === 'panduan' && (
        <AdminSettingsGuide />
      )}

      {/* ── TAB UMUM ── */}
      {activeTab === 'umum' && (
        <div className="card" style={{ padding: 24 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 20 }}>
            <h3 className="sec-title" style={{ padding: 0, background: 'none', border: 'none', margin: 0 }}>Profil Komunitas</h3>
            <div style={{ textAlign: 'right' }}>
              <div style={{ fontSize: 11, color: '#64748b', fontWeight: 800, textTransform: 'uppercase' }}>Kode Undangan / ID</div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 4 }}>
                <span style={{ fontSize: 16, fontWeight: 900, color: '#2563eb', fontFamily: 'monospace', background: '#eff6ff', padding: '4px 10px', borderRadius: 8, border: '1px solid #bfdbfe' }}>{activeCommunityId}</span>
                <button 
                  onClick={() => { navigator.clipboard.writeText(activeCommunityId); alert('ID Komunitas berhasil disalin!'); }}
                  style={{ background: '#f1f5f9', border: 'none', padding: '6px 10px', borderRadius: 8, fontSize: 12, cursor: 'pointer', fontWeight: 700 }}
                >
                  📋 Salin
                </button>
              </div>
            </div>
          </div>
          <div className="g2">
            <div className="field">
              <label className="lbl">Nama Komunitas</label>
              <input type="text" value={f.nama_komunitas} onChange={e => setF({...f, nama_komunitas: e.target.value})} placeholder="Contoh: DanaWarga Sejahtera" />
            </div>
            <div className="field">
              <label className="lbl">Alamat / Kota</label>
              <input type="text" value={f.nama_rt} onChange={e => setF({...f, nama_rt: e.target.value})} placeholder="Contoh: Lakarsantri, Surabaya" />
            </div>
          </div>
          <div className="g2">
            <div className="field">
              <label className="lbl">Kota/Kabupaten</label>
              <input type="text" value={f.kota_komunitas} onChange={e => setF({...f, kota_komunitas: e.target.value})} placeholder="Contoh: Jakarta / Surabaya" />
            </div>
          </div>
          <div style={{ marginTop: 4, padding: 16, border: '1px solid #e2e8f0', borderRadius: 18, background: 'linear-gradient(135deg, #ffffff 0%, #f8fafc 58%, #fff1f2 100%)', boxShadow: '0 10px 26px rgba(15, 23, 42, 0.04)' }}>
            <div style={{ marginBottom: 14 }}>
              <div style={{ fontSize: 12, fontWeight: 900, color: '#0f172a', textTransform: 'uppercase', letterSpacing: 0.7 }}>Tanda Tangan Laporan</div>
              <div style={{ fontSize: 13, color: '#64748b', lineHeight: 1.55, marginTop: 5 }}>
                Nama di bawah ini akan muncul sebagai penanda tangan pada PDF laporan keuangan. Isi sesuai nama pengurus yang ingin ditampilkan, misalnya ketua dan bendahara yang bertanggung jawab atas laporan.
              </div>
            </div>
            <label style={{ display: 'flex', alignItems: 'flex-start', gap: 10, padding: '12px 14px', border: '1px solid #e2e8f0', borderRadius: 14, background: '#fff', cursor: 'pointer', marginBottom: 16 }}>
              <input
                type="checkbox"
                checked={f.tanda_tangan_qr_aktif}
                onChange={e => setF({...f, tanda_tangan_qr_aktif: e.target.checked})}
                style={{ marginTop: 2, width: 16, height: 16, accentColor: '#dc2626' }}
              />
              <span>
                <span style={{ display: 'block', fontSize: 13, fontWeight: 900, color: '#0f172a' }}>Gunakan tanda tangan elektronik QR Code</span>
                <span style={{ display: 'block', fontSize: 12, color: '#64748b', lineHeight: 1.5, marginTop: 2 }}>
                  Jika aktif, PDF laporan menampilkan QR Code verifikasi di area tanda tangan. Jika nonaktif, area tanda tangan dibiarkan kosong untuk tanda tangan manual.
                </span>
              </span>
            </label>
            <div className="g2">
              <div className="field">
                <label className="lbl">Ketua Komunitas</label>
                <input type="text" value={f.ketua_komunitas} onChange={e => setF({...f, ketua_komunitas: e.target.value})} placeholder="Nama ketua untuk tanda tangan laporan" />
              </div>
              <div className="field">
                <label className="lbl">Bendahara Komunitas</label>
                <input type="text" value={f.bendahara_komunitas} onChange={e => setF({...f, bendahara_komunitas: e.target.value})} placeholder="Nama bendahara untuk tanda tangan laporan" />
              </div>
            </div>
          </div>
          <div className="g3">
            <CustomSelect 
              label="Jenis Komunitas"
              options={JENIS_KOMUNITAS_OPTS.map(o => ({ id: o, nama: o }))}
              value={f.jenis_komunitas}
              onChange={val => setF({...f, jenis_komunitas: val})}
            />
            <CustomSelect 
              label="Sebutan Anggota"
              options={SEBUTAN_ANGGOTA_OPTS.map(o => ({ id: o, nama: o }))}
              value={f.sebutan_anggota}
              onChange={val => setF({...f, sebutan_anggota: val})}
            />
            <CustomSelect 
              label="Sebutan Koordinator (Jika Ada)"
              options={SEBUTAN_KOORDINATOR_OPTS.map(o => ({ id: o, nama: o }))}
              value={f.sebutan_koordinator}
              onChange={val => setF({...f, sebutan_koordinator: val})}
            />
          </div>
        </div>
      )}

      {/* ── TAB ANGGOTA ── */}
      {activeTab === 'anggota' && (
        <div className="card" style={{ padding: 24 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
            <h3 className="sec-title" style={{ padding: 0, background: 'none', border: 'none' }}>Data Dinamis {f.sebutan_anggota}</h3>
            <button className="btn-sm btn-ghost" onClick={() => addItem(setCustomFields, { id: 'cf_' + Date.now().toString(36), label: '', type: 'text', options: '' })}>+ Tambah Field</button>
          </div>
          <div style={{ fontSize: 13, color: '#64748b', marginBottom: 20, lineHeight: 1.6 }}>
            Tambahkan kolom data tambahan yang ingin dikumpulkan dari warga/anggota, misalnya NIK, pekerjaan, alamat asal, atau data lain yang dibutuhkan komunitas. Setelah field dibuat dan pengaturan disimpan, warga/anggota dapat melengkapi data tersebut secara mandiri melalui menu Profil masing-masing.
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            {customFields.map((cf, i) => (
              <div key={cf.id} style={{ background: '#f8fafc', padding: 16, borderRadius: 16, border: '1px solid #e2e8f0', position: 'relative' }}>
                <button className="btn-sm" style={{ position: 'absolute', top: 16, right: 16, background: '#fee2e2', color: '#b91c1c' }} onClick={() => removeItem(setCustomFields, i)}>Hapus</button>
                <div className="g2">
                  <div className="field">
                    <label className="lbl">Nama Kolom (Label)</label>
                    <input type="text" value={cf.label} onChange={e => updateItem(setCustomFields, i, 'label', e.target.value)} placeholder="Contoh: NIK / Pekerjaan" />
                  </div>
                  <CustomSelect 
                    label="Tipe Data"
                    options={[
                      { id: 'text', nama: 'TEKS BEBAS' },
                      { id: 'number', nama: 'ANGKA' },
                      { id: 'date', nama: 'TANGGAL' },
                      { id: 'select', nama: 'PILIHAN (DROPDOWN)' }
                    ]}
                    value={cf.type}
                    onChange={val => updateItem(setCustomFields, i, 'type', val)}
                  />
                </div>
                {cf.type === 'select' && (
                  <div className="field" style={{ marginTop: 12 }}>
                    <label className="lbl">Opsi Pilihan (Pisahkan dengan koma)</label>
                    <input type="text" value={cf.options} onChange={e => updateItem(setCustomFields, i, 'options', e.target.value)} placeholder="Contoh: PNS, Karyawan Swasta, Wiraswasta" />
                  </div>
                )}
              </div>
            ))}
            {customFields.length === 0 && <div className="empty" style={{ padding: 20 }}>Belum ada data dinamis tambahan.</div>}
          </div>

          <div style={{ marginTop: 28, paddingTop: 24, borderTop: '1px solid #e2e8f0' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
              <h3 className="sec-title" style={{ padding: 0, background: 'none', border: 'none' }}>Lencana Komunitas</h3>
              <button
                className="btn-sm btn-ghost"
                onClick={() => addItem(setBadgeDefs, {
                  id: 'badge_' + Date.now().toString(36),
                  key: 'badge_' + Date.now().toString(36),
                  label: '',
                  color: '#dbeafe',
                  active: true,
                })}
              >
                + Tambah Lencana
              </button>
            </div>
            <div style={{ fontSize: 13, color: '#64748b', marginBottom: 20, lineHeight: 1.6 }}>
              Lencana ini hanya digunakan sebagai identitas publik di komunitas, misalnya Ketua RT, Keamanan, Panitia, atau peran sosial lainnya. Lencana tidak memengaruhi hak akses aplikasi. Admin dapat memberikan atau mengubah lencana warga melalui menu Warga, lalu pilih tombol Edit pada data warga yang bersangkutan.
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              {badgeDefs.map((badge, i) => (
                <div key={badge.id || i} style={{ background: '#f8fafc', padding: 16, borderRadius: 16, border: '1px solid #e2e8f0', position: 'relative' }}>
                  <button className="btn-sm" style={{ position: 'absolute', top: 16, right: 16, background: '#fee2e2', color: '#b91c1c' }} onClick={() => removeItem(setBadgeDefs, i)}>Hapus</button>
                  <div className="g2">
                    <div className="field">
                      <label className="lbl">Nama Lencana</label>
                      <input type="text" value={badge.label || ''} onChange={e => updateItem(setBadgeDefs, i, 'label', e.target.value)} placeholder="Contoh: Ketua / Sekretaris / Humas" />
                    </div>
                    <div className="field">
                      <label className="lbl">Warna</label>
                      <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
                        <input type="color" value={badge.color || '#dbeafe'} onChange={e => updateItem(setBadgeDefs, i, 'color', e.target.value)} style={{ width: 52, height: 42, padding: 4, borderRadius: 10, border: '1px solid #cbd5e1', background: '#fff' }} />
                        <input type="text" value={badge.color || '#dbeafe'} onChange={e => updateItem(setBadgeDefs, i, 'color', e.target.value)} placeholder="#dbeafe" />
                      </div>
                    </div>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: 10, gap: 12, flexWrap: 'wrap' }}>
                    <label style={{ display: 'flex', alignItems: 'center', gap: 10, cursor: 'pointer', fontSize: 13, fontWeight: 600 }}>
                      <input type="checkbox" checked={badge.active !== false} onChange={e => updateItem(setBadgeDefs, i, 'active', e.target.checked)} />
                      Aktif
                    </label>
                    <span style={{ fontSize: 11, fontWeight: 800, padding: '4px 10px', borderRadius: 999, background: badge.color || '#dbeafe', color: '#0f172a', border: '1px solid rgba(15,23,42,0.08)' }}>
                      {badge.label || 'Preview Lencana'}
                    </span>
                  </div>
                </div>
              ))}
              {badgeDefs.length === 0 && <div className="empty" style={{ padding: 20 }}>Belum ada lencana komunitas.</div>}
            </div>
          </div>
        </div>
      )}

      {/* ── TAB FINANSIAL ── */}
      {activeTab === 'finansial' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          
          {/* Kelola Kantong Dana (Dompet) */}
          <div className="card" style={{ padding: 24 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, marginBottom: 16 }}>
              <h3 className="sec-title" style={{ padding: 0, background: 'none', border: 'none' }}>Kelola Kantong Dana (Dompet)</h3>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                <button className="btn-sm btn-primary" onClick={() => setModal({
                  content: (
                    <div>
                      <h3 style={{ fontSize: 16, fontWeight: 900, color: '#0f172a', margin: '0 0 14px' }}>Petunjuk Kantong Dana</h3>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 12, fontSize: 13, color: '#475569', lineHeight: 1.65 }}>
                        <div><b>Kantong Dana</b> adalah dompet/kas yang akan muncul di Dashboard Saldo Dompet, misalnya Dana Sampah, Dana Kematian, atau Kas Sosial.</div>
                        <div><b>Saldo Awal</b> adalah nominal kas saat pertama kali menggunakan DANAWARGA. Isi sesuai saldo akhir laporan masing-masing kas/dompet sebelum memakai aplikasi, agar saldo di aplikasi sesuai dengan kondisi kas sebenarnya.</div>
                        <div><b>Bisa Dipinjam</b> menentukan apakah saldo dompet boleh digunakan sebagai sumber dana pinjaman warga. Fitur ini aktif jika komunitas mengaktifkan modul Simpan Pinjam.</div>
                        <div><b>Dana Cadangan</b> adalah persentase dari dana tercatat, bukan dari sisa kas setelah piutang. Misalnya dana tercatat Rp 10.000.000 dan cadangan 10%, maka cadangan yang ditahan Rp 1.000.000.</div>
                        <div>Jika ada pinjaman aktif, cadangan tetap dihitung dari dana tercatat. Contoh dana tercatat Rp 10.000.000, piutang aktif Rp 5.000.000, cadangan 10% tetap Rp 1.000.000, sehingga yang masih bisa dipinjam Rp 4.000.000.</div>
                        <div>Persentase cadangan boleh diturunkan kapan saja. Jika dinaikkan, sistem hanya mengizinkan perubahan ketika kas efektif masih cukup untuk menutup cadangan baru.</div>
                      </div>
                      <button className="btn-primary btn-block" style={{ marginTop: 18 }} onClick={closeModal}>Mengerti</button>
                    </div>
                  )
                })}>Petunjuk</button>
                <button className="btn-sm btn-ghost" onClick={() => addItem(setMyFunds, { id: 'F' + Date.now().toString(36).toUpperCase(), nama: '', saldo: 0 })}>+ Tambah Dompet</button>
              </div>
            </div>
            <div style={{ fontSize: 13, color: '#64748b', marginBottom: 20, lineHeight: 1.6 }}>
              Kantong dana ini yang akan muncul di Dashboard Saldo Dompet. (Contoh: Dana Sampah, Dana Kematian, Kas Sosial).
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {myFunds.map((fd, i) => {
                const isArisan = fd.id.startsWith('FUND-');
                const isSpInactiveFund = fd.id === 'SP' && !f.sp_aktif;
                const isLlInactiveFund = fd.id === 'LL' && !f.ll_aktif;
                const isInactiveSystemFund = isSpInactiveFund || isLlInactiveFund;
                return (
                  <div key={fd.id} style={{ background: '#f8fafc', padding: 20, borderRadius: 20, border: '1px solid #e2e8f0', display: 'flex', flexDirection: 'column', gap: 16 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <div style={{ fontSize: 10, color: '#94a3b8', fontWeight: 800, background: '#fff', padding: '2px 8px', borderRadius: 6, border: '1px solid #e2e8f0' }}>ID: {fd.id}</div>
                      {isArisan && <span style={{ fontSize: 9, background: '#dcfce7', color: '#166534', padding: '3px 8px', borderRadius: 6, fontWeight: 800 }}>MODUL ARISAN</span>}
                    </div>

                    <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
                      <input type="text" value={fd.nama} onChange={e => updateItem(setMyFunds, i, 'nama', e.target.value)} placeholder="Nama Dompet (cth: Dana Keamanan)" style={{ flex: 1, fontWeight: 700, fontSize: 15 }} />
                      <button
                        type="button"
                        className="btn-sm btn-ghost"
                        disabled
                        title="Saldo awal dipindahkan ke menu Transaksi Admin"
                        style={{ color: '#94a3b8', borderColor: '#cbd5e1', fontSize: 11, padding: '4px 8px', borderRadius: 8, cursor: 'not-allowed', opacity: 0.68 }}
                      >
                        Saldo Awal Nonaktif
                      </button>
                    </div>
                    
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '16px 20px', alignItems: 'center', borderTop: '1px solid #e2e8f0', paddingTop: 16 }}>
                      <label style={{ display: 'flex', alignItems: 'center', gap: 10, cursor: (isArisan || !f.sp_aktif) ? 'not-allowed' : 'pointer', opacity: (isArisan || !f.sp_aktif) ? 0.5 : 1 }}>
                        <input 
                          type="checkbox" 
                          checked={isArisan ? false : (fd.bisa_dipinjam !== false)} 
                          disabled={isArisan || !f.sp_aktif}
                          onChange={e => updateItem(setMyFunds, i, 'bisa_dipinjam', e.target.checked)}
                        />
                        <span style={{ fontSize: 12, fontWeight: 700 }}>Bisa dipinjam?</span>
                      </label>
                      
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10, opacity: (isArisan || !f.sp_aktif) ? 0.5 : 1 }}>
                        <span style={{ fontSize: 12, color: '#64748b', fontWeight: 600 }}>Cadangan Kas:</span>
                        <div style={{ position: 'relative' }}>
                          <input 
                            type="number" 
                            inputMode="decimal"
                            value={fd.persen_cadangan || 0} 
                            disabled={isArisan || !f.sp_aktif}
                            onChange={e => updateItem(setMyFunds, i, 'persen_cadangan', Math.min(100, Math.max(0, +e.target.value)))}
                            style={{ width: 65, padding: '6px 24px 6px 10px', borderRadius: 10, border: '2px solid #cbd5e1', textAlign: 'center', fontSize: 13, fontWeight: 700, background: '#fff' }}
                          />
                          <span style={{ position: 'absolute', right: 8, top: 8, fontSize: 12, color: '#94a3b8', fontWeight: 800 }}>%</span>
                        </div>
                      </div>

                      {!f.sp_aktif && !isArisan && (
                        <div style={{ flexBasis: '100%', fontSize: 11, color: '#94a3b8', fontWeight: 600 }}>
                          Pengaturan pinjaman dana nonaktif karena Modul Simpan Pinjam sedang dimatikan.
                        </div>
                      )}

                      {isInactiveSystemFund && (
                        <div style={{ flexBasis: '100%', fontSize: 11, color: '#94a3b8', fontWeight: 600 }}>
                          {isSpInactiveFund ? 'Aktifkan Modul Simpan Pinjam untuk mengatur saldo awal Dana Simpan Pinjam.' : 'Aktifkan Dana Lain-Lain untuk mengatur saldo awal Dana Lain-Lain.'}
                        </div>
                      )}

                      {!['SP', 'DANA_IURAN1', 'LL'].includes(fd.id) && !isArisan && (
                        <button className="btn-sm" style={{ background: '#fee2e2', color: '#b91c1c', marginLeft: 'auto', padding: '10px 14px', fontWeight: 700 }} onClick={() => removeItem(setMyFunds, i)}>Hapus Dompet</button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Kelola Jenis Iuran */}
          <div className="card" style={{ padding: 24 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, marginBottom: 16 }}>
              <h3 className="sec-title" style={{ padding: 0, background: 'none', border: 'none' }}>Kelola Jenis Iuran</h3>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                <button className="btn-sm btn-primary" onClick={() => setModal({
                  content: (
                    <div>
                      <h3 style={{ fontSize: 16, fontWeight: 900, color: '#0f172a', margin: '0 0 14px' }}>Petunjuk Jenis Iuran</h3>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 12, fontSize: 13, color: '#475569', lineHeight: 1.65 }}>
                        <div><b>Jenis Iuran</b> adalah daftar tagihan rutin yang dipakai saat mencatat iuran warga, misalnya Iuran Bulanan, Sampah, Keamanan, atau Kas Sosial.</div>
                        <div><b>Dompet Tujuan</b> menentukan kas/dompet mana yang akan menerima uang dari iuran tersebut.</div>
                        <div><b>Nominal Bawaan</b> adalah nilai default yang dipakai saat mencatat iuran. Nominal ini tetap bisa diubah khusus per warga melalui pengaturan iuran masing-masing.</div>
                        <div><b>Berlaku Untuk</b> menentukan kepada siapa iuran diterapkan. <b>Kepala Keluarga</b> berarti iuran muncul untuk warga utama/kepala keluarga. <b>Anggota Keluarga</b> berarti iuran muncul untuk anggota yang berada di dalam keluarga.</div>
                        <div>Fitur <b>Berlaku Untuk</b> terutama berguna jika komunitas menerapkan sistem kepala keluarga dan anggota keluarga. Jika komunitas tidak memakai pembagian keluarga, cukup centang <b>Kepala Keluarga</b>.</div>
                        <div>Jika <b>Kepala Keluarga</b> dan <b>Anggota Keluarga</b> sama-sama tidak dicentang, jenis iuran tidak akan aktif untuk siapa pun dan tidak akan muncul sebagai tagihan warga.</div>
                      </div>
                      <button className="btn-primary btn-block" style={{ marginTop: 18 }} onClick={closeModal}>Mengerti</button>
                    </div>
                  )
                })}>Petunjuk</button>
                <button className="btn-sm btn-ghost" onClick={() => addItem(setJenisIuran, { id: 'IUR' + Date.now().toString(36), nama: '', fund_id: 'LL', warna: '#64748b', nominal_default: 0, berlaku_kk: true, berlaku_anggota: false })}>+ Tambah Iuran</button>
              </div>
            </div>
            <div style={{ fontSize: 13, color: '#64748b', marginBottom: 20 }}>
              Pilih dompet tujuan dan nominal bawaan untuk setiap iuran. Nominal bawaan tetap bisa diubah khusus per warga.
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {jenisIuran.map((j, i) => (
                <div key={j.id} style={{ background: '#f8fafc', padding: 20, borderRadius: 20, border: '1px solid #e2e8f0', display: 'flex', flexDirection: 'column', gap: 16 }}>
                  <div className="g2" style={{ gap: 16 }}>
                    <div className="field" style={{ marginBottom: 0 }}>
                      <label className="lbl">Nama Iuran</label>
                      <input type="text" value={j.nama} onChange={e => updateItem(setJenisIuran, i, 'nama', e.target.value)} placeholder="Cth: Iuran Sampah" />
                    </div>
                    <CustomSelect 
                      label="Masuk Ke Dompet"
                      options={myFunds.map(fd => ({ id: fd.id, nama: fd.nama || 'Tanpa Nama' }))}
                      value={j.fund_id}
                      onChange={val => updateItem(setJenisIuran, i, 'fund_id', val)}
                    />
                  </div>
                  
                  <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'flex-end', gap: 12, borderTop: '1px solid #e2e8f0', paddingTop: 16 }}>
                    <div className="field" style={{ flex: 1.2, marginBottom: 0 }}>
                      <label className="lbl">Nominal Default / Bulan</label>
                      <RupiahInput
                        inputMode="numeric"
                        value={j.nominal_default || ''}
                        onChange={e => updateItem(setJenisIuran, i, 'nominal_default', Math.max(0, Number(e.target.value) || 0))}
                        placeholder="Contoh: 25000"
                      />
                      <div style={{ fontSize: 11, color: '#64748b', marginTop: 4 }}>
                        Otomatis dipakai kalau nominal di data warga masih kosong.
                      </div>
                    </div>
                    <div className="field" style={{ flex: 1, marginBottom: 0 }}>
                      <label className="lbl">Warna Identitas</label>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                        <input type="color" value={j.warna} onChange={e => updateItem(setJenisIuran, i, 'warna', e.target.value)} style={{ width: 50, height: 44, padding: 4, borderRadius: 10, cursor: 'pointer' }} />
                        <span style={{ fontSize: 12, color: '#64748b', fontWeight: 600 }}>Pilih warna tema iuran</span>
                      </div>
                    </div>
                    <button className="btn-sm" style={{ background: '#fee2e2', color: '#b91c1c', height: 44, padding: '0 16px', fontWeight: 700 }} onClick={() => removeItem(setJenisIuran, i)}>Hapus Iuran</button>
                  </div>

                  <div style={{ borderTop: '1px solid #e2e8f0', paddingTop: 16, display: 'flex', flexDirection: 'column', gap: 10 }}>
                    <div style={{ fontSize: 12, fontWeight: 800, color: '#334155', textTransform: 'uppercase' }}>Berlaku Untuk</div>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '12px 18px' }}>
                      <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer', fontSize: 13, fontWeight: 700 }}>
                        <input
                          type="checkbox"
                          checked={j.berlaku_kk !== false}
                          onChange={e => updateItem(setJenisIuran, i, 'berlaku_kk', e.target.checked)}
                          style={{ width: 16, height: 16, margin: 0, accentColor: '#3b82f6' }}
                        />
                        Berlaku untuk Kepala Keluarga
                      </label>
                      <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer', fontSize: 13, fontWeight: 700 }}>
                        <input
                          type="checkbox"
                          checked={j.berlaku_anggota === true}
                          onChange={e => updateItem(setJenisIuran, i, 'berlaku_anggota', e.target.checked)}
                          style={{ width: 16, height: 16, margin: 0, accentColor: '#3b82f6' }}
                        />
                        Berlaku untuk Anggota Keluarga
                      </label>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="card" style={{ padding: 24 }}>
            <h3 className="sec-title" style={{ padding: 0, background: 'none', border: 'none', marginBottom: 16 }}>SINOMAN</h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: 10, fontWeight: 700, fontSize: 13, cursor: 'pointer' }}>
                <input type="checkbox" checked={sinomanInt.enabled} onChange={e => setSinomanInt(p => ({ ...p, enabled: e.target.checked }))} />
                SINOMAN
              </label>
              {sinomanInt.enabled && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 14, padding: 16, background: '#fef2f2', borderRadius: 14, border: '1px solid #fecdd3' }}>
                  <div className="field" style={{ marginBottom: 0 }}>
                    <label className="lbl">Jenis Iuran SINOMAN</label>
                    <select value={sinomanInt.iuran_id} onChange={e => setSinomanInt(p => ({ ...p, iuran_id: e.target.value }))}>
                      <option value="">-- Pilih Jenis Iuran --</option>
                      {jenisIuran.map(j => (
                        <option key={j.id} value={j.fund_id}>{j.nama || '(tanpa nama)'}</option>
                      ))}
                    </select>
                    <div style={{ fontSize: 11, color: '#64748b', marginTop: 4 }}>Iuran ini yang akan dihubungkan ke data anggota SINOMAN.</div>
                  </div>
                  <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer', fontSize: 13, fontWeight: 700 }}>
                    <input
                      type="checkbox"
                      checked={sinomanInt.per_family_member}
                      onChange={e => setSinomanInt(p => ({ ...p, per_family_member: e.target.checked }))}
                      style={{ width: 16, height: 16, margin: 0, accentColor: '#dc2626' }}
                    />
                    Tagihkan per anggota keluarga yang punya nomor SINOMAN
                  </label>
                  <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer', fontSize: 13, fontWeight: 700 }}>
                    <input
                      type="checkbox"
                      checked={sinomanInt.require_sinoman_member_no}
                      onChange={e => setSinomanInt(p => ({ ...p, require_sinoman_member_no: e.target.checked }))}
                      style={{ width: 16, height: 16, margin: 0, accentColor: '#dc2626' }}
                    />
                    Hanya hitung anggota yang punya nomor SINOMAN
                  </label>
                  <div style={{ fontSize: 11, color: '#64748b', lineHeight: 1.5 }}>
                    Jika aktif: total tagihan kepala keluarga dihitung otomatis dari jumlah anggota keluarga yang punya nomor SINOMAN × nominal per anggota. Anggota tanpa nomor SINOMAN tidak dihitung.
                  </div>
                </div>
              )}
            </div>
          </div>

          <div className="card" style={{ padding: 24 }}>
            <h3 className="sec-title" style={{ padding: 0, background: 'none', border: 'none', marginBottom: 16 }}>Kebijakan Keuangan Umum</h3>
            <div className="g2">
              <div className="field">
                <label className="lbl">Bulan Mulai Penagihan Iuran</label>
                <input type="month" value={f.iuran_mulai} onChange={e => setF({...f, iuran_mulai: e.target.value})} />
                <div style={{ fontSize: 11, color: '#64748b', marginTop: 4, lineHeight: 1.5 }}>Digunakan sebagai awal perhitungan tagihan dan tunggakan iuran warga.</div>
              </div>
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '20px 24px', marginTop: 12 }}>
              <div>
                <label style={{ display: 'flex', alignItems: 'center', gap: 10, fontWeight: 700, fontSize: 13, cursor: 'pointer' }}><input type="checkbox" checked={f.ll_aktif} onChange={e => setF({...f, ll_aktif: e.target.checked})} /> Aktifkan Dana Lain-Lain</label>
                <div style={{ fontSize: 11, color: '#64748b', marginTop: 6, lineHeight: 1.5 }}>Untuk mencatat transaksi di luar iuran utama, misalnya donasi, bantuan, koreksi kas, atau transaksi khusus lainnya.</div>
              </div>
            </div>
          </div>

          <div className="card" style={{ padding: 24 }}>
            <h3 className="sec-title" style={{ padding: 0, background: 'none', border: 'none', marginBottom: 16 }}>Modul Arisan</h3>
            <label style={{ display: 'flex', alignItems: 'center', gap: 10, fontWeight: 700, fontSize: 13, cursor: 'pointer' }}>
              <input type="checkbox" checked={f.arisan_aktif} onChange={e => setF({...f, arisan_aktif: e.target.checked})} />
              Aktifkan Modul Arisan Online
            </label>
            <div style={{ fontSize: 13, color: '#64748b', marginTop: 8, paddingLeft: 30 }}>
              Jika diaktifkan, menu Arisan akan tersedia bagi warga untuk mengelola undian dan pembayaran arisan grup. Pengaturan arisan lainnya dapat diatur oleh admin melalui menu Arisan.
            </div>
          </div>

          <div className="card" style={{ padding: 24 }}>
            <h3 className="sec-title" style={{ padding: 0, background: 'none', border: 'none', marginBottom: 16 }}>Rekening Bank & Pembayaran</h3>
            <div className="field" style={{ marginBottom: 20 }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: 10, fontWeight: 700, fontSize: 13, cursor: 'pointer' }}><input type="checkbox" checked={f.rek_aktif} onChange={e => setF({...f, rek_aktif: e.target.checked})} /> Aktifkan Pembayaran Transfer Bank</label>
              <div style={{ fontSize: 13, color: '#64748b', marginTop: 8, paddingLeft: 30, lineHeight: 1.5 }}>
                Jika diaktifkan, informasi rekening bank dan QRIS akan ditampilkan pada menu pembayaran iuran warga yang menggunakan metode transfer.
              </div>
            </div>
            {f.rek_aktif && (
              <>
                <div className="g3">
                  <div className="field"><label className="lbl">Nama Bank</label><input type="text" value={f.rek_bank} onChange={e => setF({...f, rek_bank: e.target.value})} placeholder="BCA / Mandiri" /></div>
                  <div className="field"><label className="lbl">Nomor Rekening</label><input type="text" inputMode="numeric" value={f.rek_nomor} onChange={e => setF({...f, rek_nomor: e.target.value})} placeholder="123456789" /></div>
                  <div className="field"><label className="lbl">Atas Nama</label><input type="text" value={f.rek_nama} onChange={e => setF({...f, rek_nama: e.target.value})} placeholder="A/N Komunitas" /></div>
                </div>
                <div className="field">
                  <label className="lbl">QRIS Pembayaran (Opsional)</label>
                  <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start' }}>
                    <div style={{ width: 100, height: 100, borderRadius: 12, background: '#f1f5f9', border: '2px dashed #cbd5e1', overflow: 'hidden', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, position: 'relative' }}>
                      {f.qris_image ? (
                        <>
                          <img src={resolveImageUrl(f.qris_image, 'thumb')} style={{ width: '100%', height: '100%', objectFit: 'contain' }} alt="QRIS" />
                          <button onClick={() => setF({...f, qris_image: ''})} style={{ position: 'absolute', top: 4, right: 4, background: '#fee2e2', color: '#b91c1c', border: 'none', borderRadius: '50%', width: 24, height: 24, cursor: 'pointer', fontSize: 12, fontWeight: 800 }}>×</button>
                        </>
                      ) : (
                        <div style={{ fontSize: 11, color: '#94a3b8', textAlign: 'center', fontWeight: 600 }}>Belum ada<br/>QRIS</div>
                      )}
                    </div>
                    <div style={{ flex: 1 }}>
                      <input type="file" accept="image/*" onChange={async (e) => {
                        const file = e.target.files[0];
                        if(!file) return;
                        try {
                          const media = await uploadImage(file, { folder: 'danawarga/qris', maxW: 600, maxH: 600 });
                          setF({...f, qris_image: media});
                        } catch {
                          alert('Gagal mengupload QRIS');
                        }
                      }} style={{ padding: '8px 12px', background: '#fff', border: '2px solid #e2e8f0', cursor: 'pointer' }} />
                      <div style={{ fontSize: 11, color: '#64748b', marginTop: 8 }}>Pilih gambar QRIS untuk memudahkan warga melakukan pembayaran (max 400x400px).</div>
                    </div>
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* ── TAB SIMPAN PINJAM ── */}
      {activeTab === 'pinjaman' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          <div className="card" style={{ padding: 24 }}>
            <h3 className="sec-title" style={{ padding: 0, background: 'none', border: 'none', marginBottom: 16 }}>Pengaturan Modul Pinjaman</h3>
            <div className="field" style={{ marginBottom: 24 }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: 10, fontWeight: 800, fontSize: 15, cursor: 'pointer', color: '#be123c' }}>
                <input type="checkbox" checked={f.sp_aktif} onChange={e => setF({...f, sp_aktif: e.target.checked})} style={{ width: 18, height: 18, margin: 0, flexShrink: 0, accentColor: '#3b82f6' }} />
                Aktifkan Modul Simpan Pinjam (SP)
              </label>
              <div style={{ fontSize: 13, color: '#64748b', marginTop: 8, paddingLeft: 30 }}>
                Jika dinonaktifkan, menu Simpan Pinjam tetap tampil sebagai informasi, tetapi seluruh proses Simpan Pinjam akan dibekukan.
              </div>
            </div>

            {f.sp_aktif && (
              <>
                <div className="field" style={{ marginBottom: 24 }}>
                  <label className="lbl">Admin Fee Pinjaman / Jasa Pengelola</label>
                  <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                     <CustomSelect 
                       options={[
                         { id: 'no', nama: 'NONAKTIF' },
                         { id: 'yes', nama: 'AKTIF' }
                       ]}
                       value={f.admin_fee_aktif ? 'yes' : 'no'}
                       onChange={val => setF({...f, admin_fee_aktif: val === 'yes'})}
                     />
                     <div style={{ position: 'relative', flex: 1, minWidth: '80px' }}>
                       <input type="number" inputMode="decimal" value={f.admin_fee_persen} onChange={e => setF({...f, admin_fee_persen: e.target.value})} disabled={!f.admin_fee_aktif} style={{ width: '100%', height: 48, paddingRight: 24 }} />
                       <span style={{ position: 'absolute', right: 10, top: 14, fontSize: 13, color: '#64748b', fontWeight: 800 }}>%</span>
                     </div>
                     <div style={{ position: 'relative', flex: 2, minWidth: '120px' }}>
                       <span style={{ position: 'absolute', left: 10, top: 14, fontSize: 13, color: '#64748b', fontWeight: 800 }}>Min Rp</span>
                       <RupiahInput inputMode="numeric" value={f.admin_fee_minimal} onChange={e => setF({...f, admin_fee_minimal: e.target.value})} disabled={!f.admin_fee_aktif} style={{ width: '100%', height: 48, paddingLeft: 60 }} placeholder="10000" />
                     </div>
                  </div>
                  <div style={{ fontSize: 11, color: '#64748b', marginTop: 8 }}>
                    Fee ini akan dipotong di awal (saat pencairan) dan masuk ke saldo Kas (Jasa Admin).
                  </div>
                </div>

                <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: 16, padding: 20 }}>
                  <h4 style={{ fontSize: 14, fontWeight: 800, marginBottom: 16, color: '#0f172a' }}>Syarat & Alur Peminjaman</h4>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                    <label style={{ display: 'flex', alignItems: 'flex-start', gap: 12, cursor: 'pointer' }}>
                      <input type="checkbox" checked={f.approval_2tahap} onChange={e => setF({...f, approval_2tahap: e.target.checked})} style={{ marginTop: 2 }} /> 
                      <div>
                        <div style={{ fontWeight: 700, fontSize: 13 }}>Approval 2 Tahap (Pinjaman)</div>
                        <div style={{ fontSize: 11, color: '#64748b', marginTop: 4 }}>Warga yang meminjam harus disetujui Admin dulu, baru dicairkan Bendahara.</div>
                      </div>
                    </label>

                    <label style={{ display: 'flex', alignItems: 'flex-start', gap: 12, cursor: 'pointer', color: '#1e40af' }}>
                      <input type="checkbox" checked={f.syarat_pinjaman_menabung} onChange={e => setF({...f, syarat_pinjaman_menabung: e.target.checked})} style={{ marginTop: 2 }} /> 
                      <div>
                        <div style={{ fontWeight: 700, fontSize: 13 }}>Wajib Pernah Menabung (Tabungan Rutin)</div>
                        <div style={{ fontSize: 11, color: '#64748b', marginTop: 4 }}>Hanya warga yang memiliki saldo tabungan yang boleh meminjam Kas.</div>
                      </div>
                    </label>

                    {f.syarat_pinjaman_menabung && (
                      <div style={{ marginLeft: 30 }}>
                        <label className="lbl" style={{ fontSize: 11 }}>Minimal Saldo Tabungan (Rp)</label>
                        <RupiahInput inputMode="numeric" value={f.pinjaman_min_saldo} onChange={e => setF({...f, pinjaman_min_saldo: e.target.value})} placeholder="0" style={{ padding: '8px 12px', fontSize: 13, maxWidth: 200 }} />
                      </div>
                    )}

                    <div style={{ marginLeft: 30 }}>
                      <label className="lbl" style={{ fontSize: 11 }}>Maksimal Angsuran</label>
                      <input
                        type="number"
                        inputMode="numeric"
                        min="1"
                        value={f.pinjaman_max_cicilan}
                        onChange={e => setF({...f, pinjaman_max_cicilan: e.target.value})}
                        placeholder="12"
                        style={{ padding: '8px 12px', fontSize: 13, maxWidth: 120 }}
                      />
                      <div style={{ fontSize: 11, color: '#64748b', marginTop: 4 }}>
                        Berlaku untuk pengajuan dan perubahan skema pinjaman ke depan.
                      </div>
                    </div>

                    <div style={{ marginLeft: 30 }}>
                      <label className="lbl" style={{ fontSize: 11 }}>Batas Pencairan Cash (Rp)</label>
                      <RupiahInput
                        inputMode="numeric"
                        min="1"
                        value={f.pinjaman_batas_cash}
                        onChange={e => setF({...f, pinjaman_batas_cash: e.target.value})}
                        placeholder={String(DEFAULT_BATAS_CASH_PINJAMAN)}
                        style={{ padding: '8px 12px', fontSize: 13, maxWidth: 200 }}
                      />
                      <div style={{ fontSize: 11, color: '#64748b', marginTop: 4 }}>
                        Pinjaman di atas {fmt(getBatasCashPinjaman({ pinjaman_batas_cash: Number(f.pinjaman_batas_cash) }))} wajib dicairkan lewat Transfer. Kosongkan untuk kembali ke {fmt(DEFAULT_BATAS_CASH_PINJAMAN)}.
                      </div>
                    </div>

                    <label style={{ display: 'flex', alignItems: 'flex-start', gap: 12, cursor: 'pointer', color: '#0f172a' }}>
                      <input type="checkbox" checked={f.pinjaman_boleh_aktif_ganda} onChange={e => setF({...f, pinjaman_boleh_aktif_ganda: e.target.checked})} style={{ marginTop: 2 }} /> 
                      <div>
                        <div style={{ fontWeight: 700, fontSize: 13 }}>Boleh Ajukan Saat Masih Punya Pinjaman Berjalan</div>
                        <div style={{ fontSize: 11, color: '#64748b', marginTop: 4 }}>Jika dimatikan, warga harus menunggu pinjaman sebelumnya selesai atau ditolak sebelum mengajukan lagi.</div>
                      </div>
                    </label>

                    <label style={{ display: 'flex', alignItems: 'flex-start', gap: 12, cursor: 'pointer', color: '#b91c1c' }}>
                      <input type="checkbox" checked={f.kunci_pinjaman_telat} onChange={e => setF({...f, kunci_pinjaman_telat: e.target.checked})} style={{ marginTop: 2 }} />
                      <div>
                        <div style={{ fontWeight: 700, fontSize: 13 }}>Kunci Pengajuan bagi Warga yang Sering Telat Bayar</div>
                        <div style={{ fontSize: 11, color: '#64748b', marginTop: 4 }}>
                          Cicilan dihitung telat bila dibayar lebih dari {MASA_TENGGANG_HARI} hari setelah jatuh tempo. Warga yang telat sebanyak batas di bawah tidak bisa mengajukan pinjaman berikutnya sampai admin membuka kunci.
                        </div>
                      </div>
                    </label>

                    {f.kunci_pinjaman_telat && (
                      <div style={{ marginLeft: 30 }}>
                        <label className="lbl" style={{ fontSize: 11 }}>Dikunci bila telat (kali)</label>
                        <input
                          type="number"
                          inputMode="numeric"
                          min="1"
                          max="99"
                          value={f.kunci_pinjaman_telat_batas}
                          onChange={e => setF({...f, kunci_pinjaman_telat_batas: e.target.value})}
                          placeholder="2"
                          style={{ padding: '8px 12px', fontSize: 13, maxWidth: 120 }}
                        />
                        <div style={{ fontSize: 11, color: '#64748b', marginTop: 4 }}>
                          Dihitung dari semua pinjaman yang tercatat tanggal cairnya. Setelah admin membuka kunci, hitungan mulai dari nol.
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </>
            )}
          </div>

        </div>
      )}

      {/* ── TAB KOORDINATOR ── */}
      {activeTab === 'koordinator' && (
        <div className="card" style={{ padding: 24 }}>
          <div style={{ marginBottom: 24, paddingBottom: 20, borderBottom: '1px solid #f1f5f9' }}>
            <label style={{ display: 'flex', alignItems: 'center', gap: 10, fontWeight: 700, fontSize: 13, cursor: 'pointer' }}>
              <input type="checkbox" checked={f.gunakan_koordinator} onChange={e => setF({...f, gunakan_koordinator: e.target.checked})} />
              Gunakan Sistem Koordinator (Mis: Dawis)
            </label>
            <div style={{ fontSize: 13, color: '#64748b', marginTop: 8, paddingLeft: 30, lineHeight: 1.6 }}>
              Koordinator digunakan jika komunitas memiliki petugas yang membantu mengumpulkan dana iuran warga. Dana yang dikumpulkan koordinator tidak langsung masuk ke kas utama, tetapi disimpan lebih dulu sebagai kas koordinator sampai diserahkan kepada bendahara atau pemegang kas utama melalui menu khusus koordinator.
            </div>
          </div>

          {f.gunakan_koordinator && (
            <>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
                <h3 className="sec-title" style={{ padding: 0, background: 'none', border: 'none' }}>Daftar {f.sebutan_koordinator}</h3>
                <button className="btn-sm btn-ghost" onClick={() => addItem(setKoord, { id: 'K' + Date.now().toString().slice(-4).toUpperCase(), nama: '' })}>+ Tambah</button>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                {koord.map((k, i) => (
                  <div key={i} style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
                    <div style={{ width: 60, fontSize: 11, color: '#64748b', fontWeight: 800 }}>ID: {k.id}</div>
                    <input type="text" value={k.nama} onChange={e => updateItem(setKoord, i, 'nama', e.target.value)} placeholder={`Nama ${f.sebutan_koordinator}`} style={{ flex: 1 }} />
                    <button className="btn-sm" style={{ background: '#fee2e2', color: '#b91c1c' }} onClick={() => removeItem(setKoord, i)}>Hapus</button>
                  </div>
                ))}
                {koord.length === 0 && <div className="empty" style={{ padding: 20 }}>Belum ada {f.sebutan_koordinator.toLowerCase()}.</div>}
              </div>
            </>
          )}
        </div>
      )}

      {/* ── TAB INFORMASI ── */}
      {activeTab === 'informasi' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          <div className="card" style={{ padding: 24 }}>
            <h3 className="sec-title" style={{ padding: 0, background: 'none', border: 'none', marginBottom: 16 }}>Tentang Aplikasi</h3>
            <textarea value={f.about_app} onChange={e => setF({...f, about_app: e.target.value})} rows={3} style={{ resize: 'vertical' }} />
          </div>
          
          <div className="card" style={{ padding: 24 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
              <h3 className="sec-title" style={{ padding: 0, background: 'none', border: 'none' }}>FAQ (Tanya Jawab)</h3>
              <button className="btn-sm btn-ghost" onClick={() => addItem(setFaq, { q: '', a: '' })}>+ Tambah FAQ</button>
            </div>
            <div style={{ fontSize: 13, color: '#64748b', marginBottom: 16, lineHeight: 1.6 }}>
              FAQ dapat digunakan untuk menampilkan pertanyaan umum, aturan, atau ketentuan yang berlaku di komunitas Anda. Informasi yang ditulis di sini akan muncul di menu FAQ yang bisa dilihat oleh warga/anggota. Misalnya tata cara pembayaran iuran, jadwal layanan, aturan kas, ketentuan simpan pinjam, atau informasi penting lain yang sering ditanyakan warga.
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              {faq.map((p, i) => (
                <div key={i} style={{ background: '#f8fafc', padding: 16, borderRadius: 16, border: '1px solid #e2e8f0', position: 'relative' }}>
                  <button className="btn-sm" style={{ position: 'absolute', top: 16, right: 16, background: '#fee2e2', color: '#b91c1c' }} onClick={() => removeItem(setFaq, i)}>Hapus</button>
                  <div className="field" style={{ marginBottom: 12 }}>
                    <label className="lbl">Pertanyaan</label>
                    <input type="text" value={p.q} onChange={e => updateItem(setFaq, i, 'q', e.target.value)} placeholder="Tanya..." style={{ paddingRight: 80 }} />
                  </div>
                  <div className="field" style={{ marginBottom: 0 }}>
                    <label className="lbl">Jawaban</label>
                    <textarea value={p.a} onChange={e => updateItem(setFaq, i, 'a', e.target.value)} placeholder="Jawab..." rows={2} style={{ resize: 'vertical' }} />
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="card" style={{ padding: 24 }}>
            <h3 className="sec-title" style={{ padding: 0, background: 'none', border: 'none', marginBottom: 16 }}>Syarat & Ketentuan (S&K)</h3>
            <div style={{ fontSize: 13, color: '#64748b', marginBottom: 16, lineHeight: 1.6 }}>
              S&K berisi aturan atau ketentuan komunitas yang perlu dibaca warga sebelum menggunakan fitur terkait, seperti pengajuan pinjaman atau layanan penabung. Informasi ini akan muncul di menu warga saat mereka melakukan peminjaman atau proses lain yang memerlukan persetujuan ketentuan. Sesuaikan isi S&K dengan kebijakan yang berlaku di komunitas Anda.
            </div>
            <div className="field">
              <label className="lbl">S&K Pinjaman</label>
              <textarea value={f.sk_pinjaman} onChange={e => setF({...f, sk_pinjaman: e.target.value})} rows={3} style={{ resize: 'vertical' }} />
            </div>
            <div className="field" style={{ marginBottom: 0 }}>
              <label className="lbl">S&K Penabung</label>
              <textarea value={f.sk_penabung} onChange={e => setF({...f, sk_penabung: e.target.value})} rows={3} style={{ resize: 'vertical' }} />
            </div>
          </div>
        </div>
      )}

      {/* ── TAB KONTEN ── */}
      {activeTab === 'konten' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          <div className="card" style={{ padding: 24 }}>
            <h3 className="sec-title" style={{ padding: 0, background: 'none', border: 'none', marginBottom: 16 }}>Template Ucapan Ulang Tahun</h3>
            <div style={{ fontSize: 13, color: '#64748b', marginBottom: 16, lineHeight: 1.6 }}>
              Template ini digunakan untuk membuat ucapan ulang tahun otomatis bagi warga yang tanggal lahirnya tercatat di profil. Fitur ini hanya bekerja jika warga/anggota mengisi tanggal lahir di profil masing-masing. Ucapan akan ditampilkan dengan menyesuaikan nama warga, sehingga komunitas dapat memberi sapaan yang lebih personal.
            </div>
            <div className="field">
              <label className="lbl">Pesan Otomatis</label>
              <textarea
                value={f.birthday_template}
                onChange={e => setF({ ...f, birthday_template: e.target.value })}
                rows={3}
                style={{ resize: 'vertical' }}
                placeholder={DEFAULT_BIRTHDAY_TEMPLATE}
              />
              <div style={{ fontSize: 11, color: '#64748b', marginTop: 6, lineHeight: 1.6 }}>
                Gunakan <strong>{'{nama}'}</strong> sebagai penanda nama warga dan <strong>{'{tanggal}'}</strong> sebagai penanda tanggal ucapan. Jika beberapa warga ulang tahun di hari yang sama, sistem akan menggabungkan nama mereka secara otomatis.
              </div>
            </div>
            <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: 14, padding: 14 }}>
              <div style={{ fontSize: 10, fontWeight: 900, color: '#94a3b8', letterSpacing: 1, textTransform: 'uppercase', marginBottom: 6 }}>Preview</div>
              <div style={{ fontSize: 13, color: '#334155', lineHeight: 1.6 }}>
                {(f.birthday_template || DEFAULT_BIRTHDAY_TEMPLATE)
                  .replaceAll('{nama}', 'Bu Sari')
                  .replaceAll('{tanggal}', '21 Mei 2026')}
              </div>
            </div>
          </div>

          <div className="card" style={{ padding: 24 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
              <h3 className="sec-title" style={{ padding: 0, background: 'none', border: 'none' }}>Pengumuman Dashboard</h3>
              <button className="btn-sm btn-ghost" onClick={() => addItem(setPengumuman, { judul: '', isi: '' })}>+ Tambah</button>
            </div>
            <div style={{ fontSize: 13, color: '#64748b', marginBottom: 16, lineHeight: 1.6 }}>
              Pengumuman ini akan tampil di dashboard warga/anggota dan pengurus sebagai informasi penting komunitas. Gunakan untuk menyampaikan kabar singkat seperti perubahan jadwal, pemberitahuan pembayaran, agenda kegiatan, atau informasi operasional yang perlu segera terlihat saat pengguna membuka aplikasi.
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              {pengumuman.map((p, i) => (
                <div key={i} style={{ background: '#f8fafc', padding: 16, borderRadius: 16, border: '1px solid #e2e8f0', position: 'relative' }}>
                  <button className="btn-sm" style={{ position: 'absolute', top: 16, right: 16, background: '#fee2e2', color: '#b91c1c' }} onClick={() => removeItem(setPengumuman, i)}>Hapus</button>
                  <div className="field" style={{ marginBottom: 12 }}>
                    <label className="lbl">Judul Pengumuman</label>
                    <input type="text" value={p.judul} onChange={e => updateItem(setPengumuman, i, 'judul', e.target.value)} placeholder="Judul singkat..." style={{ paddingRight: 80 }} />
                  </div>
                  <div className="field" style={{ marginBottom: 0 }}>
                    <label className="lbl">Isi / Keterangan</label>
                    <textarea value={p.isi} onChange={e => updateItem(setPengumuman, i, 'isi', e.target.value)} placeholder="Tuliskan pengumuman di sini..." rows={3} style={{ resize: 'vertical' }} />
                  </div>
                </div>
              ))}
              {pengumuman.length === 0 && <div className="empty" style={{ padding: 20 }}>Tidak ada pengumuman aktif.</div>}
            </div>
          </div>

          <div className="card" style={{ padding: 24 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
              <h3 className="sec-title" style={{ padding: 0, background: 'none', border: 'none' }}>Banner Slideshow</h3>
              <button className="btn-sm btn-ghost" onClick={() => addItem(setSlides, { url: '', caption: '' })}>+ Tambah Banner</button>
            </div>
            <div style={{ fontSize: 12, color: '#64748b', marginBottom: 16 }}>
              Banner ini akan muncul di halaman utama warga. Gunakan gambar dengan rasio memanjang (landscape).
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              {slides.map((slide, i) => {
                const s = normalizeSlide(slide);
                return (
                <div key={i} style={{ display: 'flex', gap: 12, alignItems: 'center', background: '#f8fafc', padding: 12, borderRadius: 16, border: '1px solid #e2e8f0' }}>
                  <div style={{ width: 80, height: 45, borderRadius: 8, background: '#e2e8f0', overflow: 'hidden', flexShrink: 0, border: '1px solid #cbd5e1' }}>
                    {s.url || s.media ? <img src={resolveImageUrl(s.media || s.url, 'thumb')} style={{ width: '100%', height: '100%', objectFit: 'cover' }} alt="slide" /> : <div style={{ fontSize: 10, textAlign: 'center', lineHeight: '45px', color: '#94a3b8', fontWeight: 800 }}>KOSONG</div>}
                  </div>
                  <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 8 }}>
                    <input 
                      type="file" 
                      accept="image/*" 
                      onChange={async (e) => {
                        const file = e.target.files[0];
                        if(!file) return;
                        try {
                          const media = await uploadImage(file, { folder: 'danawarga/banners', maxW: 1600, maxH: 900 });
                          updateItem(setSlides, i, null, { ...s, url: media.url, media });
                        } catch {
                          alert('Gagal mengupload banner');
                        }
                      }} 
                      style={{ fontSize: 12, width: '100%' }}
                    />
                    <input
                      type="text"
                      value={s.caption}
                      onChange={e => updateItem(setSlides, i, null, { ...s, caption: e.target.value })}
                      placeholder="Caption foto (opsional)"
                      style={{ fontSize: 12, padding: '8px 10px', borderRadius: 8 }}
                    />
                  </div>
                  <button className="btn-sm" style={{ background: '#fee2e2', color: '#b91c1c', border: 'none', borderRadius: 8, padding: '8px 12px' }} onClick={() => removeItem(setSlides, i)}>Hapus</button>
                </div>
                );
              })}
              {slides.length === 0 && <div className="empty" style={{ padding: 20 }}>Belum ada banner slideshow.</div>}
            </div>
          </div>
        </div>
      )}

      {/* ── TAB CLOUD SYNC ── */}
      {activeTab === 'cloud' && (
        <CloudSyncTab activeCommunityId={activeCommunityId} />
      )}

      {/* ── TAB SISTEM ── */}
      {activeTab === 'sistem' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          {SHOW_HIDDEN_SETTINGS_SECTIONS && (
          <div className="card" style={{ padding: 24 }}>
            <h3 className="sec-title" style={{ padding: 0, background: 'none', border: 'none', marginBottom: 8 }}>💾 Backup & Restore Data</h3>
            <div style={{ fontSize: 13, color: '#64748b', marginBottom: 16, lineHeight: 1.6 }}>
              Unduh seluruh data komunitas Anda ke dalam satu file JSON. Gunakan file ini untuk cadangan offline atau migrasi data antar perangkat.
            </div>
            
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div style={{ padding: 16, border: '1px solid #e2e8f0', borderRadius: 12, background: '#f8fafc' }}>
                <div style={{ fontWeight: 800, fontSize: 14, marginBottom: 4 }}>Unduh Cadangan Cloud</div>
                <div style={{ fontSize: 12, color: '#64748b', marginBottom: 12 }}>Mengambil data terbaru langsung dari Supabase Cloud untuk dijadikan cadangan.</div>
                <button 
                  className="btn-primary" 
                  disabled={backingUp}
                  onClick={async () => {
                    setBackingUp(true);
                    try {
                      const { exportFullData } = useAppStore.getState();
                      const result = await exportFullData();
                      if (result) {
                        setToast(`Berhasil! Backup (${result.source}) disimpan sebagai: ${result.fileName}`);
                      }
                    } catch {
                      setToast('Gagal melakukan backup', 'error');
                    }
                    setBackingUp(false);
                  }}
                  style={{ background: '#0f172a' }}
                >
                  {backingUp ? '⏳ Sedang Mengambil Data...' : '📥 Download Backup Cloud (.json)'}
                </button>
              </div>

              <div style={{ padding: 16, border: '1px solid #e2e8f0', borderRadius: 12, background: '#fffbeb' }}>
                <div style={{ fontWeight: 800, fontSize: 14, marginBottom: 4, color: '#92400e' }}>Pulihkan dari Cadangan</div>
                <div style={{ fontSize: 12, color: '#92400e', marginBottom: 12 }}>Pilih file .json cadangan Anda untuk memulihkan seluruh data. <strong>Hati-hati: Data saat ini akan ditimpa!</strong></div>
                <input 
                  type="file" 
                  accept=".json"
                  onChange={async (e) => {
                    const file = e.target.files[0];
                    if (!file) return;
                    
                    if (!window.confirm('🚨 PERINGATAN: Memulihkan data akan MENGHAPUS & MENIMPA seluruh data saat ini di browser dan di Cloud Supabase. Lanjutkan?')) {
                      e.target.value = '';
                      return;
                    }

                    const reader = new FileReader();
                    reader.onload = async (event) => {
                      try {
                        const json = JSON.parse(event.target.result);
                        const { importFullData } = useAppStore.getState();
                        const res = await importFullData(json);
                        
                        if (res.success) {
                          alert('✅ Data berhasil dipulihkan! Halaman akan dimuat ulang.');
                          window.location.reload();
                        } else {
                          alert(`❌ Gagal: ${res.msg}`);
                        }
                      } catch {
                        alert('❌ Error: Format file tidak valid.');
                      }
                    };
                    reader.readAsText(file);
                  }}
                  style={{ fontSize: 12, cursor: 'pointer' }} 
                />
              </div>
            </div>
          </div>
          )}

          <div className="card" style={{ padding: 24 }}>
            <h3 className="sec-title" style={{ padding: 0, background: 'none', border: 'none', marginBottom: 8 }}>Ganti Password Login</h3>
            <div style={{ fontSize: 13, color: '#64748b', marginBottom: 16, lineHeight: 1.6 }}>
              Ganti password yang Anda pakai untuk masuk ke DANAWARGA. Berlaku untuk semua komunitas yang Anda ikuti.
            </div>
            <button className="btn-primary" onClick={() => useAppStore.getState().setModal({ type: 'ganti_password' })}>🔐 Ganti Password</button>
          </div>

          <div className="card" style={{ padding: 24 }}>
            <h3 className="sec-title" style={{ padding: 0, background: 'none', border: 'none', marginBottom: 8, color: '#be123c' }}>Mulai Dari Nol (Hard Reset)</h3>
            <div style={{ fontSize: 13, color: '#64748b', marginBottom: 16, lineHeight: 1.6 }}>
              Hapus semua riwayat transaksi, pinjaman, dan penarikan. Gunakan jika ingin memulai pembukuan baru yang benar-benar bersih. Tindakan ini memerlukan password reset khusus dan <strong>tidak bisa dibatalkan!</strong>
            </div>
            <button className="btn-danger" onClick={handleFullReset} style={{ background: '#be123c' }}>🔥 Reset Seluruh Data Transaksi</button>
          </div>
        </div>
      )}

    </div>
  );
}
