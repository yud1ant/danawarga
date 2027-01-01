import { useState, useEffect, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { bacaTujuan, stateTujuan } from '../lib/tujuanLogin';
import useAuthStore from '../store/authStore';
import useAppStore from '../store/appStore';
import { useShallow } from 'zustand/react/shallow';
import { LOGO_SRC } from '../constants';
import { cekPendaftaran } from '../lib/saklarPendaftaran';
import RegisterTermsModal from '../components/RegisterTermsModal';
import {
  accountCache,
  cacheCommunitiesForMemberships,
  cacheDiriForMemberships,
  identitasMasihSegar,
  isApprovedActiveMembership,
  loadAccountIdentityToCache,
  loadMembershipsToCache,
  membershipCache,
  persistTenantSession,
  resolveTenantSessionFromCache,
} from '../lib/accountMembership';
import KembaliTutup from '../components/KembaliTutup';
import PesanDitutup from '../components/PesanDitutup';
import { cekKomunitasDitutup, ditutupTersimpan } from '../lib/komunitasDitutup';

const readCommunities = () => {
  try { return JSON.parse(localStorage.getItem('dw_communities') || '[]'); } catch { return []; }
};

const DEMO_USERNAME = 'demo';
const DEMO_RESTRICTION_MESSAGE = 'Akun demo hanya untuk percobaan fitur DANAWARGA, jadi tidak bisa membuat komunitas baru. Jika Anda merasa cocok dan ingin membuat komunitas sungguhan, silakan keluar dari akun ini dan lakukan pendaftaran lewat menu pendaftaran komunitas baru.';

export default function HubPage() {
  const navigate = useNavigate();
  // Halaman dari tautan yang dibuka sebelum login; kosong bila masuk seperti biasa.
  const tujuan = bacaTujuan(useLocation().state);
  const user = useAuthStore(s => s.user);
  const logout = useAuthStore(s => s.logout);
  const { setActiveCommunityId } = useAppStore(useShallow(s => ({ setActiveCommunityId: s.setActiveCommunityId })));
  // Baca communities langsung dari localStorage agar tidak tergantung timing Zustand store
  // (race condition: saat login cross-device, store belum update saat HubPage render)
  const [hubCommunities, setHubCommunities] = useState(readCommunities);
  const allCommunities = hubCommunities;

  const [loading, setLoading] = useState(false);
  const [showRegisterInfo, setShowRegisterInfo] = useState(false);
  const [showRegisterTerms, setShowRegisterTerms] = useState(false);
  const [showDemoRestriction, setShowDemoRestriction] = useState(false);
  const isDemoAccount = (user?.hp || user?.username || '').toString().trim().toLowerCase() === DEMO_USERNAME;

  // ── DEBUG: Log semua data yang diperiksa ──

  // ── Filter komunitas yang memang diikuti user ini ──
  const legacyCommunities = allCommunities.map(comm => {
    try {
      const wargaKey = `dw_${comm.id}_warga`;
      const rawWarga = localStorage.getItem(wargaKey);
      if (rawWarga) {
        const wargaList = JSON.parse(rawWarga);
        const me = wargaList.find(w => w.hp === user?.hp && w.aktif !== false && w.status !== 'pending_join');
        if (me) return { ...comm, myRole: me.roles?.[0] || me.role || 'warga' };
      }
    } catch (e) { console.error('Error checking membership', e); }
    return null;
  }).filter(Boolean);

  const membershipCommunities = (() => {
    const account = user?.account_id
      ? accountCache.findById(user.account_id)
      : accountCache.findByUsername(user?.hp);
    const memberships = membershipCache
      .findByAccount(account?.id)
      .filter(isApprovedActiveMembership);

    return memberships.map(membership => {
      const comm = allCommunities.find(item => item.id === membership.tenant_id);
      if (!comm && !membership.tenant_id) return null;
      return {
        ...(comm || {}),
        id: membership.tenant_id,
        nama: comm?.nama || 'Komunitas Saya',
        myRole: membership.roles?.[0] || comm?.role || 'warga',
      };
    }).filter(Boolean);
  })();

  const myCommunities = Array.from(
    new Map([...legacyCommunities, ...membershipCommunities].map(comm => [comm.id, comm])).values()
  );

  useEffect(() => {
    let cancelled = false;

    const refreshMembershipCommunities = async () => {
      try {
        const { isSupabaseConfigured, accountsDb, membershipsDb, komunitasDb, wargaDb } = await import('../lib/supabase');
        if (!isSupabaseConfigured()) return;
        // Baru saja login: daftar komunitas dan data diri sudah terbaru.
        const tersimpan = readCommunities();
        const lengkap = membershipCache.findByAccount(user?.account_id).filter(isApprovedActiveMembership)
          .every(m => tersimpan.some(c => c.id === m.tenant_id));
        if (lengkap && identitasMasihSegar(user?.account_id)) {
          if (!cancelled) {
            const communities = tersimpan;
            setHubCommunities(communities);
            useAppStore.setState({ communities });
          }
          return;
        }

        let memberships = [];
        if (user?.account_id) {
          memberships = await loadMembershipsToCache(user.account_id, { membershipsDb });
        } else if (user?.hp) {
          const identity = await loadAccountIdentityToCache(user.hp, { accountsDb, membershipsDb });
          memberships = identity.memberships || [];
        }

        const communities = await cacheCommunitiesForMemberships(memberships, { komunitasDb });
        await cacheDiriForMemberships(memberships, { wargaDb });

        if (!cancelled) {
          setHubCommunities(communities);
          useAppStore.setState({ communities });
        }
      } catch (err) {
        console.warn('[Hub] Membership refresh skipped:', err);
      }
    };

    refreshMembershipCommunities();
    return () => { cancelled = true; };
  }, [user?.account_id, user?.hp]);

  // Komunitas yang dinonaktifkan superadmin tidak bisa dibuka (SQL 52).
  const [ditutup, setDitutup] = useState(ditutupTersimpan);
  const idKomunitas = myCommunities.map(c => c.id).sort().join(',');
  useEffect(() => {
    if (!idKomunitas) return undefined;
    let batal = false;
    cekKomunitasDitutup(idKomunitas.split(','), { umurMaksMs: 60000 }).then(hasil => { if (!batal) setDitutup(hasil); });
    return () => { batal = true; };
  }, [idKomunitas]);

  const handleSelect = (comm) => {
    setLoading(true);
    const nextSession = resolveTenantSessionFromCache({
      accountId: user?.account_id,
      username: user?.hp,
      tenantId: comm.id,
    });
    if (nextSession) {
      persistTenantSession(nextSession);
      useAuthStore.setState({
        account: nextSession.account,
        user: nextSession.user,
        tenant_id: nextSession.tenant_id,
        membership_id: nextSession.membership_id,
        roles: nextSession.roles,
        isLoggedIn: true,
      });
    }
    // Muatan yang dimulai saat login dipakai terus, tidak diulang.
    setActiveCommunityId(comm.id, { pakaiMuatan: true });
    navigate(tujuan || '/home', { replace: !!tujuanKomunitas });
  };

  // Link lelang amal, patungan kurban, dan saweran sudah menyebut komunitasnya (k=...), jadi langsung dibuka tanpa memilih lagi.
  const tujuanKomunitas = /^\/(lelang|kurban|saweran)\?/.test(tujuan) ? new URLSearchParams(tujuan.split('?')[1]).get('k') : '';
  const komunitasTujuan = tujuanKomunitas && !Object.hasOwn(ditutup, tujuanKomunitas) ? myCommunities.find(c => c.id === tujuanKomunitas) : null;
  const sudahDibuka = useRef(false);
  useEffect(() => {
    if (!komunitasTujuan || sudahDibuka.current) return;
    sudahDibuka.current = true;
    handleSelect(komunitasTujuan);
  });

  // ── Fallback: pastikan tenant_id dari session ada di dalam dw_communities ──
  const authTenantId = useAuthStore(s => s.tenant_id);
  useEffect(() => {
    if (!authTenantId || authTenantId === 'local') return;
    if (allCommunities.find(c => c.id === authTenantId)) return; // Sudah ada, tidak perlu fetch
    
    // Coba fetch dari Supabase
    (async () => {
      try {
        const { isSupabaseConfigured, supabase } = await import('../lib/supabase');
        if (!isSupabaseConfigured()) return;
        
        // Ambil data dari dua sumber: tabel komunitas dan tabel settings (untuk nama asli)
        const [commRes, settingsRes] = await Promise.all([
          supabase.from('komunitas').select('id, nama').eq('id', authTenantId).maybeSingle(),
          supabase.from('settings').select('nama_komunitas').eq('tenant_id', authTenantId).maybeSingle()
        ]);
          
        const commInfo = commRes.data;
        const settingsInfo = settingsRes.data;

        // Prioritas Nama: 1. Nama di Settings, 2. Nama di tabel Komunitas, 3. Fallback
        const cId = authTenantId;
        let cNama = settingsInfo?.nama_komunitas || commInfo?.nama || 'Komunitas Saya';
        
        // Proteksi: Jika nama masih berupa ID (isinya sama dengan ID), ganti ke fallback
        if (cNama.toLowerCase() === cId.toLowerCase()) {
          cNama = 'Komunitas Saya';
        }

        const newComm = { id: cId, nama: cNama, role: user?.roles?.[0] || user?.role || 'warga' };
        
        const newCommsList = [...allCommunities.filter(c => c.id !== cId), newComm];
        localStorage.setItem('dw_communities', JSON.stringify(newCommsList));
        setHubCommunities(newCommsList);
        
        // Juga cache warga entry
        const wargaKey = `dw_${cId}_warga`;
        const existingRaw = localStorage.getItem(wargaKey);
        const existingList = existingRaw ? JSON.parse(existingRaw) : [];
        if (user?.hp && !existingList.find(w => w.hp === user.hp)) {
          existingList.push({ ...user, tenant_id: cId, aktif: true });
          localStorage.setItem(wargaKey, JSON.stringify(existingList));
        }
          
        // Force re-render
        navigate('/hub', { replace: true, state: stateTujuan(tujuan) });
      } catch (err) {
        console.warn('[Hub] Failed to fetch community info:', err);
      }
    })();
  }, [authTenantId, allCommunities.length]);

  // (Fitur auto-select dihapus sesuai permintaan agar user selalu mendarat di Hub)


  return (
    <div style={{ 
      minHeight: '100vh', 
      background: '#f8fafc', // Light gray background
      padding: '60px 24px',
      color: '#0f172a',
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center'
    }}>
      {/* Header Area */}
      <div style={{ textAlign: 'center', marginBottom: 48 }}>
        <div style={{ position: 'relative', display: 'inline-block' }}>
          <img src={LOGO_SRC} style={{ width: 88, height: 'auto', marginBottom: 24, filter: 'drop-shadow(1.5px 0 0 #fff) drop-shadow(-1.5px 0 0 #fff) drop-shadow(0 1.5px 0 #fff) drop-shadow(0 -1.5px 0 #fff) drop-shadow(0 10px 25px rgba(225,29,72,0.15))' }} alt="Logo" />
          <div style={{ position: 'absolute', bottom: 18, right: -4, background: '#10b981', width: 14, height: 14, borderRadius: '50%', border: '3px solid #f8fafc' }}></div>
        </div>
        <h1 style={{ fontSize: 32, fontWeight: 900, letterSpacing: '-1.5px', color: '#0f172a' }}>Halo, {user?.nama || 'Warga'}!</h1>
        <p style={{ color: '#64748b', fontSize: 15, marginTop: 10, fontWeight: 500 }}>Selamat datang kembali. Pilih komunitas Anda.</p>
      </div>

      {/* Community Grid */}
      <div style={{ 
        width: '100%', 
        maxWidth: 400, 
        display: 'flex', 
        flexDirection: 'column', 
        gap: 16 
      }}>
        <div style={{
          order: 2,
          background: '#fff',
          border: '1px solid #e2e8f0',
          borderRadius: 20,
          padding: '16px 18px',
          boxShadow: '0 4px 12px rgba(15,23,42,0.05)',
          textAlign: 'center'
        }}>
          <div style={{ width: 58, height: 58, margin: '0 auto 12px', color: '#e11d48', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <svg viewBox="0 0 64 64" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" style={{ width: 58, height: 58 }} aria-hidden="true">
              <circle cx="32" cy="32" r="13" />
              <circle cx="32" cy="10" r="5" />
              <circle cx="32" cy="54" r="5" />
              <circle cx="10" cy="32" r="5" />
              <circle cx="54" cy="32" r="5" />
              <circle cx="13" cy="13" r="7" />
              <circle cx="51" cy="13" r="7" />
              <circle cx="13" cy="51" r="7" />
              <circle cx="51" cy="51" r="7" />
              <path d="M32 15v4" />
              <path d="M32 45v4" />
              <path d="M15 32h4" />
              <path d="M45 32h4" />
              <path d="M18 18l5 5" />
              <path d="M46 18l-5 5" />
              <path d="M18 46l5-5" />
              <path d="M46 46l-5-5" />
              <circle cx="32" cy="28" r="4" />
              <path d="M23.5 40c1.7-5 5-7 8.5-7s6.8 2 8.5 7" />
            </svg>
          </div>
          <div style={{ fontWeight: 900, fontSize: 14, color: '#0f172a', marginBottom: 6 }}>Satu akun, banyak komunitas</div>
          <div style={{ fontSize: 13, color: '#64748b', lineHeight: 1.6 }}>
            Anda bisa tergabung di RT, perkumpulan, arisan, atau komunitas lain sekaligus. Pilih komunitas yang ingin dibuka dari halaman ini atau gunakan tombol Komunitasku di header setelah login.
          </div>
          <div style={{ marginTop: 10, fontSize: 12, color: '#475569', lineHeight: 1.55, fontWeight: 700 }}>
            Data dan aktivitas setiap komunitas tersimpan terpisah sesuai komunitas masing-masing.
          </div>
        </div>

        {myCommunities.map(comm => {
          const tutup = Object.hasOwn(ditutup, comm.id);
          const accent = tutup ? '#64748b' : comm.color || '#e11d48';
          const role = comm.myRole || 'warga';
          return (
          <div 
            key={comm.id} 
            onClick={tutup ? undefined : () => handleSelect(comm)}
            aria-disabled={tutup || undefined}
            className={tutup ? undefined : 'hub-card'}
            style={{
                background: `linear-gradient(135deg, #ffffff 0%, ${accent}12 45%, ${accent}24 100%)`,
              border: `1px solid ${accent}26`,
              borderRadius: 18,
              padding: '18px 18px 18px 20px',
              display: 'flex',
              alignItems: 'center',
              gap: 14,
              cursor: tutup ? 'default' : 'pointer',
              transition: 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
              position: 'relative',
              overflow: 'hidden',
              boxShadow: '0 12px 30px rgba(15,23,42,0.08)'
            }}
          >
            {/* Glow effect */}
            <div style={{ 
              position: 'absolute', 
              top: 0, left: 0, 
              width: 5, height: '100%', 
              background: accent 
            }} />

            <div style={{ 
              width: 58, height: 58, 
              borderRadius: 16, 
              background: `${accent}12`, 
              display: 'flex', 
              alignItems: 'center', 
              justifyContent: 'center',
              fontSize: 25,
              border: `1px solid ${accent}30`,
              boxShadow: `0 10px 22px ${accent}18`,
              flexShrink: 0
            }}>
              {comm.icon || (
                <svg viewBox="0 0 64 64" fill="none" stroke={accent} strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" style={{ width: 34, height: 34 }} aria-hidden="true">
                  <circle cx="32" cy="17" r="8" fill={`${accent}14`} />
                  <circle cx="18" cy="40" r="7" fill={`${accent}14`} />
                  <circle cx="46" cy="40" r="7" fill={`${accent}14`} />
                  <path d="M32 25v8" />
                  <path d="M27 36l-4 2" />
                  <path d="M37 36l4 2" />
                  <path d="M21 52c2-7 6-10 11-10s9 3 11 10" />
                  <path d="M7 52c1-5 5-8 11-8" />
                  <path d="M57 52c-1-5-5-8-11-8" />
                </svg>
              )}
            </div>

            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontWeight: 900, fontSize: 17, color: '#1e293b', lineHeight: 1.25, overflow: 'hidden', textOverflow: 'ellipsis' }}>{comm.nama}</div>
              <div style={{ color: '#64748b', fontSize: 12, fontWeight: 800, marginTop: 4, lineHeight: 1.45 }}>{tutup ? <PesanDitutup alasan={ditutup[comm.id]} /> : 'Komunitas aktif'}</div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 7, flexWrap: 'wrap', marginTop: 9 }}>
                <span style={{ fontSize: 11, color: accent, background: `${accent}12`, border: `1px solid ${accent}28`, padding: '4px 8px', borderRadius: 999, fontWeight: 900, textTransform: 'uppercase' }}>{role}</span>
              </div>
            </div>

            <div style={{ width: 34, height: 34, borderRadius: '50%', background: '#fff', border: '1px solid #e2e8f0', color: accent, display: tutup ? 'none' : 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 22, fontWeight: 900, boxShadow: '0 6px 14px rgba(15,23,42,0.06)', flexShrink: 0 }}>›</div>
          </div>
          );
        })}

        <div style={{ order: 3, display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
          <button
            type="button"
            onClick={() => isDemoAccount ? setShowDemoRestriction(true) : setShowRegisterInfo(true)}
            title="Buat komunitas baru dengan akun ini"
            style={{
              minHeight: 48,
              background: '#f8fafc',
              border: '1px solid #e2e8f0',
              borderRadius: 8,
              padding: '12px 10px',
              color: '#0f172a',
              fontWeight: 900,
              fontSize: 12,
              cursor: 'pointer',
              boxShadow: '0 6px 14px rgba(15,23,42,0.08)',
              gridColumn: '1 / -1',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              textAlign: 'center'
            }}
          >
            Buat Komunitas Baru
          </button>
          <button
            type="button"
            onClick={() => {
              logout();
              navigate('/login');
            }}
            title="Keluar dari akun ini"
            style={{
              minHeight: 48,
              background: '#fff',
              border: '1px solid #fecaca',
              borderRadius: 8,
              padding: '12px 10px',
              color: '#dc2626',
              fontWeight: 900,
              fontSize: 12,
              cursor: 'pointer',
              boxShadow: '0 6px 14px rgba(220,38,38,0.08)',
              gridColumn: '1 / -1',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              textAlign: 'center'
            }}
          >
            Keluar
          </button>
        </div>

      </div>

      {/* Loading Overlay */}
      {loading && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(15,23,42,0.8)', backdropFilter: 'blur(10px)', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', zIndex: 100 }}>
          <div className="spinner" style={{ borderTopColor: '#e11d48' }}></div>
          <div style={{ marginTop: 20, fontWeight: 800, color: '#fff' }}>Mempersiapkan Data...</div>
        </div>
      )}

      {showRegisterInfo && (
        <div
          onClick={() => setShowRegisterInfo(false)}
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(0,0,0,0.8)',
            backdropFilter: 'blur(5px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 110,
            padding: 20
          }}
        >
          <KembaliTutup onTutup={() => setShowRegisterInfo(false)} />
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              background: '#fff',
              padding: 24,
              borderRadius: 24,
              width: '100%',
              maxWidth: 380,
              boxShadow: '0 25px 50px -12px rgba(0,0,0,0.5)'
            }}
          >
            <div style={{ color: '#0f172a', fontSize: 20, fontWeight: 900, marginBottom: 10 }}>Pendaftaran Komunitas Baru</div>
            <div style={{ color: '#475569', fontSize: 14, lineHeight: 1.7 }}>
              Menu ini digunakan untuk mendaftarkan komunitas baru, seperti RT/RW, grup arisan, koperasi simpan pinjam, paguyuban, klub, perkumpulan atau komunitas lain yang relevan.
            </div>
            <div style={{ color: '#dc2626', fontSize: 13, fontWeight: 800, marginTop: 12 }}>
              Bukan untuk pendaftaran anggota/warga ke komunitas yang sudah ada.
            </div>
            <div style={{ color: '#475569', fontSize: 14, lineHeight: 1.7, marginTop: 10 }}>
              Jika anda ingin bergabung dengan komunitas yang sudah ada, silahkan hubungi Admin komunitas anda untuk mendapatkan undangan.
            </div>
            <div style={{ color: '#475569', fontSize: 14, lineHeight: 1.7, marginTop: 10 }}>
              Jika Anda sudah terdaftar di komunitas, silakan langsung login menggunakan username dan password Anda.
            </div>

            <div style={{ display: 'flex', gap: 10, marginTop: 22 }}>
              <button
                type="button"
                onClick={() => setShowRegisterInfo(false)}
                style={{ flex: 1, padding: 14, borderRadius: 12, border: 'none', background: '#f1f5f9', color: '#64748b', fontWeight: 700, cursor: 'pointer' }}
              >
                Batal
              </button>
              <button
                type="button"
                onClick={async () => {
                  setShowRegisterInfo(false);
                  if ((await cekPendaftaran({ batasMs: 1500 })).dibuka) setShowRegisterTerms(true);
                  else navigate('/register-community');
                }}
                style={{ flex: 1, padding: 14, borderRadius: 12, border: 'none', background: '#dc2626', color: '#fff', fontWeight: 800, cursor: 'pointer' }}
              >
                Lanjut
              </button>
            </div>
          </div>
        </div>
      )}
      {showDemoRestriction && (
        <div
          onClick={() => setShowDemoRestriction(false)}
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(0,0,0,0.8)',
            backdropFilter: 'blur(5px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 110,
            padding: 20
          }}
        >
          <KembaliTutup onTutup={() => setShowDemoRestriction(false)} />
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              background: '#fff',
              padding: 24,
              borderRadius: 24,
              width: '100%',
              maxWidth: 380,
              boxShadow: '0 25px 50px -12px rgba(0,0,0,0.5)',
              textAlign: 'center',
            }}
          >
            <div style={{ fontSize: 38, marginBottom: 12, color: '#dc2626', fontWeight: 900 }}>♥</div>
            <div style={{ color: '#0f172a', fontSize: 20, fontWeight: 900, marginBottom: 10 }}>Maaf</div>
            <div style={{ color: '#475569', fontSize: 14, lineHeight: 1.7 }}>
              {DEMO_RESTRICTION_MESSAGE}
            </div>
            <button
              type="button"
              onClick={() => setShowDemoRestriction(false)}
              style={{ marginTop: 22, width: '100%', padding: 14, borderRadius: 12, border: 'none', background: '#dc2626', color: '#fff', fontWeight: 900, cursor: 'pointer' }}
            >
              Mengerti
            </button>
          </div>
        </div>
      )}
      {showRegisterTerms && (
        <RegisterTermsModal
          onClose={() => setShowRegisterTerms(false)}
          onContinue={() => {
            setShowRegisterTerms(false);
            navigate('/register-community');
          }}
        />
      )}

      <style>{`
        .hub-card:hover {
          transform: translateY(-5px);
          background: rgba(255, 255, 255, 1);
          border-color: #cbd5e1;
          box-shadow: 0 10px 25px rgba(0,0,0,0.08);
        }
        .hub-card:active {
          transform: scale(0.98);
        }
      `}</style>
    </div>
  );
}
