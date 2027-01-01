import { useEffect, useRef, useState } from 'react';
import { identityAccountId, identityFeatureEnabled, identityRequired } from '../lib/identitySession';
import { EVENT_BACA_DITOLAK, EVENT_DITOLAK } from '../lib/penolakanServer';
import useIdentityConfirm from './useIdentityConfirm';

// Fase B: layar wajib "ketik password sekali" (ANALISIS-FASE-B-PAKSA-KARTU-2026-12-21.md).
// Tampil hanya bila SEMUA benar:
//   - saklar wajib_kartu (SQL 29) menyala dan saklar IDENTITY_ENABLED di Edge Function on,
//   - ada akun yang login (bukan demo),
//   - HP ini belum memegang kartu identitas untuk akun itu.
// Gagal membaca apa pun = tidak tampil (jangan memblokir karena offline/gangguan).
// Di bawah ForceUpdateGate (z-index lebih rendah): update aplikasi didahulukan.

const CHECK_INTERVAL_MS = 10 * 60 * 1000;

export default function IdentityGate({ accountId, username, isDemo, onVisibleChange, onConfirmed, onLogout }) {
  const [needed, setNeeded] = useState(false);
  const [closing, setClosing] = useState(false);
  const checkingRef = useRef(false);
  const eligible = !!accountId && !!username && !isDemo;

  const { password, setPassword, busy, message, done, submit } = useIdentityConfirm({
    accountId,
    username,
    onSuccess: () => {
      onConfirmed?.();
      setTimeout(() => setClosing(true), 1500);
    },
  });

  useEffect(() => {
    if (!eligible) return undefined;
    let mounted = true;
    const check = async () => {
      if (checkingRef.current || document.visibilityState === 'hidden') return;
      checkingRef.current = true;
      try {
        const [required, enabled, current] = await Promise.all([
          identityRequired(),
          identityFeatureEnabled(),
          identityAccountId(),
        ]);
        if (mounted) setNeeded(required && enabled && current !== accountId);
      } catch {
        // Gagal membaca: jangan memblokir.
      } finally {
        checkingRef.current = false;
      }
    };
    check();
    const intervalId = window.setInterval(check, CHECK_INTERVAL_MS);
    document.addEventListener('visibilitychange', check);
    window.addEventListener('focus', check);
    window.addEventListener('online', check);
    // Server menolak simpanan karena kartu tidak ada: tampilkan layar password saat itu juga.
    window.addEventListener(EVENT_DITOLAK, check);
    window.addEventListener(EVENT_BACA_DITOLAK, check);
    return () => {
      mounted = false;
      window.clearInterval(intervalId);
      document.removeEventListener('visibilitychange', check);
      window.removeEventListener('focus', check);
      window.removeEventListener('online', check);
      window.removeEventListener(EVENT_DITOLAK, check);
      window.removeEventListener(EVENT_BACA_DITOLAK, check);
    };
  }, [eligible, accountId]);

  const visible = eligible && needed && !closing;

  useEffect(() => {
    if (typeof onVisibleChange === 'function') onVisibleChange(visible);
  }, [visible, onVisibleChange]);

  if (!visible) return null;

  return (
    <div
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="identity-gate-title"
      style={{
        position: 'fixed', inset: 0, zIndex: 19000, display: 'grid', placeItems: 'center', padding: 24,
        background: 'rgba(15, 23, 42, 0.72)', backdropFilter: 'blur(4px)', fontFamily: 'inherit',
      }}
    >
      <div style={{ width: '100%', maxWidth: 380, background: '#fff', borderRadius: 24, padding: 24, textAlign: 'center', boxShadow: '0 24px 60px rgba(15,23,42,0.35)' }}>
        {done ? (
          <>
            <div aria-hidden="true" style={{ fontSize: 40, marginBottom: 8 }}>✅</div>
            <div id="identity-gate-title" style={{ fontSize: 18, fontWeight: 900, color: '#166534' }}>
              Akun Anda sudah aman. Terima kasih 🙏
            </div>
          </>
        ) : (
          <>
            <div aria-hidden="true" style={{ fontSize: 40, marginBottom: 8 }}>🛡️</div>
            <div id="identity-gate-title" style={{ fontSize: 18, fontWeight: 900, color: '#0f172a', marginBottom: 8 }}>
              Ketik password Anda sekali lagi
            </div>
            <div style={{ fontSize: 14, color: '#475569', lineHeight: 1.5, marginBottom: 16 }}>
              Demi keamanan data komunitas, akun Anda perlu dikonfirmasi sekali di HP ini. Setelah itu aplikasi
              bisa dipakai seperti biasa.
            </div>
            <form onSubmit={submit} style={{ display: 'grid', gap: 10 }}>
              <input type="text" name="username" autoComplete="username" value={username} readOnly
                style={{ padding: '10px 12px', fontSize: 14, borderRadius: 12, background: '#f1f5f9', color: '#475569', border: '1px solid #e2e8f0' }} />
              <input
                type="password"
                name="password"
                autoComplete="current-password"
                placeholder="Password"
                value={password}
                onChange={e => setPassword(e.target.value)}
                disabled={busy}
                autoFocus
                style={{ padding: '10px 12px', fontSize: 15, borderRadius: 12, border: '1px solid #cbd5e1' }}
              />
              <button
                type="submit"
                disabled={busy || !password}
                style={{
                  border: 'none', borderRadius: 14, padding: '13px 16px', fontSize: 16, fontWeight: 900, color: '#fff',
                  background: busy || !password ? '#94a3b8' : '#dc2626', cursor: busy ? 'wait' : 'pointer',
                }}
              >
                {busy ? 'Memeriksa…' : 'Konfirmasi'}
              </button>
            </form>
            {message && (
              <div role="status" style={{ fontSize: 13, marginTop: 10, color: message.type === 'error' ? '#b91c1c' : '#166534' }}>
                {message.text}
              </div>
            )}
            <div style={{ fontSize: 12, color: '#64748b', marginTop: 14, lineHeight: 1.5 }}>
              Lupa password? Minta pengurus komunitas mengatur ulang password Anda.
            </div>
            <button
              type="button"
              onClick={onLogout}
              disabled={busy}
              style={{ marginTop: 10, background: 'none', border: 'none', color: '#475569', fontSize: 13, fontWeight: 700, textDecoration: 'underline', cursor: 'pointer' }}
            >
              Keluar dari akun ini
            </button>
          </>
        )}
      </div>
    </div>
  );
}
