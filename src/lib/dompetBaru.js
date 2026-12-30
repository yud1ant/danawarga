// Membuat dompet baru (saldo 0) atau mengganti namanya. Tidak menulis saldo atau transaksi.
import useAppStore from '../store/appStore';
import { sync } from './supabaseSync';

// Server dulu, baru HP. Server selalu membuat dompet dengan saldo 0; dompet yang sudah ada
// hanya berganti nama, saldonya tidak ikut dikirim.
export const simpanDompet = async (dompet = [], komunitas = '') => {
  if (!komunitas || komunitas === 'default') return { success: false };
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
