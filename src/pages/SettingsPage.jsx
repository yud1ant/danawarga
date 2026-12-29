import { useEffect, useRef, useState } from 'react';
import useAppStore from '../store/appStore';
import { changedColumns } from '../lib/changedRows';
import { useShallow } from 'zustand/react/shallow';
import JabatanKetua from '../components/masjid/JabatanKetua';
import SaklarLinkLaporan from '../components/masjid/SaklarLinkLaporan';
import { opsiJenisKomunitas, SEBUTAN_ANGGOTA_OPTS, SEBUTAN_KOORDINATOR_OPTS } from '../constants';
import { fmt, resolveImageUrl } from '../utils';
import { uploadImage } from '../lib/mediaUpload';
import CustomSelect from '../components/CustomSelect';
import PilihKota from '../components/PilihKota';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import { migrateToSupabase } from '../lib/supabaseInit';
import { loadFromSupabase } from '../lib/supabaseSync';
import AdminSettingsGuide from '../components/AdminSettingsGuide';
import { showOnboardingAgain } from '../lib/onboardingFlags';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { getTalanganOutstanding } from '../lib/withdrawalLiquidity';
import { MASA_TENGGANG_HARI } from '../lib/tunggakanPinjaman';
import { DEFAULT_BATAS_CASH_PINJAMAN, getBatasCashPinjaman } from '../lib/batasCashPinjaman';
import RupiahInput from '../components/RupiahInput';
import PengurusSection from '../components/PengurusSection';
import PeringatanNominalIuran from '../components/PeringatanNominalIuran';
import { PengingatForm } from '../components/PengingatOtomatis';
import { ringkasanPengingat } from '../lib/pengingatTagihan';
import usePengingatSiap from '../lib/usePengingatSiap';
import usePenjagaPerubahan from '../lib/usePenjagaPerubahan';
import { showIuranFamilyScope } from '../lib/familySavings';
import { BUNGA_FUND_NAMA, hitungBunga, normalisasiPersen, setaraSisaPinjaman } from '../lib/bungaPinjaman';
import KembaliTutup from '../components/KembaliTutup';
import { serverKtpSiap } from '../lib/fotoKtp';
import { HIMBAUAN_BAWAAN, himbauanUntukSimpan } from '../lib/tamu';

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

// ── Struktur menu Setting (pola "Setting HP") ─────────────────────────────
const NEW_FUND_OPTION = '__new_fund__';
const makeFundId = () => `DANA_${Date.now().toString(36).toUpperCase()}`;

const SECTION_TITLES = {
  profil: 'Profil komunitas',
  iuran: 'Iuran bulanan',
  dompet: 'Dompet kas',
  bayar: 'Cara bayar',
  fitur: 'Fitur aktif',
  pinjaman: 'Aturan pinjaman',
  koordinator: 'Koordinator',
  data: 'Data tambahan anggota',
  lencana: 'Lencana',
  pengumuman: 'Pengumuman',
  slideshow: 'Slideshow beranda',
  ultah: 'Ucapan ulang tahun',
  info: 'Tentang, FAQ, dan syarat',
  password: 'Ganti password',
  pengurus: 'Pengurus',
  panduan: 'Panduan pengaturan',
};

// Link lama ?tab=... tetap jalan.
const TAB_ALIASES = {
  umum: 'profil', anggota: 'data', finansial: 'iuran', koordinator: 'koordinator',
  informasi: 'info', konten: 'pengumuman', sistem: 'password', panduan: 'panduan',
};

const sectionFromParam = value => {
  if (!value) return null;
  if (SECTION_TITLES[value]) return value;
  return TAB_ALIASES[value] || null;
};

const MENU_TINTS = {
  blue: { background: '#eff6ff', color: '#2563eb' },
  red: { background: '#fff1f2', color: '#e11d48' },
  green: { background: '#f0fdf4', color: '#16a34a' },
  purple: { background: '#f5f3ff', color: '#7c3aed' },
  amber: { background: '#fffbeb', color: '#d97706' },
  gray: { background: '#f1f5f9', color: '#475569' },
  teal: { background: '#f0fdfa', color: '#0d9488' },
};

function SettingsMenuRow({ icon, tint, title, desc, status, danger, onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      style={{
        display: 'flex', alignItems: 'center', gap: 12, width: '100%', textAlign: 'left',
        padding: '12px 14px', background: '#fff', border: 'none', borderTop: '1px solid #f1f5f9', cursor: 'pointer',
      }}
    >
      <span style={{ width: 36, height: 36, borderRadius: 10, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 18, flexShrink: 0, ...MENU_TINTS[tint] }} aria-hidden="true">{icon}</span>
      <span style={{ flex: 1, minWidth: 0 }}>
        <span style={{ display: 'block', fontSize: 14, fontWeight: 800, color: danger ? '#be123c' : '#0f172a' }}>{title}</span>
        {desc && <span style={{ display: 'block', fontSize: 12, color: '#64748b', marginTop: 1 }}>{desc}</span>}
      </span>
      {status !== undefined && status !== '' && (
        <span style={{ fontSize: 12, color: '#64748b', fontWeight: 700, whiteSpace: 'nowrap', maxWidth: 110, overflow: 'hidden', textOverflow: 'ellipsis' }}>{status}</span>
      )}
      <span style={{ color: '#cbd5e1', fontSize: 18, fontWeight: 700 }} aria-hidden="true">›</span>
    </button>
  );
}

function SettingsMenuGroup({ title, children }) {
  return (
    <div>
      <div style={{ fontSize: 12, fontWeight: 800, color: '#64748b', margin: '0 4px 6px', textTransform: 'uppercase', letterSpacing: 0.6 }}>{title}</div>
      <div style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: 18, overflow: 'hidden' }} className="settings-menu-group">
        {children}
      </div>
    </div>
  );
}

function ToggleRow({ title, desc, checked, onChange, disabled, note }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 14, padding: '14px 16px', borderTop: '1px solid #f1f5f9', opacity: disabled ? 0.55 : 1 }}>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontSize: 15, fontWeight: 800, color: '#0f172a' }}>{title}</div>
        {desc && <div style={{ fontSize: 13, color: '#64748b', marginTop: 2, lineHeight: 1.5 }}>{desc}</div>}
        {note && <div style={{ fontSize: 12, color: '#b45309', marginTop: 4, fontWeight: 600 }}>{note}</div>}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={!!checked}
        aria-label={title}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        style={{
          width: 50, height: 28, borderRadius: 14, border: 'none', padding: 0, position: 'relative', flexShrink: 0,
          background: checked ? '#e11d48' : '#cbd5e1', cursor: disabled ? 'not-allowed' : 'pointer', transition: 'background .15s',
        }}
      >
        <span style={{ position: 'absolute', top: 3, left: checked ? 25 : 3, width: 22, height: 22, borderRadius: '50%', background: '#fff', boxShadow: '0 1px 3px rgba(0,0,0,.25)', transition: 'left .15s' }} />
      </button>
    </div>
  );
}

// Form baru dibuka setelah pengaturan komunitas ini datang dari server. Sebelumnya, membuka
// ulang (refresh) halaman ini mengisi form dengan nilai bawaan aplikasi, dan menekan Simpan
// bisa menimpa pengaturan komunitas.
export default function SettingsPage() {
  const tenantId = useAppStore(s => s.activeCommunityId);
  const sudahDimuat = useAppStore(s => s.communityLoadedId === s.activeCommunityId);
  const dariServer = useAppStore(s => !!s.activeCommunityId && s.settings?.tenant_id === s.activeCommunityId);
  // Komunitas yang memang belum punya baris pengaturan tetap boleh mengisi form.
  const [tanpaBaris, setTanpaBaris] = useState(null);
  const [gagal, setGagal] = useState(false);
  const perluCek = isSupabaseConfigured() && sudahDimuat && !dariServer && tanpaBaris !== tenantId;
  useEffect(() => {
    if (!perluCek) return undefined;
    let alive = true;
    supabase.from('settings').select('tenant_id').eq('tenant_id', tenantId).limit(1)
      .then(({ data, error }) => {
        if (!alive) return;
        if (!error && data?.length === 0) setTanpaBaris(tenantId);
        else setGagal(true);
      }, () => { if (alive) setGagal(true); });
    return () => { alive = false; };
  }, [perluCek, tenantId]);

  const siap = !isSupabaseConfigured() || (sudahDimuat && (dariServer || tanpaBaris === tenantId));
  if (siap) return <SettingsForm key={tenantId} />;
  return (
    <div style={{ padding: '48px 16px', textAlign: 'center', color: '#64748b', fontSize: 14 }} role="status">
      {perluCek && gagal ? (
        <>
          <p style={{ margin: '0 0 14px' }}>Pengaturan belum bisa dimuat. Periksa sinyal lalu coba lagi.</p>
          <button type="button" className="btn-primary" onClick={() => window.location.reload()}>Coba lagi</button>
        </>
      ) : 'Memuat pengaturan...'}
    </div>
  );
}

function SettingsForm() {
  const { settings, simpanPengaturan, activeCommunityId, funds, setToast, setModal, closeModal, getFin, txns, familyGroups, loans } = useAppStore(useShallow(s => ({ settings: s.settings, simpanPengaturan: s.simpanPengaturan, activeCommunityId: s.activeCommunityId, funds: s.funds, setToast: s.setToast, setModal: s.setModal, closeModal: s.closeModal, getFin: s.getFin, txns: s.txns, familyGroups: s.familyGroups, loans: s.loans, withdrawals: s.withdrawals, arisans: s.arisans })));
  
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
    bunga_aktif: settings?.bunga_aktif === true,
    bunga_persen: settings?.bunga_persen || '',
    iuran_aktif: settings?.iuran_aktif !== false,
    ...(settings?.bukti_link_aktif === false ? { bukti_link_aktif: false } : {}),
    ...(settings?.tamu_aktif === true ? { tamu_aktif: true } : {}),
    ...(settings?.kas_tunai_aktif === true ? { kas_tunai_aktif: true } : {}),
    ...(settings?.tamu_wajib_ktp === true ? { tamu_wajib_ktp: true } : {}),
    ...(settings?.tamu_himbauan ? { tamu_himbauan: settings.tamu_himbauan } : {}),
    sp_aktif: settings?.sp_aktif === true,
    ll_aktif: settings?.ll_aktif === true,
    approval_2tahap: settings?.approval_2tahap || false,
    arisan_aktif: settings?.arisan_aktif === true,
    tabungan_keluarga_aktif: settings?.tabungan_keluarga_aktif ?? null,
    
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
    pinjaman_minimal: settings?.pinjaman_minimal || '',
    pinjaman_kelipatan: settings?.pinjaman_kelipatan || '',
    pinjaman_plafon: settings?.pinjaman_plafon || '',
    pinjaman_plafon_kali_tabungan: settings?.pinjaman_plafon_kali_tabungan || '',
    pinjaman_wajib_penjamin: settings?.pinjaman_wajib_penjamin !== false,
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


  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const [section, setSection] = useState(() => sectionFromParam(searchParams.get('tab')));
  const activeTab = section;
  const pengingatSiap = usePengingatSiap();
  // Bunga pinjaman: layar penjelasan wajib sebelum dinyalakan + cek kolom SQL 34.
  const [bungaInfo, setBungaInfo] = useState(false);
  const [bungaSiap, setBungaSiap] = useState(isSupabaseConfigured ? null : true); // null=cek, true=SQL 34 ada, false=belum
  useEffect(() => {
    if (!isSupabaseConfigured) return undefined;
    let alive = true;
    supabase.from('loans').select('bunga_total').limit(1)
      .then(({ error }) => { if (alive) setBungaSiap(!error); })
      .catch(() => { if (alive) setBungaSiap(false); });
    return () => { alive = false; };
  }, []);
  // Saklar pinjaman (SQL 38): hanya muncul & tersimpan setelah kolomnya ada.
  const [pinjamanOn, setPinjamanOn] = useState(settings?.pinjaman_aktif !== false);
  const [saklarPinjamanSiap, setSaklarPinjamanSiap] = useState(false);
  useEffect(() => {
    let alive = true;
    supabase.from('settings').select('pinjaman_aktif').limit(1)
      .then(({ error }) => { if (alive) setSaklarPinjamanSiap(!error); })
      .catch(() => { if (alive) setSaklarPinjamanSiap(false); });
    return () => { alive = false; };
  }, []);
  const pinjamanBerjalan = (loans || []).filter(l => ['PENDING', 'MENUNGGU_BENDAHARA', 'DISETUJUI', 'AKTIF', 'TERLAMBAT'].includes(l.status));
  const ubahSaklarPinjaman = (value) => {
    if (!value && pinjamanBerjalan.length > 0) {
      setToast(`Pinjaman belum bisa dimatikan: masih ada ${pinjamanBerjalan.length} pinjaman yang diajukan atau belum lunas. Selesaikan dulu.`, 'error');
      return;
    }
    if (!value && !window.confirm('Matikan pinjaman? Menu dan pengajuan pinjaman disembunyikan; tabungan tetap jalan seperti biasa.')) return;
    setPinjamanOn(value);
  };
  // Link bukti publik (SQL 49): saklarnya hanya muncul & tersimpan setelah kolomnya ada.
  const [linkBuktiSiap, setLinkBuktiSiap] = useState(false);
  useEffect(() => {
    let alive = true;
    supabase.from('settings').select('bukti_link_aktif').limit(1)
      .then(({ error }) => { if (alive) setLinkBuktiSiap(!error); })
      .catch(() => { if (alive) setLinkBuktiSiap(false); });
    return () => { alive = false; };
  }, []);
  // Kas tunai & bank (SQL 62): mati secara bawaan.
  const [kasTunaiSiap, setKasTunaiSiap] = useState(false);
  useEffect(() => {
    let alive = true;
    supabase.from('settings').select('kas_tunai_aktif').limit(1)
      .then(({ error }) => { if (alive) setKasTunaiSiap(!error); })
      .catch(() => { if (alive) setKasTunaiSiap(false); });
    return () => { alive = false; };
  }, []);
  // Tamu menginap (SQL 50): mati secara bawaan.
  const [tamuSiap, setTamuSiap] = useState(false);
  const [ktpSiap, setKtpSiap] = useState(false);
  const [cekKtp, setCekKtp] = useState('');
  useEffect(() => {
    let alive = true;
    supabase.from('settings').select('tamu_aktif').limit(1)
      .then(({ error }) => { if (alive) setTamuSiap(!error); })
      .catch(() => { if (alive) setTamuSiap(false); });
    // Foto KTP tamu: pilihannya hanya muncul setelah SQL 51.
    supabase.from('settings').select('tamu_wajib_ktp').limit(1)
      .then(({ error }) => { if (alive) setKtpSiap(!error); })
      .catch(() => { if (alive) setKtpSiap(false); });
    return () => { alive = false; };
  }, []);
  // Jasa admin dipotong saat cair: pilihan hanya muncul & tersimpan setelah SQL 37.
  const [feeWaktu, setFeeWaktu] = useState(settings?.admin_fee_waktu === 'awal' ? 'awal' : 'akhir');
  const [jasaAwalSiap, setJasaAwalSiap] = useState(false);
  useEffect(() => {
    let alive = true;
    supabase.from('loans').select('admin_fee_dipotong').limit(1)
      .then(({ error }) => { if (alive) setJasaAwalSiap(!error); })
      .catch(() => { if (alive) setJasaAwalSiap(false); });
    return () => { alive = false; };
  }, []);

  // Isi pengaturan dari satu keadaan form (dipakai untuk form sekarang dan form saat dibuka).
  const susunPengaturan = ({ f, pengumuman, slides, koord, faq, customFields, badgeDefs, jenisIuran, sinomanInt, pinjamanOn, feeWaktu }) => ({
    ...f,
    admin_fee_persen: Number(f.admin_fee_persen),
    admin_fee_minimal: Number(f.admin_fee_minimal),
    ...(saklarPinjamanSiap ? { pinjaman_aktif: pinjamanOn !== false } : {}),
    ...(linkBuktiSiap ? { bukti_link_aktif: f.bukti_link_aktif !== false } : {}),
    ...(tamuSiap ? { tamu_aktif: f.tamu_aktif === true, tamu_himbauan: himbauanUntukSimpan(f.tamu_himbauan) } : {}),
    ...(kasTunaiSiap ? { kas_tunai_aktif: f.kas_tunai_aktif === true } : {}),
    ...(ktpSiap ? { tamu_wajib_ktp: f.tamu_wajib_ktp === true } : {}),
    // Berlaku untuk pengajuan berikutnya; pinjaman yang sudah diajukan tetap.
    ...(jasaAwalSiap ? { admin_fee_waktu: feeWaktu === 'awal' ? 'awal' : 'akhir' } : {}),
    // Bunga flat: berlaku untuk pengajuan berikutnya saja (pinjaman berjalan tetap).
    bunga_aktif: f.bunga_aktif === true && normalisasiPersen(f.bunga_persen) > 0,
    bunga_persen: normalisasiPersen(f.bunga_persen) || null,
    pinjaman_min_saldo: Number(f.pinjaman_min_saldo),
    pinjaman_max_cicilan: Math.max(1, Number(f.pinjaman_max_cicilan) || 12),
    pinjaman_batas_cash: getBatasCashPinjaman({ pinjaman_batas_cash: Math.floor(Number(f.pinjaman_batas_cash)) }),
    // Kosong / 0 = tidak dibatasi.
    pinjaman_minimal: Math.max(0, Math.floor(Number(f.pinjaman_minimal) || 0)),
    pinjaman_kelipatan: Math.max(0, Math.floor(Number(f.pinjaman_kelipatan) || 0)),
    pinjaman_plafon: Math.max(0, Math.floor(Number(f.pinjaman_plafon) || 0)),
    pinjaman_plafon_kali_tabungan: Math.min(100, Math.max(0, Number(f.pinjaman_plafon_kali_tabungan) || 0)),
    pinjaman_wajib_penjamin: f.pinjaman_wajib_penjamin !== false,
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
  });

  // Mengembalikan 'ok', 'ditolak' (isian perlu dibetulkan), atau 'gagal' (belum diterima server).
  const saveSettings = async () => {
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
        return 'ditolak';
      }
      const lockedFund = Object.keys(talangan.byFund).find(fundId => {
        const next = (myFunds || []).find(item => item.id === fundId);
        return !next || String(next.nama || '').trim().toLowerCase().startsWith('arsip -');
      });
      if (lockedFund) {
        const name = (funds || []).find(item => item.id === lockedFund)?.nama || lockedFund;
        setToast(`Dompet ${name} belum bisa dihapus atau diarsip. Masih ada talangan ${fmt(talangan.byFund[lockedFund].sisa)} yang belum kembali dari SP.`, 'error');
        return 'ditolak';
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
      return 'ditolak';
    }

    // 1. Save Settings: hanya yang diubah di form ini, supaya perubahan dari HP lain
    // selama form terbuka tidak dikembalikan ke nilai lama. Pengaturan yang belum pernah
    // terisi tetap mendapat nilai bawaan form.
    const isiForm = susunPengaturan(JSON.parse(draftJson));
    const perubahan = changedColumns(susunPengaturan(JSON.parse(baseline)), isiForm);
    const tersimpan = useAppStore.getState().settings || {};
    Object.entries(isiForm).forEach(([key, value]) => {
      const kosong = v => v === undefined || v === null || v === '';
      if (kosong(tersimpan[key]) && !kosong(value)) perubahan[key] = value;
    });

    // 2. Kirim ke server. Isian yang diketik selama menunggu tetap dihitung belum disimpan.
    if (menyimpanRef.current) return 'gagal';
    menyimpanRef.current = true;
    setMenyimpan(true);
    setGalatSimpan('');
    const hasil = await simpanPengaturan(perubahan, myFunds);
    menyimpanRef.current = false;
    setMenyimpan(false);
    if (hasil.success) {
      setBaseline(draftJson);
      setKeluar(null);
      setToast('Pengaturan berhasil disimpan!');
      return 'ok';
    }
    if (hasil.bagian === 'dompet') {
      // Pengaturan sudah masuk; yang tersisa hanya perubahan dompet.
      setBaseline(JSON.stringify({ ...JSON.parse(draftJson), myFunds: JSON.parse(baseline).myFunds }));
    }
    setGalatSimpan(hasil.error?.hint === 'kunci_uang'
      ? hasil.error.message
      : `${hasil.bagian === 'dompet' ? 'Perubahan dompet' : 'Pengaturan'} BELUM tersimpan ke server. Isian masih ada di sini. Periksa sinyal, lalu coba lagi.`);
    return 'gagal';
  };

  // ── Deteksi perubahan belum disimpan ──
  const draftValue = { f, pengumuman, slides, koord, faq, customFields, badgeDefs, jenisIuran, myFunds, sinomanInt, pinjamanOn, feeWaktu };
  const draftJson = JSON.stringify(draftValue);
  const [baseline, setBaseline] = useState(() => draftJson);
  const [menyimpan, setMenyimpan] = useState(false);
  const [galatSimpan, setGalatSimpan] = useState('');
  const menyimpanRef = useRef(false);
  const [keluar, setKeluar] = useState(null); // { lanjut } = perpindahan yang ditahan
  const isDirty = draftJson !== baseline;
  usePenjagaPerubahan(isDirty, lanjut => setKeluar({ lanjut }));

  const restoreDraft = json => {
    const v = JSON.parse(json);
    setF(v.f); setPengumuman(v.pengumuman); setSlides(v.slides); setKoord(v.koord); setFaq(v.faq);
    setCustomFields(v.customFields); setBadgeDefs(v.badgeDefs); setJenisIuran(v.jenisIuran);
    setFundDraft({ tenantId: activeCommunityId, funds: v.myFunds }); setSinomanInt(v.sinomanInt);
    setPinjamanOn(v.pinjamanOn); setFeeWaktu(v.feeWaktu);
  };
  const discardChanges = () => { setGalatSimpan(''); restoreDraft(baseline); };
  const buangLaluLanjut = () => {
    const { lanjut } = keluar;
    discardChanges();
    setKeluar(null);
    lanjut();
  };
  const simpanLaluLanjut = async () => {
    const { lanjut } = keluar;
    const hasil = await saveSettings();
    if (hasil === 'gagal') return; // pilihan tetap terbuka dengan keterangan gagal
    setKeluar(null);
    if (hasil === 'ok') lanjut();
  };
  const openSection = next => { setSection(next); window.scrollTo({ top: 0 }); };
  const goHome = () => {
    if (isDirty) { setKeluar({ lanjut: () => openSection(null) }); return; }
    openSection(null);
  };

  // List helpers
  const addItem = (setter, emptyObj) => setter(p => [emptyObj, ...p]);
  // Selalu membuat salinan: objek ini berasal dari store, jadi mengubahnya langsung membuat
  // perubahan dompet tampak "tidak berubah" dan tidak pernah dikirim ke server.
  const updateItem = (setter, i, field, val) => setter(p => { const n=[...p]; n[i] = field ? { ...n[i], [field]: val } : val; return n; });
  const removeItem = (setter, i) => setter(p => p.filter((_, idx) => idx !== i));

  // "+ Buat dompet baru" dari pilihan dompet iuran: dompet baru saldo 0 masuk draf dompet,
  // lalu ikut tersimpan lewat tombol Simpan (setFunds tanpa saldo seperti biasa).
  const createFundForIuran = (index, iuran) => {
    const fundId = makeFundId();
    const nama = `Dana ${String(iuran?.nama || '').trim() || 'Iuran Baru'}`;
    setMyFunds(prev => [...prev, { id: fundId, nama, saldo: 0 }]);
    updateItem(setJenisIuran, index, 'fund_id', fundId);
    setToast(`Dompet "${nama}" dibuat. Jangan lupa Simpan.`);
  };



  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      {/* ── Header ── */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        {section && (
          <button type="button" onClick={goHome} aria-label="Kembali ke menu Setting" className="btn-sm btn-ghost" style={{ minWidth: 40, fontSize: 18, padding: '6px 10px' }}>←</button>
        )}
        <h2 style={{ fontSize: section ? 20 : 24, fontWeight: 900, color: '#0f172a', letterSpacing: '-0.5px', margin: 0 }}>
          {section ? (section === 'data' ? `Data tambahan ${String(f.sebutan_anggota || 'anggota').toLowerCase()}` : section === 'koordinator' ? `${f.sebutan_koordinator || 'Koordinator'}` : SECTION_TITLES[section]) : 'Setting'}
        </h2>
      </div>

      {/* ── Menu utama ── */}
      {!section && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 18, maxWidth: 720 }}>
          <SettingsMenuGroup title="Komunitas">
            <SettingsMenuRow icon="🏘️" tint="blue" title="Profil komunitas" desc="Nama, alamat, ketua, bendahara, sebutan" status={f.nama_komunitas} onClick={() => openSection('profil')} />
          </SettingsMenuGroup>

          <SettingsMenuGroup title="Uang dan iuran">
            <SettingsMenuRow icon="📅" tint="red" title="Iuran bulanan" desc="Jenis iuran, nominal, mulai ditagih" status={f.iuran_aktif === false ? 'Mati' : `${jenisIuran.length} iuran`} onClick={() => openSection('iuran')} />
            <SettingsMenuRow icon="👛" tint="red" title="Dompet kas" desc="Ganti nama dompet, dana cadangan, bisa dipinjam" status={`${(myFunds || []).filter(fd => !String(fd.nama || '').toLowerCase().startsWith('arsip -')).length} dompet`} onClick={() => openSection('dompet')} />
            <SettingsMenuRow icon="🏦" tint="red" title="Cara bayar" desc="Rekening bank dan QRIS untuk transfer" status={f.rek_aktif ? 'Aktif' : 'Mati'} onClick={() => openSection('bayar')} />
            {pengingatSiap && (f.iuran_aktif !== false || f.sp_aktif) && (
              <SettingsMenuRow icon="🔔" tint="red" title="Pengingat otomatis" desc="Ingatkan iuran dan cicilan lewat aplikasi" status={ringkasanPengingat(settings)} onClick={() => setModal({ content: <PengingatForm onClose={closeModal} /> })} />
            )}
          </SettingsMenuGroup>

          <SettingsMenuGroup title="Fitur">
            <SettingsMenuRow icon="🎛️" tint="green" title="Fitur aktif" desc="Iuran, simpan pinjam, arisan, tabungan keluarga, koordinator" status={`${[f.iuran_aktif !== false, f.sp_aktif, f.arisan_aktif, f.sp_aktif && f.tabungan_keluarga_aktif !== false, f.gunakan_koordinator].filter(Boolean).length} aktif`} onClick={() => openSection('fitur')} />
            {f.sp_aktif && pinjamanOn && (
              <SettingsMenuRow icon="🐷" tint="green" title="Aturan pinjaman" desc="Batas, cicilan, biaya jasa, syarat" onClick={() => openSection('pinjaman')} />
            )}
            {f.gunakan_koordinator && (
              <SettingsMenuRow icon="📍" tint="green" title={f.sebutan_koordinator || 'Koordinator'} desc="Petugas pengumpul iuran" status={`${koord.length}`} onClick={() => openSection('koordinator')} />
            )}
          </SettingsMenuGroup>

          <SettingsMenuGroup title={f.sebutan_anggota || 'Anggota'}>
            <SettingsMenuRow icon="🪪" tint="purple" title="Data Warga" desc="KK, NIK, anggota keluarga, dan kolom sendiri" status={settings?.data_warga_aktif === true ? 'Aktif' : settings?.data_warga_aktif == null && settings?.jenis_komunitas === 'RT/RW' ? 'Belum diatur' : 'Mati'} onClick={() => navigate('/data-warga?atur=1')} />
            {customFields.length > 0 && (
              <SettingsMenuRow icon="📋" tint="purple" title={`Data tambahan ${String(f.sebutan_anggota || 'anggota').toLowerCase()}`} desc="Kolom isian tambahan, misalnya pekerjaan" status={customFields.length ? `${customFields.length} kolom` : ''} onClick={() => openSection('data')} />
            )}
            <SettingsMenuRow icon="🏅" tint="purple" title="Lencana" desc="Tanda peran, misalnya Ketua atau Panitia" status={badgeDefs.length ? `${badgeDefs.length}` : ''} onClick={() => openSection('lencana')} />
          </SettingsMenuGroup>

          <SettingsMenuGroup title="Tampilan dan info">
            <SettingsMenuRow icon="📢" tint="amber" title="Pengumuman" desc="Tampil di beranda" status={pengumuman.length ? `${pengumuman.length}` : ''} onClick={() => openSection('pengumuman')} />
            <SettingsMenuRow icon="🖼️" tint="amber" title="Slideshow beranda" desc="Gambar berganti di beranda" status={slides.length ? `${slides.length}` : ''} onClick={() => openSection('slideshow')} />
            <SettingsMenuRow icon="🎂" tint="amber" title="Ucapan ulang tahun" desc="Pesan otomatis untuk yang berulang tahun" onClick={() => openSection('ultah')} />
            <SettingsMenuRow icon="❓" tint="amber" title="Tentang, FAQ, dan syarat" desc="Informasi untuk anggota" status={faq.length ? `${faq.length} FAQ` : ''} onClick={() => openSection('info')} />
          </SettingsMenuGroup>

          <SettingsMenuGroup title="Akun dan data">
            <SettingsMenuRow icon="🔑" tint="gray" title="Pengurus" desc="Tambah, serahkan, atau cabut admin" onClick={() => openSection('pengurus')} />
            <SettingsMenuRow icon="🔐" tint="gray" title="Ganti password" desc="Password untuk masuk DANAWARGA" onClick={() => openSection('password')} />
            <SettingsMenuRow icon="💾" tint="gray" title="Backup data" desc="Unduh salinan data komunitas" onClick={() => navigate('/backup')} />
          </SettingsMenuGroup>

          <SettingsMenuGroup title="Bantuan">
            <SettingsMenuRow icon="🚀" tint="teal" title={'Tampilkan kartu "Mulai di sini"'} desc="Panduan langkah awal di Beranda" onClick={() => { showOnboardingAgain(activeCommunityId); navigate('/home'); }} />
            <SettingsMenuRow icon="📘" tint="teal" title="Panduan pengaturan" desc="Penjelasan lengkap tiap pengaturan" onClick={() => openSection('panduan')} />
          </SettingsMenuGroup>
        </div>
      )}

      {/* ── Fitur aktif ── */}
      {section === 'fitur' && (
        <div>
          <p style={{ fontSize: 13, color: '#64748b', margin: '0 0 12px', lineHeight: 1.6 }}>Fitur bisa dinyalakan atau dimatikan kapan saja. Data yang sudah tercatat tidak terhapus; menunya saja yang disembunyikan.</p>
          <div style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: 18, overflow: 'hidden' }} className="settings-menu-group">
            <ToggleRow
              title="Iuran bulanan"
              desc={`${f.sebutan_anggota || 'Anggota'} membayar iuran rutin tiap bulan, lengkap dengan tunggakan. Matikan bila hanya mencatat kas masuk dan keluar (misalnya infaq).`}
              checked={f.iuran_aktif !== false}
              onChange={value => {
                if (!value) {
                  const iuranTxnCount = (txns || []).filter(t => t.jenis_txn === 'IURAN').length;
                  const pesan = iuranTxnCount > 0
                    ? `Sudah ada ${iuranTxnCount} transaksi iuran. Riwayat dan saldonya tetap aman, hanya menu Iuran dan Tunggakan yang disembunyikan. Matikan iuran?`
                    : 'Menu Iuran dan Tunggakan akan disembunyikan. Matikan iuran?';
                  if (!window.confirm(pesan)) return;
                }
                setF({ ...f, iuran_aktif: value });
              }}
            />
            <ToggleRow
              title="Simpan pinjam"
              desc={`${f.sebutan_anggota || 'Anggota'} bisa menabung dan meminjam dari kas. Jika dimatikan, proses simpan pinjam dibekukan.`}
              checked={f.sp_aktif}
              onChange={value => setF({ ...f, sp_aktif: value })}
            />
            {saklarPinjamanSiap && (
              <ToggleRow
                title="Pinjaman"
                desc={`${f.sebutan_anggota || 'Anggota'} bisa mengajukan pinjaman. Matikan bila komunitas hanya ingin menabung (menu jadi "Simpanan").`}
                checked={f.sp_aktif && pinjamanOn}
                disabled={!f.sp_aktif}
                note={!f.sp_aktif ? 'Hanya bisa dipakai bila Simpan pinjam aktif.' : ''}
                onChange={ubahSaklarPinjaman}
              />
            )}
            <ToggleRow
              title="Tabungan keluarga"
              desc="Anggota keluarga bisa menabung bersama dan membuat kantong impian (menu Keluargaku)."
              checked={f.sp_aktif && f.tabungan_keluarga_aktif !== false}
              disabled={!f.sp_aktif}
              note={!f.sp_aktif ? 'Hanya bisa dipakai bila Simpan pinjam aktif.' : ''}
              onChange={value => setF({ ...f, tabungan_keluarga_aktif: value })}
            />
            <ToggleRow
              title="Arisan"
              desc="Kocok atau giliran, setoran arisan tercatat. Diatur lewat menu Arisan."
              checked={f.arisan_aktif}
              onChange={value => setF({ ...f, arisan_aktif: value })}
            />
            <ToggleRow
              title={`${f.sebutan_koordinator || 'Koordinator'} (petugas pengumpul)`}
              desc="Petugas membantu mengumpulkan iuran. Uangnya dicatat di kas petugas sampai diserahkan ke bendahara."
              checked={f.gunakan_koordinator}
              onChange={value => setF({ ...f, gunakan_koordinator: value })}
            />
            {linkBuktiSiap && (
              <ToggleRow
                title="Link bukti setoran"
                desc="Bukti yang dikirim lewat WA dilengkapi link untuk mengecek keasliannya tanpa login. Nama disamarkan; saldo dan sisa pinjaman tidak ditampilkan. Jika dimatikan, semua link yang sudah dikirim ikut tidak bisa dibuka."
                checked={f.bukti_link_aktif !== false}
                onChange={value => setF({ ...f, bukti_link_aktif: value })}
              />
            )}
            {kasTunaiSiap && (
              <ToggleRow
                title="Kas &amp; Bank"
                desc="Dashboard admin dan bendahara menampilkan berapa uang yang tunai di tangan dan berapa yang di bank. Setelah dinyalakan, isi dulu kedua angkanya di Dashboard, dan setiap pencatatan uang wajib memilih tunai atau transfer. Pengeluaran yang melebihi uang tunai atau bank ditolak. Saldo dompet tidak berubah."
                checked={f.kas_tunai_aktif === true}
                onChange={value => setF({ ...f, kas_tunai_aktif: value })}
              />
            )}
            {tamuSiap && (
              <>
                <ToggleRow
                  title="Tamu menginap"
                  desc={`${f.sebutan_anggota || 'Warga'} melaporkan tamu yang menginap, atau tamu mengisi sendiri lewat link. Data hanya dilihat tuan rumah, admin, dan ${(f.sebutan_koordinator || 'Koordinator').toLowerCase()} wilayahnya, lalu dihapus otomatis 90 hari setelah tamu pulang. Jika dimatikan, link yang sudah dikirim tidak bisa dibuka.`}
                  checked={f.tamu_aktif === true}
                  onChange={value => setF({ ...f, tamu_aktif: value })}
                />
                {f.tamu_aktif === true && ktpSiap && (
                  <div style={{ margin: '0 0 14px 16px', borderLeft: '3px solid #fecdd3' }}>
                    <ToggleRow
                      title="Wajib foto KTP"
                      desc="Tamu utama wajib melampirkan foto KTP. Foto dikecilkan, diberi tanda air, dan disimpan tertutup. Hanya pengurus yang bisa membukanya, setiap pembukaan dicatat, dan foto dihapus otomatis 7 hari setelah tamu pulang. Pengurus yang mencatat sendiri boleh tanpa foto."
                      checked={f.tamu_wajib_ktp === true}
                      disabled={cekKtp === 'cek'}
                      note={cekKtp === 'gagal' ? 'Belum bisa dinyalakan: server foto KTP belum terpasang atau koneksi terputus.' : ''}
                      onChange={async value => {
                        if (value) {
                          setCekKtp('cek');
                          const siap = await serverKtpSiap();
                          setCekKtp(siap ? '' : 'gagal');
                          if (!siap) return;
                        }
                        setF(x => ({ ...x, tamu_wajib_ktp: value }));
                      }}
                    />
                  </div>
                )}
                {f.tamu_aktif === true && (
                  <div style={{ padding: '0 16px 16px' }}>
                    <label htmlFor="tamu-himbauan" style={{ display: 'block', fontSize: 14, fontWeight: 800, color: '#0f172a', marginBottom: 4 }}>Himbauan untuk tamu</label>
                    <p style={{ fontSize: 13, color: '#64748b', margin: '0 0 8px', lineHeight: 1.5 }}>Tampil di formulir yang diisi tamu. Satu baris satu butir. Kosongkan untuk memakai himbauan bawaan.</p>
                    <textarea
                      id="tamu-himbauan" rows={9} maxLength={2000}
                      value={f.tamu_himbauan ?? HIMBAUAN_BAWAAN.join('\n')}
                      onChange={e => setF({ ...f, tamu_himbauan: e.target.value })}
                      style={{ width: '100%', boxSizing: 'border-box', padding: 12, border: '1px solid #cbd5e1', borderRadius: 12, fontSize: 16, lineHeight: 1.5, resize: 'vertical' }}
                    />
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      )}

      {/* ── TAB PANDUAN ── */}
      {activeTab === 'panduan' && (
        <AdminSettingsGuide />
      )}

      {/* ── TAB UMUM ── */}
      {activeTab === 'profil' && (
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
            <PilihKota value={f.kota_komunitas} onChange={v => setF({...f, kota_komunitas: v})} />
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
          <JabatanKetua />
          <SaklarLinkLaporan />
          <div className="g3">
            <CustomSelect 
              label="Jenis Komunitas"
              options={opsiJenisKomunitas(settings?.jenis_komunitas)}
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
      {(activeTab === 'data' || activeTab === 'lencana') && (
        <div className="card" style={{ padding: 24 }}>
          {activeTab === 'data' && (
          <>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
            <h3 className="sec-title" style={{ padding: 0, background: 'none', border: 'none' }}>Kolom isian tambahan</h3>
          </div>
          <div style={{ fontSize: 13, color: '#64748b', marginBottom: 20, lineHeight: 1.6 }}>
            Kolom lama yang sudah ada tetap bisa diubah di sini. Untuk menambah kolom baru, pakai <b>Data Warga</b>: isinya tersimpan terenkripsi dan kolom lama ikut dipindah saat dinyalakan.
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
            {customFields.length === 0 && <div className="empty" style={{ padding: 20 }}>Belum ada kolom tambahan.</div>}
          </div>

          </>
          )}

          {activeTab === 'lencana' && (
          <div>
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
          )}
        </div>
      )}

      {/* ── TAB FINANSIAL ── */}
      {['iuran', 'dompet', 'bayar'].includes(activeTab) && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          
          {/* Kelola Kantong Dana (Dompet) */}
          {activeTab === 'dompet' && (
          <div className="card" style={{ padding: 24 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, marginBottom: 16 }}>
              <h3 className="sec-title" style={{ padding: 0, background: 'none', border: 'none' }}>Daftar dompet kas</h3>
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
              Dompet kas adalah tempat uang disimpan, tampil di Dashboard sebagai saldo per dompet. Dompet biasanya dibuat otomatis dari menu Iuran bulanan. Tambah dompet di sini hanya bila perlu dompet tanpa iuran, misalnya Kas Sosial.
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
                        <span style={{ fontSize: 12, color: '#64748b', fontWeight: 600 }}>Dana cadangan (tidak boleh dipinjam):</span>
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
          )}

          {/* Kelola Jenis Iuran */}
          {activeTab === 'iuran' && (
          <div className="card" style={{ padding: 24 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, marginBottom: 16 }}>
              <h3 className="sec-title" style={{ padding: 0, background: 'none', border: 'none' }}>Jenis iuran</h3>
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
              Tulis nama iuran, nominal per bulan, lalu pilih uangnya masuk ke dompet mana. Belum punya dompetnya? Pilih "+ Buat dompet baru". Nominal tetap bisa diubah khusus per warga.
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
                      label="Masuk ke dompet"
                      options={[
                        ...myFunds
                          .filter(fd => !String(fd.id).startsWith('FUND-') || fd.id === j.fund_id)
                          .map(fd => ({ id: fd.id, nama: fd.nama || 'Tanpa Nama' })),
                        { id: NEW_FUND_OPTION, nama: '+ Buat dompet baru' },
                      ]}
                      value={j.fund_id}
                      onChange={val => (val === NEW_FUND_OPTION ? createFundForIuran(i, j) : updateItem(setJenisIuran, i, 'fund_id', val))}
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
                  <PeringatanNominalIuran jenis={j} sebutan={f.sebutan_anggota} />

                  {/* Hanya bila ada data keluarga atau setelannya bukan bawaan (ANALISIS-MODE-KELUARGA). */}
                  {showIuranFamilyScope(j, familyGroups) && (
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
                  )}
                </div>
              ))}
            </div>
          </div>
          )}

          {SHOW_HIDDEN_SETTINGS_SECTIONS && (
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
          )}

          {activeTab === 'iuran' && (
          <div className="card" style={{ padding: 24 }}>
            <h3 className="sec-title" style={{ padding: 0, background: 'none', border: 'none', marginBottom: 16 }}>Mulai ditagih dan dana lain-lain</h3>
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
          )}

          {SHOW_HIDDEN_SETTINGS_SECTIONS && (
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
          )}

          {activeTab === 'bayar' && (
          <div className="card" style={{ padding: 24 }}>
            <h3 className="sec-title" style={{ padding: 0, background: 'none', border: 'none', marginBottom: 16 }}>Rekening bank dan QRIS</h3>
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
          )}
        </div>
      )}

      {/* ── TAB SIMPAN PINJAM ── */}
      {activeTab === 'pinjaman' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          <div className="card" style={{ padding: 24 }}>
            <h3 className="sec-title" style={{ padding: 0, background: 'none', border: 'none', marginBottom: 16 }}>Aturan pinjaman</h3>
            {!f.sp_aktif && (
              <div style={{ fontSize: 13, color: '#64748b', lineHeight: 1.6 }}>
                Simpan pinjam sedang mati. Nyalakan dulu di <button type="button" onClick={() => openSection('fitur')} style={{ border: 'none', background: 'none', padding: 0, color: '#e11d48', fontWeight: 800, cursor: 'pointer' }}>Fitur aktif</button>.
              </div>
            )}

            {f.sp_aktif && !pinjamanOn && (
              <div style={{ fontSize: 13, color: '#64748b', lineHeight: 1.6 }}>
                Pinjaman sedang dimatikan (komunitas simpanan saja). Nyalakan dulu di <button type="button" onClick={() => openSection('fitur')} style={{ border: 'none', background: 'none', padding: 0, color: '#e11d48', fontWeight: 800, cursor: 'pointer' }}>Fitur aktif</button>.
              </div>
            )}

            {f.sp_aktif && pinjamanOn && (
              <>
                <div className="field" style={{ marginBottom: 24 }}>
                  <label className="lbl">Biaya jasa pengelola pinjaman</label>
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
                  {jasaAwalSiap && (
                    <div style={{ marginTop: 10 }}>
                      <label className="lbl" style={{ fontSize: 12 }}>Waktu bayar jasa</label>
                      <CustomSelect
                        options={[
                          { id: 'akhir', nama: 'Saat pelunasan (bawaan)' },
                          { id: 'awal', nama: 'Dipotong saat pencairan' },
                        ]}
                        value={feeWaktu}
                        onChange={val => setFeeWaktu(val === 'awal' ? 'awal' : 'akhir')}
                      />
                    </div>
                  )}
                  <div style={{ fontSize: 11, color: '#64748b', marginTop: 8 }}>
                    {jasaAwalSiap && feeWaktu === 'awal'
                      ? 'Jasa langsung dipotong saat pinjaman cair dan dicatat sebagai pendapatan Jasa Admin. Contoh: pinjam Rp1.000.000, jasa 2% = Rp20.000, peminjam menerima Rp980.000 dan tetap mencicil Rp1.000.000. Berlaku untuk pengajuan berikutnya; pinjaman yang sudah diajukan tidak berubah.'
                      : 'Pinjaman dicairkan utuh tanpa potongan. Biaya jasa dibayar peminjam saat pelunasan dan dicatat sebagai pendapatan Jasa Admin.'}
                  </div>
                </div>

                <div className="field" style={{ marginBottom: 24 }}>
                  <label className="lbl">Bunga pinjaman (flat, per bulan)</label>
                  <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                    <CustomSelect
                      options={[
                        { id: 'no', nama: 'NONAKTIF' },
                        { id: 'yes', nama: 'AKTIF' }
                      ]}
                      value={f.bunga_aktif ? 'yes' : 'no'}
                      onChange={val => {
                        if (val !== 'yes') { setF({ ...f, bunga_aktif: false }); return; }
                        if (bungaSiap === false) { setToast('Fitur bunga belum siap: jalankan SQL 34 dulu.', 'error'); return; }
                        setBungaInfo(true);
                      }}
                    />
                    <div style={{ position: 'relative', flex: 1, minWidth: '80px' }}>
                      <input type="number" inputMode="decimal" min="0" max="20" step="0.1" value={f.bunga_persen} onChange={e => setF({ ...f, bunga_persen: e.target.value })} disabled={!f.bunga_aktif} placeholder="1" style={{ width: '100%', height: 48, paddingRight: 24 }} />
                      <span style={{ position: 'absolute', right: 10, top: 14, fontSize: 13, color: '#64748b', fontWeight: 800 }}>%</span>
                    </div>
                  </div>
                  <div style={{ fontSize: 11, color: '#64748b', marginTop: 8, lineHeight: 1.5 }}>
                    {f.bunga_aktif && normalisasiPersen(f.bunga_persen) > 0
                      ? <>Contoh: pinjam Rp 1.000.000 selama 5 bulan → bunga {fmt(hitungBunga(1000000, f.bunga_persen, 1).bunga_per_bulan)}/bulan, total {fmt(hitungBunga(1000000, f.bunga_persen, 5).bunga_total)}. </>
                      : 'Mati: pinjaman tanpa bunga (seperti sekarang). '}
                    Hanya berlaku untuk pinjaman baru; pendapatan masuk dompet {BUNGA_FUND_NAMA}.{' '}
                    <button type="button" onClick={() => setBungaInfo(true)} style={{ border: 'none', background: 'none', padding: 0, color: '#2563eb', fontWeight: 700, fontSize: 11, cursor: 'pointer' }}>Baca penjelasan</button>
                    {bungaSiap === false && <div style={{ color: '#b91c1c', fontWeight: 700, marginTop: 4 }}>Belum bisa dinyalakan: SQL 34 belum dijalankan.</div>}
                  </div>
                  {f.bunga_aktif && f.bunga_persen !== '' && normalisasiPersen(f.bunga_persen) <= 0 && (
                    <div style={{ fontSize: 11, color: '#b91c1c', fontWeight: 700, marginTop: 4 }}>Isi persen bunga (lebih dari 0) agar bunga berlaku.</div>
                  )}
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

                    <div style={{ marginLeft: 30, display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 12 }}>
                      <div>
                        <label className="lbl" style={{ fontSize: 11 }}>Minimal Pinjaman (Rp)</label>
                        <RupiahInput inputMode="numeric" value={f.pinjaman_minimal} onChange={e => setF({...f, pinjaman_minimal: e.target.value})} placeholder="Tidak dibatasi" style={{ padding: '8px 12px', fontSize: 13 }} />
                      </div>
                      <div>
                        <label className="lbl" style={{ fontSize: 11 }}>Kelipatan (Rp)</label>
                        <RupiahInput inputMode="numeric" value={f.pinjaman_kelipatan} onChange={e => setF({...f, pinjaman_kelipatan: e.target.value})} placeholder="Bebas" style={{ padding: '8px 12px', fontSize: 13 }} />
                      </div>
                      <div>
                        <label className="lbl" style={{ fontSize: 11 }}>Plafon per Orang (Rp)</label>
                        <RupiahInput inputMode="numeric" value={f.pinjaman_plafon} onChange={e => setF({...f, pinjaman_plafon: e.target.value})} placeholder="Tidak dibatasi" style={{ padding: '8px 12px', fontSize: 13 }} />
                      </div>
                      <div>
                        <label className="lbl" style={{ fontSize: 11 }}>Maks. × Saldo Tabungan</label>
                        <input type="number" inputMode="decimal" min="0" step="0.5" value={f.pinjaman_plafon_kali_tabungan} onChange={e => setF({...f, pinjaman_plafon_kali_tabungan: e.target.value})} placeholder="Tidak dibatasi" style={{ padding: '8px 12px', fontSize: 13 }} />
                      </div>
                    </div>
                    <div style={{ marginLeft: 30, fontSize: 11, color: '#64748b', marginTop: -6, lineHeight: 1.5 }}>
                      Kosongkan bila tidak dibatasi. Bila plafon dan "× saldo tabungan" sama-sama diisi, yang dipakai batas yang lebih kecil. Hanya berlaku untuk pengajuan baru; pinjaman yang sudah berjalan tidak berubah. Batas dana yang boleh dipinjamkan diatur lewat dana cadangan di Setting → Dompet kas.
                    </div>

                    <label style={{ display: 'flex', alignItems: 'flex-start', gap: 12, cursor: 'pointer', color: '#0f172a' }}>
                      <input type="checkbox" checked={f.pinjaman_wajib_penjamin !== false} onChange={e => setF({...f, pinjaman_wajib_penjamin: e.target.checked})} style={{ marginTop: 2 }} />
                      <div>
                        <div style={{ fontWeight: 700, fontSize: 13 }}>Wajib Isi Penjamin</div>
                        <div style={{ fontSize: 11, color: '#64748b', marginTop: 4 }}>Nama dan nomor HP penjamin wajib diisi saat mengajukan. Jika dimatikan, penjamin boleh dikosongkan.</div>
                      </div>
                    </label>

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
          {!f.gunakan_koordinator && (
            <div style={{ fontSize: 13, color: '#64748b', lineHeight: 1.6 }}>
              Fitur {f.sebutan_koordinator || 'koordinator'} sedang mati. Nyalakan dulu di <button type="button" onClick={() => openSection('fitur')} style={{ border: 'none', background: 'none', padding: 0, color: '#e11d48', fontWeight: 800, cursor: 'pointer' }}>Fitur aktif</button>.
            </div>
          )}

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
      {activeTab === 'info' && (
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
      {['ultah', 'pengumuman', 'slideshow'].includes(activeTab) && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          {activeTab === 'ultah' && (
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
          )}

          {activeTab === 'pengumuman' && (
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
          )}

          {activeTab === 'slideshow' && (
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
          )}
        </div>
      )}

      {/* ── TAB CLOUD SYNC ── */}
      {activeTab === 'cloud' && (
        <CloudSyncTab activeCommunityId={activeCommunityId} />
      )}

      {/* ── Pengurus (SQL 31) ── */}
      {activeTab === 'pengurus' && <PengurusSection />}

      {/* ── TAB SISTEM ── */}
      {activeTab === 'password' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          <div className="card" style={{ padding: 24 }}>
            <h3 className="sec-title" style={{ padding: 0, background: 'none', border: 'none', marginBottom: 8 }}>Ganti Password Login</h3>
            <div style={{ fontSize: 13, color: '#64748b', marginBottom: 16, lineHeight: 1.6 }}>
              Ganti password yang Anda pakai untuk masuk ke DANAWARGA. Berlaku untuk semua komunitas yang Anda ikuti.
            </div>
            <button className="btn-primary" onClick={() => useAppStore.getState().setModal({ type: 'ganti_password' })}>🔐 Ganti Password</button>
          </div>
        </div>
      )}


      {/* ── Bar simpan (muncul bila ada perubahan) ── */}
      {section && isDirty && (
        <>
          <div style={{ height: 76 }} aria-hidden="true" />
          <div className="settings-savebar" style={galatSimpan ? { flexWrap: 'wrap', justifyContent: 'flex-end' } : undefined}>
            <span role={galatSimpan ? 'alert' : undefined} style={{ flex: galatSimpan ? '1 0 100%' : 1, minWidth: 0, fontSize: galatSimpan ? 12 : 13, lineHeight: 1.4, fontWeight: 700, color: galatSimpan ? '#b91c1c' : '#b45309' }}>{galatSimpan || '● Ada perubahan belum disimpan'}</span>
            <button type="button" className="btn-ghost" onClick={discardChanges} disabled={menyimpan} style={{ margin: 0 }}>Batal</button>
            <button type="button" className="btn-primary" onClick={saveSettings} disabled={menyimpan} style={{ margin: 0, opacity: menyimpan ? 0.6 : 1 }}>{menyimpan ? 'Menyimpan...' : (galatSimpan ? 'Coba Lagi' : 'Simpan')}</button>
          </div>
        </>
      )}

      {bungaInfo && (() => {
        const persen = normalisasiPersen(f.bunga_persen) || 1;
        const contoh = hitungBunga(1000000, persen, 5);
        const sudahAktif = f.bunga_aktif;
        return (
          <div className="modal-bg" onClick={() => setBungaInfo(false)}>
            <KembaliTutup onTutup={() => setBungaInfo(false)} />
            <div className="modal" onClick={e => e.stopPropagation()} style={{ maxWidth: 460, maxHeight: '88vh', overflowY: 'auto', fontSize: 13, color: '#334155', lineHeight: 1.6 }}>
              <h3 style={{ fontSize: 17, fontWeight: 900, color: '#0f172a', margin: '0 0 8px' }}>Tentang bunga pinjaman</h3>
              <p style={{ margin: '0 0 10px' }}>
                Aplikasi memakai <b>bunga flat</b>, metode yang umum dipakai koperasi dan simpan pinjam warga. Bunga dihitung dari <b>pokok awal</b>, bukan dari sisa pinjaman, jadi angsuran sama setiap bulan.
              </p>
              <div style={{ background: '#fffbeb', border: '1px solid #fde68a', borderRadius: 10, padding: '10px 12px', margin: '0 0 10px' }}>
                <b>Contoh:</b> pinjam Rp 1.000.000, bunga {persen}%/bulan, 5× angsuran
                <div>• Bunga per bulan: {fmt(contoh.bunga_per_bulan)}</div>
                <div>• Angsuran per bulan: {fmt(200000 + contoh.bunga_per_bulan)} (pokok {fmt(200000)} + bunga {fmt(contoh.bunga_per_bulan)})</div>
                <div>• Total bunga: {fmt(contoh.bunga_total)}</div>
              </div>
              <b>Aturan:</b>
              <ul style={{ margin: '4px 0 10px', paddingLeft: 18 }}>
                <li>Hanya berlaku untuk <b>pinjaman baru</b>. Pinjaman yang sudah berjalan tidak berubah.</li>
                <li>Bunga per bulan <b>dibulatkan ke atas ke Rp 100</b>.</li>
                <li>Bunga <b>tetap dibayar penuh</b> walaupun pinjaman dilunasi lebih cepat.</li>
                <li>Setiap pembayaran melunasi <b>bunga dulu</b>, sisanya untuk pokok. Bunga ikut ditagih otomatis saat bayar angsuran.</li>
                <li>Bunga terpisah dari Jasa Admin; keduanya bisa dipakai bersamaan.</li>
                <li>Mematikan bunga hanya berlaku untuk pengajuan berikutnya.</li>
                <li>Bunga flat {persen}%/bulan untuk 12 bulan setara sekitar {setaraSisaPinjaman(persen, 12)}%/bulan bila dihitung dari sisa pinjaman. Sebaiknya dicantumkan di Syarat &amp; Ketentuan agar transparan.</li>
              </ul>
              <p style={{ margin: '0 0 14px' }}>
                <b>Pendapatan bunga</b> dicatat di dompet <b>{BUNGA_FUND_NAMA}</b>. Pemanfaatannya diserahkan ke <b>kebijakan masing-masing komunitas</b>. Bila ingin dijadikan kas komunitas atau dana lain, pindahkan lewat <b>Transfer Dompet</b>.
              </p>
              <div style={{ display: 'flex', gap: 8 }}>
                <button type="button" className="btn-ghost" style={{ flex: 1, margin: 0 }} onClick={() => setBungaInfo(false)}>{sudahAktif ? 'Tutup' : 'Batal'}</button>
                {!sudahAktif && (
                  <button type="button" className="btn-primary" style={{ flex: 1, margin: 0 }} onClick={() => {
                    setF({ ...f, bunga_aktif: true, bunga_persen: f.bunga_persen === '' ? '1' : f.bunga_persen });
                    setBungaInfo(false);
                  }}>Saya mengerti, aktifkan</button>
                )}
              </div>
            </div>
          </div>
        );
      })()}

      {keluar && (
        <div className="modal-bg">
          <KembaliTutup onTutup={() => { if (!menyimpan) setKeluar(null); }} />
          <div className="modal" role="dialog" aria-modal="true" aria-labelledby="judul-keluar-setting" style={{ maxWidth: 420 }}>
            <h3 id="judul-keluar-setting" style={{ fontSize: 17, fontWeight: 900, color: '#0f172a', margin: '0 0 6px' }}>Simpan perubahan dulu?</h3>
            <p style={{ fontSize: 13, color: '#64748b', margin: '0 0 16px', lineHeight: 1.6 }}>Perubahan di halaman ini belum disimpan.</p>
            {galatSimpan && <div className="alert-w" role="alert" style={{ fontSize: 12, lineHeight: 1.5, marginBottom: 12 }}>{galatSimpan}</div>}
            <div style={{ display: 'flex', gap: 8 }}>
              <button type="button" className="btn-ghost" style={{ flex: 1, margin: 0 }} disabled={menyimpan} onClick={buangLaluLanjut}>Buang</button>
              <button type="button" className="btn-primary" style={{ flex: 1, margin: 0, opacity: menyimpan ? 0.6 : 1 }} disabled={menyimpan} onClick={simpanLaluLanjut}>{menyimpan ? 'Menyimpan...' : (galatSimpan ? 'Coba Lagi' : 'Simpan')}</button>
            </div>
            <button type="button" className="btn-ghost btn-block" style={{ marginTop: 8 }} disabled={menyimpan} onClick={() => setKeluar(null)}>Tetap di sini</button>
          </div>
        </div>
      )}
    </div>
  );
}
