import { useState } from 'react';

function EyeIcon({ open }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ width: 18, height: 18 }} aria-hidden="true">
      {open ? (
        <>
          <path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6-10-6-10-6z" />
          <circle cx="12" cy="12" r="3" />
        </>
      ) : (
        <>
          <path d="M2 12s3.5-6 10-6c2.2 0 4 .7 5.4 1.6" />
          <path d="M22 12s-3.5 6-10 6c-2.2 0-4-.7-5.4-1.6" />
          <path d="M4 4l16 16" />
          <path d="M9.9 9.9A3 3 0 0 0 14.1 14.1" />
        </>
      )}
    </svg>
  );
}

function PasswordInput({ label, value, onChange, placeholder, autoFocus }) {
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
          autoFocus={autoFocus}
          style={{ paddingRight: 48 }}
        />
        <button
          type="button"
          onClick={() => setVisible(v => !v)}
          aria-label={visible ? 'Sembunyikan password' : 'Tampilkan password'}
          title={visible ? 'Sembunyikan password' : 'Tampilkan password'}
          style={{
            position: 'absolute',
            right: 12,
            top: '50%',
            transform: 'translateY(-50%)',
            width: 30,
            height: 30,
            border: 'none',
            borderRadius: 999,
            background: visible ? '#eff6ff' : '#f8fafc',
            color: visible ? '#2563eb' : '#64748b',
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            cursor: 'pointer',
          }}
        >
          <EyeIcon open={visible} />
        </button>
      </div>
    </div>
  );
}

export default function GantiPasswordForm({ onSuccess, onClose }) {
  const [form, setForm] = useState({ old: '', password: '', confirm: '' });
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    if (saving) return;
    const oldPassword = form.old;
    const password = form.password.trim();
    const confirm = form.confirm.trim();

    if (!oldPassword) {
      setError('Isi password lama Anda.');
      return;
    }

    if (password.length < 6) {
      setError('Password minimal 6 karakter.');
      return;
    }

    if (password !== confirm) {
      setError('Konfirmasi password tidak cocok.');
      return;
    }

    setSaving(true);
    try {
      const result = await onSuccess?.(password, oldPassword);
      if (result?.error) setError(result.error);
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={submit}>
      <h3 style={{ fontWeight: 700, marginBottom: 16 }}>Ganti Password</h3>

      {error && (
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
          {error}
        </div>
      )}

      <PasswordInput
        label="Password Lama"
        value={form.old}
        onChange={e => {
          setError('');
          setForm(p => ({ ...p, old: e.target.value }));
        }}
        placeholder="Password yang dipakai sekarang"
        autoFocus
      />

      <PasswordInput
        label="Password Baru"
        value={form.password}
        onChange={e => {
          setError('');
          setForm(p => ({ ...p, password: e.target.value }));
        }}
        placeholder="Minimal 6 karakter"
      />

      <PasswordInput
        label="Ulangi Password"
        value={form.confirm}
        onChange={e => {
          setError('');
          setForm(p => ({ ...p, confirm: e.target.value }));
        }}
        placeholder="Ketik ulang password baru"
      />

      <div style={{ display: 'flex', gap: 8, marginTop: 16 }}>
        <button type="button" className="btn-ghost" onClick={onClose} style={{ flex: 1 }}>Batal</button>
        <button type="submit" className="btn-primary" style={{ flex: 1 }} disabled={saving}>{saving ? 'Menyimpan...' : 'Simpan'}</button>
      </div>
    </form>
  );
}
