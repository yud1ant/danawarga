/* global __APP_BUILD_ID__ */
import { useEffect, useRef, useState } from 'react';
import { supabase, isSupabaseConfigured } from '../lib/supabase';
import { isBuildOutdated } from '../lib/appVersion';

// Mode update wajib (SQL 19). Bos mengisi public.app_min_version.min_build dengan
// nomor build di dist/version.json. HP yang versinya lebih lama melihat layar penuh
// "Perbarui dulu" dan tidak bisa bertransaksi sampai aplikasinya diperbarui.
// Tabel belum ada / kosong / gagal dibaca = tidak memaksa apa pun.

const CHECK_INTERVAL_MS = 10 * 60 * 1000;
const APP_BUILD_ID = typeof __APP_BUILD_ID__ !== 'undefined' ? __APP_BUILD_ID__ : '';

const isLocalDevHost = () => ['localhost', '127.0.0.1', '::1'].includes(window.location.hostname);

async function readMinimumBuild() {
  const { data, error } = await supabase.from('app_min_version').select('min_build, pesan').eq('id', 1).maybeSingle();
  if (error || !data) return null;
  return data;
}

async function reloadToLatest() {
  try {
    const registration = await navigator.serviceWorker?.getRegistration?.();
    if (registration) {
      await registration.update().catch(() => {});
      const waiting = registration.waiting;
      if (waiting) {
        navigator.serviceWorker.addEventListener('controllerchange', () => window.location.reload(), { once: true });
        waiting.postMessage({ type: 'DANAWARGA_SKIP_WAITING' });
        window.setTimeout(() => window.location.reload(), 5000);
        return;
      }
    }
  } catch {
    // Lanjut ke muat ulang biasa.
  }
  window.location.reload();
}

export default function ForceUpdateGate() {
  const [required, setRequired] = useState(null);
  const [updating, setUpdating] = useState(false);
  const checkingRef = useRef(false);

  useEffect(() => {
    if (typeof window === 'undefined' || isLocalDevHost() || !isSupabaseConfigured() || !APP_BUILD_ID) return undefined;
    let mounted = true;
    const check = async () => {
      if (checkingRef.current || document.visibilityState === 'hidden') return;
      checkingRef.current = true;
      try {
        const row = await readMinimumBuild();
        if (!mounted) return;
        setRequired(row && isBuildOutdated(APP_BUILD_ID, row.min_build) ? row : null);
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
    return () => {
      mounted = false;
      window.clearInterval(intervalId);
      document.removeEventListener('visibilitychange', check);
      window.removeEventListener('focus', check);
    };
  }, []);

  if (!required) return null;

  const handleUpdate = () => {
    setUpdating(true);
    reloadToLatest();
  };

  return (
    <div
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="force-update-title"
      style={{
        position: 'fixed', inset: 0, zIndex: 20000, display: 'grid', placeItems: 'center', padding: 24,
        background: 'rgba(15, 23, 42, 0.72)', backdropFilter: 'blur(4px)', fontFamily: 'inherit',
      }}
    >
      <div style={{ width: '100%', maxWidth: 360, background: '#fff', borderRadius: 24, padding: 24, textAlign: 'center', boxShadow: '0 24px 60px rgba(15,23,42,0.35)' }}>
        <div aria-hidden="true" style={{ fontSize: 40, marginBottom: 8 }}>🔄</div>
        <div id="force-update-title" style={{ fontSize: 18, fontWeight: 900, color: '#0f172a', marginBottom: 8 }}>
          Perbarui aplikasi dulu
        </div>
        <div style={{ fontSize: 14, color: '#475569', lineHeight: 1.5, marginBottom: 20 }}>
          {required.pesan || 'Ada pembaruan penting. Perbarui aplikasi dulu sebelum lanjut.'}
        </div>
        <button
          type="button"
          onClick={handleUpdate}
          disabled={updating}
          style={{
            width: '100%', border: 'none', borderRadius: 14, padding: '14px 16px', fontSize: 16, fontWeight: 900,
            color: '#fff', background: updating ? '#94a3b8' : '#e11d48', cursor: updating ? 'wait' : 'pointer',
          }}
        >
          {updating ? 'Memuat versi terbaru...' : 'Perbarui sekarang'}
        </button>
        <div style={{ fontSize: 11, color: '#94a3b8', marginTop: 12 }}>
          Versi di HP ini: {APP_BUILD_ID}
        </div>
      </div>
    </div>
  );
}
