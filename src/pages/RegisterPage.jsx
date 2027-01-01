import { KAS_SAJA_SETTINGS, TANPA_KOORDINATOR_SETTINGS } from '../lib/fiturKomunitas';
import { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import useAppStore from '../store/appStore';
import { useShallow } from 'zustand/react/shallow';
import useAuthStore from '../store/authStore';
import { bulanIniStr } from '../utils';
import { LOGO_SRC, BRAND_NAME, BRAND_TAGLINE, JENIS_KOMUNITAS_KARTU, SEBUTAN_ANGGOTA_OPTS, INIT_SETTINGS, DEFAULT_JENIS_IURAN } from '../constants';
import CustomSelect from '../components/CustomSelect';
import PilihKota from '../components/PilihKota';
import { cekPendaftaran, pendaftaranTerakhir } from '../lib/saklarPendaftaran';
import { passwordWeakness, WEAK_PASSWORD_MESSAGE } from '../lib/passwordAuth';
import { identityAccountId } from '../lib/identitySession';
import { registerCommunity } from '../lib/registrationRpc';
import { STATE_DEMO } from '../lib/akunDemo';
import { periksaWa, simpanKontakPendaftar } from '../lib/sapaPendaftar';
import { accountCache, cacheAccount, cacheMemberships, composeTenantSession, persistTenantSession } from '../lib/accountMembership';

const DEMO_USERNAME = 'demo';
const DEMO_RESTRICTION_MESSAGE = 'Akun demo hanya untuk percobaan fitur DANAWARGA, jadi tidak bisa membuat komunitas baru. Jika Anda merasa cocok dan ingin membuat komunitas sungguhan, silakan keluar dari akun ini dan lakukan pendaftaran lewat menu pendaftaran komunitas baru.';

function FieldHint({ tone = 'info', children }) {
  const color = tone === 'ok' ? '#15803d' : tone === 'warn' ? '#b45309' : '#64748b';
  return <div style={{ fontSize: 11.5, fontWeight: 600, color, marginTop: 5, lineHeight: 1.4 }}>{children}</div>;
}

// Nomor WhatsApp pendaftar (SQL 71): boleh kosong, disimpan tertutup, hanya terbaca superadmin.
function IsianWa({ value, username = '', onChange }) {
  const { salah } = periksaWa(value);
  const samaUsername = !value.trim() && periksaWa(username).wa;
  return (
    <div className="field">
      <label className="lbl" htmlFor="daftar-wa">Nomor WhatsApp (boleh dikosongkan)</label>
      <input id="daftar-wa" type="tel" inputMode="tel" autoComplete="tel" placeholder="cth: 0812 3456 7890" value={value} onChange={e => onChange(e.target.value)} aria-describedby="daftar-wa-ket" />
      {samaUsername && <button type="button" onClick={() => onChange(username.trim())} style={{ display: 'block', minHeight: 44, padding: '8px 0', border: 'none', background: 'none', color: '#dc2626', fontSize: 13, fontWeight: 800, cursor: 'pointer' }}>Sama dengan username</button>}
      <div id="daftar-wa-ket">
        {salah && value.replace(/\D/g, '').length >= 9 && <FieldHint tone="warn">{salah}</FieldHint>}
        <FieldHint>Untuk info penting dan menanyakan masukan soal aplikasi. Hanya dilihat tim DANAWARGA, tidak ditampilkan ke warga atau komunitas lain.</FieldHint>
      </div>
    </div>
  );
}

export default function RegisterPage() {
  const navigate = useNavigate();
  const { setActiveCommunityId } = useAppStore(useShallow(s => ({ setActiveCommunityId: s.setActiveCommunityId })));
  const { login } = useAuthStore();
  const currentAccount = useAuthStore(s => s.account);
  const currentUser = useAuthStore(s => s.user);
  const isLoggedIn = useAuthStore(s => s.isLoggedIn);
  const reuseLoggedInAccount = isLoggedIn && currentUser?.account_id;
  const isDemoAccount = (currentAccount?.username || currentUser?.hp || currentUser?.username || '').toString().trim().toLowerCase() === DEMO_USERNAME;
  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  // Saklar pendaftaran dari superadmin; server tetap menolak walau halaman ini sudah terlanjur terbuka.
  const [pendaftaran, setPendaftaran] = useState(pendaftaranTerakhir);
  useEffect(() => {
    let batal = false;
    cekPendaftaran().then(hasil => { if (!batal) setPendaftaran(hasil); });
    return () => { batal = true; };
  }, []);

  const [form, setForm] = useState({
    nama_komunitas: '', nama_rt: '', kota_komunitas: '', jenis_komunitas: '',
    sebutan_anggota: 'Warga',
    pakai_iuran: true,
    nama_admin: '', hp: '', wa: '', password: '', konfirmasi: '',
  });

  const set = (k, v) => setForm(p => ({ ...p, [k]: v }));
  const masjid = form.jenis_komunitas === 'Masjid';
  const arisan = form.jenis_komunitas === 'Arisan';
  const pilihJenis = val => {
    setError('');
    setForm(p => ({
      ...p,
      jenis_komunitas: val,
      // Masjid biasanya hanya mencatat kas (infaq), anggotanya disebut jamaah.
      ...(val === 'Masjid' ? { pakai_iuran: false, sebutan_anggota: 'Jamaah' } : {}),
      // Arisan cukup nama dan kotanya. Iuran dan kas bisa dinyalakan nanti dari kartu "Mulai di sini".
      ...(val === 'Arisan' ? { pakai_iuran: false, sebutan_anggota: 'Anggota', nama_rt: '' } : {}),
      ...(['Masjid', 'Arisan'].includes(p.jenis_komunitas) && !['Masjid', 'Arisan'].includes(val) ? { pakai_iuran: true, sebutan_anggota: 'Warga' } : {}),
    }));
  };
  // Petunjuk kecil di bawah isian, supaya jelas kenapa tombol Daftar belum bisa ditekan.
  const passwordHint = !form.password ? null
    : form.password.length < 6 ? { tone: 'warn', text: `Minimal 6 karakter (kurang ${6 - form.password.length} lagi)` }
      : passwordWeakness(form.password, form.hp.trim()) ? { tone: 'warn', text: 'Terlalu mudah ditebak. Hindari 123456, angka berurutan, atau sama dengan username.' }
        : { tone: 'ok', text: '✓ Password sudah cukup kuat' };
  const missingStep2 = !form.nama_admin.trim() ? 'Isi Nama Admin dulu.'
    : !form.hp.trim() ? 'Isi Username dulu.'
      : !form.password ? 'Isi Password dulu.'
        : !form.konfirmasi ? 'Ulangi password di Konfirmasi Password.'
          : null;

  const nextStep = () => {
    if (!form.jenis_komunitas) { setError('Pilih jenis komunitas dulu'); return; }
    if (!form.nama_komunitas.trim()) { setError(arisan ? 'Isi nama arisannya dulu' : 'Nama komunitas wajib diisi'); return; }
    if (!form.kota_komunitas) { setError('Pilih kabupaten/kota dulu'); return; }
    setError(''); setStep(2);
  };

  // Buat komunitas dengan akun yang sedang login: bila HP ini belum punya kartu identitas,
  // server meminta password sekali untuk membuktikan pemilik akun.
  const [needsAccountPassword, setNeedsAccountPassword] = useState(false);
  const [accountPassword, setAccountPassword] = useState('');
  useEffect(() => {
    if (!reuseLoggedInAccount) return;
    let cancelled = false;
    identityAccountId().then(id => {
      if (!cancelled) setNeedsAccountPassword(id !== currentUser.account_id);
    });
    return () => { cancelled = true; };
  }, [reuseLoggedInAccount, currentUser?.account_id]);

  const handleSubmit = async (e) => {
    e?.preventDefault();
    setError('');
    if (isDemoAccount) { setError(DEMO_RESTRICTION_MESSAGE); return; }
    if (!form.nama_komunitas.trim()) { setError('Nama komunitas wajib diisi'); return; }
    if (!form.kota_komunitas) { setError('Pilih kabupaten/kota dulu'); return; }
    const adminName = reuseLoggedInAccount ? (currentUser.nama || currentAccount?.nama || currentUser.hp || 'Admin') : form.nama_admin;
    const adminUsername = (reuseLoggedInAccount ? (currentAccount?.username || currentUser.hp || currentUser.username) : form.hp)?.trim();
    if (!adminName?.trim()) { setError('Nama admin wajib diisi'); return; }
    if (!adminUsername) { setError('Username wajib diisi'); return; }
    if (!reuseLoggedInAccount) {
      if (form.password.length < 6) { setError('Password minimal 6 karakter'); return; }
      if (form.password !== form.konfirmasi) { setError('Password tidak cocok'); return; }
      if (passwordWeakness(form.password, adminUsername)) { setError(WEAK_PASSWORD_MESSAGE); return; }
    } else if (needsAccountPassword && !accountPassword) {
      setError('Masukkan password akun Anda untuk melanjutkan.');
      return;
    }
    const kontak = periksaWa(form.wa);
    if (kontak.salah) { setError(kontak.salah); return; }

    const newSettings = {
      ...INIT_SETTINGS,
      ...TANPA_KOORDINATOR_SETTINGS,
      nama_komunitas: form.nama_komunitas,
      nama_rt: form.nama_rt,
      kota_komunitas: form.kota_komunitas,
      jenis_komunitas: form.jenis_komunitas,
      sebutan_anggota: form.sebutan_anggota,
      iuran_mulai: bulanIniStr(),
      tabungan_keluarga_aktif: false,
      jenis_iuran: [{ id: 'IURAN1', nama: 'Iuran ' + form.nama_komunitas, fund_id: 'DANA_IURAN1', warna: '#dc2626', nominal_default: 0, masuk_cadangan: true, bisa_dipinjam: true }],
      // Tanpa iuran bulanan: cukup kas masuk, keluar, dan laporan (mis. infaq masjid).
      ...(form.pakai_iuran ? {} : KAS_SAJA_SETTINGS),
      // Memilih jenis Arisan = arisannya langsung aktif, dengan atau tanpa iuran bulanan.
      ...(form.jenis_komunitas === 'Arisan' ? { arisan_aktif: true } : {}),
    };

    setLoading(true);
    try {
      // Fase B 2C: akun, komunitas, setelan, dompet (saldo 0), admin, dan keanggotaan dibuat
      // server sekaligus dalam satu langkah. HP tidak lagi menulis tabel satu per satu.
      const result = await registerCommunity({
        namaKomunitas: form.nama_komunitas,
        settings: newSettings,
        namaAdmin: adminName,
        username: adminUsername,
        noHp: reuseLoggedInAccount ? '' : adminUsername,
        password: reuseLoggedInAccount ? (needsAccountPassword ? accountPassword : null) : form.password,
        useLoggedInAccount: !!reuseLoggedInAccount,
      });
      if (!result.ok) {
        if (result.code === 'ditutup') { setPendaftaran({ dibuka: false, pesan: result.error || '' }); return; }
        if (result.code === 'need_password') setNeedsAccountPassword(true);
        setError(
          result.code === 'weak_password' ? WEAK_PASSWORD_MESSAGE
            : result.code === 'demo' ? DEMO_RESTRICTION_MESSAGE
              : (result.error || 'Pendaftaran komunitas gagal. Coba lagi.')
        );
        return;
      }

      const tenantId = result.tenant_id;
      const accountId = result.account_id;
      const now = new Date().toISOString();
      const adminUser = {
        id: result.warga_id, tenant_id: tenantId, account_id: accountId,
        nama: result.nama_admin || adminName, hp: result.username || adminUsername,
        // SQL 31: pendaftar juga warga; iuran mulai bulan daftar (sama dengan yang disimpan server).
        roles: ['admin', 'warga'], aktif: true, status: 'approved',
        iuran: { _mulai: now.slice(0, 7) },
        created_at: now,
      };
      const membership = {
        id: result.membership_id,
        account_id: accountId,
        tenant_id: tenantId,
        warga_id: adminUser.id,
        roles: ['admin', 'warga'],
        status: 'approved',
        aktif: true,
        joined_at: now,
        created_at: now,
        updated_at: now,
      };
      const newFunds = [
        { id: 'DANA_IURAN1', nama: 'Dana Iuran ' + form.nama_komunitas, saldo: 0 },
        { id: 'SP', nama: 'Dana Simpan Pinjam', saldo: 0 },
        { id: 'LL', nama: 'Dana Lain-Lain', saldo: 0 },
      ];

      // Isi cache lokal komunitas baru (tanpa menulis ke server; server sudah punya semuanya).
      const newComm = { id: tenantId, nama: form.nama_komunitas, role: 'admin' };
      const existingComms = JSON.parse(localStorage.getItem('dw_communities') || '[]');
      const newCommsList = [...existingComms.filter(c => c.id !== tenantId), newComm];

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
        wargaList: [adminUser],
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
      localStorage.setItem(`dw_${tenantId}_settings`, JSON.stringify(newSettings));
      localStorage.setItem(`dw_${tenantId}_funds`, JSON.stringify(newFunds));
      localStorage.setItem(`dw_${tenantId}_warga`, JSON.stringify([adminUser]));
      cacheMemberships([membership]);

      if (reuseLoggedInAccount) {
        const cachedAccount = accountCache.findById(accountId) || accountCache.findByUsername(adminUsername) || {};
        const account = {
          ...cachedAccount,
          ...(currentAccount || {}),
          id: accountId,
          username: adminUser.hp,
          nama: currentAccount?.nama || cachedAccount.nama || adminName,
          updated_at: now,
        };
        delete account.password;
        cacheAccount(account);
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
        simpanKontakPendaftar(tenantId, kontak.wa);
        navigate('/home');
        return;
      }

      // Login biasa (sekaligus memasang kartu identitas).
      const loginResult = await login(adminUsername, form.password);
      if (loginResult?.success) {
        setActiveCommunityId(tenantId); // Ensure context is fully loaded
        simpanKontakPendaftar(tenantId, kontak.wa);
        navigate('/home');
      } else {
        setError(loginResult?.error ? `Komunitas sudah dibuat, tapi login gagal: ${loginResult.error}` : 'Komunitas sudah dibuat. Silakan login.');
      }
    } catch (err) {
      setError('Terjadi kesalahan: ' + err.message);
    } finally {
      setLoading(false);
    }
  };

  if (!pendaftaran.dibuka) {
    const backPath = reuseLoggedInAccount ? '/hub' : '/login';
    return (
      <div style={{ minHeight: '100vh', background: 'linear-gradient(135deg, #dc2626 0%, #991b1b 100%)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
        <div style={{ background: '#fff', borderRadius: 20, padding: 28, width: '100%', maxWidth: 440, boxShadow: '0 20px 60px rgba(0,0,0,.2)', textAlign: 'center' }}>
          <img src={LOGO_SRC} style={{ height: 56, width: 'auto', borderRadius: 10, marginBottom: 14 }} alt="Logo" />
          <h1 style={{ fontSize: 20, fontWeight: 900, color: '#0f172a', marginBottom: 10 }}>Pendaftaran Ditutup Sementara</h1>
          <p style={{ fontSize: 14, color: '#475569', lineHeight: 1.7, marginBottom: 22 }}>
            {pendaftaran.pesan || 'Pendaftaran komunitas baru sedang ditutup sementara.'}{' '}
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

        {!reuseLoggedInAccount && step === 1 && (
          <p style={{ fontSize: 13, color: '#64748b', textAlign: 'center', margin: '-6px 0 14px' }}>
            Belum pernah mencoba? <Link to="/login" state={STATE_DEMO} style={{ display: 'inline-block', padding: '8px 0', color: '#dc2626', fontWeight: 800 }}>Coba akun demo</Link>
          </p>
        )}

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
            {reuseLoggedInAccount && needsAccountPassword && (
              <div className="field">
                <label className="lbl">Password akun ini *</label>
                <input type="password" placeholder="Ketik password Anda" value={accountPassword} onChange={e => setAccountPassword(e.target.value)} autoComplete="current-password" />
              </div>
            )}
            <div className="field">
              <span className="lbl" id="jenis-komunitas">Komunitas apa yang mau dikelola?</span>
              <div role="radiogroup" aria-labelledby="jenis-komunitas" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                {JENIS_KOMUNITAS_KARTU.map(o => {
                  const on = form.jenis_komunitas === o.id;
                  return (
                    <button
                      key={o.id} type="button" role="radio" aria-checked={on} onClick={() => pilihJenis(o.id)}
                      style={{
                        display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 3, minHeight: 70, padding: '9px 6px', borderRadius: 12, textAlign: 'center', cursor: 'pointer',
                        border: on ? '2px solid #e11d48' : '1px solid #e2e8f0', background: on ? '#fff1f2' : '#fff',
                      }}
                    >
                      <span aria-hidden="true" style={{ fontSize: 22 }}>{o.ikon}</span>
                      <span style={{ fontSize: 13, fontWeight: 800, color: '#0f172a', lineHeight: 1.25 }}>{o.nama.replaceAll('/', '/\u200b')}</span>
                    </button>
                  );
                })}
              </div>
            </div>
            {form.jenis_komunitas && (<>
            <div className="field">
              <label className="lbl">{masjid ? 'Nama Masjid / Mushola *' : arisan ? 'Nama arisan *' : 'Nama Komunitas *'}</label>
              <input placeholder={masjid ? 'cth: Masjid Al-Ikhlas' : arisan ? 'cth: Arisan PKK Melati' : form.jenis_komunitas === 'Lainnya' ? 'cth: Komunitas, Kelas, Paguyuban dll' : 'cth: Komunitas Melati Indah'} value={form.nama_komunitas} onChange={e => set('nama_komunitas', e.target.value)} />
            </div>
            {!arisan && <div className="field">
              <label className="lbl">{masjid ? 'Alamat singkat (opsional)' : 'Identitas (opsional)'}</label>
              <input placeholder={masjid ? 'cth: Jl. Melati No. 5, Sukamaju' : 'cth: RT 08 RW 04 / Arisan Ibu PKK Blok B'} value={form.nama_rt} onChange={e => set('nama_rt', e.target.value)} />
            </div>}
            <PilihKota label="Kabupaten/Kota *" value={form.kota_komunitas} onChange={v => { setError(''); set('kota_komunitas', v); }} />
            {masjid ? (
              <div style={{ background: '#f0fdf4', border: '1px solid #bbf7d0', borderRadius: 12, padding: '11px 13px', fontSize: 12.5, color: '#166534', lineHeight: 1.6 }}>
                <b>Sudah disiapkan untuk masjid:</b> catat infaq dan pengeluaran, saldo per dana, laporan Jumat, dan rencana keuangan. Anggotanya disebut Jamaah.
              </div>
            ) : !arisan && (<>
            <div className="field">
              <label className="lbl">Pakai iuran bulanan?</label>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                {[
                  { v: true, t: 'Ya, pakai iuran', d: 'Anggota bayar rutin tiap bulan' },
                  { v: false, t: 'Tidak, kas saja', d: 'Catat masuk, keluar, laporan' },
                ].map(o => (
                  <button
                    key={String(o.v)}
                    type="button"
                    onClick={() => set('pakai_iuran', o.v)}
                    style={{
                      textAlign: 'left', padding: '10px 12px', borderRadius: 12, cursor: 'pointer',
                      border: form.pakai_iuran === o.v ? '2px solid #e11d48' : '1px solid #e2e8f0',
                      background: form.pakai_iuran === o.v ? '#fff1f2' : '#fff',
                    }}
                  >
                    <span style={{ display: 'block', fontSize: 13, fontWeight: 800, color: '#0f172a' }}>{o.t}</span>
                    <span style={{ display: 'block', fontSize: 11, color: '#64748b', marginTop: 2 }}>{o.d}</span>
                  </button>
                ))}
              </div>
              {!form.pakai_iuran && (
                <div style={{ fontSize: 11, color: '#64748b', marginTop: 6, lineHeight: 1.5 }}>
                  Cocok untuk kas infaq, sumbangan, atau kegiatan. Iuran bisa dinyalakan nanti di Setting → Fitur aktif.
                </div>
              )}
            </div>
            <CustomSelect 
              label="Sebutan Anggota"
              options={SEBUTAN_ANGGOTA_OPTS.map(o => ({ id: o, nama: o }))}
              value={form.sebutan_anggota}
              onChange={val => set('sebutan_anggota', val)}
            />
            </>)}
            {reuseLoggedInAccount && !needsAccountPassword && <IsianWa value={form.wa} username={currentAccount?.username || currentUser?.hp || ''} onChange={v => set('wa', v)} />}
            </>)}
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
                  opacity: (!form.jenis_komunitas || !form.nama_komunitas.trim() || !form.kota_komunitas || loading) ? 0.5 : 1,
                  cursor: (!form.jenis_komunitas || !form.nama_komunitas.trim() || !form.kota_komunitas || loading) ? 'not-allowed' : 'pointer'
                }}
                disabled={!form.jenis_komunitas || !form.nama_komunitas.trim() || !form.kota_komunitas || loading}
              >
                {reuseLoggedInAccount ? (loading ? 'Mendaftar...' : arisan ? 'Daftarkan Arisan' : 'Daftarkan Komunitas') : 'Lanjut ->'}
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
              <input type="text" placeholder="Username" value={form.hp} onChange={e => set('hp', e.target.value)} autoCapitalize="none" autoComplete="username" />
              <FieldHint>Dipakai untuk masuk. Boleh No HP atau nama singkat, tanpa spasi.</FieldHint>
            </div>
            <IsianWa value={form.wa} username={form.hp} onChange={v => set('wa', v)} />
            <div className="field">
              <label className="lbl">Password *</label>
              <input type="password" placeholder="Min. 6 karakter" value={form.password} onChange={e => set('password', e.target.value)} autoComplete="new-password" />
              {passwordHint && <FieldHint tone={passwordHint.tone}>{passwordHint.text}</FieldHint>}
            </div>
            <div className="field">
              <label className="lbl">Konfirmasi Password *</label>
              <input type="password" placeholder="Ulangi password" value={form.konfirmasi} onChange={e => set('konfirmasi', e.target.value)} autoComplete="new-password" />
              {form.konfirmasi && (
                <FieldHint tone={form.konfirmasi === form.password ? 'ok' : 'warn'}>
                  {form.konfirmasi === form.password ? '✓ Password sudah sama' : 'Password belum sama'}
                </FieldHint>
              )}
            </div>
            {missingStep2 && <FieldHint>{missingStep2}</FieldHint>}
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
