import { useOutletContext } from 'react-router-dom';
import { useShallow } from 'zustand/react/shallow';
import useAppStore from '../store/appStore';
import useAuthStore from '../store/authStore';
import { findUserWarga } from '../utils';
import { kalimatPrivat } from '../lib/infoPrivat';

// Satu baris di halaman warga supaya tidak disangka tunggakan atau pinjamannya terlihat tetangga.
export default function InfoPrivat({ halaman }) {
  const { isWarga } = useOutletContext() || {};
  const user = useAuthStore(s => s.user);
  const { wargaList, familyGroups, tenant } = useAppStore(useShallow(s => ({ wargaList: s.wargaList, familyGroups: s.familyGroups, tenant: s.activeCommunityId })));
  if (!isWarga) return null;
  const wargaId = findUserWarga(user || {}, wargaList, tenant)?.id || user?.warga_id || user?.id;
  return (
    <p style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13, lineHeight: 1.4, color: '#475569' }}>
      <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="#15803d" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ flexShrink: 0 }}><rect x="5" y="11" width="14" height="9" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></svg>
      {kalimatPrivat(halaman, familyGroups, wargaId)}
    </p>
  );
}
