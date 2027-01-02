import { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useShallow } from 'zustand/react/shallow';
import useAppStore from '../store/appStore';
import useAuthStore from '../store/authStore';
import { findUserWarga, fmt } from '../utils';
import { laporanSaya } from '../lib/laporanSaya';
import { labelItem } from '../lib/ringkasBulan';

const TEKS = {
  menunggu: { judul: 'Bukti sudah dikirim', isi: 'Menunggu diperiksa pengurus. Tidak perlu transfer lagi untuk yang ini.', tombol: 'Lihat laporan', warna: '#1d4ed8', latar: '#eff6ff', garis: '#bfdbfe' },
  ditolak: { judul: 'Laporan ditolak pengurus', isi: '', tombol: 'Lihat laporan', warna: '#b91c1c', latar: '#fef2f2', garis: '#fecaca' },
  draf: { judul: 'Laporan belum dikirim', isi: 'Pengurus belum menerima laporan ini.', tombol: 'Lanjutkan', warna: '#92400e', latar: '#fffbeb', garis: '#fde68a' },
};

// Kabar laporan transfer warga, supaya tidak perlu masuk ke halaman bayar untuk tahu buktinya sudah sampai.
// `onLihat`: dipakai halaman Riwayat yang membuka laporannya di tempat.
export default function StatusLaporan({ onLihat }) {
  const navigate = useNavigate();
  const user = useAuthStore(s => s.user);
  const { transferReports, txns, wargaList, tenantId } = useAppStore(useShallow(s => ({ transferReports: s.transferReports, txns: s.txns, wargaList: s.wargaList, tenantId: s.activeCommunityId })));
  const daftar = useMemo(() => laporanSaya({
    transferReports, txns, wargaId: findUserWarga(user, wargaList, tenantId)?.id || user?.warga_id || user?.id,
  }), [transferReports, txns, wargaList, user, tenantId]);
  if (!daftar.length) return null;
  const { laporan, keadaan } = daftar[0];
  const t = TEKS[keadaan], isi = laporan.items.map(labelItem), lain = daftar.length - 1;
  const buka = onLihat || (() => navigate('/transaksi', { state: { openWizard: true } }));
  return (
    <div role="status" className="status-laporan" style={{ background: t.latar, border: `1px solid ${t.garis}`, borderRadius: 18, padding: '12px 14px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, fontSize: 14, fontWeight: 900, color: t.warna }}>
        <span>{t.judul}</span><span style={{ whiteSpace: 'nowrap' }}>{fmt(laporan.total)}</span>
      </div>
      <div style={{ fontSize: 13, fontWeight: 700, color: '#1e293b', lineHeight: 1.45, marginTop: 3, overflowWrap: 'anywhere' }}>
        {isi.slice(0, 2).join(', ')}{isi.length > 2 ? `, dan ${isi.length - 2} lainnya` : ''}
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 6 }}>
        <span style={{ flex: 1, minWidth: 0, fontSize: 12, color: '#475569', lineHeight: 1.45, overflowWrap: 'anywhere' }}>
          {keadaan === 'ditolak' ? `Alasan: ${laporan.catatan_admin}` : t.isi}{lain > 0 ? ` Ada ${lain} laporan lain.` : ''}
        </span>
        <button type="button" onClick={buka} style={{ minHeight: 40, padding: '0 14px', borderRadius: 12, border: 'none', background: t.warna, color: '#fff', fontSize: 13, fontWeight: 800, whiteSpace: 'nowrap', cursor: 'pointer' }}>{t.tombol}</button>
      </div>
    </div>
  );
}
