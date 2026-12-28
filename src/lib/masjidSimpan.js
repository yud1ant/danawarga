// Penyimpanan khusus masjid: dompet baru (saldo 0) dan kolom settings.masjid (SQL 53).
// Tidak ada fungsi di sini yang menulis saldo atau transaksi.
import { useEffect, useState } from 'react';
import useAppStore from '../store/appStore';
import { supabase } from './supabase';
import { sync } from './supabaseSync';
import { dataMasjid, isMasjid } from './masjid';

const komunitasSiap = () => {
  const { settings, activeCommunityId } = useAppStore.getState();
  return activeCommunityId && activeCommunityId !== 'default' && isMasjid(settings)
    && (!settings.tenant_id || settings.tenant_id === activeCommunityId) ? activeCommunityId : null;
};

// Server dulu, baru HP. Server selalu membuat dompet dengan saldo 0; dompet yang sudah ada
// hanya berganti nama, saldonya tidak ikut dikirim.
export const simpanDanaMasjid = async (dompet = []) => {
  const komunitas = komunitasSiap();
  if (!komunitas) return { success: false };
  if (!dompet.length) return { success: true };
  const hasil = await sync.funds(dompet.map(f => ({ ...f, saldo: 0 })), komunitas);
  if (!hasil?.success) return { success: false };
  if (useAppStore.getState().activeCommunityId !== komunitas) return { success: false };
  const sekarang = useAppStore.getState().funds || [];
  const nama = new Map(dompet.map(f => [f.id, f.nama]));
  const funds = [
    ...sekarang.map(f => (nama.has(f.id) ? { ...f, nama: nama.get(f.id) } : f)),
    ...dompet.filter(f => !sekarang.some(s => s.id === f.id)).map(f => ({ ...f, saldo: 0, tenant_id: komunitas })),
  ];
  useAppStore.getState()._persist('funds', funds);
  useAppStore.setState({ funds });
  return { success: true };
};

// Baca isi terbaru dari server dulu, supaya anggaran yang diubah pengurus lain tidak tertimpa.
export const simpanDataMasjid = async ubah => {
  const komunitas = komunitasSiap();
  if (!komunitas) return { success: false };
  try {
    const { data, error } = await supabase.from('settings').select('masjid').eq('tenant_id', komunitas).maybeSingle();
    if (error) return { success: false, belumSiap: /masjid/.test(error.message || '') };
    const masjid = ubah(dataMasjid({ masjid: data?.masjid }));
    const settings = useAppStore.getState().settings;
    const hasil = await sync.settingsPatch({ masjid }, { ...settings, masjid }, komunitas);
    if (!hasil?.success) return { success: false };
    if (useAppStore.getState().activeCommunityId === komunitas) {
      useAppStore.getState().pasangSettingsLokal({ ...useAppStore.getState().settings, masjid });
    }
    return { success: true };
  } catch {
    return { success: false };
  }
};

// true = kolom SQL 53 sudah ada. Sebelum itu, Rencana Keuangan dan pilihan jabatan disembunyikan.
export function useMasjidSiap() {
  const masjid = useAppStore(s => isMasjid(s.settings));
  const [siap, setSiap] = useState(false);
  useEffect(() => {
    if (!masjid) return undefined;
    let alive = true;
    supabase.from('settings').select('masjid').limit(1).then(({ error }) => { if (alive) setSiap(!error); }, () => {});
    return () => { alive = false; };
  }, [masjid]);
  return masjid && siap;
}
