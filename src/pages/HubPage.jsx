import { useState, useEffect, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { bacaTujuan, stateTujuan } from '../lib/tujuanLogin';
import useAuthStore from '../store/authStore';
import useAppStore from '../store/appStore';
import { useShallow } from 'zustand/react/shallow';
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
import DaftarHub from '../components/DaftarHub';
import { bacaTerakhir, catatTerakhir } from '../lib/hubKomunitas';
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

  const akun = user?.account_id || user?.hp || '';
  const handleSelect = (comm) => {
    setLoading(true);
    catatTerakhir(akun, comm.id);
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
    <div>
      <DaftarHub
        nama={user?.nama}
        komunitas={myCommunities}
        terakhir={bacaTerakhir(akun)}
        ditutup={ditutup}
        onPilih={handleSelect}
        onBuat={() => (isDemoAccount ? setShowDemoRestriction(true) : setShowRegisterInfo(true))}
        onKeluar={() => { logout(); navigate('/login'); }}
      />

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
    </div>
  );
}
