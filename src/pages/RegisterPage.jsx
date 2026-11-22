import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import useAppStore from '../store/appStore';
import useAuthStore from '../store/authStore';
import { LOGO_SRC, BRAND_NAME, BRAND_TAGLINE, JENIS_KOMUNITAS_OPTS, SEBUTAN_ANGGOTA_OPTS, SEBUTAN_KOORDINATOR_OPTS, INIT_SETTINGS, DEFAULT_JENIS_IURAN } from '../constants';
import { uid } from '../utils';
import CustomSelect from '../components/CustomSelect';
import { COMMUNITY_REGISTRATION_ENABLED } from '../config/featureFlags';
import { passwordWeakness, WEAK_PASSWORD_MESSAGE } from '../lib/passwordAuth';
import { accountsDb, membershipsDb, supabase, isSupabaseConfigured } from '../lib/supabase';
import { accountCache, cacheAccount, cacheMemberships, composeTenantSession, persistTenantSession } from '../lib/accountMembership';

const DEMO_USERNAME = 'demo';
const DEMO_RESTRICTION_MESSAGE = 'Akun demo hanya untuk percobaan fitur DANAWARGA, jadi tidak bisa membuat komunitas baru. Jika Anda merasa cocok dan ingin membuat komunitas sungguhan, silakan keluar dari akun ini dan lakukan pendaftaran lewat menu pendaftaran komunitas baru.';

export default function RegisterPage() {
  const navigate = useNavigate();
  const { setWargaList, setSettings, setFunds, wargaList, addAdminNotif, setActiveCommunityId } = useAppStore();
  const { login } = useAuthStore();
  const currentAccount = useAuthStore(s => s.account);
  const currentUser = useAuthStore(s => s.user);
  const isLoggedIn = useAuthStore(s => s.isLoggedIn);
  const reuseLoggedInAccount = isLoggedIn && currentUser?.account_id;
  const isDemoAccount = (currentAccount?.username || currentUser?.hp || currentUser?.username || '').toString().trim().toLowerCase() === DEMO_USERNAME;
  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const [form, setForm] = useState({
    nama_komunitas: '', nama_rt: '', jenis_komunitas: 'RT/RW',
    sebutan_anggota: 'Warga', sebutan_koordinator: 'Koordinator',
    nama_admin: '', hp: '', password: '', konfirmasi: '',
  });

  const set = (k, v) => setForm(p => ({ ...p, [k]: v }));

  const nextStep = () => {
    if (!form.nama_komunitas.trim()) { setError('Nama komunitas wajib diisi'); return; }
    setError(''); setStep(2);
  };

  const handleSubmit = async (e) => {
    if (!COMMUNITY_REGISTRATION_ENABLED) { e?.preventDefault?.(); return; }
    e?.preventDefault();
    setError('');
    if (isDemoAccount) { setError(DEMO_RESTRICTION_MESSAGE); return; }
    if (!form.nama_komunitas.trim()) { setError('Nama komunitas wajib diisi'); return; }
    const adminName = reuseLoggedInAccount ? (currentUser.nama || currentAccount?.nama || currentUser.hp || 'Admin') : form.nama_admin;
    const adminUsername = reuseLoggedInAccount ? (currentAccount?.username || currentUser.hp || currentUser.username) : form.hp;
    const adminPassword = reuseLoggedInAccount ? (currentAccount?.password ?? currentUser.password ?? '') : form.password;

    if (!adminName?.trim()) { setError('Nama admin wajib diisi'); return; }
    if (!adminUsername?.trim()) { setError('Username wajib diisi'); return; }

    if (!reuseLoggedInAccount) {
      if (form.password.length < 6) { setError('Password minimal 6 karakter'); return; }
      if (form.password !== form.konfirmasi) { setError('Password tidak cocok'); return; }
      if (passwordWeakness(form.password, form.hp)) { setError(WEAK_PASSWORD_MESSAGE); return; }
      if (wargaList.find(w => w.hp === form.hp)) { setError('Username sudah terdaftar'); return; }
      if (accountCache.findByUsername(form.hp)) { setError('Username sudah terdaftar'); return; }
    }

    let existingSupabaseAccount = null;
    if (!reuseLoggedInAccount && isSupabaseConfigured()) {
      try {
        const existingAccount = await accountsDb.getByUsername(form.hp);
        if (existingAccount) {
          const existingMemberships = await membershipsDb.getByAccount(existingAccount.id);
          // Dicek di server; browser tidak lagi membandingkan password.
          const { verifyLogin } = await import('../lib/passwordAuth');
          const passwordMatches = existingMemberships.length === 0
            && (await verifyLogin(form.hp, form.password)).ok === true;
          if (!passwordMatches || existingMemberships.length > 0) {
            setError('Username sudah terdaftar');
            return;
          }
          existingSupabaseAccount = existingAccount;
        }
      } catch (err) {
        setError('Gagal memvalidasi username: ' + (err?.message || err));
        return;
      }
    }

    setLoading(true);
    try {
      const tenantId = uid();
      const adminId = uid();
      const accountId = reuseLoggedInAccount ? currentUser.account_id : (existingSupabaseAccount?.id || `acc_${uid()}`);
      const membershipId = `mem_${uid()}`;
      const now = new Date().toISOString();
      const cachedAccount = reuseLoggedInAccount
        ? (accountCache.findById(accountId) || accountCache.findByUsername(adminUsername))
        : existingSupabaseAccount;
      const accountPassword = adminPassword || cachedAccount?.password || '';

      // Build settings
      const newSettings = {
        ...INIT_SETTINGS,
        nama_komunitas: form.nama_komunitas,
        nama_rt: form.nama_rt,
        jenis_komunitas: form.jenis_komunitas,
        sebutan_anggota: form.sebutan_anggota,
        sebutan_koordinator: form.sebutan_koordinator,
        iuran_mulai: new Date().toISOString().slice(0, 7),
        jenis_iuran: [{ id: 'IURAN1', nama: 'Iuran ' + form.nama_komunitas, fund_id: 'DANA_IURAN1', warna: '#dc2626', nominal_default: 0, masuk_cadangan: true, bisa_dipinjam: true }],
      };

      // Build admin user
      const adminUser = {
        id: adminId, tenant_id: tenantId, account_id: accountId,
        nama: adminName, hp: adminUsername,
        password: accountPassword, // local: plain text. Nanti bcrypt saat online
        roles: ['admin'], aktif: true, status: 'approved',
        created_at: now,
      };

      const account = {
        ...(reuseLoggedInAccount ? cachedAccount : {}),
        ...(reuseLoggedInAccount ? currentAccount : {}),
        id: accountId,
        username: adminUsername,
        nama: adminName,
        no_hp: currentUser?.hp2 || currentUser?.no_hp || adminUsername,
        created_at: currentAccount?.created_at || cachedAccount?.created_at || now,
        updated_at: now,
      };
      if (accountPassword || !reuseLoggedInAccount) account.password = accountPassword;

      const membership = {
        id: membershipId,
        account_id: accountId,
        tenant_id: tenantId,
        warga_id: adminId,
        roles: ['admin'],
        status: 'approved',
        aktif: true,
        joined_at: now,
        created_at: now,
        updated_at: now,
      };

      // Build funds
      const newFunds = [
        { id: 'DANA_IURAN1', nama: 'Dana Iuran ' + form.nama_komunitas, saldo: 0 },
        { id: 'SP', nama: 'Dana Simpan Pinjam', saldo: 0 },
        { id: 'LL', nama: 'Dana Lain-Lain', saldo: 0 },
      ];

      // Initialize Multi-Community state
      const newComm = { id: tenantId, nama: form.nama_komunitas, role: 'admin' };
      const existingComms = JSON.parse(localStorage.getItem('dw_communities') || '[]');
      const newCommsList = [...existingComms, newComm];
      
      const previousStore = useAppStore.getState();
      if (previousStore._unsubscribeRealtime) previousStore._unsubscribeRealtime();
      useAppStore.setState({
        communities: newCommsList,
        activeCommunityId: tenantId,
        settings: newSettings,
        funds: newFunds,
        txns: [],
        loans: [],
        payments: [],
        wargaList: [],
        withdrawals: [],
        transferReports: [],
        dawisCollections: [],
        arisans: [],
        kataWarga: [],
        kataSaya: [],
        nomorPenting: [],
        adminNotifs: [],
        broadcasts: [],
        broadcastDismissals: [],
        pollingList: [],
        familyGroups: [],
        inventaris: [],
        barangWarga: [],
        galleryAlbums: [],
        archives: [],
        _unsubscribeRealtime: null,
      });
      localStorage.setItem('dw_communities', JSON.stringify(newCommsList));
      localStorage.setItem('dw_active_comm_id', tenantId);

      // ── PENTING: Buat record komunitas di Supabase DULU sebelum sync apapun ──
      // Tanpa ini, semua sync (warga, funds, settings, dll) akan gagal
      // karena Foreign Key constraint tenant_id → komunitas.id
      if (isSupabaseConfigured()) {
        await accountsDb.upsert(account);

        const { error: commErr } = await supabase
          .from('komunitas')
          .upsert({ id: tenantId, nama: form.nama_komunitas, created_by_account_id: accountId }, { onConflict: 'id' });
        if (commErr) {
          console.error('[Register] Gagal membuat komunitas di Supabase:', commErr.message);
          throw new Error('Gagal membuat komunitas di Supabase: ' + commErr.message);
          // Lanjut saja — data tetap tersimpan di localStorage
        } else {
          console.log('[Register] ✓ Komunitas berhasil dibuat di Supabase:', tenantId);
        }

        await supabase.from('warga').upsert(adminUser, { onConflict: 'id' });
        await membershipsDb.upsert(membership);
      }

      cacheAccount(account);
      cacheMemberships([membership]);

      // Now set the isolated data. Because active_comm_id is set to tenantId, 
      // these will save to dw_[tenantId]_settings etc.
      setSettings(newSettings);
      setFunds(newFunds);
      setWargaList([adminUser]);
      addAdminNotif(`Tenant Baru: ${form.nama_komunitas}`);

      if (reuseLoggedInAccount) {
        const sessionData = composeTenantSession({ account, membership, warga: adminUser });
        persistTenantSession(sessionData);
        useAuthStore.setState({
          account,
          user: sessionData.user,
          tenant_id: sessionData.tenant_id,
          membership_id: sessionData.membership_id,
          roles: sessionData.roles,
          isLoggedIn: true,
        });
        setActiveCommunityId(tenantId);
        navigate('/home');
        return;
      }

      // Auto login
      const result = await login(adminUsername, adminPassword, [adminUser], newSettings);
      if (result?.success) {
        setActiveCommunityId(tenantId); // Ensure context is fully loaded
        navigate('/home');
      }
    } catch (err) {
      setError('Terjadi kesalahan: ' + err.message);
    } finally {
      setLoading(false);
    }
  };

  if (!COMMUNITY_REGISTRATION_ENABLED) {
    const backPath = reuseLoggedInAccount ? '/hub' : '/login';
    return (
      <div style={{ minHeight: '100vh', background: 'linear-gradient(135deg, #dc2626 0%, #991b1b 100%)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
        <div style={{ background: '#fff', borderRadius: 20, padding: 28, width: '100%', maxWidth: 440, boxShadow: '0 20px 60px rgba(0,0,0,.2)', textAlign: 'center' }}>
          <img src={LOGO_SRC} style={{ height: 56, width: 'auto', borderRadius: 10, marginBottom: 14 }} alt="Logo" />
          <h1 style={{ fontSize: 20, fontWeight: 900, color: '#0f172a', marginBottom: 10 }}>Pendaftaran Ditutup Sementara</h1>
          <p style={{ fontSize: 14, color: '#475569', lineHeight: 1.7, marginBottom: 22 }}>
            Pendaftaran komunitas baru sedang ditutup sementara karena ada peningkatan sistem.
            Komunitas yang sudah terdaftar tetap bisa digunakan seperti biasa.
          </p>
          <button
            type="button"
            onClick={() => navigate(backPath)}
            style={{ width: '100%', padding: 14, borderRadius: 12, border: 'none', background: '#dc2626', color: '#fff', fontWeight: 900, cursor: 'pointer' }}
          >
            {reuseLoggedInAccount ? 'Kembali ke Hub' : 'Kembali ke Login'}
          </button>
        </div>
      </div>
    );
  }

  if (reuseLoggedInAccount && isDemoAccount) {
    return (
      <div style={{ minHeight: '100vh', background: 'linear-gradient(135deg, #dc2626 0%, #991b1b 100%)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
        <div style={{ background: '#fff', borderRadius: 20, padding: 28, width: '100%', maxWidth: 440, boxShadow: '0 20px 60px rgba(0,0,0,.2)', textAlign: 'center' }}>
          <img src={LOGO_SRC} style={{ height: 56, width: 'auto', borderRadius: 10, marginBottom: 14 }} alt="Logo" />
          <div style={{ fontSize: 38, color: '#dc2626', fontWeight: 900, marginBottom: 10 }}>♥</div>
          <h1 style={{ fontSize: 20, fontWeight: 900, color: '#0f172a', marginBottom: 10 }}>Maaf</h1>
          <p style={{ fontSize: 14, color: '#475569', lineHeight: 1.7, marginBottom: 22 }}>{DEMO_RESTRICTION_MESSAGE}</p>
          <button
            type="button"
            onClick={() => navigate('/hub')}
            style={{ width: '100%', padding: 14, borderRadius: 12, border: 'none', background: '#dc2626', color: '#fff', fontWeight: 900, cursor: 'pointer' }}
          >
            Kembali ke Hub
          </button>
        </div>
      </div>
    );
  }

  return (
    <div style={{ minHeight: '100vh', background: 'linear-gradient(135deg, #dc2626 0%, #991b1b 100%)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
      <div style={{ background: '#fff', borderRadius: 20, padding: 28, width: '100%', maxWidth: 440, boxShadow: '0 20px 60px rgba(0,0,0,.2)' }}>
        <div style={{ textAlign: 'center', marginBottom: 20 }}>
          <img src={LOGO_SRC} style={{ height: 56, width: 'auto', borderRadius: 10, marginBottom: 10, display: 'block', margin: '0 auto 10px' }} alt="Logo" />
          <h1 style={{ fontSize: 20, fontWeight: 900, color: '#0f172a', textTransform: 'uppercase' }}>{BRAND_NAME}</h1>
          <p style={{ fontSize: 12, color: '#64748b', marginTop: 2 }}>
            {reuseLoggedInAccount ? 'Buat komunitas baru dengan akun Anda saat ini' : 'Daftarkan Komunitas Anda'}
          </p>
        </div>

        {/* Step indicator */}
        {!reuseLoggedInAccount && <div style={{ display: 'flex', alignItems: 'center', marginBottom: 20, gap: 8 }}>
          {[1, 2].map(s => (
            <div key={s} style={{ flex: 1, display: 'flex', alignItems: 'center', gap: 6 }}>
              <div style={{ width: 28, height: 28, borderRadius: '50%', background: step >= s ? '#dc2626' : '#e2e8f0', color: step >= s ? '#fff' : '#94a3b8', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 12, fontWeight: 700, flexShrink: 0 }}>{s}</div>
              <div style={{ fontSize: 11, fontWeight: 600, color: step >= s ? '#dc2626' : '#94a3b8' }}>{s === 1 ? 'Info Komunitas' : 'Akun Admin'}</div>
              {s < 2 && <div style={{ flex: 1, height: 2, background: step > s ? '#dc2626' : '#e2e8f0', borderRadius: 1 }} />}
            </div>
          ))}
        </div>}

        {error && <div className="alert-d" style={{ marginBottom: 14 }}>{error}</div>}

        {step === 1 && (
          <div>
            {reuseLoggedInAccount && (
              <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: 14, padding: 14, marginBottom: 16 }}>
                <div style={{ fontSize: 11, color: '#64748b', fontWeight: 800, textTransform: 'uppercase', marginBottom: 6 }}>Akun admin komunitas baru</div>
                <div style={{ fontSize: 15, fontWeight: 900, color: '#0f172a' }}>{currentUser?.nama || currentUser?.hp}</div>
                <div style={{ fontSize: 12, color: '#64748b', marginTop: 2 }}>Username: {currentUser?.hp || currentUser?.username}</div>
              </div>
            )}
            <div className="field">
              <label className="lbl">Nama Komunitas *</label>
              <input placeholder="cth: Komunitas Melati Indah" value={form.nama_komunitas} onChange={e => set('nama_komunitas', e.target.value)} autoFocus />
            </div>
            <div className="field">
              <label className="lbl">Identitas (opsional)</label>
              <input placeholder="cth: RT 08 RW 04 / Arisan Ibu PKK Blok B" value={form.nama_rt} onChange={e => set('nama_rt', e.target.value)} />
            </div>
            <CustomSelect 
              label="Jenis Komunitas"
              options={JENIS_KOMUNITAS_OPTS.map(o => ({ id: o, nama: o }))}
              value={form.jenis_komunitas}
              onChange={val => set('jenis_komunitas', val)}
            />
            <div className="g2">
              <CustomSelect 
                label="Sebutan Anggota"
                options={SEBUTAN_ANGGOTA_OPTS.map(o => ({ id: o, nama: o }))}
                value={form.sebutan_anggota}
                onChange={val => set('sebutan_anggota', val)}
              />
              <CustomSelect 
                label="Sebutan Koordinator (Jika Ada)"
                options={SEBUTAN_KOORDINATOR_OPTS.map(o => ({ id: o, nama: o }))}
                value={form.sebutan_koordinator}
                onChange={val => set('sebutan_koordinator', val)}
              />
            </div>
            <div style={{ display: 'flex', gap: 12, marginTop: 12 }}>
              <Link to={reuseLoggedInAccount ? '/hub' : '/login'} style={{ flex: 1, textDecoration: 'none' }}>
                <button 
                  type="button"
                  style={{ 
                    width: '100%',
                    padding: '14px', 
                    borderRadius: 12, 
                    border: '1px solid #e2e8f0', 
                    background: '#f8fafc', 
                    color: '#64748b', 
                    fontWeight: 700, 
                    cursor: 'pointer' 
                  }}
                >
                  Batal
                </button>
              </Link>
              <button 
                className="btn-primary" 
                onClick={reuseLoggedInAccount ? handleSubmit : nextStep} 
                style={{ 
                  flex: 2,
                  opacity: (!form.nama_komunitas.trim() || loading) ? 0.5 : 1,
                  cursor: (!form.nama_komunitas.trim() || loading) ? 'not-allowed' : 'pointer'
                }}
                disabled={!form.nama_komunitas.trim() || loading}
              >
                {reuseLoggedInAccount ? (loading ? 'Mendaftar...' : 'Daftarkan Komunitas') : 'Lanjut ->'}
              </button>
            </div>
          </div>
        )}

        {!reuseLoggedInAccount && step === 2 && (
          <form onSubmit={handleSubmit}>
            <div className="field">
              <label className="lbl">Nama Admin *</label>
              <input placeholder="Nama admin" value={form.nama_admin} onChange={e => set('nama_admin', e.target.value)} autoFocus />
            </div>
            <div className="field">
              <label className="lbl">Username *</label>
              <input type="text" placeholder="Username" value={form.hp} onChange={e => set('hp', e.target.value)} />
            </div>
            <div className="field">
              <label className="lbl">Password *</label>
              <input type="password" placeholder="Min. 6 karakter" value={form.password} onChange={e => set('password', e.target.value)} />
            </div>
            <div className="field">
              <label className="lbl">Konfirmasi Password *</label>
              <input type="password" placeholder="Ulangi password" value={form.konfirmasi} onChange={e => set('konfirmasi', e.target.value)} />
            </div>
            <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
              <button type="button" className="btn-ghost" onClick={() => setStep(1)} style={{ flex: 1 }}>← Kembali</button>
              <button 
                type="submit" 
                className="btn-primary" 
                style={{ 
                  flex: 2,
                  opacity: (!form.nama_admin.trim() || !form.hp.trim() || form.password.length < 6 || form.password !== form.konfirmasi || loading) ? 0.5 : 1,
                  cursor: (!form.nama_admin.trim() || !form.hp.trim() || form.password.length < 6 || form.password !== form.konfirmasi || loading) ? 'not-allowed' : 'pointer'
                }} 
                disabled={!form.nama_admin.trim() || !form.hp.trim() || form.password.length < 6 || form.password !== form.konfirmasi || loading}
              >
                {loading ? 'Mendaftar...' : 'Daftarkan Komunitas'}
              </button>
            </div>
          </form>
        )}

        {!reuseLoggedInAccount && <div style={{ textAlign: 'center', marginTop: 16, fontSize: 13, color: '#64748b' }}>
          Sudah punya akun?{' '}
          <Link to="/login" style={{ color: '#dc2626', fontWeight: 700, textDecoration: 'none' }}>Masuk →</Link>
        </div>}
      </div>
    </div>
  );
}
