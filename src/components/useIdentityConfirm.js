import { useState } from 'react';
import { applyIdentity, loginViaIdentityFunction } from '../lib/identitySession';

// Logika "ketik password sekali untuk mendapat kartu identitas" (Fase B).
// Dipakai bersama oleh IdentityBanner (bisa ditunda) dan IdentityGate (wajib).
export default function useIdentityConfirm({ accountId, username, onSuccess, onFeatureOff }) {
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState(null);
  const [done, setDone] = useState(false);

  const submit = async (event) => {
    event?.preventDefault?.();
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
        onFeatureOff?.();
        return;
      }
      const ok = await applyIdentity(result.identity, accountId);
      if (!ok) {
        setMessage({ type: 'error', text: 'Password benar, tetapi pengamanan belum berhasil. Coba lagi beberapa saat lagi.' });
        return;
      }
      setPassword('');
      setDone(true);
      onSuccess?.();
    } finally {
      setBusy(false);
    }
  };

  return { password, setPassword, busy, message, done, submit };
}
