import { useState, useEffect } from 'react';
import { useLocation, useSearchParams, Link } from 'react-router-dom';
import useAuthStore from '../store/authStore';
import { LOGO_SRC } from '../constants';
import CustomSelect from '../components/CustomSelect';
import { cacheMemberships } from '../lib/accountMembership';
import { passwordWeakness, WEAK_PASSWORD_MESSAGE } from '../lib/passwordAuth';
import { identityAccountId } from '../lib/identitySession';
import { bacaPilihan } from '../lib/lelang';
import { catatNiatKurban } from '../lib/kurbanRpc';
import { catatNiat } from '../lib/lelangRpc';
import { stateTujuan, tujuanDariLokasi } from '../lib/tujuanLogin';
import UndanganArisan from '../components/arisan/UndanganArisan';
import { joinInfo, joinAsNewUser, joinWithExistingAccount } from '../lib/registrationRpc';

// Link milik satu arisan memakai halamannya sendiri. Selama SQL 69 belum terpasang, link itu tetap jadi undangan biasa.
export default function JoinPage() {
  const [searchParams] = useSearchParams();
  const [biasa, setBiasa] = useState(false);
  return searchParams.get('arisan') && !biasa ? <UndanganArisan onBelumSiap={() => setBiasa(true)} /> : <JoinBiasa />;
}

function JoinBiasa() {
  const lokasi = useLocation();
  const [searchParams] = useSearchParams();
  const currentUser = useAuthStore(s => s.user);

  const refId = searchParams.get('ref');
  const tenantId = searchParams.get('tenant');
  // Datang dari link lelang amal atau patungan kurban: pilihannya dititipkan ke pengurus, dihitung setelah pendaftaran disetujui.
  const kodeKurban = searchParams.get('kurban') || '';
  const kodeLelang = kodeKurban || searchParams.get('lelang') || '';
  const titipPilihan = kodeKurban ? catatNiatKurban : catatNiat;
  const pilihanLelang = kodeLelang ? bacaPilihan(searchParams.get('pilih')) : {};
  const adaPilihanLelang = Object.keys(pilihanLelang).length > 0;
  
  // ── Logic: Discover Referrer & Community ─────────────────────
  const [form, setForm] = useState({
    nama: '', username: '', hp: '', password: '', konfirmasi: ''
  });
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);
  const [referrer, setReferrer] = useState(null);
  const [targetSettings, setTargetSettings] = useState(null);
  const [isSearching, setIsSearching] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  // Gabung dengan akun yang sedang login: bila HP ini belum punya kartu identitas, minta password sekali.
  const [needsAccountPassword, setNeedsAccountPassword] = useState(false);
  const [accountPassword, setAccountPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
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
      // Fase B 2C: hanya info yang perlu ditampilkan (nama komunitas, pengundang, isian tambahan).
      // Daftar warga dan data komunitas tidak lagi diunduh ke HP pengunjung.
      const info = await joinInfo(tenantId, refId);
      if (cancelled) return;
      if (!info.ok) {
        setError(info.error || 'Link undangan tidak valid atau pengundang tidak ditemukan.');
      } else {
        setTargetSettings({ nama_komunitas: info.nama_komunitas, custom_fields: info.custom_fields || [] });
        setReferrer(info.pengundang);
        setError('');
      }
      setIsSearching(false);
    };

    resolveInvite();
    return () => { cancelled = true; };
  }, [refId, tenantId]);

  useEffect(() => {
    if (!currentUser?.account_id) return;
    let cancelled = false;
    identityAccountId().then(id => {
      if (!cancelled) setNeedsAccountPassword(id !== currentUser.account_id);
    });
    return () => { cancelled = true; };
  }, [currentUser?.account_id]);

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

    setSubmitting(true);
    const result = await joinAsNewUser({
      tenantId,
      refId,
      nama: form.nama,
      username: cleanFormUsername,
      noHp: cleanFormPhone,
      password: form.password,
      customValues: form.custom_values || {},
    });
    setSubmitting(false);
    if (!result.ok) {
      setError(result.code === 'weak_password' ? WEAK_PASSWORD_MESSAGE : (result.error || 'Pendaftaran gagal. Coba lagi.'));
      return;
    }
    if (adaPilihanLelang) await titipPilihan(kodeLelang, pilihanLelang, cleanFormUsername);
    setSuccess(true);
  };

  const handleSubmitWithCurrentAccount = async () => {
    if (!referrer || !currentUser?.account_id) return;
    setError('');
    if (needsAccountPassword && !accountPassword) {
      setError('Masukkan password akun Anda untuk melanjutkan.');
      return;
    }

    setSubmitting(true);
    const result = await joinWithExistingAccount({
      tenantId,
      refId,
      username: currentUser.hp || currentUser.username,
      password: needsAccountPassword ? accountPassword : null,
    });
    setSubmitting(false);
    if (!result.ok) {
      if (result.code === 'need_password') setNeedsAccountPassword(true);
      setError(result.error || 'Permintaan bergabung gagal. Coba lagi.');
      return;
    }
    if (result.membership) cacheMemberships([result.membership]);
    if (adaPilihanLelang) await titipPilihan(kodeLelang, pilihanLelang, currentUser.hp || currentUser.username);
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
          <div style={{ fontSize: 48, marginBottom: 16 }}>⏳</div>
          <h2 style={{ fontSize: 20, fontWeight: 800, marginBottom: 8 }}>Menunggu persetujuan pengurus</h2>
          <p style={{ fontSize: 14, color: '#64748b', lineHeight: 1.5, marginBottom: 24 }}>
            Permintaan Anda sudah dikirim ke pengurus <strong>{targetSettings?.nama_komunitas}</strong>.
            Anda <b>belum bisa masuk</b> sampai disetujui. Kalau lama, kabari pengurusnya.
            {adaPilihanLelang && (kodeKurban
              ? ' Slot kurban pilihan Anda ikut dikirim. Slotnya menjadi milik Anda setelah akun disetujui, selama belum penuh.'
              : ' Pilihan lelang amal Anda ikut dikirim, dan dihitung setelah akun disetujui.')}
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

        {error && referrer && (
          <div className="alert-d" style={{ padding: 12, marginBottom: 16, textAlign: 'center' }}>
            {error}
          </div>
        )}

        {!referrer ? (
          <div className="alert-d" style={{ padding: 20, textAlign: 'center' }}>
            <div style={{ fontSize: 24, marginBottom: 10 }}>🚫</div>
            {error || 'Link undangan tidak valid atau pengundang tidak ditemukan.'}
          </div>
        ) : currentUser?.account_id ? (
          <div>
            <div style={{ background: '#f0fdf4', border: '1px solid #bbf7d0', borderRadius: 12, padding: 12, marginBottom: 20, display: 'flex', alignItems: 'center', gap: 10 }}>
              <div style={{ fontSize: 20 }}>👤</div>
              <div style={{ fontSize: 12, color: '#166534' }}>
                Anda diundang oleh <strong style={{ color: '#14532d' }}>{referrer?.nama}</strong>
              </div>
            </div>
            <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: 14, padding: 14, marginBottom: 16 }}>
              <div style={{ fontSize: 11, color: '#64748b', fontWeight: 800, textTransform: 'uppercase', marginBottom: 6 }}>Akun yang digunakan</div>
              <div style={{ fontSize: 15, fontWeight: 900, color: '#0f172a' }}>{currentUser.nama || currentUser.hp}</div>
              <div style={{ fontSize: 12, color: '#64748b', marginTop: 2 }}>Username: {currentUser.hp || currentUser.username}</div>
            </div>
            {needsAccountPassword && (
              <div className="field">
                <label className="lbl">Password akun ini</label>
                <input type="password" value={accountPassword} onChange={e => setAccountPassword(e.target.value)} placeholder="Ketik password Anda" autoComplete="current-password" />
              </div>
            )}
            <button type="button" className="btn-primary btn-block" style={{ marginTop: 12, padding: 14 }} onClick={handleSubmitWithCurrentAccount} disabled={submitting}>
              {submitting ? 'Mengirim...' : 'Ajukan Bergabung dengan Akun Ini'}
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

            <button type="submit" className="btn-primary btn-block" style={{ marginTop: 12, padding: 14 }} disabled={submitting}>
              {submitting ? 'Mengirim...' : 'Kirim Permintaan Bergabung'}
            </button>

            <p style={{ textAlign: 'center', margin: '10px 0 0', fontSize: 12, lineHeight: 1.6, color: '#64748b' }}>
              Data ini dilihat oleh pengurus komunitas. Baca <a href="/kebijakan-privasi/" target="_blank" rel="noopener" style={{ color: '#2563eb', fontWeight: 700 }}>Kebijakan Privasi</a>.
            </p>

            <div style={{ textAlign: 'center', marginTop: 20, fontSize: 13, color: '#64748b' }}>
              Sudah punya akun? <Link to="/login" state={stateTujuan(tujuanDariLokasi(lokasi))} style={{ color: '#2563eb', fontWeight: 700, textDecoration: 'none' }}>Masuk di sini</Link>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
