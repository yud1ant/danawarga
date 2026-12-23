// ── Cek peran & akses ke server saat aplikasi dibuka ───────────────
// Sesi di HP bisa berumur berbulan-bulan. Tanpa cek ini, peran yang sudah diganti atau
// akses yang sudah dicabut tetap berlaku di HP sampai pemiliknya login ulang.
//
// Aturan aman: hanya bertindak bila server benar-benar menjawab dengan keanggotaan akun ini.
// Offline, error, atau keanggotaan tidak ditemukan → sesi dibiarkan apa adanya.
// ──────────────────────────────────────────────────────────────
import { isApprovedActiveMembership, isRevokedMembership } from './accountMembership.js';

export const PESAN_AKSES_DICABUT = 'Akses Anda di komunitas ini sudah dinonaktifkan. Hubungi admin komunitas.';

const samaPeran = (a, b) => (
  [...new Set(a || [])].sort().join(',') === [...new Set(b || [])].sort().join(',')
);

// Hasil: { aksi: 'biarkan' | 'keluar' | 'peran', roles? }
export function putuskanAksesSesi(session, memberships) {
  const accountId = session?.account?.id || session?.user?.account_id;
  const membership = (memberships || []).find(item =>
    item?.account_id === accountId && item?.tenant_id === session?.tenant_id
  );
  if (!accountId || !membership) return { aksi: 'biarkan' };
  if (isRevokedMembership(membership)) return { aksi: 'keluar' };
  if (!isApprovedActiveMembership(membership)) return { aksi: 'biarkan' };

  const roles = Array.isArray(membership.roles) ? membership.roles.filter(Boolean) : [];
  if (!roles.length) return { aksi: 'biarkan' };
  if (samaPeran(roles, session.roles) && samaPeran(roles, session.user?.roles || session.roles)) return { aksi: 'biarkan' };
  return { aksi: 'peran', roles };
}
