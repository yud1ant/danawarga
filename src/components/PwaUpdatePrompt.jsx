import { useEffect, useRef, useState } from 'react';

const UPDATE_CHECK_INTERVAL_MS = 10 * 60 * 1000;
// "Nanti" hanya menunda sementara. Dulu "Nanti" menyembunyikan notifikasi untuk versi itu
// selama aplikasi belum ditutup penuh (di Android bisa berhari-hari).
const DISMISS_SNOOZE_MS = 30 * 60 * 1000;

function isLocalDevHost() {
  return ['localhost', '127.0.0.1', '::1'].includes(window.location.hostname);
}

function isFormLikeElementActive() {
  const tag = document.activeElement?.tagName?.toLowerCase();
  return ['input', 'textarea', 'select'].includes(tag) || document.activeElement?.isContentEditable;
}

export default function PwaUpdatePrompt() {
  const [updateReady, setUpdateReady] = useState(false);
  const [waitingWorker, setWaitingWorker] = useState(null);
  const [updating, setUpdating] = useState(false);
  const dismissedUntilRef = useRef(0);
  const reloadOnControllerChangeRef = useRef(false);
  const reloadStartedRef = useRef(false);
  const reloadFallbackRef = useRef(null);

  useEffect(() => {
    if (typeof window === 'undefined' || isLocalDevHost() || !('serviceWorker' in navigator)) return undefined;

    let mounted = true;
    let intervalId = null;
    let watchedRegistration = null;
    const hadControllerOnLoad = Boolean(navigator.serviceWorker.controller);

    const showUpdate = (worker = null) => {
      if (!mounted || Date.now() < dismissedUntilRef.current) return;
      setWaitingWorker(worker);
      setUpdateReady(true);
    };

    // Versi baru yang sudah terunduh dan menunggu (mis. terunduh saat aplikasi di background).
    const offerWaitingWorker = () => {
      const waiting = watchedRegistration?.waiting;
      if (waiting && navigator.serviceWorker.controller) showUpdate(waiting);
    };

    const watchRegistration = (registration) => {
      if (!registration) return;
      watchedRegistration = registration;

      if (registration.waiting && navigator.serviceWorker.controller) {
        showUpdate(registration.waiting);
      }

      registration.addEventListener('updatefound', () => {
        const newWorker = registration.installing;
        if (!newWorker) return;

        newWorker.addEventListener('statechange', () => {
          if (newWorker.state === 'installed' && navigator.serviceWorker.controller) {
            showUpdate(newWorker);
          }
        });
      });

      registration.update().catch(() => {});
      intervalId = window.setInterval(() => {
        offerWaitingWorker();
        registration.update().catch(() => {});
      }, UPDATE_CHECK_INTERVAL_MS);
    };

    navigator.serviceWorker.ready.then(watchRegistration).catch(() => {});

    const handleControllerChange = () => {
      if (reloadOnControllerChangeRef.current) {
        if (reloadStartedRef.current) return;
        reloadStartedRef.current = true;
        window.location.reload();
        return;
      }
      if (!hadControllerOnLoad) return;
      showUpdate(null);
    };

    const checkForUpdate = () => {
      if (document.visibilityState !== 'visible') return;
      offerWaitingWorker();
      watchedRegistration?.update().catch(() => {});
    };

    navigator.serviceWorker.addEventListener('controllerchange', handleControllerChange);
    document.addEventListener('visibilitychange', checkForUpdate);
    window.addEventListener('focus', checkForUpdate);

    return () => {
      mounted = false;
      if (intervalId) window.clearInterval(intervalId);
      navigator.serviceWorker.removeEventListener('controllerchange', handleControllerChange);
      document.removeEventListener('visibilitychange', checkForUpdate);
      window.removeEventListener('focus', checkForUpdate);
    };
  }, []);

  useEffect(() => () => {
    if (reloadFallbackRef.current) window.clearTimeout(reloadFallbackRef.current);
  }, []);

  if (!updateReady) return null;

  const handleDismiss = () => {
    dismissedUntilRef.current = Date.now() + DISMISS_SNOOZE_MS;
    setUpdateReady(false);
  };

  const handleUpdate = () => {
    setUpdating(true);
    reloadOnControllerChangeRef.current = true;

    if (waitingWorker) {
      waitingWorker.postMessage({ type: 'DANAWARGA_SKIP_WAITING' });
      reloadFallbackRef.current = window.setTimeout(() => {
        if (reloadStartedRef.current) return;
        reloadStartedRef.current = true;
        window.location.reload();
      }, 5000);
      return;
    }

    reloadStartedRef.current = true;
    window.location.reload();
  };

  return (
    <div
      role="status"
      aria-live="polite"
      style={{
        position: 'fixed',
        left: 12,
        right: 12,
        bottom: isFormLikeElementActive() ? 88 : 18,
        zIndex: 10000,
        display: 'flex',
        alignItems: 'center',
        gap: 12,
        padding: '12px 14px',
        borderRadius: 18,
        border: '1px solid rgba(225, 29, 72, 0.16)',
        background: 'linear-gradient(135deg, rgba(255,255,255,0.98), rgba(255,241,242,0.98))',
        boxShadow: '0 18px 40px rgba(15, 23, 42, 0.18)',
        fontFamily: 'inherit',
      }}
    >
      <div
        aria-hidden="true"
        style={{
          width: 38,
          height: 38,
          borderRadius: 14,
          display: 'grid',
          placeItems: 'center',
          background: 'linear-gradient(135deg, #e11d48, #fb7185)',
          color: '#fff',
          fontWeight: 900,
          boxShadow: '0 10px 18px rgba(225, 29, 72, 0.24)',
        }}
      >
        ↻
      </div>

      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontSize: 13, fontWeight: 900, color: '#0f172a', marginBottom: 2 }}>
          Update DANAWARGA tersedia
        </div>
        <div style={{ fontSize: 11, fontWeight: 700, color: '#64748b', lineHeight: 1.35 }}>
          Perbarui agar memakai versi terbaru. Data dan notifikasi tetap aman.
        </div>
      </div>

      <button
        type="button"
        onClick={handleDismiss}
        disabled={updating}
        style={{
          border: 'none',
          background: 'transparent',
          color: '#94a3b8',
          fontSize: 12,
          fontWeight: 900,
          padding: '9px 4px',
          cursor: updating ? 'default' : 'pointer',
        }}
      >
        Nanti
      </button>
      <button
        type="button"
        onClick={handleUpdate}
        disabled={updating}
        style={{
          border: 'none',
          borderRadius: 999,
          background: updating ? '#94a3b8' : '#e11d48',
          color: '#fff',
          fontSize: 12,
          fontWeight: 900,
          padding: '10px 14px',
          boxShadow: updating ? 'none' : '0 10px 18px rgba(225, 29, 72, 0.22)',
          cursor: updating ? 'wait' : 'pointer',
          whiteSpace: 'nowrap',
        }}
      >
        {updating ? 'Memuat...' : 'Perbarui'}
      </button>
    </div>
  );
}
