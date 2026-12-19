import { useEffect, useState } from 'react';
import {
  applyIdentity,
  identityAccountId,
  identityFeatureEnabled,
  loginViaIdentityFunction,
} from '../lib/identitySession';

// Fase B Tahap 1 (lihat ANALISIS-FASE-B-TAHAP1-IDENTITAS-2026-12-19.md).
// Pengguna yang sudah login sebelum kartu identitas ada diminta mengetik password sekali,
// tanpa keluar dari aplikasi. Tampil hanya bila saklar di server menyala dan HP ini belum
// memegang kartu untuk akun yang sedang login. "Nanti" menunda 1 hari.

const DAY_MS = 24 * 60 * 60 * 1000;

const readNumber = (key) => {
  try { return Number(localStorage.getItem(key) || 0); } catch { return 0; }
};
const writeValue = (key, value) => {
  try { localStorage.setItem(key, String(value)); } catch { /* best effort */ }
};

export default function IdentityBanner({ accountId, username, isDemo, onVisibleChange }) {
  const snoozeKey = `dw_identity_snooze_${accountId}`;
  // Waktu dibaca sekali saat komponen dibuat (render harus murni).
  const [openedAt] = useState(() => Date.now());
  const [needed, setNeeded] = useState(false);
  const [hiddenNow, setHiddenNow] = useState(false);
  const [formOpen, setFormOpen] = useState(false);
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState(null);
  const [done, setDone] = useState(false);

  const eligible = !!accountId && !!username && !isDemo && readNumber(snoozeKey) <= openedAt;

  useEffect(() => {
    if (!eligible) return undefined;
    let cancelled = false;
    Promise.all([identityFeatureEnabled(), identityAccountId()]).then(([enabled, current]) => {
      if (!cancelled) setNeeded(enabled && current !== accountId);
    });
    return () => { cancelled = true; };
  }, [eligible, accountId]);

  const visible = eligible && needed && !hiddenNow;

  useEffect(() => {
    if (typeof onVisibleChange === 'function') onVisibleChange(visible);
  }, [visible, onVisibleChange]);

  if (!visible) return null;

  const snooze = () => {
    writeValue(snoozeKey, Date.now() + DAY_MS);
    setHiddenNow(true);
  };

  const submit = async (event) => {
    event.preventDefault();
    if (!password || busy) return;
    setBusy(true);
    setMessage(null);
    try {
      const result = await loginViaIdentityFunction(username, password);
      if (!result) {
        setMessage({ type: 'error', text: 'Tidak dapat terhubung ke server. Coba lagi beberapa saat lagi.' });
        return;
      }
      if (!result.ok) {
        setMessage({ type: 'error', text: result.error || 'Password salah.' });
        return;
      }
      if (!result.identity) {
        setMessage({ type: 'error', text: 'Password benar, tetapi fitur keamanan sedang dinonaktifkan. Coba lagi besok.' });
        writeValue(snoozeKey, Date.now() + DAY_MS);
        return;
      }
      const ok = await applyIdentity(result.identity, accountId);
      if (!ok) {
        setMessage({ type: 'error', text: 'Password benar, tetapi pengamanan belum berhasil. Coba lagi beberapa saat lagi.' });
        return;
      }
      setPassword('');
      setDone(true);
      setTimeout(() => setHiddenNow(true), 2500);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div role="alert" style={{
      background: done ? '#f0fdf4' : '#fffbeb',
      border: `1px solid ${done ? '#bbf7d0' : '#fde68a'}`,
      borderRadius: 12, padding: '16px 20px', marginBottom: 20,
      boxShadow: '0 4px 20px rgba(0,0,0,0.05)', display: 'flex', gap: 16, alignItems: 'flex-start',
    }}>
      <div style={{ fontSize: 24, lineHeight: 1 }}>{done ? '✅' : '🛡️'}</div>
      <div style={{ flex: 1, minWidth: 0 }}>
        {done ? (
          <div style={{ fontSize: 14, fontWeight: 800, color: '#166534' }}>Akun Anda sudah aman. Terima kasih 🙏</div>
        ) : (
          <>
            <div style={{ fontSize: 14, fontWeight: 800, color: '#1e293b', marginBottom: 4 }}>Amankan akun Anda (cukup sekali)</div>
            <div style={{ fontSize: 13, color: '#475569', lineHeight: 1.5 }}>
              Ketik password Anda sekali lagi supaya akun terlindungi sistem keamanan baru. Tidak perlu keluar dari aplikasi.
            </div>

            {formOpen ? (
              <form onSubmit={submit} style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 12 }}>
                {/* Username ikut dikirim supaya pengelola password di HP mengenali akunnya. */}
                <input type="text" name="username" autoComplete="username" value={username} readOnly hidden />
                <input
                  type="password"
                  name="password"
                  autoComplete="current-password"
                  placeholder="Password"
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  disabled={busy}
                  autoFocus
                  style={{ flex: '1 1 180px', minWidth: 0, padding: '8px 12px', fontSize: 14 }}
                />
                <button type="submit" className="btn-primary" disabled={busy || !password} style={{ padding: '8px 14px', fontSize: 13 }}>
                  {busy ? 'Memeriksa…' : 'Konfirmasi'}
                </button>
                <button type="button" className="btn-ghost" onClick={snooze} disabled={busy} style={{ padding: '8px 14px', fontSize: 13 }}>
                  Nanti
                </button>
              </form>
            ) : (
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 12 }}>
                <button type="button" className="btn-primary" onClick={() => setFormOpen(true)} style={{ padding: '8px 14px', fontSize: 13 }}>
                  Konfirmasi Password
                </button>
                <button type="button" className="btn-ghost" onClick={snooze} style={{ padding: '8px 14px', fontSize: 13 }}>
                  Nanti
                </button>
              </div>
            )}

            {message && (
              <div style={{ fontSize: 12, marginTop: 8, color: message.type === 'error' ? '#b91c1c' : '#166534' }}>
                {message.text}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
