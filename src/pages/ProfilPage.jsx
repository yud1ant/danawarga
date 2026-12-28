import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import useAuthStore from '../store/authStore';
import useAppStore from '../store/appStore';
import { useShallow } from 'zustand/react/shallow';
import { resolveImageUrl } from '../utils';
import { uploadImage } from '../lib/mediaUpload';
import CustomSelect from '../components/CustomSelect';
import { changeOwnPassword } from '../lib/passwordAuth';

function PasswordEditField({ label, value, onChange, placeholder }) {
  const [visible, setVisible] = useState(false);
  return (
    <div className="field">
      <label className="lbl">{label}</label>
      <div style={{ position: 'relative' }}>
        <input
          type={visible ? 'text' : 'password'}
          value={value}
          onChange={onChange}
          placeholder={placeholder}
          style={{ paddingRight: 44 }}
        />
        <button
          type="button"
          onClick={() => setVisible(v => !v)}
          aria-label={visible ? 'Sembunyikan password' : 'Tampilkan password'}
          title={visible ? 'Sembunyikan password' : 'Tampilkan password'}
          style={{
            position: 'absolute',
            right: 10,
            top: '50%',
            transform: 'translateY(-50%)',
            width: 30,
            height: 30,
            border: 'none',
            borderRadius: 999,
            background: visible ? '#eff6ff' : '#f8fafc',
            color: visible ? '#2563eb' : '#64748b',
            cursor: 'pointer',
            fontSize: 12,
            fontWeight: 900,
          }}
        >
          {visible ? '👁' : '••'}
        </button>
      </div>
    </div>
  );
}

export default function ProfilPage() {
  const { user, updateUser } = useAuthStore();
  const { wargaList, setWargaList, settings } = useAppStore(useShallow(s => ({ wargaList: s.wargaList, setWargaList: s.setWargaList, settings: s.settings })));
  const fileInputRef = useRef(null);
  
  const w = wargaList.find(x => x.id === (user?.id || user?.warga_id)) || user;
  const [isEditing, setIsEditing] = useState(false);
  const [form, setForm] = useState({ 
    nama: w.nama || '', 
    hp: w.hp || '', 
    alamat: w.alamat || '',
    custom_values: w.custom_values || {}
  });
  const [passwordForm, setPasswordForm] = useState({ old: '', password: '', confirm: '' });
  const [passwordError, setPasswordError] = useState('');

  const handlePhotoUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    try {
      const media = await uploadImage(file, { folder: 'danawarga/profiles', maxW: 400, maxH: 400 });
      const updatedWargaList = wargaList.map(x => x.id === w.id ? { ...x, foto: media } : x);
      setWargaList(updatedWargaList);
      updateUser({ foto: media });
    } catch {
      alert('Gagal mengupload foto profil');
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <div className='card' style={{ padding: '32px 24px', textAlign: 'center', position: 'relative' }}>
        
        <div style={{ width: 90, height: 90, borderRadius: '50%', background: '#fee2e2', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 32, fontWeight: 800, color: '#dc2626', margin: '0 auto 16px', overflow: 'hidden', position: 'relative', boxShadow: '0 10px 20px -5px rgba(225,29,72,0.3)', border: '2px solid #fff' }}>
          {w?.foto ? (
            <img src={resolveImageUrl(w.foto, 'thumb')} style={{ width: '100%', height: '100%', objectFit: 'cover' }} alt="Profil" />
          ) : (
            w?.nama?.charAt(0)?.toUpperCase() || '?'
          )}
        </div>
        
        <button onClick={() => fileInputRef.current.click()} className="btn-sm btn-ghost" style={{ marginBottom: 20 }}>Ganti Foto</button>
        <input type="file" ref={fileInputRef} style={{ display: 'none' }} accept="image/*" onChange={handlePhotoUpload} />

        {isEditing ? (
          <div style={{ textAlign: 'left', marginTop: 10 }}>
            <div className="field">
              <label className="lbl">Nama Lengkap</label>
              <input type="text" value={form.nama} onChange={e => setForm({ ...form, nama: e.target.value })} />
            </div>
            <div className="field">
              <label className="lbl">Username</label>
              <input type="text" value={w.hp || form.hp} disabled />
              <div style={{ fontSize: 11, color: '#64748b', marginTop: 4, lineHeight: 1.45 }}>
                Username digunakan sebagai identitas login dan tidak dapat diubah dari halaman profil.
              </div>
            </div>
            <div className="field">
              <label className="lbl">Alamat</label>
              <input type="text" value={form.alamat} onChange={e => setForm({ ...form, alamat: e.target.value })} />
            </div>

            {/* Custom Fields Edit */}
            {(settings?.custom_fields || []).map(cf => (
              <div key={cf.id}>
                {cf.type === 'select' ? (
                  <CustomSelect 
                    label={cf.label}
                    placeholder={`-- Pilih ${cf.label} --`}
                    options={(cf.options || '').split(',').map(o => ({ id: o.trim(), nama: o.trim() }))}
                    value={form.custom_values?.[cf.id] || ''}
                    onChange={val => setForm(p => ({ ...p, custom_values: { ...p.custom_values, [cf.id]: val } }))}
                  />
                ) : (
                  <div className="field">
                    <label className="lbl">{cf.label}</label>
                    <input type={cf.type} inputMode={cf.type === 'number' ? 'numeric' : undefined} value={form.custom_values?.[cf.id] || ''} onChange={e => setForm(p => ({ ...p, custom_values: { ...p.custom_values, [cf.id]: e.target.value } }))} placeholder={cf.label + '...'} />
                  </div>
                )}
              </div>
            ))}
            <div style={{ marginTop: 18, padding: 14, borderRadius: 14, background: '#f8fafc', border: '1px solid #e2e8f0' }}>
              <div style={{ fontSize: 12, fontWeight: 900, color: '#0f172a', marginBottom: 4 }}>Ganti Password</div>
              <div style={{ fontSize: 11, color: '#64748b', lineHeight: 1.5, marginBottom: 12 }}>
                Password digunakan untuk login akun Anda. Jika akun ini tergabung di lebih dari satu komunitas, perubahan password akan berlaku untuk semua komunitas tersebut. Kosongkan bagian ini jika tidak ingin mengubah password.
              </div>
              {passwordError && (
                <div style={{
                  background: '#fef2f2',
                  border: '1px solid #fecaca',
                  color: '#b91c1c',
                  borderRadius: 10,
                  padding: '9px 10px',
                  fontSize: 12,
                  fontWeight: 700,
                  marginBottom: 12
                }}>
                  {passwordError}
                </div>
              )}
              <PasswordEditField
                label="Password Lama"
                value={passwordForm.old}
                onChange={e => {
                  setPasswordError('');
                  setPasswordForm(p => ({ ...p, old: e.target.value }));
                }}
                placeholder="Wajib diisi jika mengganti password"
              />
              <PasswordEditField
                label="Password Baru"
                value={passwordForm.password}
                onChange={e => {
                  setPasswordError('');
                  setPasswordForm(p => ({ ...p, password: e.target.value }));
                }}
                placeholder="Minimal 6 karakter"
              />
              <PasswordEditField
                label="Konfirmasi Password"
                value={passwordForm.confirm}
                onChange={e => {
                  setPasswordError('');
                  setPasswordForm(p => ({ ...p, confirm: e.target.value }));
                }}
                placeholder="Ulangi password baru"
              />
            </div>
            <div style={{ display: 'flex', gap: 8, marginTop: 16 }}>
              <button className="btn-ghost" style={{ flex: 1 }} onClick={() => {
                setPasswordForm({ old: '', password: '', confirm: '' });
                setPasswordError('');
                setIsEditing(false);
              }}>Batal</button>
              <button className="btn-primary" style={{ flex: 1 }} onClick={async () => {
                const nextPassword = passwordForm.password.trim();
                const confirmPassword = passwordForm.confirm.trim();

                if (nextPassword || confirmPassword) {
                  if (nextPassword.length < 6) {
                    setPasswordError('Password minimal 6 karakter.');
                    return;
                  }
                  if (nextPassword !== confirmPassword) {
                    setPasswordError('Konfirmasi password tidak cocok.');
                    return;
                  }
                }

                if (nextPassword) {
                  if (!passwordForm.old) {
                    setPasswordError('Isi password lama untuk mengganti password.');
                    return;
                  }
                  // Dicek & disimpan di server. Password tidak disimpan di HP.
                  const loginUsername = useAuthStore.getState().account?.username || user?.username || w.hp || user?.hp;
                  const result = await changeOwnPassword(loginUsername, passwordForm.old, nextPassword);
                  if (!result.ok) {
                    setPasswordError(result.error || 'Password gagal diubah.');
                    return;
                  }
                  useAuthStore.getState().markPasswordChanged();
                }

                const payload = { ...form, hp: w.hp || form.hp };
                delete payload.password;
                delete payload.pin;
                setWargaList(wargaList.map(x => x.id === w.id ? { ...x, ...payload, account_id: user?.account_id || x.account_id } : x));
                updateUser(payload);
                setPasswordForm({ old: '', password: '', confirm: '' });
                setPasswordError('');
                setIsEditing(false);
              }}>Simpan Perubahan</button>
            </div>
          </div>
        ) : (
          <>
            <div style={{ fontWeight: 900, fontSize: 20, color: '#0f172a', letterSpacing: '-0.5px' }}>{w?.nama}</div>
            <div style={{ fontSize: 14, color: '#64748b', marginTop: 4, fontWeight: 600 }}>Username: {w?.hp}</div>
            {w?.alamat && <div style={{ fontSize: 12, color: '#94a3b8', marginTop: 2 }}>{w.alamat}</div>}

            {/* Custom Fields View */}
            {(settings?.custom_fields || []).length > 0 && (
              <div style={{ marginTop: 16, textAlign: 'left', background: '#f8fafc', padding: 16, borderRadius: 12, border: '1px solid #f1f5f9' }}>
                {(settings.custom_fields).map(cf => (
                  <div key={cf.id} style={{ marginBottom: 8 }}>
                    <div style={{ fontSize: 10, color: '#94a3b8', fontWeight: 800, textTransform: 'uppercase' }}>{cf.label}</div>
                    <div style={{ fontSize: 13, fontWeight: 600, color: '#1e293b' }}>{w.custom_values?.[cf.id] || '-'}</div>
                  </div>
                ))}
              </div>
            )}
            
            <div style={{ display: 'flex', gap: 8, justifyContent: 'center', marginTop: 16 }}>
              <button className="btn-sm" style={{ background: '#e11d48', color: '#fff', border: 'none', boxShadow: '0 8px 18px rgba(225, 29, 72, 0.22)' }} onClick={() => setIsEditing(true)}>Edit Profil</button>
              {settings?.data_warga_aktif === true && <Link to="/data-warga" className="btn-sm btn-ghost" style={{ display: 'inline-flex', alignItems: 'center', textDecoration: 'none' }}>Data keluarga</Link>}
            </div>
          </>
        )}
        
        <div style={{ display: 'flex', justifyContent: 'center', gap: 6, flexWrap: 'wrap', marginTop: 12 }}>
          {(w?.roles || []).map(r => (
             <span key={r} className={`pill pill-${r === 'admin' ? 'red' : r === 'bendahara' ? 'green' : r === 'koordinator' ? 'blue' : 'gray'}`}>
               {r}
             </span>
          ))}
        </div>
        
      </div>
    </div>
  );
}
