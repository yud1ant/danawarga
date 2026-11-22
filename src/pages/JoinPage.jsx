import { useState, useEffect } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import useAppStore from '../store/appStore';
import useAuthStore from '../store/authStore';
import { uid } from '../utils';
import { LOGO_SRC } from '../constants';
import CustomSelect from '../components/CustomSelect';
import { accountCache, cacheAccount, cacheMemberships } from '../lib/accountMembership';
import { accountsDb, membershipsDb, isSupabaseConfigured, supabase } from '../lib/supabase';
import { passwordWeakness, WEAK_PASSWORD_MESSAGE } from '../lib/passwordAuth';

export default function JoinPage() {
  const [searchParams] = useSearchParams();
  const { wargaList, setWargaList, settings, addAdminNotif, setActiveCommunityId, activeCommunityId } = useAppStore();
  const currentUser = useAuthStore(s => s.user);

  const refId = searchParams.get('ref');
  const tenantId = searchParams.get('tenant');
  
  // ── Logic: Discover Referrer & Community ─────────────────────
  const [form, setForm] = useState({
    nama: '', username: '', hp: '', password: '', konfirmasi: ''
  });
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);
  const [referrer, setReferrer] = useState(null);
  const [targetTenantId, setTargetTenantId] = useState(tenantId || activeCommunityId);
  const [targetSettings, setTargetSettings] = useState(settings);
  const [targetWargaList, setTargetWargaList] = useState(wargaList);
  const [isSearching, setIsSearching] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const inviteCustomFields = (targetSettings?.custom_fields || []).filter(cf => {
    const key = `${cf.id || ''} ${cf.label || ''}`.toLowerCase();
    return !key.includes('nik');
  });

  const requiredLabel = (label) => (
    <>
      {label} <span style={{ color: '#dc2626' }}>*</span>
    </>
  );

  const PasswordToggle = ({ shown, onClick }) => (
    <button
      type="button"
      onClick={onClick}
      aria-label={shown ? 'Sembunyikan password' : 'Tampilkan password'}
      style={{
        position: 'absolute',
        right: 14,
        top: '50%',
        transform: 'translateY(-50%)',
        background: 'none',
        border: 'none',
        padding: 0,
        width: 22,
        height: 22,
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        color: '#64748b',
        cursor: 'pointer',
        opacity: 0.75,
      }}
    >
      {shown ? (
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M3 3l18 18" />
          <path d="M10.6 10.6a3 3 0 0 0 4.2 4.2" />
          <path d="M9.9 5.1A10.9 10.9 0 0 1 12 4.9c5 0 8.3 3.1 9.4 6.1a1.7 1.7 0 0 1 0 1.2 11.1 11.1 0 0 1-4 5" />
          <path d="M6.2 6.2A11.1 11.1 0 0 0 2.6 11a1.7 1.7 0 0 0 0 1.2c1.1 3 4.4 6.1 9.4 6.1 1.5 0 2.8-.3 4-.7" />
        </svg>
      ) : (
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M2.6 12a1.7 1.7 0 0 1 0-1.2C3.7 7.8 7 4.7 12 4.7s8.3 3.1 9.4 6.1a1.7 1.7 0 0 1 0 1.2c-1.1 3-4.4 6.1-9.4 6.1S3.7 15 2.6 12Z" />
          <circle cx="12" cy="12" r="3" />
        </svg>
      )}
    </button>
  );

  const cleanFormUsername = form.username.trim();
  const cleanFormPhone = form.hp.trim();

  useEffect(() => {
    if (!refId || !tenantId) {
      setIsSearching(false);
      setError('Link tidak valid. Pendaftaran hanya bisa dilakukan melalui link undangan resmi.');
      return;
    }

    let cancelled = false;
    const resolveInvite = async () => {
      setIsSearching(true);
      let foundWarga = null;
      let foundSettings = null;
      let foundList = [];

      try {
        const rawWarga = localStorage.getItem(`dw_${tenantId}_warga`);
        if (rawWarga) {
          foundList = JSON.parse(rawWarga);
          foundWarga = foundList.find(x => x.id === refId);
        }
        const rawSettings = localStorage.getItem(`dw_${tenantId}_settings`);
        if (rawSettings) foundSettings = JSON.parse(rawSettings);
      } catch (e) {
        console.warn('Invite local lookup error', e);
      }

      if (!foundWarga || !foundSettings) {
        try {
          const { isSupabaseConfigured, supabase } = await import('../lib/supabase');
          if (isSupabaseConfigured()) {
            const [wargaRes, settingsRes] = await Promise.all([
              supabase.from('warga').select('*').eq('tenant_id', tenantId).neq('aktif', false),
              supabase.from('settings').select('*').eq('tenant_id', tenantId).maybeSingle(),
            ]);
            if (!wargaRes.error && wargaRes.data?.length) {
              foundList = wargaRes.data;
              foundWarga = foundWarga || foundList.find(x => x.id === refId);
            }
            if (!settingsRes.error && settingsRes.data) foundSettings = settingsRes.data;
          }
        } catch (e) {
          console.warn('Invite Supabase lookup error', e);
        }
      }

      if (cancelled) return;

      if (!foundWarga) {
        setError('Link undangan tidak valid atau pengundang tidak ditemukan.');
      } else {
        setTargetTenantId(tenantId);
        setTargetWargaList(foundList);
        setTargetSettings(foundSettings || settings);
        if (activeCommunityId !== tenantId) setActiveCommunityId(tenantId);
        setReferrer(foundWarga);
        setError('');
      }
      setIsSearching(false);
    };

    resolveInvite();
    return () => { cancelled = true; };
  }, [activeCommunityId, refId, settings, tenantId, setActiveCommunityId]);

  useEffect(() => {
    if (!targetTenantId || targetTenantId !== activeCommunityId || !referrer) return;
    const foundLocal = wargaList.find(w => w.id === refId);
    if (foundLocal) {
      setTargetWargaList(wargaList);
      setReferrer(foundLocal);
    }
  }, [activeCommunityId, refId, referrer, targetTenantId, wargaList]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!referrer) return;
    setError('');

    if (!form.nama.trim() || !cleanFormUsername || !cleanFormPhone || !form.password) {
      setError('Mohon lengkapi semua data.');
      return;
    }
    if (form.password !== form.konfirmasi) {
      setError('Konfirmasi password tidak cocok.');
      return;
    }
    if (passwordWeakness(form.password, cleanFormUsername)) {
      setError(WEAK_PASSWORD_MESSAGE);
      return;
    }
    if (targetWargaList.find(w => w.hp === cleanFormUsername)) {
      setError('Username sudah terdaftar. Silakan gunakan username lain.');
      return;
    }
    if (targetWargaList.find(w => w.hp === cleanFormPhone || w.hp2 === cleanFormPhone)) {
      setError('No HP sudah terdaftar. Jika ini akun Anda, silakan hubungi admin/pengurus.');
      return;
    }
    if (accountCache.findByUsername(cleanFormUsername)) {
      setError('Username ini sudah terdaftar. Silakan login terlebih dahulu.');
      return;
    }
    if (isSupabaseConfigured()) {
      try {
        const existingAccount = await accountsDb.getByUsername(cleanFormUsername);
        if (existingAccount) {
          setError('Username ini sudah terdaftar. Silakan login terlebih dahulu.');
          return;
        }

        const { data: existingPhone, error: phoneErr } = await supabase
          .from('warga')
          .select('id')
          .eq('tenant_id', targetTenantId)
          .or(`hp.eq.${cleanFormPhone},hp2.eq.${cleanFormPhone}`)
          .limit(1);
        if (phoneErr) throw phoneErr;
        if (existingPhone?.length) {
          setError('No HP sudah terdaftar. Jika ini akun Anda, silakan hubungi admin/pengurus.');
          return;
        }
      } catch (err) {
        setError('Gagal memvalidasi username/No HP: ' + (err?.message || err));
        return;
      }
    }

    const accountId = `acc_${uid()}`;
    const membershipId = `mem_${uid()}`;
    const now = new Date().toISOString();
    const newMember = {
      id: uid(),
      account_id: accountId,
      nama: form.nama,
      hp: cleanFormUsername,
      hp2: cleanFormPhone,
      alamat: '',
      password: form.password,
      roles: ['warga'],
      penabung_external: false,
      source: `Diundang oleh ${referrer.nama}`,
      tenant_id: targetTenantId,
      status: 'pending_join',
      aktif: false,
      custom_values: form.custom_values || {},
      created_at: now
    };

    const account = {
      id: accountId,
      username: cleanFormUsername,
      password: form.password,
      nama: form.nama,
      no_hp: cleanFormPhone,
      created_at: now,
      updated_at: now,
    };

    const membership = {
      id: membershipId,
      account_id: accountId,
      tenant_id: targetTenantId,
      warga_id: newMember.id,
      roles: ['warga'],
      status: 'pending_join',
      aktif: false,
      invited_by_warga_id: refId,
      joined_at: now,
      created_at: now,
      updated_at: now,
    };

    if (isSupabaseConfigured()) {
      try {
        await supabase.from('warga').upsert(newMember, { onConflict: 'id' }).throwOnError();
      } catch (err) {
        console.warn('[Join] Warga pending sync failed:', err);
        setError(`Pendaftaran belum tersimpan ke server: ${err?.message || 'coba kirim ulang beberapa saat lagi.'}`);
        return;
      }

      try {
        await accountsDb.upsert(account);
        await membershipsDb.upsert(membership);
      } catch (err) {
        console.warn('[Join] Account/membership sync skipped:', err);
      }
    }

    cacheAccount(account);
    cacheMemberships([membership]);
    setWargaList([...targetWargaList, newMember]);
    addAdminNotif(`Permintaan Anggota Baru: ${form.nama} (Diundang oleh: ${referrer.nama})`);
    setSuccess(true);
  };

  const handleSubmitWithCurrentAccount = async () => {
    if (!referrer || !currentUser?.account_id) return;
    setError('');

    const existing = targetWargaList.find(w =>
      w.account_id === currentUser.account_id ||
      w.hp === currentUser.hp ||
      w.id === currentUser.id
    );
    if (existing?.status === 'pending_join') {
      setError('Permintaan bergabung Anda masih menunggu persetujuan admin.');
      return;
    }
    if (existing && existing.aktif !== false) {
      setError('Akun ini sudah tergabung di komunitas tujuan.');
      return;
    }

    const now = new Date().toISOString();
    const newMember = {
      id: uid(),
      account_id: currentUser.account_id,
      nama: currentUser.nama || currentUser.username || currentUser.hp,
      hp: currentUser.hp || currentUser.username,
      hp2: currentUser.hp2 || currentUser.no_hp || '',
      alamat: '',
      password: currentUser.password || '',
      roles: ['warga'],
      penabung_external: false,
      source: `Diundang oleh ${referrer.nama}`,
      tenant_id: targetTenantId,
      status: 'pending_join',
      aktif: false,
      custom_values: {},
      created_at: now,
    };

    const membership = {
      id: `mem_${uid()}`,
      account_id: currentUser.account_id,
      tenant_id: targetTenantId,
      warga_id: newMember.id,
      roles: ['warga'],
      status: 'pending_join',
      aktif: false,
      invited_by_warga_id: refId,
      joined_at: now,
      created_at: now,
      updated_at: now,
    };

    if (isSupabaseConfigured()) {
      try {
        await supabase.from('warga').upsert(newMember, { onConflict: 'id' }).throwOnError();
      } catch (err) {
        console.warn('[Join] Current-account warga pending sync failed:', err);
        setError(`Permintaan bergabung belum tersimpan ke server: ${err?.message || 'coba kirim ulang beberapa saat lagi.'}`);
        return;
      }

      try {
        await membershipsDb.upsert(membership);
      } catch (err) {
        console.warn('[Join] Current-account membership sync skipped:', err);
      }
    }

    cacheMemberships([membership]);
    setWargaList([...targetWargaList, newMember]);
    addAdminNotif(`Permintaan Anggota Baru: ${newMember.nama} (Diundang oleh: ${referrer.nama})`);
    setSuccess(true);
  };

  if (isSearching) {
    return (
      <div style={{ minHeight: '100vh', background: '#f8fafc', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
        <div style={{ textAlign: 'center' }}>
          <div className="spinner" style={{ border: '4px solid #f3f3f3', borderTop: '4px solid #2563eb', borderRadius: '50%', width: 40, height: 40, animation: 'spin 1s linear infinite', margin: '0 auto 16px' }} />
          <div style={{ fontSize: 14, color: '#64748b', fontWeight: 700 }}>Memverifikasi Link Undangan...</div>
          <style>{`@keyframes spin { 0% { transform: rotate(0deg); } 100% { transform: rotate(360deg); } }`}</style>
        </div>
      </div>
    );
  }

  if (success) {
    return (
      <div style={{ minHeight: '100vh', background: '#f8fafc', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
        <div className="card" style={{ maxWidth: 400, textAlign: 'center', padding: 40 }}>
          <div style={{ fontSize: 48, marginBottom: 16 }}>🎉</div>
          <h2 style={{ fontSize: 20, fontWeight: 800, marginBottom: 8 }}>Pendaftaran Berhasil!</h2>
          <p style={{ fontSize: 14, color: '#64748b', lineHeight: 1.5, marginBottom: 24 }}>
            Permintaan bergabung Anda telah dikirim ke Admin <strong>{targetSettings?.nama_komunitas}</strong> untuk verifikasi.
            Anda bisa login setelah akun disetujui.
          </p>
          <Link to="/login" className="btn-primary btn-block" style={{ textDecoration: 'none' }}>Kembali ke Login</Link>
        </div>
      </div>
    );
  }

  return (
    <div style={{ minHeight: '100vh', background: 'linear-gradient(135deg, #f8fafc 0%, #e2e8f0 100%)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
      <div style={{ background: '#fff', borderRadius: 24, padding: 32, width: '100%', maxWidth: 440, boxShadow: '0 20px 50px rgba(0,0,0,0.05)' }}>
        <div style={{ textAlign: 'center', marginBottom: 24 }}>
          <img src={LOGO_SRC} style={{ height: 48, width: 'auto', borderRadius: 10, marginBottom: 12 }} alt="Logo" />
          <h1 style={{ fontSize: 18, fontWeight: 800, color: '#0f172a' }}>Bergabung ke Komunitas</h1>
          <p style={{ fontSize: 13, color: '#64748b' }}>Komunitas {targetSettings?.nama_komunitas}</p>
        </div>

        {error ? (
          <div className="alert-d" style={{ padding: 20, textAlign: 'center' }}>
            <div style={{ fontSize: 24, marginBottom: 10 }}>🚫</div>
            {error}
          </div>
        ) : currentUser?.account_id ? (
          <div>
            <div style={{ background: '#f0fdf4', border: '1px solid #bbf7d0', borderRadius: 12, padding: 12, marginBottom: 20, display: 'flex', alignItems: 'center', gap: 10 }}>
              <div style={{ fontSize: 20 }}>ðŸ‘¤</div>
              <div style={{ fontSize: 12, color: '#166534' }}>
                Anda diundang oleh <strong style={{ color: '#14532d' }}>{referrer?.nama}</strong>
              </div>
            </div>
            <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: 14, padding: 14, marginBottom: 16 }}>
              <div style={{ fontSize: 11, color: '#64748b', fontWeight: 800, textTransform: 'uppercase', marginBottom: 6 }}>Akun yang digunakan</div>
              <div style={{ fontSize: 15, fontWeight: 900, color: '#0f172a' }}>{currentUser.nama || currentUser.hp}</div>
              <div style={{ fontSize: 12, color: '#64748b', marginTop: 2 }}>Username: {currentUser.hp || currentUser.username}</div>
            </div>
            <button type="button" className="btn-primary btn-block" style={{ marginTop: 12, padding: 14 }} onClick={handleSubmitWithCurrentAccount}>
              Ajukan Bergabung dengan Akun Ini
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit}>
            <div style={{ background: '#f0fdf4', border: '1px solid #bbf7d0', borderRadius: 12, padding: 12, marginBottom: 20, display: 'flex', alignItems: 'center', gap: 10 }}>
              <div style={{ fontSize: 20 }}>👤</div>
              <div style={{ fontSize: 12, color: '#166534' }}>
                Anda diundang oleh <strong style={{ color: '#14532d' }}>{referrer?.nama}</strong>
              </div>
            </div>

            <div className="field">
              <label className="lbl">{requiredLabel('Nama')}</label>
              <input type="text" required value={form.nama} onChange={e => setForm({ ...form, nama: e.target.value })} placeholder="Nama" />
            </div>

            <div className="field">
              <label className="lbl">{requiredLabel('Username')}</label>
              <input type="text" required value={form.username} onChange={e => setForm({ ...form, username: e.target.value })} placeholder="Username" />
              <div style={{ fontSize: 11, color: '#64748b', marginTop: 6 }}>
                Username harus unik dan akan dipakai untuk login.
              </div>
            </div>

            <div className="field">
              <label className="lbl">{requiredLabel('No HP')}</label>
              <input type="tel" inputMode="numeric" required value={form.hp} onChange={e => setForm({ ...form, hp: e.target.value })} placeholder="Nomor HP" />
            </div>

            <div className="field">
              <label className="lbl">{requiredLabel('Password Login')}</label>
              <div style={{ position: 'relative' }}>
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={form.password}
                  onChange={e => setForm({ ...form, password: e.target.value })}
                  placeholder="Buat password"
                  style={{ paddingRight: 48 }}
                />
                <PasswordToggle shown={showPassword} onClick={() => setShowPassword(p => !p)} />
              </div>
            </div>

            <div className="field">
              <label className="lbl">{requiredLabel('Konfirmasi Password')}</label>
              <div style={{ position: 'relative' }}>
                <input
                  type={showConfirmPassword ? 'text' : 'password'}
                  required
                  value={form.konfirmasi}
                  onChange={e => setForm({ ...form, konfirmasi: e.target.value })}
                  placeholder="Ulangi password"
                  style={{ paddingRight: 48 }}
                />
                <PasswordToggle shown={showConfirmPassword} onClick={() => setShowConfirmPassword(p => !p)} />
              </div>
            </div>

            {/* Dynamic Custom Fields */}
            {inviteCustomFields.map(cf => (
              <div key={cf.id}>
                {cf.type === 'select' ? (
                  <CustomSelect 
                    label={cf.label}
                    placeholder={`-- Pilih ${cf.label} --`}
                    options={(cf.options || '').split(',').map(o => ({ id: o.trim(), nama: o.trim() }))}
                    value={form.custom_values?.[cf.id] || ''}
                    onChange={val => setForm({ ...form, custom_values: { ...(form.custom_values || {}), [cf.id]: val } })}
                  />
                ) : (
                  <div className="field">
                    <label className="lbl">{cf.label}</label>
                    <input 
                      type={cf.type} 
                      inputMode={cf.type === 'number' ? 'numeric' : undefined}
                      value={form.custom_values?.[cf.id] || ''} 
                      onChange={e => setForm({ ...form, custom_values: { ...(form.custom_values || {}), [cf.id]: e.target.value } })} 
                      placeholder={cf.label + '...'} 
                    />
                  </div>
                )}
              </div>
            ))}

            <button type="submit" className="btn-primary btn-block" style={{ marginTop: 12, padding: 14 }}>
              Kirim Permintaan Bergabung
            </button>

            <div style={{ textAlign: 'center', marginTop: 20, fontSize: 13, color: '#64748b' }}>
              Sudah punya akun? <Link to="/login" style={{ color: '#2563eb', fontWeight: 700, textDecoration: 'none' }}>Masuk di sini</Link>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
