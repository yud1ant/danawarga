import { useCallback, useEffect, useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import useAppStore from '../store/appStore';
import { daftarMinat } from './gabungArisan';

// Permintaan ikut arisan yang belum diputuskan. siap = SQL 69 sudah terpasang.
export default function useMinatArisan(aktif) {
  const { tenantId, jumlahMenunggu } = useAppStore(useShallow(s => ({
    tenantId: s.activeCommunityId, jumlahMenunggu: (s.wargaList || []).filter(w => w?.status === 'pending_join').length,
  })));
  const [data, setData] = useState({ tenantId: '', siap: false, minat: [] });
  const muat = useCallback(async () => {
    if (!aktif || !tenantId) return;
    const h = await daftarMinat(tenantId);
    if (h.ok) setData({ tenantId, siap: true, minat: h.minat });
    else if (h.alasan === 'belum_siap') setData({ tenantId, siap: false, minat: [] });
  }, [aktif, tenantId]);
  useEffect(() => {
    const tampak = () => { if (document.visibilityState === 'visible') muat(); };
    const jam = setTimeout(muat, 0);
    document.addEventListener('visibilitychange', tampak);
    return () => { clearTimeout(jam); document.removeEventListener('visibilitychange', tampak); };
  }, [muat, jumlahMenunggu]);
  return { ...(data.tenantId === tenantId ? data : { siap: false, minat: [] }), muat };
}
