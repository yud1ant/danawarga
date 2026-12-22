import { useOutletContext } from 'react-router-dom';

// Hak admin mengikuti MODE yang sedang dipakai (tombol 🔑 Admin / Warga di header), bukan sekadar
// punya peran admin. Sejak SQL 31 admin juga warga: di mode warga, tombol kelola harus tersembunyi.
// Di luar AppLayout (tanpa mode) jatuh ke cek peran seperti dulu.
export default function useAdminMode(roles) {
  const ctx = useOutletContext() || {};
  if (ctx.effectiveMode) return !!ctx.isAdmin;
  return (roles || []).includes('admin');
}
