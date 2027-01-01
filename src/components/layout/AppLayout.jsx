import { useState, useEffect, lazy, Suspense } from 'react';
import { Outlet, Navigate, useNavigate, useLocation } from 'react-router-dom';
import useAuthStore from '../../store/authStore';
import KartuDataWarga from '../datawarga/KartuDataWarga';
import useAppStore from '../../store/appStore';
import useTamuStore from '../../store/tamuStore';
import { perluDicek } from '../../lib/tamu';
import { useShallow } from 'zustand/react/shallow';
import { LOGO_SRC, BRAND_NAME } from '../../constants';
import useKembaliMenutup from '../../lib/useKembaliMenutup';
// Modal (+14 form di dalamnya, ±100 KB) baru diunduh saat pertama kali ada modal
// dibuka, bukan saat aplikasi dibuka. Isi dan perilaku modal tidak berubah.
const Modal = lazy(() => import('../Modal'));
import { enablePushNotifications, getPushStatus, isPushSupported } from '../../lib/pushNotifications';
import { getEffectiveDawis, normalizeTxnMetadata, resolveImageUrl } from '../../utils';
import { showFamilyMenu } from '../../lib/familySavings';
import { platformInfo } from '../../lib/passwordAuth';
import PasswordReminderBanner from '../PasswordReminderBanner';
import IdentityBanner from '../IdentityBanner';
import IdentityGate from '../IdentityGate';
import { EVENT_DITOLAK } from '../../lib/penolakanServer';
import { fiturBelumAktif, hiddenTabIds, isSimpananSaja } from '../../lib/fiturKomunitas';
import { isMasjid, labelMasjid } from '../../lib/masjid';
import { TUTORIAL_PLAYLIST_URL } from '../../lib/tutorial';
import CatatFab from '../CatatFab';
import BalonPeran from '../BalonPeran';
import { bacaBalon, balonOtomatis, catatBalon, jenisBalon } from '../../lib/balonPeran';
import { fiturPrivat, punyaKeluarga } from '../../lib/infoPrivat';
import { isTampilDiDirektori } from '../../lib/daftarWarga';
import FiturBelumAktif from '../FiturBelumAktif';
import { lewatPenjaga } from '../../lib/penjagaPerubahan';
import { readFabPref, readPfActive } from '../../lib/keuanganPribadi';
import { getPersonalFinanceOwnerKey } from '../../lib/personalFinanceDb';

const normalizeTransferStatus = (status = '') => String(status || '').trim().toUpperCase().replace(/\s+/g, '_');
const isReportTxn = (txn, reportId) => (
  txn?.source_report_id === reportId
  || String(txn?.keterangan || '').includes(`[TR:${reportId}]`)
);
const getDawisItemOfficialKey = (item = {}) => {
  const itemType = item.itemType || 'iuran';
  const txnType = itemType === 'lain_lain' ? 'LAIN_LAIN' : 'IURAN';
  const dana = itemType === 'lain_lain' ? 'LL' : item.dana;
  const bulan = (itemType === 'iuran' || itemType === 'arisan') ? (item.bulan || '') : '';
  return `${txnType}__${item.warga_id || ''}__${dana || ''}__${bulan}__${Number(item.jumlah || 0)}`;
};
const getDawisTxnOfficialKey = (txn = {}) => (
  `${txn.jenis_txn || ''}__${txn.warga_id || ''}__${txn.dana || ''}__${txn.bulan || ''}__${Number(txn.jumlah || 0)}`
);

function AppIcon({ children, size = 18, bg = '#fff1f2', color = '#dc2626' }) {
  return (
    <span
      style={{
        width: size + 14,
        height: size + 14,
        borderRadius: 10,
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: '#ffe4e6',
        color,
        flexShrink: 0,
        border: '1px solid #fecdd3',
        boxShadow: '0 4px 10px rgba(220, 38, 38, 0.08)',
      }}
    >
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.9"
        strokeLinecap="round"
        strokeLinejoin="round"
        style={{ width: size, height: size }}
        aria-hidden="true"
      >
        {children}
      </svg>
    </span>
  );
}

// Tab definitions per role
const ICONS = {
  home: <AppIcon><path d="M3 11.5L12 4l9 7.5" /><path d="M5 10.5V20h14v-9.5" /><path d="M9 20v-5h6v5" /></AppIcon>,
  dashboard: <AppIcon><path d="M5 19V9" /><path d="M12 19V5" /><path d="M19 19v-7" /></AppIcon>,
  transaksi: <AppIcon><path d="M4 7.5A2.5 2.5 0 0 1 6.5 5H19v14H6.5A2.5 2.5 0 0 1 4 16.5z" /><path d="M19 9h-4.5a2.5 2.5 0 0 0 0 5H19" /><circle cx="14.5" cy="11.5" r=".75" fill="currentColor" stroke="none" /></AppIcon>,
  simpanPinjam: <AppIcon><ellipse cx="12" cy="7" rx="6" ry="2.5" /><path d="M6 7v6c0 1.4 2.7 2.5 6 2.5s6-1.1 6-2.5V7" /><path d="M6 11.5c0 1.4 2.7 2.5 6 2.5s6-1.1 6-2.5" /></AppIcon>,
  keluarga: <AppIcon><path d="M16.5 19a4.5 4.5 0 0 0-9 0" /><circle cx="12" cy="9" r="3" /><path d="M19 19a3.5 3.5 0 0 0-2.8-3.4" /><path d="M5 19a3.5 3.5 0 0 1 2.8-3.4" /></AppIcon>,
  arisan: <AppIcon><rect x="5" y="5" width="14" height="14" rx="3" /><circle cx="9" cy="9" r="1" fill="currentColor" stroke="none" /><circle cx="15" cy="9" r="1" fill="currentColor" stroke="none" /><circle cx="12" cy="12" r="1" fill="currentColor" stroke="none" /><circle cx="9" cy="15" r="1" fill="currentColor" stroke="none" /><circle cx="15" cy="15" r="1" fill="currentColor" stroke="none" /></AppIcon>,
  warga: <AppIcon><path d="M16.5 19a4.5 4.5 0 0 0-9 0" /><circle cx="12" cy="9" r="3" /></AppIcon>,
  tamu: <AppIcon><rect x="4" y="8" width="16" height="12" rx="2.5" /><path d="M9 8V6a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2" /><path d="M9 12v4" /><path d="M15 12v4" /></AppIcon>,
  inventaris: <AppIcon><path d="M3 7l9-4 9 4-9 4-9-4z" /><path d="M3 7v10l9 4 9-4V7" /><path d="M12 11v10" /></AppIcon>,
  nomorPenting: <AppIcon><path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7l.4 2.6a2 2 0 0 1-.6 1.8L7 9.9a16 16 0 0 0 7.1 7.1l1.8-1.9a2 2 0 0 1 1.8-.6l2.6.4a2 2 0 0 1 1.7 2z" /></AppIcon>,
  kataWarga: <AppIcon><path d="M5 6h14a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2H11l-4.5 3V17H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2z" /></AppIcon>,
  laporan: <AppIcon><path d="M8 3h6l4 4v14H8a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z" /><path d="M14 3v4h4" /></AppIcon>,
  backup: <AppIcon><path d="M12 3v11" /><path d="M8 10l4 4 4-4" /><path d="M5 18v3h14v-3" /></AppIcon>,
  shu: <AppIcon><path d="M21.21 15.89A10 10 0 1 1 8 2.83" /><path d="M22 12A10 10 0 0 0 12 2v10z" /></AppIcon>,
  settings: <AppIcon><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.6 1.6 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.6 1.6 0 0 0-1.8-.3 1.6 1.6 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.2a1.6 1.6 0 0 0-1-1.5 1.6 1.6 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.6 1.6 0 0 0 .3-1.8 1.6 1.6 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.2a1.6 1.6 0 0 0 1.5-1 1.6 1.6 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.6 1.6 0 0 0 1.8.3h.1a1.6 1.6 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.2a1.6 1.6 0 0 0 1 1.5h.1a1.6 1.6 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.6 1.6 0 0 0-.3 1.8v.1a1.6 1.6 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.2a1.6 1.6 0 0 0-1.5 1z" /></AppIcon>,
  dataWarga: <AppIcon><rect x="3" y="5" width="18" height="14" rx="2" /><circle cx="8.5" cy="11" r="2" /><path d="M5.5 16a3 3 0 0 1 6 0" /><path d="M14.5 10h4M14.5 14h4" /></AppIcon>,
  kurban: <AppIcon><path d="M7 8.5C4.5 8.5 3 7 3 4.5c1.6 1.2 3 1.5 4.6 1.5h8.8c1.6 0 3-.3 4.6-1.5 0 2.5-1.5 4-4 4" /><path d="M7 8v5.5L9 19a3.2 3.2 0 0 0 6 0l2-5.5V8" /><path d="M9.6 11.5h.01M14.4 11.5h.01" /><path d="M10 16.5h4" /></AppIcon>,
  lelang: <AppIcon><path d="M4 11v8" /><path d="M4 18h9.5a4 4 0 0 0 2.6-1L21 12.6a1.6 1.6 0 0 0-2.2-2.3L15.5 13" /><path d="M4 12h4l2.5 1.5H14a1.5 1.5 0 0 1 0 3h-3" /><path d="M12.5 9.5S9 7.4 9 5a2 2 0 0 1 3.5-1.2A2 2 0 0 1 16 5c0 2.4-3.5 4.5-3.5 4.5z" /></AppIcon>,
  rencana: <AppIcon><circle cx="12" cy="12" r="8.5" /><circle cx="12" cy="12" r="4.5" /><path d="M12 12h.01" /></AppIcon>,
  polling: <AppIcon><path d="M4 7h16v12H4z" /><path d="M8 11l2 2 4-4" /></AppIcon>,
  support: <AppIcon><path d="M5 16.5a5.5 5.5 0 0 1 11 0" /><circle cx="10" cy="8" r="2.5" /><path d="M16 11.5l1.2 1.2L20 10" /></AppIcon>,
  invite: <AppIcon><path d="M4 12v7" /><path d="M4 19h7" /><path d="M20 4l-8 8" /><path d="M15 4h5v5" /></AppIcon>,
  galeri: <AppIcon><rect x="3" y="5" width="18" height="14" rx="2" /><circle cx="8.5" cy="10" r="1.5" fill="currentColor" stroke="none" /><path d="M21 16l-5.5-5.5L8 18" /></AppIcon>,
  kearsipan: <AppIcon><path d="M4 6.5A2.5 2.5 0 0 1 6.5 4H10l2 2h5.5A2.5 2.5 0 0 1 20 8.5V18a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2z" /><path d="M8 12h8" /><path d="M8 16h5" /></AppIcon>,
  donasi: <AppIcon><path d="M12 20s-6.5-4.2-8.5-8.1C1.8 8.7 3.7 5 7.3 5c2 0 3.1 1.1 4.7 3 1.6-1.9 2.7-3 4.7-3 3.6 0 5.5 3.7 3.8 6.9C18.5 15.8 12 20 12 20z" /></AppIcon>,
  saweran: <AppIcon><path d="M12 11.5S8.5 9.3 8.5 6.8A1.9 1.9 0 0 1 12 5.7a1.9 1.9 0 0 1 3.5 1.1c0 2.5-3.5 4.7-3.5 4.7z" /><path d="M3 14v6" /><path d="M3 19.5h9.5a4 4 0 0 0 2.5-.9l5.5-4.3a1.5 1.5 0 0 0-1.9-2.3L15 14.5" /><path d="M3 14.5h3.5l2 1H13a1.4 1.4 0 0 1 0 2.8h-3" /></AppIcon>,
  tunggakan: <AppIcon><path d="M12 9v4" /><path d="M12 17h.01" /><path d="M10.3 3.8L2.6 18a2 2 0 0 0 1.8 3h15.2a2 2 0 0 0 1.8-3L13.7 3.8a2 2 0 0 0-3.4 0z" /></AppIcon>,
  profil: <AppIcon><circle cx="12" cy="8" r="3.2" /><path d="M6 20a6 6 0 0 1 12 0" /></AppIcon>,
  tutorial: <AppIcon><rect x="3" y="5" width="18" height="14" rx="3" /><path d="M10 9.2v5.6l4.8-2.8z" fill="currentColor" /></AppIcon>,
  faq: <AppIcon><path d="M9.5 9a2.5 2.5 0 1 1 4.3 1.7c-.9.8-1.8 1.4-1.8 2.8" /><path d="M12 17h.01" /><circle cx="12" cy="12" r="9" /></AppIcon>,
  broadcast: <AppIcon><path d="M4 11v2a2 2 0 0 0 2 2h2l5 4V5L8 9H6a2 2 0 0 0-2 2z" /><path d="M16 9.5a3 3 0 0 1 0 5" /><path d="M18.5 7a6 6 0 0 1 0 10" /></AppIcon>,
  iuran: <AppIcon><path d="M9 7h10M9 12h10M9 17h10" /><path d="M4.5 7l1.5 1.5L8 6.5" /><path d="M4.5 12l1.5 1.5L8 11.5" /><path d="M4.5 17l1.5 1.5L8 16.5" /></AppIcon>,
  keuanganPribadi: <AppIcon><rect x="4" y="5" width="16" height="14" rx="3" /><path d="M8 9h8" /><path d="M8 13h4" /><path d="M16 13h.01" /><path d="M16 16h.01" /><path d="M12 16h.01" /><path d="M8 16h.01" /></AppIcon>,
  syarat: <AppIcon><path d="M8 3h6l4 4v14H8a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z" /><path d="M14 3v4h4" /><path d="M9 12h6" /><path d="M9 16h5" /></AppIcon>
};

const TERMS_TAB = {
  id: 'syarat_ketentuan',
  icon: <img src={LOGO_SRC} alt="" style={{ width: 28, height: 28, objectFit: 'contain', borderRadius: 6 }} />,
  label: 'Penting',
  path: '/syarat-ketentuan',
};

// Membuka YouTube di tab/aplikasi lain, bukan halaman di dalam DANAWARGA.
const TUTORIAL_TAB = { id: 'tutorial', icon: ICONS.tutorial, label: 'Tutorial', path: '/tutorial', url: TUTORIAL_PLAYLIST_URL };

// Khusus komunitas Masjid; di komunitas lain disembunyikan oleh hiddenTabIds.
const RENCANA_TAB = { id: 'rencana', icon: ICONS.rencana, label: 'Rencana', path: '/rencana-keuangan' };
const LELANG_TAB = { id: 'lelang', icon: ICONS.lelang, label: 'Lelang', path: '/lelang' };
const KURBAN_TAB = { id: 'kurban', icon: ICONS.kurban, label: 'Kurban', path: '/kurban' };
// Saweran (SQL 72): semua jenis komunitas, semua anggota.
const SAWERAN_TAB = { id: 'saweran', icon: ICONS.saweran, label: 'Saweran', path: '/saweran' };
// Di RT/RW langsung tampil untuk admin; yang lain sesudah diatur (SQL 58, lihat tampilDataWarga).
const DATA_WARGA_TAB = { id: 'data_warga', icon: ICONS.dataWarga, label: 'Data Warga', path: '/data-warga' };
// Menu fitur Surat Warga.
const SURAT_TAB = { id: 'surat', icon: ICONS.syarat, label: 'Surat', path: '/surat' };

const ADMIN_TABS = [
  { id: 'home', icon: ICONS.home, label: 'Home', path: '/home' },
  { id: 'dashboard', icon: ICONS.dashboard, label: 'Dashboard', path: '/dashboard' },
  { id: 'transaksi', icon: ICONS.transaksi, label: 'Transaksi', path: '/transaksi' },
  { id: 'simpan_pinjam', icon: ICONS.simpanPinjam, label: 'SIMPIN', path: '/simpan-pinjam' },
  { id: 'keluarga', icon: ICONS.keluarga, label: 'Keluargaku', path: '/keluarga' },
  { id: 'keuangan_pribadi', icon: ICONS.keuanganPribadi, label: 'Danaku', path: '/keuangan-pribadi' },
  { id: 'arisan', icon: ICONS.arisan, label: 'Arisan', path: '/arisan' },
  { id: 'warga', icon: ICONS.warga, label: 'Warga', path: '/warga' },
  DATA_WARGA_TAB,
  SURAT_TAB,
  { id: 'tamu', icon: ICONS.tamu, label: 'Tamu', path: '/tamu' },
  { id: 'tunggakan', icon: ICONS.tunggakan, label: 'Tunggakan', path: '/tunggakan' },
  { id: 'broadcast', icon: ICONS.broadcast, label: 'Broadcast', path: '/broadcast' },
  { id: 'inventaris', icon: ICONS.inventaris, label: 'Inventaris', path: '/inventaris' },
  { id: 'nomor_penting', icon: ICONS.nomorPenting, label: 'No Penting', path: '/nomor-penting' },
  { id: 'kata_warga', icon: ICONS.kataWarga, label: 'Kata Warga', path: '/kata-warga' },
  { id: 'laporan', icon: ICONS.laporan, label: 'Laporan', path: '/laporan' },
  RENCANA_TAB,
  LELANG_TAB,
  KURBAN_TAB,
  SAWERAN_TAB,
  { id: 'backup', icon: ICONS.backup, label: 'Backup', path: '/backup' },
  { id: 'shu', icon: ICONS.shu, label: 'Bagi Hasil', path: '/shu' },
  { id: 'settings', icon: ICONS.settings, label: 'Setting', path: '/settings' },
  { id: 'polling', icon: ICONS.polling, label: 'Polling', path: '/polling' },
  { id: 'support', icon: ICONS.support, label: 'Support', path: '/donasi' },
  { id: 'invite', icon: ICONS.invite, label: 'Undang Warga', path: '/invite' },
  { id: 'profil', icon: ICONS.profil, label: 'Profil', path: '/profil' },
  { id: 'kearsipan', icon: ICONS.kearsipan, label: 'Kearsipan', path: '/kearsipan' },
  TERMS_TAB,
  TUTORIAL_TAB,
];
const BENDAHARA_TABS = [
  { id: 'home', icon: ICONS.home, label: 'Home', path: '/home' },
  { id: 'dashboard', icon: ICONS.dashboard, label: 'Dashboard', path: '/dashboard' },
  { id: 'transaksi', icon: ICONS.transaksi, label: 'Transaksi', path: '/transaksi' },
  { id: 'simpan_pinjam', icon: ICONS.simpanPinjam, label: 'SIMPIN', path: '/simpan-pinjam' },
  { id: 'keluarga', icon: ICONS.keluarga, label: 'Keluargaku', path: '/keluarga' },
  { id: 'keuangan_pribadi', icon: ICONS.keuanganPribadi, label: 'Danaku', path: '/keuangan-pribadi' },
  { id: 'arisan', icon: ICONS.arisan, label: 'Arisan', path: '/arisan' },
  { id: 'laporan', icon: ICONS.laporan, label: 'Laporan', path: '/laporan' },
  RENCANA_TAB,
  LELANG_TAB,
  KURBAN_TAB,
  SAWERAN_TAB,
  DATA_WARGA_TAB,
  SURAT_TAB,
  { id: 'backup', icon: ICONS.backup, label: 'Backup', path: '/backup' },
  { id: 'shu', icon: ICONS.shu, label: 'Bagi Hasil', path: '/shu' },
  { id: 'tunggakan', icon: ICONS.tunggakan, label: 'Tunggakan', path: '/tunggakan' },
  { id: 'broadcast', icon: ICONS.broadcast, label: 'Broadcast', path: '/broadcast' },
  { id: 'donasi_warga', icon: ICONS.donasi, label: 'Donasi', path: '/donasi-warga' },
  { id: 'inventaris', icon: ICONS.inventaris, label: 'Inventaris', path: '/inventaris' },
  { id: 'nomor_penting', icon: ICONS.nomorPenting, label: 'No Penting', path: '/nomor-penting' },
  { id: 'kata_warga', icon: ICONS.kataWarga, label: 'Kata Warga', path: '/kata-warga' },
  { id: 'polling', icon: ICONS.polling, label: 'Polling', path: '/polling' },
  { id: 'faq', icon: ICONS.faq, label: 'FAQ', path: '/faq' },
  { id: 'support', icon: ICONS.support, label: 'Support', path: '/donasi' },
  { id: 'profil', icon: ICONS.profil, label: 'Profil', path: '/profil' },
  { id: 'kearsipan', icon: ICONS.kearsipan, label: 'Kearsipan', path: '/kearsipan' },
  TERMS_TAB,
  TUTORIAL_TAB,
];

const KOORDINATOR_TABS = [
  { id: 'home', icon: ICONS.home, label: 'Home', path: '/home' },
  { id: 'dashboard', icon: ICONS.dashboard, label: 'Dashboard', path: '/dashboard' },
  { id: 'transaksi', icon: ICONS.transaksi, label: 'Transaksi', path: '/transaksi' },
  { id: 'simpan_pinjam', icon: ICONS.simpanPinjam, label: 'SIMPIN', path: '/simpan-pinjam' },
  { id: 'keluarga', icon: ICONS.keluarga, label: 'Keluargaku', path: '/keluarga' },
  { id: 'keuangan_pribadi', icon: ICONS.keuanganPribadi, label: 'Danaku', path: '/keuangan-pribadi' },
  { id: 'arisan', icon: ICONS.arisan, label: 'Arisan', path: '/arisan' },
  { id: 'warga', icon: ICONS.warga, label: 'Warga', path: '/warga' },
  { id: 'tamu', icon: ICONS.tamu, label: 'Tamu', path: '/tamu' },
  { id: 'tunggakan', icon: ICONS.tunggakan, label: 'Tunggakan', path: '/tunggakan' },
  { id: 'laporan', icon: ICONS.laporan, label: 'Laporan', path: '/laporan' },
  RENCANA_TAB,
  LELANG_TAB,
  KURBAN_TAB,
  SAWERAN_TAB,
  DATA_WARGA_TAB,
  SURAT_TAB,
  { id: 'donasi_warga', icon: ICONS.donasi, label: 'Donasi', path: '/donasi-warga' },
  { id: 'inventaris', icon: ICONS.inventaris, label: 'Inventaris', path: '/inventaris' },
  { id: 'nomor_penting', icon: ICONS.nomorPenting, label: 'No Penting', path: '/nomor-penting' },
  { id: 'kata_warga', icon: ICONS.kataWarga, label: 'Kata Warga', path: '/kata-warga' },
  { id: 'polling', icon: ICONS.polling, label: 'Polling', path: '/polling' },
  { id: 'support', icon: ICONS.support, label: 'Support', path: '/donasi' },
  { id: 'profil', icon: ICONS.profil, label: 'Profil', path: '/profil' },
  { id: 'kearsipan', icon: ICONS.kearsipan, label: 'Kearsipan', path: '/kearsipan' },
  TERMS_TAB,
  TUTORIAL_TAB,
];

const WARGA_TABS = [
  { id: 'home', icon: ICONS.home, label: 'Home', path: '/home' },
  { id: 'laporan_rt', icon: ICONS.dashboard, label: 'Dashboard', path: '/laporan-rt' },
  { id: 'iuran', icon: ICONS.iuran, label: 'Iuran', path: '/iuran' },
  { id: 'simpan_pinjam', icon: ICONS.simpanPinjam, label: 'SIMPIN', path: '/simpan-pinjam' },
  { id: 'transaksi', icon: ICONS.transaksi, label: 'Transaksi', path: '/transaksi' },
  { id: 'keluarga', icon: ICONS.keluarga, label: 'Keluargaku', path: '/keluarga' },
  { id: 'keuangan_pribadi', icon: ICONS.keuanganPribadi, label: 'Danaku', path: '/keuangan-pribadi' },
  { id: 'shu', icon: ICONS.shu, label: 'Bagi Hasil', path: '/shu' },
  { id: 'inventaris', icon: ICONS.inventaris, label: 'Inventaris', path: '/inventaris' },
  { id: 'arisan', icon: ICONS.arisan, label: 'Arisan', path: '/arisan' },
  { id: 'kearsipan', icon: ICONS.kearsipan, label: 'Kearsipan', path: '/kearsipan' },
  { id: 'laporan', icon: ICONS.laporan, label: 'Laporan', path: '/laporan' },
  RENCANA_TAB,
  LELANG_TAB,
  KURBAN_TAB,
  SAWERAN_TAB,
  DATA_WARGA_TAB,
  SURAT_TAB,
  { id: 'donasi_warga', icon: ICONS.donasi, label: 'Donasi', path: '/donasi-warga' },
  { id: 'direktori', icon: ICONS.warga, label: 'Warga', path: '/direktori' },
  { id: 'tamu', icon: ICONS.tamu, label: 'Tamu', path: '/tamu' },
  { id: 'kata_warga', icon: ICONS.kataWarga, label: 'Kata Warga', path: '/kata-warga' },
  { id: 'nomor_penting', icon: ICONS.nomorPenting, label: 'No Penting', path: '/nomor-penting' },
  { id: 'polling', icon: ICONS.polling, label: 'Polling', path: '/polling' },
  { id: 'faq', icon: ICONS.faq, label: 'FAQ', path: '/faq' },
  { id: 'invite', icon: ICONS.invite, label: 'Undang Warga', path: '/invite' },
  { id: 'profil', icon: ICONS.profil, label: 'Profil', path: '/profil' },
  { id: 'support', icon: ICONS.support, label: 'Support', path: '/donasi' },
  TERMS_TAB,
  TUTORIAL_TAB,
];

const PENABUNG_TABS = [
  { id: 'home', icon: ICONS.home, label: 'Home', path: '/home' },
  { id: 'simpanan', icon: ICONS.simpanPinjam, label: 'Simpanan', path: '/simpanan' },
  { id: 'transaksi', icon: ICONS.transaksi, label: 'Transaksi', path: '/transaksi' },
  { id: 'arisan', icon: ICONS.arisan, label: 'Arisan', path: '/arisan' },
  { id: 'keluarga', icon: ICONS.keluarga, label: 'Keluargaku', path: '/keluarga' },
  { id: 'keuangan_pribadi', icon: ICONS.keuanganPribadi, label: 'Danaku', path: '/keuangan-pribadi' },
  LELANG_TAB,
  KURBAN_TAB,
  SAWERAN_TAB,
  DATA_WARGA_TAB,
  SURAT_TAB,
  { id: 'donasi_warga', icon: ICONS.donasi, label: 'Donasi', path: '/donasi-warga' },
  { id: 'inventaris', icon: ICONS.inventaris, label: 'Inventaris', path: '/inventaris' },
  { id: 'direktori', icon: ICONS.warga, label: 'Warga', path: '/direktori' },
  { id: 'nomor_penting', icon: ICONS.nomorPenting, label: 'No Penting', path: '/nomor-penting' },
  { id: 'kata_warga', icon: ICONS.kataWarga, label: 'Kata Warga', path: '/kata-warga' },
  { id: 'profil', icon: ICONS.profil, label: 'Profil', path: '/profil' },
  { id: 'polling', icon: ICONS.polling, label: 'Polling', path: '/polling' },
  { id: 'faq', icon: ICONS.faq, label: 'FAQ', path: '/faq' },
  { id: 'support', icon: ICONS.support, label: 'Support', path: '/donasi' },
  { id: 'invite', icon: ICONS.invite, label: 'Undang Warga', path: '/invite' },
  { id: 'kearsipan', icon: ICONS.kearsipan, label: 'Kearsipan', path: '/kearsipan' },
  TERMS_TAB,
  TUTORIAL_TAB,
];

const PENABUNG_EXTERNAL_TABS = [
  { id: 'home', icon: ICONS.home, label: 'Home', path: '/home' },
  { id: 'simpanan', icon: ICONS.simpanPinjam, label: 'Simpanan', path: '/simpanan' },
  { id: 'transaksi', icon: ICONS.transaksi, label: 'Transaksi', path: '/transaksi' },
  { id: 'keuangan_pribadi', icon: ICONS.keuanganPribadi, label: 'Danaku', path: '/keuangan-pribadi' },
  LELANG_TAB,
  KURBAN_TAB,
  SAWERAN_TAB,
  { id: 'donasi_warga', icon: ICONS.donasi, label: 'Donasi', path: '/donasi-warga' },
  { id: 'direktori', icon: ICONS.warga, label: 'Warga', path: '/direktori' },
  { id: 'nomor_penting', icon: ICONS.nomorPenting, label: 'No Penting', path: '/nomor-penting' },
  { id: 'profil', icon: ICONS.profil, label: 'Profil', path: '/profil' },
  { id: 'faq', icon: ICONS.faq, label: 'FAQ', path: '/faq' },
  { id: 'support', icon: ICONS.support, label: 'Support', path: '/donasi' },
  TERMS_TAB,
  TUTORIAL_TAB,
];

const EXTERNAL_INTERNAL_ONLY_PATHS = [
  '/arisan',
  '/keluarga',
  '/inventaris',
  '/kata-warga',
  '/polling',
  '/kearsipan',
  '/invite',
];

function ExternalInternalOnlyNotice({ activeLabel }) {
  return (
    <div className="card" style={{ padding: 28, textAlign: 'center', maxWidth: 520, margin: '24px auto' }}>
      <div style={{ fontSize: 44, marginBottom: 14 }}>🔒</div>
      <h2 style={{ fontSize: 20, fontWeight: 900, color: '#0f172a', margin: '0 0 10px' }}>
        Akses Terbatas
      </h2>
      <p style={{ fontSize: 14, color: '#64748b', lineHeight: 1.6, margin: 0 }}>
        Menu {activeLabel || 'ini'} tidak tersedia untuk role Penabung. Anda tetap bisa melihat simpanan, transaksi, direktori, nomor penting, donasi, dan profil.
      </p>
    </div>
  );
}

const SUPER_ADMIN_HP = '08123456789';

export default function AppLayout() {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, roles, logout, security } = useAuthStore();
  // Selector: layout hanya digambar ulang kalau salah satu nilai di bawah berubah
  // (dulu: setiap perubahan apa pun di store).
  const {
    settings, loans, withdrawals, transferReports, dawisCollections, arisans, txns,
    modal, closeModal, toast, wargaList, familyGroups, broadcasts, broadcastDismissals,
    activeCommunityId, communities, dismissBroadcastForUser, kataWarga, kataSaya
  } = useAppStore(useShallow(s => ({
    settings: s.settings,
    loans: s.loans,
    withdrawals: s.withdrawals,
    transferReports: s.transferReports,
    dawisCollections: s.dawisCollections,
    arisans: s.arisans,
    txns: s.txns,
    modal: s.modal,
    closeModal: s.closeModal,
    toast: s.toast,
    wargaList: s.wargaList,
    familyGroups: s.familyGroups,
    broadcasts: s.broadcasts,
    broadcastDismissals: s.broadcastDismissals,
    activeCommunityId: s.activeCommunityId,
    communities: s.communities,
    dismissBroadcastForUser: s.dismissBroadcastForUser,
    kataWarga: s.kataWarga,
    kataSaya: s.kataSaya,
  })));

  // Unduh kode Modal di latar belakang setelah aplikasi tenang, supaya modal
  // pertama tetap terbuka cepat tanpa membebani saat aplikasi dibuka.
  useEffect(() => {
    const timer = setTimeout(() => { import('../Modal').catch(() => {}); }, 4000);
    return () => clearTimeout(timer);
  }, []);

  // Halaman dibuka tanpa memilih komunitas di Hub (mis. tombol kembali): muat datanya sekarang.
  const menungguDipilih = useAppStore(s => s.menungguDipilih);
  useEffect(() => {
    if (menungguDipilih && activeCommunityId) useAppStore.getState().setActiveCommunityId(activeCommunityId);
  }, [menungguDipilih, activeCommunityId]);

  const activeComm = communities?.find(c => c.id === activeCommunityId) || (communities ? communities[0] : null);

  const [activeMode, setActiveMode] = useState(null);
  const [showMore, setShowMore] = useState(false);
  const [balonManual, setBalonManual] = useState(''); // dibuka lewat "?": hanya berlaku di mode dan halaman itu
  const [, setBalonVersi] = useState(0); // digambar ulang setelah balon dicatat sudah dilihat
  const [infoFitur, setInfoFitur] = useState(null); // menu fitur belum aktif yang ditekan warga
  useKembaliMenutup(showMore, () => setShowMore(false));
  const [pushStatus, setPushStatus] = useState('checking');
  const [pushBusy, setPushBusy] = useState(false);
  // Info platform dari server: saklar pengingat password + pengumuman global superadmin.
  const [platform, setPlatform] = useState(null);
  useEffect(() => {
    let cancelled = false;
    platformInfo().then(result => {
      if (!cancelled && result?.ok) setPlatform(result);
    });
    return () => { cancelled = true; };
  }, []);

  // Banner kartu identitas (Fase B Tahap 1); saat tampil, pengingat password ditahan dulu.
  const [identityBannerVisible, setIdentityBannerVisible] = useState(false);
  const [identityGateVisible, setIdentityGateVisible] = useState(false);

  // Simpanan ditolak server (kunci tabel uang, SQL 46): beri tahu sekali, lalu muat ulang data
  // supaya yang belum tersimpan tidak terlihat seolah-olah sudah masuk.
  useEffect(() => {
    let timer = null;
    const ditolak = (event) => {
      if (timer) return;
      timer = window.setTimeout(() => {
        timer = null;
        alert(event.detail?.pesan || 'Belum tersimpan: ditolak server.');
        Promise.resolve(useAppStore.getState().refreshCommunityFromCloud?.()).catch(() => {});
      }, 600);
    };
    window.addEventListener(EVENT_DITOLAK, ditolak);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener(EVENT_DITOLAK, ditolak);
    };
  }, []);

  const [dismissedBcs, setDismissedBcs] = useState(() => {
    try {
      const saved = localStorage.getItem('dw_dismissed_broadcasts');
      return (saved && saved !== 'undefined') ? JSON.parse(saved) : [];
    } catch { return []; }
  });

  // â”€â”€ Determine roles â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  const currentUserWarga = (wargaList || []).find(w => {
    if (!w) return false;
    const sameTenant = !activeCommunityId || !w.tenant_id || w.tenant_id === activeCommunityId;
    if (!sameTenant) return false;
    return (
      (user?.warga_id && w.id === user.warga_id) ||
      (user?.id && w.id === user.id) ||
      (user?.account_id && w.account_id === user.account_id) ||
      (user?.hp && w.hp === user.hp)
    );
  });
  const sessionRoles = Array.isArray(roles) && roles.length ? roles : (user?.roles || [user?.role || 'warga']);
  const latestRoles = Array.isArray(currentUserWarga?.roles) && currentUserWarga.roles.length
    ? currentUserWarga.roles
    : sessionRoles;
  const userRoles = [...new Set(latestRoles.filter(Boolean))];
  const effectiveDawis = currentUserWarga
    ? getEffectiveDawis(currentUserWarga, familyGroups, wargaList)
    : (user?.dawis || '');
  const effectiveUser = currentUserWarga
    ? {
        ...user,
        ...currentUserWarga,
        dawis: effectiveDawis,
        account_id: user?.account_id || currentUserWarga.account_id,
        membership_id: user?.membership_id,
        roles: userRoles,
        role: userRoles[0] || user?.role || 'warga',
      }
    : { ...user, dawis: effectiveDawis, roles: userRoles, role: userRoles[0] || user?.role || 'warga' };
  const isAdmin = userRoles.includes('admin');
  const isBendahara = userRoles.includes('bendahara');
  const isKoordinator = userRoles.includes('koordinator') || userRoles.includes('kolektor');
  const isWarga = userRoles.includes('warga');
  const isPenabung = userRoles.includes('penabung');
  const isExternalPenabung = isPenabung && !isWarga;
  const isFotografer = userRoles.includes('fotografer');

  // Ucapan ulang tahun otomatis dihapus (Fase B Tahap 2.0, keputusan bos 19 Des):
  // dulu dibuat & disimpan ke tabel broadcasts dari HP peran apa pun.

  useEffect(() => {
    let cancelled = false;
    getPushStatus()
      .then(status => {
        if (cancelled) return;
        setPushStatus(status);
        if (status === 'enabled' && activeCommunityId && user?.id) {
          enablePushNotifications({
            tenantId: activeCommunityId,
            user: effectiveUser,
            role: userRoles[0] || 'warga',
          }).catch(err => console.warn('[Push] Failed to refresh subscription:', err));
        }
      })
      .catch(() => { if (!cancelled) setPushStatus('unsupported'); });
    return () => { cancelled = true; };
  }, [user?.id, activeCommunityId, userRoles[0]]);
  
  // Tamu menginap: pengurus perlu tahu ada laporan baru (termasuk yang diisi tamu lewat link).
  const pantauTamu = settings?.tamu_aktif === true && (isAdmin || isKoordinator);
  const akunTamu = user?.account_id || user?.id;
  const tamuDaftar = useTamuStore(s => (s.kunci === `${activeCommunityId}|${akunTamu}` ? s.daftar : null));
  const tamuHariIni = useTamuStore(s => s.hariIni);
  useEffect(() => {
    if (!pantauTamu) return undefined;
    let terakhir = 0;
    const muat = () => {
      if (document.visibilityState !== 'visible' || Date.now() - terakhir < 60000) return;
      terakhir = Date.now();
      useTamuStore.getState().muat(activeCommunityId, akunTamu);
    };
    muat();
    document.addEventListener('visibilitychange', muat);
    return () => document.removeEventListener('visibilitychange', muat);
  }, [pantauTamu, activeCommunityId, akunTamu]);
  // Lencana angka Surat Warga.
  const [suratLencana, setSuratLencana] = useState(null);
  const pantauSurat = settings?.surat_aktif != null && settings?.tenant_id === activeCommunityId;
  useEffect(() => {
    if (!pantauSurat) return undefined;
    let batal = false, terakhir = 0;
    const muat = async paksa => {
      if (document.visibilityState !== 'visible' || (!paksa && Date.now() - terakhir < 60000)) return;
      terakhir = Date.now();
      const [{ lencanaSurat }, { hitungLencana }] = await Promise.all([import('../../lib/surat/suratRpc'), import('../../lib/surat/lencana')]);
      const h = await lencanaSurat(activeCommunityId);
      if (!batal) setSuratLencana(h.ok ? { ...hitungLencana(activeCommunityId, h), kunci: `${activeCommunityId}|${akunTamu}` } : null);
    };
    const diam = () => muat(false), segar = () => muat(true);
    segar();
    document.addEventListener('visibilitychange', diam);
    window.addEventListener('dw-surat-lencana', segar);
    return () => { batal = true; document.removeEventListener('visibilitychange', diam); window.removeEventListener('dw-surat-lencana', segar); };
  }, [pantauSurat, activeCommunityId, akunTamu]);
  const hitungSurat = mode => {
    if (!pantauSurat || suratLencana?.kunci !== `${activeCommunityId}|${akunTamu}`) return 0;
    if (mode === 'admin') return suratLencana.periksa;
    return suratLencana.saya + (isAdmin ? 0 : suratLencana.periksa); // sekretaris surat bukan admin
  };

  const tamuPerluDicek = pantauTamu ? (tamuDaftar || []).filter(t => t.hak !== 'tuan' && perluDicek(t, tamuHariIni)).length : 0;

  const sebutan = settings?.sebutan_anggota || 'Warga';
  const sebutanKoor = settings?.sebutan_koordinator || 'Koordinator';

  // â”€â”€ Available modes â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  const availableModes = [];
  if (isAdmin) availableModes.push({ id: 'admin', label: `${'\u{1F511}'} Admin`, tabs: ADMIN_TABS });
  if (isBendahara) availableModes.push({ id: 'bendahara', label: `${'\u{1F4B0}'} Bendahara`, tabs: BENDAHARA_TABS });
  if (isKoordinator) availableModes.push({ id: 'koordinator', label: `${'\u{1F3D8}\uFE0F'} ${sebutanKoor}`, tabs: KOORDINATOR_TABS });
  if (isWarga) availableModes.push({ id: 'warga', label: `${'\u{1F3E1}'} ${sebutan}`, tabs: WARGA_TABS });
  if (isPenabung && !isWarga) {
    availableModes.push({
      id: 'penabung',
      label: `${'\u{1F3E6}'} Penabung`,
      tabs: PENABUNG_EXTERNAL_TABS,
    });
  }

  const defaultMode = availableModes[0]?.id || 'warga';
  const effectiveMode = activeMode && availableModes.find(m => m.id === activeMode) ? activeMode : defaultMode;
  const danakuOwnerKey = getPersonalFinanceOwnerKey(user || {});
  const showDanakuFab = effectiveMode === 'warga' && location.pathname === '/home'
    && !identityGateVisible && readFabPref(danakuOwnerKey);
  const currentModeObj = availableModes.find(m => m.id === effectiveMode) || availableModes[0];
  let tabs = [...(currentModeObj?.tabs || WARGA_TABS)];
  // Menu Keluargaku hanya untuk komunitas yang punya data keluarga (ANALISIS-MODE-KELUARGA).
  if (!showFamilyMenu(settings, familyGroups)) tabs = tabs.filter(t => t.id !== 'keluarga');
  // Menu fitur yang dimatikan ikut hilang (iuran, simpan pinjam, arisan).
  const hiddenFeatureTabs = hiddenTabIds(settings, effectiveMode === 'admin');
  // Mode warga: fitur yang belum dinyalakan tetap terlihat redup di urutan terakhir, supaya warga tahu
  // layanannya ada. Menunggu pengaturan dari server supaya fitur yang aktif tidak sekejap tampak mati.
  const belumAktif = effectiveMode === 'warga' && settings?.tenant_id === activeCommunityId ? fiturBelumAktif(settings) : {};
  const tabsBelumAktif = tabs.filter(t => belumAktif[t.id]).map(t => ({ ...t, belumAktif: belumAktif[t.id] }));
  tabs = tabs.filter(t => !hiddenFeatureTabs.has(t.id) && !belumAktif[t.id]);
  // Menu Support belum dibuka; disembunyikan daripada tampil redup tanpa penjelasan.
  tabs = tabs.filter(t => t.id !== 'support');
  // Komunitas simpanan saja (SQL 38): menu SIMPIN berganti nama SIMPAN.
  if (isSimpananSaja(settings)) tabs = tabs.map(t => (t.id === 'simpan_pinjam' ? { ...t, label: 'SIMPAN' } : t));
  tabs = [...tabs, ...tabsBelumAktif];
  if (isMasjid(settings)) tabs = tabs.map(t => ({ ...t, label: labelMasjid(t.label, settings) }));
  // Laporan warga aktif lagi setelah redesign 4 jenis laporan (21 Des 2026).
  const isWargaLaporanDisabled = () => false;
  const showLaporanRedesignToast = () => {
    useAppStore.getState().setToast('Menu Laporan untuk warga sedang didesain ulang.', 'info');
  };

  // Super admin shortcut removed as per user preference (keep SA separate in its own portal)


  // â”€â”€ Badge counts â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  const pendingLoans = (loans || []).filter(l => l.status === 'PENDING').length;
  const pendingBendahara = (loans || []).filter(l => l.status === 'MENUNGGU_BENDAHARA').length;
  const pendingLoanForBendahara = settings?.approval_2tahap ? pendingBendahara : pendingLoans;
  const hasProcessedTransferReport = (report) => (txns || []).some(txn => isReportTxn(txn, report.id));
  const pendingWithdrawalForRole = (withdrawals || []).filter(w => {
    if (effectiveMode === 'bendahara') return w.status === 'PENDING' || w.status === 'DISETUJUI';
    if (effectiveMode === 'admin') return w.status === 'PENDING';
    return false;
  }).length;
  const pendingTransfer = pendingWithdrawalForRole
    + (transferReports || []).filter(r => normalizeTransferStatus(r.status) === 'MENUNGGU_KONFIRMASI' && !hasProcessedTransferReport(r)).length;
  const dawisOfficialIndex = (() => {
    const keys = new Set();
    const itemIds = new Set();
    (txns || []).forEach(txn => {
      const audit = normalizeTxnMetadata(txn.metadata).dawisCollection || null;
      if (!audit) return;
      keys.add(getDawisTxnOfficialKey(txn));
      if (audit.itemId) itemIds.add(audit.itemId);
    });
    return { keys, itemIds };
  })();
  const isDawisBatchOfficiallyRecorded = (batch = {}) => {
    const items = Array.isArray(batch.items) ? batch.items : [];
    if (!items.length) return false;
    return items.every(item => (
      (item.id && dawisOfficialIndex.itemIds.has(item.id))
      || dawisOfficialIndex.keys.has(getDawisItemOfficialKey(item))
    ));
  };
  const pendingDawisCollections = (dawisCollections || []).filter(batch => (
    batch.status === 'submitted' && !isDawisBatchOfficiallyRecorded(batch)
  )).length;
  const unreadRejectedDawisCollections = (dawisCollections || []).filter(batch => (
    batch.status === 'rejected'
    && !batch.coordinatorReadAt
    && (!effectiveUser?.dawis || batch.dawis === effectiveUser.dawis)
  )).length;
  const pendingWarga = (wargaList || []).filter(w => w.status === 'pending_join' && (w.roles || ['warga']).includes('warga')).length;
  const pendingPenabung = (wargaList || []).filter(w => w.status === 'pending' && (w.roles || []).includes('penabung')).length;
  
  const realWargaId = currentUserWarga?.id || effectiveUser?.warga_id || effectiveUser?.id;
  const broadcastViewerKey = effectiveUser?.account_id || realWargaId || effectiveUser?.hp || '';
  const lastReadKwKey = `lastRead_kataWarga_${realWargaId}`;
  const lastReadKwTime = localStorage.getItem(lastReadKwKey) || '2000-01-01T00:00:00.000Z';
  // Pesan sendiri tidak dihitung; di halaman obrolan angkanya tidak perlu tampil.
  const unreadKataWarga = location.pathname === '/kata-warga' ? 0
    : (kataWarga || []).filter(msg => msg.timestamp > lastReadKwTime && msg.senderId !== realWargaId).length;
  const kataSayaItems = kataSaya || [];
  const canManageKataSaya = isAdmin || isBendahara || isKoordinator;
  const unreadKataSaya = canManageKataSaya
    ? kataSayaItems.filter(item => !item._status && !item.read_by_admin_at).length
    : kataSayaItems.filter(item =>
        (item.senderId === realWargaId || item.warga_id === realWargaId || item.user_id === realWargaId) &&
        item.admin_reply &&
        !item.reply_read_by_user_at
      ).length;

  const pendingInvites = (arisans || []).filter(a => (a.participants || []).some(p => p.warga_id === realWargaId && p.status === 'INVITED')).length;
  const unreadReports = (transferReports || []).filter(r => r.warga_id === realWargaId && normalizeTransferStatus(r.status) !== 'MENUNGGU_KONFIRMASI' && r.read === false).length;
  const matchesBroadcastTarget = (bc) => {
    if (!bc || !bc.id) return false;
    if (bc.target === 'admin_only' && !isAdmin) return false;
    if (bc.target === 'warga_only' && !(isWarga || isPenabung)) return false;
    if (bc.target === 'bendahara_only' && !isBendahara) return false;
    if (bc.target === 'koordinator_only' && !isKoordinator) return false;
    if (bc.target === 'user_ids') {
      const targetIds = Array.isArray(bc.target_user_ids) ? bc.target_user_ids : [];
      return targetIds.includes(realWargaId);
    }
    return true;
  };
  // Pengumuman global (dari superadmin) tampil dulu, lalu pengumuman komunitas.
  const globalAnnouncements = Array.isArray(platform?.pengumuman) ? platform.pengumuman : [];
  const visibleBroadcasts = [...globalAnnouncements, ...(broadcasts || [])].filter(bc => {
    const dismissedLocally = Array.isArray(dismissedBcs) && dismissedBcs.includes(bc?.id);
    const dismissedInCloud = (broadcastDismissals || []).some(item => (
      item?.tenant_id === activeCommunityId
      && item?.broadcast_id === bc?.id
      && item?.user_key === broadcastViewerKey
    ));
    if (dismissedLocally || dismissedInCloud) return false;
    return matchesBroadcastTarget(bc);
  });
  const unreadIuranReminders = visibleBroadcasts.filter(bc => bc.target === 'user_ids' && bc.tipe === 'warning').length;

  // â”€â”€ Current path â†’ active tab â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  // /pinjaman dan /simpanan (mis. dari pengingat) adalah isi menu SIMPIN bila menu itu ada.
  const currentPath = ['/pinjaman', '/simpanan'].includes(location.pathname) && tabs.some(t => t.id === 'simpan_pinjam')
    ? '/simpan-pinjam'
    : location.pathname;
  const activeTabObj = (tabs || []).find(t => t.path === currentPath || currentPath.startsWith(t.path + '/')) || tabs?.[0] || { label: 'DanaWarga' };
  const isExternalInternalOnlyPath = isExternalPenabung && EXTERNAL_INTERNAL_ONLY_PATHS.some(path => currentPath === path || currentPath.startsWith(path + '/'));

  // â”€â”€ Active Broadcast â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  const activeBroadcast = visibleBroadcasts[0];
  const isBirthdayBroadcast = activeBroadcast?.id?.startsWith('birthday_');
  const activeBroadcastIcon = isBirthdayBroadcast
    ? '🎊'
    : activeBroadcast?.tipe === 'warning'
      ? '⚠️'
      : activeBroadcast?.tipe === 'success'
        ? '🎉'
        : '📢';

  const clearAppBadge = () => {
    if ('clearAppBadge' in navigator) {
      navigator.clearAppBadge().catch(() => {});
    }
  };

  const dismissBroadcast = (id) => {
    const newD = [...dismissedBcs, id];
    setDismissedBcs(newD);
    localStorage.setItem('dw_dismissed_broadcasts', JSON.stringify(newD));
    // Pengumuman global tidak ada di tabel broadcasts komunitas; cukup dicatat di HP.
    if (broadcastViewerKey && !String(id).startsWith('global_')) dismissBroadcastForUser({ broadcastId: id, userKey: broadcastViewerKey });
    clearAppBadge();
  };

  const handleNav = (tab) => {
    if (tab.belumAktif) {
      setShowMore(false);
      setInfoFitur(tab);
      return;
    }
    if (isWargaLaporanDisabled(tab)) {
      setShowMore(false);
      showLaporanRedesignToast();
      return;
    }
    if (tab.url) window.open(tab.url, '_blank', 'noopener,noreferrer');
    else navigate(tab.path);
    setShowMore(false);
  };

  // Ditanya dulu bila ada pengaturan yang belum disimpan (sebelum mode/akun berganti).
  const handleLogout = () => lewatPenjaga(() => {
    logout();
    navigate('/login');
  });
  const gantiMode = (modeId) => lewatPenjaga(() => {
    setActiveMode(modeId);
    navigate('/home');
  });

  const handleEnablePush = async () => {
    if (pushBusy) return;
    setPushBusy(true);
    try {
      await enablePushNotifications({
        tenantId: activeCommunityId,
        user,
        role: roles?.[0] || user?.role || 'warga',
      });
      setPushStatus('enabled');
      useAppStore.getState().setToast('Notifikasi aktif', 'success');
    } catch (err) {
      useAppStore.getState().setToast(err.message || 'Gagal mengaktifkan notifikasi', 'error');
      getPushStatus().then(setPushStatus).catch(() => setPushStatus('unsupported'));
    } finally {
      setPushBusy(false);
    }
  };

  const activeModeId = effectiveMode;
  const setBadge = (tabId, effectiveMode = activeModeId) => {
    if (tabId === 'simpan_pinjam' && (settings?.sp_aktif === false || isSimpananSaja(settings))) return 0;
    if (tabId === 'simpan_pinjam' && (effectiveMode === 'admin') && pendingLoans > 0) return pendingLoans;
    if (tabId === 'simpan_pinjam' && effectiveMode === 'bendahara' && pendingLoanForBendahara > 0) return pendingLoanForBendahara;
    if (tabId === 'transaksi' && (effectiveMode === 'admin' || effectiveMode === 'bendahara') && (pendingTransfer + pendingDawisCollections) > 0) return pendingTransfer + pendingDawisCollections;
    if (tabId === 'transaksi' && effectiveMode === 'koordinator' && unreadRejectedDawisCollections > 0) return unreadRejectedDawisCollections;
    if (tabId === 'transaksi' && (effectiveMode === 'warga' || effectiveMode === 'penabung') && unreadReports > 0) return unreadReports;
    if (tabId === 'tamu') return effectiveMode === 'admin' || effectiveMode === 'koordinator' ? tamuPerluDicek : 0;
    if (tabId === 'surat') return hitungSurat(effectiveMode);
    if (tabId === 'arisan' && pendingInvites > 0) return pendingInvites;
    if (tabId === 'warga' && effectiveMode === 'admin' && (pendingWarga + pendingPenabung) > 0) return pendingWarga + pendingPenabung;
    if (tabId === 'kata_warga' && (unreadKataWarga + unreadKataSaya) > 0) return unreadKataWarga + unreadKataSaya;
    if (tabId === 'iuran' && (effectiveMode === 'warga' || effectiveMode === 'penabung') && unreadIuranReminders > 0) return unreadIuranReminders;
    return 0;
  };

  // Tugas yang menunggu di mode LAIN (mis. admin yang sedang di mode warga). Tab bersama
  // (arisan, kata warga) tidak dihitung karena sudah tampil di mode yang aktif.
  const modeTaskCount = (m) => {
    if (!m || m.id === effectiveMode) return 0;
    return (m.tabs || [])
      .filter(t => t.id !== 'arisan' && t.id !== 'kata_warga' && (t.id !== 'surat' || m.id === 'admin'))
      .reduce((sum, t) => sum + setBadge(t.id, m.id), 0);
  };
  const adminModeObj = availableModes.find(m => m.id === 'admin');
  const adminTaskCount = modeTaskCount(adminModeObj);

  const namaKomunitas = settings?.nama_komunitas || activeComm?.nama || BRAND_NAME;
  const namaRt = settings?.nama_rt || '';
  const uNama = user?.nama?.toUpperCase() || '';
  const roleLabel = (currentModeObj?.label ? currentModeObj.label.split(' ')[0] : '\u{1F464}') + ' ' + uNama;
  const roleBadges = [
    isFotografer ? { id: 'fotografer', label: 'Fotografer', icon: '\u{1F4F7}' } : null,
  ].filter(Boolean);
  // Label mode berbentuk "<ikon> <nama>" (lihat availableModes).
  const modeIcon = (m) => String(m?.label || '').split(' ')[0];
  const modeName = (m) => String(m?.label || '').split(' ').slice(1).join(' ');
  // Balon tips ganti peran (hanya yang punya lebih dari satu peran).
  const akunBalon = user?.account_id || user?.id || '';
  const tempatBalon = `${effectiveMode}|${location.pathname}`;
  const jenisSekarang = jenisBalon(effectiveMode);
  const tahanBalon = Boolean(modal || infoFitur || showMore || identityGateVisible);
  const balon = availableModes.length < 2 || tahanBalon ? null : balonManual === tempatBalon ? jenisSekarang : balonOtomatis({
    jumlahMode: availableModes.length, aktif: effectiveMode, diHome: location.pathname === '/home', tahan: !akunBalon, dilihat: bacaBalon(akunBalon),
    adaWargaLain: (wargaList || []).some(w => w.id !== realWargaId && isTampilDiDirektori(w)),
  });
  const tutupBalon = () => { catatBalon(akunBalon, jenisSekarang); setBalonManual(''); setBalonVersi(v => v + 1); };
  const pindahPeran = (modeId) => { if (balon) tutupBalon(); gantiMode(modeId); };
  const openKomunitasku = () => {
    const userRole = roles?.[0] || user?.role || 'warga';
    useAppStore.getState().updateCommunityRole(activeCommunityId, userRole);
    navigate('/hub', { state: { intent: 'manage' } });
  };

  // Sidebar tab
  const SidebarTab = ({ tab }) => {
    const badge = setBadge(tab.id);
    const isDisabled = isWargaLaporanDisabled(tab);
    const isActive = !isDisabled && (currentPath === tab.path || currentPath.startsWith(tab.path + '/'));
    return (
      <button 
        className={`sidebar-tab${isActive ? ' active' : ''}`} 
        onClick={() => handleNav(tab)}
        title={isDisabled ? 'Sedang didesain ulang' : undefined}
        style={{
          opacity: isDisabled || tab.belumAktif ? 0.6 : 1,
          cursor: isDisabled ? 'not-allowed' : 'pointer',
          filter: isDisabled ? 'grayscale(1)' : 'none',
        }}
      >
        <span style={{ fontSize: 18, width: 24, textAlign: 'center', position: 'relative' }}>
          {tab.icon}
          {badge > 0 && <span style={{ position: 'absolute', top: -4, right: -6, background: '#dc2626', color: '#fff', fontSize: 9, borderRadius: 10, padding: '1px 4px', lineHeight: 1.2 }}>{badge}</span>}
        </span>
        <span>{tab.label}</span>
        {tab.belumAktif && <span style={{ marginLeft: 'auto', fontSize: 11, fontWeight: 700 }}>Belum aktif</span>}
        {isDisabled && (
          <span style={{ marginLeft: 'auto', fontSize: 9, fontWeight: 900, color: '#94a3b8', background: '#f1f5f9', borderRadius: 999, padding: '3px 6px', letterSpacing: '.2px' }}>
            DESAIN
          </span>
        )}
      </button>
    );
  };

  // Layar "Mempersiapkan Komunitas" dan "Dibekukan" ditaruh SETELAH semua hook.
  // Dulu ditaruh sebelum useState/useEffect, sehingga jumlah hook berubah antar render
  // (React error "Rendered more hooks than during the previous render").
  if (!activeComm && useAuthStore.getState().isLoggedIn) {
    return (
      <div style={{ height: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#0f172a', color: '#fff' }}>
        <div style={{ textAlign: 'center' }}>
          <div style={{ fontSize: 40, marginBottom: 20 }}>⌛</div>
          <h2 style={{ fontWeight: 800 }}>Mempersiapkan Komunitas...</h2>
          <p style={{ color: '#94a3b8', marginTop: 10 }}>Tunggu sebentar ya.</p>
          <button onClick={() => navigate('/hub', { state: { intent: 'manage' } })} style={{ marginTop: 24, padding: '10px 20px', background: 'rgba(255,255,255,0.1)', border: 'none', color: '#fff', borderRadius: 10, cursor: 'pointer' }}>
            Kembali ke Hub
          </button>
        </div>
      </div>
    );
  }

  if (activeComm?.status === 'suspended') {
    return (
      <div style={{ height: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#0f172a', color: '#fff' }}>
        <div style={{ textAlign: 'center', maxWidth: 400, padding: 20 }}>
          <div style={{ fontSize: 60, marginBottom: 20 }}>⛔</div>
          <h2 style={{ fontWeight: 800, color: '#fca5a5' }}>Komunitas Dibekukan</h2>
          <p style={{ color: '#94a3b8', marginTop: 10, lineHeight: 1.5 }}>Akses ke komunitas {activeComm.nama} telah ditangguhkan oleh Admin Pusat. Silakan hubungi CS untuk info lebih lanjut.</p>
          <div style={{ display: 'flex', gap: 12, justifyContent: 'center', marginTop: 24 }}>
            <button onClick={() => navigate('/hub', { state: { intent: 'manage' } })} style={{ padding: '10px 20px', background: '#dc2626', border: 'none', color: '#fff', borderRadius: 10, cursor: 'pointer', fontWeight: 700 }}>
              Ganti Komunitas
            </button>
            <button onClick={() => {
              useAuthStore.getState().logout();
              navigate('/login');
            }} style={{ padding: '10px 20px', background: 'rgba(255,255,255,0.1)', border: 'none', color: '#fff', borderRadius: 10, cursor: 'pointer', fontWeight: 700 }}>
              Keluar
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', minHeight: '100vh', background: '#f4f7f8' }}>
      {/* â”€â”€ Desktop Sidebar â”€â”€ */}
      <aside id="sidebar" style={{ width: 260, minHeight: '100vh', background: '#ffffff', position: 'fixed', top: 0, left: 0, bottom: 0, flexDirection: 'column', zIndex: 20, paddingTop: 0, borderRight: '1px solid #f1f5f9' }}
        className="hidden md:flex">
        <div style={{ padding: '24px 20px', borderBottom: '1px solid #f1f5f9' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 16 }}>
            <img src={LOGO_SRC} style={{ width: 44, height: 44, borderRadius: 10, objectFit: 'contain' }} alt="Logo" />
            <div style={{ fontSize: 20, fontWeight: 900, color: '#1e1b4b', letterSpacing: '-0.5px' }}>DanaWarga</div>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div style={{ minWidth: 0 }}>
              <div style={{ fontSize: 13, fontWeight: 800, color: '#64748b', letterSpacing: '.5px' }}>{roleLabel}</div>
              {roleBadges.length > 0 && (
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 6 }}>
                  {roleBadges.map(badge => (
                    <span key={badge.id} style={{ fontSize: 10, fontWeight: 900, color: '#1d4ed8', background: '#dbeafe', border: '1px solid #bfdbfe', borderRadius: 999, padding: '3px 8px', letterSpacing: '.3px' }}>
                      {badge.label}
                    </span>
                  ))}
                </div>
              )}
            </div>
            <button 
              onClick={() => {
                const userRole = roles?.[0] || user?.role || 'warga';
                useAppStore.getState().updateCommunityRole(activeCommunityId, userRole);
                navigate('/hub', { state: { intent: 'manage' } });
              }} 
              style={{ background: '#facc15', border: '1px solid #eab308', color: '#713f12', fontSize: 10, fontWeight: 900, cursor: 'pointer', padding: '5px 8px', borderRadius: 999, boxShadow: '0 8px 18px rgba(250,204,21,0.28)', flexShrink: 0 }}
            >
              KOMUNITASKU
            </button>
          </div>
          {availableModes.length > 1 && (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 12 }}>
              {availableModes.map(m => (
                <button key={m.id} onClick={() => gantiMode(m.id)}
                  style={{ fontSize: 11, padding: '6px 12px', borderRadius: 100, border: 'none', cursor: 'pointer', fontWeight: 800, background: effectiveMode === m.id ? 'linear-gradient(135deg, #e11d48 0%, #be123c 100%)' : 'rgba(255,255,255,.1)', color: '#fff', transition: 'all 0.3s' }}>
                  {m.label}
                  {modeTaskCount(m) > 0 && (
                    <span style={{ marginLeft: 6, background: '#f59e0b', color: '#fff', borderRadius: 999, padding: '1px 6px', fontSize: 10, fontWeight: 900 }}>{modeTaskCount(m)}</span>
                  )}
                </button>
              ))}
            </div>
          )}
        </div>
        <div style={{ flex: 1, overflowY: 'auto', paddingTop: 12, paddingBottom: 16 }}>
          {tabs.map(t => <SidebarTab key={t.id} tab={t} />)}
        </div>
        <div style={{ padding: 20, borderTop: '1px solid #f1f5f9' }}>
          {isPushSupported() && pushStatus !== 'enabled' && pushStatus !== 'unsupported' && (
            <button onClick={handleEnablePush} disabled={pushBusy || pushStatus === 'denied'} style={{ background: '#eff6ff', color: pushStatus === 'denied' ? '#94a3b8' : '#1d4ed8', padding: '11px 12px', borderRadius: 14, fontSize: 13, fontWeight: 800, border: '1px solid #bfdbfe', cursor: pushStatus === 'denied' ? 'not-allowed' : 'pointer', width: '100%', marginBottom: 10 }}>
              {pushStatus === 'denied' ? 'Notifikasi diblokir' : pushBusy ? 'Mengaktifkan...' : pushStatus === 'needs_update' ? 'Perbarui Notifikasi' : 'Aktifkan Notifikasi'}
            </button>
          )}
          <button onClick={handleLogout} style={{ background: '#f8fafc', color: '#ef4444', padding: '12px', borderRadius: 14, fontSize: 14, fontWeight: 700, border: '1px solid #fee2e2', cursor: 'pointer', width: '100%', transition: 'all 0.3s' }}>
            Keluar
          </button>
        </div>
      </aside>

      {/* Mobile Header: satu baris (hemat tempat). Peran tampil sebagai ikon; mode aktif ditulis kecil. */}
      <header className="md:hidden" style={{ background: 'linear-gradient(135deg, #e11d48 0%, #be123c 100%)', boxShadow: '0 4px 20px rgba(225,29,72,0.3)', color: '#fff', padding: '8px 12px', paddingTop: 'calc(8px + env(safe-area-inset-top, 0px))', position: 'fixed', top: 0, left: 0, right: 0, zIndex: 1000 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
          <div
            role="button"
            tabIndex={0}
            aria-label="Pindah komunitas"
            onClick={openKomunitasku}
            onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openKomunitasku(); } }}
            style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0, flex: 1, cursor: 'pointer' }}
          >
            <img src={LOGO_SRC} style={{ height: 32, width: 'auto', objectFit: 'contain', filter: 'drop-shadow(1px 0 0 #fff) drop-shadow(-1px 0 0 #fff) drop-shadow(0 1px 0 #fff) drop-shadow(0 -1px 0 #fff)', flexShrink: 0 }} alt="Logo" />
            <div style={{ minWidth: 0 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 4, minWidth: 0 }}>
                <span style={{ fontWeight: 900, fontSize: 14, lineHeight: 1.15, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{namaKomunitas || BRAND_NAME}</span>
                <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ flexShrink: 0, opacity: 0.9 }}>
                  <path d="M7 4L3 8l4 4" /><path d="M3 8h14" /><path d="M17 20l4-4-4-4" /><path d="M21 16H7" />
                </svg>
              </div>
              <div style={{ fontSize: 10, fontWeight: 700, color: 'rgba(255,255,255,0.85)', marginTop: 2, lineHeight: 1, display: 'flex', alignItems: 'center' }}>
                <span style={{ padding: '2px 0', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{currentModeObj ? `Mode ${modeName(currentModeObj)}` : BRAND_NAME}</span>
                {availableModes.length > 1 && (
                  <button type="button" className="bp-tanya" aria-label="Cara ganti peran" aria-expanded={Boolean(balon)} onKeyDown={e => e.stopPropagation()}
                    onClick={e => { e.stopPropagation(); if (balon) tutupBalon(); else setBalonManual(tempatBalon); }}><span aria-hidden="true">?</span></button>
                )}
              </div>
            </div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 5, flexShrink: 0 }}>
            {availableModes.map(m => {
              const active = effectiveMode === m.id;
              return (
                <span key={m.id} style={{ position: 'relative', display: 'inline-flex' }}>
                <button
                  data-mode={m.id}
                  onClick={() => pindahPeran(m.id)}
                  aria-label={`Mode ${modeName(m)}`}
                  aria-pressed={active}
                  title={`Mode ${modeName(m)}`}
                  style={{ width: 32, height: 32, borderRadius: 999, padding: 0, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontSize: 16, lineHeight: 1, cursor: 'pointer', overflow: 'hidden', border: active ? '2px solid #fff' : '1px solid rgba(255,255,255,0.35)', background: active ? '#fff' : 'rgba(255,255,255,0.16)', boxShadow: active ? '0 4px 10px rgba(0,0,0,0.18)' : 'none', opacity: active ? 1 : 0.8 }}
                >
                  {m.id === 'warga' ? (
                    // Mode warga memakai foto profil (avatar) warga itu sendiri.
                    <img
                      src={effectiveUser?.foto ? resolveImageUrl(effectiveUser.foto, 'thumb') : '/avatar.png'}
                      onError={e => { if (!e.currentTarget.src.endsWith('/avatar.png')) e.currentTarget.src = '/avatar.png'; }}
                      alt=""
                      style={{ width: '100%', height: '100%', objectFit: 'cover', borderRadius: 999 }}
                    />
                  ) : modeIcon(m)}
                  </button>
                  {modeTaskCount(m) > 0 && (
                    <span aria-label={`${modeTaskCount(m)} tugas menunggu`} style={{ position: 'absolute', top: -4, right: -4, minWidth: 16, height: 16, padding: '0 4px', borderRadius: 999, background: '#f59e0b', color: '#fff', fontSize: 10, fontWeight: 900, lineHeight: '16px', textAlign: 'center', border: '1.5px solid #be123c', pointerEvents: 'none' }}>
                      {modeTaskCount(m) > 9 ? '9+' : modeTaskCount(m)}
                    </span>
                  )}
                </span>
              );
            })}
            {roleBadges.map(badge => (
              <span key={badge.id} title={badge.label} aria-label={badge.label} style={{ width: 32, height: 32, borderRadius: 999, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontSize: 15, background: 'rgba(255,255,255,0.16)', border: '1px solid rgba(255,255,255,0.35)' }}>
                {badge.icon}
              </span>
            ))}
            {isPushSupported() && pushStatus !== 'enabled' && (
              <button
                className={!['denied', 'unsupported'].includes(pushStatus) && !pushBusy ? 'mobile-bell-attention' : ''}
                onClick={handleEnablePush}
                disabled={pushBusy || pushStatus === 'denied' || pushStatus === 'unsupported'}
                aria-label={pushStatus === 'unsupported' ? 'Notifikasi tidak tersedia' : pushStatus === 'denied' ? 'Notifikasi diblokir' : pushStatus === 'needs_update' ? 'Perbarui notifikasi' : 'Nyalakan notifikasi'}
                title={pushStatus === 'unsupported' ? 'Notifikasi tidak tersedia' : pushStatus === 'denied' ? 'Notifikasi diblokir' : pushStatus === 'needs_update' ? 'Perbarui notifikasi' : 'Nyalakan notifikasi'}
                style={{ width: 32, height: 32, borderRadius: 999, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', background: ['denied', 'unsupported'].includes(pushStatus) ? 'rgba(255,255,255,0.16)' : '#facc15', color: ['denied', 'unsupported'].includes(pushStatus) ? 'rgba(255,255,255,0.72)' : '#713f12', border: '1px solid rgba(255,255,255,0.9)', boxShadow: ['denied', 'unsupported'].includes(pushStatus) ? 'none' : '0 6px 14px rgba(113,63,18,0.24)', cursor: ['denied', 'unsupported'].includes(pushStatus) ? 'not-allowed' : 'pointer', padding: 0 }}
              >
                {pushBusy ? (
                  <span style={{ fontSize: 12, fontWeight: 900, lineHeight: 1 }}>...</span>
                ) : (
                  <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9" />
                    <path d="M10 21h4" />
                    {['denied', 'unsupported'].includes(pushStatus) && <path d="M4 4l16 16" />}
                  </svg>
                )}
              </button>
            )}
          </div>
        </div>
        {balon && (
          <BalonPeran
            key={balon} jenis={balon} sebutan={sebutan.toLowerCase()} privat={fiturPrivat(settings)} keluarga={punyaKeluarga(familyGroups, realWargaId)} onPindah={pindahPeran} onTutup={tutupBalon}
            modes={availableModes.map(m => ({ id: m.id, nama: modeName(m), ikon: m.id === 'warga' ? <img src={effectiveUser?.foto ? resolveImageUrl(effectiveUser.foto, 'thumb') : '/avatar.png'} onError={e => { if (!e.currentTarget.src.endsWith('/avatar.png')) e.currentTarget.src = '/avatar.png'; }} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : modeIcon(m) }))}
          />
        )}
      </header>

      {/* â”€â”€ Main Content â”€â”€ */}
      <main style={{ flex: 1, padding: '20px', paddingTop: 'calc(68px + env(safe-area-inset-top, 0px))', paddingBottom: showDanakuFab ? 150 : 90, maxWidth: '100%' }}
        className="md:ml-[260px] md:pt-8 md:pb-8 md:px-8">
        <div style={{ maxWidth: 1200, margin: '0 auto' }}>

          {/* Admin yang sedang di mode lain tetap tahu ada tugas admin. */}
          {adminTaskCount > 0 && currentPath === '/home' && !identityGateVisible && (
            <button
              type="button"
              onClick={() => gantiMode('admin')}
              style={{ width: '100%', display: 'flex', alignItems: 'center', gap: 10, padding: '10px 14px', marginBottom: 14, borderRadius: 14, border: '1px solid #fde68a', background: '#fffbeb', color: '#92400e', fontSize: 13, fontWeight: 700, cursor: 'pointer', textAlign: 'left' }}
            >
              <span>🔑</span>
              <span style={{ flex: 1 }}>Ada {adminTaskCount} tugas admin menunggu</span>
              <span style={{ fontWeight: 900, color: '#b45309' }}>Buka ›</span>
            </button>
          )}
          {effectiveMode === 'warga' && currentPath === '/home' && settings?.data_warga_aktif === true && !identityGateVisible && (
            <KartuDataWarga key={`${activeCommunityId}|${user?.account_id || user?.id}`} tenant={activeCommunityId} akun={user?.account_id || user?.id || ''} />
          )}

          {/* Amankan akun: kartu identitas (Fase B Tahap 1, saklar di Edge Function) */}
          {/* Wajib kartu (saklar wajib_kartu, SQL 29): layar penuh, tanpa tombol "Nanti" */}
          <IdentityGate
            key={user?.account_id || 'tanpa-akun'}
            accountId={user?.account_id || ''}
            username={user?.username || ''}
            isDemo={String(effectiveUser?.hp || effectiveUser?.username || '').trim().toLowerCase() === 'demo'}
            onVisibleChange={setIdentityGateVisible}
            onConfirmed={() => { Promise.resolve(useAppStore.getState().refreshCommunityFromCloud?.()).catch(() => {}); }}
            onLogout={handleLogout}
          />
          <IdentityBanner
            accountId={user?.account_id || ''}
            username={user?.username || ''}
            isDemo={String(effectiveUser?.hp || effectiveUser?.username || '').trim().toLowerCase() === 'demo'}
            suppressed={identityGateVisible}
            onVisibleChange={setIdentityBannerVisible}
          />

          {/* Pengingat ganti password (saklar diatur superadmin) */}
          <PasswordReminderBanner
            enabled={platform?.pengingat_password === true && !identityBannerVisible}
            security={security}
            userKey={effectiveUser?.account_id || effectiveUser?.hp || ''}
            isPengurus={isAdmin || isBendahara}
            isDemo={String(effectiveUser?.hp || effectiveUser?.username || '').trim().toLowerCase() === 'demo'}
            onChangePassword={() => useAppStore.getState().setModal({ type: 'ganti_password' })}
          />

          {/* Broadcast Pop-up Banner */}
          {activeBroadcast && (
            <div style={{
              background: activeBroadcast.tipe === 'warning' ? '#fef2f2' : activeBroadcast.tipe === 'success' ? '#f0fdf4' : '#eff6ff',
              border: `1px solid ${activeBroadcast.tipe === 'warning' ? '#fecaca' : activeBroadcast.tipe === 'success' ? '#bbf7d0' : '#bfdbfe'}`,
              borderRadius: 12, padding: '16px 20px', marginBottom: 20, position: 'relative',
              boxShadow: '0 4px 20px rgba(0,0,0,0.05)', display: 'flex', gap: 16, alignItems: 'flex-start'
            }}>
              <div style={{ fontSize: 24, lineHeight: 1 }}>
                {activeBroadcastIcon}
              </div>
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: 14, fontWeight: 800, color: '#1e293b', marginBottom: 4 }}>{activeBroadcast.judul}</div>
                <div style={{ fontSize: 13, color: '#475569', lineHeight: 1.5, wordBreak: 'break-word', overflowWrap: 'anywhere' }}>{activeBroadcast.pesan}</div>
              </div>
              <button onClick={() => dismissBroadcast(activeBroadcast.id)} style={{ background: 'transparent', border: 'none', fontSize: 20, color: '#94a3b8', cursor: 'pointer', padding: 0 }}>×</button>
            </div>
          )}

          {isExternalInternalOnlyPath ? (
            <ExternalInternalOnlyNotice activeLabel={activeTabObj?.label} />
          ) : (location.pathname === '/settings' || location.pathname.startsWith('/settings/')) && !isAdmin ? (
            // Setting komunitas (termasuk Reset Data Keuangan & Import) hanya untuk admin.
            <Navigate to="/home" replace />
          ) : (
            <Outlet context={{
              effectiveMode,
              isAdmin: effectiveMode === 'admin',
              isKoordinator: effectiveMode === 'koordinator',
              isBendahara: effectiveMode === 'bendahara',
              isWarga: effectiveMode === 'warga',
              isPenabung: effectiveMode === 'penabung',
              jumlahSurat: hitungSurat(effectiveMode),
              isExternalPenabung,
              pushStatus,
              pushBusy,
              enablePush: handleEnablePush,
            }} />
          )}
        </div>
      </main>

      {/* Tombol Danaku di Home: hanya mode warga (supaya pengurus tidak mengira untuk kas komunitas).
          Belum aktif → ke halaman Danaku (perkenalan); sudah aktif → lembar Catat lalu kembali ke Home. */}
      {showDanakuFab && (
        <CatatFab
          label="Danaku"
          ariaLabel="Catat keuangan pribadi (Danaku)"
          onClick={() => {
            if (readPfActive(danakuOwnerKey)) navigate('/keuangan-pribadi?catat=1', { state: { from: 'home' } });
            else navigate('/keuangan-pribadi');
          }}
        />
      )}

      {/* â”€â”€ Mobile Bottom Nav â”€â”€ */}
      <nav className="md:hidden flex" style={{ position: 'fixed', bottom: 0, left: 0, right: 0, background: 'rgba(255,255,255,0.9)', backdropFilter: 'blur(20px)', borderTop: '1px solid rgba(15,23,42,0.05)', zIndex: 1000 }}>
        {(() => {
          const MAX = 4;
          const mainTabs = tabs.length > MAX ? tabs.slice(0, MAX) : tabs;
          const rawMoreTabs = tabs.length > MAX ? tabs.slice(MAX) : [];
          // Penting dan Tutorial selalu di baris kedua supaya mudah ditemukan.
          const naik = rawMoreTabs.filter(t => t === TERMS_TAB || t === TUTORIAL_TAB);
          const otherMoreTabs = rawMoreTabs.filter(t => !naik.includes(t));
          const moreTabs = [...otherMoreTabs.slice(0, 3), ...naik, ...otherMoreTabs.slice(3)];
          // Baru Surat yang memakai angka di sini.
          const angkaSurat = moreTabs.some(t => t.id === 'surat') ? setBadge('surat') : 0;
          const gayaAngka = { position: 'absolute', top: -4, right: -8, background: '#dc2626', color: '#fff', fontSize: 10, fontWeight: 800, borderRadius: 10, padding: '1px 5px', lineHeight: 1.3 };
          const inMore = moreTabs.some(t => currentPath === t.path);
          return (
            <>
              {mainTabs.map(t => {
                const badge = setBadge(t.id);
                const isDisabled = isWargaLaporanDisabled(t);
                const isActive = !isDisabled && currentPath === t.path;
                return (
                  <button
                    key={t.id}
                    className={`nav-tab${isActive ? ' active' : ''}`}
                    onClick={() => handleNav(t)}
                    title={isDisabled ? 'Sedang didesain ulang' : undefined}
                    style={{
                      opacity: isDisabled ? 0.48 : 1,
                      filter: isDisabled ? 'grayscale(1)' : 'none',
                      cursor: isDisabled ? 'not-allowed' : 'pointer',
                    }}
                  >
                    <span style={{ fontSize: 17, position: 'relative' }}>
                      {t.icon}
                      {badge > 0 && <span style={{ position: 'absolute', top: -3, right: -6, background: '#dc2626', color: '#fff', fontSize: 9, borderRadius: 10, padding: '1px 4px', lineHeight: 1.2 }}>{badge}</span>}
                    </span>
                    {t.label}
                  </button>
                );
              })}
              {moreTabs.length > 0 && (
                <div style={{ position: 'relative', flex: 1 }}>
                  <button className={`nav-tab${inMore ? ' active' : ''}`} style={{ width: '100%' }} onClick={() => setShowMore(p => !p)}>
                    <span style={{ fontSize: 17, position: 'relative' }}>...{angkaSurat > 0 && <span style={gayaAngka}>{angkaSurat}</span>}</span>
                    {inMore ? moreTabs.find(t => currentPath === t.path)?.label || 'Lainnya' : 'Lainnya'}
                  </button>
                  {showMore && (
                    <div style={{ 
                      position: 'fixed', 
                      bottom: 70, // Above tab bar
                      left: 0,
                      right: 0,
                      margin: '0 12px', // Give some space from screen edge
                      background: '#fff', 
                      border: '1px solid #e2e8f0', 
                      borderRadius: 24, 
                      boxShadow: '0 -10px 40px rgba(0,0,0,.2)', 
                      zIndex: 3000,
                      padding: '20px 10px',
                      maxHeight: '80vh',
                      overflowY: 'auto'
                    }}>
                      <div style={{ width: 40, height: 4, background: '#e2e8f0', borderRadius: 2, margin: '0 auto 16px auto' }} />
                      <div style={{ fontSize: 11, fontWeight: 800, color: '#94a3b8', textAlign: 'center', marginBottom: 20, textTransform: 'uppercase', letterSpacing: '1.5px' }}>Navigasi Menu</div>
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '12px' }}>
                        {moreTabs.map(t => {
                          const isDisabled = isWargaLaporanDisabled(t);
                          const isUnavailable = isDisabled;
                          const isActive = !isDisabled && currentPath === t.path;
                          return (
                          <button key={t.id} onClick={() => { setShowMore(false); handleNav(t); }}
                            title={isDisabled ? 'Sedang didesain ulang' : undefined}
                            style={{ 
                              display: 'flex', 
                              flexDirection: 'column',
                              alignItems: 'center', 
                              gap: 8, 
                              width: '100%', 
                              padding: '12px 4px', 
                              background: isActive ? '#fef2f2' : 'transparent', 
                              border: 'none', 
                              borderRadius: 16,
                              cursor: isUnavailable ? 'not-allowed' : 'pointer', 
                              fontSize: 11, 
                              fontWeight: 700,
                              color: isUnavailable ? '#94a3b8' : (isActive ? '#dc2626' : '#475569'),
                              opacity: isUnavailable ? 0.5 : 1,
                              filter: isDisabled ? 'grayscale(1)' : 'none',
                            }}>
                            <div style={{ 
                                fontSize: 24, 
                                width: 48, 
                                height: 48, 
                                display: 'flex', 
                                alignItems: 'center', 
                                justifyContent: 'center', 
                                opacity: t.belumAktif ? 0.45 : 1,
                                background: isUnavailable ? '#f1f5f9' : (isActive ? '#fee2e2' : '#f1f5f9'),
                                border: 'none',
                                boxShadow: 'none',
                                borderRadius: 16,
                                marginBottom: 2,
                                position: 'relative'
                              }}>{t.icon}{t.id === 'surat' && angkaSurat > 0 && <span style={gayaAngka}>{angkaSurat}</span>}</div>
                            <span style={{ textAlign: 'center', lineHeight: 1.2 }}>{t.label}</span>
                            {t.belumAktif && <span style={{ marginTop: -4, fontSize: 10, fontWeight: 700, color: '#64748b', lineHeight: 1.1 }}>Belum aktif</span>}
                            {isDisabled && <span style={{ fontSize: 8, fontWeight: 900, color: '#94a3b8', lineHeight: 1 }}>DESAIN</span>}
                          </button>
                        )})}
                        {/* Tombol Keluar Khusus Mobile */}
                        <button onClick={() => { setShowMore(false); handleLogout(); }}
                          style={{ 
                            display: 'flex', 
                            flexDirection: 'column',
                            alignItems: 'center', 
                            gap: 8, 
                            width: '100%', 
                            padding: '12px 4px', 
                            background: 'transparent', 
                            border: 'none', 
                            borderRadius: 16,
                            cursor: 'pointer', 
                            fontSize: 11, 
                            fontWeight: 700,
                            color: '#ef4444',
                          }}>
                          <div style={{ marginBottom: 2 }}>
                            <AppIcon size={26}>
                              <path d="M13 7h-2a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2h2" />
                              <path d="M14 12h7" />
                              <path d="M18 9l3 3-3 3" />
                            </AppIcon>
                          </div>
                          <span style={{ textAlign: 'center', lineHeight: 1.2 }}>Keluar</span>
                        </button>
                      </div>
                      <button 
                        onClick={() => setShowMore(false)} 
                        style={{ marginTop: 24, width: '100%', padding: '14px', background: '#f8fafc', border: 'none', borderRadius: 12, color: '#64748b', fontSize: 13, fontWeight: 800, cursor: 'pointer' }}
                      >
                        Tutup
                      </button>
                    </div>
                  )}
                </div>
              )}
            </>
          );
        })()}
      </nav>

      {/* â”€â”€ Global Modal â”€â”€ */}
      {infoFitur && <FiturBelumAktif tab={infoFitur} onTutup={() => setInfoFitur(null)} />}
      {modal && (
        <Suspense fallback={null}>
          <Modal />
        </Suspense>
      )}

      {/* â”€â”€ Global Toast â”€â”€ */}
      {toast && (
        <div style={{
          position: 'fixed',
          top: 24,
          left: '50%',
          transform: 'translateX(-50%)',
          background: toast.type === 'error' ? '#ef4444' : (toast.type === 'info' ? '#3b82f6' : '#10b981'),
          color: '#fff',
          padding: '12px 24px',
          borderRadius: 20,
          width: 'max-content',
          maxWidth: 'calc(100vw - 32px)',
          boxShadow: '0 10px 40px rgba(0,0,0,0.2)',
          zIndex: 10000,
          fontWeight: 700,
          fontSize: 14,
          display: 'flex',
          alignItems: 'center',
          gap: 10,
          animation: 'toastIn 0.3s cubic-bezier(0.175, 0.885, 0.32, 1.275)'
        }}>
          <span>{toast.type === 'error' ? '❌' : (toast.type === 'info' ? 'ℹ️' : '✅')}</span>
          {toast.msg}
        </div>
      )}
      <style>{`
        @keyframes toastIn {
          from { opacity: 0; transform: translate(-50%, -20px); }
          to { opacity: 1; transform: translate(-50%, 0); }
        }
        @keyframes mobileBellShake {
          0%, 72%, 100% { transform: rotate(0deg); }
          76% { transform: rotate(12deg); }
          80% { transform: rotate(-12deg); }
          84% { transform: rotate(9deg); }
          88% { transform: rotate(-8deg); }
          92% { transform: rotate(4deg); }
        }
        .mobile-bell-attention {
          animation: mobileBellShake 2.8s ease-in-out infinite;
          transform-origin: 50% 12%;
        }
      `}</style>
    </div>
  );
}



