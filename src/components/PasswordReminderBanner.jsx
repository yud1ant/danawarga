import { useState } from 'react';

// Pengingat ganti password (lihat ANALISIS-POPUP-GANTI-PASSWORD-2026-11-22.md).
// - Status "perlu ganti" berasal dari server saat login (dw_login), tanpa password.
// - Sesi yang login sebelum fitur ini ada: status belum diketahui, jadi pengingat
//   umum ditampilkan sampai pengguna memilih "Sudah aman" (khusus warga) atau ganti password.
// - "Nanti" menunda: 3 hari untuk warga, 1 hari untuk admin/bendahara.

const DAY_MS = 24 * 60 * 60 * 1000;

const readNumber = (key) => {
  try { return Number(localStorage.getItem(key) || 0); } catch { return 0; }
};
const writeValue = (key, value) => {
  try { localStorage.setItem(key, String(value)); } catch { /* best effort */ }
};

const MESSAGES = {
  default: 'Password Anda masih password bawaan dan sudah lama tidak diperbarui. Yuk, ganti dengan password baru supaya akun tetap aman.',
  lemah: 'Password Anda sudah lama tidak diperbarui. Yuk, ganti dengan password baru yang mudah Anda ingat tapi sulit ditebak orang lain.',
  belum_diganti: 'Password Anda sudah lama tidak diperbarui. Silakan ganti dengan password baru supaya akun tetap aman.',
  unknown: 'Sudah lama tidak memperbarui password? Silakan ganti dengan password baru yang mudah Anda ingat tapi sulit ditebak orang lain.',
};

export default function PasswordReminderBanner({ enabled, security, userKey, isPengurus, isDemo, onChangePassword }) {
  const okKey = `dw_pw_reminder_ok_${userKey}`;
  const snoozeKey = `dw_pw_reminder_snooze_${userKey}`;
  // Waktu dibaca sekali saat komponen dibuat (render harus murni).
  const [openedAt] = useState(() => Date.now());
  const [hiddenNow, setHiddenNow] = useState(false);

  if (!enabled || !userKey || isDemo || hiddenNow) return null;

  const known = !!security && typeof security.perlu_ganti_password === 'boolean';
  if (known && !security.perlu_ganti_password) return null;
  if (!known && readNumber(okKey) > 0) return null;
  if (readNumber(snoozeKey) > openedAt) return null;

  const reason = known ? (security.alasan || 'belum_diganti') : 'unknown';

  const snooze = () => {
    writeValue(snoozeKey, Date.now() + (isPengurus ? 1 : 3) * DAY_MS);
    setHiddenNow(true);
  };
  const markSafe = () => {
    writeValue(okKey, Date.now());
    setHiddenNow(true);
  };

  return (
    <div role="alert" style={{
      background: '#eff6ff',
      border: '1px solid #bfdbfe',
      borderRadius: 12, padding: '16px 20px', marginBottom: 20,
      boxShadow: '0 4px 20px rgba(0,0,0,0.05)', display: 'flex', gap: 16, alignItems: 'flex-start',
    }}>
      <div style={{ fontSize: 24, lineHeight: 1 }}>🔐</div>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontSize: 14, fontWeight: 800, color: '#1e293b', marginBottom: 4 }}>Saatnya perbarui password Anda</div>
        <div style={{ fontSize: 13, color: '#475569', lineHeight: 1.5 }}>
          {MESSAGES[reason]}
          {isPengurus && ' Sebagai pengurus, akun Anda ikut menjaga keuangan komunitas. Terima kasih 🙏'}
        </div>
        {!known && isPengurus && (
          <div style={{ fontSize: 12, color: '#64748b', marginTop: 6 }}>
            Sudah ganti password? Keluar lalu login lagi sekali, pengingat ini akan hilang sendiri.
          </div>
        )}
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 12 }}>
          <button type="button" className="btn-primary" onClick={onChangePassword} style={{ padding: '8px 14px', fontSize: 13 }}>
            Ganti Password Sekarang
          </button>
          <button type="button" className="btn-ghost" onClick={snooze} style={{ padding: '8px 14px', fontSize: 13 }}>
            Nanti
          </button>
          {!known && !isPengurus && (
            <button type="button" className="btn-ghost" onClick={markSafe} style={{ padding: '8px 14px', fontSize: 13 }}>
              Sudah aman
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
