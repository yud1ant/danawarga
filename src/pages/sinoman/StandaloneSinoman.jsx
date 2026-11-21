import { useMemo, useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import QRCodeLib from 'qrcode';
import { uploadArchiveFile } from '../../lib/mediaUpload';
import { uploadSinomanInventoryPhoto, uploadSinomanMemberPhoto } from './lib/sinomanMedia';
import './styles.css';

const STORAGE_KEY = 'sinoman_local_v2';
const SESSION_KEY = 'sinoman_session_v1';
const COORDINATOR_COLLECTOR_TAG_KEY = 'sinoman_coordinator_collector_tag_v1';
const DEFAULT_PIN = '123456';
const SINOMAN_SECURITY_PASSWORD = '325396';

const rupiah = new Intl.NumberFormat('id-ID', {
  style: 'currency',
  currency: 'IDR',
  maximumFractionDigits: 0,
});
const nominal = new Intl.NumberFormat('id-ID', {
  maximumFractionDigits: 0,
});
const uang = (value) => nominal.format(Number(value || 0));
const SINOMAN_HEADER_IDENTITY = 'RW 04 KEL. BANGKINGAN KEC. LAKARSANTRI KOTA SURABAYA';
const compareTransactionsNewestFirst = (transactions = []) => (a, b) => {
  const dateCompare = String(b.date || '').localeCompare(String(a.date || ''));
  if (dateCompare !== 0) return dateCompare;
  const timeCompare = String(b.createdAt || b.updatedAt || '').localeCompare(String(a.createdAt || a.updatedAt || ''));
  if (timeCompare !== 0) return timeCompare;
  return transactions.indexOf(a) - transactions.indexOf(b);
};

const today = () => new Date().toISOString().slice(0, 10);
const uid = (prefix) => `${prefix}_${crypto.randomUUID().slice(0, 8)}`;
const readLocalValue = (key) => {
  try {
    return localStorage.getItem(key) || '';
  } catch {
    return '';
  }
};
const writeLocalValue = (key, value) => {
  try {
    localStorage.setItem(key, value);
  } catch {
    // localStorage may be unavailable in private browser contexts.
  }
};
const getCoordinatorCollectorTag = () => {
  const stored = readLocalValue(COORDINATOR_COLLECTOR_TAG_KEY).trim();
  if (stored) return stored;
  const input = window.prompt('Masukan nama Anda sebagai penginput.');
  const value = String(input || '').trim();
  if (value) writeLocalValue(COORDINATOR_COLLECTOR_TAG_KEY, value);
  return value;
};
const yearPeriods = (year = new Date().getFullYear()) => Array.from({ length: 12 }, (_, index) => `${year}-${String(index + 1).padStart(2, '0')}`);
const currentYear = () => new Date().getFullYear();
const ARCHIVE_CATEGORIES = ['Surat', 'Keuangan', 'Rapat', 'Legalitas', 'Kegiatan', 'Laporan', 'Proposal', 'Lainnya'];
const ARCHIVE_TYPES = ['application/pdf', 'image/jpeg', 'image/png', 'image/webp'];
const ARCHIVE_MAX_SIZE = 5 * 1024 * 1024;
const INVENTORY_CATEGORIES = ['Umum', 'Elektronik', 'Perabot', 'Kebersihan', 'Keamanan', 'Peralatan Makam', 'Dapur', 'Dokumentasi', 'Lainnya'];
const INVENTORY_CONDITIONS = ['Bagus', 'Perlu Perbaikan', 'Rusak', 'Hilang'];
const INVENTORY_SOURCES = ['Beli', 'Donasi', 'Hibah', 'Lainnya'];
const INVENTORY_UNITS = ['Unit', 'Buah', 'Set', 'Lembar', 'Pasang', 'Meter', 'Kg', 'Liter'];
const WORK_PLAN_CATEGORIES = ['Administrasi', 'Keuangan', 'Makam', 'Inventaris', 'Sosial', 'Rapat', 'Kegiatan', 'Lainnya'];
const WORK_PLAN_STATUSES = ['Rencana', 'Berjalan', 'Selesai', 'Ditunda'];
const WORK_PLAN_PRIORITIES = ['Rendah', 'Normal', 'Tinggi'];
const yearRange = (startYear, endYear = currentYear()) => {
  const start = Number(startYear) || endYear;
  if (start > endYear) return [];
  return Array.from({ length: endYear - start + 1 }, (_, index) => String(start + index));
};
const formatBytes = (bytes = 0) => {
  if (!bytes) return '-';
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
};
const formatDate = (value) => {
  if (!value) return '-';
  return new Date(`${value}T00:00:00`).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });
};
const resolveCloudMediaUrl = (media, variant = 'url') => {
  if (!media) return '';
  if (typeof media === 'string') return media;
  if (variant === 'thumb') {
    return media.thumb_url || media.thumbnailUrl || media.thumbnail_url || media.url || media.secure_url || '';
  }
  return media.url || media.secure_url || media.secureUrl || media.publicUrl || media.thumb_url || '';
};
const isCloudMediaImage = (media) => {
  if (!media) return false;
  if (typeof media === 'string') return /\.(png|jpe?g|webp|gif)(\?.*)?$/i.test(media) || media.includes('/image/upload/');
  const type = String(media.content_type || media.resource_type || '').toLowerCase();
  const format = String(media.format || '').toLowerCase();
  return type.startsWith('image') || ['jpg', 'jpeg', 'png', 'webp', 'gif'].includes(format);
};
const formatDateTime = (value) => {
  if (!value) return '-';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '-';
  return date.toLocaleString('id-ID', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
};
const formatAuditAction = (action = '') => ({
  add_member: 'Input anggota',
  update_member: 'Ubah data anggota',
  mark_deceased_member: 'Catat meninggal',
}[action] || String(action || 'Aktivitas').replace(/_/g, ' '));
const archiveFileKind = (file) => {
  const type = file?.content_type || '';
  const format = file?.format || '';
  if (type.includes('pdf') || format === 'pdf') return 'PDF';
  return 'IMG';
};
const getMaintenanceStartYear = (settings = {}) => Number(settings.maintenanceStartYear || settings.tahunMulaiPemeliharaan || currentYear()) || currentYear();
const getMaintenanceBaseDate = (grave, record, member) => {
  const value = record?.burialDate || grave?.burialDate || grave?.deathDate || member?.deathDate;
  if (!value) return null;
  const parsed = new Date(`${String(value).slice(0, 10)}T00:00:00`);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
};
const getAnniversaryPeriod = (age) => `anniv-${Number(age || 0)}`;
const formatMaintenancePeriod = (period) => {
  const match = String(period || '').match(/^anniv-(\d+)$/);
  if (match) return `Ke-${match[1]}`;
  return String(period || '-');
};
const formatMaintenanceAgePeriod = (period) => {
  const match = String(period || '').match(/^anniv-(\d+)$/);
  if (match) return `Tahun Makam ke-${match[1]}`;
  return `Periode ${String(period || '-')}`;
};
const getMaintenancePeriodAge = (period) => {
  const match = String(period || '').match(/^anniv-(\d+)$/);
  return match ? Number(match[1]) : 0;
};
const formatMaintenanceArrearsSummary = (periods = []) => {
  const ages = periods.map(getMaintenancePeriodAge).filter(Boolean);
  const maxAge = ages.length ? Math.max(...ages) : 0;
  const count = periods.length;
  const ageLabel = maxAge ? `Umur makam ${maxAge} tahun` : 'Umur makam belum tercatat';
  return `${ageLabel} - tunggakan ${count} periode`;
};
const getMaintenanceDueYear = (period, grave, record, member) => {
  const match = String(period || '').match(/^anniv-(\d+)$/);
  const baseDate = getMaintenanceBaseDate(grave, record, member);
  if (!match || !baseDate) return String(period || '');
  const dueDate = new Date(baseDate);
  dueDate.setFullYear(baseDate.getFullYear() + Number(match[1]));
  return String(dueDate.getFullYear());
};
const getMaintenancePeriodKeys = (period, grave, record, member) => {
  const keys = [String(period || '')];
  const dueYear = getMaintenanceDueYear(period, grave, record, member);
  if (dueYear && !keys.includes(dueYear)) keys.push(dueYear);
  return keys.filter(Boolean);
};
const findMaintenanceBillForPeriod = (bills = [], grave, record, member, period) => {
  const keys = getMaintenancePeriodKeys(period, grave, record, member);
  return bills.find((item) => item.graveId === grave?.id && keys.includes(String(item.period || '')));
};
const getMaintenanceYearsForGrave = (settings, grave, record, member) => {
  if (!grave || grave.status !== 'terpakai' || grave.maintenanceRequired === false) return [];
  const baseDate = getMaintenanceBaseDate(grave, record, member);
  if (!baseDate) return [];
  const maintenanceStartYear = getMaintenanceStartYear(settings);
  const todayDate = new Date();
  const periods = [];
  for (let age = 1; age <= 80; age += 1) {
    const dueDate = new Date(baseDate);
    dueDate.setFullYear(baseDate.getFullYear() + age);
    if (dueDate > todayDate) break;
    if (dueDate.getFullYear() >= maintenanceStartYear) periods.push(getAnniversaryPeriod(age));
  }
  return periods.reverse();
};
const normalizeRt = (value) => {
  const digits = String(value ?? '').replace(/\D/g, '').replace(/^0+/, '');
  if (!digits) return '';
  return digits.slice(0, 2).padStart(2, '0');
};
const normalizeTextKey = (value) => String(value || '').trim().toLowerCase().replace(/\s+/g, ' ');
const normalizeAddressGroupKey = (value) => {
  let text = normalizeTextKey(value)
    .replace(/^wisma\s+lidah\s+kulon\s*/i, '')
    .replace(/\bblok\b/g, ' ')
    .replace(/[^a-z0-9]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  text = text.replace(/\b([a-z]+)\s+(\d+[a-z]?)\b/g, '$1$2');
  text = text.replace(/\d+/g, (digits) => String(Number(digits)));
  return text;
};
const getMemberHouseBlockKey = (member = {}) => normalizeAddressGroupKey(
  member.houseBlock
  || member.block
  || member.ktpAddress?.street
  || member.domicileAddress?.street
  || member.address
  || '',
);
const getMemberAddressLinkKey = (member = {}) => {
  const rt = normalizeRt(member.ktpAddress?.rt || member.domicileAddress?.rt);
  const block = getMemberHouseBlockKey(member);
  return rt && block ? `${rt}:${block}` : '';
};
const findLivingHouseholdMembers = (members = [], deceasedMember = {}) => {
  const addressKey = getMemberAddressLinkKey(deceasedMember);
  if (!addressKey) return [];
  return (members || [])
    .filter((member) => (
      member.id !== deceasedMember.id
      && ['aktif', 'pasif'].includes(member.status)
      && getMemberAddressLinkKey(member) === addressKey
    ))
    .sort((a, b) => {
      const statusScore = (member) => member.status === 'aktif' ? 0 : 1;
      return statusScore(a) - statusScore(b)
        || String(a.number || '').localeCompare(String(b.number || ''), 'id', { numeric: true });
    });
};
const normalizePhoneKey = (value) => String(value || '').replace(/\D/g, '');
const normalizeRtList = (rtList) => {
  const values = typeof rtList === 'string' ? rtList.split(/[,\s]+/) : rtList || [];
  return [...new Set(values.map(normalizeRt).filter(Boolean))];
};
const coordinatorUserId = (rt) => `usr_koordinator_rt_${normalizeRt(rt)}`;
const buildCoordinatorUser = (rt, sourceUser = {}) => {
  const normalizedRt = normalizeRt(rt);
  return {
    id: coordinatorUserId(normalizedRt),
    name: sourceUser.name || `Koordinator RT ${normalizedRt}`,
    role: 'koordinator',
    rtScope: normalizedRt,
    pin: sourceUser.pin || '333333',
  };
};
const ensureSinomanUsers = (users = [], rtList = []) => {
  const normalizedRtList = normalizeRtList(rtList);
  const fallbackCoordinator = users.find((user) => user.role === 'koordinator' && !user.rtScope);
  const nonCoordinatorUsers = users.filter((user) => user.role !== 'koordinator');
  const baseUsers = [
    { id: 'usr_pengurus', name: 'Pengurus', role: 'pengurus', pin: '222222' },
    { id: 'usr_bendahara', name: 'Bendahara', role: 'bendahara', pin: '111111' },
  ].map((defaultUser) => ({
    ...defaultUser,
    ...(nonCoordinatorUsers.find((user) => user.id === defaultUser.id || user.role === defaultUser.role) || {}),
  }));
  const extraUsers = nonCoordinatorUsers.filter((user) => !baseUsers.some((baseUser) => baseUser.id === user.id));
  const coordinatorUsers = normalizedRtList.map((rt) => {
    const existing = users.find((user) => user.role === 'koordinator' && normalizeRt(user.rtScope || user.rt) === rt);
    return buildCoordinatorUser(rt, existing || fallbackCoordinator || {});
  });
  return [...baseUsers, ...coordinatorUsers, ...extraUsers];
};
const normalizeAddress = (address) => address ? { ...address, rt: normalizeRt(address.rt) } : address;
const isMemberIncomplete = (member) => {
  const address = formatAddress(member?.ktpAddress);
  return !member?.birthDate || !member?.phone || !member?.photo || !address || address === '-';
};
const graveUsedYears = (grave) => {
  const usedDate = grave.burialDate || grave.deathDate;
  if (!usedDate) return 0;
  const start = new Date(usedDate);
  if (Number.isNaN(start.getTime())) return 0;
  const diffMs = new Date() - start;
  return Math.max(0, diffMs / (1000 * 60 * 60 * 24 * 365.25));
};
const canStackGrave = (grave) => grave.status === 'terpakai' && graveUsedYears(grave) >= 3;
const formatDeceasedName = (name, fallback = 'Nama belum jelas') => {
  const cleanName = String(name || '').trim();
  if (!cleanName) return fallback;
  if (/^(alm\.?|almarhum(?:ah)?)\s+/i.test(cleanName)) return cleanName;
  return `Alm. ${cleanName}`;
};
const displayMemberName = (member, fallback = 'Nama belum jelas') => {
  if (!member) return fallback;
  return member.status === 'meninggal' ? formatDeceasedName(member.name, fallback) : member.name || fallback;
};
const memberStatusOptions = [
  { value: 'aktif', label: 'Aktif' },
  { value: 'pasif', label: 'Pasif' },
  { value: 'meninggal', label: 'Meninggal' },
];
const heirRelationOptions = ['Anak', 'Istri/Suami', 'Saudara', 'Keluarga', 'Lainnya'].map((relation) => ({ value: relation, label: relation }));
const cardTerms = [
  'Kartu ini adalah identitas anggota Yayasan Sinoman Rajawali RW 04 Bangkingan.',
  'Anggota berhak dimakamkan di Makam Islam RW 04 Bangkingan.',
  'Santunan duka diberikan kepada pembayar iuran rutin.',
  'Hak dan kewajiban anggota mengikuti ketentuan yayasan yang berlaku.',
  'Jika kartu hilang atau data berubah, segera lapor ke pengurus.',
];

const loginRoleOrder = ['pengurus', 'bendahara', 'koordinator'];
const sortUsersForLogin = (users = []) => [...users].sort((a, b) => {
  const orderA = loginRoleOrder.indexOf(a.role);
  const orderB = loginRoleOrder.indexOf(b.role);
  return (orderA === -1 ? 99 : orderA) - (orderB === -1 ? 99 : orderB);
});
const getUsersForLogin = (users = []) => {
  const nonCoordinatorUsers = users.filter((user) => user.role !== 'koordinator');
  const hasCoordinator = users.some((user) => user.role === 'koordinator');
  return sortUsersForLogin([
    ...nonCoordinatorUsers,
    ...(hasCoordinator ? [{ id: 'usr_koordinator', name: 'Koordinator RT', role: 'koordinator' }] : []),
  ]);
};
const roleAccessRules = {
  kas: ['bendahara', 'koordinator'],
  tunggakan: ['pengurus', 'bendahara', 'koordinator'],
  kartu: ['pengurus', 'bendahara', 'koordinator'],
  penghuni: ['pengurus', 'bendahara', 'koordinator'],
  laporan: ['pengurus', 'bendahara'],
  makam: ['pengurus'],
  peta: ['pengurus', 'koordinator'],
  settings: ['pengurus'],
};
const roleAccessLabels = {
  bendahara: 'Bendahara',
  pengurus: 'Pengurus',
  koordinator: 'Koordinator RT',
};
const roleAccessMessage = (tabKey, role) => {
  const allowedRoles = roleAccessRules[tabKey];
  if (!allowedRoles || allowedRoles.includes(role)) return '';
  return `Menu ini hanya untuk ${allowedRoles.map((item) => roleAccessLabels[item] || item).join(' atau ')}. Role Anda saat ini: ${roleAccessLabels[role] || role}.`;
};

const initialState = {
  settings: {
    nama: 'Yayasan Sinoman Rajawali',
    periode: 'Administrasi Makam dan Iuran',
    ketuaName: 'Ketua Yayasan',
    bendaharaName: 'Bendahara',
    pin: DEFAULT_PIN,
    iuranBulanan: 25000,
    iuranPemeliharaan: 150000,
    maintenanceStartYear: currentYear(),
    hargaLahan: 3500000,
    developerMode: false,
    rtList: ['01', '02', '03', '04', '05', '06', '07', '08', '09', '10'],
    users: [
      { id: 'usr_bendahara', name: 'Bendahara', role: 'bendahara', pin: '111111' },
      { id: 'usr_pengurus', name: 'Pengurus', role: 'pengurus', pin: '222222' },
      ...['01', '02', '03', '04', '05', '06', '07', '08', '09', '10'].map((rt) => buildCoordinatorUser(rt)),
    ],
  },
  officers: [{ id: 'off_admin', name: 'Admin Sinoman', role: 'Admin' }],
  members: [
    {
      id: 'ang_001',
      number: 'SR-001',
      name: 'H. Sumarno',
      phone: '081234567890',
      birthDate: '1968-05-08',
      address: 'Rajawali',
      ktpAddress: { street: 'Rajawali', rt: '01', rw: '002', village: 'Rajawali', district: 'Rajawali', city: 'Kota Contoh' },
      domicileSameAsKtp: true,
      domicileAddress: { street: 'Rajawali', rt: '01', rw: '002', village: 'Rajawali', district: 'Rajawali', city: 'Kota Contoh' },
      status: 'aktif',
      wajibIuran: true,
      joinedAt: today(),
      heirName: 'Budi Santoso',
      heirPhone: '081298765432',
      notes: 'Anggota awal yayasan',
    },
    {
      id: 'ang_002',
      number: 'SR-002',
      name: 'Ibu Kartini',
      phone: '081222333444',
      birthDate: '1972-05-08',
      address: 'Rajawali',
      ktpAddress: { street: 'Rajawali', rt: '01', rw: '002', village: 'Rajawali', district: 'Rajawali', city: 'Kota Contoh' },
      domicileSameAsKtp: true,
      domicileAddress: { street: 'Rajawali', rt: '01', rw: '002', village: 'Rajawali', district: 'Rajawali', city: 'Kota Contoh' },
      status: 'meninggal',
      wajibIuran: false,
      deathDate: today(),
      joinedAt: today(),
      heirName: 'Siti Aminah',
      heirPhone: '081255566677',
      notes: 'Iuran pemeliharaan ditanggung ahli waris',
    },
  ],
  blocks: [
    { id: 'blok_a', code: 'A', name: 'Blok A', rows: 4, cols: 6 },
    { id: 'blok_b', code: 'B', name: 'Blok B', rows: 3, cols: 5 },
  ],
  graves: [
    {
      id: 'mk_a01',
      blockId: 'blok_a',
      number: 'A-01',
      status: 'terpakai',
      memberId: 'ang_002',
      deceasedName: 'Ibu Kartini',
      deathDate: today(),
      heirName: 'Siti Aminah',
      notes: 'Makam keluarga anggota SR-002',
    },
    { id: 'mk_a02', blockId: 'blok_a', number: 'A-02', status: 'tersedia', memberId: '', deceasedName: '', deathDate: '', heirName: '', notes: '' },
  ],
  burialRecords: [
    {
      id: 'kubur_001',
      graveId: 'mk_a01',
      occupantType: 'anggota',
      memberId: 'ang_002',
      deceasedName: 'Ibu Kartini',
      burialDate: today(),
      responsibleMemberId: 'ang_001',
      responsibleName: 'Siti Aminah',
      responsiblePhone: '081255566677',
      responsibleAddress: 'Rajawali',
      maintenanceRequired: true,
      source: 'Data awal',
      notes: 'Makam keluarga anggota SR-002',
    },
  ],
  maintenanceBills: [
    {
      id: 'tagih_001',
      graveId: 'mk_a01',
      burialRecordId: 'kubur_001',
      period: String(currentYear()),
      amount: 150000,
      status: 'paid',
      responsibleMemberId: 'ang_001',
      payerName: 'Siti Aminah',
      responsiblePhone: '081255566677',
      notes: 'Tagihan awal pemeliharaan makam',
      paidAt: today(),
      officer: 'Bendahara',
      transactionId: 'kas_002',
    },
  ],
  dues: [
    {
      id: 'iur_001',
      date: today(),
      memberId: 'ang_001',
      type: 'bulanan',
      period: '2026-05',
      amount: 25000,
      payer: 'H. Sumarno',
      officer: 'Bendahara',
      notes: 'Iuran rutin',
    },
    {
      id: 'iur_002',
      date: today(),
      memberId: 'ang_002',
      graveId: 'mk_a01',
      type: 'pemeliharaan',
      period: String(currentYear()),
      amount: 150000,
      payer: 'Siti Aminah',
      officer: 'Bendahara',
      notes: 'Pemeliharaan makam',
    },
  ],
  purchases: [
    {
      id: 'beli_001',
      memberId: 'ang_001',
      date: today(),
      graveId: 'mk_a02',
      total: 3500000,
      paid: 3500000,
      paymentMode: 'cash',
      installments: 1,
      officer: 'Bendahara',
      notes: 'Pembelian lahan makam anggota awal',
    },
  ],
  transactions: [
    { id: 'kas_001', date: today(), type: 'in', category: 'Iuran Bulanan', description: 'Iuran rutin anggota SR-001', amount: 25000, officer: 'Bendahara' },
    { id: 'kas_002', date: today(), type: 'in', category: 'Pemeliharaan Makam', description: 'Pemeliharaan makam A-01', amount: 150000, officer: 'Bendahara' },
  ],
  duesCollections: [],
  memberChangeRequests: [],
  inventory: [],
  inventoryUsageLogs: [],
  workPlans: [],
  archives: [],
};

function normalizeState(state) {
  const settings = { ...initialState.settings, ...(state?.settings || {}) };
  settings.rtList = normalizeRtList(settings.rtList?.length ? settings.rtList : initialState.settings.rtList);
  if (!settings.rtList.length) settings.rtList = initialState.settings.rtList;
  settings.users = ensureSinomanUsers(settings.users?.length ? settings.users : initialState.settings.users, settings.rtList);
  return {
    ...initialState,
    ...state,
    settings,
    members: (state?.members || initialState.members).map((member) => ({
      ...member,
      ktpAddress: normalizeAddress(member.ktpAddress),
      domicileAddress: normalizeAddress(member.domicileAddress),
      wajibIuran: member.wajibIuran ?? member.status === 'aktif',
      santunanEligible: member.santunanEligible ?? (member.status === 'meninggal' ? member.previousStatus !== 'pasif' : member.status === 'aktif'),
      verificationStatus: member.verificationStatus || 'approved',
    })),
    blocks: state?.blocks || initialState.blocks,
    graves: (state?.graves || initialState.graves).map((grave) => ({
      occupantType: grave.memberId ? 'anggota' : (grave.status === 'terpakai' ? 'belum_jelas' : ''),
      maintenanceRequired: grave.status === 'terpakai',
      needsVerification: false,
      ...grave,
    })),
    burialRecords: state?.burialRecords || initialState.burialRecords,
    maintenanceBills: state?.maintenanceBills || initialState.maintenanceBills,
    dues: state?.dues || initialState.dues,
    purchases: state?.purchases || initialState.purchases,
    transactions: state?.transactions || initialState.transactions,
    duesCollections: state?.duesCollections || initialState.duesCollections,
    memberChangeRequests: state?.memberChangeRequests || initialState.memberChangeRequests,
    inventory: state?.inventory || initialState.inventory,
    inventoryUsageLogs: state?.inventoryUsageLogs || initialState.inventoryUsageLogs,
    workPlans: state?.workPlans || initialState.workPlans,
    officers: state?.officers || initialState.officers,
    archives: state?.archives || initialState.archives,
  };
}

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? normalizeState(JSON.parse(raw)) : initialState;
  } catch {
    return initialState;
  }
}

function saveState(nextState) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(nextState));
}

function exportCsv(filename, headers, rows) {
  const csv = [headers, ...rows]
    .map((row) => row.map((cell) => `"${String(cell ?? '').replaceAll('"', '""')}"`).join(','))
    .join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${filename}-${today()}.csv`;
  link.click();
  URL.revokeObjectURL(url);
}

function exportJson(filename, payload) {
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${filename}-${today()}.json`;
  link.click();
  URL.revokeObjectURL(url);
}

function LoginScreen({ onLogin, users, rtList }) {
  const loginUsers = useMemo(() => getUsersForLogin(users), [users]);
  const [selectedUserId, setSelectedUserId] = useState(loginUsers[0]?.id || '');
  const [rtScope, setRtScope] = useState(rtList[0] || '01');
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const effectiveSelectedUserId = loginUsers.some((user) => user.id === selectedUserId)
    ? selectedUserId
    : loginUsers[0]?.id || '';

  function submit(e) {
    e?.preventDefault();
    if (!onLogin(effectiveSelectedUserId, pin, rtScope)) {
      setError('PIN pengurus belum sesuai.');
      setPin('');
    }
  }

  return (
    <main className="sinoman-standalone-scope">
      <div className="login-shell">
        <section className="login-panel">
          <div className="login-emblem">
            <img
              src="/logo-sinoman.png"
              alt="Logo Yayasan Sinoman Rajawali"
              style={{ width: 100, height: 100, objectFit: 'contain' }}
              onError={(e) => { e.target.style.display = 'none'; e.target.parentElement.innerText = 'S'; }}
            />
            <span>SURABAYA</span>
          </div>
          <div className="login-bismillah" lang="ar">بِسْمِ اللّٰهِ الرَّحْمٰنِ الرَّحِيْمِ</div>
          <p className="login-copy">Menjaga Amanat. Persiapkan <em>Masa Depan</em> Umat</p>
          <form onSubmit={submit} className="login-form">
            <label htmlFor="user">Peran Pengurus</label>
            <FilterDropdown
              label="Pilih peran pengurus"
              value={effectiveSelectedUserId}
              options={loginUsers.map((user) => ({ value: user.id, label: `${user.name} - ${user.role}` }))}
              onChange={setSelectedUserId}
            />
            {loginUsers.find((user) => user.id === effectiveSelectedUserId)?.role === 'koordinator' && (
              <>
                <label htmlFor="rtScope">RT Koordinator</label>
                <FilterDropdown
                  label="Pilih RT koordinator"
                  value={rtScope}
                  options={rtList.map((rt) => ({ value: rt, label: `RT ${rt}` }))}
                  onChange={setRtScope}
                />
              </>
            )}
            <label htmlFor="pin">PIN</label>
            <input id="pin" value={pin} onChange={(e) => setPin(e.target.value)} type="password" inputMode="numeric" autoFocus placeholder="Masukkan PIN" />
            {error && <p className="form-error">{error}</p>}
            <button type="submit">Masuk</button>
          </form>
        </section>
      </div>
    </main>
  );
}

function StatCard({ label, value, detail, tone, onClick }) {
  return (
    <article
      className={`stat-card ${tone || ''}${onClick ? ' clickable' : ''}`}
      onClick={onClick}
      role={onClick ? 'button' : undefined}
      tabIndex={onClick ? 0 : undefined}
      onKeyDown={(e) => {
        if (!onClick) return;
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onClick();
        }
      }}
    >
      <div className="stat-card-content">
        <span className="stat-card-label">{label}</span>
        <strong className="stat-card-value">{value}</strong>
        {detail && <span className="stat-card-detail">{detail}</span>}
      </div>
    </article>
  );
}

export function SinomanNavIcon({ name }) {
  const common = {
    width: 18,
    height: 18,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 2.2,
    strokeLinecap: 'round',
    strokeLinejoin: 'round',
    'aria-hidden': true,
  };
  const icons = {
    dashboard: <><rect x="3" y="3" width="7" height="7" rx="2" /><rect x="14" y="3" width="7" height="7" rx="2" /><rect x="3" y="14" width="7" height="7" rx="2" /><rect x="14" y="14" width="7" height="7" rx="2" /></>,
    anggota: <><path d="M16 21v-2a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v2" /><circle cx="9.5" cy="7" r="4" /><path d="M22 21v-2a4 4 0 0 0-3-3.87" /><path d="M16 3.13a4 4 0 0 1 0 7.75" /></>,
    kas: <><path d="M20 7H5a2 2 0 0 0 0 4h15v8a2 2 0 0 1-2 2H5a3 3 0 0 1-3-3V6a3 3 0 0 1 3-3h13a2 2 0 0 1 2 2v2Z" /><path d="M16 14h.01" /></>,
    tunggakan: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>,
    kartu: <><rect x="3" y="5" width="18" height="14" rx="2" /><path d="M7 10h4" /><path d="M7 14h7" /><path d="M17 10h.01" /><path d="M17 14h.01" /></>,
    makam: <><path d="M7 20V9a5 5 0 0 1 10 0v11" /><path d="M5 20h14" /><path d="M9.5 14h5" /><path d="M9.5 17h5" /></>,
    penghuni: <><path d="M7 20V9a5 5 0 0 1 10 0v11" /><path d="M5 20h14" /><path d="M9.5 14h5" /><path d="M9.5 17h5" /></>,
    peta: <><path d="M9 18 3 21V6l6-3 6 3 6-3v15l-6 3-6-3Z" /><path d="M9 3v15" /><path d="M15 6v15" /></>,
    laporan: <><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z" /><path d="M14 2v6h6" /><path d="M8 17v-4" /><path d="M12 17v-7" /><path d="M16 17v-2" /></>,
    arsip: <><path d="M3 7h18" /><path d="M5 7l1-3h12l1 3" /><rect x="4" y="7" width="16" height="13" rx="2" /><path d="M9 12h6" /></>,
    inventaris: <><path d="m21 8-9-5-9 5 9 5 9-5Z" /><path d="M3 8v8l9 5 9-5V8" /><path d="M12 13v8" /></>,
    rencana: <><rect x="4" y="3" width="16" height="18" rx="2" /><path d="M9 3v4h6V3" /><path d="m8 14 2.2 2.2L16 10.5" /></>,
    settings: <><path d="M12 15.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7Z" /><path d="M19.4 15a1.7 1.7 0 0 0 .34 1.88l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.7 1.7 0 0 0-1.88-.34 1.7 1.7 0 0 0-1 1.55V21a2 2 0 1 1-4 0v-.09a1.7 1.7 0 0 0-1-1.55 1.7 1.7 0 0 0-1.88.34l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.7 1.7 0 0 0 4.6 15a1.7 1.7 0 0 0-1.55-1H3a2 2 0 1 1 0-4h.09a1.7 1.7 0 0 0 1.55-1 1.7 1.7 0 0 0-.34-1.88l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.7 1.7 0 0 0 9 4.6a1.7 1.7 0 0 0 1-1.55V3a2 2 0 1 1 4 0v.09a1.7 1.7 0 0 0 1 1.55 1.7 1.7 0 0 0 1.88-.34l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.7 1.7 0 0 0 19.4 9c.37.62.98 1 1.55 1H21a2 2 0 1 1 0 4h-.09a1.7 1.7 0 0 0-1.51 1Z" /></>,
    lainnya: <><circle cx="5" cy="12" r="1.5" /><circle cx="12" cy="12" r="1.5" /><circle cx="19" cy="12" r="1.5" /></>,
    logout: <><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" /><path d="M16 17l5-5-5-5" /><path d="M21 12H9" /></>,
  };
  return <svg {...common}>{icons[name] || icons.lainnya}</svg>;
}

function Field({ label, children, style }) {
  return (
    <label style={style}>
      {label}
      {children}
    </label>
  );
}

function normalizeDropdownSearchText(value = '') {
  return String(value || '').toLowerCase().replace(/[^a-z0-9]/g, '');
}

export function FilterDropdown({ value, options, onChange, label, searchable = false, searchPlaceholder = 'Cari...', autoOpenKey = null }) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const dropdownRef = useRef(null);
  const triggerRef = useRef(null);
  const searchRef = useRef(null);
  const selectingRef = useRef(false);
  const optionPressRef = useRef(null);
  const selected = options.find((option) => option.value === value) || options[0];
  const filteredOptions = searchable && search.trim()
    ? options.filter((option) => {
      const optionText = [option.label, option.subLabel, option.searchText].filter(Boolean).join(' ').toLowerCase();
      const queryText = search.trim().toLowerCase();
      return optionText.includes(queryText)
        || normalizeDropdownSearchText(optionText).includes(normalizeDropdownSearchText(queryText));
    })
    : options;

  useEffect(() => {
    if (!open) setSearch('');
  }, [open]);

  useEffect(() => {
    if (searchable && autoOpenKey !== null) {
      setOpen(true);
    }
  }, [autoOpenKey, searchable]);

  useEffect(() => {
    if (open && searchable) {
      requestAnimationFrame(() => searchRef.current?.focus());
    }
  }, [open, searchable]);

  useEffect(() => {
    if (!open) return undefined;

    const closeWhenOutside = (event) => {
      if (!dropdownRef.current?.contains(event.target)) setOpen(false);
    };

    document.addEventListener('pointerdown', closeWhenOutside);
    return () => {
      document.removeEventListener('pointerdown', closeWhenOutside);
    };
  }, [open]);

  const closeDropdown = () => {
    setOpen(false);
    setSearch('');
    requestAnimationFrame(() => {
      if (dropdownRef.current?.contains(document.activeElement)) {
        document.activeElement?.blur?.();
      }
    });
  };

  const selectOption = (option) => {
    if (option.disabled) return;
    onChange(option.value);
    closeDropdown();
  };

  const beginOptionPress = (event, option) => {
    if (event.pointerType !== 'touch') event.preventDefault();
    event.stopPropagation();
    optionPressRef.current = {
      option,
      x: event.clientX || 0,
      y: event.clientY || 0,
    };
  };

  const finishOptionPress = (event, option) => {
    const press = optionPressRef.current;
    optionPressRef.current = null;
    if (!press || press.option.value !== option.value) return;
    const moveX = Math.abs((event.clientX || press.x) - press.x);
    const moveY = Math.abs((event.clientY || press.y) - press.y);
    if (moveX > 12 || moveY > 12) return;
    event.preventDefault();
    event.stopPropagation();
    selectingRef.current = true;
    selectOption(option);
    window.setTimeout(() => {
      selectingRef.current = false;
    }, 0);
  };

  return (
    <div
      ref={dropdownRef}
      className={`filter-dropdown ${open ? 'is-open' : ''}`}
      onBlur={(event) => {
        if (selectingRef.current) return;
        if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
      }}
    >
      <button
        ref={triggerRef}
        type="button"
        className="filter-dropdown__trigger"
        aria-label={label}
        aria-expanded={open}
        onKeyDown={(event) => {
          if (event.key === 'Escape') setOpen(false);
        }}
        onClick={() => setOpen((current) => !current)}
      >
        <span>{selected?.label}</span>
        <span className="filter-dropdown__caret">v</span>
      </button>
      {open && (
        <div className="filter-dropdown__menu" role="listbox">
          {searchable && (
            <input
              ref={searchRef}
              className="filter-dropdown__search"
              value={search}
              placeholder={searchPlaceholder}
              onChange={(event) => setSearch(event.target.value)}
              onClick={(event) => event.stopPropagation()}
            />
          )}
          {filteredOptions.map((option) => (
            <button
              type="button"
              key={option.value}
              className={`filter-dropdown__option ${option.value === value ? 'is-selected' : ''}`}
              disabled={option.disabled}
              onPointerDown={(event) => beginOptionPress(event, option)}
              onPointerUp={(event) => finishOptionPress(event, option)}
              onPointerCancel={() => {
                optionPressRef.current = null;
              }}
              onMouseDown={(event) => {
                event.preventDefault();
                event.stopPropagation();
              }}
              onClick={(event) => {
                event.stopPropagation();
                if (selectingRef.current) return;
                selectOption(option);
              }}
            >
              <span>{option.label}</span>
              {option.subLabel && <small>{option.subLabel}</small>}
            </button>
          ))}
          {filteredOptions.length === 0 && <div className="filter-dropdown__empty">Data tidak ditemukan.</div>}
        </div>
      )}
    </div>
  );
}

function GravePicker({ blocks, graves, value, onChange, blockValue, onBlockChange }) {
  const blockOptions = [
    { value: 'semua', label: 'Semua blok' },
    ...(blocks || []).map((block) => ({ value: block.id, label: block.name || `Blok ${block.code}` })),
  ];
  const filteredGraves = blockValue === 'semua'
    ? graves
    : graves.filter((grave) => grave.blockId === blockValue);
  const graveOptions = [
    { value: '', label: filteredGraves.length ? 'Pilih makam' : 'Tidak ada makam' },
    ...filteredGraves.map((grave) => ({ value: grave.id, label: `${grave.number} - ${grave.status}` })),
  ];

  function changeBlock(nextBlockId) {
    onBlockChange(nextBlockId);
    const selectedGrave = graves.find((grave) => grave.id === value);
    if (nextBlockId !== 'semua' && selectedGrave?.blockId !== nextBlockId) {
      onChange('');
    }
  }

  return (
    <div className="grave-picker">
      <FilterDropdown label="Filter blok makam" value={blockValue} options={blockOptions} onChange={changeBlock} />
      <FilterDropdown label="Pilih nomor makam" value={value} options={graveOptions} onChange={onChange} />
    </div>
  );
}

function RtInput({ value, onChange, disabled = false }) {
  return (
    <input
      value={value}
      disabled={disabled}
      required={!disabled}
      inputMode="numeric"
      maxLength="2"
      placeholder="01"
      onChange={(e) => onChange(e.target.value.replace(/\D/g, '').slice(0, 2))}
      onBlur={(e) => onChange(normalizeRt(e.target.value))}
    />
  );
}

function formatAddress(address) {
  if (!address) return '-';
  const parts = [
    address.street,
    address.rt || address.rw ? `RT ${address.rt || '-'} / RW ${address.rw || '-'}` : '',
    address.village,
    address.district,
    address.city,
  ].filter(Boolean);
  return parts.length ? parts.join(', ') : '-';
}

function formatBlockAddress(member = {}) {
  const address = member.domicileSameAsKtp === false && member.domicileAddress?.street
    ? member.domicileAddress
    : member.ktpAddress;
  const block = String(address?.street || '').trim();
  return block ? `Blok ${block.replace(/^blok\s+/i, '')}` : '';
}

const emptyAddress = () => ({ street: '', rt: '', rw: '', village: '', district: '', city: '' });
const defaultSinomanAddress = (rt = '') => ({
  street: 'Wisma Lidah Kulon',
  rt: normalizeRt(rt),
  rw: '04',
  village: 'Bangkingan',
  district: 'Lakarsantri',
  city: 'Surabaya',
});

function getNextMemberNumber(members = [], rt = '') {
  const usedNumbers = new Set(members.map((member) => String(member.number || '').trim()).filter(Boolean));
  const maxSerial = members.reduce((max, member) => {
    const match = String(member.number || '').trim().match(/^SR-(?:\d{2}-)?(\d+)$/i);
    return match ? Math.max(max, Number(match[1]) || 0) : max;
  }, 0);
  let serial = maxSerial + 1;
  const normalizedRt = normalizeRt(rt) || '00';
  let candidate = `SR-${normalizedRt}-${String(serial).padStart(3, '0')}`;
  while (usedNumbers.has(candidate)) {
    serial += 1;
    candidate = `SR-${normalizedRt}-${String(serial).padStart(3, '0')}`;
  }
  return candidate;
}

function getAvailableGravesFromBlocks(state, currentMemberId = '') {
  const mapGraves = (state.graves || [])
    .filter((grave) => grave.mapPlotId && (grave.blockId || grave.number))
    .filter((grave) => grave.status !== 'terpakai' || grave.memberId === currentMemberId)
    .sort((a, b) => String(a.number || '').localeCompare(String(b.number || ''), 'id-ID', { numeric: true }));
  if (mapGraves.length) return mapGraves;

  const existingBySlot = new Map((state.graves || []).map((grave) => [`${grave.blockId}:${grave.number}`, grave]));
  return (state.blocks || []).flatMap((block) => {
    const capacity = (Number(block.rows) || 0) * (Number(block.cols) || 0);
    return Array.from({ length: capacity }, (_, index) => {
      const number = `${block.code}-${String(index + 1).padStart(2, '0')}`;
      const existing = existingBySlot.get(`${block.id}:${number}`);
      if (existing) {
        return existing.status !== 'terpakai' || existing.memberId === currentMemberId ? existing : null;
      }
      return {
        id: `mk_${block.code.toLowerCase()}_${String(index + 1).padStart(2, '0')}`,
        blockId: block.id,
        number,
        status: 'tersedia',
        memberId: '',
        deceasedName: '',
        deathDate: '',
        heirName: '',
        maintenanceRequired: false,
        notes: '',
        isGenerated: true,
      };
    }).filter(Boolean);
  });
}

  const memberChangeFieldLabels = {
  number: 'Nomor anggota',
  name: 'Nama',
  phone: 'HP',
  birthDate: 'Tanggal lahir',
  ktpAddress: 'Alamat KTP',
  domicileAddress: 'Alamat domisili',
  joinedAt: 'Tanggal bergabung',
  notes: 'Catatan',
  landStatus: 'Status lahan',
  landTotal: 'Harga lahan',
  status: 'Status anggota',
  wajibIuran: 'Wajib iuran',
  passiveReason: 'Alasan pasif',
  passiveNote: 'Keterangan pasif',
  passiveCurrentAddress: 'Alamat sekarang',
  deathDate: 'Tanggal meninggal',
  buriedAtRw04: 'Dimakamkan di RW 04',
  graveId: 'Nomor makam',
  heirs: 'Ahli waris',
  heirName: 'Ahli waris utama',
  heirPhone: 'HP ahli waris',
  photo: 'Foto anggota',
};

function stringifyMemberChangeValue(value, state) {
  if (value === undefined) return '-';
  if (value === null || value === '') return '-';
  if (typeof value === 'boolean') return value ? 'Ya' : 'Tidak';
  if (Array.isArray(value)) {
    if (!value.length) return '-';
    return value.map((item) => item?.name || item?.relation || item?.phone || '').filter(Boolean).join(', ') || `${value.length} data`;
  }
  if (typeof value === 'object') {
    if ('line' in value || 'rt' in value || 'rw' in value) return formatAddress(value) || '-';
    return '-';
  }
  if (['kemauan_sendiri', 'pindah_luar_kota', 'lainnya'].includes(String(value))) {
    return formatPassiveReason(String(value));
  }
  if (String(value).startsWith('mk_')) {
    const grave = state?.graves?.find((item) => item.id === value);
    return grave?.number || String(value);
  }
  return String(value);
}

function getLegacyMemberProof(member) {
  return member?.auditMetadata?.legacyProof || null;
}

function getMemberChangeRows(request, member, state) {
  if (request?.type === 'member_registration') {
    const proposed = request?.proposedData || {};
    return [
      { key: 'name', label: 'Nama', value: proposed.name || request.memberName || '-' },
      { key: 'birthDate', label: 'Tanggal lahir', value: proposed.birthDate ? formatDate(proposed.birthDate) : '-' },
      { key: 'phone', label: 'HP', value: proposed.phone || '-' },
      { key: 'address', label: 'Alamat', value: formatAddress(proposed.ktpAddress) },
      { key: 'paymentPlan', label: 'Pembayaran lahan', value: `${proposed.paymentPlan === 'installment' ? 'Cicilan' : 'Sekaligus'} - ${rupiah.format(Number(proposed.landTotal || state?.settings?.hargaLahan || 0))}` },
      { key: 'notes', label: 'Keterangan', value: proposed.notes || '-' },
    ];
  }
  const proposed = request?.proposedData || {};
  const memberPurchase = (state?.purchases || []).find((purchase) => purchase.memberId === request?.memberId);
  const memberGrave = (state?.graves || []).find((grave) => grave.memberId === request?.memberId && grave.status === 'terpakai');
  const getBeforeValue = (key) => {
    if (key === 'landStatus') return member?.landStatus ?? (memberPurchase?.paymentMode === 'historical_paid' ? 'historical_paid' : memberPurchase ? 'tracked' : 'unset');
    if (key === 'landTotal') return member?.landTotal ?? memberPurchase?.total ?? 0;
    if (key === 'buriedAtRw04') return member?.buriedAtRw04 ?? Boolean(memberGrave?.id);
    if (key === 'graveId') return member?.graveId || memberGrave?.id || '';
    return member?.[key];
  };
  return Object.entries(memberChangeFieldLabels)
    .map(([key, label]) => {
      if (!Object.prototype.hasOwnProperty.call(proposed, key)) return null;
      const before = stringifyMemberChangeValue(getBeforeValue(key), state);
      const after = key === 'graveId' && proposed.graveDraft?.number
        ? proposed.graveDraft.number
        : stringifyMemberChangeValue(proposed[key], state);
      if (before === after) return null;
      return { key, label, before, after };
    })
    .filter(Boolean);
}

const passiveReasonOptions = [
  { value: '', label: 'Pilih alasan pasif' },
  { value: 'kemauan_sendiri', label: 'Atas kemauan sendiri' },
  { value: 'pindah_luar_kota', label: 'Pindah luar kota' },
  { value: 'lainnya', label: 'Lainnya' },
];

function formatPassiveReason(value) {
  return passiveReasonOptions.find((option) => option.value === value)?.label || value || '-';
}

function normalizeMemberChangeCompareValue(value) {
  if (value === undefined || value === null) return '';
  if (Array.isArray(value)) {
    return JSON.stringify(value.map((item) => ({
      memberId: item?.memberId || '',
      name: String(item?.name || '').trim(),
      relation: String(item?.relation || '').trim(),
      phone: String(item?.phone || '').trim(),
    })));
  }
  if (typeof value === 'object') {
    return JSON.stringify(value);
  }
  return String(value);
}

function filterChangedMemberUpdates(updates, selectedMember, state, originalForm = null) {
  const memberPurchase = (state?.purchases || []).find((purchase) => purchase.memberId === selectedMember?.id);
  const memberGrave = (state?.graves || []).find((grave) => grave.memberId === selectedMember?.id && grave.status === 'terpakai');
  const beforeValue = (key) => {
    if (originalForm && key in originalForm) return originalForm[key];
    if (key === 'landStatus') return memberPurchase?.paymentMode === 'historical_paid' ? 'historical_paid' : memberPurchase ? 'tracked' : 'unset';
    if (key === 'landTotal') return memberPurchase?.total || 0;
    if (key === 'buriedAtRw04') return Boolean(memberGrave?.id);
    if (key === 'graveId') return memberGrave?.id || '';
    if (key === 'graveDraft') return updates.graveId ? updates.graveDraft : null;
    return selectedMember?.[key];
  };

  return Object.fromEntries(Object.entries(updates).filter(([key, value]) => {
    if (key === 'graveDraft') return updates.graveId && beforeValue('graveId') !== updates.graveId;
    return normalizeMemberChangeCompareValue(beforeValue(key)) !== normalizeMemberChangeCompareValue(value);
  }));
}

export function Dashboard({ state, summary, setActiveTab, currentRole, setCemeteryFilter, setMemberFilterPreset }) {
  const mapTotalCapacity = createCemeteryPlots().length;
  const mappedBlockGraves = state.graves.filter((grave) => grave.mapPlotId && (grave.blockId || grave.number));
  const legacyGraveCapacity = state.blocks.reduce((sum, block) => sum + ((Number(block.rows) || 0) * (Number(block.cols) || 0)), 0);
  const totalGraveCapacity = mapTotalCapacity || legacyGraveCapacity;
  const capacityGraves = mappedBlockGraves.length ? mappedBlockGraves : state.graves;
  const usedGraves = capacityGraves.filter((grave) => grave.status === 'terpakai').length;
  const verificationGraves = capacityGraves.filter((grave) => grave.needsVerification).length;
  const unavailableGraves = capacityGraves.filter((grave) => grave.status === 'terpakai' || grave.needsVerification).length;
  const availableGraves = Math.max(0, totalGraveCapacity - unavailableGraves);
  const graveChartMax = Math.max(1, totalGraveCapacity, usedGraves, verificationGraves, availableGraves);
  const graveChartRows = [
    ['capacity', 'Perkiraan Kapasitas', totalGraveCapacity],
    ['available', 'Perkiraan Tersedia', availableGraves],
    ['blocked', 'Sudah Jadi Blok', mappedBlockGraves.length],
    ['used', 'Petak Terpakai', usedGraves],
    ['verification', 'Perlu Verifikasi', verificationGraves],
  ];
  const stackableGraves = state.graves.filter(canStackGrave).length;
  const currentPeriod = String(currentYear());
  const noResponsibleGraves = state.graves.filter((grave) => {
    const record = state.burialRecords?.find((item) => item.graveId === grave.id);
    return grave.status === 'terpakai' && !String(record?.responsibleName || record?.responsibleMemberId || grave.heirName || grave.responsibleMemberId || '').trim();
  }).length;
  const incompleteMembers = state.members.filter(isMemberIncomplete).length;
  const pendingMemberProposals = state.members.filter((member) => member.verificationStatus === 'pending').length;
  const pendingMemberChanges = (state.memberChangeRequests || []).filter((request) => request.status === 'pending').length;
  const pendingDuesCollections = (state.duesCollections || []).filter((batch) => batch.status === 'submitted').length;
  const deceasedMemberIds = new Set(state.members.filter((member) => member.status === 'meninggal').map((member) => member.id));
  const maintenancePaidDeceasedIds = new Set();

  (state.maintenanceBills || [])
    .filter((bill) => bill.status === 'paid' && bill.period === currentPeriod)
    .forEach((bill) => {
      const record = state.burialRecords?.find((item) => item.id === bill.burialRecordId || item.graveId === bill.graveId);
      const grave = state.graves.find((item) => item.id === bill.graveId);
      const memberId = record?.memberId || grave?.memberId || '';
      if (deceasedMemberIds.has(memberId)) {
        maintenancePaidDeceasedIds.add(memberId);
      }
    });

  (state.dues || [])
    .filter((due) => due.type === 'pemeliharaan' && due.period === currentPeriod)
    .forEach((due) => {
      if (deceasedMemberIds.has(due.memberId)) {
        maintenancePaidDeceasedIds.add(due.memberId);
      }
    });
  const memberStatusCounts = {
    total: state.members.length,
    active: state.members.filter((member) => member.status === 'aktif').length,
    passive: state.members.filter((member) => member.status === 'pasif').length,
    deceased: state.members.filter((member) => member.status === 'meninggal').length,
  };
  const memberStatusBase = Math.max(1, memberStatusCounts.total);
  const memberStatusRows = [
    ['active', 'Aktif', memberStatusCounts.active],
    ['passive', 'Pasif', memberStatusCounts.passive],
    ['deceased', 'Meninggal', memberStatusCounts.deceased],
  ];
  const memberStatusSegments = memberStatusRows
    .filter(([, , value]) => value > 0)
    .reduce((segments, [key, label, value]) => {
      const previous = segments[segments.length - 1];
      const start = previous ? previous.end : 0;
      const share = value / memberStatusBase;
      const end = start + share;
      segments.push({
        key,
        label,
        value,
        percent: share * 100,
        dash: `${Math.max(0, (share * 100) - 2.6)} 100`,
        offset: `${-(start * 100)}px`,
        end,
      });
      return segments;
    }, []);
  const memberRtList = [
    ...new Set([
      ...normalizeRtList(state.settings?.rtList || []),
      ...state.members.map((member) => normalizeRt(member.ktpAddress?.rt || member.domicileAddress?.rt)),
    ].filter(Boolean)),
  ].sort((a, b) => Number(a) - Number(b));
  const memberRtRows = memberRtList.map((rt) => {
    const rtMembers = state.members.filter((member) => (
      normalizeRt(member.ktpAddress?.rt || member.domicileAddress?.rt) === rt
    ));
    return {
      rt,
      total: rtMembers.length,
      active: rtMembers.filter((member) => member.status === 'aktif').length,
      passive: rtMembers.filter((member) => member.status === 'pasif').length,
      deceased: rtMembers.filter((member) => member.status === 'meninggal').length,
    };
  });
  const memberRtChartMax = Math.max(1, ...memberRtRows.map((row) => row.total));
  const [selectedMemberRt, setSelectedMemberRt] = useState('');
  const selectedMemberRtRow = memberRtRows.find((row) => row.rt === selectedMemberRt);

  return (
    <>
      <section className="member-status-chart" aria-label="Komposisi status anggota">
        <h2 className="member-status-chart__title">Komposisi Anggota</h2>
        <div className="member-status-chart__visual" aria-hidden="true">
          <svg className="member-status-chart__donut" viewBox="0 0 200 200" role="img">
            <circle className="member-status-chart__donut-base" cx="100" cy="100" r="62" />
            {memberStatusSegments.map((segment) => (
              <circle
                key={segment.key}
                className={`member-status-chart__arc ${segment.key}`}
                cx="100"
                cy="100"
                r="62"
                pathLength="100"
                strokeDasharray={segment.dash}
                strokeDashoffset={segment.offset}
              />
            ))}
            <circle className="member-status-chart__donut-hole" cx="100" cy="100" r="42" />
            <text className="member-status-chart__center" x="100" y="107">{memberStatusCounts.total}</text>
          </svg>
        </div>
        <div className="member-status-chart__legend">
          {memberStatusSegments.map((segment) => (
            <span className={`member-status-chart__legend-item ${segment.key}`} key={`${segment.key}-legend`}>
              <i />
              {segment.label} {segment.value} ({segment.percent.toFixed(segment.percent >= 10 ? 0 : 1)}%)
            </span>
          ))}
        </div>
      </section>

      <section className="stats-grid grid-2x2">
        <StatCard label="Total Anggota" value={state.members.length} tone="total" icon="👥" />
        <StatCard label="Anggota Aktif" value={state.members.filter((m) => m.status === 'aktif').length} tone="active" icon="✅" />
        <StatCard label="Anggota Pasif" value={state.members.filter((m) => m.status === 'pasif').length} tone="passive" icon="⚠️" />
        <StatCard label="Anggota Meninggal" value={state.members.filter((m) => m.status === 'meninggal').length} tone="deceased" icon="🤍" />
      </section>

      <section className="grave-capacity-chart" aria-label="Ringkasan kapasitas makam">
          {graveChartRows.map(([key, label, value]) => (
            <div className="grave-capacity-chart__row" key={key}>
              <div className="grave-capacity-chart__meta">
                <span>{label}</span>
                <strong>{value}</strong>
              </div>
              <div className="grave-capacity-chart__track">
                <span
                  className={`grave-capacity-chart__bar ${key}`}
                  style={{ width: `${Math.max(4, (value / graveChartMax) * 100)}%` }}
                />
              </div>
            </div>
          ))}
      </section>

      <section className="rt-member-chart" aria-label="Anggota per RT">
        <div className="rt-member-chart__heading">
          <h2>Anggota per RT</h2>
          <div className="rt-member-chart__legend" aria-label="Legenda anggota per RT">
            <span className="total"><i />Total</span>
            <span className="active"><i />Aktif</span>
            <span className="passive"><i />Pasif</span>
            <span className="deceased"><i />Meninggal</span>
          </div>
        </div>
        <div className="rt-member-chart__plot">
          {memberRtRows.map((row) => {
            const totalHeight = Math.max(row.total > 0 ? 8 : 0, (row.total / memberRtChartMax) * 100);
            const activeHeight = row.total ? (row.active / row.total) * 100 : 0;
            const passiveHeight = row.total ? (row.passive / row.total) * 100 : 0;
            const deceasedHeight = row.total ? (row.deceased / row.total) * 100 : 0;
            return (
              <div className={`rt-member-chart__item ${selectedMemberRt === row.rt ? 'is-selected' : ''}`} key={row.rt}>
                <div className="rt-member-chart__value">{row.total}</div>
                <div className="rt-member-chart__bar-wrap">
                  <button
                    type="button"
                    className="rt-member-chart__bar total"
                    style={{ height: `${totalHeight}%` }}
                    title={`RT ${row.rt}: ${row.total} total, ${row.active} aktif, ${row.passive} pasif, ${row.deceased} meninggal`}
                    aria-label={`Detail RT ${row.rt}: ${row.total} total, ${row.active} aktif, ${row.passive} pasif, ${row.deceased} meninggal`}
                    aria-pressed={selectedMemberRt === row.rt}
                    onClick={() => setSelectedMemberRt((current) => (current === row.rt ? '' : row.rt))}
                  >
                    <span className="rt-member-chart__segment deceased" style={{ height: `${deceasedHeight}%` }} />
                    <span className="rt-member-chart__segment passive" style={{ height: `${passiveHeight}%` }} />
                    <span className="rt-member-chart__segment active" style={{ height: `${activeHeight}%` }} />
                  </button>
                </div>
                <div className="rt-member-chart__label">RT {Number(row.rt)}</div>
              </div>
            );
          })}
        </div>
        {selectedMemberRtRow && (
          <div className="rt-member-chart__detail" role="status">
            <strong>RT {Number(selectedMemberRtRow.rt)}</strong>
            <span>Total {selectedMemberRtRow.total}</span>
            <span>Aktif {selectedMemberRtRow.active}</span>
            <span>Pasif {selectedMemberRtRow.passive}</span>
            <span>Meninggal {selectedMemberRtRow.deceased}</span>
          </div>
        )}
      </section>

      {currentRole !== 'koordinator' && (
        <section className="stats-grid grid-2x2 dashboard-alert-grid">
          <StatCard
            label="Bisa Ditumpuk > 3 Tahun"
            value={stackableGraves}
            tone="grave-stackable"
            icon="3"
            onClick={() => {
              setCemeteryFilter('stackable');
              setActiveTab('makam');
            }}
          />
          <StatCard
            label="Meninggal Bayar Pemeliharaan"
            value={maintenancePaidDeceasedIds.size}
            tone="maintenance-paid"
          />
          <StatCard
            label="Makam Belum Ada PJ"
            value={noResponsibleGraves}
            tone="grave-alert"
            icon="PJ"
            onClick={() => {
              setCemeteryFilter('noResponsible');
              setActiveTab('makam');
            }}
          />
          <StatCard
            label="Data Anggota Belum Lengkap"
            value={incompleteMembers}
            tone="data-alert"
            icon="!"
            onClick={() => {
              setMemberFilterPreset(`incomplete-${Date.now()}`);
              setActiveTab('anggota');
            }}
          />
          {currentRole === 'pengurus' && (
            <>
              <StatCard
                label="Usulan Anggota Menunggu Verifikasi"
                value={pendingMemberProposals}
                tone="proposal-alert"
                icon="OK"
                onClick={() => {
                  setMemberFilterPreset(`pending-${Date.now()}`);
                  setActiveTab('anggota');
                }}
              />
              <StatCard
                label="Perubahan Data Menunggu Approval"
                value={pendingMemberChanges}
                tone="proposal-alert"
                icon="UP"
                onClick={() => {
                  setMemberFilterPreset(`changes-${Date.now()}`);
                  setActiveTab('anggota');
                }}
              />
            </>
          )}
          {currentRole === 'bendahara' && (
            <StatCard
              label="Setoran RT Menunggu Diterima"
              value={pendingDuesCollections}
              tone="proposal-alert"
              icon="Rp"
              onClick={() => setActiveTab('kas')}
            />
          )}
        </section>
      )}

    </>
  );
}

function ArrearsList({ rows, emptyText, render }) {
  const [page, setPage] = useState(1);
  const pageSize = 5;
  const totalPages = Math.max(1, Math.ceil(rows.length / pageSize));
  const currentPage = Math.min(page, totalPages);
  const startIndex = (currentPage - 1) * pageSize;
  const visibleRows = rows.slice(startIndex, startIndex + pageSize);
  const pageNumbers = Array.from({ length: totalPages }, (_, index) => index + 1).filter((number) => (
    totalPages <= 5 || number === 1 || number === totalPages || Math.abs(number - currentPage) <= 1
  ));

  useEffect(() => {
    setPage(1);
  }, [rows.length]);

  function goToPage(nextPage) {
    setPage(Math.max(1, Math.min(totalPages, nextPage)));
  }

  return (
    <div className="tunggakan-list">
      {visibleRows.map(render)}
      {rows.length === 0 && <div className="empty-state compact">{emptyText}</div>}
      {rows.length > pageSize && (
        <div className="pagination-bar">
          <span className="pagination-info">
            Menampilkan {startIndex + 1}-{Math.min(startIndex + pageSize, rows.length)} dari {rows.length} data
          </span>
          <div className="pagination-pages" aria-label="Halaman tunggakan">
            <button type="button" className="page-button" disabled={currentPage === 1} onClick={() => goToPage(currentPage - 1)}>
              Prev
            </button>
            {pageNumbers.map((number, index) => (
              <button
                key={`${number}-${index}`}
                type="button"
                className={`page-button ${number === currentPage ? 'is-active' : ''}`}
                onClick={() => goToPage(number)}
              >
                {number}
              </button>
            ))}
            <button type="button" className="page-button" disabled={currentPage === totalPages} onClick={() => goToPage(currentPage + 1)}>
              Next
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function monthPeriodsBetween(startDate, endPeriod = today().slice(0, 7), minimumStartPeriod = '') {
  const candidatePeriods = [
    String(startDate || endPeriod).slice(0, 7),
    String(minimumStartPeriod || '').slice(0, 7),
  ].filter(Boolean).sort();
  const startPeriod = candidatePeriods[candidatePeriods.length - 1] || endPeriod;
  const [startYear, startMonth] = startPeriod.split('-').map(Number);
  const [endYear, endMonth] = endPeriod.split('-').map(Number);
  if (!startYear || !startMonth || !endYear || !endMonth) return [endPeriod];
  const periods = [];
  const cursor = new Date(startYear, startMonth - 1, 1);
  const end = new Date(endYear, endMonth - 1, 1);
  while (cursor <= end) {
    periods.push(`${cursor.getFullYear()}-${String(cursor.getMonth() + 1).padStart(2, '0')}`);
    cursor.setMonth(cursor.getMonth() + 1);
  }
  return periods.reverse();
}

function previousMonthPeriod(period = today().slice(0, 7)) {
  const [year, month] = String(period || today().slice(0, 7)).split('-').map(Number);
  if (!year || !month) return '';
  const cursor = new Date(year, month - 2, 1);
  return `${cursor.getFullYear()}-${String(cursor.getMonth() + 1).padStart(2, '0')}`;
}

export function TunggakanPage({ state, onPayMaintenancePeriods, currentRole = 'bendahara', currentUser, rtScope = '', onSubmitDuesCollection }) {
  const [period, setPeriod] = useState(today().slice(0, 7));
  const coordinatorRt = currentRole === 'koordinator' ? normalizeRt(rtScope) : '';
  const [monthlyRtFilter, setMonthlyRtFilter] = useState(coordinatorRt || 'semua');
  const [paymentDraft, setPaymentDraft] = useState(null);
  const canRecordFinalPayments = currentRole === 'bendahara';
  const canRecordMaintenance = currentRole === 'bendahara' || (currentRole === 'koordinator' && coordinatorRt);
  const canSeeManagementStats = currentRole !== 'koordinator';
  const showMaintenancePanel = currentRole !== 'koordinator';
  const getMemberRt = (member) => normalizeRt(member?.ktpAddress?.rt || member?.domicileAddress?.rt);
  const isInCoordinatorScope = (member) => !coordinatorRt || getMemberRt(member) === coordinatorRt;
  const periods = [...new Set([
    period,
    today().slice(0, 7),
    ...(state.dues || []).filter((due) => due.type === 'bulanan').map((due) => due.period).filter(Boolean),
  ])].sort().reverse();
  const livingMembers = state.members.filter((member) => member.status === 'aktif' && member.wajibIuran !== false && isInCoordinatorScope(member));
  const monthlyArrearsEndPeriod = previousMonthPeriod(period);
  const monthlyUnpaidPeriods = (member, endPeriod = monthlyArrearsEndPeriod) => {
    const duesStartPeriod = String(state.settings.monthlyDuesStartPeriod || today().slice(0, 7)).slice(0, 7);
    const startPeriod = member.membershipType === 'baru'
      ? [duesStartPeriod, String(member.joinedAt || duesStartPeriod).slice(0, 7)].filter(Boolean).sort().pop()
      : duesStartPeriod;
    return monthPeriodsBetween(
      startPeriod,
      endPeriod,
      duesStartPeriod,
    )
      .filter((item) => !(state.dues || []).some((due) => due.type === 'bulanan' && due.memberId === member.id && due.period === item));
  };
  const monthlyUnpaid = livingMembers.filter((member) => (
    monthlyUnpaidPeriods(member).length > 0
  ));
  const monthlyRtList = normalizeRtList(state.settings.rtList);
  const effectiveMonthlyRtFilter = coordinatorRt || (
    monthlyRtFilter === 'semua' || monthlyRtList.includes(monthlyRtFilter)
      ? monthlyRtFilter
      : 'semua'
  );
  const monthlyRtOptions = [
    ...(coordinatorRt ? [] : [{ value: 'semua', label: 'Semua RT' }]),
    ...monthlyRtList.map((rt) => ({ value: rt, label: `RT ${rt}` })),
  ].filter((option) => !coordinatorRt || option.value === coordinatorRt);
  const filteredMonthlyUnpaid = monthlyUnpaid.filter((member) => (
    effectiveMonthlyRtFilter === 'semua'
      || getMemberRt(member) === effectiveMonthlyRtFilter
  ));
  const pendingMaintenanceKeys = new Set();
  (state.duesCollections || [])
    .filter((batch) => ['draft', 'submitted'].includes(batch.status))
    .forEach((batch) => (batch.items || [])
      .filter((item) => item.type === 'pemeliharaan')
      .forEach((item) => pendingMaintenanceKeys.add(`${item.graveId}:${item.period}`)));
  const rawMaintenanceRows = state.graves
    .filter((grave) => grave.status === 'terpakai' && grave.maintenanceRequired !== false)
    .map((grave) => {
      const record = state.burialRecords?.find((item) => item.graveId === grave.id);
      const member = state.members.find((item) => item.id === (record?.memberId || grave.memberId));
      const responsibleMember = state.members.find((item) => item.id === (record?.responsibleMemberId || grave.responsibleMemberId));
      const linkedFamilyMembers = findLivingHouseholdMembers(state.members, member);
      const linkedResponsibleMember = responsibleMember || linkedFamilyMembers[0] || null;
      const isPeriodPaid = (targetPeriod) => {
        const periodKeys = getMaintenancePeriodKeys(targetPeriod, grave, record, member);
        const periodBill = findMaintenanceBillForPeriod(state.maintenanceBills, grave, record, member, targetPeriod);
        return periodBill?.status === 'paid' || (state.dues || []).some((due) => due.type === 'pemeliharaan' && periodKeys.includes(String(due.period || '')) && (due.graveId === grave.id || due.memberId === member?.id));
      };
      const allPeriods = getMaintenanceYearsForGrave(state.settings, grave, record, member);
      const unpaidPeriods = allPeriods.filter((item) => !isPeriodPaid(item));
      const pendingPeriods = unpaidPeriods.filter((item) => pendingMaintenanceKeys.has(`${grave.id}:${item}`));
      const payablePeriods = unpaidPeriods.filter((item) => !pendingMaintenanceKeys.has(`${grave.id}:${item}`));
      const everPaid = (state.maintenanceBills || []).some((item) => item.graveId === grave.id && item.status === 'paid')
        || (state.dues || []).some((due) => due.type === 'pemeliharaan' && (due.graveId === grave.id || due.memberId === member?.id));
      const hasDuePeriods = allPeriods.length > 0;
      const latestBill = (state.maintenanceBills || [])
        .filter((item) => item.graveId === grave.id)
        .sort((a, b) => String(b.period || '').localeCompare(String(a.period || '')))[0];
      const amount = Number(latestBill?.amount || state.settings.iuranPemeliharaan || 0);
      const payerName = latestBill?.payerName || record?.responsibleName || responsibleMember?.name || linkedResponsibleMember?.name || grave.heirName || member?.heirName || '';
      return {
        grave,
        record,
        member,
        responsibleMember: linkedResponsibleMember,
        explicitResponsibleMember: responsibleMember,
        linkedFamilyMembers,
        linkedByHousehold: !responsibleMember && Boolean(linkedResponsibleMember),
        bill: latestBill,
        paid: hasDuePeriods && everPaid && unpaidPeriods.length === 0,
        everPaid,
        hasDuePeriods,
        unpaidPeriods,
        pendingPeriods,
        payablePeriods,
        payerName,
        payerPhone: latestBill?.responsiblePhone || record?.responsiblePhone || responsibleMember?.phone || linkedResponsibleMember?.phone || grave.heirPhone || member?.heirPhone || '',
        rt: getMemberRt(member) || getMemberRt(linkedResponsibleMember),
        amount,
        unpaidTotal: unpaidPeriods.length * amount,
      };
    });
  const maintenanceRows = rawMaintenanceRows.filter((row) => !coordinatorRt || row.rt === coordinatorRt);
  const maintenancePaid = maintenanceRows.filter((row) => row.member?.status === 'meninggal' && row.paid);
  const maintenanceUnpaid = maintenanceRows.filter((row) => row.member?.status === 'meninggal' && row.hasDuePeriods && row.unpaidPeriods.length > 0);
  const maintenanceNeverPaid = maintenanceRows.filter((row) => row.member?.status === 'meninggal' && !row.everPaid);
  const noResponsible = maintenanceRows.filter((row) => !String(row.payerName || '').trim());
  const maintenanceFullyPaid = maintenanceRows.filter((row) => row.paid);
  const maintenanceHasArrears = maintenanceRows.filter((row) => row.unpaidPeriods.length > 0);
  const priorityRows = maintenanceRows
    .filter((row) => !String(row.payerName || '').trim() || !row.everPaid || row.unpaidPeriods.length > 0)
    .sort((a, b) => {
      const aNoPj = !String(a.payerName || '').trim() ? 1 : 0;
      const bNoPj = !String(b.payerName || '').trim() ? 1 : 0;
      if (aNoPj !== bNoPj) return bNoPj - aNoPj;
      if (a.everPaid !== b.everPaid) return a.everPaid ? 1 : -1;
      return b.unpaidPeriods.length - a.unpaidPeriods.length || a.grave.number.localeCompare(b.grave.number);
    });
  const selectedPaymentRow = paymentDraft ? maintenanceRows.find((row) => row.grave.id === paymentDraft.graveId) : null;
  const selectedPaymentAmount = selectedPaymentRow ? Number(selectedPaymentRow.amount || state.settings.iuranPemeliharaan || 0) : 0;
  const selectedPaymentTotal = selectedPaymentAmount * (paymentDraft?.periods?.length || 0);
  const estimatedMonthlyArrearsCount = livingMembers.reduce(
    (total, member) => total + monthlyUnpaidPeriods(member).length,
    0,
  );
  const estimatedMaintenanceArrearsCount = maintenanceRows.reduce(
    (total, row) => total + row.unpaidPeriods.length,
    0,
  );
  const estimatedTotalArrearsCount = estimatedMonthlyArrearsCount + estimatedMaintenanceArrearsCount;
  const estimatedMonthlyArrears = livingMembers.reduce(
    (total, member) => total + (monthlyUnpaidPeriods(member).length * (Number(state.settings.iuranBulanan) || 0)),
    0,
  );
  const estimatedMaintenanceArrears = maintenanceRows.reduce(
    (total, row) => total + Number(row.unpaidTotal || 0),
    0,
  );
  const estimatedTotalArrears = estimatedMonthlyArrears + estimatedMaintenanceArrears;
  const monthlyEvaluationStartPeriod = String(state.settings.monthlyDuesStartPeriod || today().slice(0, 7)).slice(0, 7);
  const monthlyEvaluationEndPeriod = previousMonthPeriod(period);
  const evaluationRangePeriods = monthlyEvaluationEndPeriod >= monthlyEvaluationStartPeriod
    ? monthPeriodsBetween(monthlyEvaluationStartPeriod, monthlyEvaluationEndPeriod, monthlyEvaluationStartPeriod).reverse()
    : [];
  const hasMonthlyPayment = (memberId, targetPeriod) => (state.dues || []).some((due) => (
    due.type === 'bulanan' && due.memberId === memberId && due.period === targetPeriod
  ));
  const unpaidMonthlyStreak = (member) => {
    let streak = [];
    for (const targetPeriod of evaluationRangePeriods) {
      if (hasMonthlyPayment(member.id, targetPeriod)) {
        streak = [];
        continue;
      }
      streak.push(targetPeriod);
      if (streak.length >= 3) return streak.slice(-3);
    }
    return [];
  };
  const passivePaidRows = state.members
    .filter((member) => member.status === 'pasif' && isInCoordinatorScope(member))
    .flatMap((member) => (state.dues || [])
      .filter((due) => due.type === 'bulanan' && due.memberId === member.id)
      .map((due) => ({ member, due })))
    .sort((a, b) => (
      String(b.due.period || '').localeCompare(String(a.due.period || ''))
      || String(a.member.number || '').localeCompare(String(b.member.number || ''), 'id', { numeric: true })
    ));
  const activeThreeMonthUnpaidRows = state.members
    .filter((member) => member.status === 'aktif' && member.wajibIuran !== false && isInCoordinatorScope(member))
    .map((member) => ({ member, periods: unpaidMonthlyStreak(member) }))
    .filter((row) => row.periods.length >= 3);

  function openMaintenancePayment(row) {
    if (!canRecordMaintenance) return;
    setPaymentDraft({
      graveId: row.grave.id,
      periods: row.payablePeriods.slice(),
      officer: currentRole === 'koordinator' ? (currentUser?.name || `Koordinator RT ${coordinatorRt}`) : 'Bendahara',
      notes: '',
    });
  }

  function togglePaymentPeriod(targetPeriod) {
    setPaymentDraft((current) => {
      const hasPeriod = current.periods.includes(targetPeriod);
      return {
        ...current,
        periods: hasPeriod
          ? current.periods.filter((item) => item !== targetPeriod)
          : [...current.periods, targetPeriod].sort().reverse(),
      };
    });
  }

  function submitMaintenancePayment(event) {
    event.preventDefault();
    if (!canRecordMaintenance) return;
    if (!selectedPaymentRow || !paymentDraft?.periods?.length) return;
    if (currentRole === 'koordinator') {
      if (!coordinatorRt) return alert('RT koordinator belum terbaca.');
      const existingDraft = (state.duesCollections || []).find((batch) => batch.rt === coordinatorRt && batch.status === 'draft');
      const collectorTag = getCoordinatorCollectorTag();
      if (!collectorTag) {
        alert('Nama penginput wajib diisi.');
        return;
      }
      const existingKeys = new Set();
      (state.dues || [])
        .filter((due) => due.type === 'pemeliharaan')
        .forEach((due) => existingKeys.add(`${due.graveId}:${due.period}`));
      (state.maintenanceBills || [])
        .filter((bill) => bill.status === 'paid')
        .forEach((bill) => existingKeys.add(`${bill.graveId}:${bill.period}`));
      (state.duesCollections || [])
        .filter((batch) => ['draft', 'submitted', 'accepted'].includes(batch.status))
        .forEach((batch) => (batch.items || [])
          .filter((item) => item.type === 'pemeliharaan')
          .forEach((item) => existingKeys.add(`${item.graveId}:${item.period}`)));
      const items = paymentDraft.periods
        .filter((targetPeriod) => !getMaintenancePeriodKeys(targetPeriod, selectedPaymentRow.grave, selectedPaymentRow.record, selectedPaymentRow.member)
          .some((periodKey) => existingKeys.has(`${selectedPaymentRow.grave.id}:${periodKey}`)))
        .map((targetPeriod) => ({
          id: uid('koleksi_item'),
          type: 'pemeliharaan',
          graveId: selectedPaymentRow.grave.id,
          graveNumber: selectedPaymentRow.grave.number,
          burialRecordId: selectedPaymentRow.record?.id || selectedPaymentRow.grave.burialRecordId || '',
          memberId: selectedPaymentRow.member?.id || '',
          memberNumber: selectedPaymentRow.member?.number || selectedPaymentRow.grave.number,
          memberName: selectedPaymentRow.member
            ? displayMemberName(selectedPaymentRow.member)
            : formatDeceasedName(selectedPaymentRow.record?.deceasedName || selectedPaymentRow.grave.deceasedName),
          deceasedName: selectedPaymentRow.member
            ? displayMemberName(selectedPaymentRow.member)
            : formatDeceasedName(selectedPaymentRow.record?.deceasedName || selectedPaymentRow.grave.deceasedName),
          payerName: selectedPaymentRow.payerName || '',
          payerPhone: selectedPaymentRow.payerPhone || '',
          responsibleMemberId: selectedPaymentRow.responsibleMember?.id || selectedPaymentRow.record?.responsibleMemberId || selectedPaymentRow.grave.responsibleMemberId || '',
          period: targetPeriod,
          amount: Number(selectedPaymentRow.amount || state.settings.iuranPemeliharaan || 0),
          collectorTag,
          notes: paymentDraft.notes,
        }));
      if (!items.length) return alert('Tagihan yang dipilih sudah tercatat lunas atau sudah masuk kas koordinator.');
      const total = items.reduce((sum, item) => sum + Number(item.amount || 0), 0);
      const confirmed = window.confirm([
        'Simpan pemeliharaan makam ke kas koordinator?',
        '',
        `RT: ${coordinatorRt}`,
        `Makam: ${selectedPaymentRow.grave.number}`,
        `Jumlah item: ${items.length}`,
        `Total diterima: ${rupiah.format(total)}`,
        '',
        'Data ini belum masuk kas bendahara sampai nanti disetor dan diterima bendahara.',
      ].join('\n'));
      if (!confirmed) return;
      onSubmitDuesCollection?.({
        id: existingDraft?.id || uid('koleksi'),
        rt: coordinatorRt,
        status: 'draft',
        coordinator: currentUser?.name || `Koordinator RT ${coordinatorRt}`,
        collectedAt: existingDraft?.collectedAt || new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        notes: [existingDraft?.notes, paymentDraft.notes?.trim()].filter(Boolean).join(' | '),
        items: [...(existingDraft?.items || []), ...items],
      });
      setPaymentDraft(null);
      return;
    }
    onPayMaintenancePeriods?.({
      row: selectedPaymentRow,
      periods: paymentDraft.periods,
      officerName: paymentDraft.officer,
      notes: paymentDraft.notes,
    });
    setPaymentDraft(null);
  }

  const renderMaintenancePaymentForm = () => {
    if (!selectedPaymentRow) return null;
    return (
      <div className="field-modal-backdrop" onMouseDown={(event) => {
        if (event.target === event.currentTarget) setPaymentDraft(null);
      }}>
        <form className="field-modal maintenance-payment-modal" onSubmit={submitMaintenancePayment} onMouseDown={(event) => event.stopPropagation()}>
        <div className="panel-heading compact field-modal-heading">
          <h2>Catat Bayar Pemeliharaan</h2>
          <button type="button" className="small-button ghost" onClick={() => setPaymentDraft(null)}>Tutup</button>
        </div>
        <div className="field-modal-body entry-form">
          <div className="batch-detail">
            <strong>{selectedPaymentRow.grave.number} - {selectedPaymentRow.member ? displayMemberName(selectedPaymentRow.member) : formatDeceasedName(selectedPaymentRow.record?.deceasedName || selectedPaymentRow.grave.deceasedName)}</strong>
            <span>PJ: {selectedPaymentRow.payerName || '-'}{selectedPaymentRow.payerPhone ? ` | ${selectedPaymentRow.payerPhone}` : ''}</span>
          </div>
          <Field label="Tahun makam yang dibayar">
            <div className="period-check-grid">
              {selectedPaymentRow.unpaidPeriods.map((item) => {
                const isPending = selectedPaymentRow.pendingPeriods.includes(item);
                return (
                  <button
                    type="button"
                    className={`period-check-tile ${paymentDraft.periods.includes(item) ? 'is-checked' : ''} ${isPending ? 'is-disabled' : ''}`}
                    key={item}
                    disabled={isPending}
                    title={isPending ? 'Sudah masuk kas koordinator, menunggu setoran/terima bendahara.' : ''}
                    onClick={() => togglePaymentPeriod(item)}
                  >
                    <span className="period-check-box" />
                    <strong>{formatMaintenanceAgePeriod(item)}</strong>
                    {isPending && <small>Di kas koordinator</small>}
                  </button>
                );
              })}
            </div>
          </Field>
          <Field label="Petugas"><input value={paymentDraft.officer} onChange={(event) => setPaymentDraft((current) => ({ ...current, officer: event.target.value }))} /></Field>
          <Field label="Catatan"><input value={paymentDraft.notes} onChange={(event) => setPaymentDraft((current) => ({ ...current, notes: event.target.value }))} placeholder="Opsional" /></Field>
          <div className="summary-strip">
            <strong>{paymentDraft.periods.length} tagihan</strong>
            <strong>{uang(selectedPaymentTotal)}</strong>
          </div>
        </div>
        <div className="field-modal-actions">
          <button type="button" className="small-button ghost" onClick={() => setPaymentDraft(null)}>Batal</button>
          <button type="submit" className="primary-button" disabled={!paymentDraft.periods.length}>{currentRole === 'koordinator' ? 'Simpan ke Kas Koordinator' : 'Simpan Pembayaran'}</button>
        </div>
        </form>
      </div>
    );
  };

  return (
    <section className="stacked-layout tunggakan-page">
      {currentRole !== 'koordinator' && (
        <div className="panel">
          <div className="panel-heading">
            <h2>Tunggakan</h2>
            <div className="heading-actions">
              <FilterDropdown
                label="Periode iuran bulanan"
                value={period}
                options={periods.map((item) => ({ value: item, label: item }))}
                onChange={setPeriod}
              />
            </div>
          </div>
          <div className="stats-grid grid-2x2">
            <StatCard label="Tunggakan Iuran Bulanan" value={filteredMonthlyUnpaid.length} tone="passive" />
            <StatCard label="Pemeliharaan Belum Bayar" value={maintenanceUnpaid.length} tone="grave-alert" />
            <StatCard label="Pemeliharaan Sudah Bayar" value={maintenancePaid.length} tone="maintenance-paid" />
            <StatCard label="Belum Pernah Bayar" value={maintenanceNeverPaid.length} tone="data-alert" />
            <StatCard
              label="Estimasi Total Tunggakan"
              value={uang(estimatedTotalArrears)}
              detail={`${estimatedTotalArrearsCount} tagihan belum lunas`}
              tone="arrears-total"
            />
          </div>
        </div>
      )}

      <div className="panel">
        <div className="panel-heading compact">
          <h2>Iuran Bulanan</h2>
          <span>{monthlyArrearsEndPeriod >= String(state.settings.monthlyDuesStartPeriod || '').slice(0, 7) ? `s.d. ${monthlyArrearsEndPeriod}` : 'Belum ada bulan penuh'}</span>
        </div>
        <div className="arrears-filter-bar">
          {currentRole === 'koordinator' && (
            <FilterDropdown
              label="Periode iuran bulanan"
              value={period}
              options={periods.map((item) => ({ value: item, label: item }))}
              onChange={setPeriod}
            />
          )}
          <FilterDropdown
            label="Filter RT tunggakan bulanan"
            value={effectiveMonthlyRtFilter}
            options={monthlyRtOptions}
            onChange={(value) => {
              if (!coordinatorRt) setMonthlyRtFilter(value);
            }}
          />
        </div>
        <ArrearsList
          rows={filteredMonthlyUnpaid}
          emptyText="Tidak ada tunggakan iuran bulanan untuk bulan yang sudah lewat penuh."
          render={(member) => {
            const unpaidPeriods = monthlyUnpaidPeriods(member);
            return (
              <article className="data-row" key={member.id}>
                <div>
                  <strong>{member.number} - {displayMemberName(member)}</strong>
                  <span>Status: {member.status} | RT {normalizeRt(member.ktpAddress?.rt) || '-'} | Kosong: {unpaidPeriods.slice().reverse().join(', ')}</span>
                </div>
                <div className="row-actions">
                  <strong>{uang((state.settings.iuranBulanan || 0) * unpaidPeriods.length)}</strong>
                </div>
              </article>
            );
          }}
        />
      </div>

      {canSeeManagementStats && (
        <div className="panel">
          <div className="panel-heading compact">
            <h2>Bahan Evaluasi Status</h2>
            <span>{evaluationRangePeriods.length ? `${monthlyEvaluationStartPeriod} - ${monthlyEvaluationEndPeriod}` : `Mulai iuran ${monthlyEvaluationStartPeriod}`}</span>
          </div>
          <div className="stats-grid grid-2x2">
            <StatCard label="Pasif Tapi Bayar Iuran" value={passivePaidRows.length} tone="maintenance-paid" />
            <StatCard label="Aktif Tidak Bayar 3 Bulan" value={activeThreeMonthUnpaidRows.length} tone="data-alert" />
          </div>
          <div className="work-grid" style={{ marginTop: '18px' }}>
            <div className="heirs-section">
              <strong className="section-label">Pasif tapi pernah bayar iuran</strong>
              <ArrearsList
                rows={passivePaidRows}
                emptyText="Belum ada anggota pasif yang tercatat membayar iuran bulanan."
                render={({ member, due }) => (
                  <article className="data-row" key={`${member.id}-${due.id || due.period}`}>
                    <div>
                      <strong>{member.number} - {displayMemberName(member)}</strong>
                      <span>RT {normalizeRt(member.ktpAddress?.rt) || '-'} | Periode: {due.period} | Penyetor: {due.payer || '-'}</span>
                    </div>
                    <strong>{uang(due.amount || state.settings.iuranBulanan || 0)}</strong>
                  </article>
                )}
              />
            </div>
            <div className="heirs-section">
              <strong className="section-label">Aktif tidak bayar 3 bulan berturut-turut</strong>
              <ArrearsList
                rows={activeThreeMonthUnpaidRows}
                emptyText="Tidak ada anggota aktif yang kosong pembayaran 3 bulan berturut-turut."
                render={({ member, periods: missedPeriods }) => (
                  <article className="data-row" key={member.id}>
                    <div>
                      <strong>{member.number} - {displayMemberName(member)}</strong>
                      <span>RT {normalizeRt(member.ktpAddress?.rt) || '-'} | Kosong: {missedPeriods.slice().reverse().join(', ')}</span>
                    </div>
                    <strong>{uang((state.settings.iuranBulanan || 0) * missedPeriods.length)}</strong>
                  </article>
                )}
              />
            </div>
          </div>
        </div>
      )}

      {canSeeManagementStats && (
        <div className="panel">
          <div className="panel-heading compact">
            <h2>Statistik Pemeliharaan Makam</h2>
            <span>Ulang tahun makam</span>
          </div>
          <div className="info-item" style={{ display: 'grid', gap: '12px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span>Wajib pemeliharaan</span>
              <strong>{maintenanceRows.length} makam</strong>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span>Sudah lunas semua tagihan</span>
              <strong>{maintenanceFullyPaid.length} makam</strong>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span>Belum tercatat lunas</span>
              <strong style={{ color: 'var(--danger)' }}>{maintenanceHasArrears.length} makam</strong>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderTop: '1px dashed var(--border)', paddingTop: '12px' }}>
              <span>Belum ada PJ</span>
              <strong style={{ color: noResponsible.length ? 'var(--danger)' : 'var(--success)' }}>{noResponsible.length} makam</strong>
            </div>
          </div>
        </div>
      )}

      {showMaintenancePanel && (
        <div className="panel">
          <div className="panel-heading compact">
            <h2>Pemeliharaan Makam</h2>
            <span>Berdasar ulang tahun makam</span>
          </div>
          <ArrearsList
            rows={maintenanceUnpaid}
            emptyText="Tidak ada periode pemeliharaan makam yang belum tercatat."
            render={(row) => (
              <article className="data-row" key={row.grave.id}>
                <div>
                  <strong>{row.grave.number} - {row.member ? displayMemberName(row.member) : formatDeceasedName(row.record?.deceasedName || row.grave.deceasedName)}</strong>
                  <span>PJ: {row.payerName || 'Belum ada'}{row.payerPhone ? ` | ${row.payerPhone}` : ''}</span>
                  {row.linkedByHousehold && <span>Terhubung otomatis ke anggota serumah: {row.responsibleMember?.number || '-'} - {displayMemberName(row.responsibleMember)}</span>}
                  <span>{formatMaintenanceArrearsSummary(row.unpaidPeriods)}</span>
                  {row.pendingPeriods.length > 0 && <span>Di kas koordinator: {row.pendingPeriods.map(formatMaintenancePeriod).join(', ')}</span>}
                </div>
                <div className="row-actions">
                  <strong>{uang(row.unpaidTotal)}</strong>
                  <button type="button" className="small-button ghost" disabled={!canRecordMaintenance || row.payablePeriods.length === 0} onClick={() => openMaintenancePayment(row)}>
                    {row.payablePeriods.length === 0 ? 'Di Kas Koordinator' : currentRole === 'koordinator' ? 'Kas Koordinator' : canRecordFinalPayments ? 'Catat Bayar' : 'Khusus Bendahara'}
                  </button>
                </div>
              </article>
            )}
          />
        </div>
      )}

      {selectedPaymentRow && renderMaintenancePaymentForm()}

      <div className="panel">
        <div className="panel-heading compact">
          <h2>{currentRole === 'koordinator' ? 'Iuran Pemeliharaan' : 'Prioritas Penagihan'}</h2>
          <span>{currentRole === 'koordinator' ? 'Berdasar ulang tahun makam' : 'Rekap periode ulang tahun makam'}</span>
        </div>
        <ArrearsList
          rows={priorityRows}
          emptyText="Tidak ada prioritas penagihan khusus."
          render={(row) => {
            const deceasedName = row.member ? displayMemberName(row.member) : formatDeceasedName(row.record?.deceasedName || row.grave.deceasedName);
            const deathDate = row.member?.deathDate || row.record?.deathDate || row.grave.deathDate || row.record?.burialDate || row.grave.burialDate || '';
            const pjName = row.payerName || '';
            return (
              <div key={`priority-${row.grave.id}`}>
                <article className="data-row">
                  <div>
                    <strong>{row.grave.number} - {deceasedName}</strong>
                    <span>
                      PJ/Ahli waris: {pjName || 'Belum ada'}
                      {row.payerPhone ? ` | HP: ${row.payerPhone}` : ''}
                      {row.rt ? ` | RT ${row.rt}` : ''}
                      {deathDate ? ` | Tgl meninggal: ${formatDate(deathDate)}` : ''}
                    </span>
                    {row.linkedByHousehold && (
                      <span>Terhubung otomatis ke anggota serumah: {row.responsibleMember?.number || '-'} - {displayMemberName(row.responsibleMember)}</span>
                    )}
                    <div className="priority-labels">
                      {!String(row.payerName || '').trim() && <span>Belum ada PJ</span>}
                      {!row.everPaid && <span>Belum pernah bayar</span>}
                      {row.unpaidPeriods.length > 0 && <span>{formatMaintenanceArrearsSummary(row.unpaidPeriods)}</span>}
                      {row.unpaidPeriods.length === 0 && <span className="is-muted">Belum jatuh tempo</span>}
                      {row.everPaid && <span className="is-muted">Pernah bayar</span>}
                    </div>
                  </div>
                  {currentRole === 'koordinator' && (
                    <div className="row-actions">
                      <strong className={row.unpaidPeriods.length === 0 ? 'due-status' : undefined}>
                        {row.unpaidPeriods.length === 0 ? 'Belum jatuh tempo' : uang(row.unpaidTotal)}
                      </strong>
                      <button type="button" className="small-button ghost" disabled={!canRecordMaintenance || row.payablePeriods.length === 0} onClick={() => openMaintenancePayment(row)}>
                        {row.unpaidPeriods.length === 0 ? 'Belum Jatuh Tempo' : row.payablePeriods.length === 0 ? 'Di Kas Koordinator' : 'Catat Bayar'}
                      </button>
                    </div>
                  )}
                </article>
              </div>
            );
          }}
        />
      </div>
    </section>
  );
}

export function MembersPage({ state, onAdd, onDelete, onMarkDeceased, currentRole, rtScope, onUpdateMember, onRequestMemberChange, onApproveMemberChange, onRejectMemberChange, filterPreset }) {
  const scopedRt = normalizeRt(rtScope);
  const isCoordinator = currentRole === 'koordinator';
  const canAccessMember = (member) => !isCoordinator || normalizeRt(member.ktpAddress?.rt) === scopedRt;
  const canManageMembers = currentRole === 'pengurus';
  const canProposeMembers = currentRole === 'pengurus' || currentRole === 'koordinator';
  const canEditMembers = currentRole === 'pengurus' || currentRole === 'koordinator' || currentRole === 'bendahara';
  const memberDeleteEnabled = canManageMembers && state.settings?.developerMode === true && state.settings?.auditMetadata?.memberDeleteEnabled === true;
  const canEditMemberNumber = false;
  const members = state.members.filter(canAccessMember);
  const [mode, setMode] = useState('hub');
  const [selectedId, setSelectedId] = useState(members[0]?.id || '');
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('semua');
  const [rtFilter, setRtFilter] = useState('semua');
  const [qualityFilter, setQualityFilter] = useState('semua');
  const [verificationFilter, setVerificationFilter] = useState('semua');
  const [memberSearchPage, setMemberSearchPage] = useState(1);
  const [editForm, setEditForm] = useState(null);
  const [editOriginalForm, setEditOriginalForm] = useState(null);
  const [editGraveBlockFilter, setEditGraveBlockFilter] = useState('semua');
  const [deathGraveBlockFilter, setDeathGraveBlockFilter] = useState('semua');
  const [deceasedGraveBlockFilter, setDeceasedGraveBlockFilter] = useState('semua');
  const [deathRtFilter, setDeathRtFilter] = useState(isCoordinator ? scopedRt : 'semua');
  const [photoUploading, setPhotoUploading] = useState(false);
  const [proofUploading, setProofUploading] = useState(false);
  const [inputGuard, setInputGuard] = useState(null);
  const [inputGuardChecked, setInputGuardChecked] = useState(false);
  const pendingMemberChangeRequests = (state.memberChangeRequests || []).filter((request) => request.status === 'pending');
  const pendingProposedGraveIds = new Set(pendingMemberChangeRequests.map((request) => (
    request.proposedData?.status === 'meninggal' && request.proposedData?.buriedAtRw04 !== false
      ? request.proposedData?.graveId
      : ''
  )).filter(Boolean));
  const [form, setForm] = useState({
    number: '',
    name: '',
    phone: '',
    birthDate: '',
    ktpAddress: defaultSinomanAddress(isCoordinator ? scopedRt : ''),
    domicileSameAsKtp: true,
    domicileAddress: defaultSinomanAddress(isCoordinator ? scopedRt : ''),
    joinedAt: today(),
    notes: '',
    landStatus: 'historical_paid',
    landTotal: state.settings.hargaLahan || 3500000,
    paymentMode: 'cash',
    downPayment: state.settings.hargaLahan || 3500000,
    installments: 1,
    officer: 'Bendahara',
    status: 'aktif',
    deathDate: today(),
    buriedAtRw04: true,
    graveId: '',
    heirName: '',
    heirPhone: '',
    photo: '',
    photoPublicId: '',
    photoThumbUrl: '',
    supportingProof: null,
  });
  const activeMembers = members.filter((member) => member.status === 'aktif');
  const livingMembers = members.filter((member) => member.status === 'aktif' || member.status === 'pasif');
  const canEditStatus = canEditMembers;
  const [deathForm, setDeathForm] = useState({
    memberId: livingMembers[0]?.id || '',
    memberQuery: '',
    deathDate: today(),
    graveId: '',
    heirs: [{ id: uid('waris'), memberId: '', name: '', relation: 'Anak', phone: '' }],
    notes: '',
  });

  const selectedMember = members.find((member) => member.id === selectedId) || members[0];
  const memberPurchase = state.purchases.find((purchase) => purchase.memberId === selectedMember?.id);
  const memberLandStatus = memberPurchase?.paymentMode === 'historical_paid'
    ? 'historical_paid'
    : memberPurchase
      ? 'tracked'
      : 'unset';
  const memberGrave = state.graves.find((grave) => grave.memberId === selectedMember?.id && grave.status === 'terpakai');
  const selectedMemberAuditEntries = selectedMember
    ? (
        Array.isArray(selectedMember.auditMetadata?.history) && selectedMember.auditMetadata.history.length
          ? selectedMember.auditMetadata.history
          : selectedMember.auditMetadata?.last
            ? [selectedMember.auditMetadata.last]
            : []
      ).slice(-5).reverse()
    : [];
  const remaining = memberPurchase ? Math.max(0, memberPurchase.total - memberPurchase.paid) : 0;
  const memberMonthlyDues = (state.dues || [])
    .filter((due) => due.type === 'bulanan' && due.memberId === selectedMember?.id)
    .sort((a, b) => String(b.period || '').localeCompare(String(a.period || '')) || String(b.date || '').localeCompare(String(a.date || '')));
  const latestMemberDuePeriod = memberMonthlyDues[0]?.period || '';
  const memberDueEndPeriod = [today().slice(0, 7), latestMemberDuePeriod].filter(Boolean).sort().pop() || today().slice(0, 7);
  const memberIsMonthlyRequired = selectedMember?.wajibIuran !== false;
  const memberDuePeriods = !memberIsMonthlyRequired
    ? [...new Set(memberMonthlyDues.map((due) => due.period).filter(Boolean))]
    : monthPeriodsBetween(
        selectedMember?.joinedAt || today(),
        memberDueEndPeriod,
        state.settings.monthlyDuesStartPeriod || '',
      );
  const memberDueRows = memberDuePeriods.map((periodItem) => {
    const due = memberMonthlyDues.find((item) => item.period === periodItem);
    return {
      period: periodItem,
      due,
      paid: Boolean(due),
    };
  });
  const memberPaidMonthlyRows = memberDueRows.filter((row) => row.paid);
  const memberUnpaidMonthlyRows = memberIsMonthlyRequired ? memberDueRows.filter((row) => !row.paid) : [];
  const coordinatorProposalItems = useMemo(() => {
    if (!isCoordinator) return [];
    const legacyMemberProposals = (state.members || [])
      .filter((member) => member.submittedByRole === 'koordinator')
      .filter((member) => normalizeRt(member.submittedByRt || member.ktpAddress?.rt) === scopedRt)
      .map((member) => ({
        id: `member-${member.id}`,
        kind: 'Usulan anggota lama',
        name: member.name || '-',
        number: member.number || '-',
        status: member.verificationStatus || 'approved',
        submittedByName: member.submittedByName || `Koordinator RT ${member.submittedByRt || scopedRt}`,
        submittedByRt: member.submittedByRt || scopedRt,
        submittedAt: member.submittedAt || member.createdAt || member.joinedAt || '',
        reviewedBy: member.verifiedBy || member.verifiedByRole || '',
        reviewedAt: member.verifiedAt || '',
        summary: 'Anggota lama hidup yang belum tercatat',
      }));

    const changeProposals = (state.memberChangeRequests || [])
      .filter((request) => request.submittedByRole === 'koordinator')
      .filter((request) => normalizeRt(request.submittedByRt) === scopedRt)
      .map((request) => {
        const member = state.members.find((item) => item.id === request.memberId) || request.beforeData;
        const changeRows = getMemberChangeRows(request, member, state);
        return {
          id: `change-${request.id}`,
          kind: 'Perubahan data anggota',
          name: request.memberName || member?.name || '-',
          number: request.memberNumber || member?.number || '-',
          status: request.status || 'pending',
          submittedByName: request.submittedByName || `Koordinator RT ${request.submittedByRt || scopedRt}`,
          submittedByRt: request.submittedByRt || scopedRt,
          submittedAt: request.createdAt || '',
          reviewedBy: request.reviewedBy || '',
          reviewedAt: request.reviewedAt || '',
          summary: changeRows.length
            ? changeRows.slice(0, 3).map((row) => `${row.label}: ${row.before} -> ${row.after}`).join('; ')
            : 'Perubahan data anggota',
        };
      });

    return [...legacyMemberProposals, ...changeProposals]
      .sort((a, b) => String(b.submittedAt || '').localeCompare(String(a.submittedAt || '')));
  }, [isCoordinator, scopedRt, state]);
  const pendingCoordinatorProposalCount = coordinatorProposalItems.filter((item) => item.status === 'pending').length;
  const selectedMemberBurialRecords = (state.burialRecords || []).filter((record) => record.memberId === selectedMember?.id);
  const selectedMemberGraveIds = new Set([
    ...(memberGrave?.id ? [memberGrave.id] : []),
    ...selectedMemberBurialRecords.map((record) => record.graveId).filter(Boolean),
  ]);
  const selectedMemberNameKeys = new Set([
    normalizeTextKey(selectedMember?.name),
    normalizeTextKey(displayMemberName(selectedMember, '')),
    normalizeTextKey(selectedMember?.heirName),
    ...(selectedMember?.heirs || []).map((heir) => normalizeTextKey(heir.name)),
  ].filter(Boolean));
  const selectedMemberPhoneKeys = new Set([
    normalizePhoneKey(selectedMember?.phone),
    normalizePhoneKey(selectedMember?.heirPhone),
    ...(selectedMember?.heirs || []).map((heir) => normalizePhoneKey(heir.phone)),
  ].filter(Boolean));
  const isSelectedMemberMaintenanceBill = (bill) => {
    if (selectedMemberGraveIds.has(bill.graveId)) return true;
    const linkedGrave = (state.graves || []).find((grave) => grave.id === bill.graveId);
    const linkedRecord = (state.burialRecords || []).find((record) => record.id === bill.burialRecordId || record.graveId === bill.graveId);
    const nameCandidates = [
      bill.memberName,
      bill.payerName,
      bill.auditMetadata?.payerName,
      bill.auditMetadata?.responsibleName,
      linkedRecord?.responsibleName,
      linkedGrave?.heirName,
    ].map(normalizeTextKey).filter(Boolean);
    const phoneCandidates = [
      bill.responsiblePhone,
      bill.auditMetadata?.payerPhone,
      bill.auditMetadata?.responsiblePhone,
      linkedRecord?.responsiblePhone,
      linkedGrave?.heirPhone,
    ].map(normalizePhoneKey).filter(Boolean);
    return nameCandidates.some((name) => selectedMemberNameKeys.has(name))
      || phoneCandidates.some((phone) => selectedMemberPhoneKeys.has(phone));
  };
  const maintenanceBillRows = (state.maintenanceBills || [])
    .filter(isSelectedMemberMaintenanceBill);
  const maintenanceDueRows = (state.dues || [])
    .filter((due) => due.type === 'pemeliharaan' && (
      selectedMemberGraveIds.has(due.graveId)
      || due.memberId === selectedMember?.id
      || isSelectedMemberMaintenanceBill(due)
    ))
    .map((due) => ({
      ...due,
      status: 'paid',
      paidAt: due.date || due.paidAt,
      payerName: due.payerName || due.memberName || due.auditMetadata?.payerName || '',
      responsiblePhone: due.responsiblePhone || due.auditMetadata?.payerPhone || '',
      source: 'due',
    }));
  const memberMaintenanceBills = [...maintenanceBillRows, ...maintenanceDueRows]
    .filter((bill, index, rows) => index === rows.findIndex((item) => (
      `${item.graveId || ''}:${item.period || ''}` === `${bill.graveId || ''}:${bill.period || ''}`
    )))
    .sort((a, b) => String(b.period || '').localeCompare(String(a.period || '')) || String(b.paidAt || '').localeCompare(String(a.paidAt || '')));
  const memberPaidMaintenanceRows = memberMaintenanceBills.filter((bill) => bill.status === 'paid');
  const memberPendingMaintenanceRows = memberMaintenanceBills.filter((bill) => bill.status !== 'paid');
  const maintenanceBillDepositor = (bill) => {
    const batch = (state.duesCollections || []).find((item) => item.transactionId && item.transactionId === bill?.transactionId);
    return bill?.auditMetadata?.depositorName || batch?.depositorName || batch?.coordinator || '';
  };
  const availableGraves = useMemo(() => (
    getAvailableGravesFromBlocks(state).filter((grave) => !pendingProposedGraveIds.has(grave.id))
  ), [state, pendingProposedGraveIds]);
  const editAvailableGraves = useMemo(() => (
    getAvailableGravesFromBlocks(state, selectedMember?.id).filter((grave) => !pendingProposedGraveIds.has(grave.id) || grave.memberId === selectedMember?.id)
  ), [state, selectedMember?.id, pendingProposedGraveIds]);
  const filteredEditAvailableGraves = useMemo(() => (
    editGraveBlockFilter === 'semua'
      ? editAvailableGraves
      : editAvailableGraves.filter((grave) => grave.blockId === editGraveBlockFilter)
  ), [editAvailableGraves, editGraveBlockFilter]);
  const coordinatorAutoEditGrave = useMemo(() => (
    filteredEditAvailableGraves[0] || editAvailableGraves[0] || null
  ), [filteredEditAvailableGraves, editAvailableGraves]);
  const statusFilterOptions = [
    { value: 'semua', label: 'Semua status' },
    { value: 'aktif', label: 'Aktif' },
    { value: 'pasif', label: 'Pasif' },
    { value: 'meninggal', label: 'Meninggal' },
  ];
  const qualityFilterOptions = [
    { value: 'semua', label: 'Semua data' },
    { value: 'incomplete', label: 'Belum lengkap' },
  ];
  const pendingProposalCount = members.filter((member) => member.verificationStatus === 'pending').length;
  const landStatusOptions = [
    { value: 'historical_paid', label: 'Sudah lunas sebelum sistem' },
    { value: 'tracked', label: 'Tagih sesuai harga lahan' },
  ];
  const coordinatorAddStatusOptions = [
    { value: 'aktif', label: 'Aktif' },
    { value: 'pasif', label: 'Pasif' },
  ];
  const scopedRtList = isCoordinator ? [scopedRt].filter(Boolean) : state.settings.rtList;
  const rtFilterOptions = isCoordinator
    ? scopedRtList.map((rt) => ({ value: rt, label: `RT ${rt}` }))
    : [
        { value: 'semua', label: 'Semua RT' },
        ...scopedRtList.map((rt) => ({ value: rt, label: `RT ${rt}` })),
      ];
  const deathRtFilterOptions = rtFilterOptions;
  const filteredMembers = members.filter((member) => {
    const haystack = `${member.number} ${member.name} ${member.status} ${formatAddress(member.ktpAddress)} ${member.heirName || ''}`.toLowerCase();
    const matchQuery = !query.trim() || haystack.includes(query.trim().toLowerCase());
    const matchStatus = statusFilter === 'semua' || member.status === statusFilter;
    const matchRt = rtFilter === 'semua' || normalizeRt(member.ktpAddress?.rt) === rtFilter || normalizeRt(member.domicileAddress?.rt) === rtFilter;
    const matchQuality = qualityFilter === 'semua' || (qualityFilter === 'incomplete' && isMemberIncomplete(member));
    const matchVerification = verificationFilter === 'semua'
      ? member.verificationStatus !== 'rejected'
      : member.verificationStatus === verificationFilter;
    return matchQuery && matchStatus && matchRt && matchQuality && matchVerification;
  });
  const memberSearchPageSize = 10;
  const memberSearchTotalPages = Math.max(1, Math.ceil(filteredMembers.length / memberSearchPageSize));
  const currentMemberSearchPage = Math.min(memberSearchPage, memberSearchTotalPages);
  const memberSearchStartIndex = (currentMemberSearchPage - 1) * memberSearchPageSize;
  const visibleFilteredMembers = filteredMembers.slice(memberSearchStartIndex, memberSearchStartIndex + memberSearchPageSize);
  const memberSearchPageNumbers = Array.from({ length: memberSearchTotalPages }, (_, index) => index + 1).filter((number) => (
    memberSearchTotalPages <= 5 || number === 1 || number === memberSearchTotalPages || Math.abs(number - currentMemberSearchPage) <= 1
  ));
  const filteredLivingMembers = livingMembers.filter((member) => {
    const haystack = `${member.number} ${member.name} ${member.phone || ''} ${formatAddress(member.ktpAddress)}`.toLowerCase();
    const matchQuery = !deathForm.memberQuery.trim() || haystack.includes(deathForm.memberQuery.trim().toLowerCase());
    const matchRt = deathRtFilter === 'semua'
      || normalizeRt(member.ktpAddress?.rt) === deathRtFilter
      || normalizeRt(member.domicileAddress?.rt) === deathRtFilter;
    return matchQuery && matchRt;
  });
  const deathMemberOptions = [
    { value: '', label: 'Pilih anggota' },
    ...filteredLivingMembers.map((member) => ({
      value: member.id,
      label: `${member.number} - ${member.name} | RT ${normalizeRt(member.ktpAddress?.rt) || '-'} | ${member.status}`,
    })),
  ];
  const activeMemberOptions = [
    { value: '', label: 'Tidak ditautkan' },
    ...activeMembers.map((member) => ({ value: member.id, label: `${member.number} - ${member.name}` })),
  ];
  const editActiveMemberOptions = [
    { value: '', label: 'Isi manual' },
    ...activeMembers
      .filter((item) => item.id !== selectedMember?.id)
      .map((member) => ({ value: member.id, label: `${member.number} - ${member.name}` })),
  ];
  const deathMember = members.find((member) => member.id === deathForm.memberId);
  const unpaidPurchases = state.purchases.filter((purchase) => purchase.total > purchase.paid).length;

  const inputGuardContent = {
    add: {
      title: isCoordinator ? 'Cek Sebelum Usulkan Anggota Lama' : 'Cek Sebelum Input Anggota Baru',
      lead: isCoordinator
        ? 'Pastikan anggota lama yang akan diusulkan benar-benar belum ada di sistem.'
        : 'Pastikan anggota yang akan diinput benar-benar belum ada di sistem.',
      confirm: isCoordinator
        ? 'Saya sudah mencari ulang di daftar anggota dan yakin anggota ini belum ada di sistem.'
        : 'Saya sudah mencari ulang di daftar anggota dan yakin data ini belum ada di sistem.',
      continueLabel: isCoordinator ? 'Lanjut Usulkan' : 'Lanjut Input',
    },
    add_deceased: {
      title: 'Cek Sebelum Tambah Data Almarhum',
      lead: 'Pastikan almarhum yang akan diinput benar-benar belum ada di sistem.',
      confirm: 'Saya sudah mencari ulang di daftar anggota dan yakin almarhum ini belum ada di sistem.',
      continueLabel: 'Lanjut Tambah Almarhum',
    },
  };
  const activeInputGuardContent = inputGuard ? inputGuardContent[inputGuard] : null;

  function openInputGuard(nextMode) {
    if (!canProposeMembers && nextMode === 'add') return;
    if (!canManageMembers && nextMode === 'add_deceased') return;
    setInputGuard(nextMode);
    setInputGuardChecked(false);
  }

  function closeInputGuard() {
    setInputGuard(null);
    setInputGuardChecked(false);
  }

  function continueInputGuard() {
    if (!inputGuard || !inputGuardChecked) return;
    const nextMode = inputGuard;
    closeInputGuard();
    setMode(nextMode);
  }

  function requireValidRt(address, label = 'RT') {
    if (normalizeRt(address?.rt)) return true;
    alert(`${label} wajib diisi. Pilih/isi RT 2 digit sebelum menyimpan.`);
    return false;
  }

  useEffect(() => {
    if (!filterPreset?.startsWith('incomplete-')) return;
    setMode('search');
    setQuery('');
    setStatusFilter('semua');
    setRtFilter(isCoordinator ? scopedRt : 'semua');
    setQualityFilter('incomplete');
  }, [filterPreset, isCoordinator, scopedRt]);

  useEffect(() => {
    if (!filterPreset?.startsWith('pending-')) return;
    setMode('search');
    setQuery('');
    setStatusFilter('semua');
    setRtFilter(isCoordinator ? scopedRt : 'semua');
    setQualityFilter('semua');
    setVerificationFilter('pending');
  }, [filterPreset, isCoordinator, scopedRt]);

  useEffect(() => {
    if (!filterPreset?.startsWith('changes-')) return;
    setMode('changes');
  }, [filterPreset]);

  useEffect(() => {
    if (mode !== 'add_deceased' || !form.buriedAtRw04) return;
    if (form.graveId && availableGraves.some((grave) => grave.id === form.graveId)) return;
    const nextGrave = availableGraves.find((grave) => deceasedGraveBlockFilter === 'semua' || grave.blockId === deceasedGraveBlockFilter)
      || availableGraves[0];
    if (!nextGrave?.id) return;
    setForm((current) => {
      if (current.graveId && availableGraves.some((grave) => grave.id === current.graveId)) return current;
      return { ...current, graveId: nextGrave.id };
    });
  }, [mode, form.buriedAtRw04, form.graveId, availableGraves, deceasedGraveBlockFilter]);

  useEffect(() => {
    setMemberSearchPage(1);
  }, [query, statusFilter, rtFilter, qualityFilter, verificationFilter, members.length]);

  useEffect(() => {
    if (!isCoordinator) return;
    setRtFilter((current) => current === scopedRt ? current : scopedRt);
    setDeathRtFilter((current) => current === scopedRt ? current : scopedRt);
    setForm((current) => {
      const addressDefaults = defaultSinomanAddress(scopedRt);
      const ktpAddress = {
        ...addressDefaults,
        ...current.ktpAddress,
        street: current.ktpAddress?.street || addressDefaults.street,
        rt: scopedRt,
        rw: current.ktpAddress?.rw || addressDefaults.rw,
        village: current.ktpAddress?.village || addressDefaults.village,
        district: current.ktpAddress?.district || addressDefaults.district,
        city: current.ktpAddress?.city || addressDefaults.city,
      };
      const domicileAddress = current.domicileSameAsKtp
        ? ktpAddress
        : {
            ...addressDefaults,
            ...current.domicileAddress,
            street: current.domicileAddress?.street || addressDefaults.street,
            rt: scopedRt,
            rw: current.domicileAddress?.rw || addressDefaults.rw,
            village: current.domicileAddress?.village || addressDefaults.village,
            district: current.domicileAddress?.district || addressDefaults.district,
            city: current.domicileAddress?.city || addressDefaults.city,
          };
      if (
        JSON.stringify(current.ktpAddress || {}) === JSON.stringify(ktpAddress) &&
        JSON.stringify(current.domicileAddress || {}) === JSON.stringify(domicileAddress)
      ) return current;
      return { ...current, ktpAddress, domicileAddress };
    });
  }, [isCoordinator, scopedRt]);

  useEffect(() => {
    if (!isCoordinator || !editForm || editForm.status !== 'meninggal' || !editForm.buriedAtRw04) return;
    if (editForm.graveId && editAvailableGraves.some((grave) => grave.id === editForm.graveId)) return;
    if (!coordinatorAutoEditGrave?.id) return;
    setEditForm((current) => {
      if (!current || current.status !== 'meninggal' || !current.buriedAtRw04) return current;
      if (current.graveId && editAvailableGraves.some((grave) => grave.id === current.graveId)) return current;
      return { ...current, graveId: coordinatorAutoEditGrave.id };
    });
  }, [isCoordinator, editForm, editAvailableGraves, coordinatorAutoEditGrave]);

  useEffect(() => {
    if (deathForm.memberId && filteredLivingMembers.some((member) => member.id === deathForm.memberId)) return;
    const nextMemberId = filteredLivingMembers[0]?.id || '';
    setDeathForm((current) => current.memberId === nextMemberId ? current : ({
      ...current,
      memberId: nextMemberId,
    }));
  }, [deathRtFilter, deathForm.memberQuery, livingMembers.length]);

  function startEditing() {
    const isBuriedAtRw04 = Boolean(memberGrave?.id);
    const autoGrave = isCoordinator && !memberGrave?.id ? (coordinatorAutoEditGrave || editAvailableGraves[0]) : null;
    const nextEditForm = {
      number: selectedMember?.number || '',
      name: selectedMember?.name || '',
      phone: selectedMember?.phone || '',
      birthDate: selectedMember?.birthDate || '',
      ktpAddress: selectedMember?.ktpAddress || emptyAddress(),
      domicileSameAsKtp: selectedMember?.domicileSameAsKtp ?? true,
      domicileAddress: selectedMember?.domicileAddress || emptyAddress(),
      joinedAt: selectedMember?.joinedAt || today(),
      notes: '',
      landStatus: memberLandStatus === 'historical_paid' ? 'historical_paid' : 'tracked',
      landTotal: memberPurchase ? memberPurchase.total : (state.settings.hargaLahan || 3500000),
      status: selectedMember?.status || 'aktif',
      wajibIuran: selectedMember?.wajibIuran ?? selectedMember?.status === 'aktif',
      passiveReason: selectedMember?.passiveReason || '',
      passiveNote: selectedMember?.passiveNote || '',
      passiveCurrentAddress: selectedMember?.passiveCurrentAddress || '',
      deathDate: selectedMember?.deathDate || today(),
      buriedAtRw04: selectedMember?.status === 'meninggal' ? isBuriedAtRw04 : true,
      graveId: memberGrave?.id || autoGrave?.id || '',
      heirs: selectedMember?.heirs?.length
        ? selectedMember.heirs
        : [{ id: uid('waris'), memberId: '', name: selectedMember?.heirName || '', relation: 'Anak', phone: selectedMember?.heirPhone || '' }],
    };
    setEditForm(nextEditForm);
    setEditOriginalForm(nextEditForm);
  }

  function goToMemberSearchPage(nextPage) {
    setMemberSearchPage(Math.max(1, Math.min(memberSearchTotalPages, nextPage)));
  }

  function updateEdit(name, value) {
    setEditForm((current) => {
      if (name === 'status' && value === 'meninggal') {
        const autoGrave = isCoordinator && (current.buriedAtRw04 ?? true) && !current.graveId
          ? (coordinatorAutoEditGrave || editAvailableGraves[0])
          : null;
        return { ...current, status: value, buriedAtRw04: current.buriedAtRw04 ?? true, graveId: current.graveId || autoGrave?.id || '' };
      }
      if (name === 'status' && value === 'pasif') {
        return { ...current, status: value, passiveReason: current.passiveReason || '' };
      }
      if (name === 'status' && value === 'aktif') {
        return { ...current, status: value, passiveReason: '', passiveNote: '', passiveCurrentAddress: '' };
      }
      if (name === 'buriedAtRw04') {
        const autoGrave = isCoordinator && value && !current.graveId
          ? (coordinatorAutoEditGrave || editAvailableGraves[0])
          : null;
        return { ...current, buriedAtRw04: value, graveId: value ? current.graveId || autoGrave?.id || '' : '' };
      }
      return { ...current, [name]: value };
    });
  }

  function updateEditAddress(kind, field, value) {
    setEditForm((current) => {
      const nextAddress = { ...current[kind], [field]: value };
      if (kind === 'ktpAddress' && current.domicileSameAsKtp) {
        return { ...current, ktpAddress: nextAddress, domicileAddress: nextAddress };
      }
      return { ...current, [kind]: nextAddress };
    });
  }

  function toggleEditDomicileSame(checked) {
    setEditForm((current) => ({
      ...current,
      domicileSameAsKtp: checked,
      domicileAddress: checked ? { ...current.ktpAddress } : current.domicileAddress,
    }));
  }

  function updateEditHeir(id, field, value) {
    setEditForm((current) => ({
      ...current,
      heirs: current.heirs.map((heir) => {
        if (heir.id !== id) return heir;
        if (field !== 'memberId') return { ...heir, [field]: value };
        const linkedMember = members.find((member) => member.id === value);
        return {
          ...heir,
          memberId: value,
          name: linkedMember?.name || heir.name,
          phone: linkedMember?.phone || heir.phone,
        };
      }),
    }));
  }

  function addEditHeir() {
    setEditForm((current) => ({
      ...current,
      heirs: [...current.heirs, { id: uid('waris'), memberId: '', name: '', relation: 'Anak', phone: '' }],
    }));
  }

  function removeEditHeir(id) {
    setEditForm((current) => ({
      ...current,
      heirs: current.heirs.length > 1 ? current.heirs.filter((heir) => heir.id !== id) : current.heirs,
    }));
  }

  function saveEdit(e) {
    e.preventDefault();
    if (!editForm.name.trim()) return alert('Nama harus diisi.');
    if (
      canEditStatus
      && selectedMember?.status === 'meninggal'
      && editForm.status !== 'meninggal'
      && !window.confirm(`Status anggota ini saat ini tercatat MENINGGAL. Ubah kembali menjadi ${editForm.status.toUpperCase()}?\n\nLanjutkan hanya jika data sebelumnya salah input. Perubahan ini akan menghapus tanggal meninggal dari data anggota.`)
    ) {
      return;
    }
    if (canEditStatus && editForm.status === 'meninggal' && !editForm.deathDate) {
      return alert('Tanggal meninggal harus diisi.');
    }
    if (canEditStatus && editForm.status === 'meninggal' && editForm.buriedAtRw04 && !editForm.graveId) {
      return alert('Tanggal meninggal dan nomor makam harus diisi.');
    }
    if (canEditStatus && editForm.status === 'pasif' && !editForm.passiveReason) {
      return alert('Alasan pasif harus dipilih.');
    }
    if (canEditStatus && editForm.status === 'pasif' && editForm.passiveReason === 'pindah_luar_kota' && !editForm.passiveCurrentAddress.trim()) {
      return alert('Alamat sekarang harus diisi untuk alasan pindah luar kota.');
    }
    if (canEditStatus && editForm.status === 'pasif' && editForm.passiveReason === 'lainnya' && !editForm.passiveNote.trim()) {
      return alert('Keterangan alasan pasif harus diisi.');
    }
    const editKtpRt = isCoordinator ? scopedRt : editForm.ktpAddress?.rt;
    if (!requireValidRt({ ...editForm.ktpAddress, rt: editKtpRt }, 'RT KTP')) return;
    if (!editForm.domicileSameAsKtp) {
      const editDomicileRt = isCoordinator ? scopedRt : editForm.domicileAddress?.rt;
      if (!requireValidRt({ ...editForm.domicileAddress, rt: editDomicileRt }, 'RT domisili')) return;
    }
    const heirs = canEditStatus && editForm.status === 'meninggal'
      ? editForm.heirs.filter((heir) => String(heir.name || '').trim())
      : [];
    const primaryHeir = heirs[0] || {};
    const statusPayload = canEditStatus
      ? {
          status: editForm.status,
          wajibIuran: editForm.status === 'aktif' ? editForm.wajibIuran : false,
          deathDate: editForm.status === 'meninggal' ? editForm.deathDate : '',
          buriedAtRw04: editForm.status === 'meninggal' ? editForm.buriedAtRw04 : false,
          graveId: editForm.status === 'meninggal' && editForm.buriedAtRw04 ? editForm.graveId : '',
          graveDraft: editForm.status === 'meninggal' && editForm.buriedAtRw04 ? editAvailableGraves.find((grave) => grave.id === editForm.graveId) : null,
          maintenanceRequired: editForm.status === 'meninggal' && editForm.buriedAtRw04,
          needsVerification: editForm.status === 'meninggal' && editForm.buriedAtRw04 && isCoordinator,
          heirs,
          heirName: editForm.status === 'meninggal' ? primaryHeir.name || '' : selectedMember.heirName || '',
          heirPhone: editForm.status === 'meninggal' ? primaryHeir.phone || '' : selectedMember.heirPhone || '',
          passiveReason: editForm.status === 'pasif' ? editForm.passiveReason : '',
          passiveNote: editForm.status === 'pasif' ? editForm.passiveNote.trim() : '',
          passiveCurrentAddress: editForm.status === 'pasif' ? editForm.passiveCurrentAddress.trim() : '',
        }
      : {};
    const updates = {
      number: canEditMemberNumber ? editForm.number.trim() : selectedMember.number,
      name: editForm.name.trim(),
      phone: editForm.phone.trim(),
      birthDate: editForm.birthDate,
      ktpAddress: normalizeAddress({
        ...editForm.ktpAddress,
        rt: isCoordinator ? scopedRt : editForm.ktpAddress.rt,
      }),
      domicileSameAsKtp: editForm.domicileSameAsKtp,
      domicileAddress: normalizeAddress({
        ...editForm.domicileAddress,
        rt: isCoordinator ? scopedRt : editForm.domicileAddress.rt,
      }),
      joinedAt: editForm.joinedAt,
      notes: editForm.notes.trim(),
      landStatus: editForm.landStatus,
      landTotal: editForm.landStatus === 'tracked' ? editForm.landTotal : 0,
      ...statusPayload,
    };
    if (isCoordinator) {
      const proposedData = filterChangedMemberUpdates(updates, selectedMember, state, editOriginalForm);
      if (!Object.keys(proposedData).length) {
        alert('Tidak ada perubahan data untuk dikirim.');
        setEditForm(null);
        setEditOriginalForm(null);
        return;
      }
      onRequestMemberChange?.({
        id: uid('chg'),
        type: 'member_update',
        status: 'pending',
        memberId: selectedMember.id,
        memberNumber: selectedMember.number || '',
        memberName: selectedMember.name || '',
        beforeData: {
          ...selectedMember,
          landStatus: editForm.landStatus,
          landTotal: editForm.landStatus === 'tracked' ? memberPurchase?.total || 0 : 0,
          buriedAtRw04: Boolean(memberGrave?.id),
          graveId: memberGrave?.id || '',
        },
        proposedData,
        submittedByRole: 'koordinator',
        submittedByRt: scopedRt,
        submittedByName: currentRole === 'koordinator' ? `Koordinator RT ${scopedRt}` : 'Koordinator',
        createdAt: new Date().toISOString(),
      });
      alert('Perubahan dikirim ke pengurus untuk disetujui. Data asli belum berubah.');
      setEditForm(null);
      setEditOriginalForm(null);
      return;
    }
    onUpdateMember(selectedMember.id, updates);
    setEditForm(null);
    setEditOriginalForm(null);
  }

  function requestDeleteSelectedMember() {
    if (!selectedMember || !canManageMembers) return;
    const confirmation = window.prompt(
      `Hapus anggota ${selectedMember.number} - ${displayMemberName(selectedMember)}?\n\n`
      + 'Tindakan ini juga menghapus data pembelian/iuran/record makam terkait dan mengembalikan makam terkait menjadi tersedia.\n\n'
      + `Ketik nomor anggota ${selectedMember.number} untuk melanjutkan.`,
    );
    if (confirmation !== selectedMember.number) {
      if (confirmation !== null) alert('Nomor anggota tidak cocok. Penghapusan dibatalkan.');
      return;
    }
    const nextMember = visibleFilteredMembers.find((member) => member.id !== selectedMember.id)
      || filteredMembers.find((member) => member.id !== selectedMember.id)
      || members.find((member) => member.id !== selectedMember.id);
    setSelectedId(nextMember?.id || '');
    setEditForm(null);
    setEditOriginalForm(null);
    setMode(nextMember ? 'search' : 'hub');
    onDelete?.(selectedMember.id);
  }

  function openMemberDetailFromRow(member, event) {
    const selectedText = window.getSelection?.().toString().trim();
    if (selectedText) return;
    event.currentTarget.blur();
    setSelectedId(member.id);
    setMode('detail');
  }

  function update(name, value) {
    setForm((current) => {
      if (name === 'buriedAtRw04') {
        const nextGrave = value
          ? availableGraves.find((grave) => grave.id === current.graveId) || availableGraves[0]
          : null;
        return { ...current, buriedAtRw04: value, graveId: value ? nextGrave?.id || '' : '' };
      }
      return { ...current, [name]: value };
    });
  }

  function updateAddress(kind, field, value) {
    setForm((current) => {
      const nextAddress = { ...current[kind], [field]: value };
      if (kind === 'ktpAddress' && current.domicileSameAsKtp) {
        return { ...current, ktpAddress: nextAddress, domicileAddress: nextAddress };
      }
      return { ...current, [kind]: nextAddress };
    });
  }

  function toggleDomicileSame(checked) {
    setForm((current) => ({
      ...current,
      domicileSameAsKtp: checked,
      domicileAddress: checked ? current.ktpAddress : current.domicileAddress,
    }));
  }

  function updateDeath(name, value) {
    setDeathForm((current) => {
      if (name !== 'memberId') return { ...current, [name]: value };
      const member = members.find((item) => item.id === value);
      return {
        ...current,
        memberId: value,
        memberQuery: member ? `${member.number} - ${member.name}` : current.memberQuery,
        heirs: [{ id: uid('waris'), memberId: '', name: member?.heirName || '', relation: 'Anak', phone: member?.heirPhone || '' }],
      };
    });
  }

  function updateHeir(id, field, value) {
    setDeathForm((current) => ({
      ...current,
      heirs: current.heirs.map((heir) => {
        if (heir.id !== id) return heir;
        if (field !== 'memberId') return { ...heir, [field]: value };
        const linkedMember = members.find((member) => member.id === value);
        return {
          ...heir,
          memberId: value,
          name: linkedMember?.name || heir.name,
          phone: linkedMember?.phone || heir.phone,
        };
      }),
    }));
  }

  function addHeir() {
    setDeathForm((current) => ({
      ...current,
      heirs: [...current.heirs, { id: uid('waris'), memberId: '', name: '', relation: 'Anak', phone: '' }],
    }));
  }

  function removeHeir(id) {
    setDeathForm((current) => ({
      ...current,
      heirs: current.heirs.length > 1 ? current.heirs.filter((heir) => heir.id !== id) : current.heirs,
    }));
  }

  function updatePaymentMode(paymentMode) {
    setForm((current) => ({
      ...current,
      paymentMode,
      downPayment: paymentMode === 'cash' ? current.landTotal : Math.min(Number(current.downPayment) || 0, Number(current.landTotal) || 0),
      installments: paymentMode === 'cash' ? 1 : Math.max(2, Number(current.installments) || 6),
    }));
  }

  async function uploadMemberPhoto(file) {
    if (!canEditMembers) return;
    if (!file || !selectedMember?.id) return;
    setPhotoUploading(true);
    try {
      const media = await uploadSinomanMemberPhoto(file);
      if (isCoordinator) {
        onRequestMemberChange?.({
          id: uid('chg'),
          type: 'member_update',
          status: 'pending',
          memberId: selectedMember.id,
          memberNumber: selectedMember.number || '',
          memberName: selectedMember.name || '',
          beforeData: selectedMember,
          proposedData: {
            photo: media.photoUrl,
            photoPublicId: media.public_id,
            photoThumbUrl: media.photoThumbUrl,
          },
          submittedByRole: 'koordinator',
          submittedByRt: scopedRt,
          submittedByName: `Koordinator RT ${scopedRt}`,
          createdAt: new Date().toISOString(),
        });
        alert('Perubahan foto dikirim ke pengurus untuk disetujui. Data asli belum berubah.');
        return;
      }
      onUpdateMember(selectedMember.id, {
        photo: media.photoUrl,
        photoPublicId: media.public_id,
        photoThumbUrl: media.photoThumbUrl,
      });
    } catch (error) {
      alert(error?.message || 'Gagal mengupload foto anggota');
    } finally {
      setPhotoUploading(false);
    }
  }

  async function uploadProposedMemberPhoto(file) {
    if (!isCoordinator) return;
    if (!file) return;
    setPhotoUploading(true);
    try {
      const media = await uploadSinomanMemberPhoto(file);
      setForm((current) => ({
        ...current,
        photo: media.photoUrl,
        photoPublicId: media.public_id,
        photoThumbUrl: media.photoThumbUrl,
      }));
    } catch (error) {
      alert(error?.message || 'Gagal mengupload foto anggota');
    } finally {
      setPhotoUploading(false);
    }
  }

  async function uploadProposedMemberProof(file) {
    if (!isCoordinator) return;
    if (!file) return;
    setProofUploading(true);
    try {
      const uploaded = await uploadArchiveFile(file, { folder: 'danawarga/sinoman/member-proofs' });
      setForm((current) => ({
        ...current,
        supportingProof: uploaded,
      }));
    } catch (error) {
      alert(error?.message || 'Gagal mengupload bukti pendukung');
    } finally {
      setProofUploading(false);
    }
  }

  function resetMemberForm() {
    const defaultAddress = defaultSinomanAddress(isCoordinator ? scopedRt : '');
    setForm({
      number: '',
      name: '',
      phone: '',
      birthDate: '',
      ktpAddress: defaultAddress,
      domicileSameAsKtp: true,
      domicileAddress: defaultAddress,
      joinedAt: today(),
      notes: '',
      landStatus: 'historical_paid',
      landTotal: state.settings.hargaLahan || 3500000,
      paymentMode: 'cash',
      downPayment: state.settings.hargaLahan || 3500000,
      installments: 1,
      officer: 'Bendahara',
      status: 'aktif',
      deathDate: today(),
      buriedAtRw04: true,
      graveId: '',
      heirName: '',
      heirPhone: '',
      photo: '',
      photoPublicId: '',
      photoThumbUrl: '',
      supportingProof: null,
    });
  }

  function submit(e) {
    e.preventDefault();
    if (!form.name.trim()) return;
    const isCoordinatorProposal = isCoordinator;
    const isDeceasedEntry = mode === 'add_deceased';
    if (isDeceasedEntry && !form.deathDate) return alert('Tanggal meninggal harus diisi.');
    if (isDeceasedEntry && form.buriedAtRw04 && !form.graveId) return alert('Nomor makam harus dipilih jika dimakamkan di Makam RW 04.');
    const landTotal = !isCoordinatorProposal && form.landStatus === 'tracked' ? Number(form.landTotal) || 0 : 0;
    if (!isCoordinatorProposal && !isDeceasedEntry && form.landStatus === 'tracked' && landTotal <= 0) return alert('Harga lahan harus diisi.');
    const ktpAddress = normalizeAddress({
      ...form.ktpAddress,
      rt: isCoordinator ? scopedRt : form.ktpAddress.rt,
    });
    if (!requireValidRt(ktpAddress, 'RT KTP')) return;
    const domicileAddress = form.domicileSameAsKtp
      ? ktpAddress
      : normalizeAddress({
          ...form.domicileAddress,
          rt: isCoordinator ? scopedRt : form.domicileAddress.rt,
        });
    if (!form.domicileSameAsKtp && !requireValidRt(domicileAddress, 'RT domisili')) return;
    const member = {
      id: uid('ang'),
      number: isCoordinatorProposal
        ? `USUL-${ktpAddress.rt || scopedRt}-${Date.now().toString().slice(-6)}`
        : getNextMemberNumber(state.members, ktpAddress.rt),
      name: form.name.trim(),
      phone: form.phone.trim(),
      birthDate: form.birthDate,
      photo: form.photo || '',
      photoPublicId: form.photoPublicId || '',
      photoThumbUrl: form.photoThumbUrl || '',
      address: formatAddress(form.domicileSameAsKtp ? ktpAddress : domicileAddress),
      ktpAddress,
      domicileSameAsKtp: form.domicileSameAsKtp,
      domicileAddress,
      status: isDeceasedEntry ? 'meninggal' : (isCoordinatorProposal ? form.status : 'aktif'),
      wajibIuran: isDeceasedEntry ? false : (isCoordinatorProposal ? form.status === 'aktif' : true),
      deathDate: isDeceasedEntry ? form.deathDate : '',
      joinedAt: form.joinedAt,
      heirName: isDeceasedEntry ? form.heirName.trim() : '',
      heirPhone: isDeceasedEntry ? form.heirPhone.trim() : '',
      previousStatus: isDeceasedEntry ? '' : undefined,
      santunanEligible: isDeceasedEntry ? false : undefined,
      verificationStatus: isCoordinatorProposal ? 'pending' : 'approved',
      submittedByRole: isCoordinatorProposal ? 'koordinator' : 'pengurus',
      submittedByRt: isCoordinatorProposal ? scopedRt : '',
      submittedAt: isCoordinatorProposal ? new Date().toISOString() : '',
      auditMetadata: isCoordinatorProposal && form.supportingProof
        ? {
            legacyProof: {
              ...form.supportingProof,
              label: 'Bukti Pendukung Anggota Lama',
            },
          }
        : {},
      notes: [
        form.notes.trim(),
        isDeceasedEntry ? 'Pendataan almarhum: anggota meninggal yang belum ada di sistem.' : '',
        isCoordinatorProposal ? 'Usulan koordinator: anggota lama hidup yang belum tercatat. Menunggu verifikasi pengurus.' : '',
      ].filter(Boolean).join(' | '),
    };
    const purchase = isCoordinatorProposal || isDeceasedEntry
      ? null
      : form.landStatus === 'historical_paid'
      ? {
          id: uid('beli'),
          memberId: member.id,
          date: form.joinedAt,
          graveId: '',
          total: 0,
          paid: 0,
          paymentMode: 'historical_paid',
          installments: 1,
          officer: 'Pengurus',
          notes: 'Lunas sebelum sistem',
        }
      : {
          id: uid('beli'),
          memberId: member.id,
          date: form.joinedAt,
          graveId: '',
          total: landTotal,
          paid: 0,
          paymentMode: 'cicil',
          installments: 1,
          officer: 'Pengurus',
          notes: 'Harga lahan disepakati, belum ada pembayaran',
        };
    const deceasedPlacement = isDeceasedEntry
      ? {
          buriedAtRw04: form.buriedAtRw04,
          graveId: form.buriedAtRw04 ? form.graveId : '',
          graveDraft: form.buriedAtRw04 ? availableGraves.find((grave) => grave.id === form.graveId) : null,
          heirs: form.heirName.trim()
            ? [{ id: uid('waris'), memberId: '', name: form.heirName.trim(), relation: 'Ahli Waris', phone: form.heirPhone.trim() }]
            : [],
        }
      : null;
    onAdd(member, purchase, deceasedPlacement);
    setSelectedId(member.id);
    setMode('detail');
    resetMemberForm();
  }

  function submitDeath(e) {
    e.preventDefault();
    if (!deathForm.memberId || !deathForm.graveId || !deathForm.deathDate) return;
    onMarkDeceased({
      ...deathForm,
      graveDraft: availableGraves.find((grave) => grave.id === deathForm.graveId),
    });
    setSelectedId(deathForm.memberId);
    setMode('detail');
    setDeathForm({
      memberId: livingMembers.find((member) => member.id !== deathForm.memberId)?.id || '',
      memberQuery: '',
      deathDate: today(),
      graveId: '',
      heirs: [{ id: uid('waris'), memberId: '', name: '', relation: 'Anak', phone: '' }],
      notes: '',
    });
  }

  return (
    <section className="stacked-layout">
      {activeInputGuardContent && (
        <div className="field-modal-backdrop member-input-guard-backdrop" role="presentation">
          <div className="field-modal member-input-guard" role="dialog" aria-modal="true" aria-labelledby="member-input-guard-title">
            <div className="field-modal-heading">
              <h2 id="member-input-guard-title">{activeInputGuardContent.title}</h2>
            </div>
            <div className="field-modal-body">
              <div className="member-input-guard-warning">
                <strong>Perhatian sebelum input data</strong>
                <p>{activeInputGuardContent.lead}</p>
              </div>
              <div className="member-input-guard-checklist">
                <span>Yang wajib dicek ulang:</span>
                <ul>
                  <li>Cari nama di menu Anggota dengan beberapa variasi penulisan.</li>
                  <li>Cek RT, blok/no rumah, dan status anggota aktif/pasif/meninggal.</li>
                  <li>Jika nama mirip muncul, buka detailnya dulu sebelum membuat data baru.</li>
                </ul>
              </div>
              <label className="check-row member-input-guard-confirm">
                <input
                  type="checkbox"
                  checked={inputGuardChecked}
                  onChange={(event) => setInputGuardChecked(event.target.checked)}
                />
                <span>{activeInputGuardContent.confirm}</span>
              </label>
            </div>
            <div className="field-modal-actions member-input-guard-actions">
              <button type="button" className="small-button ghost" onClick={closeInputGuard}>Batal</button>
              <button type="button" className="small-button danger" disabled={!inputGuardChecked} onClick={continueInputGuard}>
                {activeInputGuardContent.continueLabel}
              </button>
            </div>
          </div>
        </div>
      )}
       {mode === 'hub' && (
        <div className="panel member-hub member-hub-panel">
          <h2>Anggota Utama</h2>
          <div className="member-action-grid">
            <button className="hub-btn search" onClick={() => setMode('search')}>
              <strong>Anggota</strong>
              <span>Cari dan ubah keanggotaan</span>
            </button>
            {canManageMembers && (
              <button
                className={`hub-btn search ${pendingProposalCount > 0 ? 'needs-action' : ''}`}
                onClick={() => {
                  setMode('search');
                  setQuery('');
                  setStatusFilter('semua');
                  setRtFilter('semua');
                  setQualityFilter('semua');
                  setVerificationFilter('pending');
                }}
              >
                <strong>Verifikasi Usulan Koordinator</strong>
                <span>{pendingProposalCount} usulan menunggu pengurus</span>
              </button>
            )}
            {canManageMembers && (
              <button className={`hub-btn search ${pendingMemberChangeRequests.length > 0 ? 'needs-action' : ''}`} onClick={() => setMode('changes')}>
                <strong>Approval Pendaftaran/Perubahan</strong>
                <span>{pendingMemberChangeRequests.length} pengajuan menunggu pengurus</span>
              </button>
            )}
            <button className="hub-btn add" disabled={!canProposeMembers} onClick={() => openInputGuard('add')}>
              <strong>{isCoordinator ? 'Usulkan Anggota Lama' : 'Input Anggota Baru'}</strong>
              <span>{isCoordinator ? 'Anggota lama hidup yang belum tercatat' : 'Pendaftaran dan pembayaran lahan'}</span>
            </button>
            {canManageMembers && (
              <button className="hub-btn add" onClick={() => openInputGuard('add_deceased')}>
                <strong>Tambah Data Almarhum</strong>
                <span>Khusus anggota meninggal yang belum ada di sistem</span>
              </button>
            )}
            {isCoordinator && (
              <button className="hub-btn search" onClick={() => setMode('proposals')}>
                <strong>Daftar Usulan</strong>
                <span>{pendingCoordinatorProposalCount ? `${pendingCoordinatorProposalCount} menunggu` : 'Pantau status usulan'}</span>
              </button>
            )}
          </div>
        </div>
      )}

      {mode === 'proposals' && isCoordinator && (
        <div className="panel">
          <div className="panel-heading">
            <h2>Daftar Usulan</h2>
            <div className="heading-actions">
              <button className="small-button ghost" onClick={() => setMode('hub')}>Kembali</button>
            </div>
          </div>
          <div className="data-list">
            {coordinatorProposalItems.map((item) => {
              const statusText = item.status === 'approved'
                ? 'Disetujui'
                : item.status === 'rejected'
                  ? 'Ditolak'
                  : 'Menunggu';
              const statusClass = item.status === 'approved'
                ? 'approved'
                : item.status === 'rejected'
                  ? 'rejected'
                  : 'pending';
              return (
                <article className="data-row" key={item.id}>
                  <div>
                    <strong>{item.number} - {item.name}</strong>
                    <span>{item.kind}</span>
                    <span>Diajukan oleh: {item.submittedByName || `Koordinator RT ${item.submittedByRt || scopedRt}`}{item.submittedByRt ? ` | RT ${item.submittedByRt}` : ''}</span>
                    <span>Tanggal: {item.submittedAt ? formatDate(String(item.submittedAt).slice(0, 10)) : '-'}</span>
                    <span>{item.summary}</span>
                    {item.reviewedBy && (
                      <span>Direview oleh: {item.reviewedBy}{item.reviewedAt ? ` | ${formatDate(String(item.reviewedAt).slice(0, 10))}` : ''}</span>
                    )}
                  </div>
                  <span className={`proposal-status ${statusClass}`}>{statusText}</span>
                </article>
              );
            })}
            {coordinatorProposalItems.length === 0 && <div className="empty-state">Belum ada usulan dari koordinator RT ini.</div>}
          </div>
        </div>
      )}

      {mode === 'changes' && canManageMembers && (
        <div className="panel">
          <div className="panel-heading">
            <h2>Approval Data Anggota</h2>
            <div className="heading-actions">
              <button className="small-button ghost" onClick={() => setMode('hub')}>Kembali</button>
            </div>
          </div>
          <div className="data-list">
            {pendingMemberChangeRequests.map((request) => {
              const member = state.members.find((item) => item.id === request.memberId) || request.beforeData;
              const changeRows = getMemberChangeRows(request, member, state);
              const isRegistration = request.type === 'member_registration';
              return (
                <article className="data-row" key={request.id}>
                  <div>
                    <strong>{isRegistration ? 'Pendaftaran Anggota Baru' : request.memberNumber || member?.number || '-'} - {request.memberName || member?.name || '-'}</strong>
                    <span>Diajukan: {request.submittedByName || (isRegistration ? 'Warga' : 'Koordinator')}{request.submittedByRt ? ` RT ${request.submittedByRt}` : ''} | {request.createdAt ? formatDate(String(request.createdAt).slice(0, 10)) : '-'}</span>
                    <div className="approval-diff-list">
                      {changeRows.map((row) => (
                        <div className="approval-diff-row" key={row.key}>
                          <span>{row.label}</span>
                          <strong>{isRegistration ? row.value : `Sebelumnya: ${row.before} | Usulan: ${row.after}`}</strong>
                        </div>
                      ))}
                      {changeRows.length === 0 && (
                        <span>{isRegistration ? 'Data pendaftaran belum terbaca.' : 'Tidak ada perbedaan field utama yang terbaca.'}</span>
                      )}
                    </div>
                  </div>
                  <div className="heading-actions">
                    <button type="button" className="small-button" onClick={() => onApproveMemberChange?.(request.id)}>Terima</button>
                    <button type="button" className="small-button ghost" onClick={() => onRejectMemberChange?.(request.id)}>Tolak</button>
                  </div>
                </article>
              );
            })}
            {pendingMemberChangeRequests.length === 0 && <div className="empty-state">Belum ada pendaftaran atau perubahan data yang menunggu approval.</div>}
          </div>
        </div>
      )}

      {mode === 'search' && (
        <div className="panel">
        <div className="panel-heading">
          <h2>Cari Anggota</h2>
          <div className="heading-actions">
            <button className="small-button ghost" onClick={() => setMode('hub')}>Kembali</button>
          </div>
        </div>
        <div className="search-row">
          <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Cari nama, nomor, alamat, ahli waris" />
          <FilterDropdown label="Filter status anggota" value={statusFilter} options={statusFilterOptions} onChange={setStatusFilter} />
          <FilterDropdown label="Filter kelengkapan data" value={qualityFilter} options={qualityFilterOptions} onChange={setQualityFilter} />
          <FilterDropdown label="Filter RT" value={rtFilter} options={rtFilterOptions} onChange={setRtFilter} />
        </div>
        {canManageMembers && verificationFilter === 'pending' && (
          <div className="info-item" style={{ marginBottom: 16, background: '#eff6ff', borderColor: '#bfdbfe', color: '#1e3a8a' }}>
            <span>Mode Verifikasi</span>
            <strong>Menampilkan usulan anggota dari koordinator yang perlu dicek pengurus.</strong>
            <button type="button" className="small-button ghost" style={{ marginTop: 10, width: 'fit-content' }} onClick={() => setVerificationFilter('semua')}>Tampilkan semua anggota</button>
          </div>
        )}
        <div className="data-list">
          {visibleFilteredMembers.map((member) => (
            <article
              key={member.id}
              className={`data-row clickable ${selectedMember?.id === member.id ? 'selected' : ''}`}
              onClick={(event) => openMemberDetailFromRow(member, event)}
            >
              <div>
                <strong>{member.number} - {member.name}</strong>
                <span>
                  Status: {member.status} | Alamat KTP: {formatAddress(member.ktpAddress) || member.address || '-'}
                  {member.verificationStatus === 'pending' ? ' | Menunggu verifikasi pengurus' : ''}
                  {member.verificationStatus === 'pending' && getLegacyMemberProof(member)?.url ? ' | Ada bukti pendukung' : ''}
                  {member.verificationStatus === 'rejected' ? ' | Usulan ditolak' : ''}
                  {member.status === 'meninggal' ? ` | Tgl meninggal: ${member.deathDate || '-'} | Ahli waris: ${member.heirName || '-'}` : ''}
                </span>
              </div>
            </article>
          ))}
          {filteredMembers.length === 0 && <div className="empty-state">Anggota tidak ditemukan.</div>}
        </div>
        {filteredMembers.length > memberSearchPageSize && (
          <div className="pagination-bar">
            <span className="pagination-info">
              Menampilkan {memberSearchStartIndex + 1}-{Math.min(memberSearchStartIndex + memberSearchPageSize, filteredMembers.length)} dari {filteredMembers.length} anggota
            </span>
            <div className="pagination-pages" aria-label="Halaman cari anggota">
              <button type="button" className="page-button" disabled={currentMemberSearchPage === 1} onClick={() => goToMemberSearchPage(currentMemberSearchPage - 1)}>
                Prev
              </button>
              {memberSearchPageNumbers.map((number, index) => (
                <button
                  key={`${number}-${index}`}
                  type="button"
                  className={`page-button ${number === currentMemberSearchPage ? 'is-active' : ''}`}
                  onClick={() => goToMemberSearchPage(number)}
                >
                  {number}
                </button>
              ))}
              <button type="button" className="page-button" disabled={currentMemberSearchPage === memberSearchTotalPages} onClick={() => goToMemberSearchPage(currentMemberSearchPage + 1)}>
                Next
              </button>
            </div>
          </div>
        )}
      </div>
      )}

      <div className="member-side">
        {mode === 'detail' && selectedMember && (
          <div className="panel">
          <div className="panel-heading">
            <h2>Detail Anggota</h2>
            <div className="heading-actions">
              {canManageMembers && selectedMember.verificationStatus === 'pending' && (
                <>
                  <button
                    className="small-button"
                    onClick={() => {
                      if (!requireValidRt(selectedMember.ktpAddress, 'RT KTP')) return;
                      onUpdateMember(selectedMember.id, {
                        verificationStatus: 'approved',
                        verifiedAt: new Date().toISOString(),
                        verifiedByRole: 'pengurus',
                        number: String(selectedMember.number || '').startsWith('USUL-')
                          ? getNextMemberNumber(state.members.filter((member) => member.id !== selectedMember.id), selectedMember.ktpAddress?.rt)
                          : selectedMember.number,
                      });
                    }}
                  >
                    Setujui
                  </button>
                  <button className="small-button ghost" onClick={() => onUpdateMember(selectedMember.id, { verificationStatus: 'rejected', verifiedAt: new Date().toISOString(), verifiedByRole: 'pengurus' })}>Tolak</button>
                </>
              )}
              {canEditMembers && !editForm && (
                <button className="small-button danger" onClick={startEditing}>Ubah Data</button>
              )}
              {memberDeleteEnabled && !editForm && (
                <button className="small-button danger" onClick={requestDeleteSelectedMember}>Hapus Anggota</button>
              )}
              <button className="small-button ghost" onClick={() => { setMode('search'); setEditForm(null); setEditOriginalForm(null); }}>Kembali</button>
            </div>
          </div>
          {editForm ? (
            <form className="entry-form two-column-form" onSubmit={saveEdit}>
              <div className="avatar-section avatar-section--form form-span">
                <div className="avatar-box">
                  {selectedMember.photo ? (
                    <img src={selectedMember.photoThumbUrl || selectedMember.photo} alt={selectedMember.name} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                  ) : (
                    <div style={{ textAlign: 'center' }}>
                      <div className="avatar-placeholder-text">
                        {selectedMember.name ? selectedMember.name.split(' ').map(n => n[0]).slice(0, 2).join('').toUpperCase() : '?'}
                      </div>
                      <span className="avatar-placeholder-label">Belum Ada Foto</span>
                    </div>
                  )}
                </div>
                <label className="upload-avatar-btn">
                  <span>{photoUploading ? 'Mengupload...' : 'Upload Foto'}</span>
                  <input type="file" accept="image/*" disabled={photoUploading} onChange={(e) => {
                    const file = e.target.files[0];
                    if (file) {
                      uploadMemberPhoto(file);
                    }
                    e.target.value = '';
                  }} style={{ display: 'none' }} />
                </label>
                {selectedMember.photo && (
                  <button
                    type="button"
                    onClick={() => {
                      if (isCoordinator) {
                        onRequestMemberChange?.({
                          id: uid('chg'),
                          type: 'member_update',
                          status: 'pending',
                          memberId: selectedMember.id,
                          memberNumber: selectedMember.number || '',
                          memberName: selectedMember.name || '',
                          beforeData: selectedMember,
                          proposedData: { photo: null, photoPublicId: null, photoThumbUrl: null },
                          submittedByRole: 'koordinator',
                          submittedByRt: scopedRt,
                          submittedByName: `Koordinator RT ${scopedRt}`,
                          createdAt: new Date().toISOString(),
                        });
                        alert('Penghapusan foto dikirim ke pengurus untuk disetujui. Data asli belum berubah.');
                        return;
                      }
                      onUpdateMember(selectedMember.id, { photo: null, photoPublicId: null, photoThumbUrl: null });
                    }}
                    className="small-button ghost"
                    style={{ width: '100%', minHeight: '36px', fontSize: '12px' }}
                  >
                    Hapus Foto
                  </button>
                )}
              </div>
              <Field label="Nomor Anggota">
                <input
                  value={editForm.number}
                  onChange={(e) => canEditMemberNumber && updateEdit('number', e.target.value)}
                  readOnly={!canEditMemberNumber}
                  disabled={!canEditMemberNumber}
                  title={canEditMemberNumber ? '' : 'Nomor anggota dibuat oleh sistem dan tidak bisa diubah.'}
                />
              </Field>
              <Field label="Nama"><input value={editForm.name} onChange={(e) => updateEdit('name', e.target.value)} /></Field>
              <Field label="HP"><input value={editForm.phone} onChange={(e) => updateEdit('phone', e.target.value)} /></Field>
              <Field label="Tanggal Lahir"><input type="date" value={editForm.birthDate} onChange={(e) => updateEdit('birthDate', e.target.value)} /></Field>

              {canEditStatus && (
                <>
                  <Field label="Status Anggota">
                    <FilterDropdown label="Status anggota" value={editForm.status} options={memberStatusOptions} onChange={(status) => updateEdit('status', status)} />
                  </Field>
                  {editForm.status === 'aktif' && (
                    <label className="check-row payer-row">
                      <input type="checkbox" checked={editForm.wajibIuran} onChange={(e) => updateEdit('wajibIuran', e.target.checked)} />
                      <span>Wajib membayar iuran bulanan</span>
                    </label>
                  )}
                  {editForm.status === 'pasif' && (
                    <div className="form-span passive-reason-panel">
                      <Field label="Alasan Pasif">
                        <FilterDropdown label="Alasan pasif" value={editForm.passiveReason} options={passiveReasonOptions} onChange={(value) => updateEdit('passiveReason', value)} />
                      </Field>
                      {editForm.passiveReason === 'pindah_luar_kota' && (
                        <Field label="Alamat Sekarang">
                          <input value={editForm.passiveCurrentAddress} onChange={(e) => updateEdit('passiveCurrentAddress', e.target.value)} placeholder="Alamat domisili sekarang di luar kota" />
                        </Field>
                      )}
                      {editForm.passiveReason === 'lainnya' && (
                        <Field label="Keterangan Alasan">
                          <input value={editForm.passiveNote} onChange={(e) => updateEdit('passiveNote', e.target.value)} placeholder="Tulis alasan pasif" />
                        </Field>
                      )}
                      {editForm.passiveReason === 'kemauan_sendiri' && (
                        <Field label="Keterangan Tambahan">
                          <input value={editForm.passiveNote} onChange={(e) => updateEdit('passiveNote', e.target.value)} placeholder="Boleh dikosongi" />
                        </Field>
                      )}
                    </div>
                  )}
                  {editForm.status === 'meninggal' && (
                    <div className="heirs-section form-span">
                      <Field label="Tanggal Meninggal">
                        <input type="date" value={editForm.deathDate} onChange={(e) => updateEdit('deathDate', e.target.value)} />
                      </Field>
                      <Field label="Dimakamkan di Makam RW 04?">
                        <FilterDropdown
                          label="Dimakamkan di Makam RW 04?"
                          value={editForm.buriedAtRw04 ? 'ya' : 'tidak'}
                          options={[
                            { value: 'ya', label: 'Ya, di Makam RW 04' },
                            { value: 'tidak', label: 'Tidak / di luar Makam RW 04' },
                          ]}
                          onChange={(value) => updateEdit('buriedAtRw04', value === 'ya')}
                        />
                      </Field>
                      {editForm.buriedAtRw04 ? (
                        <>
                          <div className="info-item">
                            {isCoordinator
                              ? 'Nomor makam dipilih otomatis dari petak tersedia. Data ini akan diverifikasi pengurus.'
                              : 'Harap pilih makam tersedia. Data ini akan diverifikasi pengurus.'}
                          </div>
                          <Field label="Nomor Makam">
                            {isCoordinator ? (
                              <div className="info-item compact">
                                <span>Makam otomatis</span>
                                <strong>{editAvailableGraves.find((grave) => grave.id === editForm.graveId)?.number || 'Tidak ada makam tersedia'}</strong>
                              </div>
                            ) : (
                              <GravePicker
                                blocks={state.blocks}
                                graves={editAvailableGraves}
                                value={editForm.graveId}
                                onChange={(graveId) => updateEdit('graveId', graveId)}
                                blockValue={editGraveBlockFilter}
                                onBlockChange={setEditGraveBlockFilter}
                              />
                            )}
                          </Field>
                        </>
                      ) : (
                        <div className="info-item">
                          Dicatat sebagai administrasi anggota meninggal saja. Tidak membuat data makam dan tidak ada kewajiban pemeliharaan.
                        </div>
                      )}
                      <div className="panel-heading compact">
                        <h2>Penanggung Jawab / Ahli Waris</h2>
                        <button type="button" className="small-button ghost" onClick={addEditHeir}>Tambah</button>
                      </div>
                      {editForm.heirs.map((heir, index) => (
                        <div className="heir-card" key={heir.id}>
                          <div className="heir-title">
                            <strong>Ahli Waris {index + 1}</strong>
                            {editForm.heirs.length > 1 && <button type="button" className="icon-button" onClick={() => removeEditHeir(heir.id)}>Hapus</button>}
                          </div>
                          <Field label="Ambil dari Anggota Aktif">
                            <FilterDropdown label="Ambil dari anggota aktif" value={heir.memberId} options={editActiveMemberOptions} onChange={(memberId) => updateEditHeir(heir.id, 'memberId', memberId)} />
                          </Field>
                          <Field label="Nama Ahli Waris"><input value={heir.name} onChange={(e) => updateEditHeir(heir.id, 'name', e.target.value)} /></Field>
                          <Field label="Hubungan"><input value={heir.relation} onChange={(e) => updateEditHeir(heir.id, 'relation', e.target.value)} /></Field>
                          <Field label="HP"><input value={heir.phone} onChange={(e) => updateEditHeir(heir.id, 'phone', e.target.value)} /></Field>
                        </div>
                      ))}
                    </div>
                  )}
                </>
              )}
              
              <fieldset className="address-fieldset form-span">
                <legend>Alamat KTP</legend>
                <Field label="Alamat"><input value={editForm.ktpAddress.street} onChange={(e) => updateEditAddress('ktpAddress', 'street', e.target.value)} /></Field>
                <div className="mini-grid">
                  <Field label="RT"><RtInput value={editForm.ktpAddress.rt} disabled={isCoordinator} onChange={(value) => updateEditAddress('ktpAddress', 'rt', value)} /></Field>
                  <Field label="RW"><input value={editForm.ktpAddress.rw} onChange={(e) => updateEditAddress('ktpAddress', 'rw', e.target.value)} /></Field>
                </div>
                <Field label="Kelurahan"><input value={editForm.ktpAddress.village} onChange={(e) => updateEditAddress('ktpAddress', 'village', e.target.value)} /></Field>
                <Field label="Kecamatan"><input value={editForm.ktpAddress.district} onChange={(e) => updateEditAddress('ktpAddress', 'district', e.target.value)} /></Field>
                <Field label="Kota"><input value={editForm.ktpAddress.city} onChange={(e) => updateEditAddress('ktpAddress', 'city', e.target.value)} /></Field>
              </fieldset>

              <fieldset className="address-fieldset form-span">
                <legend>Alamat Domisili</legend>
                <label className="check-row">
                  <input type="checkbox" checked={editForm.domicileSameAsKtp} onChange={(e) => toggleEditDomicileSame(e.target.checked)} />
                  Sama dengan alamat KTP
                </label>
                {!editForm.domicileSameAsKtp && (
                  <>
                    <Field label="Alamat"><input value={editForm.domicileAddress.street} onChange={(e) => updateEditAddress('domicileAddress', 'street', e.target.value)} /></Field>
                    <div className="mini-grid">
                      <Field label="RT"><RtInput value={editForm.domicileAddress.rt} disabled={isCoordinator} onChange={(value) => updateEditAddress('domicileAddress', 'rt', value)} /></Field>
                      <Field label="RW"><input value={editForm.domicileAddress.rw} onChange={(e) => updateEditAddress('domicileAddress', 'rw', e.target.value)} /></Field>
                    </div>
                    <Field label="Kelurahan"><input value={editForm.domicileAddress.village} onChange={(e) => updateEditAddress('domicileAddress', 'village', e.target.value)} /></Field>
                    <Field label="Kecamatan"><input value={editForm.domicileAddress.district} onChange={(e) => updateEditAddress('domicileAddress', 'district', e.target.value)} /></Field>
                    <Field label="Kota"><input value={editForm.domicileAddress.city} onChange={(e) => updateEditAddress('domicileAddress', 'city', e.target.value)} /></Field>
                  </>
                )}
              </fieldset>

              <Field label="Tanggal Bergabung"><input value={editForm.joinedAt} onChange={(e) => updateEdit('joinedAt', e.target.value)} type="date" /></Field>
              <Field label="Keterangan Tambahan"><input value={editForm.notes} onChange={(e) => updateEdit('notes', e.target.value)} /></Field>
              
              {canManageMembers && (
                <div className="form-span" style={{ marginTop: '12px', padding: '20px', background: '#f8fafc', borderRadius: '8px', border: '1px solid var(--border)' }}>
                  <h3 style={{ fontSize: '15px', marginBottom: '16px', color: 'var(--text-main)', fontWeight: 900 }}>Perjanjian Lahan Makam</h3>
                  <Field label="Status Pembayaran Lahan">
                    <FilterDropdown label="Status pembayaran lahan" value={editForm.landStatus} options={landStatusOptions} onChange={(value) => updateEdit('landStatus', value)} />
                  </Field>
                  {editForm.landStatus === 'tracked' && (
                    <Field label="Harga Lahan yang Disepakati"><input type="number" value={editForm.landTotal} onChange={(e) => updateEdit('landTotal', e.target.value)} /></Field>
                  )}
                </div>
              )}

              <div className="form-span" style={{ display: 'flex', gap: '12px', marginTop: '16px' }}>
                <button type="submit" className="primary-button" style={{ width: 'auto', minHeight: '48px', padding: '0 32px' }}>Simpan Perubahan</button>
                <button type="button" className="small-button ghost" style={{ width: 'auto', minHeight: '48px', padding: '0 24px' }} onClick={() => { setEditForm(null); setEditOriginalForm(null); }}>Batal</button>
              </div>
            </form>
          ) : (
            <>
              <div className="member-detail-container">
                <div className="avatar-section">
                  <div className="avatar-box">
                    {selectedMember.photo ? (
                      <img src={selectedMember.photoThumbUrl || selectedMember.photo} alt={selectedMember.name} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                    ) : (
                      <div style={{ textAlign: 'center' }}>
                        <div className="avatar-placeholder-text">
                          {selectedMember.name ? selectedMember.name.split(' ').map(n => n[0]).slice(0, 2).join('').toUpperCase() : '?'}
                        </div>
                        <span className="avatar-placeholder-label">Belum Ada Foto</span>
                      </div>
                    )}
                  </div>
                </div>

                <div className="detail-grid">
                  {selectedMember.verificationStatus === 'pending' && <Info label="Verifikasi" value="Menunggu verifikasi pengurus" />}
                  {selectedMember.verificationStatus === 'rejected' && <Info label="Verifikasi" value="Usulan ditolak" />}
                  <Info label="Nama" value={displayMemberName(selectedMember)} />
                  <Info label="Status" value={selectedMember.status} />
                  {selectedMember.status === 'pasif' && <Info label="Alasan Pasif" value={formatPassiveReason(selectedMember.passiveReason)} />}
                  {selectedMember.status === 'pasif' && selectedMember.passiveCurrentAddress && <Info label="Alamat Sekarang" value={selectedMember.passiveCurrentAddress} />}
                  {selectedMember.status === 'pasif' && selectedMember.passiveNote && <Info label="Keterangan Pasif" value={selectedMember.passiveNote} />}
                  <Info label="Wajib Iuran Bulanan" value={selectedMember.wajibIuran ? 'Ya' : 'Tidak'} />
                  {selectedMember.status === 'meninggal' && <Info label="Tanggal Meninggal" value={selectedMember.deathDate || '-'} />}
                  {selectedMember.status === 'meninggal' && <Info label="Hak Santunan Duka" value={selectedMember.santunanEligible !== false ? 'Berhak' : 'Tidak berhak'} />}
                  {selectedMember.status === 'meninggal' && <Info label="Status Sebelum Meninggal" value={selectedMember.previousStatus || '-'} />}
                  <Info label="HP" value={selectedMember.phone || '-'} />
                  <Info label="Tanggal Lahir" value={selectedMember.birthDate || '-'} />
                  <Info label="Alamat KTP" value={formatAddress(selectedMember.ktpAddress) || selectedMember.address || '-'} />
                  <Info label="Alamat Domisili" value={selectedMember.domicileSameAsKtp ? 'Sama dengan KTP' : formatAddress(selectedMember.domicileAddress)} />
                  <Info label="Tanggal Bergabung" value="-" />
                  <Info label="Ahli Waris" value={selectedMember.heirName || '-'} />
                  <Info label="HP Ahli Waris" value={selectedMember.heirPhone || '-'} />
                  {selectedMember.heirs?.length > 1 && <Info label="Ahli Waris Tambahan" value={selectedMember.heirs.slice(1).map((heir) => `${heir.name} (${heir.relation})`).join(', ')} />}
                  <Info label="Makam/Lahan" value={memberGrave ? memberGrave.number : '-'} />
                  {memberLandStatus === 'historical_paid' ? (
                    <Info label="Status Lahan" value="Lunas sebelum sistem" />
                  ) : (
                    <>
                      <Info label="Harga Lahan" value={memberPurchase ? rupiah.format(memberPurchase.total) : '-'} />
                      <Info label="Terbayar" value={memberPurchase ? rupiah.format(memberPurchase.paid) : '-'} />
                      <Info label="Sisa" value={memberPurchase ? (remaining <= 0 ? 'Lunas' : rupiah.format(remaining)) : '-'} />
                    </>
                  )}
                </div>
              </div>
              {selectedMember.verificationStatus === 'pending' && getLegacyMemberProof(selectedMember)?.url && (
                <div className="member-proof-panel">
                  <div>
                    <span>Bukti Pendukung Anggota Lama</span>
                    <strong>{getLegacyMemberProof(selectedMember).filename || 'Lampiran usulan koordinator'}</strong>
                  </div>
                  <a
                    className="small-button ghost"
                    href={getLegacyMemberProof(selectedMember).url}
                    target="_blank"
                    rel="noreferrer"
                  >
                    Lihat Bukti
                  </a>
                </div>
              )}
              <div className="member-audit-panel">
                <div className="panel-heading compact">
                  <h2>Riwayat Perubahan</h2>
                  <span>{selectedMemberAuditEntries.length ? `${selectedMemberAuditEntries.length} terakhir` : 'Belum ada log'}</span>
                </div>
                {selectedMemberAuditEntries.length ? (
                  <div className="member-audit-list">
                    {selectedMemberAuditEntries.map((entry, index) => (
                      <article className="member-audit-row" key={`${entry.at || 'audit'}-${index}`}>
                        <div>
                          <strong>{formatAuditAction(entry.action)}</strong>
                          <span>{entry.operatorName || entry.loginName || '-'}</span>
                        </div>
                        <div>
                          <strong>{formatDateTime(entry.at)}</strong>
                          <span>{[entry.role, entry.rtScope ? `RT ${entry.rtScope}` : ''].filter(Boolean).join(' | ') || '-'}</span>
                        </div>
                      </article>
                    ))}
                  </div>
                ) : (
                  <div className="empty-state compact">Belum ada riwayat perubahan untuk anggota ini.</div>
                )}
              </div>
              <div className="member-dues-panel">
                <div className="panel-heading compact">
                  <h2>Riwayat Iuran Bulanan</h2>
                  <span>{memberPaidMonthlyRows.length} lunas</span>
                </div>
                <div className="member-dues-summary">
                  <Info label="Total Lunas" value={`${memberPaidMonthlyRows.length} bulan`} />
                  <Info label="Tunggakan" value={`${memberUnpaidMonthlyRows.length} bulan`} />
                  <Info label="Terakhir Bayar" value={memberMonthlyDues[0]?.period || '-'} />
                </div>
                {memberDueRows.length ? (
                  <div className="member-dues-list">
                    {memberDueRows.map((row) => (
                      <article className={`member-due-row ${row.paid ? 'is-paid' : 'is-unpaid'}`} key={row.period}>
                        <div>
                          <strong>{row.period}</strong>
                          <span>{row.paid ? `${row.due.date || '-'} | ${row.due.officer || '-'}` : 'Belum bayar'}</span>
                        </div>
                        <div>
                          <strong>{row.paid ? uang(row.due.amount || state.settings.iuranBulanan || 0) : uang(state.settings.iuranBulanan || 0)}</strong>
                          <span>{row.paid ? 'Lunas' : 'Tunggakan'}</span>
                        </div>
                      </article>
                    ))}
                  </div>
                ) : selectedMember.wajibIuran === false ? (
                  <div className="empty-state compact">Anggota ini tidak wajib iuran bulanan dan belum punya riwayat pembayaran.</div>
                ) : (
                  <div className="empty-state compact">Belum ada periode iuran yang perlu ditampilkan.</div>
                )}
              </div>
              {selectedMember.status === 'meninggal' && (
                <div className="member-dues-panel">
                  <div className="panel-heading compact">
                    <h2>Riwayat Pemeliharaan Makam</h2>
                    <span>{memberPaidMaintenanceRows.length} lunas</span>
                  </div>
                  <div className="member-dues-summary">
                    <Info label="Makam" value={memberGrave?.number || '-'} />
                    <Info label="Total Lunas" value={`${memberPaidMaintenanceRows.length} tagihan`} />
                    <Info label="Belum Lunas" value={`${memberPendingMaintenanceRows.length} tagihan`} />
                  </div>
                  {memberMaintenanceBills.length ? (
                    <div className="member-dues-list">
                      {memberMaintenanceBills.map((bill) => (
                        <article className={`member-due-row ${bill.status === 'paid' ? 'is-paid' : 'is-unpaid'}`} key={bill.id || `${bill.graveId}-${bill.period}`}>
                          <div>
                            <strong>{formatMaintenancePeriod(bill.period)}</strong>
                            <span>
                              PJ/Pembayar: {bill.payerName || bill.auditMetadata?.payerName || '-'}
                              {bill.responsiblePhone ? ` | ${bill.responsiblePhone}` : ''}
                            </span>
                            <span>
                              {bill.status === 'paid' ? `Diterima: ${bill.paidAt ? formatDate(bill.paidAt) : '-'}` : 'Belum bayar'}
                              {maintenanceBillDepositor(bill) ? ` | Penyetor: ${maintenanceBillDepositor(bill)}` : ''}
                              {bill.officer ? ` | Petugas: ${bill.officer}` : ''}
                            </span>
                          </div>
                          <div>
                            <strong>{uang(bill.amount || state.settings.iuranPemeliharaan || 0)}</strong>
                            <span>{bill.status === 'paid' ? 'Lunas' : 'Tunggakan'}</span>
                          </div>
                        </article>
                      ))}
                    </div>
                  ) : (
                    <div className="empty-state compact">Belum ada riwayat pembayaran pemeliharaan makam untuk anggota ini.</div>
                  )}
                </div>
              )}
            </>
          )}
          </div>
        )}

        {(mode === 'add' || mode === 'add_deceased') && (
          <div className="panel">
          <div className="panel-heading">
            <h2>{mode === 'add_deceased' ? 'Tambah Data Almarhum' : (isCoordinator ? 'Usulan Anggota Lama' : 'Input Data Anggota Baru')}</h2>
            <button className="small-button ghost" onClick={() => setMode('hub')}>Tutup</button>
          </div>
          {mode === 'add_deceased' && (
            <div className="info-item form-span" style={{ marginBottom: '18px', color: '#166534', background: '#f0fdf4', borderColor: '#bbf7d0' }}>
              <span>Khusus Pendataan</span>
              <strong>Khusus anggota meninggal yang belum ada di sistem. Data disimpan sebagai almarhum dan tidak masuk iuran bulanan.</strong>
            </div>
          )}
          {isCoordinator && (
            <div className="info-item form-span" style={{ marginBottom: '18px', color: '#92400e', background: '#fffbeb', borderColor: '#fde68a' }}>
              <span>Catatan Koordinator</span>
              <strong>Form ini hanya untuk mengusulkan anggota lama yang masih hidup dan belum tercatat. Anggota baru murni, data meninggal, serta pembayaran lahan/makam akan diverifikasi dan dilengkapi pengurus.</strong>
            </div>
          )}
          <form className="entry-form two-column-form" onSubmit={submit}>
            {!isCoordinator && (
              <Field label="Nomor Anggota">
                <input value="" readOnly disabled placeholder="Otomatis oleh sistem" />
              </Field>
            )}
            <Field label="Nama"><input value={form.name} onChange={(e) => update('name', e.target.value)} /></Field>
            <Field label="HP"><input value={form.phone} onChange={(e) => update('phone', e.target.value)} /></Field>
            <Field label="Tanggal Lahir"><input type="date" value={form.birthDate} onChange={(e) => update('birthDate', e.target.value)} /></Field>
            {mode === 'add_deceased' && (
              <>
                <Field label="Tanggal Meninggal"><input type="date" value={form.deathDate} onChange={(e) => update('deathDate', e.target.value)} /></Field>
                <Field label="Nama Ahli Waris"><input value={form.heirName} onChange={(e) => update('heirName', e.target.value)} /></Field>
                <Field label="HP Ahli Waris"><input value={form.heirPhone} onChange={(e) => update('heirPhone', e.target.value)} /></Field>
                <Field label="Dimakamkan di Makam RW 04?">
                  <FilterDropdown
                    label="Dimakamkan di Makam RW 04?"
                    value={form.buriedAtRw04 ? 'ya' : 'tidak'}
                    options={[
                      { value: 'ya', label: 'Ya, pakai petak makam RW 04' },
                      { value: 'tidak', label: 'Tidak, dimakamkan di luar' },
                    ]}
                    onChange={(value) => update('buriedAtRw04', value === 'ya')}
                  />
                </Field>
                {form.buriedAtRw04 && (
                  <Field label="Nomor Makam">
                    <GravePicker
                      blocks={state.blocks}
                      graves={availableGraves}
                      value={form.graveId}
                      onChange={(graveId) => update('graveId', graveId)}
                      blockValue={deceasedGraveBlockFilter}
                      onBlockChange={setDeceasedGraveBlockFilter}
                    />
                  </Field>
                )}
              </>
            )}
            {isCoordinator && (
              <Field label="Status Anggota Lama">
                <FilterDropdown label="Status anggota lama" value={form.status} options={coordinatorAddStatusOptions} onChange={(status) => update('status', status)} />
              </Field>
            )}
            {isCoordinator && (
              <Field label="Foto Anggota (opsional)">
                <input type="file" accept="image/*" disabled={photoUploading} onChange={(event) => uploadProposedMemberPhoto(event.target.files?.[0])} />
                {form.photo && <span style={{ color: 'var(--success)', fontSize: 12, fontWeight: 800 }}>Foto siap disimpan</span>}
              </Field>
            )}
            <fieldset className="address-fieldset form-span">
              <legend>Alamat KTP</legend>
              <Field label="Alamat"><input value={form.ktpAddress.street} onChange={(e) => updateAddress('ktpAddress', 'street', e.target.value)} /></Field>
              <div className="mini-grid">
                <Field label="RT"><RtInput value={form.ktpAddress.rt} disabled={isCoordinator} onChange={(value) => updateAddress('ktpAddress', 'rt', value)} /></Field>
                <Field label="RW"><input value={form.ktpAddress.rw} onChange={(e) => updateAddress('ktpAddress', 'rw', e.target.value)} /></Field>
              </div>
              <Field label="Kelurahan"><input value={form.ktpAddress.village} onChange={(e) => updateAddress('ktpAddress', 'village', e.target.value)} /></Field>
              <Field label="Kecamatan"><input value={form.ktpAddress.district} onChange={(e) => updateAddress('ktpAddress', 'district', e.target.value)} /></Field>
              <Field label="Kota"><input value={form.ktpAddress.city} onChange={(e) => updateAddress('ktpAddress', 'city', e.target.value)} /></Field>
            </fieldset>
            <fieldset className="address-fieldset form-span">
              <legend>Alamat Domisili</legend>
              <label className="check-row">
                <input type="checkbox" checked={form.domicileSameAsKtp} onChange={(e) => toggleDomicileSame(e.target.checked)} />
                Sama dengan alamat KTP
              </label>
              {!form.domicileSameAsKtp && (
                <>
                  <Field label="Alamat"><input value={form.domicileAddress.street} onChange={(e) => updateAddress('domicileAddress', 'street', e.target.value)} /></Field>
                  <div className="mini-grid">
                    <Field label="RT"><RtInput value={form.domicileAddress.rt} disabled={isCoordinator} onChange={(value) => updateAddress('domicileAddress', 'rt', value)} /></Field>
                    <Field label="RW"><input value={form.domicileAddress.rw} onChange={(e) => updateAddress('domicileAddress', 'rw', e.target.value)} /></Field>
                  </div>
                  <Field label="Kelurahan"><input value={form.domicileAddress.village} onChange={(e) => updateAddress('domicileAddress', 'village', e.target.value)} /></Field>
                  <Field label="Kecamatan"><input value={form.domicileAddress.district} onChange={(e) => updateAddress('domicileAddress', 'district', e.target.value)} /></Field>
                  <Field label="Kota"><input value={form.domicileAddress.city} onChange={(e) => updateAddress('domicileAddress', 'city', e.target.value)} /></Field>
                </>
              )}
            </fieldset>
            {!isCoordinator && <Field label="Tanggal Bergabung"><input value={form.joinedAt} onChange={(e) => update('joinedAt', e.target.value)} type="date" /></Field>}
            <Field label="Keterangan Tambahan"><input value={form.notes} onChange={(e) => update('notes', e.target.value)} /></Field>
            {isCoordinator && (
              <Field label="Bukti Pendukung Anggota Lama">
                <label className="upload-avatar-btn file-upload-btn">
                  <span>{proofUploading ? 'Mengupload Bukti...' : form.supportingProof?.url ? 'Ganti File Bukti' : 'Pilih File Bukti'}</span>
                  <input
                    type="file"
                    accept=".pdf,image/jpeg,image/png,image/webp"
                    disabled={proofUploading}
                    onChange={(event) => {
                      uploadProposedMemberProof(event.target.files?.[0]);
                      event.target.value = '';
                    }}
                    style={{ display: 'none' }}
                  />
                </label>
                <span style={{ color: 'var(--text-muted)', fontSize: 12, fontWeight: 800 }}>
                  Contoh: kartu anggota lama, buku iuran, KTP, atau bukti administrasi lain.
                </span>
                {form.supportingProof?.url && <span style={{ color: 'var(--success)', fontSize: 12, fontWeight: 800 }}>Bukti pendukung siap disimpan</span>}
              </Field>
            )}
            {!isCoordinator && mode !== 'add_deceased' && <div className="form-span" style={{ marginTop: '12px', padding: '20px', background: '#f8fafc', borderRadius: '8px', border: '1px solid var(--border)' }}>
              <h3 style={{ fontSize: '15px', marginBottom: '16px', color: 'var(--text-main)', fontWeight: 900 }}>Perjanjian Lahan Makam</h3>
              <Field label="Status Pembayaran Lahan">
                <FilterDropdown label="Status pembayaran lahan" value={form.landStatus} options={landStatusOptions} onChange={(value) => update('landStatus', value)} />
              </Field>
              {form.landStatus === 'tracked' && (
                <>
                  <Field label="Harga Lahan yang Disepakati"><input type="number" value={form.landTotal} onChange={(e) => update('landTotal', e.target.value)} placeholder="Misal: 3500000" /></Field>
                  <p style={{ fontSize: '13px', color: 'var(--text-muted)', marginTop: '8px', lineHeight: 1.5 }}>*Pembayaran pertama (DP atau Lunas) diinput terpisah oleh Bendahara di menu Buku Kas.</p>
                </>
              )}
              {form.landStatus === 'historical_paid' && (
                <p style={{ fontSize: '13px', color: 'var(--text-muted)', marginTop: '8px', lineHeight: 1.5 }}>*Untuk anggota lama. Tidak membuat transaksi kas dan tidak masuk tunggakan lahan.</p>
              )}
            </div>}
            <button type="submit" className="primary-button form-span" disabled={photoUploading || proofUploading} style={{ marginTop: '16px' }}>
              {photoUploading ? 'Mengupload Foto...' : proofUploading ? 'Mengupload Bukti...' : (mode === 'add_deceased' ? 'Simpan Data Almarhum' : (isCoordinator ? 'Kirim Usulan ke Pengurus' : 'Simpan Data Anggota'))}
            </button>
          </form>
          </div>
        )}

        {mode === 'death' && (
          <div className="panel">
            <div className="panel-heading">
              <h2>Catat Anggota Meninggal</h2>
              <button className="small-button ghost" onClick={() => setMode('hub')}>Tutup</button>
            </div>
            <form className="entry-form two-column-form" onSubmit={submitDeath}>
              <Field label="Filter RT">
                <FilterDropdown label="Filter RT" value={deathRtFilter} options={deathRtFilterOptions} onChange={setDeathRtFilter} />
              </Field>
              <Field label="Cari Anggota Aktif/Pasif">
                <input value={deathForm.memberQuery} onChange={(e) => updateDeath('memberQuery', e.target.value)} placeholder="Ketik nama, nomor, atau alamat" />
              </Field>
              <Field label="Anggota">
                <FilterDropdown label="Pilih anggota" value={deathForm.memberId} options={deathMemberOptions} onChange={(memberId) => updateDeath('memberId', memberId)} />
              </Field>
              <div className="info-item compact death-member-hint">
                <span>Kandidat</span>
                <strong>{filteredLivingMembers.length} anggota aktif/pasif{deathRtFilter === 'semua' ? '' : ` di RT ${deathRtFilter}`}</strong>
              </div>
              {deathMember && (
                <div className="info-item form-span">
                  <span>Status Sebelum Meninggal</span>
                  <strong>{deathMember.status === 'pasif' ? 'Pasif - tidak berhak santunan duka' : 'Aktif - berhak santunan duka'}</strong>
                </div>
              )}
              <Field label="Tanggal Meninggal"><input type="date" value={deathForm.deathDate} onChange={(e) => updateDeath('deathDate', e.target.value)} /></Field>
              <Field label="Nomor Makam">
                <GravePicker
                  blocks={state.blocks}
                  graves={availableGraves}
                  value={deathForm.graveId}
                  onChange={(graveId) => updateDeath('graveId', graveId)}
                  blockValue={deathGraveBlockFilter}
                  onBlockChange={setDeathGraveBlockFilter}
                />
              </Field>
              <div className="heirs-section form-span">
                <div className="panel-heading compact">
                  <h2>Ahli Waris</h2>
                  <button type="button" className="small-button ghost" onClick={addHeir}>Tambah</button>
                </div>
                {deathForm.heirs.map((heir, index) => (
                  <div className="heir-card" key={heir.id}>
                    <div className="heir-title">
                      <strong>Ahli Waris {index + 1}</strong>
                      {deathForm.heirs.length > 1 && <button type="button" className="icon-button" onClick={() => removeHeir(heir.id)}>Hapus</button>}
                    </div>
                    <Field label="Tautkan Anggota Aktif">
                      <FilterDropdown label="Tautkan anggota aktif" value={heir.memberId} options={activeMemberOptions} onChange={(memberId) => updateHeir(heir.id, 'memberId', memberId)} />
                    </Field>
                    <div className="mini-grid">
                      <Field label="Nama"><input value={heir.name} onChange={(e) => updateHeir(heir.id, 'name', e.target.value)} /></Field>
                      <Field label="Hubungan">
                        <FilterDropdown label="Hubungan ahli waris" value={heir.relation} options={heirRelationOptions} onChange={(relation) => updateHeir(heir.id, 'relation', relation)} />
                      </Field>
                    </div>
                    <Field label="HP"><input value={heir.phone} onChange={(e) => updateHeir(heir.id, 'phone', e.target.value)} /></Field>
                  </div>
                ))}
              </div>
              <Field label="Catatan"><input value={deathForm.notes} onChange={(e) => updateDeath('notes', e.target.value)} /></Field>
              <button type="submit" className="primary-button form-span">Simpan Data Meninggal</button>
            </form>
          </div>
        )}
      </div>
    </section>
  );
}

function Info({ label, value }) {
  return (
    <div className="info-item">
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  );
}

function MemberCard({ member, settings }) {
  const printedAt = today();
  const qrValue = buildQrPayload(member);
  const address = formatAddress(member.ktpAddress);
  return (
    <div className="member-card-preview">
      <div className="member-card-header">
        <img src="/logo-sinoman.png" alt="Logo Yayasan" onError={(e) => e.target.style.display = 'none'} />
        <div>
          <strong>Kartu Sinoman</strong>
          <span>{settings.nama}</span>
        </div>
      </div>
      <div className="member-card-body">
        <strong className="member-card-name">{displayMemberName(member, '-')}</strong>
        <span>Tanggal Lahir</span>
        <strong className="member-card-birth">{member.birthDate || '-'}</strong>
        <span>Alamat</span>
        <strong className="member-card-address">{address}</strong>
      </div>
      <div className="member-card-identity">
        <div className="member-card-code">
          <strong>{member.number || '-'}</strong>
        </div>
        <QrCode value={qrValue} />
      </div>
      <div className="member-card-print-date">Cetak {printedAt}</div>
    </div>
  );
}

function MemberCardBack() {
  return (
    <div className="member-card-preview member-card-preview-back">
      <div className="member-card-back-head">
        <strong>Ketentuan</strong>
        <span>Yayasan Sinoman Rajawali</span>
      </div>
      <div className="member-card-back-terms">
        {cardTerms.map((term, index) => (
          <p key={term}>
            <span>{index + 1}.</span> {term}
          </p>
        ))}
      </div>
    </div>
  );
}

function buildQrPayload(member) {
  const number = encodeURIComponent(String(member?.number || '').trim());
  const token = encodeURIComponent(String(member?.publicToken || member?.id || '').trim());
  return number ? `https://danawarga.id/sinoman/detail-anggota/${number}${token ? `?t=${token}` : ''}` : 'https://danawarga.id/sinoman';
}

function QrCode({ value }) {
  const [src, setSrc] = useState('');

  useEffect(() => {
    let alive = true;
    QRCodeLib.toDataURL(value || '-', {
      errorCorrectionLevel: 'M',
      margin: 4,
      width: 220,
      color: {
        dark: '#0f172a',
        light: '#ffffff',
      },
    }).then((dataUrl) => {
      if (alive) setSrc(dataUrl);
    }).catch(() => {
      if (alive) setSrc('');
    });
    return () => {
      alive = false;
    };
  }, [value]);

  return (
    <div className="member-card-qr" aria-label={`QR ${value || '-'}`}>
      {src ? <img src={src} alt="" /> : <span className="member-card-qr-fallback">QR</span>}
    </div>
  );
}

function pdfText(value) {
  return String(value ?? '-')
    .normalize('NFKD')
    .replace(/[^\x20-\x7E]/g, '')
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)');
}

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = reject;
    image.src = src;
  });
}

function canvasToJpegBytes(canvas) {
  const dataUrl = canvas.toDataURL('image/jpeg', 0.95);
  const binary = atob(dataUrl.split(',')[1]);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index);
  }
  return bytes;
}

async function loadPdfLogoImage(src) {
  try {
    const image = await loadImage(src);
    const canvas = document.createElement('canvas');
    canvas.width = 180;
    canvas.height = 180;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    const size = Math.min(image.width || 180, image.height || 180);
    const sx = ((image.width || size) - size) / 2;
    const sy = ((image.height || size) - size) / 2;
    ctx.drawImage(image, sx, sy, size, size, 0, 0, canvas.width, canvas.height);
    return { bytes: canvasToJpegBytes(canvas), width: canvas.width, height: canvas.height };
  } catch {
    return null;
  }
}

function textBytes(text) {
  return new TextEncoder().encode(text);
}

function concatBytes(parts) {
  const total = parts.reduce((sum, part) => sum + part.length, 0);
  const output = new Uint8Array(total);
  let offset = 0;
  parts.forEach((part) => {
    output.set(part, offset);
    offset += part.length;
  });
  return output;
}

function fitCanvasText(ctx, text, x, y, maxWidth, baseSize, minSize, weight = 900) {
  let size = baseSize;
  const safeText = pdfText(text);
  do {
    ctx.font = `${weight} ${size}px Arial`;
    if (ctx.measureText(safeText).width <= maxWidth || size <= minSize) break;
    size -= 1;
  } while (size > minSize);
  ctx.fillText(safeText, x, y);
}

function wrapCanvasText(ctx, text, x, y, maxWidth, lineHeight, maxLines, size, weight = 900) {
  const words = pdfText(text).split(/\s+/).filter(Boolean);
  ctx.font = `${weight} ${size}px Arial`;
  const lines = [];
  let currentLine = '';
  words.forEach((word) => {
    const candidate = currentLine ? `${currentLine} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth || !currentLine) {
      currentLine = candidate;
      return;
    }
    lines.push(currentLine);
    currentLine = word;
  });
  if (currentLine) lines.push(currentLine);
  const visibleLines = lines.slice(0, maxLines);
  if (lines.length > maxLines && visibleLines.length) {
    let lastLine = visibleLines[maxLines - 1];
    while (`${lastLine}...`.length && ctx.measureText(`${lastLine}...`).width > maxWidth && lastLine.includes(' ')) {
      lastLine = lastLine.split(' ').slice(0, -1).join(' ');
    }
    visibleLines[maxLines - 1] = `${lastLine}...`;
  }
  visibleLines.forEach((line, index) => {
    ctx.fillText(line, x, y + (index * lineHeight));
  });
}

function createCardCanvas() {
  const canvasWidth = 856;
  const canvasHeight = 540;
  const canvas = document.createElement('canvas');
  canvas.width = canvasWidth;
  canvas.height = canvasHeight;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvasWidth, canvasHeight);
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(2, 2, canvasWidth - 4, canvasHeight - 4);
  ctx.fillStyle = '#0f766e';
  ctx.fillRect(0, 0, 26, canvasHeight);
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 2;
  ctx.strokeRect(1, 1, canvasWidth - 2, canvasHeight - 2);
  return { canvas, ctx, canvasWidth, canvasHeight };
}

async function drawCardFront(member, settings) {
  const printedAt = today();
  const qrDataUrl = await QRCodeLib.toDataURL(buildQrPayload(member), {
    errorCorrectionLevel: 'M',
    margin: 4,
    width: 320,
    color: {
      dark: '#0f172a',
      light: '#ffffff',
    },
  });
  const address = formatAddress(member.ktpAddress);
  const { canvas, ctx } = createCardCanvas();
  const qrImage = await loadImage(qrDataUrl);

  try {
    const logo = await loadImage('/logo-sinoman.png');
    ctx.drawImage(logo, 56, 74, 108, 108);
  } catch {
    ctx.fillStyle = '#0f766e';
    ctx.fillRect(56, 74, 108, 108);
    ctx.fillStyle = '#ffffff';
    ctx.font = '54px Arial';
    ctx.fillText('S', 92, 144);
  }

  ctx.fillStyle = '#0f172a';
  ctx.font = '900 52px Arial';
  ctx.fillText('Kartu Sinoman', 250, 124);
  ctx.fillStyle = '#64748b';
  ctx.font = '900 18px Arial';
  ctx.fillText(pdfText(settings.nama).toUpperCase(), 252, 164);
  ctx.fillStyle = '#94a3b8';
  ctx.font = '800 18px Arial';
  ctx.fillText(`Cetak ${printedAt}`, 640, 84);

  ctx.fillStyle = '#0f172a';
  fitCanvasText(ctx, member.name, 56, 266, 390, 38, 24);

  ctx.fillStyle = '#64748b';
  ctx.font = '900 18px Arial';
  ctx.fillText('TANGGAL LAHIR', 56, 320);
  ctx.fillStyle = '#0f172a';
  fitCanvasText(ctx, member.birthDate || '-', 56, 352, 180, 25, 18);

  ctx.fillStyle = '#64748b';
  ctx.font = '900 18px Arial';
  ctx.fillText('ALAMAT', 56, 392);
  ctx.fillStyle = '#0f172a';
  wrapCanvasText(ctx, address, 56, 424, 430, 26, 3, 20, 900);

  ctx.textAlign = 'right';
  ctx.fillStyle = '#0f172a';
  fitCanvasText(ctx, member.number, 800, 286, 270, 28, 18);
  ctx.textAlign = 'left';

  const qrSize = 138;
  const qrX = 800 - qrSize;
  const qrY = 302;
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(qrX - 10, qrY - 10, qrSize + 20, qrSize + 20);
  ctx.strokeStyle = '#e2e8f0';
  ctx.strokeRect(qrX - 10, qrY - 10, qrSize + 20, qrSize + 20);
  ctx.drawImage(qrImage, qrX, qrY, qrSize, qrSize);
  return canvas;
}

async function drawCardBack() {
  const { canvas, ctx } = createCardCanvas();

  ctx.fillStyle = '#0f172a';
  ctx.font = '900 48px Arial';
  ctx.fillText('Ketentuan', 56, 112);
  ctx.fillStyle = '#64748b';
  ctx.font = '900 18px Arial';
  ctx.fillText('YAYASAN SINOMAN RAJAWALI', 58, 146);

  ctx.fillStyle = '#334155';
  ctx.font = '700 15px Arial';
  cardTerms.forEach((term, index) => {
    const top = 205 + (index * 58);
    ctx.fillStyle = '#0f172a';
    ctx.font = '900 15px Arial';
    ctx.fillText(`${index + 1}.`, 58, top);
    ctx.fillStyle = '#334155';
    ctx.font = '700 15px Arial';
    wrapCanvasText(ctx, term, 86, top, 700, 18, 2, 15, 700);
  });

  return canvas;
}

async function createMemberCardPdf(member, settings) {
  const width = 242.65;
  const height = 153.01;
  const frontCanvas = await drawCardFront(member, settings);
  const backCanvas = await drawCardBack();
  const frontBytes = canvasToJpegBytes(frontCanvas);
  const backBytes = canvasToJpegBytes(backCanvas);
  const content1 = `q\n${width} 0 0 ${height} 0 0 cm\n/Im1 Do\nQ`;
  const content2 = `q\n${width} 0 0 ${height} 0 0 cm\n/Im2 Do\nQ`;
  const contentBytes1 = textBytes(content1);
  const contentBytes2 = textBytes(content2);
  const parts = [];
  const offsets = [];
  const addPart = (part) => {
    offsets.push(parts.reduce((sum, item) => sum + item.length, 0));
    parts.push(part);
  };

  parts.push(textBytes('%PDF-1.4\n'));
  addPart(textBytes('1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n'));
  addPart(textBytes('2 0 obj\n<< /Type /Pages /Kids [3 0 R 4 0 R] /Count 2 >>\nendobj\n'));
  addPart(textBytes(`3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${width} ${height}] /Resources << /XObject << /Im1 5 0 R >> >> /Contents 7 0 R >>\nendobj\n`));
  addPart(textBytes(`4 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${width} ${height}] /Resources << /XObject << /Im2 6 0 R >> >> /Contents 8 0 R >>\nendobj\n`));
  addPart(textBytes(`5 0 obj\n<< /Type /XObject /Subtype /Image /Width ${frontCanvas.width} /Height ${frontCanvas.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${frontBytes.length} >>\nstream\n`));
  parts.push(frontBytes);
  parts.push(textBytes('\nendstream\nendobj\n'));
  addPart(textBytes(`6 0 obj\n<< /Type /XObject /Subtype /Image /Width ${backCanvas.width} /Height ${backCanvas.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${backBytes.length} >>\nstream\n`));
  parts.push(backBytes);
  parts.push(textBytes('\nendstream\nendobj\n'));
  addPart(textBytes(`7 0 obj\n<< /Length ${contentBytes1.length} >>\nstream\n${content1}\nendstream\nendobj\n`));
  addPart(textBytes(`8 0 obj\n<< /Length ${contentBytes2.length} >>\nstream\n${content2}\nendstream\nendobj\n`));

  const body = concatBytes(parts);
  const xrefOffset = body.length;
  let xref = 'xref\n0 9\n0000000000 65535 f \n';
  offsets.forEach((offset) => {
    xref += `${String(offset).padStart(10, '0')} 00000 n \n`;
  });
  xref += `trailer\n<< /Size 9 /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`;

  return new Blob([body, textBytes(xref)], { type: 'application/pdf' });
}

async function downloadMemberCardPdf(member, settings) {
  const blob = await createMemberCardPdf(member, settings);
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `e-sinoman-${member.number || member.id || 'anggota'}-${today()}.pdf`;
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 3000);
}

export function MemberCardsPage({ state, currentRole = '', rtScope = '' }) {
  const pageSize = 1;
  const coordinatorRt = currentRole === 'koordinator' ? normalizeRt(rtScope) : '';
  const [query, setQuery] = useState('');
  const [rtFilter, setRtFilter] = useState(coordinatorRt || 'semua');
  const [currentPage, setCurrentPage] = useState(1);
  const accessibleMembers = coordinatorRt
    ? state.members.filter((member) => normalizeRt(member.ktpAddress?.rt) === coordinatorRt)
    : state.members;
  const [selectedId, setSelectedId] = useState(accessibleMembers[0]?.id || '');
  const [previewSide, setPreviewSide] = useState('front');
  const filteredMembers = accessibleMembers.filter((member) => {
    const haystack = `${member.number} ${member.name} ${formatAddress(member.ktpAddress)}`.toLowerCase();
    const matchQuery = !query.trim() || haystack.includes(query.trim().toLowerCase());
    const matchRt = Boolean(coordinatorRt) || rtFilter === 'semua' || normalizeRt(member.ktpAddress?.rt) === rtFilter;
    return matchQuery && matchRt;
  });
  const totalPages = Math.max(1, Math.ceil(filteredMembers.length / pageSize));
  const safeCurrentPage = Math.min(currentPage, totalPages);
  const paginatedMembers = filteredMembers.slice((safeCurrentPage - 1) * pageSize, safeCurrentPage * pageSize);
  const selectedMember = accessibleMembers.find((member) => member.id === selectedId) || filteredMembers[0] || accessibleMembers[0];
  const rtOptions = coordinatorRt
    ? [{ value: coordinatorRt, label: `RT ${coordinatorRt}` }]
    : [
        { value: 'semua', label: 'Semua RT' },
        ...state.settings.rtList.map((rt) => ({ value: rt, label: `RT ${rt}` })),
      ];
  useEffect(() => {
    setCurrentPage(1);
  }, [query, rtFilter, coordinatorRt]);
  useEffect(() => {
    if (currentPage > totalPages) setCurrentPage(totalPages);
  }, [currentPage, totalPages]);
  function goToPage(page) {
    setCurrentPage(Math.min(totalPages, Math.max(1, page)));
  }

  return (
    <section className="member-cards-layout">
      <div className="panel">
        <div className="panel-heading compact">
          <h2>Daftar Anggota</h2>
          <span>{filteredMembers.length} anggota</span>
        </div>
        <div className="member-card-filters">
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Cari nama, nomor, atau RT" />
          <FilterDropdown label="Filter RT" value={coordinatorRt || rtFilter} options={rtOptions} onChange={setRtFilter} />
        </div>
        <div className="data-list member-card-list">
          {paginatedMembers.map((member) => (
            <article
              key={member.id}
              className={`data-row clickable ${selectedMember?.id === member.id ? 'selected' : ''}`}
              onClick={() => {
                if (window.getSelection?.().toString().trim()) return;
                setSelectedId(member.id);
              }}
            >
              <div>
                <strong>{member.number} - {member.name}</strong>
                <span>RT {member.ktpAddress?.rt || '-'} / RW {member.ktpAddress?.rw || '-'}</span>
              </div>
            </article>
          ))}
          {filteredMembers.length === 0 && <div className="empty-state">Anggota tidak ditemukan.</div>}
        </div>
        {filteredMembers.length > pageSize && (
          <div className="pagination-bar">
            <span className="pagination-info">
              {((safeCurrentPage - 1) * pageSize) + 1}-{Math.min(safeCurrentPage * pageSize, filteredMembers.length)} dari {filteredMembers.length}
            </span>
            <div className="pagination-pages" aria-label="Halaman e-Sinoman">
              <button type="button" className="page-button" disabled={safeCurrentPage === 1} onClick={() => goToPage(safeCurrentPage - 1)}>
                Prev
              </button>
              <button type="button" className="page-button is-active">
                {safeCurrentPage} / {totalPages}
              </button>
              <button type="button" className="page-button" disabled={safeCurrentPage === totalPages} onClick={() => goToPage(safeCurrentPage + 1)}>
                Next
              </button>
            </div>
          </div>
        )}
      </div>
      <div className="panel member-card-panel">
        <div className="panel-heading compact">
          <h2>Preview Kartu Sinoman</h2>
          {selectedMember && <button type="button" className="small-button ghost" onClick={() => downloadMemberCardPdf(selectedMember, state.settings)}>Download Kartu</button>}
        </div>
        <div className="segmented member-card-side-switch">
          <button type="button" className={previewSide === 'front' ? 'active' : ''} onClick={() => setPreviewSide('front')}>Depan</button>
          <button type="button" className={previewSide === 'back' ? 'active' : ''} onClick={() => setPreviewSide('back')}>Belakang</button>
        </div>
        {selectedMember ? (
          previewSide === 'front'
            ? <MemberCard member={selectedMember} settings={state.settings} />
            : <MemberCardBack />
        ) : (
          <div className="empty-state">Pilih anggota untuk melihat kartu.</div>
        )}
      </div>
    </section>
  );
}

function CoordinatorMemberEditor({ member, members, graves, onSave }) {
  const activeMembers = members.filter((item) => item.status === 'aktif' && item.id !== member.id);
  const availableGraves = graves
    .filter((grave) => grave.blockId || grave.number)
    .filter((grave) => grave.status !== 'terpakai' || grave.memberId === member.id)
    .sort((a, b) => String(a.number || '').localeCompare(String(b.number || ''), 'id-ID', { numeric: true }));
  const availableGraveOptions = [
    { value: '', label: 'Pilih makam' },
    ...availableGraves.map((grave) => ({ value: grave.id, label: `${grave.number} - ${grave.status}` })),
  ];
  const activeMemberOptions = [
    { value: '', label: 'Input manual' },
    ...activeMembers.map((item) => ({ value: item.id, label: `${item.number} - ${item.name}` })),
  ];
  const [draft, setDraft] = useState({
    status: member.status || 'aktif',
    wajibIuran: member.wajibIuran ?? member.status === 'aktif',
    deathDate: member.deathDate || today(),
    graveId: graves.find((grave) => grave.memberId === member.id && grave.status === 'terpakai')?.id || '',
    heirs: member.heirs?.length ? member.heirs : [{ id: uid('waris'), memberId: '', name: member.heirName || '', relation: 'Anak', phone: member.heirPhone || '' }],
    notes: member.notes || '',
  });
  const [saved, setSaved] = useState(false);

  function updateHeir(id, field, value) {
    setDraft((current) => ({
      ...current,
      heirs: current.heirs.map((heir) => {
        if (heir.id !== id) return heir;
        if (field !== 'memberId') return { ...heir, [field]: value };
        const linkedMember = members.find((item) => item.id === value);
        return {
          ...heir,
          memberId: value,
          name: linkedMember?.name || heir.name,
          phone: linkedMember?.phone || heir.phone,
        };
      }),
    }));
  }

  function addHeir() {
    setDraft((current) => ({
      ...current,
      heirs: [...current.heirs, { id: uid('waris'), memberId: '', name: '', relation: 'Anak', phone: '' }],
    }));
  }

  function removeHeir(id) {
    setDraft((current) => ({
      ...current,
      heirs: current.heirs.length > 1 ? current.heirs.filter((heir) => heir.id !== id) : current.heirs,
    }));
  }

  function submit(e) {
    e.preventDefault();
    const heirs = draft.status === 'meninggal' ? draft.heirs.filter((heir) => heir.name.trim()) : [];
    const primaryHeir = heirs[0] || {};
    onSave({
      status: draft.status,
      wajibIuran: draft.status === 'aktif' ? draft.wajibIuran : false,
      deathDate: draft.status === 'meninggal' ? draft.deathDate : '',
      graveId: draft.status === 'meninggal' ? draft.graveId : '',
      previousStatus: draft.status === 'meninggal' ? (member.previousStatus || member.status) : '',
      santunanEligible: draft.status === 'meninggal' ? (member.santunanEligible ?? member.status === 'aktif') : false,
      heirs,
      heirName: primaryHeir.name || '',
      heirPhone: primaryHeir.phone || '',
      notes: draft.notes,
    });
    setSaved(true);
    setTimeout(() => setSaved(false), 1500);
  }

  return (
    <form className="coordinator-editor" onSubmit={submit}>
      <h2>Edit Data Anggota</h2>
      <Field label="Status Anggota">
        <FilterDropdown label="Status anggota" value={draft.status} options={memberStatusOptions} onChange={(status) => setDraft({ ...draft, status })} />
      </Field>
      {draft.status === 'aktif' && (
        <label className="check-row payer-row">
          <input type="checkbox" checked={draft.wajibIuran} onChange={(e) => setDraft({ ...draft, wajibIuran: e.target.checked })} />
          <span>Wajib membayar iuran bulanan</span>
        </label>
      )}
      {draft.status === 'meninggal' && (
        <div className="heirs-section">
          <Field label="Tanggal Meninggal">
            <input type="date" value={draft.deathDate} onChange={(e) => setDraft({ ...draft, deathDate: e.target.value })} />
          </Field>
          <Field label="Nomor Makam">
            <FilterDropdown label="Pilih makam" value={draft.graveId} options={availableGraveOptions} onChange={(graveId) => setDraft({ ...draft, graveId })} />
          </Field>
          <div className="panel-heading compact">
            <h2>Penanggung Jawab / Ahli Waris</h2>
            <button type="button" className="small-button ghost" onClick={addHeir}>Tambah</button>
          </div>
          {draft.heirs.map((heir, index) => (
            <div className="heir-card" key={heir.id}>
              <div className="heir-title">
                <strong>Ahli Waris {index + 1}</strong>
                {draft.heirs.length > 1 && <button type="button" className="icon-button" onClick={() => removeHeir(heir.id)}>Hapus</button>}
              </div>
              <Field label="Ambil dari Anggota Aktif">
                <FilterDropdown label="Ambil dari anggota aktif" value={heir.memberId} options={activeMemberOptions} onChange={(memberId) => updateHeir(heir.id, 'memberId', memberId)} />
              </Field>
              <div className="mini-grid">
                <Field label="Nama"><input value={heir.name} onChange={(e) => updateHeir(heir.id, 'name', e.target.value)} /></Field>
                <Field label="Hubungan">
                  <FilterDropdown label="Hubungan ahli waris" value={heir.relation} options={heirRelationOptions} onChange={(relation) => updateHeir(heir.id, 'relation', relation)} />
                </Field>
              </div>
              <Field label="HP"><input value={heir.phone} onChange={(e) => updateHeir(heir.id, 'phone', e.target.value)} /></Field>
            </div>
          ))}
        </div>
      )}
      <Field label="Catatan Pemutakhiran">
        <input value={draft.notes} onChange={(e) => setDraft({ ...draft, notes: e.target.value })} />
      </Field>
      <button type="submit" className="primary-button">Simpan Update</button>
      {saved && <p className="save-note">Data anggota diperbarui.</p>}
    </form>
  );
}

function DuesForm({ state, onAdd }) {
  const monthlyPayableMembers = state.members.filter((member) => (
    ['aktif', 'pasif'].includes(member.status) && member.verificationStatus !== 'rejected'
  ));
  const mandatoryRtMembers = state.members.filter((member) => member.status === 'aktif' && member.wajibIuran !== false);
  const deceasedMembers = state.members.filter((member) => member.status === 'meninggal');
  const [entryMode, setEntryMode] = useState('single');
  const [form, setForm] = useState({
    date: today(),
    memberId: monthlyPayableMembers[0]?.id || '',
    type: 'bulanan',
    period: today().slice(0, 7),
    amount: state.settings.iuranBulanan,
    payer: '',
    payerHeirIds: [],
    officer: 'Bendahara',
    notes: '',
  });
  const [rtForm, setRtForm] = useState({
    rt: state.settings.rtList?.[0] || '01',
    date: today(),
    period: today().slice(0, 7),
    amount: state.settings.iuranBulanan,
    scheme: 'all',
    excludedIds: [],
    officer: 'Bendahara',
    coordinator: '',
    notes: '',
  });
  const [rtExcludeQuery, setRtExcludeQuery] = useState('');
  const monthlyStartPeriod = String(state.settings.monthlyDuesStartPeriod || today().slice(0, 7)).slice(0, 7);
  const isBeforeMonthlyStart = (period) => String(period || '').slice(0, 7) < monthlyStartPeriod;

  useEffect(() => {
    setForm((current) => (
      current.type === 'bulanan' && isBeforeMonthlyStart(current.period)
        ? { ...current, period: monthlyStartPeriod }
        : current
    ));
    setRtForm((current) => (
      isBeforeMonthlyStart(current.period)
        ? { ...current, period: monthlyStartPeriod, excludedIds: [] }
        : current
    ));
  }, [monthlyStartPeriod]);

  function selectedMember() {
    return state.members.find((member) => member.id === form.memberId);
  }

  function availableMembers() {
    return form.type === 'pemeliharaan' ? deceasedMembers : monthlyPayableMembers;
  }

  function memberHeirs() {
    const member = selectedMember();
    if (!member) return [];
    if (member.heirs?.length) return member.heirs;
    return member.heirName ? [{ id: 'primary', name: member.heirName, relation: 'Ahli Waris', phone: member.heirPhone || '' }] : [];
  }

  function changeType(type) {
    const nextMembers = type === 'pemeliharaan' ? deceasedMembers : monthlyPayableMembers;
    setForm((current) => ({
      ...current,
      type,
      memberId: nextMembers[0]?.id || '',
      amount: type === 'pemeliharaan' ? state.settings.iuranPemeliharaan : state.settings.iuranBulanan,
      payer: '',
      payerHeirIds: [],
    }));
  }

  function changeMember(memberId) {
    setForm((current) => ({ ...current, memberId, payer: '', payerHeirIds: [] }));
  }

  const dueTypeOptions = [
    { value: 'bulanan', label: 'Iuran Bulanan' },
  ];
  const memberOptions = availableMembers().length
    ? availableMembers().map((member) => ({
        value: member.id,
        label: `${member.number} - ${displayMemberName(member)} | ${member.status} | RT ${normalizeRt(member.ktpAddress?.rt) || '-'}`,
      }))
    : [{ value: '', label: 'Tidak ada anggota', disabled: true }];
  const periodOptions = yearPeriods().map((period) => {
    const paid = form.type === 'bulanan' && form.memberId && isMemberPeriodPaid(form.memberId, period);
    const beforeStart = form.type === 'bulanan' && isBeforeMonthlyStart(period);
    return {
      value: period,
      label: `${period}${beforeStart ? ` - sebelum mulai iuran (${monthlyStartPeriod})` : paid ? ' - lunas' : ''}`,
      disabled: beforeStart || paid,
    };
  });
  const rtOptions = state.settings.rtList.map((rt) => ({ value: rt, label: `RT ${rt}` }));
  const rtPeriodOptions = yearPeriods().map((period) => {
    const fullyPaid = isRtPeriodFullyPaid(period);
    const beforeStart = isBeforeMonthlyStart(period);
    return {
      value: period,
      label: `${period}${beforeStart ? ` - sebelum mulai iuran (${monthlyStartPeriod})` : fullyPaid ? ' - seluruhnya lunas' : ''}`,
      disabled: beforeStart || fullyPaid,
    };
  });

  function togglePayerHeir(heirId) {
    setForm((current) => {
      const hasHeir = current.payerHeirIds.includes(heirId);
      return {
        ...current,
        payerHeirIds: hasHeir
          ? current.payerHeirIds.filter((id) => id !== heirId)
          : [...current.payerHeirIds, heirId],
      };
    });
  }

  function rtMembers() {
    return mandatoryRtMembers.filter((member) => normalizeRt(member.ktpAddress?.rt) === rtForm.rt);
  }

  function isMemberPeriodPaid(memberId, period) {
    return state.dues.some((due) => due.type === 'bulanan' && due.memberId === memberId && due.period === period);
  }

  function isRtPeriodFullyPaid(period) {
    const members = rtMembers();
    return members.length > 0 && members.every((member) => isMemberPeriodPaid(member.id, period));
  }

  function payableRtMembers() {
    return rtMembers().filter((member) => !isMemberPeriodPaid(member.id, rtForm.period));
  }

  function paidRtMembers() {
    return rtMembers().filter((member) => isMemberPeriodPaid(member.id, rtForm.period));
  }

  function collectiveItems() {
    return payableRtMembers().map((member) => ({
      id: `bulanan-${member.id}`,
      type: 'bulanan',
      amount: Number(rtForm.amount) || 0,
      member,
      label: `${member.number} - ${member.name}`,
    }));
  }

  function isCollectiveItemExcluded(item, excludedIds = new Set(rtForm.excludedIds)) {
    return excludedIds.has(item.id) || excludedIds.has(item.member?.id);
  }

  function excludedPayableMembers() {
    const excludedIds = new Set(rtForm.excludedIds);
    return payableRtMembers().filter((member) => (
      excludedIds.has(member.id) || excludedIds.has(`bulanan-${member.id}`)
    ));
  }

  function payableRtCount() {
    return Math.max(0, payableRtMembers().length - excludedPayableMembers().length);
  }

  function excludedCollectiveItems() {
    const excludedIds = new Set(rtForm.excludedIds);
    return collectiveItems().filter((item) => isCollectiveItemExcluded(item, excludedIds));
  }

  function selectedCollectiveItems() {
    const excludedIds = new Set(rtForm.excludedIds);
    return collectiveItems().filter((item) => !isCollectiveItemExcluded(item, excludedIds));
  }

  function filteredCollectiveItems() {
    const query = rtExcludeQuery.trim().toLowerCase();
    if (!query) return collectiveItems();
    return collectiveItems().filter((item) => {
      const member = item.member || {};
      return `${item.label} ${member.number || ''} ${member.name || ''} RT ${normalizeRt(member.ktpAddress?.rt) || ''}`
        .toLowerCase()
        .includes(query);
    });
  }

  function selectedCollectiveTotal() {
    return selectedCollectiveItems().reduce((sum, item) => sum + (Number(item.amount) || 0), 0);
  }

  function toggleExcluded(itemId) {
    setRtForm((current) => {
      const exists = current.excludedIds.includes(itemId);
      return {
        ...current,
        excludedIds: exists
          ? current.excludedIds.filter((id) => id !== itemId)
          : [...current.excludedIds, itemId],
      };
    });
  }

  function submit(e) {
    e.preventDefault();
    const member = selectedMember();
    const amount = Number(form.amount);
    if (!member) return alert('Silakan pilih anggota terlebih dahulu.');
    if (!amount || amount <= 0) return alert('Nominal harus lebih dari 0.');
    if (form.type === 'bulanan' && isBeforeMonthlyStart(form.period)) {
      return alert(`Periode iuran bulanan tidak boleh sebelum ${monthlyStartPeriod}.`);
    }
    if (form.type === 'bulanan' && isMemberPeriodPaid(member.id, form.period)) {
      return alert('Pemasukan gagal: Iuran untuk periode ini sudah berstatus lunas.');
    }
    
    const heirs = memberHeirs();
    const selectedHeirs = heirs.filter((heir) => form.payerHeirIds.includes(heir.id));
    const payer = form.type === 'pemeliharaan'
      ? (selectedHeirs.length ? selectedHeirs.map((heir) => `${heir.name} (${heir.relation})`).join(', ') : form.payer.trim() || member.heirName)
      : form.payer.trim() || member.name;
      
    onAdd({
      ...form,
      id: uid('iur'),
      amount,
      payer,
      payerHeirs: selectedHeirs,
      memberName: member.name,
    });
    setForm((current) => ({ ...current, payer: '', payerHeirIds: [], notes: '' }));
  }

  function submitRt(e) {
    e.preventDefault();
    const amount = Number(rtForm.amount);
    const itemsToPay = selectedCollectiveItems();
    const monthlyItems = itemsToPay.filter((item) => item.type === 'bulanan');
    
    if (isBeforeMonthlyStart(rtForm.period)) {
      return alert(`Periode iuran bulanan tidak boleh sebelum ${monthlyStartPeriod}.`);
    }
    if (monthlyItems.length > 0 && (!amount || amount <= 0)) return alert('Nominal iuran bulanan harus lebih dari 0.');
    if (itemsToPay.length === 0) return alert('Pemasukan gagal: Tidak ada tagihan yang ditandai bayar.');
    if (!collectiveItems().length) return alert('Tidak ada tagihan RT untuk periode ini.');
    
    onAdd({
      batch: true,
      id: uid('batch'),
      rt: rtForm.rt,
      date: rtForm.date,
      period: rtForm.period,
      amount,
      officer: rtForm.officer,
      coordinator: rtForm.coordinator || `Koordinator RT ${rtForm.rt}`,
      notes: rtForm.notes,
      items: itemsToPay,
      excludedIds: rtForm.excludedIds,
    });
    setRtForm((current) => ({ ...current, excludedIds: [], notes: '' }));
  }

  return (
    <div className="dues-form-wrapper">
      <div className="segmented section-switch" style={{ marginBottom: '20px' }}>
        <button type="button" className={entryMode === 'single' ? 'active' : ''} onClick={() => setEntryMode('single')}>Pencatatan Per Anggota</button>
        <button type="button" className={entryMode === 'rt' ? 'active' : ''} onClick={() => setEntryMode('rt')}>Setoran Kolektif RT</button>
      </div>
      {entryMode === 'single' && <form className="entry-form" onSubmit={submit}>
        <Field label="Jenis Iuran">
          <FilterDropdown label="Jenis iuran" value={form.type} options={dueTypeOptions} onChange={changeType} />
        </Field>
        <Field label="Pilih Anggota">
          <FilterDropdown
            label="Pilih anggota"
            value={form.memberId}
            options={memberOptions}
            onChange={changeMember}
            searchable
            searchPlaceholder="Cari nama, nomor anggota, atau RT"
          />
        </Field>
        <Field label="Tanggal Masuk"><input type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} /></Field>
        <Field label="Periode Pembayaran">
          <FilterDropdown label="Periode pembayaran" value={form.period} options={periodOptions} onChange={(period) => setForm({ ...form, period })} />
        </Field>
        <Field label="Nominal Masuk"><input type="number" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} /></Field>
        {form.type === 'pemeliharaan' && (
          <div className="heirs-section">
            <strong className="section-label">Ahli Waris Pembayar</strong>
            {memberHeirs().length > 0 ? memberHeirs().map((heir) => (
              <label className="check-row payer-row" key={heir.id}>
                <input type="checkbox" checked={form.payerHeirIds.includes(heir.id)} onChange={() => togglePayerHeir(heir.id)} />
                <span>{heir.name} ({heir.relation}){heir.phone ? ` - ${heir.phone}` : ''}</span>
              </label>
            )) : <div className="empty-state">Belum ada data ahli waris untuk anggota ini.</div>}
            <Field label="Pembayar Manual"><input value={form.payer} onChange={(e) => setForm({ ...form, payer: e.target.value })} placeholder="Isi jika pembayar di luar daftar" /></Field>
          </div>
        )}
        {form.type === 'bulanan' && (
          <Field label="Nama Pembayar"><input value={form.payer} onChange={(e) => setForm({ ...form, payer: e.target.value })} placeholder="Kosongkan jika sesuai nama anggota" /></Field>
        )}
        <Field label="Pengurus / Penerima"><input value={form.officer} onChange={(e) => setForm({ ...form, officer: e.target.value })} /></Field>
        <button type="submit" className="primary-button">Simpan Pemasukan Iuran</button>
      </form>}
      {entryMode === 'rt' && <form className="entry-form" onSubmit={submitRt}>
        <Field label="Pilih RT">
          <FilterDropdown label="Pilih RT" value={rtForm.rt} options={rtOptions} onChange={(rt) => { setRtForm({ ...rtForm, rt, excludedIds: [] }); setRtExcludeQuery(''); }} />
        </Field>
        <Field label="Tanggal Setor"><input type="date" value={rtForm.date} onChange={(e) => setRtForm({ ...rtForm, date: e.target.value })} /></Field>
        <Field label="Periode Bulan">
          <FilterDropdown label="Periode bulan" value={rtForm.period} options={rtPeriodOptions} onChange={(period) => { setRtForm({ ...rtForm, period, excludedIds: [] }); setRtExcludeQuery(''); }} />
        </Field>
        <Field label="Nominal Iuran Bulanan per Warga"><input type="number" value={rtForm.amount} onChange={(e) => setRtForm({ ...rtForm, amount: e.target.value })} /></Field>
        <Field label="Nama Penyetor (Koord)"><input value={rtForm.coordinator} onChange={(e) => setRtForm({ ...rtForm, coordinator: e.target.value })} placeholder={`Koordinator RT ${rtForm.rt}`} /></Field>
        <div className="segmented">
          <button type="button" className={rtForm.scheme === 'all' ? 'active' : ''} onClick={() => { setRtForm({ ...rtForm, scheme: 'all', excludedIds: [] }); setRtExcludeQuery(''); }}>Semua Bayar</button>
          <button type="button" className={rtForm.scheme === 'except' ? 'active' : ''} onClick={() => setRtForm({ ...rtForm, scheme: 'except' })}>Semua Kecuali</button>
        </div>
        {rtForm.scheme === 'except' && (
          <div className="heirs-section">
            <strong className="section-label">Centang tagihan yang belum ikut setor</strong>
            <input
              value={rtExcludeQuery}
              onChange={(e) => setRtExcludeQuery(e.target.value)}
              placeholder="Cari nama atau nomor anggota"
            />
            {filteredCollectiveItems().map((item) => {
              const paid = item.type === 'pemeliharaan' ? item.bill?.status === 'paid' : isMemberPeriodPaid(item.member.id, rtForm.period);
              return (
                <label className="check-row payer-row" key={item.id} style={{ opacity: paid ? 0.55 : 1 }}>
                  <input type="checkbox" disabled={paid} checked={!paid && rtForm.excludedIds.includes(item.id)} onChange={() => toggleExcluded(item.id)} />
                  <span>
                    {item.type === 'pemeliharaan' ? `Pemeliharaan ${item.grave?.number || '-'} - ${item.label}` : item.label}
                    {paid ? ' - sudah lunas' : ''}
                  </span>
                </label>
              );
            })}
            {filteredCollectiveItems().length === 0 && <div className="empty-state compact">Anggota tidak ditemukan.</div>}
          </div>
        )}
        <div className="info-item" style={{ display: 'grid', gap: '12px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span>Anggota wajib iuran RT {rtForm.rt}</span>
            <strong>{rtMembers().length} orang</strong>
          </div>
          {paidRtMembers().length > 0 && (
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderTop: '1px dashed var(--border)', paddingTop: '12px' }}>
              <span>Sudah lunas sebelumnya</span>
              <strong>{paidRtMembers().length} orang</strong>
            </div>
          )}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span>Tagihan yang akan dilunasi</span>
            <strong>{selectedCollectiveItems().length} item</strong>
          </div>
          {excludedCollectiveItems().length > 0 && (
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderTop: '1px dashed var(--border)', paddingTop: '12px' }}>
              <span>Menjadi tunggakan</span>
              <strong style={{ color: 'var(--danger)' }}>{excludedCollectiveItems().length} item</strong>
            </div>
          )}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderTop: '1px dashed var(--border)', paddingTop: '12px' }}>
            <span>Total uang disetorkan</span>
            <strong style={{ color: 'var(--success)', fontSize: '18px' }}>
              {uang(selectedCollectiveTotal())}
            </strong>
          </div>
        </div>
        <Field label="Pengurus Penerima"><input value={rtForm.officer} onChange={(e) => setRtForm({ ...rtForm, officer: e.target.value })} /></Field>
        <Field label="Keterangan / Catatan"><input value={rtForm.notes} onChange={(e) => setRtForm({ ...rtForm, notes: e.target.value })} /></Field>
        <button type="submit" className="primary-button">Simpan Setoran Kolektif RT</button>
      </form>}
    </div>
  );
}

function DuesCollectionPanel({ state, currentRole, currentUser, rtScope, onSubmitBatch, onAcceptBatch, onRejectBatch, onOpenDanawargaImport, onSaveSettings }) {
  const scopedRt = normalizeRt(rtScope);
  const monthlyStartPeriod = String(state.settings.monthlyDuesStartPeriod || today().slice(0, 7)).slice(0, 7);
  const amountPerPeriod = Number(state.settings.iuranBulanan || 0);
  const [coordinatorTab, setCoordinatorTab] = useState('home');
  const [collectionMode, setCollectionMode] = useState('member');
  const [addressAutoOpenKey, setAddressAutoOpenKey] = useState(0);
  const [selectedMemberId, setSelectedMemberId] = useState('');
  const [addressPeriod, setAddressPeriod] = useState(() => [today().slice(0, 7), monthlyStartPeriod].sort().pop());
  const [selectedAddressKey, setSelectedAddressKey] = useState('');
  const [draftItems, setDraftItems] = useState([]);
  const [notes, setNotes] = useState('');
  const [collectionSavedNote, setCollectionSavedNote] = useState('');
  const [receivingBatchId, setReceivingBatchId] = useState('');
  const [depositorName, setDepositorName] = useState('');
  const [settlementForm, setSettlementForm] = useState({
    paymentMethod: 'cash',
    depositorName: currentUser?.name || '',
    transferBank: '',
    transferAmount: '',
    transferProof: null,
  });
  const [settlementModalOpen, setSettlementModalOpen] = useState(false);
  const [settlementTransferMounted, setSettlementTransferMounted] = useState(false);
  const [settlementProofUploading, setSettlementProofUploading] = useState(false);
  const [proofPreview, setProofPreview] = useState(null);
  const [cashCollectorFilter, setCashCollectorFilter] = useState('semua');
  const [cashPage, setCashPage] = useState(1);
  const [historyExpanded, setHistoryExpanded] = useState(false);
  const [openHistoryBatchId, setOpenHistoryBatchId] = useState('');
  const [reviewBatchPages, setReviewBatchPages] = useState({});
  const [reviewBatchId, setReviewBatchId] = useState('');
  const [bendaharaReviewTab, setBendaharaReviewTab] = useState('approval');
  const currentDanawargaConfig = state.settings?.auditMetadata?.danawargaByRt?.[scopedRt] || {};
  const [coordinatorSettingsOpen, setCoordinatorSettingsOpen] = useState(false);
  const [coordinatorSettingsSaving, setCoordinatorSettingsSaving] = useState(false);
  const [coordinatorSettingsForm, setCoordinatorSettingsForm] = useState({
    pin: currentUser?.pin || '',
    tenantId: currentDanawargaConfig.tenantId || 'id_danawarga',
    iuranId: currentDanawargaConfig.iuranId || 'id_iuran',
  });

  useEffect(() => {
    if (
      coordinatorTab !== 'collect'
      || typeof window === 'undefined'
      || typeof document === 'undefined'
      || !window.matchMedia('(max-width: 768px)').matches
    ) return undefined;
    const scrollY = window.scrollY || document.documentElement.scrollTop || 0;
    const { body, documentElement } = document;
    const previousBodyStyle = {
      position: body.style.position,
      top: body.style.top,
      left: body.style.left,
      right: body.style.right,
      width: body.style.width,
      overflow: body.style.overflow,
    };
    const previousHtmlOverflow = documentElement.style.overflow;

    body.style.position = 'fixed';
    body.style.top = `-${scrollY}px`;
    body.style.left = '0';
    body.style.right = '0';
    body.style.width = '100%';
    body.style.overflow = 'hidden';
    documentElement.style.overflow = 'hidden';

    return () => {
      body.style.position = previousBodyStyle.position;
      body.style.top = previousBodyStyle.top;
      body.style.left = previousBodyStyle.left;
      body.style.right = previousBodyStyle.right;
      body.style.width = previousBodyStyle.width;
      body.style.overflow = previousBodyStyle.overflow;
      documentElement.style.overflow = previousHtmlOverflow;
      window.scrollTo(0, scrollY);
    };
  }, [coordinatorTab]);

  const lockedKeys = useMemo(() => {
    const keys = new Set();
    (state.dues || [])
      .filter((due) => due.type === 'bulanan')
      .forEach((due) => keys.add(`${due.memberId}:${due.period}`));
    (state.duesCollections || [])
      .filter((batch) => ['draft', 'submitted', 'accepted'].includes(batch.status))
      .forEach((batch) => (batch.items || [])
        .filter((item) => !item.type || item.type === 'bulanan')
        .forEach((item) => keys.add(`${item.memberId}:${item.period}`)));
    return keys;
  }, [state.dues, state.duesCollections]);
  const lockedMaintenanceKeys = useMemo(() => {
    const keys = new Set();
    (state.dues || [])
      .filter((due) => due.type === 'pemeliharaan')
      .forEach((due) => keys.add(`${due.graveId || ''}:${due.period}`));
    (state.maintenanceBills || [])
      .filter((bill) => bill.status === 'paid')
      .forEach((bill) => keys.add(`${bill.graveId || ''}:${bill.period}`));
    (state.duesCollections || [])
      .filter((batch) => ['draft', 'submitted', 'accepted'].includes(batch.status))
      .forEach((batch) => (batch.items || [])
        .filter((item) => item.type === 'pemeliharaan')
        .forEach((item) => keys.add(`${item.graveId || ''}:${item.period}`)));
    return keys;
  }, [state.dues, state.maintenanceBills, state.duesCollections]);

  const rtMembers = useMemo(() => (state.members || [])
    .filter((member) => (
      ['aktif', 'pasif'].includes(member.status)
      && member.verificationStatus !== 'rejected'
      && normalizeRt(member.ktpAddress?.rt || member.domicileAddress?.rt) === scopedRt
    ))
    .sort((a, b) => String(a.number || '').localeCompare(String(b.number || ''), 'id', { numeric: true })),
  [state.members, scopedRt]);

  const getCollectionAddress = (member = {}) => (
    member.domicileSameAsKtp === false && member.domicileAddress?.street
      ? member.domicileAddress
      : member.ktpAddress || member.domicileAddress || {}
  );
  const getCollectionAddressKey = (member = {}) => {
    const address = getCollectionAddress(member);
    return [
      normalizeAddressGroupKey(address.street),
      normalizeRt(address.rt),
      String(address.rw || '').trim(),
    ].filter(Boolean).join('|');
  };
  const getCollectionAddressLabel = (member = {}) => {
    const address = getCollectionAddress(member);
    const blockAddress = formatBlockAddress(member);
    const rtRw = [normalizeRt(address.rt) ? `RT ${normalizeRt(address.rt)}` : '', address.rw ? `RW ${address.rw}` : ''].filter(Boolean).join(' / ');
    return [blockAddress || address.street || 'Alamat belum lengkap', rtRw].filter(Boolean).join(' - ');
  };
  const addressGroups = useMemo(() => {
    const groups = new Map();
    rtMembers.forEach((member) => {
      const key = getCollectionAddressKey(member);
      if (!key) return;
      const existing = groups.get(key) || {
        key,
        label: getCollectionAddressLabel(member),
        searchText: '',
        members: [],
      };
      existing.members.push(member);
      existing.searchText = [
        existing.label,
        existing.searchText,
        member.number,
        displayMemberName(member),
        member.ktpAddress?.street,
        member.domicileAddress?.street,
      ].filter(Boolean).join(' ');
      groups.set(key, existing);
    });
    return [...groups.values()].sort((a, b) => (
      String(a.label).localeCompare(String(b.label), 'id', { numeric: true })
      || String(a.members[0]?.number || '').localeCompare(String(b.members[0]?.number || ''), 'id', { numeric: true })
    ));
  }, [rtMembers]);
  const addressOptions = addressGroups.length
    ? [
      { value: '', label: 'Cari disini' },
      ...addressGroups.map((group) => ({
        value: group.key,
        label: group.label,
        subLabel: `${group.members.length} anggota`,
        searchText: group.searchText,
      })),
    ]
    : [{ value: '', label: 'Belum ada alamat anggota', disabled: true }];
  const selectedAddressGroup = addressGroups.find((group) => group.key === selectedAddressKey);
  const addressSelectableMembers = selectedAddressGroup?.members.filter((member) => !lockedKeys.has(`${member.id}:${addressPeriod}`)) || [];
  const selectedAddressMaintenanceItems = useMemo(() => {
    if (!selectedAddressGroup) return [];
    const addressKey = selectedAddressGroup.key;
    const livingMembers = selectedAddressGroup.members || [];
    const fallbackResponsible = livingMembers.find((member) => member.status === 'aktif') || livingMembers[0] || null;
    const deceasedMembers = (state.members || []).filter((member) => (
      member.status === 'meninggal'
      && getCollectionAddressKey(member) === addressKey
    ));
    const deceasedMemberIds = new Set(deceasedMembers.map((member) => member.id).filter(Boolean));
    const familyBurialRecords = (state.burialRecords || []).filter((record) => deceasedMemberIds.has(record.memberId));
    const familyGraveIds = new Set([
      ...(state.graves || [])
        .filter((grave) => deceasedMemberIds.has(grave.memberId))
        .map((grave) => grave.id),
      ...familyBurialRecords.map((record) => record.graveId).filter(Boolean),
    ]);
    return (state.graves || [])
      .filter((grave) => familyGraveIds.has(grave.id) && grave.status === 'terpakai' && grave.maintenanceRequired !== false)
      .flatMap((grave) => {
        const record = (state.burialRecords || []).find((item) => item.id === grave.burialRecordId || item.graveId === grave.id);
        const deceasedMember = deceasedMembers.find((member) => member.id === (record?.memberId || grave.memberId));
        if (!deceasedMember) return [];
        const responsibleMember = fallbackResponsible || null;
        return getMaintenanceYearsForGrave(state.settings, grave, record, deceasedMember)
          .filter((periodItem) => !getMaintenancePeriodKeys(periodItem, grave, record, deceasedMember)
            .some((periodKey) => lockedMaintenanceKeys.has(`${grave.id}:${periodKey}`)))
          .map((periodItem) => ({
            id: `maintenance-address-${grave.id}-${periodItem}`,
            type: 'pemeliharaan',
            graveId: grave.id,
            graveNumber: grave.number,
            burialRecordId: record?.id || grave.burialRecordId || '',
            memberId: deceasedMember.id || '',
            memberNumber: deceasedMember.number || grave.number,
            memberName: displayMemberName(deceasedMember),
            deceasedName: displayMemberName(deceasedMember),
            payerName: record?.responsibleName || responsibleMember?.name || deceasedMember.heirName || '',
            payerPhone: record?.responsiblePhone || responsibleMember?.phone || deceasedMember.heirPhone || '',
            responsibleMemberId: record?.responsibleMemberId || grave.responsibleMemberId || responsibleMember?.id || '',
            period: periodItem,
            amount: Number(state.settings.iuranPemeliharaan || 0),
            notes: `Pemeliharaan makam keluarga ${grave.number} ${formatMaintenancePeriod(periodItem)}`,
          }));
      })
      .sort((a, b) => (
        String(a.graveNumber || '').localeCompare(String(b.graveNumber || ''), 'id', { numeric: true })
        || String(a.period || '').localeCompare(String(b.period || ''), 'id', { numeric: true })
      ));
  }, [selectedAddressGroup, state.members, state.burialRecords, state.graves, state.settings, lockedMaintenanceKeys]);
  const allAddressSelectableSelected = addressSelectableMembers.length > 0
    && addressSelectableMembers.every((member) => isDraftSelected(member.id, addressPeriod));
  const selectedMember = rtMembers.find((member) => member.id === selectedMemberId);
  const memberOptions = rtMembers.length
    ? [
      { value: '', label: 'Cari disini' },
      ...rtMembers.map((member) => {
      const blockAddress = formatBlockAddress(member);
      return {
        value: member.id,
        label: `${member.number} - ${displayMemberName(member)} | ${member.status}`,
        subLabel: blockAddress,
        searchText: [member.number, displayMemberName(member), member.status, blockAddress, member.ktpAddress?.street, member.domicileAddress?.street].filter(Boolean).join(' '),
      };
    }),
    ]
    : [{ value: '', label: 'Tidak ada anggota aktif/pasif', disabled: true }];
  const collectionPeriods = yearPeriods();
  const collectionPeriodsYear = collectionPeriods[0]?.slice(0, 4) || today().slice(0, 4);
  const coordinatorCollectionItemKey = (item) => `${item.type || 'bulanan'}:${item.memberId || item.warga_id || item.graveId || ''}:${item.period || item.bulan || ''}`;
  const normalizeCoordinatorDraftItems = (items = []) => {
    const seen = new Set();
    return (items || []).filter((item) => {
      if (Number(item.amount || item.nominal || 0) <= 0) return false;
      const key = coordinatorCollectionItemKey(item);
      if (!key || seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  };
  const coordinatorDraftBatches = (state.duesCollections || [])
    .filter((batch) => batch.rt === scopedRt && batch.status === 'draft');
  const coordinatorDraftBatch = coordinatorDraftBatches.length
    ? {
      ...coordinatorDraftBatches[0],
      items: normalizeCoordinatorDraftItems(coordinatorDraftBatches.flatMap((batch) => batch.items || [])),
      auditMetadata: {
        ...(coordinatorDraftBatches[0].auditMetadata || {}),
        ...(coordinatorDraftBatches.length > 1
          ? { mergedDraftIds: coordinatorDraftBatches.map((batch) => batch.id).filter(Boolean) }
          : {}),
      },
    }
    : null;
  const pendingBatches = (state.duesCollections || []).filter((batch) => batch.status === 'submitted');
  const reviewBatch = pendingBatches.find((batch) => batch.id === reviewBatchId);
  const coordinatorCashByRt = Object.values((state.duesCollections || [])
    .filter((batch) => batch.status === 'draft')
    .reduce((acc, batch) => {
      const rt = normalizeRt(batch.rt) || batch.rt || '-';
      const items = normalizeCoordinatorDraftItems(batch.items || []);
      const current = acc[rt] || { rt, total: 0, itemCount: 0, seenKeys: new Set() };
      const uniqueItems = items.filter((item) => {
        const key = coordinatorCollectionItemKey(item);
        if (current.seenKeys.has(key)) return false;
        current.seenKeys.add(key);
        return true;
      });
      const total = uniqueItems.reduce((sum, item) => sum + Number(item.amount || 0), 0);
      acc[rt] = {
        ...current,
        total: current.total + total,
        itemCount: current.itemCount + uniqueItems.length,
      };
      return acc;
    }, {}))
    .map((row) => ({ rt: row.rt, total: row.total, itemCount: row.itemCount }))
    .filter((row) => row.total > 0 || row.itemCount > 0)
    .sort((a, b) => String(a.rt).localeCompare(String(b.rt), 'id', { numeric: true }));
  const coordinatorCashGrandTotal = coordinatorCashByRt.reduce((sum, row) => sum + row.total, 0);
  const myHistoryBatches = (state.duesCollections || [])
    .filter((batch) => batch.rt === scopedRt && ['submitted', 'accepted', 'rejected'].includes(batch.status))
    .sort((a, b) => String(b.submittedAt || b.acceptedAt || '').localeCompare(String(a.submittedAt || a.acceptedAt || '')));
  const coordinatorCashItems = coordinatorDraftBatch?.items || [];
  const coordinatorCashTotal = coordinatorCashItems.reduce((sum, item) => sum + Number(item.amount || 0), 0);
  const coordinatorTransferTotal = coordinatorCashTotal;
  const draftTotal = draftItems.reduce((sum, item) => sum + (Number(item.amount) || 0), 0);
  const untaggedCollectorValue = '__tanpa_penanda__';
  const cashCollectorOptions = [
    { value: 'semua', label: 'Semua koordinator' },
    ...[...new Set(coordinatorCashItems.map((item) => String(item.collectorTag || '').trim()).filter(Boolean))]
      .sort((a, b) => String(a).localeCompare(String(b), 'id', { numeric: true }))
      .map((tag) => ({ value: tag, label: `Koordinator ${tag}` })),
    ...(coordinatorCashItems.some((item) => !String(item.collectorTag || '').trim())
      ? [{ value: untaggedCollectorValue, label: 'Tanpa penanda' }]
      : []),
  ];
  const filteredCoordinatorCashItems = coordinatorCashItems.filter((item) => {
    if (cashCollectorFilter === 'semua') return true;
    const collectorTag = String(item.collectorTag || '').trim();
    if (cashCollectorFilter === untaggedCollectorValue) return !collectorTag;
    return collectorTag === cashCollectorFilter;
  });
  const filteredCoordinatorCashTotal = filteredCoordinatorCashItems.reduce((sum, item) => sum + Number(item.amount || 0), 0);
  const settlementMeta = state.settings?.auditMetadata?.settlement || state.settings?.auditMetadata?.payment || state.settings?.auditMetadata || {};
  const settlementBank = settlementMeta.bank || settlementMeta.bankName || settlementMeta.rekBank || settlementMeta.rek_bank || '';
  const settlementAccountNumber = settlementMeta.accountNumber || settlementMeta.rekNomor || settlementMeta.rek_nomor || '';
  const settlementAccountName = settlementMeta.accountName || settlementMeta.rekNama || settlementMeta.rek_nama || '';
  const rawSettlementQris = settlementMeta.qrisImage || settlementMeta.qris || settlementMeta.qrisUrl || settlementMeta.qris_image || '';
  const settlementQris = resolveCloudMediaUrl(rawSettlementQris);
  const settlementDestination = [
    settlementBank,
    settlementAccountNumber,
    settlementAccountName ? `a.n. ${settlementAccountName}` : '',
  ].filter(Boolean).join(' | ') || 'QRIS/Rekening Bendahara';
  const cashPageSize = 5;
  const cashTotalPages = Math.max(1, Math.ceil(filteredCoordinatorCashItems.length / cashPageSize));
  const safeCashPage = Math.min(cashPage, cashTotalPages);
  const visibleCoordinatorCashItems = filteredCoordinatorCashItems.slice((safeCashPage - 1) * cashPageSize, safeCashPage * cashPageSize);
  const collectionItemMember = (item) => (
    item.memberId
      ? (state.members || []).find((member) => member.id === item.memberId)
      : null
  );
  const collectionItemMemberNumber = (item) => (
    item.memberNumber
    || item.member_number
    || item.no_anggota_sinoman
    || item.noSinoman
    || collectionItemMember(item)?.number
    || '-'
  );
  const collectionItemMemberName = (item) => (
    item.memberName
    || item.nama
    || collectionItemMember(item)?.name
    || ''
  );
  const collectionItemTitle = (item) => (
    item.type === 'pemeliharaan'
      ? `${item.graveNumber || collectionItemMemberNumber(item)} - ${item.deceasedName || collectionItemMemberName(item) || 'Pemeliharaan Makam'}`
      : `${collectionItemMemberNumber(item)} - ${collectionItemMemberName(item) || '-'}`
  );
  const isDanawargaCollectionItem = (item) => (
    item.source === 'danawarga'
    || item.auditMetadata?.source === 'danawarga'
    || Boolean(item.no_anggota_sinoman || item.noSinoman)
  );
  const collectionItemMeta = (item) => (
    `${item.type === 'pemeliharaan' ? 'Pemeliharaan' : 'Iuran'} ${item.type === 'pemeliharaan' ? formatMaintenanceAgePeriod(item.period) : item.period} | ${rupiah.format(item.amount)}`
    + (isDanawargaCollectionItem(item) ? ' | DANAWARGA' : '')
    + (item.collectorTag ? ` | Koordinator ${item.collectorTag}` : '')
  );
  const selectCoordinatorMember = (memberId) => {
    setSelectedMemberId(memberId);
  };
  const selectCoordinatorAddress = (addressKey) => {
    setSelectedAddressKey(addressKey);
    setAddressAutoOpenKey(null);
  };

  useEffect(() => {
    setCashPage(1);
  }, [cashCollectorFilter, coordinatorDraftBatch?.id, coordinatorCashItems.length]);

  useEffect(() => {
    if (addressPeriod < monthlyStartPeriod) {
      setAddressPeriod(monthlyStartPeriod);
    }
  }, [addressPeriod, monthlyStartPeriod]);

  function isDraftSelected(memberId, period) {
    return draftItems.some((item) => (!item.type || item.type === 'bulanan') && item.memberId === memberId && item.period === period);
  }

  function isMaintenanceDraftSelected(maintenanceItem) {
    return draftItems.some((item) => (
      item.type === 'pemeliharaan'
      && item.graveId === maintenanceItem.graveId
      && item.period === maintenanceItem.period
    ));
  }

  function togglePeriod(period) {
    if (!selectedMember) return;
    if (period < monthlyStartPeriod) return;
    const key = `${selectedMember.id}:${period}`;
    if (lockedKeys.has(key)) return;
    setCollectionSavedNote('');
    setDraftItems((current) => {
      const exists = current.some((item) => item.memberId === selectedMember.id && item.period === period);
      if (exists) {
        return current.filter((item) => !(item.memberId === selectedMember.id && item.period === period));
      }
      return [
        ...current,
        {
          id: uid('koleksi_item'),
          memberId: selectedMember.id,
          memberNumber: selectedMember.number,
          memberName: displayMemberName(selectedMember),
          period,
          amount: amountPerPeriod,
        },
      ];
    });
  }

  function addDraftItem(member, period) {
    if (period < monthlyStartPeriod) return;
    setCollectionSavedNote('');
    setDraftItems((current) => {
      const key = `${member.id}:${period}`;
      if (lockedKeys.has(key) || current.some((item) => item.memberId === member.id && item.period === period)) {
        return current;
      }
      return [
        ...current,
        {
          id: uid('koleksi_item'),
          memberId: member.id,
          memberNumber: member.number,
          memberName: displayMemberName(member),
          period,
          amount: amountPerPeriod,
        },
      ];
    });
  }

  function toggleAddressMember(member) {
    if (addressPeriod < monthlyStartPeriod) return;
    if (!member || lockedKeys.has(`${member.id}:${addressPeriod}`)) return;
    setCollectionSavedNote('');
    setDraftItems((current) => {
      const exists = current.some((item) => item.memberId === member.id && item.period === addressPeriod);
      if (exists) {
        return current.filter((item) => !(item.memberId === member.id && item.period === addressPeriod));
      }
      return [
        ...current,
        {
          id: uid('koleksi_item'),
          memberId: member.id,
          memberNumber: member.number,
          memberName: displayMemberName(member),
          period: addressPeriod,
          amount: amountPerPeriod,
        },
      ];
    });
  }

  function toggleAddressMaintenanceItem(maintenanceItem) {
    if (!maintenanceItem || !maintenanceItem.graveId || !maintenanceItem.period) return;
    setCollectionSavedNote('');
    const locked = getMaintenancePeriodKeys(
      maintenanceItem.period,
      { id: maintenanceItem.graveId },
      { id: maintenanceItem.burialRecordId },
      { id: maintenanceItem.memberId },
    ).some((periodKey) => lockedMaintenanceKeys.has(`${maintenanceItem.graveId}:${periodKey}`));
    if (locked) return;
    setDraftItems((current) => {
      const exists = current.some((item) => (
        item.type === 'pemeliharaan'
        && item.graveId === maintenanceItem.graveId
        && item.period === maintenanceItem.period
      ));
      if (exists) {
        return current.filter((item) => !(
          item.type === 'pemeliharaan'
          && item.graveId === maintenanceItem.graveId
          && item.period === maintenanceItem.period
        ));
      }
      return [
        ...current,
        {
          ...maintenanceItem,
          id: uid('koleksi_item'),
        },
      ];
    });
  }

  function selectAllAddressUnpaid() {
    if (addressPeriod < monthlyStartPeriod) return;
    if (!selectedAddressGroup) return;
    setCollectionSavedNote('');
    if (allAddressSelectableSelected) {
      const memberIds = new Set(addressSelectableMembers.map((member) => member.id));
      setDraftItems((current) => current.filter((item) => !(memberIds.has(item.memberId) && item.period === addressPeriod)));
      return;
    }
    addressSelectableMembers.forEach((member) => addDraftItem(member, addressPeriod));
  }

  function saveCoordinatorCollection(e) {
    e.preventDefault();
    if (!scopedRt) return alert('RT koordinator belum terbaca.');
    if (!draftItems.length) return alert('Pilih iuran anggota dan periode yang sudah diterima dulu.');
    const collectorTag = getCoordinatorCollectorTag();
    if (!collectorTag) {
      alert('Nama penginput wajib diisi.');
      return;
    }
    const isLockedDraftItem = (item) => (
      item.type === 'pemeliharaan'
        ? lockedMaintenanceKeys.has(`${item.graveId || ''}:${item.period}`)
        : lockedKeys.has(`${item.memberId}:${item.period}`)
    );
    const lockedDraft = draftItems.filter(isLockedDraftItem);
    if (lockedDraft.length) {
      setDraftItems((current) => current.filter((item) => !isLockedDraftItem(item)));
      return alert('Ada item yang sudah tercatat di kas/lunas/terkirim. Item itu sudah dilepas dari daftar input.');
    }
    const taggedDraftItems = draftItems.map((item) => ({
      ...item,
      collectorTag,
    }));
    const confirmed = window.confirm([
      'Simpan iuran ini ke kas koordinator?',
      '',
      `RT: ${scopedRt}`,
      `Dawis/Ketua Dawis: ${collectorTag}`,
      `Jumlah item: ${taggedDraftItems.length}`,
      `Total diterima: ${rupiah.format(draftTotal)}`,
      '',
      'Data ini belum masuk kas bendahara sampai nanti disetor dan diterima bendahara.',
    ].join('\n'));
    if (!confirmed) return;
    const existingItems = coordinatorDraftBatch?.items || [];
    onSubmitBatch({
      id: coordinatorDraftBatch?.id || uid('koleksi'),
      rt: scopedRt,
      status: 'draft',
      coordinator: currentUser?.name || `Koordinator RT ${scopedRt}`,
      collectedAt: coordinatorDraftBatch?.collectedAt || new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      notes: [coordinatorDraftBatch?.notes, notes.trim()].filter(Boolean).join(' | '),
      auditMetadata: { ...(coordinatorDraftBatch?.auditMetadata || {}), silentToast: true },
      items: [...existingItems, ...taggedDraftItems],
    });
    setDraftItems([]);
    setNotes('');
    setCollectionSavedNote(`${taggedDraftItems.length} item berhasil disimpan ke Kas Koordinator.`);
  }

  function updateSettlementForm(name, value) {
    if (name === 'paymentMethod' && value === 'transfer') {
      setSettlementTransferMounted(true);
    }
    setSettlementForm((current) => ({
      ...current,
      [name]: value,
      ...(name === 'paymentMethod' && value === 'cash'
        ? { transferBank: '', transferAmount: '', transferProof: null }
        : {}),
      ...(name === 'paymentMethod' && value === 'transfer'
        ? { transferAmount: coordinatorTransferTotal, transferBank: settlementDestination }
        : {}),
    }));
  }

  function openSettlementModal() {
    if (!coordinatorDraftBatch || coordinatorCashItems.length === 0) {
      alert('Belum ada kas koordinator yang siap disetor.');
      return;
    }
    setSettlementForm((current) => ({
      ...current,
      depositorName: current.depositorName || currentUser?.name || `Koordinator RT ${scopedRt}`,
      transferAmount: current.paymentMethod === 'transfer' ? coordinatorTransferTotal : '',
      transferBank: current.paymentMethod === 'transfer' ? settlementDestination : '',
    }));
    setSettlementTransferMounted(settlementForm.paymentMethod === 'transfer');
    setSettlementModalOpen(true);
  }

  function closeSettlementModal() {
    setSettlementModalOpen(false);
    setSettlementTransferMounted(false);
  }

  function openProofPreview(proof, title = 'Bukti transfer') {
    const url = resolveCloudMediaUrl(proof);
    if (!url) return;
    setProofPreview({
      title,
      url,
      image: isCloudMediaImage(proof),
    });
  }

  function removeCoordinatorCashItem(item) {
    if (!coordinatorDraftBatch || !item) return;
    const itemKey = coordinatorCollectionItemKey(item);
    const confirmed = window.confirm([
      'Hapus item dari Kas Koordinator?',
      '',
      collectionItemTitle(item),
      collectionItemMeta(item),
      '',
      'Item ini belum disetor ke bendahara dan akan dihapus dari daftar kas koordinator.',
    ].join('\n'));
    if (!confirmed) return;
    const nextItems = (coordinatorDraftBatch.items || []).filter((draftItem) => coordinatorCollectionItemKey(draftItem) !== itemKey);
    onSubmitBatch({
      ...coordinatorDraftBatch,
      status: 'draft',
      updatedAt: new Date().toISOString(),
      items: nextItems,
    });
  }

  async function uploadSettlementProof(file) {
    if (!file) return;
    setSettlementProofUploading(true);
    try {
      const uploaded = await uploadArchiveFile(file, {
        folder: 'danawarga/sinoman/settlement-proofs',
        imageMaxW: 1600,
        imageMaxH: 1600,
        imageQuality: 0.86,
      });
      setSettlementForm((current) => ({ ...current, transferProof: uploaded }));
    } catch (error) {
      alert(error?.message || 'Gagal mengupload bukti transfer.');
    } finally {
      setSettlementProofUploading(false);
    }
  }

  function submitCoordinatorCash() {
    if (!coordinatorDraftBatch || coordinatorCashItems.length === 0) {
      return alert('Belum ada kas koordinator yang siap disetor.');
    }
    const paymentMethod = settlementForm.paymentMethod === 'transfer' ? 'transfer' : 'cash';
    const finalDepositorName = settlementForm.depositorName.trim() || currentUser?.name || `Koordinator RT ${scopedRt}`;
    const transferAmount = Number(settlementForm.transferAmount || 0);
    const transferProofUrl = resolveCloudMediaUrl(settlementForm.transferProof);
    if (!finalDepositorName) return alert('Nama penyetor wajib diisi.');
    if (paymentMethod === 'transfer') {
      if (!transferAmount || transferAmount <= 0) return alert('Nominal transfer wajib diisi.');
      if (transferAmount !== coordinatorTransferTotal) return alert(`Nominal transfer harus sama dengan total setoran: ${rupiah.format(coordinatorTransferTotal)}.`);
      if (!transferProofUrl) return alert('Upload bukti transfer terlebih dahulu.');
    }
    const confirmed = window.confirm([
      'Setor kas koordinator ke bendahara?',
      '',
      `RT: ${scopedRt}`,
      `Metode: ${paymentMethod === 'transfer' ? 'Transfer' : 'Cash'}`,
      `Jumlah item: ${coordinatorCashItems.length}`,
      `Total uang: ${rupiah.format(paymentMethod === 'transfer' ? coordinatorTransferTotal : coordinatorCashTotal)}`,
      '',
      'Setelah dikirim, item ini menunggu review bendahara dan tidak bisa diedit dari kas koordinator.',
    ].filter(Boolean).join('\n'));
    if (!confirmed) return;
    onSubmitBatch({
      ...coordinatorDraftBatch,
      status: 'submitted',
      depositorName: finalDepositorName,
      paymentMethod,
      auditMetadata: { ...(coordinatorDraftBatch.auditMetadata || {}), silentToast: false },
      transferBank: paymentMethod === 'transfer' ? (settlementForm.transferBank || settlementDestination).trim() : '',
      transferAmount: paymentMethod === 'transfer' ? transferAmount : null,
      transferProof: paymentMethod === 'transfer' ? settlementForm.transferProof : null,
      submittedAt: new Date().toISOString(),
    });
    closeSettlementModal();
    setSettlementForm({
      paymentMethod: 'cash',
      depositorName: currentUser?.name || '',
      transferBank: '',
      transferAmount: '',
      transferProof: null,
    });
  }

  function goToReviewBatchPage(batchId, page, totalPages) {
    setReviewBatchPages((current) => ({
      ...current,
      [batchId]: Math.min(totalPages, Math.max(1, page)),
    }));
  }

  function openCoordinatorSettings() {
    const config = state.settings?.auditMetadata?.danawargaByRt?.[scopedRt] || {};
    setCoordinatorSettingsForm({
      pin: currentUser?.pin || '',
      tenantId: config.tenantId || 'id_danawarga',
      iuranId: config.iuranId || 'id_iuran',
    });
    setCoordinatorSettingsOpen(true);
  }

  async function saveCoordinatorSettings(event) {
    event.preventDefault();
    if (!onSaveSettings) return alert('Fitur simpan pengaturan belum tersedia.');
    const nextPin = String(coordinatorSettingsForm.pin || '').trim();
    const tenantId = String(coordinatorSettingsForm.tenantId || '').trim();
    const iuranId = String(coordinatorSettingsForm.iuranId || '').trim();
    if (!nextPin) return alert('PIN baru wajib diisi.');
    if (nextPin.length < 4) return alert('PIN minimal 4 digit.');
    if (!tenantId || !iuranId) return alert('ID Komunitas dan ID Iuran wajib diisi.');

    const settings = state.settings || {};
    const users = ensureSinomanUsers(settings.users || [], settings.rtList || [])
      .map((user) => (
        user.id === (currentUser?.id || coordinatorUserId(scopedRt))
          ? { ...user, pin: nextPin }
          : user
      ));
    const nextSettings = {
      ...settings,
      users,
      auditMetadata: {
        ...(settings.auditMetadata || {}),
        danawargaByRt: {
          ...(settings.auditMetadata?.danawargaByRt || {}),
          [scopedRt]: { tenantId, iuranId },
        },
      },
    };

    setCoordinatorSettingsSaving(true);
    try {
      await onSaveSettings(nextSettings);
      setCoordinatorSettingsOpen(false);
      alert('Pengaturan koordinator tersimpan.');
    } catch (error) {
      alert(error?.message || 'Gagal menyimpan pengaturan koordinator.');
    } finally {
      setCoordinatorSettingsSaving(false);
    }
  }

  if (currentRole === 'koordinator') {
    return (
      <div className={`panel dues-collection-panel ${coordinatorTab === 'cash' ? 'coordinator-cash-panel' : ''}`}>
        <div className="panel-heading compact">
          <h2>Kas RT {scopedRt}</h2>
          {coordinatorTab === 'cash' ? (
            <button type="button" className="small-button ghost coordinator-back-button" onClick={() => setCoordinatorTab('home')}>
              Kembali
            </button>
          ) : (
            <span className="status-pill warn">{rupiah.format(coordinatorCashTotal)} belum disetor</span>
          )}
        </div>

        {coordinatorTab === 'home' && (
          <>
            <div className="coordinator-action-cards">
              <button type="button" className="coordinator-action-card danawarga" onClick={() => onOpenDanawargaImport?.()}>
                <span>
                  <strong>Ambil Data DANAWARGA</strong>
                  <small>Ambil data pembayaran dari DANAWARGA otomatis</small>
                </span>
                <b>&rarr;</b>
              </button>
              <button type="button" className="coordinator-action-card manual" onClick={() => setCoordinatorTab('collect')}>
                <span>
                  <strong>Input Iuran Manual</strong>
                  <small>Catat pembayaran langsung dari warga</small>
                </span>
                <b>&rarr;</b>
              </button>
              <button type="button" className="coordinator-action-card cash" onClick={() => setCoordinatorTab('cash')}>
                <span>
                  <strong>Kas Koordinator</strong>
                  <small>Lihat uang belum disetor dan kirim ke bendahara</small>
                </span>
                <b>&rarr;</b>
              </button>
            </div>
            <div style={{ display: 'flex', justifyContent: 'center', marginTop: 12 }}>
              <button type="button" className="small-button ghost" onClick={openCoordinatorSettings}>
                Pengaturan
              </button>
            </div>
          </>
        )}

        {coordinatorSettingsOpen && typeof document !== 'undefined' && createPortal((
          <div className="sinoman-standalone-scope">
            <div className="field-modal-backdrop coordinator-settings-backdrop">
              <form
                className="field-modal coordinator-settings-modal"
                style={{ width: 'min(360px, calc(100vw - 28px))', borderRadius: 24 }}
                onSubmit={saveCoordinatorSettings}
                onMouseDown={(event) => event.stopPropagation()}
              >
                <div className="panel-heading compact field-modal-heading" style={{ paddingBottom: 10 }}>
                  <div>
                    <h2>Pengaturan</h2>
                    <span>Kas RT {scopedRt}</span>
                  </div>
                  <button
                    type="button"
                    className="small-button ghost"
                    style={{ width: 38, height: 38, minHeight: 38, padding: 0, borderRadius: 14, fontSize: 18 }}
                    onClick={() => setCoordinatorSettingsOpen(false)}
                    aria-label="Tutup"
                  >
                    x
                  </button>
                </div>
                <div className="field-modal-body" style={{ gap: 12, paddingTop: 8 }}>
                  <div style={{ padding: 12, borderRadius: 16, border: '1px solid #e2e8f0', background: '#f8fafc', display: 'grid', gap: 8 }}>
                    <strong className="section-label">PIN Koordinator</strong>
                    <Field label="PIN / Password" style={{ margin: 0 }}>
                      <input
                        type="password"
                        value={coordinatorSettingsForm.pin}
                        onChange={(event) => setCoordinatorSettingsForm((current) => ({ ...current, pin: event.target.value }))}
                        placeholder="Masukkan PIN baru"
                      />
                    </Field>
                    <p className="helper-text" style={{ margin: 0, fontSize: 11.5 }}>Pengurus tetap bisa reset jika PIN lupa.</p>
                  </div>
                  <div style={{ padding: 12, borderRadius: 16, border: '1px solid #fee2e2', background: '#fff7f8', display: 'grid', gap: 8 }}>
                    <strong className="section-label">Koneksi DANAWARGA</strong>
                    <Field label="ID Komunitas" style={{ margin: 0 }}>
                      <input
                        value={coordinatorSettingsForm.tenantId}
                        onChange={(event) => setCoordinatorSettingsForm((current) => ({ ...current, tenantId: event.target.value }))}
                        placeholder="ID Komunitas"
                      />
                    </Field>
                    <Field label="ID Iuran" style={{ margin: 0 }}>
                      <input
                        value={coordinatorSettingsForm.iuranId}
                        onChange={(event) => setCoordinatorSettingsForm((current) => ({ ...current, iuranId: event.target.value }))}
                        placeholder="ID Iuran"
                      />
                    </Field>
                    <p className="helper-text" style={{ margin: 0, fontSize: 11.5 }}>Untuk mengambil data iuran dari Aplikasi DANAWARGA.</p>
                  </div>
                  <div className="form-actions" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginTop: 2 }}>
                    <button type="button" className="secondary-button" style={{ minHeight: 46 }} onClick={() => setCoordinatorSettingsOpen(false)}>Batal</button>
                    <button type="submit" className="primary-button" style={{ minHeight: 46 }} disabled={coordinatorSettingsSaving}>
                      {coordinatorSettingsSaving ? 'Menyimpan...' : 'Simpan'}
                    </button>
                  </div>
                </div>
              </form>
            </div>
          </div>
        ), document.body)}

        {coordinatorTab === 'collect' && typeof document !== 'undefined' && createPortal((
          <div className="sinoman-standalone-scope">
            <div className="field-modal-backdrop coordinator-collection-backdrop">
            <div className="field-modal coordinator-collection-modal" onMouseDown={(event) => event.stopPropagation()}>
              <div className="panel-heading compact field-modal-heading">
                <div>
                  <h2>Input Iuran</h2>
                  <span>Kas Koordinator RT {scopedRt}</span>
                </div>
                <button type="button" className="small-button ghost" onClick={() => setCoordinatorTab('home')}>Tutup</button>
              </div>
              <div className="field-modal-body">
                <div className="coordinator-collection-intro">
                <p className="helper-text">Catat uang iuran yang sudah diterima dari warga. Uang ini masuk kas koordinator dulu, belum menjadi kas bendahara.</p>
                <div className="segmented section-switch coordinator-dues-switch">
                  <button type="button" className={collectionMode === 'member' ? 'active' : ''} onClick={() => setCollectionMode('member')}>Per Anggota</button>
                  <button
                    type="button"
                    className={collectionMode === 'address' ? 'active' : ''}
                    onClick={() => {
                      setCollectionMode('address');
                      setAddressAutoOpenKey((current) => current + 1);
                    }}
                  >
                    Per Alamat
                  </button>
                </div>
                </div>
                <form className="entry-form" onSubmit={saveCoordinatorCollection}>
                  {collectionMode === 'member' && (
                    <>
                  <Field label="Pilih Anggota">
                    <FilterDropdown
                      label="Pilih anggota"
                      value={selectedMemberId}
                      options={memberOptions}
                      onChange={selectCoordinatorMember}
                      searchable
                      searchPlaceholder="Cari nama atau nomor anggota"
                    />
                  </Field>
                  {selectedMember && (
                    <div className="coordinator-month-picker">
                      <div className="coordinator-month-picker__heading">
                        <strong>Pilih Bulan Iuran {collectionPeriodsYear}</strong>
                        <span>{rupiah.format(amountPerPeriod)} / bulan</span>
                      </div>
                      <div className="coordinator-month-grid">
                        {collectionPeriods.map((period) => {
                          const locked = lockedKeys.has(`${selectedMember.id}:${period}`);
                          const beforeStart = period < monthlyStartPeriod;
                          const selected = isDraftSelected(selectedMember.id, period);
                          const disabled = locked || beforeStart;
                          return (
                            <button
                              type="button"
                              key={period}
                              className={`coordinator-month-button ${selected ? 'is-checked' : ''} ${locked ? 'is-paid' : ''} ${beforeStart ? 'is-unavailable' : ''}`}
                              disabled={disabled}
                              title={locked ? `${period} sudah tercatat` : beforeStart ? `${period} sebelum mulai iuran` : period}
                              onClick={() => togglePeriod(period)}
                            >
                              {period.slice(5, 7)}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                    </>
                  )}
                  {collectionMode === 'address' && (
                    <>
                  <Field label="Bulan Iuran"><input type="month" value={addressPeriod} min={monthlyStartPeriod} onChange={(event) => setAddressPeriod(event.target.value)} /></Field>
                  <Field label="Cari Alamat">
                    <FilterDropdown
                      label="Pilih alamat"
                      value={selectedAddressKey}
                      options={addressOptions}
                      onChange={selectCoordinatorAddress}
                      searchable
                      searchPlaceholder="Cari blok, alamat, nama, atau nomor anggota"
                      autoOpenKey={collectionMode === 'address' ? addressAutoOpenKey : null}
                    />
                  </Field>
                  {selectedAddressGroup ? (
                    <div className="batch-list compact">
                      <div className="batch-detail">
                        <strong>{selectedAddressGroup.label}</strong>
                        <span>
                          {selectedAddressGroup.members.length} anggota | Bulan {addressPeriod}
                          {selectedAddressMaintenanceItems.length ? ` | ${selectedAddressMaintenanceItems.length} tagihan makam` : ''}
                        </span>
                        <button type="button" className="small-button accent" onClick={selectAllAddressUnpaid}>
                          {allAddressSelectableSelected ? 'Batalkan semua' : 'Centang semua belum bayar'}
                        </button>
                      </div>
                      {selectedAddressGroup.members.map((member) => {
                        const locked = lockedKeys.has(`${member.id}:${addressPeriod}`);
                        const selected = isDraftSelected(member.id, addressPeriod);
                        return (
                          <button
                            type="button"
                            key={member.id}
                            className={`period-check-tile address-member-tile ${selected ? 'is-checked' : ''} ${locked ? 'is-disabled' : ''}`}
                            disabled={locked}
                            onClick={() => toggleAddressMember(member)}
                          >
                            <span className="period-check-content">
                              <strong>{member.number} - {displayMemberName(member)}</strong>
                              <span>{locked ? 'Sudah tercatat' : selected ? 'Siap disimpan' : rupiah.format(amountPerPeriod)}</span>
                            </span>
                            <span className="period-check-box" aria-hidden="true" />
                          </button>
                        );
                      })}
                      {selectedAddressMaintenanceItems.length > 0 && (
                        <div className="address-maintenance-group">
                          <strong className="section-label">Tagihan pemeliharaan makam keluarga</strong>
                          <span className="muted-text">Opsional. Centang hanya jika pembayaran ikut diterima koordinator.</span>
                          {selectedAddressMaintenanceItems.map((item) => {
                            const selected = isMaintenanceDraftSelected(item);
                            return (
                              <button
                                type="button"
                                key={item.id}
                                className={`period-check-tile address-member-tile maintenance-address-tile ${selected ? 'is-checked' : ''}`}
                                onClick={() => toggleAddressMaintenanceItem(item)}
                              >
                                <span className="period-check-content">
                                  <strong>Pemeliharaan Makam Keluarga</strong>
                                  <span>{selected ? 'Siap disimpan' : `${formatMaintenanceAgePeriod(item.period)} | ${rupiah.format(item.amount)}`}</span>
                                  <small>No Makam: {item.graveNumber || '-'} | Almarhum: {item.deceasedName || '-'}</small>
                                </span>
                                <span className="period-check-box" aria-hidden="true" />
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="empty-state compact">Belum ada alamat anggota untuk RT ini.</div>
                  )}
                    </>
                  )}
                  <Field label="Catatan Koleksi"><input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Opsional" /></Field>
                  {collectionSavedNote && (
                    <div className="coordinator-save-note">{collectionSavedNote}</div>
                  )}
                  <div className="info-item" style={{ display: 'grid', gap: '10px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between' }}><span>Item input baru</span><strong>{draftItems.length}</strong></div>
                    <div style={{ display: 'flex', justifyContent: 'space-between' }}><span>Total input baru</span><strong>{rupiah.format(draftTotal)}</strong></div>
                  </div>
                  {draftItems.length > 0 && (
                    <div className="coordinator-selected-preview">
                      <strong>Item terpilih</strong>
                      <div>
                        {draftItems.map((item) => (
                          <span key={item.id}>
                            {collectionItemTitle(item)} · {item.type === 'pemeliharaan' ? formatMaintenanceAgePeriod(item.period) : item.period} · {rupiah.format(item.amount)}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                  <button type="submit" className="primary-button">Simpan ke Kas Koordinator</button>
                </form>
              </div>
            </div>
          </div>
          </div>
        ), document.body)}

        {coordinatorTab === 'cash' && (
          <>
            {coordinatorCashItems.length > 0 ? (
              <>
                <div className="batch-list">
                  <strong className="section-label">Kas belum disetor</strong>
                  <FilterDropdown
                    label="Filter koordinator"
                    value={cashCollectorFilter}
                    options={cashCollectorOptions}
                    onChange={setCashCollectorFilter}
                  />
                  <span className="helper-text">
                    Menampilkan {filteredCoordinatorCashItems.length} item | {rupiah.format(filteredCoordinatorCashTotal)}
                  </span>
                  {visibleCoordinatorCashItems.map((item) => (
                    <div className="batch-detail" key={item.id}>
                      <strong>{collectionItemTitle(item)}</strong>
                      <span>{collectionItemMeta(item) || 'Tanpa penanda'}</span>
                      <button
                        type="button"
                        className="small-button ghost"
                        style={{ justifySelf: 'flex-start', minHeight: 30, padding: '0 12px', fontSize: 11 }}
                        onClick={() => removeCoordinatorCashItem(item)}
                      >
                        Hapus
                      </button>
                    </div>
                  ))}
                  {filteredCoordinatorCashItems.length === 0 && (
                    <div className="empty-state compact">Belum ada kas untuk filter koordinator ini.</div>
                  )}
                  {filteredCoordinatorCashItems.length > cashPageSize && (
                    <div className="pagination-bar">
                      <span className="pagination-info">
                        {((safeCashPage - 1) * cashPageSize) + 1}-{Math.min(safeCashPage * cashPageSize, filteredCoordinatorCashItems.length)} dari {filteredCoordinatorCashItems.length}
                      </span>
                      <div className="pagination-pages" aria-label="Halaman kas koordinator belum disetor">
                        <button type="button" className="page-button" disabled={safeCashPage === 1} onClick={() => setCashPage((page) => Math.max(1, page - 1))}>
                          Prev
                        </button>
                        <button type="button" className="page-button is-active">
                          {safeCashPage} / {cashTotalPages}
                        </button>
                        <button type="button" className="page-button" disabled={safeCashPage === cashTotalPages} onClick={() => setCashPage((page) => Math.min(cashTotalPages, page + 1))}>
                          Next
                        </button>
                      </div>
                    </div>
                  )}
                </div>
                <div className="coordinator-submit-row">
                  <button type="button" className="primary-button" onClick={openSettlementModal}>
                    Setor ke Bendahara
                  </button>
                </div>
              </>
            ) : (
              <div className="empty-state compact">Belum ada kas koordinator yang belum disetor.</div>
            )}
            {myHistoryBatches.length > 0 && (
              <div className="batch-list settlement-history-section">
                <button
                  type="button"
                  className="settlement-history-section-trigger"
                  onClick={() => setHistoryExpanded((value) => !value)}
                  aria-expanded={historyExpanded}
                >
                  <span>Histori setoran ke bendahara</span>
                  <b>{myHistoryBatches.length}</b>
                  <small>{historyExpanded ? 'Tutup' : 'Buka'}</small>
                </button>
                {historyExpanded && myHistoryBatches.map((batch) => {
                  const total = (batch.items || []).reduce((sum, item) => sum + Number(item.amount || 0), 0);
                  const statusLabel = batch.status === 'accepted' ? 'Diterima bendahara' : batch.status === 'rejected' ? 'Ditolak' : 'Menunggu bendahara';
                  const isOpen = openHistoryBatchId === batch.id;
                  return (
                    <div className={`batch-detail settlement-history-accordion ${isOpen ? 'is-open' : ''}`} key={batch.id}>
                      <button
                        type="button"
                        className="settlement-history-trigger"
                        onClick={() => setOpenHistoryBatchId(isOpen ? '' : batch.id)}
                        aria-expanded={isOpen}
                      >
                        <span>
                          <strong className={`batch-status batch-status--${batch.status || 'pending'}`}>{statusLabel} - {rupiah.format(total)}</strong>
                          <small>{batch.items?.length || 0} item | {batch.paymentMethod === 'transfer' ? 'Transfer' : 'Cash'} | {batch.submittedAt ? new Date(batch.submittedAt).toLocaleString('id-ID') : '-'}</small>
                        </span>
                        <b>{isOpen ? 'Tutup' : 'Detail'}</b>
                      </button>
                      {isOpen && (
                        <div className="settlement-history-body">
                          <div className="settlement-history-items">
                            {(batch.items || []).map((item, index) => (
                              <div className="settlement-history-item" key={item.id || `${batch.id}-${index}`}>
                                <strong>{collectionItemTitle(item)}</strong>
                                <span>{collectionItemMeta(item)}</span>
                              </div>
                            ))}
                          </div>
                          {batch.paymentMethod === 'transfer' && resolveCloudMediaUrl(batch.transferProof) && (
                            <button type="button" className="small-button ghost" onClick={() => openProofPreview(batch.transferProof, `Bukti setoran RT ${batch.rt}`)}>Lihat bukti</button>
                          )}
                          {[...new Set((batch.items || []).map((item) => item.collectorTag).filter(Boolean))].length > 0 && (
                            <span>Penanda: {[...new Set((batch.items || []).map((item) => item.collectorTag).filter(Boolean))].join(', ')}</span>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </>
        )}
        {settlementModalOpen && typeof document !== 'undefined' && createPortal((
          <div className="sinoman-standalone-scope">
            <div className="field-modal-backdrop settlement-modal-backdrop">
              <div className="field-modal settlement-modal" onMouseDown={(event) => event.stopPropagation()}>
                <div className="panel-heading compact field-modal-heading">
                  <div>
                    <h2>Setor ke Bendahara</h2>
                    <span>RT {scopedRt} | {coordinatorCashItems.length} item</span>
                  </div>
                  <button type="button" className="small-button ghost" onClick={closeSettlementModal}>Tutup</button>
                </div>
                <div className="field-modal-body settlement-modal-body">
                  <div className="settlement-total-card">
                    <span>{settlementForm.paymentMethod === 'transfer' ? 'Nominal yang harus ditransfer' : 'Nominal yang disetor'}</span>
                    <strong>{rupiah.format(settlementForm.paymentMethod === 'transfer' ? coordinatorTransferTotal : coordinatorCashTotal)}</strong>
                  </div>
                  <div className="settlement-method-panel">
                    <strong>Metode Setoran</strong>
                    <div className="segmented section-switch coordinator-dues-switch">
                      <button
                        type="button"
                        className={settlementForm.paymentMethod === 'cash' ? 'active' : ''}
                        onClick={() => updateSettlementForm('paymentMethod', 'cash')}
                      >
                        Cash
                      </button>
                      <button
                        type="button"
                        className={settlementForm.paymentMethod === 'transfer' ? 'active' : ''}
                        onClick={() => updateSettlementForm('paymentMethod', 'transfer')}
                      >
                        Transfer
                      </button>
                    </div>
                  </div>
                  <div className={`settlement-method-panel settlement-method-section ${settlementForm.paymentMethod !== 'cash' ? 'is-hidden' : ''}`}>
                      <Field label="Nama Penyetor">
                        <input
                          value={settlementForm.depositorName}
                          onChange={(event) => updateSettlementForm('depositorName', event.target.value)}
                          placeholder={currentUser?.name || `Koordinator RT ${scopedRt}`}
                        />
                      </Field>
                      <div className="settlement-note cash">
                        Silakan serahkan uang tunai ke bendahara setelah menekan tombol setor.
                      </div>
                    </div>
                  {(settlementTransferMounted || settlementForm.paymentMethod === 'transfer') && (
                    <div className={`settlement-method-panel settlement-method-section ${settlementForm.paymentMethod !== 'transfer' ? 'is-hidden' : ''}`}>
                      <div className="settlement-transfer-grid">
                        <div className="settlement-account-box">
                          <span>Rekening Bendahara</span>
                          {settlementBank || settlementAccountNumber || settlementAccountName ? (
                            <>
                              <div className="settlement-account-line">
                                <strong>{settlementBank || 'Bank belum diatur'}</strong>
                                <b>{settlementAccountNumber || '-'}</b>
                              </div>
                              <small>{settlementAccountName ? `a.n. ${settlementAccountName}` : 'Nama rekening belum diatur'}</small>
                            </>
                          ) : (
                            <small>Nomor rekening belum diatur.</small>
                          )}
                        </div>
                        <div className="settlement-qris-box">
                          <span>QRIS</span>
                          {settlementQris ? (
                            <img src={settlementQris} alt="QRIS Bendahara" loading="eager" decoding="async" />
                          ) : (
                            <div className="settlement-qris-placeholder">QRIS belum diatur</div>
                          )}
                        </div>
                      </div>
                      <Field label="Nominal Transfer">
                        <input type="number" value={coordinatorTransferTotal} readOnly />
                      </Field>
                      <Field label="Bukti Transfer / QRIS">
                        <label className={`settlement-proof-upload ${settlementProofUploading ? 'is-disabled' : ''}`}>
                          <span className="settlement-proof-upload__icon" aria-hidden="true">
                            <svg viewBox="0 0 24 24" focusable="false">
                              <path d="M4 8.5A2.5 2.5 0 0 1 6.5 6H8l1.4-1.8A2 2 0 0 1 11 3.5h2a2 2 0 0 1 1.6.8L16 6h1.5A2.5 2.5 0 0 1 20 8.5v8A2.5 2.5 0 0 1 17.5 19h-11A2.5 2.5 0 0 1 4 16.5v-8Z" />
                              <circle cx="12" cy="12.5" r="3.2" />
                            </svg>
                          </span>
                          <span>{settlementProofUploading ? 'Mengupload bukti...' : resolveCloudMediaUrl(settlementForm.transferProof) ? 'Ganti Foto Bukti' : 'Upload Foto Bukti'}</span>
                          <input
                            type="file"
                            accept="image/*"
                            disabled={settlementProofUploading}
                            onChange={(event) => {
                              uploadSettlementProof(event.target.files?.[0]);
                              event.target.value = '';
                            }}
                          />
                        </label>
                        {isCloudMediaImage(settlementForm.transferProof) && (
                          <img
                            className="settlement-proof-preview"
                            src={resolveCloudMediaUrl(settlementForm.transferProof, 'thumb')}
                            alt="Preview bukti setoran"
                            loading="eager"
                            decoding="async"
                          />
                        )}
                        {resolveCloudMediaUrl(settlementForm.transferProof) && (
                          <button type="button" className="small-button ghost" onClick={() => openProofPreview(settlementForm.transferProof, 'Bukti transfer')}>
                            Lihat bukti
                          </button>
                        )}
                      </Field>
                    </div>
                  )}
                  <button type="button" className="primary-button" disabled={settlementProofUploading} onClick={submitCoordinatorCash}>
                    {settlementProofUploading ? 'Mengupload Bukti...' : 'Setor ke Bendahara'}
                  </button>
                </div>
              </div>
            </div>
          </div>
        ), document.body)}
        {proofPreview && typeof document !== 'undefined' && createPortal((
          <div className="sinoman-standalone-scope">
            <div className="field-modal-backdrop proof-preview-backdrop" onMouseDown={() => setProofPreview(null)}>
              <div className="field-modal proof-preview-modal" onMouseDown={(event) => event.stopPropagation()}>
                <div className="panel-heading compact field-modal-heading">
                  <div>
                    <h2>{proofPreview.title}</h2>
                    <span>Preview bukti setoran</span>
                  </div>
                  <button type="button" className="small-button ghost" onClick={() => setProofPreview(null)}>Tutup</button>
                </div>
                <div className="field-modal-body proof-preview-body">
                  {proofPreview.image ? (
                    <img src={proofPreview.url} alt={proofPreview.title} loading="eager" decoding="async" />
                  ) : (
                    <iframe title={proofPreview.title} src={proofPreview.url} />
                  )}
                </div>
              </div>
            </div>
          </div>
        ), document.body)}
      </div>
    );
  }

  if (currentRole !== 'bendahara') return null;

  return (
    <div className="panel dues-collection-panel">
      <div className="panel-heading compact">
        <h2>Review Setoran Koordinator</h2>
        <span className="status-pill warn">
          {bendaharaReviewTab === 'approval' ? `${pendingBatches.length} menunggu` : `${coordinatorCashByRt.length} RT pending`}
        </span>
      </div>

      <div className="segmented section-switch coordinator-dues-switch" style={{ marginBottom: '20px' }}>
        <button type="button" className={bendaharaReviewTab === 'approval' ? 'active' : ''} onClick={() => setBendaharaReviewTab('approval')}>
          Approval
        </button>
        <button type="button" className={bendaharaReviewTab === 'pending' ? 'active' : ''} onClick={() => setBendaharaReviewTab('pending')}>
          Pending
        </button>
      </div>

      {bendaharaReviewTab === 'approval' && (
        <>
          {pendingBatches.length === 0 && <div className="empty-state compact">Belum ada setoran koordinator yang menunggu diterima.</div>}
          {pendingBatches.map((batch) => {
            return (
              <button type="button" className="batch-card review-inbox-card" key={batch.id} onClick={() => setReviewBatchId(batch.id)}>
                <div className="batch-detail">
                  <strong>Setoran RT {batch.rt}</strong>
                  <span>{batch.coordinator || `Koordinator RT ${batch.rt}`} | {batch.submittedAt ? new Date(batch.submittedAt).toLocaleString('id-ID') : '-'}</span>
                  <span>Metode: {batch.paymentMethod === 'transfer' ? 'Transfer' : 'Cash'}{batch.paymentMethod === 'transfer' && batch.transferAmount ? ` | ${rupiah.format(Number(batch.transferAmount || 0))}` : ''}</span>
                  {batch.notes && <span>Catatan: {batch.notes}</span>}
                </div>
                <span className="review-inbox-card__status">Menunggu persetujuan</span>
              </button>
            );
          })}
        </>
      )}

      {reviewBatch && (() => {
        const total = (reviewBatch.items || []).reduce((sum, item) => sum + Number(item.amount || 0), 0);
        const itemCount = reviewBatch.items?.length || 0;
        const memberCount = new Set((reviewBatch.items || []).map((item) => item.memberId || item.graveId).filter(Boolean)).size;
        const reviewPageSize = 5;
        const reviewTotalPages = Math.max(1, Math.ceil(itemCount / reviewPageSize));
        const reviewPage = Math.min(reviewBatchPages[reviewBatch.id] || 1, reviewTotalPages);
        const visibleReviewItems = (reviewBatch.items || []).slice((reviewPage - 1) * reviewPageSize, reviewPage * reviewPageSize);
        const startItem = itemCount ? ((reviewPage - 1) * reviewPageSize) + 1 : 0;
        const endItem = Math.min(reviewPage * reviewPageSize, itemCount);
        const modal = (
          <div className="sinoman-standalone-scope">
            <div className="field-modal-backdrop bendahara-review-backdrop" onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              setReviewBatchId('');
              setReceivingBatchId('');
              setDepositorName('');
            }
          }}>
            <div className="field-modal bendahara-review-modal" onMouseDown={(event) => event.stopPropagation()}>
              <div className="panel-heading compact field-modal-heading">
                <div>
                  <h2>Review Setoran RT {reviewBatch.rt}</h2>
                  <span>{reviewBatch.coordinator || `Koordinator RT ${reviewBatch.rt}`} | {reviewBatch.submittedAt ? new Date(reviewBatch.submittedAt).toLocaleString('id-ID') : '-'}</span>
                </div>
                <button type="button" className="small-button ghost" onClick={() => {
                  setReviewBatchId('');
                  setReceivingBatchId('');
                  setDepositorName('');
                }}>Tutup</button>
              </div>
              <div className="field-modal-body">
                {reviewBatch.notes && <div className="info-item compact"><span>Catatan</span><strong>{reviewBatch.notes}</strong></div>}
                <div className="dues-review-summary">
                  <div><span>RT penyetor</span><strong>RT {reviewBatch.rt}</strong></div>
                  <div><span>Metode</span><strong>{reviewBatch.paymentMethod === 'transfer' ? 'Transfer' : 'Cash'}</strong></div>
                  <div><span>Jumlah item</span><strong>{itemCount}</strong></div>
                  <div><span>Jumlah warga</span><strong>{memberCount}</strong></div>
                  <div><span>Total nominal</span><strong>{rupiah.format(total)}</strong></div>
                  {reviewBatch.paymentMethod === 'transfer' && (
                    <>
                      <div><span>Nominal transfer</span><strong>{rupiah.format(Number(reviewBatch.transferAmount || 0))}</strong></div>
                    </>
                  )}
                </div>
                {reviewBatch.paymentMethod === 'transfer' && resolveCloudMediaUrl(reviewBatch.transferProof) && (
                  <div className="info-item compact">
                    <span>Bukti transfer</span>
                    {isCloudMediaImage(reviewBatch.transferProof) && (
                      <img
                        className="settlement-proof-preview"
                        src={resolveCloudMediaUrl(reviewBatch.transferProof, 'thumb')}
                        alt="Preview bukti transfer"
                        loading="eager"
                        decoding="async"
                      />
                    )}
                    <button type="button" className="small-button ghost" onClick={() => openProofPreview(reviewBatch.transferProof, `Bukti setoran RT ${reviewBatch.rt}`)}>Lihat bukti</button>
                  </div>
                )}
                <div className="batch-list compact">
                  <strong className="section-label">Rincian setoran</strong>
                  {visibleReviewItems.map((item) => (
                    <div className="batch-detail" key={item.id}>
                      <strong>{collectionItemTitle(item)}</strong>
                      <span>{collectionItemMeta(item)}</span>
                    </div>
                  ))}
                  {itemCount > reviewPageSize && (
                    <div className="pagination-bar">
                      <span className="pagination-info">{startItem}-{endItem} dari {itemCount}</span>
                      <div className="pagination-pages" aria-label={`Halaman review setoran RT ${reviewBatch.rt}`}>
                        <button type="button" className="page-button" disabled={reviewPage === 1} onClick={() => goToReviewBatchPage(reviewBatch.id, reviewPage - 1, reviewTotalPages)}>Prev</button>
                        <button type="button" className="page-button is-active">{reviewPage} / {reviewTotalPages}</button>
                        <button type="button" className="page-button" disabled={reviewPage === reviewTotalPages} onClick={() => goToReviewBatchPage(reviewBatch.id, reviewPage + 1, reviewTotalPages)}>Next</button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
              <div className="field-modal-actions">
                {receivingBatchId === reviewBatch.id ? (
                  <form
                    className="inline-receive-form"
                    onSubmit={(event) => {
                      event.preventDefault();
                      const finalDepositorName = depositorName.trim() || reviewBatch.coordinator || `Koordinator RT ${reviewBatch.rt}`;
                      onAcceptBatch(reviewBatch.id, finalDepositorName);
                      setReceivingBatchId('');
                      setDepositorName('');
                      setReviewBatchId('');
                    }}
                  >
                    <Field label="Nama Penyetor">
                      <input
                        value={depositorName}
                        onChange={(event) => setDepositorName(event.target.value)}
                        placeholder={reviewBatch.coordinator || `Koordinator RT ${reviewBatch.rt}`}
                        autoFocus
                      />
                    </Field>
                    <div className="receipt-actions">
                      <button type="submit">Konfirmasi Terima</button>
                      <button type="button" onClick={() => {
                        setReceivingBatchId('');
                        setDepositorName('');
                      }}>Batal</button>
                    </div>
                  </form>
                ) : (
                  <div className="quick-actions">
                    <button type="button" onClick={() => {
                      setReceivingBatchId(reviewBatch.id);
                      setDepositorName(reviewBatch.depositorName || reviewBatch.coordinator || '');
                    }}>Terima Setoran</button>
                    <button type="button" className="danger-button" onClick={() => {
                      onRejectBatch(reviewBatch.id);
                      setReviewBatchId('');
                    }}>Tolak</button>
                  </div>
                )}
              </div>
            </div>
          </div>
          </div>
        );
        return typeof document === 'undefined' ? null : createPortal(modal, document.body);
      })()}

      {proofPreview && typeof document !== 'undefined' && createPortal((
        <div className="sinoman-standalone-scope">
          <div className="field-modal-backdrop proof-preview-backdrop" onMouseDown={() => setProofPreview(null)}>
            <div className="field-modal proof-preview-modal" onMouseDown={(event) => event.stopPropagation()}>
              <div className="panel-heading compact field-modal-heading">
                <div>
                  <h2>{proofPreview.title}</h2>
                  <span>Preview bukti setoran</span>
                </div>
                <button type="button" className="small-button ghost" onClick={() => setProofPreview(null)}>Tutup</button>
              </div>
              <div className="field-modal-body proof-preview-body">
                {proofPreview.image ? (
                  <img src={proofPreview.url} alt={proofPreview.title} loading="eager" decoding="async" />
                ) : (
                  <iframe title={proofPreview.title} src={proofPreview.url} />
                )}
              </div>
            </div>
          </div>
        </div>
      ), document.body)}

      {bendaharaReviewTab === 'pending' && (
        <div className="coordinator-cash-note as-tab-panel">
          <div className="coordinator-cash-note__heading">
            <strong>Kas koordinator belum diajukan</strong>
            <span>{rupiah.format(coordinatorCashGrandTotal)} dari {coordinatorCashByRt.length} RT</span>
          </div>
          {coordinatorCashByRt.length === 0 ? (
            <div className="empty-state compact">Tidak ada kas koordinator yang belum diajukan.</div>
          ) : (
            <div className="coordinator-cash-note__list">
              {coordinatorCashByRt.map((row) => (
                <div key={row.rt}>
                  <span>RT {row.rt}</span>
                  <strong>{rupiah.format(row.total)}</strong>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function MaintenanceBillsForm({ state, onPayPeriods, onPayUnverified }) {
  const [officer, setOfficer] = useState('Bendahara');
  const [paymentDraft, setPaymentDraft] = useState(null);
  const [unverifiedOpen, setUnverifiedOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [rtFilter, setRtFilter] = useState('semua');
  const availableGraves = getAvailableGravesFromBlocks(state);
  const unverifiedYears = yearRange(state.settings.maintenanceStartYear || currentYear(), currentYear()).reverse();
  const [unverifiedForm, setUnverifiedForm] = useState({
    graveId: '',
    deceasedName: '',
    payerName: '',
    payerPhone: '',
    responsibleAddress: '',
    periods: [String(currentYear())],
    officer: 'Bendahara',
    notes: '',
  });

  const eligibleGraves = state.graves.filter((grave) => grave.status === 'terpakai' && grave.maintenanceRequired !== false);
  const maintenanceRows = eligibleGraves.map((grave) => {
    const burialRecord = state.burialRecords?.find((record) => record.graveId === grave.id);
    const member = burialRecord?.memberId ? state.members.find((item) => item.id === burialRecord.memberId) : null;
    const responsibleMember = burialRecord?.responsibleMemberId ? state.members.find((item) => item.id === burialRecord.responsibleMemberId) : null;
    const years = getMaintenanceYearsForGrave(state.settings, grave, burialRecord, member);
    const yearItems = years.map((year) => {
      const bill = findMaintenanceBillForPeriod(state.maintenanceBills, grave, burialRecord, member, year);
      return {
        year,
        bill,
        paid: bill?.status === 'paid',
      };
    });
    const unpaidPeriods = yearItems.filter((item) => !item.paid).map((item) => item.year);
    const paidPeriods = yearItems.filter((item) => item.paid).map((item) => item.year);
    const paidHistory = yearItems
      .filter((item) => item.paid)
      .map(({ year, bill }) => {
        const batch = (state.duesCollections || []).find((item) => item.transactionId && item.transactionId === bill?.transactionId);
        return {
          year,
          paidAt: bill?.paidAt || '',
          payerName: bill?.payerName || '',
          responsiblePhone: bill?.responsiblePhone || '',
          officer: bill?.officer || '',
          depositorName: bill?.auditMetadata?.depositorName || batch?.depositorName || batch?.coordinator || '',
          coordinator: bill?.auditMetadata?.coordinator || batch?.coordinator || '',
          notes: bill?.notes || '',
          transactionId: bill?.transactionId || '',
        };
      })
      .sort((a, b) => String(b.year).localeCompare(String(a.year)));
    const payerName = burialRecord?.responsibleName || responsibleMember?.name || grave.heirName || member?.heirName || '';
    const payerPhone = burialRecord?.responsiblePhone || responsibleMember?.phone || grave.heirPhone || member?.heirPhone || '';
    const deceasedName = member ? displayMemberName(member, 'Belum terisi') : formatDeceasedName(burialRecord?.deceasedName || grave.deceasedName, 'Belum terisi');
    const rt = normalizeRt(member?.ktpAddress?.rt || responsibleMember?.ktpAddress?.rt || member?.domicileAddress?.rt || responsibleMember?.domicileAddress?.rt);
    return {
      grave,
      burialRecord,
      record: burialRecord,
      member,
      responsibleMember,
      years,
      yearItems,
      unpaidPeriods,
      paidPeriods,
      paidHistory,
      payerName,
      payerPhone,
      deceasedName,
      rt,
      amount: Number(state.settings.iuranPemeliharaan || 0),
      unpaidTotal: unpaidPeriods.length * Number(state.settings.iuranPemeliharaan || 0),
    };
  });

  const rtOptions = [
    { value: 'semua', label: 'Semua RT' },
    ...normalizeRtList(state.settings.rtList).map((rt) => ({ value: rt, label: `RT ${rt}` })),
  ];
  const rows = maintenanceRows
    .filter((row) => {
      const haystack = `${row.grave.number} ${row.deceasedName} ${row.member?.number || ''} ${row.payerName} ${row.payerPhone}`.toLowerCase();
      const matchQuery = !query.trim() || haystack.includes(query.trim().toLowerCase());
      const matchRt = rtFilter === 'semua' || row.rt === rtFilter;
      return matchQuery && matchRt;
    })
    .sort((a, b) => b.unpaidPeriods.length - a.unpaidPeriods.length || a.grave.number.localeCompare(b.grave.number));

  const selectedPaymentRow = paymentDraft ? maintenanceRows.find((row) => row.grave.id === paymentDraft.graveId) : null;
  const selectedPaymentAmount = Number(state.settings.iuranPemeliharaan || 0);
  const selectedPaymentTotal = selectedPaymentAmount * (paymentDraft?.periods?.length || 0);
  const availableGraveOptions = [
    { value: '', label: 'Pilih makam tersedia' },
    ...availableGraves.map((grave) => ({ value: grave.id, label: `${grave.number} - tersedia` })),
  ];
  const unverifiedTotal = (unverifiedForm.periods?.length || 0) * selectedPaymentAmount;

  function PaymentForm({ row }) {
    return (
      <div className="inline-payment-panel">
        <div className="panel-heading compact">
          <h2>Catat Bayar Pemeliharaan</h2>
          <button type="button" className="small-button ghost" onClick={() => setPaymentDraft(null)}>Tutup</button>
        </div>
        <form className="entry-form" onSubmit={submitPayment}>
          <div className="batch-detail">
            <strong>{row.grave.number} - {row.member ? displayMemberName(row.member) : formatDeceasedName(row.record?.deceasedName || row.grave.deceasedName)}</strong>
            <span>PJ: {row.payerName || 'Belum ada'}{row.payerPhone ? ` | ${row.payerPhone}` : ''}</span>
          </div>
          <Field label="Pemeliharaan yang Dibayar">
            <div className="period-check-grid">
              {(row.yearItems || []).map(({ year, paid, bill }) => (
                <button
                  type="button"
                  className={`period-check-tile ${paymentDraft.periods.includes(year) ? 'is-checked' : ''} ${paid ? 'is-disabled' : ''}`}
                  key={year}
                  disabled={paid}
                  onClick={() => togglePaymentPeriod(year)}
                  title={paid ? `Sudah lunas ${bill?.paidAt || ''}` : ''}
                >
                  <span className="period-check-box" />
                  <strong>{formatMaintenancePeriod(year)}</strong>
                  <small>{paid ? 'Lunas' : 'Belum bayar'}</small>
                </button>
              ))}
            </div>
          </Field>
          <Field label="Petugas"><input value={paymentDraft.officer} onChange={(event) => setPaymentDraft((current) => ({ ...current, officer: event.target.value }))} /></Field>
          <Field label="Catatan"><input value={paymentDraft.notes} onChange={(event) => setPaymentDraft((current) => ({ ...current, notes: event.target.value }))} placeholder="Opsional" /></Field>
          <div className="summary-strip">
            <strong>{paymentDraft.periods.length} tagihan</strong>
            <strong>{uang(selectedPaymentTotal)}</strong>
          </div>
          <button type="submit" className="primary-button" disabled={!paymentDraft.periods.length}>Simpan Pembayaran</button>
        </form>
      </div>
    );
  }

  function openPayment(row) {
    const unpaidPeriods = row.unpaidPeriods || [];
    setPaymentDraft({
      graveId: row.grave.id,
      periods: unpaidPeriods,
      officer,
      notes: '',
    });
  }

  function togglePaymentPeriod(targetPeriod) {
    setPaymentDraft((current) => {
      const hasPeriod = current.periods.includes(targetPeriod);
      return {
        ...current,
        periods: hasPeriod
          ? current.periods.filter((item) => item !== targetPeriod)
          : [...current.periods, targetPeriod].sort(),
      };
    });
  }

  function submitPayment(event) {
    event.preventDefault();
    if (!selectedPaymentRow || !paymentDraft?.periods?.length) return;
    onPayPeriods?.({
      row: selectedPaymentRow,
      periods: paymentDraft.periods,
      officerName: paymentDraft.officer,
      notes: paymentDraft.notes,
    });
    setPaymentDraft(null);
  }

  function toggleUnverifiedPeriod(targetPeriod) {
    setUnverifiedForm((current) => {
      const hasPeriod = current.periods.includes(targetPeriod);
      return {
        ...current,
        periods: hasPeriod
          ? current.periods.filter((item) => item !== targetPeriod)
          : [...current.periods, targetPeriod].sort(),
      };
    });
  }

  function submitUnverifiedPayment(event) {
    event.preventDefault();
    if (!unverifiedForm.graveId) return alert('Pilih makam tersedia terlebih dahulu.');
    if (!String(unverifiedForm.deceasedName || '').trim()) return alert('Nama almarhum harus diisi.');
    if (!String(unverifiedForm.payerName || '').trim()) return alert('Nama PJ/pembayar harus diisi.');
    if (!unverifiedForm.periods.length) return alert('Pilih minimal satu tagihan yang dibayar.');
    const grave = availableGraves.find((item) => item.id === unverifiedForm.graveId);
    if (!grave) return alert('Makam tersedia tidak ditemukan.');
    onPayUnverified?.({
      grave,
      form: {
        ...unverifiedForm,
        deceasedName: unverifiedForm.deceasedName.trim(),
        payerName: unverifiedForm.payerName.trim(),
        payerPhone: unverifiedForm.payerPhone.trim(),
        responsibleAddress: unverifiedForm.responsibleAddress.trim(),
        notes: unverifiedForm.notes.trim(),
        officer: unverifiedForm.officer || officer,
      },
    });
    setUnverifiedForm({
      graveId: '',
      deceasedName: '',
      payerName: '',
      payerPhone: '',
      responsibleAddress: '',
      periods: [String(currentYear())],
      officer,
      notes: '',
    });
    setUnverifiedOpen(false);
  }

  return (
    <div className="dues-form-wrapper">
      <div className="entry-form">
        <Field label="Cari Anggota / Makam">
          <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Cari nama, nomor makam, nomor anggota, PJ" />
        </Field>
        <Field label="Filter RT">
          <FilterDropdown label="Filter RT" value={rtFilter} options={rtOptions} onChange={setRtFilter} />
        </Field>
        <Field label="Pengurus Penerima"><input value={officer} onChange={(e) => setOfficer(e.target.value)} /></Field>
      </div>

      <div className="inline-payment-panel">
        <div className="panel-heading compact">
          <h2>Pembayaran Non Anggota / Lainnya</h2>
          <button type="button" className="small-button ghost" onClick={() => setUnverifiedOpen((value) => !value)}>
            {unverifiedOpen ? 'Tutup' : 'Buka'}
          </button>
        </div>
        {unverifiedOpen && (
          <form className="entry-form" onSubmit={submitUnverifiedPayment}>
            <Field label="Makam Sementara">
              <FilterDropdown label="Pilih makam tersedia" value={unverifiedForm.graveId} options={availableGraveOptions} onChange={(graveId) => setUnverifiedForm((current) => ({ ...current, graveId }))} />
            </Field>
            <Field label="Nama Almarhum"><input value={unverifiedForm.deceasedName} onChange={(event) => setUnverifiedForm((current) => ({ ...current, deceasedName: event.target.value }))} /></Field>
            <Field label="Nama PJ / Pembayar"><input value={unverifiedForm.payerName} onChange={(event) => setUnverifiedForm((current) => ({ ...current, payerName: event.target.value }))} /></Field>
            <Field label="HP PJ"><input value={unverifiedForm.payerPhone} onChange={(event) => setUnverifiedForm((current) => ({ ...current, payerPhone: event.target.value }))} /></Field>
            <Field label="Alamat / Catatan PJ"><input value={unverifiedForm.responsibleAddress} onChange={(event) => setUnverifiedForm((current) => ({ ...current, responsibleAddress: event.target.value }))} /></Field>
            <Field label="Periode yang Dibayar">
              <div className="period-check-grid">
                {unverifiedYears.map((year) => (
                  <button
                    type="button"
                    className={`period-check-tile ${unverifiedForm.periods.includes(year) ? 'is-checked' : ''}`}
                    key={year}
                    onClick={() => toggleUnverifiedPeriod(year)}
                  >
                    <span className="period-check-box" />
                    <strong>{year}</strong>
                  </button>
                ))}
              </div>
            </Field>
            <Field label="Petugas"><input value={unverifiedForm.officer} onChange={(event) => setUnverifiedForm((current) => ({ ...current, officer: event.target.value }))} /></Field>
            <Field label="Catatan"><input value={unverifiedForm.notes} onChange={(event) => setUnverifiedForm((current) => ({ ...current, notes: event.target.value }))} placeholder="Opsional" /></Field>
            <div className="summary-strip">
              <strong>{unverifiedForm.periods.length} tagihan</strong>
              <strong>{uang(unverifiedTotal)}</strong>
            </div>
            <button type="submit" className="primary-button">Simpan Pembayaran & Tandai Verifikasi</button>
          </form>
        )}
      </div>

      <div className="data-list">
        {rows.map((row) => {
          const isSelected = paymentDraft?.graveId === row.grave.id;
          return (
            <div key={row.grave.id} className="maintenance-row-block">
              <article className={`data-row ${isSelected ? 'selected' : ''}`}>
                <div>
                  <strong>{row.grave.number} - {row.deceasedName}</strong>
                  <span>
                    {row.member?.number ? `${row.member.number} | ` : ''}RT {row.rt || '-'} | PJ: {row.payerName || 'Belum ada'}{row.payerPhone ? ` | ${row.payerPhone}` : ''}
                  </span>
                  <span>
                    Lunas: {row.paidPeriods.length ? row.paidPeriods.map(formatMaintenancePeriod).join(', ') : '-'} | Belum: {row.unpaidPeriods.length ? row.unpaidPeriods.map(formatMaintenancePeriod).join(', ') : '-'}
                  </span>
                  {row.paidHistory.length > 0 && (
                    <div className="priority-labels">
                      {row.paidHistory.slice(0, 3).map((history) => (
                        <span className="is-muted" key={`${row.grave.id}-${history.year}`}>
                          {formatMaintenancePeriod(history.year)}: {history.payerName || row.payerName || 'PJ belum tercatat'}
                          {history.depositorName ? ` via ${history.depositorName}` : ''}
                          {history.paidAt ? `, ${formatDate(history.paidAt)}` : ''}
                        </span>
                      ))}
                      {row.paidHistory.length > 3 && <span className="is-muted">+{row.paidHistory.length - 3} riwayat lain</span>}
                    </div>
                  )}
                </div>
                <div style={{ display: 'grid', gap: '8px', minWidth: '170px' }}>
                  <strong style={{ textAlign: 'right', color: 'var(--text-main)' }}>{uang(row.unpaidTotal)}</strong>
                  {!row.unpaidPeriods.length ? (
                    <button type="button" className="small-button ghost" disabled>Lunas</button>
                  ) : (
                    <button
                      type="button"
                      className="small-button"
                      onClick={() => openPayment(row)}
                      title={!row.payerName ? 'Belum ada PJ, pembayaran tetap bisa dicatat' : ''}
                    >
                      {isSelected ? 'Sedang Dicatat' : 'Catat Bayar'}
                    </button>
                  )}
                </div>
              </article>
              {isSelected && <PaymentForm row={row} />}
            </div>
          );
        })}
        {rows.length === 0 && <div className="empty-state">Data makam/anggota tidak ditemukan.</div>}
      </div>
    </div>
  );
}

export function CemeteryPage({ state, onAddGrave, onAddBlock, onUpdateBlock, onDeleteBlock, initialFilter = 'semua' }) {
  const [blockForm, setBlockForm] = useState({ code: '', name: '', rows: '', cols: '' });
  const [graveForm, setGraveForm] = useState({ blockId: state.blocks[0]?.id || '', number: '', status: 'tersedia', memberId: '', deceasedName: '', deathDate: '', heirName: '', notes: '' });
  const [filter, setFilter] = useState(initialFilter);
  const [graveQuery, setGraveQuery] = useState('');
  const [formMode, setFormMode] = useState('');
  const [editingBlock, setEditingBlock] = useState(null);

  const filteredGraves = state.graves.filter((grave) => {
    const block = state.blocks.find((item) => item.id === grave.blockId);
    const haystack = [
      grave.number,
      grave.status,
      grave.deceasedName,
      grave.heirName,
      grave.heirPhone,
      grave.notes,
      block?.name,
      block?.code,
      formatDeceasedName(grave.deceasedName, ''),
    ].filter(Boolean).join(' ').toLowerCase();
    if (graveQuery.trim() && !haystack.includes(graveQuery.trim().toLowerCase())) return false;
    if (filter === 'terpakai') return grave.status === 'terpakai';
    if (filter === 'tersedia') return grave.status === 'tersedia';
    if (filter === 'stackable') return canStackGrave(grave);
    if (filter === 'noResponsible') return grave.status === 'terpakai' && !String(grave.heirName || '').trim();
    return true;
  });
  const noResponsibleCount = state.graves.filter((grave) => grave.status === 'terpakai' && !String(grave.heirName || '').trim()).length;
  const blockOptions = state.blocks.length
    ? state.blocks.map((block) => ({ value: block.id, label: block.name }))
    : [{ value: '', label: 'Belum ada blok', disabled: true }];
  const graveStatusOptions = [
    { value: 'tersedia', label: 'Tersedia' },
    { value: 'terpakai', label: 'Terpakai' },
  ];
  const cemeteryFilterOptions = [
    { value: 'semua', label: 'Semua makam' },
    { value: 'terpakai', label: 'Terpakai' },
    { value: 'tersedia', label: 'Tersedia' },
    { value: 'noResponsible', label: 'Belum Ada PJ' },
    { value: 'stackable', label: 'Bisa Ditumpuk' },
  ];
  const linkedMemberOptions = [
    { value: '', label: 'Tidak ada' },
    ...state.members.map((member) => ({ value: member.id, label: `${member.number} - ${displayMemberName(member)}` })),
  ];

  useEffect(() => {
    setFilter(initialFilter);
  }, [initialFilter]);

  function submitBlock(e) {
    e.preventDefault();
    const code = blockForm.code.trim().toUpperCase();
    if (!code) return alert('Kode Blok harus diisi.');
    onAddBlock({ 
      ...blockForm, 
      id: uid('blok'), 
      code,
      name: `Blok ${code}`,
      rows: Number(blockForm.rows) || 3, 
      cols: Number(blockForm.cols) || 5 
    });
    setBlockForm({ code: '', name: '', rows: '', cols: '' });
    setFormMode('');
  }

  function submitEditBlock(e) {
    e.preventDefault();
    const code = blockForm.code.trim().toUpperCase();
    if (!code) return alert('Kode Blok harus diisi.');
    onUpdateBlock({
      ...editingBlock,
      code,
      name: `Blok ${code}`,
      rows: Number(blockForm.rows) || 3,
      cols: Number(blockForm.cols) || 5
    });
    setEditingBlock(null);
    setBlockForm({ code: '', name: '', rows: '', cols: '' });
    setFormMode('manageBlocks');
  }

  function submitGrave(e) {
    e.preventDefault();
    if (!graveForm.blockId || !graveForm.number.trim()) return alert('Blok dan Nomor Makam harus diisi.');
    onAddGrave({ ...graveForm, id: uid('mk'), number: graveForm.number.trim() });
    setGraveForm((current) => ({ ...current, number: '', deceasedName: '', deathDate: '', heirName: '', notes: '' }));
    setFormMode('');
  }

  function startEditBlock(block) {
    setEditingBlock(block);
    setBlockForm({ code: block.code, name: `Blok ${block.code}`, rows: String(block.rows), cols: String(block.cols) });
    setFormMode('editBlock');
  }

  function confirmDeleteBlock(blockId, blockName) {
    const blockGraves = state.graves.filter((g) => g.blockId === blockId);
    let confirmMsg = `Apakah Anda yakin ingin menghapus Blok "${blockName}"?`;
    if (blockGraves.length > 0) {
      confirmMsg += `\n\nPERINGATAN: Blok ini memiliki ${blockGraves.length} makam di dalamnya. Jika Anda menghapus blok ini, SEMUA makam di dalam blok ini juga akan IKUT TERHAPUS permanen!`;
    }
    if (window.confirm(confirmMsg)) {
      onDeleteBlock(blockId);
    }
  }

  return (
    <section className="work-grid">
      <div className="panel">
        <div className="panel-heading compact">
          <h2>Kelola Makam</h2>
          {formMode && <button type="button" className="small-button ghost" onClick={() => { setFormMode(''); setEditingBlock(null); }}>Tutup</button>}
        </div>
        {!formMode && (
          <div className="cemetery-action-grid">
            <button type="button" className="cemetery-action-btn" onClick={() => setFormMode('block')}>
              <strong>Tambah Blok/Makam</strong>
              <span>Buat blok dan nomor makam otomatis</span>
            </button>
            <button type="button" className="cemetery-action-btn" onClick={() => setFormMode('manageBlocks')}>
              <strong>Kelola Blok</strong>
              <span>Edit nama, kode, ukuran, atau hapus Blok</span>
            </button>
          </div>
        )}
        {formMode === 'block' && (
          <form className="entry-form" onSubmit={submitBlock}>
            <Field label="Kode Blok"><input value={blockForm.code} onChange={(e) => setBlockForm({ ...blockForm, code: e.target.value })} placeholder="Contoh: A" /></Field>
            <Field label="Baris"><input type="number" value={blockForm.rows} onChange={(e) => setBlockForm({ ...blockForm, rows: e.target.value })} placeholder="Contoh: 3" /></Field>
            <Field label="Kolom"><input type="number" value={blockForm.cols} onChange={(e) => setBlockForm({ ...blockForm, cols: e.target.value })} placeholder="Contoh: 5" /></Field>
            <button type="submit" className="primary-button">Simpan Blok</button>
          </form>
        )}
        {formMode === 'editBlock' && (
          <form className="entry-form" onSubmit={submitEditBlock}>
            <h3 style={{ fontSize: '15px', fontWeight: '800', marginBottom: '12px', color: 'var(--accent)' }}>Edit Blok: {editingBlock?.name}</h3>
            <Field label="Kode Blok"><input value={blockForm.code} onChange={(e) => setBlockForm({ ...blockForm, code: e.target.value })} placeholder="Contoh: A" /></Field>
            <Field label="Baris"><input type="number" value={blockForm.rows} onChange={(e) => setBlockForm({ ...blockForm, rows: e.target.value })} placeholder="Contoh: 3" /></Field>
            <Field label="Kolom"><input type="number" value={blockForm.cols} onChange={(e) => setBlockForm({ ...blockForm, cols: e.target.value })} placeholder="Contoh: 5" /></Field>
            <div style={{ display: 'flex', gap: '12px', marginTop: '16px' }}>
              <button type="submit" className="primary-button" style={{ flex: 1 }}>Simpan Perubahan</button>
              <button type="button" className="secondary-button" style={{ background: '#f1f5f9', color: '#475569', border: '1px solid #cbd5e1' }} onClick={() => setFormMode('manageBlocks')}>Batal</button>
            </div>
          </form>
        )}
        {formMode === 'manageBlocks' && (
          <div style={{ display: 'grid', gap: '12px' }}>
            <h3 style={{ fontSize: '15px', fontWeight: '800', marginBottom: '4px' }}>Daftar Blok Makam ({state.blocks.length})</h3>
            <div className="data-list" style={{ marginTop: 0, maxHeight: '350px', overflowY: 'auto', paddingRight: '4px' }}>
              {state.blocks.map((block) => (
                <div key={block.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '12px', background: '#f8fafc', borderRadius: '8px', border: '1px solid var(--border)' }}>
                  <div>
                    <strong style={{ fontSize: '14px', color: 'var(--text-main)' }}>{block.name} (Blok {block.code})</strong>
                    <div style={{ fontSize: '12px', color: 'var(--text-muted)', marginTop: '2px' }}>Ukuran: {block.rows} x {block.cols} petak</div>
                  </div>
                  <div style={{ display: 'flex', gap: '6px' }}>
                    <button type="button" className="small-button" style={{ padding: '4px 10px', fontSize: '12px', background: '#3b82f6', color: '#ffffff' }} onClick={() => startEditBlock(block)}>Edit</button>
                    <button type="button" className="small-button danger" style={{ padding: '4px 10px', fontSize: '12px' }} onClick={() => confirmDeleteBlock(block.id, block.name)}>Hapus</button>
                  </div>
                </div>
              ))}
              {state.blocks.length === 0 && <div className="empty-state">Belum ada blok makam.</div>}
            </div>
            <button type="button" className="secondary-button" style={{ background: '#f1f5f9', color: '#475569', border: '1px solid #cbd5e1', marginTop: '8px' }} onClick={() => setFormMode('')}>Kembali</button>
          </div>
        )}
        {formMode === 'grave' && (
          <form className="entry-form" onSubmit={submitGrave}>
            <Field label="Blok">
              <FilterDropdown label="Pilih blok" value={graveForm.blockId} options={blockOptions} onChange={(blockId) => setGraveForm({ ...graveForm, blockId })} />
            </Field>
            <Field label="Nomor Makam"><input value={graveForm.number} onChange={(e) => setGraveForm({ ...graveForm, number: e.target.value })} placeholder="Contoh: A-01" /></Field>
            <Field label="Status">
              <FilterDropdown
                label="Status makam"
                value={graveForm.status}
                options={graveStatusOptions}
                onChange={(val) => {
                  setGraveForm((current) => ({
                    ...current,
                    status: val,
                    memberId: val === 'tersedia' ? '' : current.memberId,
                    deceasedName: val === 'tersedia' ? '' : current.deceasedName
                  }));
                }}
              />
            </Field>
            {graveForm.status === 'terpakai' && (
              <>
                <Field label="Anggota Terkait">
                  <FilterDropdown label="Tautkan anggota" value={graveForm.memberId} options={linkedMemberOptions} onChange={(memberId) => setGraveForm({ ...graveForm, memberId })} />
                </Field>
                <Field label="Nama Almarhum/ah"><input value={graveForm.deceasedName} onChange={(e) => setGraveForm({ ...graveForm, deceasedName: e.target.value })} placeholder="Contoh: Budi Santoso" /></Field>
              </>
            )}
            <button type="submit" className="primary-button">Simpan Makam</button>
          </form>
        )}
      </div>
      <div className="panel">
        <div className="panel-heading">
          <h2>Daftar Makam</h2>
          <span>{filteredGraves.length} dari {state.graves.length} makam | {noResponsibleCount} belum ada PJ</span>
        </div>
        <div className="cemetery-search-row">
          <input type="search" value={graveQuery} onChange={(event) => setGraveQuery(event.target.value)} placeholder="Cari nomor, nama almarhum, PJ, blok" />
          <FilterDropdown label="Filter daftar makam" value={filter} options={cemeteryFilterOptions} onChange={setFilter} />
        </div>
        <div className="data-list">
          {filteredGraves.map((grave) => {
            const block = state.blocks.find((item) => item.id === grave.blockId);
            const usedYears = graveUsedYears(grave);
            return (
              <article key={grave.id} className="data-row">
                <div>
                  <strong>{grave.number} - {grave.status}</strong>
                  <span>
                    {block?.name || '-'} | {formatDeceasedName(grave.deceasedName, 'Belum ada penghuni')} | Penanggung jawab: {grave.heirName || '-'}
                    {grave.status === 'terpakai' ? ` | ${grave.occupantType === 'anggota' ? 'Anggota' : grave.occupantType === 'non_anggota' ? 'Non anggota' : 'Belum jelas'} | ${grave.maintenanceRequired === false ? 'Tidak wajib pemeliharaan' : 'Wajib pemeliharaan'}` : ''}
                    {grave.status === 'terpakai' ? ` | Umur pakai: ${usedYears.toFixed(1)} tahun | ${canStackGrave(grave) ? 'Bisa ditumpuk' : 'Belum bisa ditumpuk'}` : ''}
                  </span>
                </div>
              </article>
            );
          })}
          {filteredGraves.length === 0 && <div className="empty-state">Tidak ada makam untuk filter ini.</div>}
        </div>
      </div>
    </section>
  );
}

export function GraveOccupantsPage({ state, currentRole = '', rtScope = '', onAddStackedOccupant }) {
  const coordinatorRt = currentRole === 'koordinator' ? normalizeRt(rtScope) : '';
  const [statusFilter, setStatusFilter] = useState('semua');
  const [blockFilter, setBlockFilter] = useState('semua');
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1);
  const [stackForm, setStackForm] = useState(null);
  const pageSize = 10;
  const getMemberRt = (member) => normalizeRt(member?.ktpAddress?.rt || member?.domicileAddress?.rt);
  const getMemberNumberRt = (memberNumber) => {
    const match = String(memberNumber || '').trim().match(/^SR-(\d{1,2})-/i);
    return match ? normalizeRt(match[1]) : '';
  };
  const memberOptions = [
    { value: '', label: 'Pilih anggota' },
    ...state.members
      .filter((member) => ['aktif', 'pasif', 'meninggal'].includes(member.status))
      .sort((a, b) => String(a.number || '').localeCompare(String(b.number || ''), 'id', { numeric: true }))
      .map((member) => ({ value: member.id, label: `${member.number} - ${displayMemberName(member)} | RT ${normalizeRt(member.ktpAddress?.rt) || '-'}` })),
  ];
  const occupantRows = state.graves
    .filter((grave) => grave.status === 'terpakai')
    .map((grave) => {
      const records = (state.burialRecords || [])
        .filter((item) => item.graveId === grave.id || item.id === grave.burialRecordId)
        .sort((a, b) => String(a.burialDate || '').localeCompare(String(b.burialDate || '')));
      const record = records[records.length - 1] || null;
      const block = state.blocks.find((item) => item.id === grave.blockId);
      const member = state.members.find((item) => item.id === (record?.memberId || grave.memberId));
      const responsibleMember = state.members.find((item) => item.id === (record?.responsibleMemberId || grave.responsibleMemberId));
      const occupantType = record?.occupantType || grave.occupantType || (member ? 'anggota' : 'non_anggota');
      const blockLabel = block?.code || block?.name || String(grave.number || '').split('-')[0] || '-';
      const pjName = record?.responsibleName || responsibleMember?.name || grave.heirName || member?.heirName || '';
      const pjPhone = record?.responsiblePhone || responsibleMember?.phone || grave.heirPhone || member?.heirPhone || '';
      const memberNumber = occupantType === 'anggota' ? member?.number || '' : '';
      const auditEntry = record?.auditMetadata?.last || grave.auditMetadata?.last || {};
      const legacyName = grave.deceasedName || member?.name || '';
      const hasLegacyOccupant = Boolean(String(legacyName || '').trim())
        && !records.some((item) => normalizeTextKey(item.deceasedName) === normalizeTextKey(legacyName));
      const occupantNames = [
        ...(hasLegacyOccupant ? [formatDeceasedName(legacyName, 'Nama belum jelas')] : []),
        ...records.map((item) => formatDeceasedName(item.deceasedName, 'Nama belum jelas')),
      ];
      const occupantCount = occupantNames.length || 1;
      return {
        id: `${grave.id}-${record?.id || 'grave'}`,
        block: blockLabel,
        graveNumber: grave.number || '-',
        name: occupantType === 'anggota'
          ? displayMemberName(member, record?.deceasedName || grave.deceasedName || 'Belum ada nama')
          : formatDeceasedName(record?.deceasedName || grave.deceasedName, 'Belum ada nama'),
        deathDate: member?.deathDate || record?.deathDate || grave.deathDate || record?.burialDate || grave.burialDate || '',
        status: occupantType === 'anggota' ? 'Anggota' : 'Non Anggota',
        statusLabel: occupantType === 'anggota' && memberNumber ? `Anggota - ${memberNumber}` : (occupantType === 'anggota' ? 'Anggota' : 'Non Anggota'),
        memberNumber,
        rt: getMemberRt(member) || getMemberRt(responsibleMember) || getMemberNumberRt(memberNumber),
        pjName,
        pjPhone,
        grave,
        records,
        occupantCount,
        occupantNames,
        inputBy: auditEntry.operatorName || auditEntry.loginName || '',
        inputDate: auditEntry.at || '',
      };
    })
    .filter((row) => {
      if (coordinatorRt && row.rt !== coordinatorRt) return false;
      const matchStatus = statusFilter === 'semua' || row.status === statusFilter;
      const matchBlock = blockFilter === 'semua' || row.block === blockFilter;
      const haystack = `${row.block} ${row.graveNumber} ${row.name} ${row.status} ${row.memberNumber} ${row.rt} ${row.pjName} ${row.pjPhone}`.toLowerCase();
      const matchQuery = !query.trim() || haystack.includes(query.trim().toLowerCase());
      return matchStatus && matchBlock && matchQuery;
    })
    .sort((a, b) => (
      String(a.block).localeCompare(String(b.block), 'id', { numeric: true })
      || String(a.graveNumber).localeCompare(String(b.graveNumber), 'id', { numeric: true })
    ));
  const totalPages = Math.max(1, Math.ceil(occupantRows.length / pageSize));
  const currentPage = Math.min(page, totalPages);
  const startIndex = (currentPage - 1) * pageSize;
  const visibleOccupantRows = occupantRows.slice(startIndex, startIndex + pageSize);
  const pageNumbers = Array.from({ length: totalPages }, (_, index) => index + 1).filter((number) => (
    totalPages <= 5 || number === 1 || number === totalPages || Math.abs(number - currentPage) <= 1
  ));
  const goToPage = (nextPage) => setPage(Math.min(totalPages, Math.max(1, nextPage)));

  useEffect(() => {
    setPage(1);
  }, [statusFilter, blockFilter, query]);

  const blockOptions = [
    { value: 'semua', label: 'Semua blok' },
    ...[...new Set(occupantRows.map((row) => row.block).filter(Boolean))]
      .sort((a, b) => String(a).localeCompare(String(b), 'id', { numeric: true }))
      .map((block) => ({ value: block, label: `Blok ${block}` })),
  ];
  const selectedStackGrave = stackForm ? state.graves.find((grave) => grave.id === stackForm.graveId) : null;
  const selectedStackRecords = selectedStackGrave
    ? (state.burialRecords || []).filter((record) => record.graveId === selectedStackGrave.id || record.id === selectedStackGrave.burialRecordId)
    : [];
  const selectedStackOccupantCount = selectedStackGrave
    ? selectedStackRecords.length + (
        selectedStackGrave.deceasedName
        && !selectedStackRecords.some((record) => normalizeTextKey(record.deceasedName) === normalizeTextKey(selectedStackGrave.deceasedName))
          ? 1
          : 0
      )
    : 0;
  const setStackField = (field, value) => setStackForm((current) => ({ ...current, [field]: value }));

  function openStackForm(row) {
    setStackForm((current) => current?.graveId === row.grave.id ? null : ({
      graveId: row.grave.id,
      occupantType: 'anggota',
      memberId: '',
      deceasedName: '',
      burialDate: today(),
      responsibleName: '',
      responsiblePhone: '',
      notes: '',
    }));
  }

  function submitStackForm(event) {
    event.preventDefault();
    if (!selectedStackGrave) return;
    if (selectedStackOccupantCount >= 2) return alert('Petak ini sudah berisi 2 penghuni.');
    const linkedMember = state.members.find((member) => member.id === stackForm.memberId);
    if (stackForm.occupantType === 'anggota' && !linkedMember) return alert('Pilih anggota yang ditambahkan.');
    if (stackForm.occupantType !== 'anggota' && !stackForm.deceasedName.trim()) return alert('Nama almarhum/almarhumah harus diisi.');
    onAddStackedOccupant?.(selectedStackGrave, {
      id: uid('kubur'),
      graveId: selectedStackGrave.id,
      occupantType: stackForm.occupantType,
      memberId: stackForm.occupantType === 'anggota' ? linkedMember.id : '',
      deceasedName: stackForm.occupantType === 'anggota' ? linkedMember.name : stackForm.deceasedName.trim(),
      burialDate: stackForm.burialDate || today(),
      responsibleMemberId: '',
      responsibleName: stackForm.responsibleName.trim() || linkedMember?.heirName || '',
      responsiblePhone: stackForm.responsiblePhone.trim() || linkedMember?.heirPhone || '',
      responsibleAddress: '',
      maintenanceRequired: true,
      source: 'Tambah penghuni tumpangan',
      notes: stackForm.notes.trim(),
    });
    setStackForm(null);
  }

  const stackFormPanel = stackForm ? (
    <div className="field-modal-backdrop" onMouseDown={(event) => {
      if (event.target === event.currentTarget) setStackForm(null);
    }}>
      <form className="field-modal stacked-grave-form" onSubmit={submitStackForm} onMouseDown={(event) => event.stopPropagation()}>
        <div className="panel-heading compact field-modal-heading">
          <h2>Tumpuk Makam</h2>
          <span>{selectedStackGrave?.number || '-'} | {selectedStackOccupantCount || 1} penghuni saat ini</span>
        </div>
        <div className="field-modal-body">
          <Field label="Jenis Penghuni">
            <FilterDropdown
              label="Jenis penghuni tumpangan"
              value={stackForm.occupantType}
              options={[
                { value: 'anggota', label: 'Anggota' },
                { value: 'non_anggota', label: 'Non Anggota' },
              ]}
              onChange={(value) => setStackField('occupantType', value)}
            />
          </Field>
          {stackForm.occupantType === 'anggota' ? (
            <Field label="Anggota">
              <FilterDropdown label="Pilih anggota" value={stackForm.memberId} options={memberOptions} onChange={(value) => setStackField('memberId', value)} searchable searchPlaceholder="Cari nama atau nomor anggota" />
            </Field>
          ) : (
            <Field label="Nama Almarhum/ah"><input value={stackForm.deceasedName} onChange={(event) => setStackField('deceasedName', event.target.value)} /></Field>
          )}
          <Field label="Tanggal Dimakamkan"><input type="date" value={stackForm.burialDate} onChange={(event) => setStackField('burialDate', event.target.value)} /></Field>
          <div className="form-grid two">
            <Field label="PJ/Ahli Waris"><input value={stackForm.responsibleName} onChange={(event) => setStackField('responsibleName', event.target.value)} /></Field>
            <Field label="No HP PJ"><input value={stackForm.responsiblePhone} onChange={(event) => setStackField('responsiblePhone', event.target.value)} /></Field>
          </div>
          <Field label="Catatan"><input value={stackForm.notes} onChange={(event) => setStackField('notes', event.target.value)} placeholder="Opsional" /></Field>
        </div>
        <div className="field-modal-actions form-actions">
          <button type="button" className="small-button ghost" onClick={() => setStackForm(null)}>Batal</button>
          <button type="submit" className="primary-button">Simpan Penghuni</button>
        </div>
      </form>
    </div>
  ) : null;

  return (
    <section className="stacked-layout">
      <div className="panel">
        <div className="panel-heading compact">
          <h2>Data Makam</h2>
          <span>{occupantRows.length} penghuni</span>
        </div>
        <div className="cemetery-search-row">
          <input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Cari nama, makam, PJ, blok, nomor anggota" />
          <FilterDropdown
            label="Status penghuni"
            value={statusFilter}
            options={[
              { value: 'semua', label: 'Semua status' },
              { value: 'Anggota', label: 'Anggota' },
              { value: 'Non Anggota', label: 'Non Anggota' },
            ]}
            onChange={setStatusFilter}
          />
          <FilterDropdown label="Filter blok" value={blockFilter} options={blockOptions} onChange={setBlockFilter} />
        </div>
        <div className="data-list">
          {visibleOccupantRows.map((row) => {
            const canAddStackedOccupant = currentRole === 'pengurus' && canStackGrave(row.grave) && row.occupantCount < 2;
            return (
              <article key={row.id} className={`data-row ${stackForm?.graveId === row.grave.id ? 'selected' : ''}`}>
                  <div>
                    <strong>Blok {row.block} - {row.name}</strong>
                    <span>Nomor makam: {row.graveNumber} | Tanggal meninggal: {row.deathDate ? formatDate(row.deathDate) : '-'}</span>
                    <span>PJ/Ahli waris: {row.pjName || '-'}{row.pjPhone ? ` | ${row.pjPhone}` : ''}</span>
                    <span>{row.occupantCount} penghuni | {canStackGrave(row.grave) ? 'Bisa ditumpuk' : 'Belum bisa ditumpuk'}</span>
                    {row.occupantNames.length > 1 && (
                      <span>{row.occupantNames.join(' + ')}</span>
                    )}
                    <span>Diinput oleh: {row.inputBy || '-'} | Tanggal input: {row.inputDate ? formatDate(String(row.inputDate).slice(0, 10)) : '-'}</span>
                  </div>
                  <div className="row-actions">
                    <span className="status-pill">{row.statusLabel}</span>
                    {canAddStackedOccupant && (
                      <button type="button" className="small-button accent" onClick={() => openStackForm(row)}>
                        Tumpuk Makam
                      </button>
                    )}
                  </div>
              </article>
            );
          })}
          {occupantRows.length === 0 && <div className="empty-state">Belum ada data makam untuk filter ini.</div>}
        </div>
        {occupantRows.length > pageSize && (
          <div className="pagination-bar">
            <span className="pagination-info">
              Menampilkan {startIndex + 1}-{Math.min(startIndex + pageSize, occupantRows.length)} dari {occupantRows.length} makam
            </span>
            <div className="pagination-pages" aria-label="Halaman data makam">
              <button type="button" className="page-button" disabled={currentPage === 1} onClick={() => goToPage(currentPage - 1)}>
                Sebelumnya
              </button>
              {pageNumbers.map((number) => (
                <button
                  key={number}
                  type="button"
                  className={`page-button ${number === currentPage ? 'is-active' : ''}`}
                  onClick={() => goToPage(number)}
                >
                  {number}
                </button>
              ))}
              <button type="button" className="page-button" disabled={currentPage === totalPages} onClick={() => goToPage(currentPage + 1)}>
                Berikutnya
              </button>
            </div>
          </div>
        )}
      </div>
      {stackFormPanel}
    </section>
  );
}

const CEMETERY_SITE_POLYGON = [
  [17.23, 7.95],
  [23.29, 10.96],
  [41.17, 15.04],
  [44.48, 15.04],
  [44.48, 21.64],
  [40.47, 22.64],
  [37.77, 23.63],
  [35.97, 25.26],
  [29.22, 26.29],
  [27.42, 21.43],
  [22.84, 19.27],
  [13.01, 15.19],
];
const CEMETERY_ROAD_CENTERLINE = [
  [14.25, 13.25],
  [23.35, 15.85],
  [32.75, 18.8],
  [44.35, 21.25],
];
const CEMETERY_VIEWBOX = '11.4 6.6 34.6 21.4';
const CEMETERY_MAP_CANVAS_WIDTH = 1260;
const CEMETERY_MAP_CANVAS_HEIGHT = 780;
const CEMETERY_PLOT_AREA_M2 = 2;
const CEMETERY_TOTAL_AREA_M2 = 1742;

function polygonArea(polygon) {
  let total = 0;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i, i += 1) {
    total += (polygon[j][0] + polygon[i][0]) * (polygon[j][1] - polygon[i][1]);
  }
  return Math.abs(total / 2);
}

function pointInPolygon(point, polygon) {
  const [x, y] = point;
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i, i += 1) {
    const xi = polygon[i][0];
    const yi = polygon[i][1];
    const xj = polygon[j][0];
    const yj = polygon[j][1];
    const intersects = yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi;
    if (intersects) inside = !inside;
  }
  return inside;
}

function makeCorridorPolygon(points, width) {
  const half = width / 2;
  const left = [];
  const right = [];
  points.forEach((point, index) => {
    const prev = points[Math.max(0, index - 1)];
    const next = points[Math.min(points.length - 1, index + 1)];
    const dx = next[0] - prev[0];
    const dy = next[1] - prev[1];
    const length = Math.hypot(dx, dy) || 1;
    const nx = -dy / length;
    const ny = dx / length;
    left.push([point[0] + nx * half, point[1] + ny * half]);
    right.push([point[0] - nx * half, point[1] - ny * half]);
  });
  return [...left, ...right.reverse()];
}

function sortMapPlots(plots, mode) {
  return [...plots].sort((a, b) => {
    if (mode === 'south-north') return b.mapY - a.mapY || a.mapX - b.mapX;
    if (mode === 'west-east') return a.mapX - b.mapX || a.mapY - b.mapY;
    if (mode === 'east-west') return b.mapX - a.mapX || a.mapY - b.mapY;
    return a.mapY - b.mapY || a.mapX - b.mapX;
  });
}

function createCemeteryPlots() {
  const metersPerSvgUnit = Math.sqrt(CEMETERY_TOTAL_AREA_M2 / polygonArea(CEMETERY_SITE_POLYGON));
  const plotWidth = 1 / metersPerSvgUnit;
  const plotHeight = 2 / metersPerSvgUnit;
  const roadPolygon = makeCorridorPolygon(CEMETERY_ROAD_CENTERLINE, 1 / metersPerSvgUnit);
  const xs = CEMETERY_SITE_POLYGON.map((point) => point[0]);
  const ys = CEMETERY_SITE_POLYGON.map((point) => point[1]);
  const plots = [];
  let index = 1;
  for (let y = Math.min(...ys); y <= Math.max(...ys) - plotHeight; y += plotHeight) {
    for (let x = Math.min(...xs); x <= Math.max(...xs) - plotWidth; x += plotWidth) {
      const center = [x + plotWidth / 2, y + plotHeight / 2];
      if (!pointInPolygon(center, CEMETERY_SITE_POLYGON)) continue;
      if (pointInPolygon(center, roadPolygon)) continue;
      plots.push({
        id: `plot_${index}`,
        mapPlotId: `plot_${index}`,
        mapX: Number(x.toFixed(4)),
        mapY: Number(y.toFixed(4)),
        mapWidth: plotWidth,
        mapHeight: plotHeight,
        status: 'tersedia',
      });
      index += 1;
    }
  }
  return plots;
}

export function MapPage({ state, readOnly = false, onSaveBurial, onSaveMapPlots }) {
  const [selectedGrave, setSelectedGrave] = useState(null);
  const [selectedPlotIds, setSelectedPlotIds] = useState(new Set());
  const [blockCode, setBlockCode] = useState('A');
  const [mapScale, setMapScale] = useState(1);
  const mapStageRef = useRef(null);
  const mapPinchRef = useRef(null);
  const mapDragRef = useRef(null);
  const [isMapDragging, setIsMapDragging] = useState(false);
  const [labelsVisible, setLabelsVisible] = useState(true);
  const [blockEditMode, setBlockEditMode] = useState(false);
  const [memberQuery, setMemberQuery] = useState('');
  const [verificationBlockFilter, setVerificationBlockFilter] = useState('semua');
  const [burialForm, setBurialForm] = useState({
    targetGraveId: '',
    occupantType: 'anggota',
    memberId: '',
    deceasedName: '',
    burialDate: today(),
    responsibleMemberId: '',
    responsibleName: '',
    responsiblePhone: '',
    responsibleAddress: '',
    maintenanceRequired: true,
    source: 'Pendataan lapangan',
    notes: '',
  });

  function openBurialForm(grave) {
    const member = state.members.find((item) => item.id === grave.memberId);
    const existingRecord = state.burialRecords?.find((record) => record.graveId === grave.id);
    const selectedMember = state.members.find((item) => item.id === (existingRecord?.memberId || grave.memberId));
    setSelectedGrave(grave);
    setVerificationBlockFilter(grave.blockId || 'semua');
    setMemberQuery(selectedMember ? `${selectedMember.number} - ${selectedMember.name}` : '');
    setBurialForm({
      targetGraveId: grave.id,
      occupantType: existingRecord?.occupantType || grave.occupantType || (grave.memberId ? 'anggota' : 'belum_jelas'),
      memberId: existingRecord?.memberId || grave.memberId || '',
      deceasedName: existingRecord?.deceasedName || grave.deceasedName || member?.name || '',
      burialDate: existingRecord?.burialDate || grave.burialDate || grave.deathDate || today(),
      responsibleMemberId: existingRecord?.responsibleMemberId || grave.responsibleMemberId || '',
      responsibleName: existingRecord?.responsibleName || grave.heirName || '',
      responsiblePhone: existingRecord?.responsiblePhone || grave.heirPhone || '',
      responsibleAddress: existingRecord?.responsibleAddress || '',
      maintenanceRequired: existingRecord?.maintenanceRequired ?? grave.maintenanceRequired ?? true,
      source: existingRecord?.source || 'Pendataan lapangan',
      notes: existingRecord?.notes || grave.notes || '',
    });
  }

  function updateBurial(field, value) {
    setBurialForm((current) => {
      if (field === 'memberId') {
        const member = state.members.find((item) => item.id === value);
        return {
          ...current,
          memberId: value,
          occupantType: value ? 'anggota' : current.occupantType,
          deceasedName: value ? member?.name || current.deceasedName : current.deceasedName,
          responsibleName: value ? member?.heirName || current.responsibleName : current.responsibleName,
          responsiblePhone: value ? member?.heirPhone || current.responsiblePhone : current.responsiblePhone,
        };
      }
      if (field === 'occupantType') {
        return {
          ...current,
          occupantType: value,
          memberId: value === 'anggota' ? current.memberId : '',
        };
      }
      if (field === 'responsibleMemberId') {
        const member = state.members.find((item) => item.id === value);
        return {
          ...current,
          responsibleMemberId: value,
          responsibleName: member?.name || current.responsibleName,
          responsiblePhone: member?.phone || current.responsiblePhone,
        };
      }
      return { ...current, [field]: value };
    });
  }

  const memberResults = state.members
    .filter((member) => {
      const query = memberQuery.trim().toLowerCase();
      if (!query) return true;
      return `${member.number} ${member.name} ${formatAddress(member.ktpAddress)}`.toLowerCase().includes(query);
    })
    .slice(0, 8);
  const occupantTypeOptions = [
    { value: 'anggota', label: 'Hubungkan ke Anggota' },
    { value: 'non_anggota', label: 'Non Anggota' },
    { value: 'belum_jelas', label: 'Belum Jelas' },
  ];
  const responsibleMemberOptions = [
    { value: '', label: 'Tidak dihubungkan' },
    ...state.members
      .filter((member) => member.status !== 'meninggal')
      .map((member) => ({
        value: member.id,
        label: `${member.number} - ${member.name}${member.phone ? ` | ${member.phone}` : ''}${formatAddress(member.ktpAddress) ? ` | ${formatAddress(member.ktpAddress)}` : ''}`,
      })),
  ];
  const verificationTargetGraves = selectedGrave?.needsVerification
    ? [
        selectedGrave,
        ...getAvailableGravesFromBlocks(state).filter((grave) => grave.id !== selectedGrave.id),
      ]
    : [];
  const generatedPlots = useMemo(() => createCemeteryPlots(), []);
  const generatedPlotMap = useMemo(() => new Map(generatedPlots.map((plot) => [plot.mapPlotId || plot.id, plot])), [generatedPlots]);
  const mapGraves = useMemo(() => {
    const byPlotId = new Map();
    state.graves.forEach((grave) => {
      const plotId = grave.mapPlotId || (generatedPlotMap.has(grave.id) ? grave.id : '');
      if (!plotId) return;
      byPlotId.set(plotId, grave);
    });
    return generatedPlots.map((plot) => ({
      ...plot,
      ...(byPlotId.get(plot.mapPlotId) || {}),
      id: byPlotId.get(plot.mapPlotId)?.id || plot.id,
      mapPlotId: plot.mapPlotId,
      mapX: plot.mapX,
      mapY: plot.mapY,
      mapWidth: plot.mapWidth,
      mapHeight: plot.mapHeight,
    }));
  }, [generatedPlots, generatedPlotMap, state.graves]);
  function selectBurialMember(member) {
    setMemberQuery(`${member.number} - ${member.name}`);
    updateBurial('memberId', member.id);
  }

  function submitBurial(e) {
    e.preventDefault();
    if (!selectedGrave) return;
    if (burialForm.occupantType === 'anggota' && !burialForm.memberId) return alert('Pilih anggota yang dimakamkan.');
    if (burialForm.occupantType !== 'anggota' && !burialForm.deceasedName.trim()) return alert('Nama di makam harus diisi.');
    const targetGraveDraft = selectedGrave.needsVerification
      ? verificationTargetGraves.find((grave) => grave.id === burialForm.targetGraveId) || selectedGrave
      : selectedGrave;
    onSaveBurial(selectedGrave, {
      ...burialForm,
      targetGraveId: targetGraveDraft.id,
      targetGraveDraft,
      deceasedName: burialForm.deceasedName.trim(),
      responsibleName: burialForm.responsibleName.trim(),
      responsiblePhone: burialForm.responsiblePhone.trim(),
      responsibleAddress: burialForm.responsibleAddress.trim(),
      notes: burialForm.notes.trim(),
    });
    setSelectedGrave(null);
  }

  function toggleMapPlot(grave) {
    if (mapDragRef.current?.suppressClick) return;
    if (readOnly) {
      if (grave.status === 'terpakai' || grave.deceasedName || grave.burialRecordId) {
        setSelectedGrave(grave);
      }
      return;
    }
    if ((grave.blockId || grave.number) && !blockEditMode) {
      openBurialForm(grave);
      return;
    }
    setSelectedPlotIds((current) => {
      const next = new Set(current);
      if (next.has(grave.mapPlotId)) next.delete(grave.mapPlotId);
      else next.add(grave.mapPlotId);
      return next;
    });
  }

  function zoomMap(nextScaleOrUpdater, focalPoint = null) {
    const stage = mapStageRef.current;
    setMapScale((currentScale) => {
      const rawNextScale = typeof nextScaleOrUpdater === 'function'
        ? nextScaleOrUpdater(currentScale)
        : nextScaleOrUpdater;
      const nextScale = Math.max(0.7, Math.min(10, rawNextScale));
      if (!stage || nextScale === currentScale) return nextScale;
      const stageRect = stage.getBoundingClientRect();
      const focalX = focalPoint ? focalPoint.x - stageRect.left : stage.clientWidth / 2;
      const focalY = focalPoint ? focalPoint.y - stageRect.top : stage.clientHeight / 2;
      const centerX = (stage.scrollLeft + focalX) / currentScale;
      const centerY = (stage.scrollTop + focalY) / currentScale;
      requestAnimationFrame(() => {
        stage.scrollLeft = Math.max(0, (centerX * nextScale) - focalX);
        stage.scrollTop = Math.max(0, (centerY * nextScale) - focalY);
      });
      return nextScale;
    });
  }

  function scrollMapVertical(direction) {
    const stage = mapStageRef.current;
    if (!stage) return;
    stage.scrollBy({
      top: direction * Math.max(180, stage.clientHeight * 0.45),
      left: 0,
      behavior: 'smooth',
    });
  }

  function panMap(deltaX, deltaY) {
    const stage = mapStageRef.current;
    if (!stage) return;
    stage.scrollBy({
      left: deltaX * Math.max(160, stage.clientWidth * 0.32),
      top: deltaY * Math.max(160, stage.clientHeight * 0.32),
      behavior: 'smooth',
    });
  }

  function resetMapView() {
    const stage = mapStageRef.current;
    zoomMap(1);
    requestAnimationFrame(() => {
      if (!stage) return;
      stage.scrollTo({ top: 0, left: 0, behavior: 'smooth' });
    });
  }

  function getTouchZoomPoint(touches) {
    const first = touches[0];
    const second = touches[1];
    const dx = second.clientX - first.clientX;
    const dy = second.clientY - first.clientY;
    return {
      distance: Math.hypot(dx, dy),
      center: {
        x: (first.clientX + second.clientX) / 2,
        y: (first.clientY + second.clientY) / 2,
      },
    };
  }

  function startMapTouch(event) {
    if (event.touches.length !== 2) return;
    const zoomPoint = getTouchZoomPoint(event.touches);
    mapPinchRef.current = {
      startDistance: zoomPoint.distance,
      startScale: mapScale,
    };
  }

  function moveMapTouch(event) {
    if (event.touches.length !== 2 || !mapPinchRef.current) return;
    event.preventDefault();
    const zoomPoint = getTouchZoomPoint(event.touches);
    const nextScale = mapPinchRef.current.startScale * (zoomPoint.distance / mapPinchRef.current.startDistance);
    zoomMap(nextScale, zoomPoint.center);
  }

  function endMapTouch(event) {
    if (event.touches.length < 2) mapPinchRef.current = null;
  }

  function startMapPointer(event) {
    if (event.pointerType === 'touch' || event.button !== 0) return;
    if (event.target?.closest?.('.cemetery-map-plot')) return;
    const stage = mapStageRef.current;
    if (!stage) return;
    mapDragRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      scrollLeft: stage.scrollLeft,
      scrollTop: stage.scrollTop,
      moved: false,
      suppressClick: false,
    };
    stage.setPointerCapture?.(event.pointerId);
    setIsMapDragging(true);
  }

  function moveMapPointer(event) {
    const drag = mapDragRef.current;
    const stage = mapStageRef.current;
    if (!drag || !stage || drag.pointerId !== event.pointerId) return;
    const deltaX = event.clientX - drag.startX;
    const deltaY = event.clientY - drag.startY;
    if (Math.abs(deltaX) > 3 || Math.abs(deltaY) > 3) drag.moved = true;
    stage.scrollLeft = drag.scrollLeft - deltaX;
    stage.scrollTop = drag.scrollTop - deltaY;
    event.preventDefault();
  }

  function endMapPointer(event) {
    const drag = mapDragRef.current;
    const stage = mapStageRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    stage?.releasePointerCapture?.(event.pointerId);
    if (drag.moved) {
      mapDragRef.current = { suppressClick: true };
      window.setTimeout(() => {
        if (mapDragRef.current?.suppressClick) mapDragRef.current = null;
      }, 0);
    } else {
      mapDragRef.current = null;
    }
    setIsMapDragging(false);
  }

  function makeMapBlock() {
    if (readOnly) return;
    const code = blockCode.trim().toUpperCase();
    if (!code || !selectedPlotIds.size) return;
    const blockId = `map_block_${code.toLowerCase()}`;
    const selectedPlots = sortMapPlots(mapGraves.filter((grave) => selectedPlotIds.has(grave.mapPlotId) && !grave.blockId), 'north-south');
    if (!selectedPlots.length) return;
    const existingBlock = state.blocks.find((block) => (
      block.id === blockId || String(block.code || '').trim().toUpperCase() === code
    ));
    const existingNumbers = state.graves
      .filter((grave) => (
        grave.blockId === blockId
        || String(grave.number || '').trim().toUpperCase().startsWith(`${code}-`)
      ))
      .map((grave) => {
        const match = String(grave.number || '').trim().toUpperCase().match(new RegExp(`^${code.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}-(\\d+)$`));
        return match ? Number(match[1]) || 0 : 0;
      });
    const lastNumber = existingNumbers.reduce((max, number) => Math.max(max, number), 0);
    if ((existingBlock || lastNumber > 0) && !window.confirm(`Nama Blok ${code} sudah dipakai. Lanjutkan dan nomor baru diteruskan mulai dari ${code}-${lastNumber + 1}?`)) {
      return;
    }
    const block = {
      id: existingBlock?.id || blockId,
      code,
      name: `Blok ${code}`,
      rows: 0,
      cols: 0,
      source: 'peta_makam',
    };
    const graves = selectedPlots.map((grave, index) => ({
      ...grave,
      id: grave.id || grave.mapPlotId,
      blockId: existingBlock?.id || blockId,
      number: `${code}-${lastNumber + index + 1}`,
      status: grave.status || 'tersedia',
      mapPlotId: grave.mapPlotId,
      mapX: grave.mapX,
      mapY: grave.mapY,
      mapWidth: grave.mapWidth,
      mapHeight: grave.mapHeight,
    }));
    onSaveMapPlots?.({ block, graves });
    setSelectedPlotIds(new Set());
  }

  function removeMapBlock() {
    if (readOnly) return;
    const targets = mapGraves.filter((grave) => selectedPlotIds.has(grave.mapPlotId) && (grave.blockId || grave.number));
    if (!targets.length) return;
    const usedCount = targets.filter((grave) => grave.status === 'terpakai').length;
    if (usedCount > 0) {
      alert('Ada petak yang sudah terpakai. Untuk sementara cabut blok hanya untuk petak yang belum terpakai.');
      return;
    }
    const graves = targets.map((grave) => ({
      ...grave,
      blockId: '',
      number: '',
      status: 'tersedia',
      occupantType: '',
      memberId: '',
      burialRecordId: '',
      deceasedName: '',
      burialDate: '',
      deathDate: '',
      heirName: '',
      heirPhone: '',
      responsibleMemberId: '',
      maintenanceRequired: false,
      needsVerification: false,
      notes: '',
    }));
    onSaveMapPlots?.({ block: null, graves });
    setSelectedPlotIds(new Set());
  }

  const selectedBurialRecord = selectedGrave
    ? state.burialRecords?.find((record) => (
        record.graveId === selectedGrave.id
        || record.id === selectedGrave.burialRecordId
      ))
    : null;
  const selectedBurialMember = selectedBurialRecord?.memberId || selectedGrave?.memberId
    ? state.members.find((member) => member.id === (selectedBurialRecord?.memberId || selectedGrave?.memberId))
    : null;
  const selectedBlock = selectedGrave?.blockId
    ? state.blocks.find((block) => block.id === selectedGrave.blockId)
    : null;
  return (
    <section className={`map-layout${readOnly ? ' is-read-only' : ''}`}>
      <div className="cemetery-map-page">
        <div className="cemetery-map-toolbar">
          <button type="button" onClick={() => zoomMap((value) => value / 1.25)}>-</button>
          <button type="button" onClick={() => zoomMap((value) => value * 1.25)}>+</button>
          <button type="button" onClick={() => zoomMap(1)}>Fit</button>
          <button type="button" onClick={() => setLabelsVisible((value) => !value)}>Label</button>
          {!readOnly && (
            <>
              <button type="button" className={blockEditMode ? 'is-active' : ''} onClick={() => { setBlockEditMode((value) => !value); setSelectedPlotIds(new Set()); }}>Edit Blok</button>
              <input value={blockCode} onChange={(event) => setBlockCode(event.target.value)} aria-label="Kode blok" />
              <button type="button" className="primary-button" disabled={!selectedPlotIds.size} onClick={makeMapBlock}>Jadikan Blok</button>
              <button type="button" disabled={!selectedPlotIds.size || !blockEditMode} onClick={removeMapBlock}>Cabut Blok</button>
              <button type="button" disabled={!selectedPlotIds.size} onClick={() => setSelectedPlotIds(new Set())}>Bersihkan</button>
            </>
          )}
        </div>
        <div className="cemetery-map-stage-wrap">
          <div
            className={`cemetery-map-stage${isMapDragging ? ' is-dragging' : ''}`}
            ref={mapStageRef}
            onPointerDown={startMapPointer}
            onPointerMove={moveMapPointer}
            onPointerUp={endMapPointer}
            onPointerCancel={endMapPointer}
            onPointerLeave={endMapPointer}
            onTouchStart={startMapTouch}
            onTouchMove={moveMapTouch}
            onTouchEnd={endMapTouch}
            onTouchCancel={endMapTouch}
          >
            <div
              className="cemetery-map-canvas-shell"
              style={{
                width: `${CEMETERY_MAP_CANVAS_WIDTH * mapScale}px`,
                height: `${CEMETERY_MAP_CANVAS_HEIGHT * mapScale}px`,
              }}
            >
              <div className="cemetery-map-canvas" style={{ transform: `scale(${mapScale})` }}>
                <svg viewBox={CEMETERY_VIEWBOX} role="img" aria-label="Peta makam Bangkingan">
                <defs>
                  <clipPath id="sinomanCemeteryClip">
                    <polygon points={CEMETERY_SITE_POLYGON.map((point) => point.join(',')).join(' ')} />
                  </clipPath>
                </defs>
                <image className="cemetery-map-bg" href="/peta-makam-page-1.png" x="0" y="0" width="62" height="38" preserveAspectRatio="none" />
                <polygon className="cemetery-map-site" points={CEMETERY_SITE_POLYGON.map((point) => point.join(',')).join(' ')} />
                <g clipPath="url(#sinomanCemeteryClip)">
                  {mapGraves.map((grave) => {
                    const classNames = [
                      'cemetery-map-plot',
                      grave.blockId || grave.number ? 'is-blocked' : '',
                      grave.status === 'terpakai' ? 'is-used' : '',
                      grave.needsVerification ? 'is-verification' : '',
                      selectedPlotIds.has(grave.mapPlotId) ? 'is-selected' : '',
                    ].filter(Boolean).join(' ');
                    const cx = grave.mapX + grave.mapWidth / 2;
                    const cy = grave.mapY + grave.mapHeight / 2;
                    return (
                      <g key={grave.mapPlotId}>
                        <rect
                          className={classNames}
                          x={grave.mapX}
                          y={grave.mapY}
                          width={grave.mapWidth}
                          height={grave.mapHeight}
                          rx="0.06"
                          onClick={() => toggleMapPlot(grave)}
                        />
                        {labelsVisible && grave.number && mapScale > 1.4 && (
                          <text className="cemetery-map-label" x={cx} y={cy} transform={`rotate(90 ${cx} ${cy})`}>{grave.number}</text>
                        )}
                      </g>
                    );
                  })}
                </g>
                <polygon className="cemetery-map-road" points={makeCorridorPolygon(CEMETERY_ROAD_CENTERLINE, 1 / Math.sqrt(CEMETERY_TOTAL_AREA_M2 / polygonArea(CEMETERY_SITE_POLYGON))).map((point) => point.join(',')).join(' ')} />
                <polygon className="cemetery-map-border" points={CEMETERY_SITE_POLYGON.map((point) => point.join(',')).join(' ')} />
                </svg>
              </div>
            </div>
          </div>
          <div className="cemetery-map-overlay-controls" aria-label="Kontrol navigasi peta makam">
            <div className="cemetery-map-zoom-controls">
              <button type="button" aria-label="Perbesar peta" onClick={() => zoomMap((value) => value * 1.25)}>+</button>
              <button type="button" aria-label="Perkecil peta" onClick={() => zoomMap((value) => value / 1.25)}>-</button>
              <button type="button" aria-label="Reset tampilan peta" onClick={resetMapView}>FIT</button>
            </div>
            <div className="cemetery-map-pan-controls" aria-label="Geser peta">
              <span />
              <button type="button" aria-label="Geser peta ke atas" onClick={() => panMap(0, -1)}>^</button>
              <span />
              <button type="button" aria-label="Geser peta ke kiri" onClick={() => panMap(-1, 0)}>&lt;</button>
              <button type="button" aria-label="Reset tampilan peta" onClick={resetMapView}>o</button>
              <button type="button" aria-label="Geser peta ke kanan" onClick={() => panMap(1, 0)}>&gt;</button>
              <span />
              <button type="button" aria-label="Geser peta ke bawah" onClick={() => panMap(0, 1)}>v</button>
              <span />
            </div>
          </div>
          <div className="cemetery-map-scroll-controls" aria-label="Kontrol scroll peta">
            <button type="button" aria-label="Geser peta ke atas" onClick={() => scrollMapVertical(-1)}>↑</button>
            <button type="button" aria-label="Geser peta ke bawah" onClick={() => scrollMapVertical(1)}>↓</button>
          </div>
        </div>
      </div>
      {!readOnly && selectedGrave && (
        <div className="field-modal-backdrop">
          <form className="field-modal" onSubmit={submitBurial}>
            <div className="panel-heading compact field-modal-heading">
              <div>
                <h2>Isi Data Makam</h2>
                <span>{selectedGrave.number}</span>
              </div>
              <button type="button" className="small-button ghost" onClick={() => setSelectedGrave(null)}>Tutup</button>
            </div>
            <div className="field-modal-body">
              {selectedGrave.needsVerification && (
                <div className="field-form-section">
                  <strong className="section-label">Verifikasi Lokasi Makam</strong>
                  <Field label="Pindahkan ke Makam Benar">
                    <GravePicker
                      blocks={state.blocks}
                      graves={verificationTargetGraves}
                      value={burialForm.targetGraveId}
                      onChange={(graveId) => updateBurial('targetGraveId', graveId)}
                      blockValue={verificationBlockFilter}
                      onBlockChange={setVerificationBlockFilter}
                    />
                  </Field>
                </div>
              )}
              <div className="field-form-section">
                <strong className="section-label">Data Penghuni</strong>
                <Field label="Jenis Penghuni">
                  <FilterDropdown label="Jenis penghuni" value={burialForm.occupantType} options={occupantTypeOptions} onChange={(occupantType) => updateBurial('occupantType', occupantType)} />
                </Field>
                {burialForm.occupantType === 'anggota' && (
                  <Field label="Anggota">
                    <div className="member-lookup">
                      <input
                        value={memberQuery}
                        onChange={(e) => {
                          setMemberQuery(e.target.value);
                          updateBurial('memberId', '');
                        }}
                        placeholder="Cari nama atau nomor anggota"
                      />
                      <div className="member-lookup-results">
                        {memberResults.map((member) => (
                          <button
                            key={member.id}
                            type="button"
                            className={burialForm.memberId === member.id ? 'selected' : ''}
                            onClick={() => selectBurialMember(member)}
                          >
                            <strong>{member.number} - {member.name}</strong>
                            <span>{formatAddress(member.ktpAddress) || member.address || '-'}</span>
                          </button>
                        ))}
                        {memberResults.length === 0 && <div className="empty-state compact">Anggota tidak ditemukan.</div>}
                      </div>
                    </div>
                  </Field>
                )}
                <Field label="Nama di Makam"><input value={burialForm.deceasedName} onChange={(e) => updateBurial('deceasedName', e.target.value)} placeholder="Nama sesuai nisan" /></Field>
                <Field label="Tanggal Dimakamkan"><input type="date" value={burialForm.burialDate} onChange={(e) => updateBurial('burialDate', e.target.value)} /></Field>
              </div>
              <div className="field-form-section">
                <strong className="section-label">Penanggung Jawab</strong>
                <Field label="PJ Anggota Sinoman">
                  <FilterDropdown
                    label="PJ anggota Sinoman"
                    value={burialForm.responsibleMemberId}
                    options={responsibleMemberOptions}
                    onChange={(memberId) => updateBurial('responsibleMemberId', memberId)}
                    searchable
                    searchPlaceholder="Cari nama, nomor, HP, atau alamat..."
                  />
                </Field>
                <Field label="Penanggung Jawab"><input value={burialForm.responsibleName} onChange={(e) => updateBurial('responsibleName', e.target.value)} placeholder="Nama ahli waris/keluarga" /></Field>
                <Field label="HP Penanggung Jawab"><input value={burialForm.responsiblePhone} onChange={(e) => updateBurial('responsiblePhone', e.target.value)} placeholder="Nomor HP jika ada" /></Field>
                <Field label="Alamat Penanggung Jawab"><input value={burialForm.responsibleAddress} onChange={(e) => updateBurial('responsibleAddress', e.target.value)} placeholder="Alamat jika diketahui" /></Field>
              </div>
              <div className="field-form-section">
                <strong className="section-label">Iuran & Catatan</strong>
                <label className="check-row">
                  <input type="checkbox" checked={burialForm.maintenanceRequired} onChange={(e) => updateBurial('maintenanceRequired', e.target.checked)} />
                  Wajib iuran pemeliharaan
                </label>
                <Field label="Catatan"><input value={burialForm.notes} onChange={(e) => updateBurial('notes', e.target.value)} placeholder="Contoh: berdasarkan tulisan nisan" /></Field>
              </div>
            </div>
            <div className="field-modal-actions">
              <button type="submit" className="primary-button">Simpan Data Makam</button>
            </div>
          </form>
        </div>
      )}
      {readOnly && selectedGrave && (
        <div className="field-modal-backdrop">
          <div className="field-modal">
            <div className="panel-heading compact field-modal-heading">
              <div>
                <h2>Detail Makam</h2>
                <span>{selectedGrave.number || selectedGrave.mapPlotId || '-'}</span>
              </div>
              <button type="button" className="small-button ghost" onClick={() => setSelectedGrave(null)}>Tutup</button>
            </div>
            <div className="field-modal-body">
              <div className="field-form-section">
                <strong className="section-label">Makam</strong>
                <div className="public-member-detail">
                  <div><span>Blok</span><strong>{selectedBlock?.name || selectedBlock?.code || selectedGrave.blockId || '-'}</strong></div>
                  <div><span>Nomor Makam</span><strong>{selectedGrave.number || '-'}</strong></div>
                </div>
              </div>
              <div className="field-form-section">
                <strong className="section-label">Penghuni</strong>
                <div className="public-member-detail">
                  <div><span>Nama di Makam</span><strong>{formatDeceasedName(selectedBurialRecord?.deceasedName || selectedGrave.deceasedName || selectedBurialMember?.name || '')}</strong></div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

export function ReportPage({ state, currentUser, onArchive }) {
  const [selectedPeriod, setSelectedPeriod] = useState(() => today().slice(0, 7));
  const [reportKind, setReportKind] = useState('kas');
  const [reportMode, setReportMode] = useState('summary');
  const [selectedRt, setSelectedRt] = useState(() => normalizeRtList(state.settings.rtList || [])[0] || '01');
  const [archiving, setArchiving] = useState(false);

  const uniquePeriods = useMemo(() => {
    const months = new Set();
    months.add(today().slice(0, 7));
    state.transactions.forEach((t) => {
      if (t.date) months.add(t.date.slice(0, 7));
    });
    (state.dues || []).forEach((due) => {
      if (due.type === 'bulanan' && due.period) months.add(String(due.period).slice(0, 7));
    });
    return Array.from(months).sort().reverse();
  }, [state.transactions, state.dues]);

  const beginningBalance = useMemo(() => {
    const startDate = `${selectedPeriod}-01`;
    const endDate = `${selectedPeriod}-31`;
    const openingBalance = state.transactions
      .filter((t) => isOpeningBalanceTransaction(t) && t.date <= endDate)
      .reduce((sum, t) => sum + (t.type === 'out' ? -Number(t.amount || 0) : Number(t.amount || 0)), 0);
    const priorOperationalBalance = state.transactions
      .filter((t) => !isOpeningBalanceTransaction(t) && t.date < startDate)
      .reduce((sum, t) => sum + (t.type === 'in' ? Number(t.amount) : -Number(t.amount)), 0);
    return openingBalance + priorOperationalBalance;
  }, [state.transactions, selectedPeriod]);

  const periodTransactions = useMemo(() => {
    return state.transactions.filter((t) => t.date && t.date.slice(0, 7) === selectedPeriod && !isOpeningBalanceTransaction(t));
  }, [state.transactions, selectedPeriod]);

  const inflows = useMemo(() => periodTransactions.filter((t) => t.type === 'in'), [periodTransactions]);
  const outflows = useMemo(() => periodTransactions.filter((t) => t.type === 'out'), [periodTransactions]);

  const totalInflow = useMemo(() => inflows.reduce((sum, t) => sum + Number(t.amount), 0), [inflows]);
  const totalOutflow = useMemo(() => outflows.reduce((sum, t) => sum + Number(t.amount), 0), [outflows]);
  const endingBalance = beginningBalance + totalInflow - totalOutflow;
  const categorySummary = useMemo(() => {
    const rowsByCategory = new Map();
    periodTransactions.forEach((transaction) => {
      const category = transaction.category || 'Lain-lain';
      const row = rowsByCategory.get(category) || { category, count: 0, inflow: 0, outflow: 0 };
      const amount = Number(transaction.amount || 0);
      row.count += 1;
      if (transaction.type === 'out') {
        row.outflow += amount;
      } else {
        row.inflow += amount;
      }
      rowsByCategory.set(category, row);
    });
    return Array.from(rowsByCategory.values())
      .map((row) => ({ ...row, balance: row.inflow - row.outflow }))
      .sort((a, b) => Math.abs(b.balance) - Math.abs(a.balance) || a.category.localeCompare(b.category));
  }, [periodTransactions]);

  const [year, month] = selectedPeriod.split('-');
  const indonesianMonths = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
  const formattedPeriod = `${indonesianMonths[parseInt(month, 10) - 1]} ${year}`;
  const periodOptions = uniquePeriods.map((period) => {
    const [periodYear, periodMonth] = period.split('-');
    return { value: period, label: `${indonesianMonths[parseInt(periodMonth, 10) - 1]} ${periodYear}` };
  });
  const rtOptions = normalizeRtList(state.settings.rtList || []).map((rt) => ({ value: rt, label: `RT ${rt}` }));
  const rtRecap = useMemo(() => {
    const rt = selectedRt || rtOptions[0]?.value || '01';
    const monthlyStartPeriod = String(state.settings.monthlyDuesStartPeriod || today().slice(0, 7)).slice(0, 7);
    const monthIsClosed = selectedPeriod < today().slice(0, 7);
    const eligibleForArrears = selectedPeriod >= monthlyStartPeriod && monthIsClosed;
    const members = (state.members || [])
      .filter((member) => member.verificationStatus !== 'rejected')
      .filter((member) => normalizeRt(member.ktpAddress?.rt || member.domicileAddress?.rt) === rt)
      .sort((a, b) => String(a.number || '').localeCompare(String(b.number || ''), 'id', { numeric: true }));
    const duesByMember = new Map();
    (state.dues || [])
      .filter((due) => due.type === 'bulanan' && String(due.period || '').slice(0, 7) === selectedPeriod)
      .forEach((due) => {
        const existing = duesByMember.get(due.memberId) || { amount: 0, rows: [] };
        existing.amount += Number(due.amount || 0);
        existing.rows.push(due);
        duesByMember.set(due.memberId, existing);
      });
    const rows = members.map((member) => {
      const payment = duesByMember.get(member.id);
      const isRequired = member.status === 'aktif' && member.wajibIuran !== false;
      return {
        member,
        number: member.number || '-',
        name: displayMemberName(member),
        status: member.status || '-',
        isRequired,
        isPaid: Boolean(payment),
        amount: payment?.amount || 0,
        phone: member.phone || '-',
        address: member.ktpAddress?.line || member.domicileAddress?.line || '-',
      };
    });
    const requiredRows = rows.filter((row) => row.isRequired);
    const paidRows = rows.filter((row) => row.isPaid);
    const unpaidRequiredRows = eligibleForArrears ? requiredRows.filter((row) => !row.isPaid) : [];
    const passivePaidRows = rows.filter((row) => row.status === 'pasif' && row.isPaid);
    const incompleteRows = rows.filter((row) => (
      !row.member.name || !row.member.number || !row.member.ktpAddress?.rt || !row.member.ktpAddress?.line
    ));
    return {
      rt,
      monthlyStartPeriod,
      eligibleForArrears,
      rows,
      passivePaidRows,
      unpaidRequiredRows,
      incompleteRows,
      summary: {
        total: rows.length,
        active: rows.filter((row) => row.status === 'aktif').length,
        passive: rows.filter((row) => row.status === 'pasif').length,
        deceased: rows.filter((row) => row.status === 'meninggal').length,
        required: requiredRows.length,
        paid: paidRows.length,
        unpaidRequired: unpaidRequiredRows.length,
        totalPaid: paidRows.reduce((sum, row) => sum + row.amount, 0),
      },
    };
  }, [state.members, state.dues, state.settings.monthlyDuesStartPeriod, selectedRt, selectedPeriod, rtOptions]);

  const buildReportPdf = async () => {
    const logoImage = await loadPdfLogoImage('/logo-sinoman.png');
    const blob = reportKind === 'rt'
        ? createRtRecapPdf({
          organizationName: state.settings.nama,
          ketuaName: state.settings.ketuaName,
          bendaharaName: state.settings.bendaharaName,
          logoImage,
          formattedPeriod,
          selectedPeriod,
          reportMode,
          rtRecap,
        })
        : createReportPdf({
          organizationName: state.settings.nama,
          ketuaName: state.settings.ketuaName,
          bendaharaName: state.settings.bendaharaName,
          logoImage,
          formattedPeriod,
          reportMode,
          selectedPeriod,
          beginningBalance,
          totalInflow,
          totalOutflow,
          endingBalance,
          transactionCount: periodTransactions.length,
          categorySummary,
          inflows,
          outflows,
        });
    const modeLabel = reportMode === 'summary' ? 'Ringkasan' : 'Rinci';
    const filename = reportKind === 'rt'
      ? `rekap-rt-${rtRecap.rt}-${reportMode}-${selectedPeriod}.pdf`
      : `laporan-kas-${reportMode}-${selectedPeriod}.pdf`;
    const title = reportKind === 'rt'
      ? `Rekap RT ${rtRecap.rt} - ${formattedPeriod} - ${modeLabel}`
      : `Laporan Kas Bulanan - ${formattedPeriod} - ${modeLabel}`;
    const reportArchiveKey = [
      'generated-report',
      reportKind,
      selectedPeriod,
      reportMode,
      reportKind === 'rt' ? rtRecap.rt : '',
    ].join('|');
    return { blob, filename, title, reportArchiveKey };
  };

  const downloadReportPdf = async () => {
    try {
      const { blob, filename } = await buildReportPdf();
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = filename;
      link.rel = 'noopener';
      link.style.display = 'none';
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 3000);
    } catch (error) {
      console.error('Gagal membuat PDF laporan:', error);
      alert('PDF laporan belum bisa dibuat. Coba ulangi dari browser lain.');
    }
  };

  const archiveReportPdf = async () => {
    if (!onArchive || archiving) return;
    const reportArchiveKey = [
      'generated-report',
      reportKind,
      selectedPeriod,
      reportMode,
      reportKind === 'rt' ? rtRecap.rt : '',
    ].join('|');
    const existingVersions = (state.archives || []).filter((item) => item.auditMetadata?.reportArchiveKey === reportArchiveKey);
    const revisionSuffix = existingVersions.length ? ` (Revisi ${existingVersions.length})` : '';
    const confirmationMessage = existingVersions.length
      ? `Laporan dengan periode dan mode ini sudah pernah diarsipkan. Simpan sebagai Revisi ${existingVersions.length} yang dapat dilihat semua role?`
      : 'Laporan ini akan disimpan permanen sebagai arsip publik dan dapat dilihat semua role. Lanjutkan?';
    if (!window.confirm(confirmationMessage)) return;

    setArchiving(true);
    try {
      const { blob, filename, title } = await buildReportPdf();
      if (blob.size > ARCHIVE_MAX_SIZE) {
        throw new Error('Ukuran PDF melebihi batas arsip 5 MB.');
      }
      const file = new File([blob], filename, { type: 'application/pdf' });
      const uploaded = await uploadArchiveFile(file, { folder: 'danawarga/sinoman/archives' });
      await onArchive({
        id: uid('arsip'),
        title: `${title}${revisionSuffix}`,
        category: 'Laporan',
        documentDate: today(),
        visibility: 'public',
        description: `Dibuat dari menu Laporan oleh ${currentUser?.name || 'Bendahara'}.`,
        file: uploaded,
        createdBy: currentUser?.id || '',
        createdByName: currentUser?.name || 'Bendahara',
        auditMetadata: {
          reportArchiveKey,
          reportKind,
          reportMode,
          reportPeriod: selectedPeriod,
          reportRt: reportKind === 'rt' ? rtRecap.rt : '',
          generatedFrom: 'laporan',
        },
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      });
    } catch (error) {
      console.error('Gagal menyimpan laporan sebagai arsip:', error);
      alert(error?.message || 'Laporan gagal dijadikan arsip. Coba ulangi.');
    } finally {
      setArchiving(false);
    }
  };

  return (
    <div className="panel report-panel-layout">
      <div className="report-period-selector">
        <div style={{ display: 'flex', gap: '12px', alignItems: 'center', flexWrap: 'wrap' }}>
          <label style={{ fontSize: '15px', fontWeight: '800', color: 'var(--text-main)' }}>Pilih Periode Laporan:</label>
          <div className="report-mode-toggle" aria-label="Jenis laporan">
            <button type="button" className={reportKind === 'kas' ? 'is-active' : ''} onClick={() => setReportKind('kas')}>Kas Bulanan</button>
            <button type="button" className={reportKind === 'rt' ? 'is-active' : ''} onClick={() => setReportKind('rt')}>Rekap RT</button>
          </div>
          <div style={{ width: '220px' }}>
            <FilterDropdown label="Pilih periode laporan" value={selectedPeriod} options={periodOptions} onChange={setSelectedPeriod} />
          </div>
          {reportKind === 'rt' && (
            <div style={{ width: '120px' }}>
              <FilterDropdown label="Pilih RT" value={rtRecap.rt} options={rtOptions} onChange={setSelectedRt} />
            </div>
          )}
          <div className="report-mode-toggle" aria-label="Mode laporan">
            <button type="button" className={reportMode === 'summary' ? 'is-active' : ''} onClick={() => setReportMode('summary')}>Ringkasan</button>
            <button type="button" className={reportMode === 'detail' ? 'is-active' : ''} onClick={() => setReportMode('detail')}>Rinci</button>
          </div>
        </div>
        <div className="report-actions">
          <button className="small-button ghost" onClick={downloadReportPdf} disabled={archiving}>
            Download
          </button>
          {onArchive && (
            <button className="primary-button small" onClick={archiveReportPdf} disabled={archiving}>
              {archiving ? 'Menyimpan...' : 'Arsipkan'}
            </button>
          )}
        </div>
      </div>

      <div style={{ textAlign: 'center', marginBottom: '32px' }} className="report-header-print-only">
        <h1 style={{ background: 'none', WebkitTextFillColor: 'initial', color: 'var(--text-main)', fontSize: '26px', fontWeight: '900', marginBottom: '8px' }}>
          {reportKind === 'rt' ? 'REKAP ANGGOTA DAN IURAN RT' : 'LAPORAN KAS BULANAN'}
        </h1>
        <h2 style={{ fontSize: '18px', color: 'var(--text-muted)', fontWeight: '700' }}>{state.settings.nama}</h2>
        <p style={{ fontSize: '14px', color: 'var(--text-muted)', marginTop: '4px' }}>Periode: {formattedPeriod}{reportKind === 'rt' ? ` | RT ${rtRecap.rt}` : ''}</p>
      </div>

      {reportKind === 'rt' ? (
        <>
          <div className="report-summary-cards">
            <div className="report-summary-card"><span>Total Anggota</span><strong>{rtRecap.summary.total}</strong></div>
            <div className="report-summary-card success"><span>Aktif</span><strong>{rtRecap.summary.active}</strong></div>
            <div className="report-summary-card"><span>Pasif</span><strong>{rtRecap.summary.passive}</strong></div>
            <div className="report-summary-card danger"><span>Meninggal</span><strong>{rtRecap.summary.deceased}</strong></div>
            <div className="report-summary-card accent"><span>Total Iuran Periode</span><strong>{uang(rtRecap.summary.totalPaid)}</strong></div>
          </div>
          <div className="report-tables-container">
            {reportMode === 'summary' ? (
              <>
                <div className="report-section">
                  <div className="report-section-title"><span>Ringkasan RT {rtRecap.rt}</span><span>{formattedPeriod}</span></div>
                  <table className="report-table">
                    <tbody>
                      <tr><td>Wajib iuran aktif</td><td style={{ textAlign: 'right', fontWeight: '800' }}>{rtRecap.summary.required}</td></tr>
                      <tr><td>Sudah bayar periode ini</td><td style={{ textAlign: 'right', fontWeight: '800' }}>{rtRecap.summary.paid}</td></tr>
                      <tr><td>Aktif belum bayar bulan penuh</td><td style={{ textAlign: 'right', fontWeight: '800' }}>{rtRecap.eligibleForArrears ? rtRecap.summary.unpaidRequired : 'Belum dihitung'}</td></tr>
                      <tr><td>Pasif tapi bayar periode ini</td><td style={{ textAlign: 'right', fontWeight: '800' }}>{rtRecap.passivePaidRows.length}</td></tr>
                    </tbody>
                  </table>
                </div>
                <div className="report-section">
                  <div className="report-section-title"><span>Pasif Tapi Bayar</span><span>{rtRecap.passivePaidRows.length} item</span></div>
                  {rtRecap.passivePaidRows.length ? rtRecap.passivePaidRows.slice(0, 10).map((row) => (
                    <div className="compact-list-card" key={`passive-${row.member.id}`}>
                      <strong>{row.number} - {row.name}</strong>
                      <span>{selectedPeriod} | {uang(row.amount)}</span>
                    </div>
                  )) : <div className="empty-state compact">Belum ada anggota pasif yang bayar periode ini.</div>}
                </div>
              </>
            ) : (
              <div className="report-section">
                <div className="report-section-title"><span>Rincian Anggota RT {rtRecap.rt}</span><span>{rtRecap.rows.length} anggota</span></div>
                <div style={{ overflowX: 'auto' }}>
                  <table className="report-table">
                    <thead><tr><th>Nomor</th><th>Nama</th><th>Status</th><th>Bayar</th><th style={{ textAlign: 'right' }}>Nominal</th></tr></thead>
                    <tbody>
                      {rtRecap.rows.map((row) => (
                        <tr key={row.member.id}>
                          <td>{row.number}</td>
                          <td>{row.name}</td>
                          <td>{row.status}</td>
                          <td>{row.isPaid ? 'Sudah' : '-'}</td>
                          <td style={{ textAlign: 'right', fontWeight: '800' }}>{row.amount ? uang(row.amount) : '-'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        </>
      ) : (
      <>
      <div className="report-summary-cards">
        <div className="report-summary-card">
          <span>Saldo Awal</span>
          <strong>{uang(beginningBalance)}</strong>
        </div>
        <div className="report-summary-card success">
          <span>Total Kas Masuk</span>
          <strong>+{uang(totalInflow)}</strong>
        </div>
        <div className="report-summary-card danger">
          <span>Total Kas Keluar</span>
          <strong>-{uang(totalOutflow)}</strong>
        </div>
        <div className="report-summary-card accent">
          <span>Saldo Akhir</span>
          <strong>{uang(endingBalance)}</strong>
        </div>
        <div className="report-summary-card">
          <span>Jumlah Transaksi</span>
          <strong>{periodTransactions.length}</strong>
        </div>
      </div>

      <div className="report-tables-container">
        {reportMode === 'summary' && (
          <div className="report-section">
            <div className="report-section-title">
              <span>Ringkasan per Kategori</span>
              <span style={{ fontSize: '15px', color: 'var(--text-muted)' }}>{categorySummary.length} kategori</span>
            </div>
            {categorySummary.length > 0 ? (
              <div style={{ overflowX: 'auto' }}>
                <table className="report-table">
                  <thead>
                    <tr>
                      <th>Kategori</th>
                      <th style={{ textAlign: 'right' }}>Jumlah Transaksi</th>
                      <th style={{ textAlign: 'right' }}>Kas Masuk</th>
                      <th style={{ textAlign: 'right' }}>Kas Keluar</th>
                      <th style={{ textAlign: 'right' }}>Saldo Kategori</th>
                    </tr>
                  </thead>
                  <tbody>
                    {categorySummary.map((row) => (
                      <tr key={row.category}>
                        <td><span className="type-pill in" style={{ padding: '4px 10px', fontSize: '11px' }}>{row.category}</span></td>
                        <td style={{ textAlign: 'right', fontWeight: '800' }}>{row.count}</td>
                        <td style={{ textAlign: 'right', fontWeight: '700', color: 'var(--success)' }}>{uang(row.inflow)}</td>
                        <td style={{ textAlign: 'right', fontWeight: '700', color: 'var(--danger)' }}>{uang(row.outflow)}</td>
                        <td style={{ textAlign: 'right', fontWeight: '900', color: row.balance < 0 ? 'var(--danger)' : 'var(--success)' }}>{uang(row.balance)}</td>
                      </tr>
                    ))}
                    <tr className="report-total-row">
                      <td>TOTAL PERIODE</td>
                      <td style={{ textAlign: 'right' }}>{periodTransactions.length}</td>
                      <td style={{ textAlign: 'right', color: 'var(--success)' }}>{uang(totalInflow)}</td>
                      <td style={{ textAlign: 'right', color: 'var(--danger)' }}>{uang(totalOutflow)}</td>
                      <td style={{ textAlign: 'right' }}>{uang(totalInflow - totalOutflow)}</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="empty-state" style={{ padding: '24px' }}>Tidak ada transaksi di periode ini.</div>
            )}
          </div>
        )}

        {reportMode === 'detail' && (
          <>
          <div className="report-section">
          <div className="report-section-title">
            <span>📥 Rincian Penerimaan (Uang Masuk)</span>
            <span style={{ fontSize: '15px', color: 'var(--success)' }}>{uang(totalInflow)}</span>
          </div>
          {inflows.length > 0 ? (
            <div style={{ overflowX: 'auto' }}>
              <table className="report-table">
                <thead>
                  <tr>
                    <th>Tanggal</th>
                    <th>Kategori</th>
                    <th>Uraian Transaksi</th>
                    <th>Penerima</th>
                    <th style={{ textAlign: 'right' }}>Nominal</th>
                  </tr>
                </thead>
                <tbody>
                  {inflows.map((t) => (
                    <tr key={t.id}>
                      <td>{t.date}</td>
                      <td><span className="type-pill in" style={{ padding: '4px 10px', fontSize: '11px' }}>{t.category}</span></td>
                      <td>{t.description}</td>
                      <td>{t.officer}</td>
                      <td style={{ textAlign: 'right', fontWeight: '700', color: 'var(--success)' }}>{uang(t.amount)}</td>
                    </tr>
                  ))}
                  <tr className="report-total-row">
                    <td colSpan="4">TOTAL PENERIMAAN</td>
                    <td style={{ textAlign: 'right', color: 'var(--success)' }}>{uang(totalInflow)}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          ) : (
            <div className="empty-state" style={{ padding: '24px' }}>Tidak ada transaksi masuk di periode ini.</div>
          )}
        </div>

        <div className="report-section">
          <div className="report-section-title">
            <span>📤 Rincian Pengeluaran (Uang Keluar)</span>
            <span style={{ fontSize: '15px', color: 'var(--danger)' }}>{uang(totalOutflow)}</span>
          </div>
          {outflows.length > 0 ? (
            <div style={{ overflowX: 'auto' }}>
              <table className="report-table">
                <thead>
                  <tr>
                    <th>Tanggal</th>
                    <th>Kategori</th>
                    <th>Uraian Transaksi</th>
                    <th>Pengurus</th>
                    <th style={{ textAlign: 'right' }}>Nominal</th>
                  </tr>
                </thead>
                <tbody>
                  {outflows.map((t) => (
                    <tr key={t.id}>
                      <td>{t.date}</td>
                      <td><span className="type-pill out" style={{ padding: '4px 10px', fontSize: '11px' }}>{t.category}</span></td>
                      <td>{t.description}</td>
                      <td>{t.officer}</td>
                      <td style={{ textAlign: 'right', fontWeight: '700', color: 'var(--danger)' }}>{uang(t.amount)}</td>
                    </tr>
                  ))}
                  <tr className="report-total-row">
                    <td colSpan="4">TOTAL PENGELUARAN</td>
                    <td style={{ textAlign: 'right', color: 'var(--danger)' }}>{uang(totalOutflow)}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          ) : (
            <div className="empty-state" style={{ padding: '24px' }}>Tidak ada transaksi keluar di periode ini.</div>
          )}
        </div>
          </>
        )}
      </div>
      </>
      )}
    </div>
  );
}

function LahanForm({ state, onSavePayment }) {
  const unpaidPurchases = useMemo(() => (
    state.purchases
      .map((purchase) => {
        const member = state.members.find((item) => item.id === purchase.memberId);
        const total = Number(purchase.total) || 0;
        const paid = Number(purchase.paid) || 0;
        const sisa = Math.max(0, total - paid);
        return { purchase, member, sisa };
      })
      .filter((item) => item.member && item.purchase.paymentMode !== 'historical_paid' && item.sisa > 0)
  ), [state.members, state.purchases]);
  const unpaidPurchaseMemberIds = unpaidPurchases.map(({ member }) => member.id).join('|');
  const [form, setForm] = useState({ date: today(), memberId: unpaidPurchases[0]?.member.id || '', amount: '', notes: 'Pembayaran perdana', officer: 'Bendahara' });

  const selectedMember = state.members.find(m => m.id === form.memberId);
  const selectedPurchase = state.purchases.find(p => p.memberId === form.memberId);
  const total = selectedPurchase ? Number(selectedPurchase.total) || 0 : 0;
  const paid = selectedPurchase ? Number(selectedPurchase.paid) || 0 : 0;
  const sisa = Math.max(0, total - paid);
  const paymentCount = selectedMember ? state.transactions.filter(t => t.category === 'Pembelian Lahan Makam' && t.description.includes(selectedMember.number)).length : 0;
  const nextPayment = paymentCount + 1;
  const memberOptions = unpaidPurchases.length
    ? unpaidPurchases.map(({ member, sisa }) => ({ value: member.id, label: `${member.number} - ${member.name} | Sisa ${uang(sisa)}` }))
    : [{ value: '', label: 'Tidak ada tagihan lahan belum lunas', disabled: true }];

  useEffect(() => {
    if (unpaidPurchases.some(({ member }) => member.id === form.memberId)) return;
    const nextMemberId = unpaidPurchases[0]?.member.id || '';
    if (nextMemberId === form.memberId && form.amount === '') return;
    setForm((current) => (
      current.memberId === nextMemberId && current.amount === ''
        ? current
        : { ...current, memberId: nextMemberId, amount: '' }
    ));
  }, [form.memberId, form.amount, unpaidPurchaseMemberIds]);

  // Initialize notes once when component mounts or memberId changes if it hasn't been manually heavily edited
  useEffect(() => {
    const nextNotes = sisa === 0 && total > 0 ? 'Pelunasan sisa' : `Cicilan ke-${nextPayment}`;
    setForm((current) => current.notes === nextNotes ? current : ({ ...current, notes: nextNotes }));
  }, [form.memberId, nextPayment, sisa, total]);

  function updateAmount(value) {
    const rawAmount = Number(value);
    const cappedAmount = selectedPurchase && sisa > 0 && rawAmount > sisa ? sisa : rawAmount;
    const nextAmount = value === '' ? '' : String(Math.max(0, cappedAmount || 0));
    const isFullPayment = selectedPurchase && sisa > 0 && Number(nextAmount) === sisa;
    setForm((current) => ({
      ...current,
      amount: nextAmount,
      notes: isFullPayment ? 'Lunas' : (current.notes === 'Lunas' ? `Cicilan ke-${nextPayment}` : current.notes),
    }));
  }

  function submit(e) {
    e.preventDefault();
    const amount = Number(form.amount);
    if (!unpaidPurchases.length) return alert('Tidak ada tagihan pembelian lahan yang belum lunas.');
    if (!selectedMember) return alert('Pilih anggota terlebih dahulu.');
    if (!selectedPurchase) return alert('Tagihan lahan anggota ini tidak ditemukan.');
    if (!amount || amount <= 0) return alert('Nominal harus lebih dari 0.');
    if (selectedPurchase && sisa <= 0) return alert('Tagihan lahan anggota ini sudah lunas.');
    if (selectedPurchase && amount > sisa) return alert(`Nominal melebihi sisa tagihan ${rupiah.format(sisa)}.`);

    onSavePayment({
      id: uid('kas'),
      date: form.date,
      type: 'in',
      category: 'Pembelian Lahan Makam',
      description: `${form.notes} - ${selectedMember.number} ${selectedMember.name}`,
      amount,
      officer: form.officer,
      receipt: true,
    }, selectedMember.id, amount);
    
    setForm(f => ({ ...f, amount: '' }));
  }

  return (
    <form className="entry-form" onSubmit={submit}>
      <Field label="Tanggal Masuk"><input type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} /></Field>
      <Field label="Pilih Anggota">
        <FilterDropdown
          label="Pilih anggota"
          value={form.memberId}
          options={memberOptions}
          onChange={(memberId) => setForm({ ...form, memberId })}
        />
      </Field>

      {selectedPurchase ? (
        <div className="info-item" style={{ display: 'grid', gap: '8px', background: '#f8fafc', padding: '16px', borderRadius: '8px', border: '1px solid var(--border)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
            <span style={{ fontSize: '13px', color: 'var(--text-muted)' }}>Total Harga Lahan:</span>
            <strong>{uang(total)}</strong>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
            <span style={{ fontSize: '13px', color: 'var(--text-muted)' }}>Sudah Dibayar:</span>
            <strong style={{ color: 'var(--success)' }}>{uang(paid)}</strong>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', borderTop: '1px dashed var(--border)', paddingTop: '8px', marginTop: '4px' }}>
            <span style={{ fontSize: '13px', color: 'var(--text-muted)' }}>Sisa Tagihan:</span>
            <strong style={{ color: 'var(--danger)' }}>{uang(sisa)}</strong>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', borderTop: '1px dashed var(--border)', paddingTop: '8px', marginTop: '4px' }}>
            <span style={{ fontSize: '13px', color: 'var(--text-muted)' }}>Pembayaran Ke:</span>
            <strong>{nextPayment}</strong>
          </div>
        </div>
      ) : (
        <div className="info-item" style={{ padding: '16px', textAlign: 'center', color: '#b45309', background: '#fffbeb', border: '1px solid #fde68a', borderRadius: '8px' }}>
          <strong>Belum ada riwayat nominal pembelian awal untuk anggota ini.</strong>
        </div>
      )}

      <Field label="Nominal Bayar"><input type="number" min="1" max={selectedPurchase ? sisa : undefined} value={form.amount} onChange={(e) => updateAmount(e.target.value)} disabled={!selectedPurchase || sisa <= 0} /></Field>
      <Field label="Keterangan"><input value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} placeholder={`Cth: Cicilan ke-${nextPayment}`} /></Field>
      <Field label="Pengurus Penerima"><input value={form.officer} onChange={(e) => setForm({ ...form, officer: e.target.value })} /></Field>
      <button type="submit" className="primary-button" disabled={!selectedPurchase || sisa <= 0}>Simpan Pembayaran Lahan</button>
    </form>
  );
}

function isOpeningBalanceTransaction(transaction) {
  return transaction?.category === 'Saldo Awal Kas';
}

function OpeningBalanceForm({ transactions, onSave }) {
  const existingOpening = transactions.find(isOpeningBalanceTransaction);
  const [form, setForm] = useState({
    date: existingOpening?.date || today(),
    amount: existingOpening?.amount ? String(existingOpening.amount) : '',
    description: existingOpening?.description || 'Saldo awal kas sebelum sistem',
    officer: existingOpening?.officer || 'Bendahara',
  });

  function submit(e) {
    e?.preventDefault();
    const amount = Number(form.amount);
    if (!amount || amount < 0) return alert('Nominal saldo awal harus diisi.');
    if (existingOpening) {
      const confirmed = window.confirm('Saldo awal kas sudah pernah dicatat. Mengubah saldo awal di tengah jalan dapat memengaruhi seluruh saldo dan laporan kas. Lanjutkan perubahan?');
      if (!confirmed) return;
    }
    onSave({
      id: existingOpening?.id || uid('kas'),
      date: form.date,
      type: 'in',
      category: 'Saldo Awal Kas',
      description: form.description.trim() || 'Saldo awal kas sebelum sistem',
      amount,
      officer: form.officer || 'Bendahara',
      receipt: false,
    });
  }

  return (
    <div className="entry-form">
      {existingOpening && (
        <div className="info-item" style={{ padding: '16px', color: '#0f766e', background: '#ecfdf5', border: '1px solid #a7f3d0', borderRadius: '8px' }}>
          <strong>Saldo awal sudah pernah dicatat. Menyimpan form ini akan memperbarui nominal saldo awal.</strong>
        </div>
      )}
      <Field label="Tanggal Saldo Awal"><input type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} /></Field>
      <Field label="Nominal Saldo Awal"><input type="number" min="0" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} /></Field>
      <Field label="Keterangan"><input value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></Field>
      <Field label="Pengurus Pencatat"><input value={form.officer} onChange={(e) => setForm({ ...form, officer: e.target.value })} /></Field>
      <button type="button" className="primary-button" onClick={submit}>Simpan Saldo Awal</button>
    </div>
  );
}

export function FinancePage({
  state,
  transactions,
  currentRole,
  currentUser,
  rtScope,
  onAddKas,
  onAddDue,
  onAddLahanPayment,
  onPayMaintenancePeriods,
  onPayUnverifiedMaintenance,
  onSubmitDuesCollection,
  onAcceptDuesCollection,
  onRejectDuesCollection,
  onOpenDanawargaImport,
  onSaveSettings,
}) {
  const [bendaharaView, setBendaharaView] = useState('home');
  const [mode, setMode] = useState('');
  const [inCategory, setInCategory] = useState('');
  const [form, setForm] = useState({ date: today(), category: '', description: '', amount: '', officer: 'Bendahara', memberId: '' });

  const inCategories = ['Donasi / Sumbangan', 'Bantuan Sosial', 'Dana Talangan', 'Lain-lain'];
  const outCategories = ['Operasional / Rapat', 'Alat Tulis Kantor (ATK)', 'Biaya Tukang / Perawatan Makam', 'Santunan Duka', 'Lain-lain'];
  const activeCategories = mode === 'in' ? inCategories : outCategories;
  const selectedCategory = form.category || activeCategories[0];
  const categoryOptions = activeCategories.map((category) => ({ value: category, label: category }));
  const bendaharaApprovalCount = (state.duesCollections || []).filter((batch) => batch.status === 'submitted').length;
  const bendaharaPendingCount = new Set((state.duesCollections || [])
    .filter((batch) => batch.status === 'draft' && (batch.items || []).length > 0)
    .map((batch) => batch.rt)
    .filter(Boolean)).size;

  function openBendaharaModule(view) {
    setBendaharaView(view);
    setInCategory('');
    if (view === 'cashIn') setMode('in');
    else if (view === 'cashOut') setMode('out');
    else setMode('');
  }

  function closeBendaharaModule() {
    if (currentRole === 'bendahara') setBendaharaView('home');
    setMode('');
    setInCategory('');
  }

  // Calculate deceased members who have not yet received their Santunan Duka payment
  const paidDeceasedIds = useMemo(() => {
    return state.transactions
      .filter((t) => t.category === 'Santunan Duka')
      .map((t) => {
        if (t.memberId) return t.memberId;
        // Fallback backward compatibility: check if description contains member number/name
        const match = state.members.find((m) => t.description.includes(m.number) || t.description.includes(m.name));
        return match ? match.id : null;
      })
      .filter(Boolean);
  }, [state.transactions, state.members]);

  const unpaidDeceased = useMemo(() => {
    return state.members.filter((m) => m.status === 'meninggal' && m.santunanEligible !== false && !paidDeceasedIds.includes(m.id));
  }, [state.members, paidDeceasedIds]);
  const deceasedOptions = [
    { value: '', label: 'Pilih anggota meninggal' },
    ...unpaidDeceased.map((member) => ({ value: member.id, label: `${member.number} - ${displayMemberName(member)}` })),
  ];

  // Handle auto-populating Santunan Duka fields when category is chosen
  useEffect(() => {
    if (mode === 'out' && form.category === 'Santunan Duka') {
      if (unpaidDeceased.length > 0 && !form.memberId) {
        const defaultMember = unpaidDeceased[0];
        setForm((current) => ({
          ...current,
          memberId: defaultMember.id,
          description: `Santunan Duka ${displayMemberName(defaultMember)} (${defaultMember.number})`,
        }));
      }
    } else {
      setForm((current) => {
        if (current.memberId) {
          const { memberId, ...rest } = current;
          return { ...rest, description: '' };
        }
        return current;
      });
    }
  }, [form.category, mode, unpaidDeceased]);

  function submit(e) {
    e.preventDefault();
    const amount = Number(form.amount);
    const finalCategory = form.category || (mode === 'in' ? inCategories[0] : outCategories[0]);

    if (mode === 'out' && finalCategory === 'Santunan Duka') {
      if (unpaidDeceased.length === 0) {
        return alert('Tidak ada data warga meninggal yang belum dibayar santunannya.');
      }
      if (!form.memberId) {
        return alert('Harap pilih anggota meninggal terlebih dahulu.');
      }
    }

    if (!form.description.trim()) return alert('Uraian singkat transaksi harus diisi.');
    if (!amount || amount <= 0) return alert('Nominal rupiah harus lebih dari 0.');
    const confirmed = window.confirm([
      'Pastikan data transaksi kas sudah benar sebelum disimpan.',
      '',
      `Jenis: ${mode === 'in' ? 'Kas Masuk' : 'Kas Keluar'}`,
      `Tanggal: ${form.date}`,
      `Kategori: ${finalCategory}`,
      `Uraian: ${form.description.trim()}`,
      `Nominal: ${rupiah.format(amount)}`,
      `Pengurus: ${form.officer || 'Bendahara'}`,
      '',
      'Simpan transaksi ini?',
    ].join('\n'));
    if (!confirmed) return;
    
    onAddKas({ ...form, type: mode, id: uid('kas'), amount, description: form.description.trim(), category: finalCategory, createdAt: new Date().toISOString() });
    
    setForm((current) => ({ ...current, category: '', description: '', amount: '', memberId: '' }));
    closeBendaharaModule();
  }

  if (currentRole === 'koordinator') {
    return (
      <section className="work-grid koordinator-kas-grid">
        <DuesCollectionPanel
          state={state}
          currentRole={currentRole}
          currentUser={currentUser}
          rtScope={rtScope}
          onSubmitBatch={onSubmitDuesCollection}
          onAcceptBatch={onAcceptDuesCollection}
          onRejectBatch={onRejectDuesCollection}
          onOpenDanawargaImport={onOpenDanawargaImport}
          onSaveSettings={onSaveSettings}
        />
      </section>
    );
  }

  return (
    <section className={`work-grid ${currentRole === 'bendahara' ? 'bendahara-kas-grid' : ''}`}>
      {currentRole === 'bendahara' && bendaharaView === 'home' && (
        <div className="panel dues-collection-panel">
          <div className="panel-heading compact">
            <h2>Buku Kas Bendahara</h2>
            <span className="status-pill warn">{bendaharaApprovalCount} menunggu</span>
          </div>
          <div className="coordinator-action-cards bendahara-action-cards">
            <button type="button" className="coordinator-action-card danawarga" onClick={() => openBendaharaModule('approval')}>
              <span>
                <strong>Approval Pembayaran</strong>
                <small>{bendaharaApprovalCount} menunggu | {bendaharaPendingCount} RT pending</small>
              </span>
              <b>&rarr;</b>
            </button>
            <button type="button" className="coordinator-action-card manual" onClick={() => openBendaharaModule('cashIn')}>
              <span>
                <strong>Catat Kas Masuk</strong>
                <small>Iuran, pemeliharaan, lahan, dan pemasukan lain</small>
              </span>
              <b>&rarr;</b>
            </button>
            <button type="button" className="coordinator-action-card cash" onClick={() => openBendaharaModule('cashOut')}>
              <span>
                <strong>Catat Kas Keluar</strong>
                <small>Operasional, santunan, dan pengeluaran lain</small>
              </span>
              <b>&rarr;</b>
            </button>
            <button type="button" className="coordinator-action-card ledger" onClick={() => openBendaharaModule('ledger')}>
              <span>
                <strong>Buku Besar</strong>
                <small>{transactions.length} riwayat mutasi kas</small>
              </span>
              <b>&rarr;</b>
            </button>
          </div>
        </div>
      )}

      {currentRole === 'bendahara' && bendaharaView === 'approval' && (
        <button type="button" className="small-button ghost coordinator-back-button" onClick={closeBendaharaModule}>
          Kembali
        </button>
      )}
      {['koordinator', 'bendahara'].includes(currentRole) && (currentRole !== 'bendahara' || bendaharaView === 'approval') && (
        <DuesCollectionPanel
          state={state}
          currentRole={currentRole}
          currentUser={currentUser}
          rtScope={rtScope}
          onSubmitBatch={onSubmitDuesCollection}
          onAcceptBatch={onAcceptDuesCollection}
          onRejectBatch={onRejectDuesCollection}
          onOpenDanawargaImport={onOpenDanawargaImport}
          onSaveSettings={onSaveSettings}
        />
      )}

      {(currentRole !== 'bendahara' || ['cashIn', 'cashOut'].includes(bendaharaView)) && (
      <div className="panel bendahara-module-panel">
        {!mode && (
          <>
            <h2>Pilih Jenis Transaksi</h2>
            <div className="quick-actions" style={{ marginTop: '24px' }}>
              <button onClick={() => setMode('in')} style={{ background: '#ecfdf5', color: 'var(--success)', borderColor: '#a7f3d0' }}>Catat Kas Masuk</button>
              <button onClick={() => setMode('out')} style={{ background: '#fef2f2', color: 'var(--danger)', borderColor: '#fecaca' }}>Catat Kas Keluar</button>
            </div>
          </>
        )}

        {mode === 'in' && !inCategory && (
          <>
            <div className="panel-heading compact">
              <h2>Sumber Kas Masuk</h2>
              <button className="small-button ghost" onClick={currentRole === 'bendahara' ? closeBendaharaModule : () => setMode('')}>Kembali</button>
            </div>
            <div className="quick-actions" style={{ marginTop: '24px' }}>
              <button onClick={() => setInCategory('iuran')}>Iuran Anggota/RT</button>
              <button onClick={() => setInCategory('maintenance')}>Iuran Pemeliharaan</button>
              <button onClick={() => setInCategory('lahan')}>Pembayaran Lahan</button>
              <button onClick={() => setInCategory('lain')}>Sumber Lainnya</button>
            </div>
          </>
        )}

        {mode === 'in' && inCategory === 'iuran' && (
          <>
            <div className="panel-heading compact">
              <h2>Catat Pemasukan Iuran</h2>
              <button className="small-button ghost" onClick={() => setInCategory('')}>Kembali</button>
            </div>
            <DuesForm state={state} onAdd={(data) => { onAddDue(data); closeBendaharaModule(); }} />
          </>
        )}

        {mode === 'in' && inCategory === 'maintenance' && (
          <>
            <div className="panel-heading compact">
              <h2>Catat Pemeliharaan Makam</h2>
              <button className="small-button ghost" onClick={() => setInCategory('')}>Kembali</button>
            </div>
            <MaintenanceBillsForm
              state={state}
              onPayPeriods={(payload) => {
                if (onPayMaintenancePeriods) onPayMaintenancePeriods(payload);
                closeBendaharaModule();
              }}
              onPayUnverified={(payload) => {
                if (onPayUnverifiedMaintenance) onPayUnverifiedMaintenance(payload);
                closeBendaharaModule();
              }}
            />
          </>
        )}

        {mode === 'in' && inCategory === 'lahan' && (
          <>
            <div className="panel-heading compact">
              <h2>Catat Pembayaran Lahan Makam</h2>
              <button className="small-button ghost" onClick={() => setInCategory('')}>Kembali</button>
            </div>
            <LahanForm
              state={state}
              onSavePayment={(trx, memberId, amount) => {
                onAddLahanPayment(trx, memberId, amount);
                closeBendaharaModule();
              }}
            />
          </>
        )}

        {((mode === 'in' && inCategory === 'lain') || mode === 'out') && (
          <>
            <div className="panel-heading compact">
              <h2>{mode === 'in' ? 'Catat Pemasukan Lain' : 'Catat Kas Keluar'}</h2>
              <button className="small-button ghost" onClick={() => mode === 'in' ? setInCategory('') : (currentRole === 'bendahara' ? closeBendaharaModule() : setMode(''))}>Kembali</button>
            </div>
            <form className="entry-form" onSubmit={submit}>
              <Field label="Tanggal Transaksi"><input type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} /></Field>
              <Field label="Kategori">
                <FilterDropdown
                  label="Pilih kategori"
                  value={selectedCategory}
                  options={categoryOptions}
                  onChange={(value) => setForm({ ...form, category: value })}
                />
              </Field>

              {mode === 'out' && selectedCategory === 'Santunan Duka' && (
                <Field label="Pilih Anggota Meninggal">
                  {unpaidDeceased.length > 0 ? (
                    <FilterDropdown
                      label="Pilih anggota meninggal"
                      value={form.memberId || ''}
                      options={deceasedOptions}
                      onChange={(mId) => {
                        const member = unpaidDeceased.find((m) => m.id === mId);
                        setForm({
                          ...form,
                          memberId: mId,
                          description: member ? `Santunan Duka ${displayMemberName(member)} (${member.number})` : '',
                        });
                      }}
                    />
                  ) : (
                    <div style={{ color: 'var(--danger)', fontWeight: 'bold', padding: '10px 14px', background: '#fef2f2', border: '1px solid #fecaca', borderRadius: 'var(--radius-sm)', fontSize: '14px' }}>
                      Tidak ada anggota meninggal yang berhak santunan dan belum dibayar.
                    </div>
                  )}
                </Field>
              )}

              <Field label="Uraian Singkat">
                <input
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  placeholder="Keterangan keperluan"
                  disabled={mode === 'out' && selectedCategory === 'Santunan Duka'}
                />
              </Field>
              <Field label="Nominal Rupiah"><input type="number" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} /></Field>
              <Field label="Pengurus Pencatat"><input value={form.officer} onChange={(e) => setForm({ ...form, officer: e.target.value })} /></Field>
              <button type="submit" className={mode === 'out' ? 'primary-button danger' : 'primary-button'}>
                Simpan {mode === 'in' ? 'Pemasukan Kas' : 'Pengeluaran Kas'}
              </button>
            </form>
          </>
        )}
      </div>
      )}
      {(currentRole !== 'bendahara' || bendaharaView === 'ledger') && (
      <div className="panel bendahara-module-panel">
        <div className="panel-heading">
          <h2>Buku Kas Utama</h2>
          {currentRole === 'bendahara' ? (
            <button type="button" className="small-button ghost" onClick={closeBendaharaModule}>Kembali</button>
          ) : (
            <span>{transactions.length} riwayat mutasi</span>
          )}
        </div>
        {currentRole === 'bendahara' && <p className="helper-text" style={{ marginTop: 0 }}>{transactions.length} riwayat mutasi</p>}
        <TransactionList transactions={transactions} settings={state.settings} />
      </div>
      )}
    </section>
  );
}

function SinomanArchiveForm({ data, onSubmit, onClose, currentUser }) {
  const [form, setForm] = useState({
    title: data?.title || '',
    category: data?.category || 'Surat',
    documentDate: data?.documentDate || today(),
    visibility: data?.visibility || 'public',
    description: data?.description || '',
    file: data?.file || null,
  });
  const [busy, setBusy] = useState(false);
  const categoryOptions = ARCHIVE_CATEGORIES.map((item) => ({ value: item, label: item }));
  const visibilityOptions = [
    { value: 'public', label: 'Publik - semua role Sinoman' },
    { value: 'private', label: 'Privat - hanya Pengurus' },
  ];

  const setField = (key, value) => setForm((current) => ({ ...current, [key]: value }));

  async function handleFile(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!ARCHIVE_TYPES.includes(file.type)) {
      alert('File harus PDF, JPG, PNG, atau WEBP.');
      event.target.value = '';
      return;
    }
    if (file.size > ARCHIVE_MAX_SIZE) {
      alert('Ukuran file maksimal 5 MB.');
      event.target.value = '';
      return;
    }
    setBusy(true);
    try {
      const uploaded = await uploadArchiveFile(file, { folder: 'danawarga/sinoman/archives' });
      setField('file', uploaded);
    } catch (error) {
      alert(error?.message || 'Gagal upload file arsip.');
    } finally {
      setBusy(false);
      event.target.value = '';
    }
  }

  function submit() {
    if (!form.title.trim()) return alert('Judul dokumen wajib diisi.');
    if (!form.file?.url) return alert('File arsip wajib diupload.');
    onSubmit({
      ...form,
      title: form.title.trim(),
      description: form.description.trim(),
      createdBy: currentUser?.id || '',
      createdByName: currentUser?.name || 'Pengurus',
    });
  }

  return (
    <div className="panel">
      <div className="panel-heading compact">
        <h2>{data ? 'Edit Arsip' : 'Upload Arsip'}</h2>
        <button type="button" className="small-button ghost" onClick={onClose} disabled={busy}>Tutup</button>
      </div>
      <div className="entry-form">
        <Field label="Judul Dokumen"><input value={form.title} onChange={(e) => setField('title', e.target.value)} placeholder="Contoh: Notulen Rapat Bulanan" /></Field>
        <Field label="Kategori"><FilterDropdown label="Kategori arsip" value={form.category} options={categoryOptions} onChange={(value) => setField('category', value)} /></Field>
        <Field label="Tanggal Dokumen"><input type="date" value={form.documentDate} onChange={(e) => setField('documentDate', e.target.value)} /></Field>
        <Field label="Visibilitas"><FilterDropdown label="Visibilitas arsip" value={form.visibility} options={visibilityOptions} onChange={(value) => setField('visibility', value)} /></Field>
        <Field label="Deskripsi"><textarea value={form.description} onChange={(e) => setField('description', e.target.value)} rows={3} placeholder="Keterangan singkat dokumen..." /></Field>
        <div>
          <label className="field-label">File Arsip</label>
          <label className="upload-avatar-btn" style={{ width: '100%', minHeight: '52px', boxSizing: 'border-box' }}>
            <span>{busy ? 'Mengupload...' : form.file?.url ? 'Ganti File' : '+ Pilih PDF/Gambar'}</span>
            <input type="file" accept=".pdf,image/jpeg,image/png,image/webp" style={{ display: 'none' }} disabled={busy} onChange={handleFile} />
          </label>
          {form.file?.url && (
            <div className="role-note" style={{ marginTop: '10px', marginBottom: 0 }}>
              {archiveFileKind(form.file)} - {form.file.filename || 'File arsip'} - {formatBytes(form.file.bytes)}
            </div>
          )}
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
          <button type="button" className="small-button ghost" onClick={onClose} disabled={busy}>Batal</button>
          <button type="button" className="primary-button" onClick={submit} disabled={busy}>{data ? 'Simpan Arsip' : 'Upload Arsip'}</button>
        </div>
      </div>
    </div>
  );
}

export function ArchivePage({ state, currentRole, currentUser, onSave, onDelete }) {
  const isPengurus = currentRole === 'pengurus';
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('Semua');
  const [visibility, setVisibility] = useState('Semua');
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const categoryOptions = ['Semua', ...ARCHIVE_CATEGORIES].map((item) => ({ value: item, label: item }));
  const visibilityOptions = [
    { value: 'Semua', label: 'Semua akses' },
    { value: 'public', label: 'Publik' },
    { value: 'private', label: 'Privat' },
  ];

  const visibleArchives = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...(state.archives || [])]
      .filter((item) => isPengurus || item.visibility !== 'private')
      .filter((item) => category === 'Semua' || item.category === category)
      .filter((item) => visibility === 'Semua' || item.visibility === visibility)
      .filter((item) => {
        const haystack = [item.title, item.description, item.category, item.file?.filename].join(' ').toLowerCase();
        return !q || haystack.includes(q);
      })
      .sort((a, b) => (b.documentDate || b.createdAt || '').localeCompare(a.documentDate || a.createdAt || ''));
  }, [category, isPengurus, search, state.archives, visibility]);

  const closeForm = () => {
    setShowForm(false);
    setEditing(null);
  };

  const submitArchive = (payload) => {
    onSave({
      ...(editing || {}),
      ...payload,
      id: editing?.id || uid('arsip'),
      createdAt: editing?.createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });
    closeForm();
  };

  const confirmDelete = () => {
    if (!deleteTarget) return;
    onDelete(deleteTarget.id);
    setDeleteTarget(null);
  };

  return (
    <section className="stacked-layout archive-page">
      <div className="panel">
        <div className="panel-heading archive-heading">
          <div>
            <h2>Kearsipan</h2>
            <span>Dokumen PDF atau gambar untuk arsip Sinoman.</span>
          </div>
          {isPengurus && !showForm && <button type="button" className="small-button" onClick={() => setShowForm(true)}>Upload Arsip</button>}
        </div>
        {isPengurus && !showForm && (
          <div className="role-note" style={{ marginBottom: '16px' }}>
            Kapasitas penyimpanan arsip terbatas. Simpan dokumen yang penting, jelas, dan benar-benar diperlukan.
          </div>
        )}
        {showForm && (
          <SinomanArchiveForm
            data={editing}
            currentUser={currentUser}
            onSubmit={submitArchive}
            onClose={closeForm}
          />
        )}
        {!showForm && (
          <>
            <div className={`archive-filters ${isPengurus ? 'is-pengurus' : ''}`}>
              <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Cari arsip..." />
              <FilterDropdown label="Kategori arsip" value={category} options={categoryOptions} onChange={setCategory} />
              {isPengurus && <FilterDropdown label="Akses arsip" value={visibility} options={visibilityOptions} onChange={setVisibility} />}
            </div>
            <div className="data-list">
              {visibleArchives.map((item) => (
                <article key={item.id} className="data-row">
                  <div>
                    {item.auditMetadata?.generatedFrom === 'laporan' && (
                      <span className="archive-chip archive-chip--official">Laporan Resmi</span>
                    )}
                    <strong>{item.title}</strong>
                    <span>{item.category} | {formatDate(item.documentDate)} | {formatBytes(item.file?.bytes)} | {item.visibility === 'private' ? 'Privat' : 'Publik'}</span>
                    {item.description && <span>{item.description}</span>}
                  </div>
                  <div className="heading-actions">
                    <a className="small-button ghost" href={item.file?.url} download={item.file?.filename || item.title} target="_blank" rel="noreferrer">Download</a>
                    {isPengurus && item.auditMetadata?.generatedFrom !== 'laporan' && (
                      <>
                        <button type="button" className="small-button ghost" onClick={() => { setEditing(item); setShowForm(true); }}>Edit</button>
                        <button type="button" className="icon-button" onClick={() => setDeleteTarget(item)}>Hapus</button>
                      </>
                    )}
                  </div>
                </article>
              ))}
              {visibleArchives.length === 0 && <div className="empty-state">Belum ada arsip yang bisa ditampilkan.</div>}
            </div>
          </>
        )}
      </div>
      {deleteTarget && (
        <div className="panel" style={{ borderColor: '#fecaca', background: '#fff1f2' }}>
          <h2>Hapus Arsip</h2>
          <p style={{ color: '#64748b', lineHeight: 1.5 }}>Arsip <strong>{deleteTarget.title}</strong> akan dihapus dari daftar Kearsipan.</p>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
            <button type="button" className="small-button ghost" onClick={() => setDeleteTarget(null)}>Batal</button>
            <button type="button" className="primary-button danger" onClick={confirmDelete}>Hapus</button>
          </div>
        </div>
      )}
    </section>
  );
}

function InventoryForm({ item, onSubmit, onCancel }) {
  const [form, setForm] = useState({
    name: item?.name || '',
    category: item?.category || 'Umum',
    quantity: item?.quantity || 1,
    unit: item?.unit || 'Unit',
    photo: item?.photo || '',
    photoPublicId: item?.photoPublicId || '',
    photoThumbUrl: item?.photoThumbUrl || '',
    condition: item?.condition || 'Bagus',
    source: item?.source || 'Beli',
    donorName: item?.donorName || '',
    acquiredAt: item?.acquiredAt || today(),
    value: item?.value || '',
    location: item?.location || '',
    responsible: item?.responsible || '',
    status: item?.status || 'aktif',
    notes: item?.notes || '',
  });
  const [photoUploading, setPhotoUploading] = useState(false);
  const setField = (key, value) => setForm((current) => ({ ...current, [key]: value }));

  async function uploadInventoryPhoto(file) {
    if (!file) return;
    setPhotoUploading(true);
    try {
      const media = await uploadSinomanInventoryPhoto(file);
      setForm((current) => ({
        ...current,
        photo: media.photoUrl || media.url || '',
        photoPublicId: media.public_id || media.publicId || '',
        photoThumbUrl: media.photoThumbUrl || media.thumb_url || '',
      }));
    } catch (error) {
      alert(error?.message || 'Gagal mengupload foto aset.');
    } finally {
      setPhotoUploading(false);
    }
  }

  function submit(event) {
    event.preventDefault();
    if (!form.name.trim()) return alert('Nama barang wajib diisi.');
    if (Number(form.quantity || 0) <= 0) return alert('Jumlah barang harus lebih dari 0.');
    onSubmit({
      ...item,
      ...form,
      name: form.name.trim(),
      quantity: Number(form.quantity || 0),
      value: Number(form.value || 0),
      updatedAt: new Date().toISOString(),
      createdAt: item?.createdAt || new Date().toISOString(),
    });
  }

  return (
    <form className="entry-form" onSubmit={submit}>
      <div className="inventory-photo-form">
        <div className="inventory-photo-preview">
          {form.photo ? (
            <img src={form.photoThumbUrl || form.photo} alt={form.name || 'Foto aset'} />
          ) : (
            <span>Foto Aset</span>
          )}
        </div>
        <label className="upload-avatar-btn file-upload-btn">
          <span>{photoUploading ? 'Mengupload...' : form.photo ? 'Ganti Foto Aset' : 'Upload Foto Aset'}</span>
          <input
            type="file"
            accept="image/*"
            disabled={photoUploading}
            onChange={(event) => {
              uploadInventoryPhoto(event.target.files?.[0]);
              event.target.value = '';
            }}
            style={{ display: 'none' }}
          />
        </label>
        {form.photo && (
          <button
            type="button"
            className="small-button ghost"
            onClick={() => setForm((current) => ({ ...current, photo: '', photoPublicId: '', photoThumbUrl: '' }))}
          >
            Hapus Foto
          </button>
        )}
      </div>
      <Field label="Nama Barang"><input value={form.name} onChange={(event) => setField('name', event.target.value)} placeholder="Contoh: Kursi lipat, sound system, tenda" /></Field>
      <div className="form-grid two">
        <Field label="Kategori">
          <FilterDropdown label="Kategori inventaris" value={form.category} options={INVENTORY_CATEGORIES.map((value) => ({ value, label: value }))} onChange={(value) => setField('category', value)} />
        </Field>
        <Field label="Kondisi">
          <FilterDropdown label="Kondisi barang" value={form.condition} options={INVENTORY_CONDITIONS.map((value) => ({ value, label: value }))} onChange={(value) => setField('condition', value)} />
        </Field>
      </div>
      <div className="form-grid two">
        <Field label="Jumlah"><input type="number" min="0.01" step="0.01" value={form.quantity} onChange={(event) => setField('quantity', event.target.value)} /></Field>
        <Field label="Satuan">
          <FilterDropdown label="Satuan barang" value={form.unit} options={INVENTORY_UNITS.map((value) => ({ value, label: value }))} onChange={(value) => setField('unit', value)} />
        </Field>
      </div>
      <div className="form-grid two">
        <Field label="Asal Barang">
          <FilterDropdown label="Asal barang" value={form.source} options={INVENTORY_SOURCES.map((value) => ({ value, label: value }))} onChange={(value) => setField('source', value)} />
        </Field>
        <Field label="Tanggal Perolehan"><input type="date" value={form.acquiredAt} onChange={(event) => setField('acquiredAt', event.target.value)} /></Field>
      </div>
      {form.source !== 'Beli' && (
        <Field label="Nama Donatur / Pemberi"><input value={form.donorName} onChange={(event) => setField('donorName', event.target.value)} placeholder="Nama pemberi barang" /></Field>
      )}
      <div className="form-grid two">
        <Field label="Estimasi Nilai"><input type="number" min="0" value={form.value} onChange={(event) => setField('value', event.target.value)} placeholder="0" /></Field>
        <Field label="Status">
          <FilterDropdown label="Status inventaris" value={form.status} options={[{ value: 'aktif', label: 'Aktif' }, { value: 'dipinjam', label: 'Dipinjam' }, { value: 'nonaktif', label: 'Nonaktif' }]} onChange={(value) => setField('status', value)} />
        </Field>
      </div>
      <Field label="Lokasi Penyimpanan"><input value={form.location} onChange={(event) => setField('location', event.target.value)} placeholder="Contoh: Gudang yayasan, balai warga, rumah pengurus" /></Field>
      <Field label="Penanggung Jawab"><input value={form.responsible} onChange={(event) => setField('responsible', event.target.value)} placeholder="Nama pengurus/penanggung jawab" /></Field>
      <Field label="Catatan"><textarea value={form.notes} onChange={(event) => setField('notes', event.target.value)} rows={3} placeholder="Nomor seri, kondisi detail, riwayat pemakaian, dll." /></Field>
      <div className="form-actions">
        <button type="button" className="small-button ghost" onClick={onCancel}>Batal</button>
        <button type="submit" className="primary-button">{item ? 'Simpan Perubahan' : 'Tambah Inventaris'}</button>
      </div>
    </form>
  );
}

const INVENTORY_USAGE_PURPOSES = ['Antar jenazah', 'Antar warga sakit', 'Kegiatan sosial', 'Lainnya'];

function InventoryUsageForm({ item, log, onSubmit, onCancel }) {
  const [form, setForm] = useState({
    usedDate: log?.usedDate || today(),
    startTime: log?.startTime || '',
    endTime: log?.endTime || '',
    purpose: log?.purpose || INVENTORY_USAGE_PURPOSES[0],
    servedName: log?.servedName || '',
    address: log?.address || '',
    rt: log?.rt || '',
    destination: log?.destination || '',
    officer: log?.officer || '',
    notes: log?.notes || '',
  });
  const setField = (key, value) => setForm((current) => ({ ...current, [key]: value }));

  function submit(event) {
    event.preventDefault();
    if (!form.usedDate) return alert('Tanggal penggunaan wajib diisi.');
    if (!form.servedName.trim()) return alert('Nama yang dilayani wajib diisi.');
    onSubmit({
      ...log,
      ...form,
      inventoryItemId: item.id,
      servedName: form.servedName.trim(),
      address: form.address.trim(),
      destination: form.destination.trim(),
      officer: form.officer.trim(),
      notes: form.notes.trim(),
    });
  }

  return (
    <form className="entry-form inventory-usage-form" onSubmit={submit}>
      <div className="form-grid two">
        <Field label="Tanggal"><input type="date" value={form.usedDate} onChange={(event) => setField('usedDate', event.target.value)} /></Field>
        <Field label="Keperluan">
          <FilterDropdown label="Keperluan penggunaan" value={form.purpose} options={INVENTORY_USAGE_PURPOSES.map((value) => ({ value, label: value }))} onChange={(value) => setField('purpose', value)} />
        </Field>
      </div>
      <div className="form-grid two">
        <Field label="Jam Berangkat"><input type="time" value={form.startTime} onChange={(event) => setField('startTime', event.target.value)} /></Field>
        <Field label="Jam Pulang"><input type="time" value={form.endTime} onChange={(event) => setField('endTime', event.target.value)} /></Field>
      </div>
      <Field label="Melayani Siapa"><input value={form.servedName} onChange={(event) => setField('servedName', event.target.value)} placeholder="Nama warga/keluarga yang dilayani" /></Field>
      <div className="form-grid two">
        <Field label="Alamat"><input value={form.address} onChange={(event) => setField('address', event.target.value)} placeholder="Alamat asal" /></Field>
        <Field label="RT"><RtInput value={form.rt} onChange={(value) => setField('rt', value)} /></Field>
      </div>
      <Field label="Tujuan"><input value={form.destination} onChange={(event) => setField('destination', event.target.value)} placeholder="Rumah sakit, makam, alamat tujuan, dll." /></Field>
      <Field label="Petugas / Sopir"><input value={form.officer} onChange={(event) => setField('officer', event.target.value)} placeholder="Nama petugas/sopir" /></Field>
      <Field label="Catatan"><textarea value={form.notes} onChange={(event) => setField('notes', event.target.value)} rows={3} placeholder="Catatan tambahan" /></Field>
      <div className="form-actions">
        <button type="button" className="small-button ghost" onClick={onCancel}>Batal</button>
        <button type="submit" className="primary-button">{log ? 'Simpan Riwayat' : 'Catat Penggunaan'}</button>
      </div>
    </form>
  );
}

export function InventoryPage({ state, currentRole, onSave, onDelete, onSaveUsageLog, onDeleteUsageLog }) {
  const [query, setQuery] = useState('');
  const [conditionFilter, setConditionFilter] = useState('semua');
  const [editingItem, setEditingItem] = useState(null);
  const [usageItemId, setUsageItemId] = useState('');
  const [editingUsageLog, setEditingUsageLog] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const isPengurus = currentRole === 'pengurus';
  const items = state.inventory || [];
  const usageLogs = state.inventoryUsageLogs || [];
  const filteredItems = useMemo(() => {
    const search = query.trim().toLowerCase();
    return items
      .filter((item) => conditionFilter === 'semua' || item.condition === conditionFilter)
      .filter((item) => {
        if (!search) return true;
        return [item.name, item.category, item.location, item.responsible, item.donorName, item.notes]
          .some((value) => String(value || '').toLowerCase().includes(search));
      })
      .sort((a, b) => String(a.name || '').localeCompare(String(b.name || '')));
  }, [items, query, conditionFilter]);
  const conditionOptions = [
    { value: 'semua', label: 'Semua Kondisi' },
    ...INVENTORY_CONDITIONS.map((value) => ({ value, label: value })),
  ];
  const save = (payload) => {
    onSave?.({
      ...payload,
      id: payload.id || uid('inv'),
    });
    setShowForm(false);
    setEditingItem(null);
  };
  const saveUsageLog = (log) => {
    onSaveUsageLog?.(log);
    setUsageItemId('');
    setEditingUsageLog(null);
  };
  const usageItem = items.find((item) => item.id === usageItemId);

  return (
    <section className="panel inventory-panel">
      <div className="panel-heading">
        <div>
          <h2>Inventaris Yayasan</h2>
          <p>Catatan aset, lokasi penyimpanan, kondisi, dan penanggung jawab barang yayasan.</p>
        </div>
        {isPengurus && (
          <button type="button" className="primary-button small" onClick={() => { setEditingItem(null); setShowForm(true); }}>
            Tambah Barang
          </button>
        )}
      </div>

      {(showForm || editingItem) && (
        <div className="heirs-section settings-action-panel">
          <strong className="section-label">{editingItem ? 'Edit Inventaris' : 'Tambah Inventaris'}</strong>
          <InventoryForm item={editingItem} onSubmit={save} onCancel={() => { setShowForm(false); setEditingItem(null); }} />
        </div>
      )}

      <div className="archive-toolbar">
        <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Cari barang, lokasi, penanggung jawab..." />
        <div style={{ minWidth: 220 }}>
          <FilterDropdown label="Filter kondisi inventaris" value={conditionFilter} options={conditionOptions} onChange={setConditionFilter} />
        </div>
      </div>

      {filteredItems.length ? (
        <div className="archive-list">
          {filteredItems.map((item) => {
            const itemUsageLogs = usageLogs
              .filter((log) => log.inventoryItemId === item.id)
              .sort((a, b) => String(b.usedDate || '').localeCompare(String(a.usedDate || '')) || String(b.startTime || '').localeCompare(String(a.startTime || '')));
            return (
              <article key={item.id} className="archive-card inventory-card">
                {item.photo && (
                  <div className="inventory-card-photo">
                    <img src={item.photoThumbUrl || item.photo} alt={item.name} />
                  </div>
                )}
                <div className="archive-card-main">
                  <span className="archive-chip">{item.category || 'Umum'}</span>
                  <h3>{item.name}</h3>
                  <p>{item.quantity || 0} {item.unit || 'Unit'} | {item.condition || 'Bagus'} | {item.status || 'aktif'}</p>
                  <p>Lokasi: {item.location || '-'} | PJ: {item.responsible || '-'}</p>
                  {item.source && <p>Asal: {item.source}{item.donorName ? ` - ${item.donorName}` : ''} | Tanggal: {formatDate(item.acquiredAt)}</p>}
                  {item.notes && <p>{item.notes}</p>}
                  <div className="inventory-usage-list">
                    <div className="inventory-usage-heading">
                      <strong>Riwayat Penggunaan</strong>
                      <span>{itemUsageLogs.length} catatan</span>
                    </div>
                    {itemUsageLogs.slice(0, 3).map((log) => (
                      <div className="inventory-usage-row" key={log.id}>
                        <div>
                          <strong>{formatDate(log.usedDate)} | {log.purpose || 'Penggunaan aset'}</strong>
                          <span>{log.servedName || '-'}{log.rt ? ` | RT ${log.rt}` : ''}{log.destination ? ` | Tujuan: ${log.destination}` : ''}</span>
                          {(log.startTime || log.endTime || log.officer) && <span>{log.startTime || '-'}-{log.endTime || '-'}{log.officer ? ` | Petugas: ${log.officer}` : ''}</span>}
                          {log.notes && <span>{log.notes}</span>}
                        </div>
                        {isPengurus && (
                          <div className="mini-actions">
                            <button type="button" className="small-button ghost" onClick={() => { setUsageItemId(item.id); setEditingUsageLog(log); }}>Edit</button>
                            <button type="button" className="small-button danger" onClick={() => {
                              if (window.confirm('Hapus catatan penggunaan aset ini?')) onDeleteUsageLog?.(log.id);
                            }}>Hapus</button>
                          </div>
                        )}
                      </div>
                    ))}
                    {itemUsageLogs.length === 0 && <span className="helper-text">Belum ada riwayat penggunaan.</span>}
                  </div>
                </div>
                <div className="archive-card-actions">
                  <strong>{uang(item.value || 0)}</strong>
                  {isPengurus && (
                    <>
                      <button type="button" className="small-button" onClick={() => { setUsageItemId(item.id); setEditingUsageLog(null); }}>Catat Penggunaan</button>
                      <button type="button" className="small-button ghost" onClick={() => { setEditingItem(item); setShowForm(false); }}>Edit</button>
                      <button type="button" className="small-button danger" onClick={() => {
                        if (window.confirm(`Hapus inventaris ${item.name}?`)) onDelete?.(item.id);
                      }}>Hapus</button>
                    </>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <div className="empty-state">
          {items.length ? 'Tidak ada inventaris yang cocok dengan filter.' : 'Belum ada data inventaris yayasan.'}
        </div>
      )}
      {usageItem && isPengurus && (
        <div className="field-modal-backdrop" onMouseDown={(event) => {
          if (event.target === event.currentTarget) {
            setUsageItemId('');
            setEditingUsageLog(null);
          }
        }}>
          <div className="field-modal inventory-usage-modal" onMouseDown={(event) => event.stopPropagation()}>
            <div className="panel-heading compact field-modal-heading">
              <div>
                <h2>{editingUsageLog ? 'Edit Penggunaan Aset' : 'Catat Penggunaan Aset'}</h2>
                <span>{usageItem.name}</span>
              </div>
              <button type="button" className="small-button ghost" onClick={() => { setUsageItemId(''); setEditingUsageLog(null); }}>Tutup</button>
            </div>
            <div className="field-modal-body">
              <InventoryUsageForm
                item={usageItem}
                log={editingUsageLog}
                onSubmit={saveUsageLog}
                onCancel={() => { setUsageItemId(''); setEditingUsageLog(null); }}
              />
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

function WorkPlanForm({ plan, onSubmit, onCancel }) {
  const [form, setForm] = useState({
    title: plan?.title || '',
    category: plan?.category || 'Administrasi',
    priority: plan?.priority || 'Normal',
    status: plan?.status || 'Rencana',
    startDate: plan?.startDate || today(),
    targetDate: plan?.targetDate || today(),
    completedDate: plan?.completedDate || '',
    responsible: plan?.responsible || '',
    estimatedCost: plan?.estimatedCost || '',
    notes: plan?.notes || '',
    result: plan?.result || '',
  });
  const setField = (key, value) => setForm((current) => ({ ...current, [key]: value }));

  function submit(event) {
    event.preventDefault();
    if (!form.title.trim()) return alert('Judul agenda wajib diisi.');
    onSubmit({
      ...plan,
      ...form,
      title: form.title.trim(),
      estimatedCost: Number(form.estimatedCost || 0),
      completedDate: form.status === 'Selesai' ? (form.completedDate || today()) : form.completedDate,
      createdAt: plan?.createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });
  }

  return (
    <form className="entry-form" onSubmit={submit}>
      <Field label="Judul Kegiatan / Pekerjaan"><input value={form.title} onChange={(event) => setField('title', event.target.value)} placeholder="Contoh: Pendataan ulang makam blok XA" /></Field>
      <div className="form-grid two">
        <Field label="Kategori">
          <FilterDropdown label="Kategori agenda" value={form.category} options={WORK_PLAN_CATEGORIES.map((value) => ({ value, label: value }))} onChange={(value) => setField('category', value)} />
        </Field>
        <Field label="Prioritas">
          <FilterDropdown label="Prioritas agenda" value={form.priority} options={WORK_PLAN_PRIORITIES.map((value) => ({ value, label: value }))} onChange={(value) => setField('priority', value)} />
        </Field>
      </div>
      <div className="form-grid two">
        <Field label="Status">
          <FilterDropdown label="Status agenda" value={form.status} options={WORK_PLAN_STATUSES.map((value) => ({ value, label: value }))} onChange={(value) => setField('status', value)} />
        </Field>
        <Field label="Penanggung Jawab"><input value={form.responsible} onChange={(event) => setField('responsible', event.target.value)} placeholder="Nama pengurus / tim" /></Field>
      </div>
      <div className="form-grid two">
        <Field label="Tanggal Mulai"><input type="date" value={form.startDate} onChange={(event) => setField('startDate', event.target.value)} /></Field>
        <Field label="Target Selesai"><input type="date" value={form.targetDate} onChange={(event) => setField('targetDate', event.target.value)} /></Field>
      </div>
      <div className="form-grid two">
        <Field label="Tanggal Realisasi"><input type="date" value={form.completedDate} onChange={(event) => setField('completedDate', event.target.value)} /></Field>
        <Field label="Estimasi Biaya"><input type="number" min="0" value={form.estimatedCost} onChange={(event) => setField('estimatedCost', event.target.value)} placeholder="0" /></Field>
      </div>
      <Field label="Catatan Agenda"><textarea value={form.notes} onChange={(event) => setField('notes', event.target.value)} rows={3} placeholder="Ruang lingkup, kebutuhan, catatan rapat, dll." /></Field>
      <Field label="Hasil / Realisasi"><textarea value={form.result} onChange={(event) => setField('result', event.target.value)} rows={3} placeholder="Diisi saat selesai atau ada perkembangan." /></Field>
      <div className="form-actions">
        <button type="button" className="small-button ghost" onClick={onCancel}>Batal</button>
        <button type="submit" className="primary-button">{plan ? 'Simpan Perubahan' : 'Tambah Agenda'}</button>
      </div>
    </form>
  );
}

export function WorkPlanPage({ state, currentRole, onSave, onDelete }) {
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('semua');
  const [editingPlan, setEditingPlan] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const isPengurus = currentRole === 'pengurus';
  const plans = state.workPlans || [];
  const todayValue = today();
  const filteredPlans = useMemo(() => {
    const search = query.trim().toLowerCase();
    return plans
      .filter((plan) => statusFilter === 'semua' || plan.status === statusFilter)
      .filter((plan) => {
        if (!search) return true;
        return [plan.title, plan.category, plan.priority, plan.status, plan.responsible, plan.notes, plan.result]
          .some((value) => String(value || '').toLowerCase().includes(search));
      })
      .sort((a, b) => String(a.targetDate || '').localeCompare(String(b.targetDate || '')) || String(a.title || '').localeCompare(String(b.title || '')));
  }, [plans, query, statusFilter]);
  const save = (payload) => {
    onSave?.({ ...payload, id: payload.id || uid('rky') });
    setShowForm(false);
    setEditingPlan(null);
  };
  const statusOptions = [
    { value: 'semua', label: 'Semua Status' },
    ...WORK_PLAN_STATUSES.map((value) => ({ value, label: value })),
  ];

  return (
    <section className="panel inventory-panel">
      <div className="panel-heading">
        <div>
          <h2>Agenda Yayasan</h2>
          <p>Daftar kegiatan, program, target, penanggung jawab, dan realisasi kerja pengurus.</p>
        </div>
        {isPengurus && (
          <button type="button" className="primary-button small" onClick={() => { setEditingPlan(null); setShowForm(true); }}>
            Tambah Agenda
          </button>
        )}
      </div>

      {(showForm || editingPlan) && (
        <div className="heirs-section settings-action-panel">
          <strong className="section-label">{editingPlan ? 'Edit Agenda' : 'Tambah Agenda'}</strong>
          <WorkPlanForm plan={editingPlan} onSubmit={save} onCancel={() => { setShowForm(false); setEditingPlan(null); }} />
        </div>
      )}

      <div className="archive-toolbar">
        <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Cari agenda, PJ, kategori..." />
        <div style={{ minWidth: 220 }}>
          <FilterDropdown label="Filter status agenda" value={statusFilter} options={statusOptions} onChange={setStatusFilter} />
        </div>
      </div>

      {filteredPlans.length ? (
        <div className="archive-list">
          {filteredPlans.map((plan) => {
            const isOverdue = plan.status !== 'Selesai' && plan.targetDate && plan.targetDate < todayValue;
            return (
              <article key={plan.id} className="archive-card">
                <div className="archive-card-main">
                  <span className="archive-chip">{plan.category || 'Administrasi'} | {plan.priority || 'Normal'}</span>
                  <h3>{plan.title}</h3>
                  <div className="agenda-detail-list">
                    <div><span>Status</span><strong>{plan.status || 'Rencana'}{isOverdue ? ' | Lewat target' : ''}</strong></div>
                    <div><span>Mulai</span><strong>{formatDate(plan.startDate) || '-'}</strong></div>
                    <div><span>Target Penyelesaian</span><strong>{formatDate(plan.targetDate) || '-'}</strong></div>
                    <div><span>Penanggung Jawab</span><strong>{plan.responsible || '-'}</strong></div>
                    <div><span>Uraian Kegiatan</span><strong>{plan.notes || '-'}</strong></div>
                    <div><span>Estimasi Biaya</span><strong>{uang(plan.estimatedCost || 0)}</strong></div>
                  </div>
                  {plan.result && <p>Hasil: {plan.result}</p>}
                </div>
                {isPengurus && (
                  <div className="archive-card-actions">
                    <>
                      <button type="button" className="small-button ghost" onClick={() => { setEditingPlan(plan); setShowForm(false); }}>Edit</button>
                      <button type="button" className="small-button danger" onClick={() => {
                        if (window.confirm(`Hapus agenda ${plan.title}?`)) onDelete?.(plan.id);
                      }}>Hapus</button>
                    </>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      ) : (
        <div className="empty-state">
          {plans.length ? 'Tidak ada agenda yang cocok dengan filter.' : 'Belum ada agenda yayasan.'}
        </div>
      )}
    </section>
  );
}

export function SettingsPanel({
  settings,
  transactions = [],
  onSave,
  onSaveOpeningBalance,
  onResetTestingData,
  onResetFinancialData,
  onExportMemberTemplate,
  onExportMembers,
  onImportMembers,
  onBackupData,
  onRestoreData,
}) {
  const [draft, setDraft] = useState(settings);
  const [saved, setSaved] = useState(false);
  const [resetText, setResetText] = useState('');
  const [financialResetText, setFinancialResetText] = useState('');
  const [importMode, setImportMode] = useState('append');
  const [importFile, setImportFile] = useState(null);
  const [restoreFile, setRestoreFile] = useState(null);
  const [pinSettingsUnlocked, setPinSettingsUnlocked] = useState(false);
  const [qrisUploading, setQrisUploading] = useState(false);
  const [slideUploading, setSlideUploading] = useState(false);
  const [musicUploading, setMusicUploading] = useState(false);
  const settingsSignature = JSON.stringify(settings || {});
  useEffect(() => {
    setDraft((current) => (
      JSON.stringify(current || {}) === settingsSignature
        ? current
        : settings
    ));
  }, [settingsSignature]);
  const developerModeEnabled = draft.developerMode === true;
  const draftRtList = useMemo(() => normalizeRtList(draft.rtList), [draft.rtList]);
  const draftUsers = useMemo(() => ensureSinomanUsers(draft.users, draftRtList), [draft.users, draftRtList]);
  const coordinatorUsers = useMemo(() => draftUsers.filter((user) => user.role === 'koordinator'), [draftUsers]);
  const nonCoordinatorUsers = useMemo(() => draftUsers.filter((user) => user.role !== 'koordinator'), [draftUsers]);
  const coordinatorUserIds = coordinatorUsers.map((user) => user.id).join('|');
  const [selectedCoordinatorId, setSelectedCoordinatorId] = useState(coordinatorUsers[0]?.id || '');
  const selectedCoordinator = coordinatorUsers.find((user) => user.id === selectedCoordinatorId) || coordinatorUsers[0];
  const settlementSettings = draft.auditMetadata?.settlement || {};
  const settlementQrisUrl = resolveCloudMediaUrl(settlementSettings.qris);
  const publicSlides = Array.isArray(draft.auditMetadata?.publicSlides) ? draft.auditMetadata.publicSlides : [];
  const publicMusic = draft.auditMetadata?.publicMusic || null;
  const publicMusicUrl = resolveCloudMediaUrl(publicMusic);
  const updateDraftUser = (userId, updates) => {
    const nextUsers = draftUsers.map((user) => user.id === userId ? { ...user, ...updates } : user);
    setDraft({ ...draft, users: nextUsers });
  };
  const getPengurusUserPin = (users = draftUsers) => users.find((user) => user.role === 'pengurus')?.pin || draft.pin || DEFAULT_PIN;
  useEffect(() => {
    const nextCoordinatorId = coordinatorUsers.some((user) => user.id === selectedCoordinatorId)
      ? selectedCoordinatorId
      : coordinatorUsers[0]?.id || '';
    if (nextCoordinatorId === selectedCoordinatorId) return;
    setSelectedCoordinatorId(nextCoordinatorId);
  }, [coordinatorUserIds, selectedCoordinatorId]);

  function updateSettlementSettings(updates) {
    setDraft((current) => ({
      ...current,
      auditMetadata: {
        ...(current.auditMetadata || {}),
        settlement: {
          ...(current.auditMetadata?.settlement || {}),
          ...updates,
        },
      },
    }));
  }

  function updatePublicSlides(slides) {
    setDraft((current) => ({
      ...current,
      auditMetadata: {
        ...(current.auditMetadata || {}),
        publicSlides: slides,
      },
    }));
  }

  function updatePublicMusic(music) {
    setDraft((current) => ({
      ...current,
      auditMetadata: {
        ...(current.auditMetadata || {}),
        publicMusic: music,
      },
    }));
  }

  function saveDraftSettings(nextDraft) {
    const rtList = normalizeRtList(nextDraft.rtList);
    const nextUsers = ensureSinomanUsers(nextDraft.users, rtList);
    onSave({
      ...nextDraft,
      ketuaName: (nextDraft.ketuaName || '').trim() || 'Ketua Yayasan',
      bendaharaName: (nextDraft.bendaharaName || '').trim() || 'Bendahara',
      pin: String(getPengurusUserPin(nextUsers)).trim() || DEFAULT_PIN,
      iuranBulanan: Number(nextDraft.iuranBulanan) || 0,
      monthlyDuesStartPeriod: String(nextDraft.monthlyDuesStartPeriod || today().slice(0, 7)).slice(0, 7),
      iuranPemeliharaan: Number(nextDraft.iuranPemeliharaan) || 0,
      maintenanceStartYear: Number(nextDraft.maintenanceStartYear || nextDraft.tahunMulaiPemeliharaan || currentYear()) || currentYear(),
      hargaLahan: Number(nextDraft.hargaLahan) || 0,
      rtList,
      users: nextUsers,
    });
  }

  async function uploadSettlementQris(file) {
    if (!file) return;
    setQrisUploading(true);
    try {
      const uploaded = await uploadArchiveFile(file, {
        folder: 'danawarga/sinoman/settlement-qris',
        imageMaxW: 1800,
        imageMaxH: 1800,
        imageQuality: 0.94,
      });
      updateSettlementSettings({ qris: uploaded });
    } catch (error) {
      alert(error?.message || 'Gagal mengupload QRIS.');
    } finally {
      setQrisUploading(false);
    }
  }

  async function uploadPublicSlide(file) {
    if (!file) return;
    if (!file.type?.startsWith('image/')) {
      alert('File slideshow harus berupa gambar.');
      return;
    }
    setSlideUploading(true);
    try {
      const uploaded = await uploadArchiveFile(file, {
        folder: 'danawarga/sinoman/public-slides',
        imageMaxW: 1800,
        imageMaxH: 1200,
        imageQuality: 0.9,
      });
      updatePublicSlides([
        ...publicSlides,
        {
          id: uid('slide'),
          media: uploaded,
          createdAt: new Date().toISOString(),
        },
      ]);
    } catch (error) {
      alert(error?.message || 'Gagal mengupload foto slideshow.');
    } finally {
      setSlideUploading(false);
    }
  }

  function removePublicSlide(slideId) {
    updatePublicSlides(publicSlides.filter((slide) => slide.id !== slideId));
  }

  async function uploadPublicMusic(file) {
    if (!file) return;
    const isAudio = file.type?.startsWith('audio/') || /\.(mp3|m4a|aac|ogg|wav)$/i.test(file.name || '');
    if (!isAudio) {
      alert('File musik harus berupa audio, misalnya MP3 atau M4A.');
      return;
    }
    setMusicUploading(true);
    try {
      const uploaded = await uploadArchiveFile(file, {
        folder: 'danawarga/sinoman/public-music',
      });
      updatePublicMusic({
        ...uploaded,
        id: uid('music'),
        title: file.name,
      });
    } catch (error) {
      alert(error?.message || 'Gagal mengupload musik landing page.');
    } finally {
      setMusicUploading(false);
    }
  }

  function submit(e) {
    e.preventDefault();
    const rtList = normalizeRtList(draft.rtList);
    onSave({
      ...draft,
      ketuaName: (draft.ketuaName || '').trim() || 'Ketua Yayasan',
      bendaharaName: (draft.bendaharaName || '').trim() || 'Bendahara',
      pin: String(getPengurusUserPin()).trim() || DEFAULT_PIN,
      iuranBulanan: Number(draft.iuranBulanan) || 0,
      monthlyDuesStartPeriod: String(draft.monthlyDuesStartPeriod || today().slice(0, 7)).slice(0, 7),
      iuranPemeliharaan: Number(draft.iuranPemeliharaan) || 0,
      maintenanceStartYear: Number(draft.maintenanceStartYear || draft.tahunMulaiPemeliharaan || currentYear()) || currentYear(),
      hargaLahan: Number(draft.hargaLahan) || 0,
      rtList,
      users: ensureSinomanUsers(draft.users, rtList),
    });
    setSaved(true);
    setTimeout(() => setSaved(false), 1600);
  }

  function resetTestingData() {
    if (resetText !== 'RESET SINOMAN') return;
    const confirmed = window.confirm('Reset data testing Sinoman? Data anggota, makam, kas, iuran, tunggakan, transaksi, dan arsip akan dihapus. Pengaturan dan PIN tetap dipertahankan.');
    if (!confirmed) return;
    onResetTestingData?.();
    setResetText('');
  }

  function resetFinancialData() {
    if (financialResetText !== 'RESET KAS') return;
    const confirmed = window.confirm('Reset transaksi keuangan Sinoman? Daftar anggota, pengaturan, dan PIN tetap dipertahankan. Data kas, iuran, pembelian lahan, dan tagihan pemeliharaan akan dihapus.');
    if (!confirmed) return;
    onResetFinancialData?.();
    setFinancialResetText('');
  }

  function importMembers() {
    if (!importFile) return;
    const confirmed = window.confirm(importMode === 'replace'
      ? 'Import mode REPLACE akan mengganti daftar anggota dan menghapus data operasional terkait seperti kas, iuran, makam, tunggakan, transaksi, serta arsip. Lanjutkan?'
      : 'Import mode APPEND akan menambahkan anggota baru dan melewati data yang terdeteksi sama. Lanjutkan?');
    if (!confirmed) return;
    onImportMembers?.({ file: importFile, mode: importMode });
    setImportFile(null);
  }

  function restoreData() {
    if (!restoreFile) return;
    const confirmed = window.confirm('Restore backup lengkap akan mengganti SEMUA data Sinoman saat ini, termasuk pengaturan, PIN, anggota, makam, kas, iuran, arsip, inventaris, dan agenda. Lanjutkan?');
    if (!confirmed) return;
    onRestoreData?.(restoreFile);
    setRestoreFile(null);
  }

  function toggleDeveloperMode() {
    const nextValue = !developerModeEnabled;
    if (nextValue) {
      const password = window.prompt('Password Developer Mode');
      if (password !== SINOMAN_SECURITY_PASSWORD) {
        alert('Password tidak sesuai.');
        return;
      }
    }
    const nextDraft = {
      ...draft,
      developerMode: nextValue,
      auditMetadata: {
        ...(draft.auditMetadata || {}),
        memberDeleteEnabled: nextValue ? draft.auditMetadata?.memberDeleteEnabled === true : false,
      },
    };
    setDraft(nextDraft);
    saveDraftSettings(nextDraft);
  }

  function toggleMemberDeleteEnabled() {
    const nextValue = !(draft.auditMetadata?.memberDeleteEnabled === true);
    const confirmed = nextValue
      ? window.confirm('Aktifkan tombol Hapus Anggota? Fitur ini berbahaya dan hanya untuk perbaikan data yang benar-benar diperlukan.')
      : true;
    if (!confirmed) return;
    const nextDraft = {
      ...draft,
      auditMetadata: {
        ...(draft.auditMetadata || {}),
        memberDeleteEnabled: nextValue,
      },
    };
    setDraft(nextDraft);
    saveDraftSettings(nextDraft);
  }

  function unlockPinSettings() {
    const password = window.prompt('Password pengaturan PIN');
    if (password !== SINOMAN_SECURITY_PASSWORD) {
      alert('Password tidak sesuai.');
      return;
    }
    setPinSettingsUnlocked(true);
  }

  return (
    <section className="panel narrow-panel">
      <h2>Identitas dan Akses</h2>
      <form className="settings-panel" onSubmit={submit}>
        <Field label="Nama Yayasan"><input value={draft.nama} onChange={(e) => setDraft({ ...draft, nama: e.target.value })} /></Field>
        <Field label="Keterangan"><input value={draft.periode} onChange={(e) => setDraft({ ...draft, periode: e.target.value })} /></Field>
        <Field label="Nama Ketua Yayasan"><input value={draft.ketuaName || ''} onChange={(e) => setDraft({ ...draft, ketuaName: e.target.value })} /></Field>
        <Field label="Nama Bendahara"><input value={draft.bendaharaName || ''} onChange={(e) => setDraft({ ...draft, bendaharaName: e.target.value })} /></Field>
        <div className="heirs-section settings-payment-panel">
          <strong className="section-label">Rekening Setoran Koordinator</strong>
          <p className="helper-text">Data ini muncul saat koordinator memilih metode transfer atau QRIS ketika setor ke bendahara.</p>
          <Field label="Nama Bank">
            <input
              value={settlementSettings.bank || ''}
              onChange={(e) => updateSettlementSettings({ bank: e.target.value })}
              placeholder="Contoh: BSI / BCA / Mandiri"
            />
          </Field>
          <Field label="Nomor Rekening">
            <input
              value={settlementSettings.accountNumber || ''}
              onChange={(e) => updateSettlementSettings({ accountNumber: e.target.value })}
              placeholder="Nomor rekening bendahara/yayasan"
            />
          </Field>
          <Field label="Nama Pemilik Rekening">
            <input
              value={settlementSettings.accountName || ''}
              onChange={(e) => updateSettlementSettings({ accountName: e.target.value })}
              placeholder="a.n. ..."
            />
          </Field>
          <div className="settings-qris-row">
            <div className="settings-qris-preview">
              {settlementQrisUrl ? (
                <img src={settlementQrisUrl} alt="QRIS Setoran Bendahara" loading="eager" decoding="async" />
              ) : (
                <span>QRIS belum diupload</span>
              )}
            </div>
            <label className="small-button ghost settings-qris-upload">
              {qrisUploading ? 'Mengupload...' : settlementQrisUrl ? 'Ganti QRIS' : 'Upload QRIS'}
              <input
                type="file"
                accept="image/*"
                disabled={qrisUploading}
                onChange={(e) => uploadSettlementQris(e.target.files?.[0])}
              />
            </label>
            {settlementQrisUrl && (
              <button type="button" className="small-button danger" onClick={() => updateSettlementSettings({ qris: null })}>
                Hapus QRIS
              </button>
            )}
          </div>
        </div>
        <div className="heirs-section settings-payment-panel">
          <strong className="section-label">Slideshow Landing Page</strong>
          <p className="helper-text">Foto ini tampil di slideshow halaman /sinoman. Upload tersimpan ke Cloudinary, lalu klik Simpan Pengaturan agar aktif.</p>
          <div className="settings-slide-grid">
            {publicSlides.map((slide, index) => {
              const imageUrl = resolveCloudMediaUrl(slide.media || slide.src || slide.url || slide, 'thumb') || resolveCloudMediaUrl(slide.media || slide.src || slide.url || slide);
              return (
                <div className="settings-slide-card" key={slide.id || imageUrl || index}>
                  {imageUrl ? (
                    <img src={imageUrl} alt="" loading="lazy" />
                  ) : (
                    <span>Foto tidak terbaca</span>
                  )}
                  <button type="button" className="small-button danger" onClick={() => removePublicSlide(slide.id)}>
                    Hapus
                  </button>
                </div>
              );
            })}
            {!publicSlides.length && (
              <div className="settings-slide-empty">Belum ada foto slideshow dari setting. Landing page masih memakai foto bawaan aplikasi.</div>
            )}
          </div>
          <label className="small-button ghost settings-qris-upload">
            {slideUploading ? 'Mengupload...' : 'Upload Foto Slideshow'}
            <input
              type="file"
              accept="image/*"
              disabled={slideUploading}
              onChange={(e) => uploadPublicSlide(e.target.files?.[0])}
            />
          </label>
        </div>
        <div className="heirs-section settings-payment-panel">
          <strong className="section-label">Musik Landing Page</strong>
          <p className="helper-text">Upload musik mars/himne Sinoman. Landing page akan mencoba memutar otomatis; jika diblok browser, warga bisa menekan tombol musik di hero.</p>
          <div className="settings-music-card">
            <div>
              <strong>{publicMusic?.title || publicMusic?.filename || 'Belum ada musik'}</strong>
              {publicMusicUrl && <span>{formatBytes(publicMusic?.bytes || 0)} | {String(publicMusic?.format || 'audio').toUpperCase()}</span>}
            </div>
            {publicMusicUrl && (
              <audio src={publicMusicUrl} controls preload="metadata" />
            )}
          </div>
          <div className="settings-inline-actions">
            <label className="small-button ghost settings-qris-upload">
              {musicUploading ? 'Mengupload...' : publicMusicUrl ? 'Ganti Musik' : 'Upload Musik'}
              <input
                type="file"
                accept="audio/*,.mp3,.m4a,.aac,.ogg,.wav"
                disabled={musicUploading}
                onChange={(e) => uploadPublicMusic(e.target.files?.[0])}
              />
            </label>
            {publicMusicUrl && (
              <button type="button" className="small-button danger" onClick={() => updatePublicMusic(null)}>
                Hapus Musik
              </button>
            )}
          </div>
        </div>
        <Field label="Daftar RT">
          <input
            value={Array.isArray(draft.rtList) ? draft.rtList.join(', ') : draft.rtList || ''}
            onChange={(e) => setDraft({ ...draft, rtList: e.target.value })}
            placeholder="01, 02, 03"
          />
        </Field>
        <Field label="Iuran Bulanan Default"><input type="number" value={draft.iuranBulanan} onChange={(e) => setDraft({ ...draft, iuranBulanan: e.target.value })} /></Field>
        <Field label="Mulai Iuran Bulanan"><input type="month" value={draft.monthlyDuesStartPeriod || today().slice(0, 7)} onChange={(e) => setDraft({ ...draft, monthlyDuesStartPeriod: e.target.value })} /></Field>
        <Field label="Tahun Mulai Iuran Pemeliharaan"><input type="number" value={draft.maintenanceStartYear || currentYear()} onChange={(e) => setDraft({ ...draft, maintenanceStartYear: e.target.value })} /></Field>
        <Field label="Iuran Pemeliharaan per Tahun"><input type="number" value={draft.iuranPemeliharaan} onChange={(e) => setDraft({ ...draft, iuranPemeliharaan: e.target.value })} /></Field>
        <Field label="Harga Lahan Default"><input type="number" value={draft.hargaLahan ?? 3500000} onChange={(e) => setDraft({ ...draft, hargaLahan: e.target.value })} /></Field>
        <div className="heirs-section">
          <div className="section-title-row">
            <strong className="section-label">User dan PIN</strong>
            <button type="button" className="small-button ghost" onClick={pinSettingsUnlocked ? () => setPinSettingsUnlocked(false) : unlockPinSettings}>
              {pinSettingsUnlocked ? 'Kunci PIN' : 'Buka Kunci PIN'}
            </button>
          </div>
          {!pinSettingsUnlocked && <p className="helper-text">PIN disamarkan. Buka kunci untuk mengubah PIN pengurus, bendahara, dan koordinator.</p>}
          {nonCoordinatorUsers.map((user) => (
            <div className="heir-card" key={user.id}>
              <Field label="Nama User"><input value={user.name} onChange={(e) => updateDraftUser(user.id, { name: e.target.value })} /></Field>
              <Field label="Role"><input value={user.role} disabled /></Field>
              <Field label="PIN">
                <input
                  value={user.pin}
                  type={pinSettingsUnlocked ? 'text' : 'password'}
                  disabled={!pinSettingsUnlocked}
                  onChange={(e) => updateDraftUser(user.id, { pin: e.target.value })}
                />
              </Field>
            </div>
          ))}
          {coordinatorUsers.length > 0 && (
            <div className="heir-card">
              <Field label="Pilih Koordinator RT">
                <FilterDropdown
                  label="Pilih koordinator RT"
                  value={selectedCoordinator?.id || ''}
                  options={coordinatorUsers.map((user) => ({ value: user.id, label: `RT ${user.rtScope}` }))}
                  onChange={setSelectedCoordinatorId}
                />
              </Field>
              <Field label="Nama User"><input value={selectedCoordinator?.name || ''} onChange={(e) => updateDraftUser(selectedCoordinator.id, { name: e.target.value })} /></Field>
              <Field label="Role"><input value={selectedCoordinator?.role || 'koordinator'} disabled /></Field>
              <Field label="RT"><input value={`RT ${selectedCoordinator?.rtScope || '-'}`} disabled /></Field>
              <Field label="PIN">
                <input
                  value={selectedCoordinator?.pin || ''}
                  type={pinSettingsUnlocked ? 'text' : 'password'}
                  disabled={!pinSettingsUnlocked}
                  onChange={(e) => updateDraftUser(selectedCoordinator.id, { pin: e.target.value })}
                />
              </Field>
            </div>
          )}
        </div>
        <button type="submit" className="primary-button">Simpan Pengaturan</button>
        {saved && <p className="save-note">Pengaturan tersimpan.</p>}
      </form>
      {onSaveOpeningBalance && (
        <div className="heirs-section settings-action-panel">
          <strong className="section-label">Saldo Awal Kas</strong>
          <OpeningBalanceForm transactions={transactions} onSave={onSaveOpeningBalance} />
        </div>
      )}
      {developerModeEnabled && (onBackupData || onRestoreData) && (
        <div className="heirs-section settings-action-panel">
          <strong className="section-label">Backup dan Restore Data</strong>
          <p style={{ color: '#475569', fontSize: '13px', lineHeight: 1.55, margin: 0 }}>
            Backup menyimpan seluruh data Sinoman termasuk pengaturan, PIN, anggota, makam, kas, iuran, arsip, inventaris, dan agenda.
          </p>
          <div className="sinoman-admin-actions">
            {onBackupData && (
              <button type="button" className="small-button ghost" onClick={onBackupData}>
                Backup Semua Data
              </button>
            )}
          </div>
          {onRestoreData && (
            <div className="heir-card">
              <Field label="File Backup JSON">
                <input
                  type="file"
                  accept=".json,application/json"
                  onChange={(event) => setRestoreFile(event.target.files?.[0] || null)}
                />
              </Field>
              <button type="button" className="danger-button" disabled={!restoreFile} onClick={restoreData}>
                Restore Semua Data
              </button>
            </div>
          )}
        </div>
      )}
      {developerModeEnabled && (onExportMemberTemplate || onExportMembers || onImportMembers) && (
        <div className="heirs-section settings-action-panel">
          <strong className="section-label">Import dan Export Anggota</strong>
          <p style={{ color: '#475569', fontSize: '13px', lineHeight: 1.55, margin: 0 }}>
            Import memakai CSV. Untuk file Excel, simpan dulu sebagai CSV dari Excel, lalu pilih mode append atau replace.
          </p>
          <div className="sinoman-admin-actions">
            {onExportMemberTemplate && (
              <button type="button" className="small-button" onClick={onExportMemberTemplate}>
                Download Template CSV
              </button>
            )}
            {onExportMembers && (
              <button type="button" className="small-button ghost" onClick={onExportMembers}>
                Export Anggota CSV
              </button>
            )}
          </div>
          {onImportMembers && (
            <div className="heir-card">
              <Field label="Mode Import">
                <FilterDropdown
                  label="Mode import anggota"
                  value={importMode}
                  options={[
                    { value: 'append', label: 'Append - tambah data' },
                    { value: 'replace', label: 'Replace - ganti semua anggota' },
                  ]}
                  onChange={setImportMode}
                />
              </Field>
              <Field label="File CSV">
                <input
                  type="file"
                  accept=".csv,text/csv"
                  onChange={(event) => setImportFile(event.target.files?.[0] || null)}
                />
              </Field>
              <button type="button" className="primary-button" disabled={!importFile} onClick={importMembers}>
                Import Anggota
              </button>
            </div>
          )}
        </div>
      )}
      {developerModeEnabled && onResetFinancialData && (
        <div className="heirs-section settings-action-panel" style={{ borderColor: '#fde68a', background: '#fffbeb' }}>
          <strong className="section-label" style={{ color: '#92400e' }}>Reset Transaksi Keuangan</strong>
          <p style={{ color: '#78350f', fontSize: '13px', lineHeight: 1.55, margin: 0 }}>
            Menghapus kas, iuran bulanan, pembayaran lahan, dan tagihan pemeliharaan. Daftar anggota, pengaturan, PIN, dan data makam tidak dihapus.
          </p>
          <Field label="Ketik RESET KAS untuk konfirmasi">
            <input value={financialResetText} onChange={(e) => setFinancialResetText(e.target.value)} placeholder="RESET KAS" />
          </Field>
          <button type="button" className="danger-button" disabled={financialResetText !== 'RESET KAS'} onClick={resetFinancialData}>
            Reset Transaksi Keuangan
          </button>
        </div>
      )}
      {developerModeEnabled && onResetTestingData && (
        <div className="heirs-section settings-action-panel" style={{ borderColor: '#fecaca', background: '#fff1f2' }}>
          <strong className="section-label" style={{ color: '#be123c' }}>Reset Data Testing</strong>
          <p style={{ color: '#7f1d1d', fontSize: '13px', lineHeight: 1.55, margin: 0 }}>
            Menghapus data operasional Sinoman: anggota, makam, kas, iuran, tunggakan, transaksi, arsip, dan data terkait. Pengaturan, role, dan PIN tetap dipertahankan.
          </p>
          <Field label="Ketik RESET SINOMAN untuk konfirmasi">
            <input value={resetText} onChange={(e) => setResetText(e.target.value)} placeholder="RESET SINOMAN" />
          </Field>
          <button type="button" className="danger-button" disabled={resetText !== 'RESET SINOMAN'} onClick={resetTestingData}>
            Reset Data Testing
          </button>
        </div>
      )}
      <div className="heirs-section settings-action-panel">
        <label className="check-row payer-row">
          <input type="checkbox" checked={developerModeEnabled} onChange={toggleDeveloperMode} />
          <span>Developer Mode</span>
        </label>
        {developerModeEnabled && (
          <label className="check-row payer-row">
            <input type="checkbox" checked={draft.auditMetadata?.memberDeleteEnabled === true} onChange={toggleMemberDeleteEnabled} />
            <span>Tampilkan tombol Hapus Anggota</span>
          </label>
        )}
      </div>
    </section>
  );
}

function TransactionList({ transactions, settings = {} }) {
  const [receiptId, setReceiptId] = useState('');
  const [page, setPage] = useState(1);
  const pageSize = 10;
  if (!transactions.length) return <div className="empty-state">Belum ada transaksi.</div>;

  const totalPages = Math.max(1, Math.ceil(transactions.length / pageSize));
  const currentPage = Math.min(page, totalPages);
  const startIndex = (currentPage - 1) * pageSize;
  const visibleTransactions = transactions.slice(startIndex, startIndex + pageSize);
  const pageNumbers = Array.from({ length: totalPages }, (_, index) => index + 1).filter((number) => (
    totalPages <= 5 || number === 1 || number === totalPages || Math.abs(number - currentPage) <= 1
  ));
  const goToPage = (nextPage) => {
    setReceiptId('');
    setPage(Math.max(1, Math.min(totalPages, nextPage)));
  };

  return (
    <>
      <div className="transaction-list">
        {visibleTransactions.map((trx) => (
          <article key={trx.id} className="transaction-row">
            <div className={`trx-head ${trx.type}`}>
              <div className={`type-pill ${trx.type}`}>{trx.type === 'in' ? 'Masuk' : 'Keluar'}</div>
              <div className={`trx-amount ${trx.type}`}>
                {trx.type === 'out' ? '-' : '+'}{uang(trx.amount)}
              </div>
            </div>
            <div className="trx-main">
              <strong>{trx.description}</strong>
              <span>
                {trx.date} | {trx.category}
                {trx.period ? ` | ${/^\d{4}$/.test(String(trx.period)) ? 'Tahun' : 'Periode'}: ${trx.period}` : ''}
                {trx.officer ? ` | ${trx.officer}` : ''}
              </span>
            </div>
            {(trx.category === 'Setoran Iuran RT' || trx.category === 'Pembelian Lahan Makam' || trx.receipt) && (
              <button className="small-button ghost" onClick={() => setReceiptId(receiptId === trx.id ? '' : trx.id)}>
                Tanda Terima
              </button>
            )}
            {receiptId === trx.id && (
              <ReceiptPanel transaction={trx} settings={settings} />
            )}
          </article>
        ))}
      </div>
      {totalPages > 1 && (
        <div className="pagination-bar">
          <span className="pagination-info">
            Menampilkan {startIndex + 1}-{Math.min(startIndex + pageSize, transactions.length)} dari {transactions.length} transaksi
          </span>
          <div className="pagination-pages" aria-label="Halaman transaksi">
            <button type="button" className="page-button" disabled={currentPage === 1} onClick={() => goToPage(currentPage - 1)}>
              Sebelumnya
            </button>
            {pageNumbers.map((number, index) => (
              <button
                key={`${number}-${index}`}
                type="button"
                className={`page-button ${number === currentPage ? 'is-active' : ''}`}
                onClick={() => goToPage(number)}
              >
                {number}
              </button>
            ))}
            <button type="button" className="page-button" disabled={currentPage === totalPages} onClick={() => goToPage(currentPage + 1)}>
              Berikutnya
            </button>
          </div>
        </div>
      )}
    </>
  );
}

function ReceiptPanel({ transaction, settings = {} }) {
  const isRtReceipt = transaction.category === 'Setoran Iuran RT';
  const payerLabel = transaction.coordinator || transaction.payer || (transaction.rt ? `Koordinator RT ${transaction.rt}` : '-');
  const receiverName = transaction.officer && transaction.officer !== 'Bendahara'
    ? transaction.officer
    : settings.bendaharaName || transaction.officer || 'Bendahara';
  const receiptContext = [
    transaction.rt ? `RT ${transaction.rt}` : '',
    transaction.period ? `${/^\d{4}$/.test(String(transaction.period)) ? 'Tahun' : 'Periode'} ${transaction.period}` : '',
  ].filter(Boolean).join(' | ');
  const receiptText = [
    '*TANDA TERIMA SETORAN*',
    'Yayasan Sinoman Rajawali',
    '',
    `Tanggal: ${transaction.date}`,
    `Jenis: ${transaction.category || '-'}`,
    receiptContext ? `Keterangan: ${receiptContext}` : `Keterangan: ${transaction.description || '-'}`,
    isRtReceipt ? `Jumlah anggota: ${transaction.memberCount || '-'}` : `Uraian: ${transaction.description || '-'}`,
    `Total setoran: ${rupiah.format(transaction.amount)}`,
    `Penyetor: ${payerLabel}`,
    `Diterima oleh: ${receiverName}`,
    '',
    'Terima kasih.',
    'Powered by danawarga.id',
  ].join('\n');
  const waUrl = `https://wa.me/?text=${encodeURIComponent(receiptText)}`;
  const downloadPdf = async () => {
    try {
      const logoImage = await loadPdfLogoImage('/logo-sinoman.png');
      const blob = createReceiptPdf(transaction, settings, logoImage);
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `tanda-terima-rt-${transaction.rt || 'x'}-${transaction.period || transaction.date}.pdf`;
      link.rel = 'noopener';
      link.style.display = 'none';
      document.body.appendChild(link);
      if ('download' in link) {
        link.click();
      } else {
        window.open(url, '_blank', 'noopener,noreferrer');
      }
      link.remove();

      setTimeout(() => {
        URL.revokeObjectURL(url);
      }, 3000);
    } catch (error) {
      console.error('Gagal membuat PDF tanda terima:', error);
      alert('PDF belum bisa dibuat. Coba ulangi atau buka dari browser lain.');
    }
  };

  return (
    <div className="receipt-panel">
      <strong>Tanda Terima Setoran</strong>
      <span>{transaction.date} | {transaction.category || 'Transaksi'}{receiptContext ? ` | ${receiptContext}` : ''}</span>
      <span>{transaction.description || `${transaction.itemCount || transaction.memberCount || '-'} item`} | {uang(transaction.amount)}</span>
      <div className="receipt-actions">
        <button type="button" onClick={downloadPdf}>Unduh PDF</button>
        <a href={waUrl} target="_blank" rel="noreferrer">Kirim WA</a>
      </div>
    </div>
  );
}

function createPdfFromStreams(streams, imageObject = null) {
  const fontObjectId = 3;
  const imageObjectId = imageObject ? 4 : null;
  const firstPageObjectId = imageObject ? 5 : 4;
  const pageObjects = streams.map((stream, index) => ({
    pageId: firstPageObjectId + (index * 2),
    contentId: firstPageObjectId + 1 + (index * 2),
    stream,
  }));
  const pageKids = pageObjects.map((page) => `${page.pageId} 0 R`).join(' ');
  const objects = [
    textBytes(`1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n`),
    textBytes(`2 0 obj\n<< /Type /Pages /Kids [${pageKids}] /Count ${streams.length} >>\nendobj\n`),
    textBytes(`${fontObjectId} 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n`),
  ];

  if (imageObject) {
    objects.push(concatBytes([
      textBytes(`${imageObjectId} 0 obj\n<< /Type /XObject /Subtype /Image /Width ${imageObject.width} /Height ${imageObject.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${imageObject.bytes.length} >>\nstream\n`),
      imageObject.bytes,
      textBytes('\nendstream\nendobj\n'),
    ]));
  }

  pageObjects.forEach((page) => {
    const streamBytes = textBytes(page.stream);
    const xObjectResource = imageObject ? ` /XObject << /Logo ${imageObjectId} 0 R >>` : '';
    objects.push(textBytes(`${page.pageId} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 ${fontObjectId} 0 R >>${xObjectResource} >> /Contents ${page.contentId} 0 R >>\nendobj\n`));
    objects.push(textBytes(`${page.contentId} 0 obj\n<< /Length ${streamBytes.length} >>\nstream\n${page.stream}\nendstream\nendobj\n`));
  });

  const parts = [textBytes('%PDF-1.4\n')];
  const offsets = [0];
  objects.forEach((object) => {
    offsets.push(parts.reduce((sum, part) => sum + part.length, 0));
    parts.push(object);
  });
  let pdf = '';
  const body = concatBytes(parts);
  const xrefOffset = body.length;
  pdf += `xref\n0 ${objects.length + 1}\n`;
  pdf += '0000000000 65535 f \n';
  offsets.slice(1).forEach((offset) => {
    pdf += `${String(offset).padStart(10, '0')} 00000 n \n`;
  });
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`;
  return new Blob([body, textBytes(pdf)], { type: 'application/pdf' });
}

function createSignatureQrPayload({ organizationName, role, name, documentName, reference, date }) {
  return [
    'SINOMAN_SIGNATURE',
    `YAYASAN=${organizationName || 'Yayasan Sinoman Rajawali'}`,
    `DOKUMEN=${documentName || '-'}`,
    `REFERENSI=${reference || '-'}`,
    `JABATAN=${role || '-'}`,
    `NAMA=${name || '-'}`,
    `TANGGAL=${date || today()}`,
  ].join('\n');
}

function qrPdfCommands(value, x, y, size) {
  const qr = QRCodeLib.create(value || '-', { errorCorrectionLevel: 'M' });
  const matrixSize = qr.modules.size;
  const modules = qr.modules.data;
  const cellSize = size / matrixSize;
  const commands = [
    `q 1 g ${x - 2} ${y - 2} ${size + 4} ${size + 4} re f 0.8 G 0.3 w ${x - 2} ${y - 2} ${size + 4} ${size + 4} re S 0 g`,
  ];
  modules.forEach((isDark, index) => {
    if (!isDark) return;
    const col = index % matrixSize;
    const row = Math.floor(index / matrixSize);
    const px = x + (col * cellSize);
    const py = y + ((matrixSize - row - 1) * cellSize);
    commands.push(`${px.toFixed(2)} ${py.toFixed(2)} ${Math.max(cellSize, 0.6).toFixed(2)} ${Math.max(cellSize, 0.6).toFixed(2)} re f`);
  });
  commands.push('Q');
  return commands.join('\n');
}

function createReportPdf({
  organizationName,
  ketuaName,
  bendaharaName,
  logoImage,
  formattedPeriod,
  reportMode,
  beginningBalance,
  totalInflow,
  totalOutflow,
  endingBalance,
  transactionCount,
  categorySummary,
  inflows,
  outflows,
}) {
  const sanitize = (value) => String(value ?? '-')
    .normalize('NFKD')
    .replace(/[^\x20-\x7E]/g, '')
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)');
  const money = (value) => rupiah.format(Number(value || 0)).replace(/\u00a0/g, ' ');
  const fit = (value, length = 28) => {
    const clean = sanitize(value);
    return clean.length > length ? `${clean.slice(0, Math.max(0, length - 3))}...` : clean;
  };
  const reportDate = new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });
  const signedKetuaName = ketuaName || 'Ketua Yayasan';
  const signedBendaharaName = bendaharaName || 'Bendahara';
  const documentName = `Laporan Kas ${formattedPeriod}`;
  const streams = [];
  let text = [];
  let y = 792;
  let page = 0;
  const add = (value, x, size = 9) => {
    text.push(`BT /F1 ${size} Tf ${x} ${y} Td (${sanitize(value)}) Tj ET`);
  };
  const addAt = (value, x, yPosition, size = 9) => {
    text.push(`BT /F1 ${size} Tf ${x} ${yPosition} Td (${sanitize(value)}) Tj ET`);
  };
  const wrap = (value, maxChars = 48) => {
    const words = sanitize(value).split(/\s+/).filter(Boolean);
    if (!words.length) return ['-'];
    const lines = [];
    let currentLine = '';
    words.forEach((word) => {
      const candidate = currentLine ? `${currentLine} ${word}` : word;
      if (candidate.length <= maxChars || !currentLine) {
        currentLine = candidate;
        return;
      }
      lines.push(currentLine);
      currentLine = word;
    });
    if (currentLine) lines.push(currentLine);
    return lines;
  };
  const line = (x1, y1, x2, y2, width = '0.3') => {
    text.push(`${width} w ${x1} ${y1} m ${x2} ${y2} l S`);
  };
  const rect = (x, yPosition, width, height, fill = false, gray = '0.95') => {
    if (fill) {
      text.push(`${gray} g ${x} ${yPosition} ${width} ${height} re f 0 g`);
    } else {
      text.push(`0.3 w ${x} ${yPosition} ${width} ${height} re S`);
    }
  };
  const addFooter = () => {
    text.push('BT /F1 7 Tf 56 34 Td (Dokumen ini dibuat otomatis oleh aplikasi Sinoman. Powered by danawarga.id) Tj ET');
  };
  const newPage = () => {
    if (text.length) {
      addFooter();
      streams.push(text.join('\n'));
    }
    page += 1;
    text = [];
    y = 792;
    if (logoImage) {
      text.push('q 34 0 0 34 56 762 cm /Logo Do Q');
    }
    add(String(organizationName || 'Yayasan Sinoman Rajawali').toUpperCase(), logoImage ? 108 : 56, 14);
    y -= 17;
    add(SINOMAN_HEADER_IDENTITY, logoImage ? 108 : 56, 8);
    y -= 17;
    line(56, y, 539, y, '0.8');
    y -= 6;
    line(56, y, 539, y, '0.3');
    y -= 30;
    add('LAPORAN KAS BULANAN', 196, 16);
    y -= 19;
    add(`Periode: ${formattedPeriod}`, 56, 9);
    add(`Jenis: ${reportMode === 'summary' ? 'Ringkasan per Kategori' : 'Rincian Transaksi'}`, 230, 9);
    add(`Halaman ${page}`, 480, 9);
    y -= 24;
  };
  const ensureSpace = (height = 18) => {
    if (y - height < 56) newPage();
  };
  const row = (cells, xs, size = 8, height = 18) => {
    ensureSpace(height);
    cells.forEach((cell, index) => add(cell, xs[index], size));
    y -= height;
  };
  const tableHeader = (cells, xs, height = 20) => {
    ensureSpace(height);
    rect(56, y - 6, 483, height, true, '0.92');
    rect(56, y - 6, 483, height, false);
    cells.forEach((cell, index) => add(cell, xs[index], 8));
    y -= height;
    line(56, y + 8, 539, y + 8);
  };
  const tableRow = (cells, xs, height = 18) => {
    ensureSpace(height);
    cells.forEach((cell, index) => add(cell, xs[index], 7));
    line(56, y - 5, 539, y - 5, '0.2');
    y -= height;
  };
  const detailTableRow = (transaction, amountLabel = 'Nominal') => {
    void amountLabel;
    const descriptionLines = wrap(transaction.description || '-', 52);
    const rowHeight = Math.max(18, 8 + (descriptionLines.length * 9));
    ensureSpace(rowHeight);

    const topY = y;
    addAt(transaction.date || '-', 62, topY, 7);
    addAt(fit(transaction.category, 18), 122, topY, 7);
    descriptionLines.forEach((lineText, index) => {
      addAt(lineText, 222, topY - (index * 9), 7);
    });
    addAt(fit(transaction.officer, 12), 402, topY, 7);
    addAt(money(transaction.amount), 476, topY, 7);
    line(56, y - rowHeight + 6, 539, y - rowHeight + 6, '0.2');
    y -= rowHeight;
  };
  const addSummaryBoxes = () => {
    const boxes = [
      ['Saldo Awal', money(beginningBalance)],
      ['Kas Masuk', money(totalInflow)],
      ['Kas Keluar', money(totalOutflow)],
      ['Saldo Akhir', money(endingBalance)],
      ['Transaksi', String(transactionCount)],
    ];
    const boxWidth = 90;
    boxes.forEach(([label, value], index) => {
      const x = 56 + (index * 98);
      rect(x, y - 34, boxWidth, 42, true, index === 1 ? '0.94' : index === 2 ? '0.96' : '0.97');
      rect(x, y - 34, boxWidth, 42, false);
      text.push(`BT /F1 7 Tf ${x + 8} ${y - 7} Td (${sanitize(label)}) Tj ET`);
      text.push(`BT /F1 9 Tf ${x + 8} ${y - 24} Td (${sanitize(value)}) Tj ET`);
    });
    y -= 58;
  };
  const addSignatures = () => {
    ensureSpace(130);
    add(`Surabaya, ${reportDate}`, 392, 9);
    y -= 26;
    add('Mengetahui,', 92, 9);
    add('Bendahara,', 392, 9);
    y -= 15;
    add('Ketua Yayasan', 92, 9);
    text.push(qrPdfCommands(createSignatureQrPayload({
      organizationName,
      documentName,
      reference: formattedPeriod,
      role: 'Ketua Yayasan',
      name: signedKetuaName,
      date: reportDate,
    }), 120, y - 48, 42));
    text.push(qrPdfCommands(createSignatureQrPayload({
      organizationName,
      documentName,
      reference: formattedPeriod,
      role: 'Bendahara',
      name: signedBendaharaName,
      date: reportDate,
    }), 410, y - 48, 42));
    y -= 58;
    line(80, y, 220, y);
    line(360, y, 500, y);
    y -= 13;
    add(fit(signedKetuaName, 26), 92, 8);
    add(fit(signedBendaharaName, 26), 382, 8);
  };

  newPage();
  addSummaryBoxes();

  if (reportMode === 'summary') {
    row(['RINGKASAN PER KATEGORI'], [56], 11, 18);
    tableHeader(['Kategori', 'Jml', 'Kas Masuk', 'Kas Keluar', 'Saldo'], [62, 240, 292, 384, 476]);
    categorySummary.forEach((item) => {
      tableRow([
        fit(item.category, 32),
        String(item.count),
        money(item.inflow),
        money(item.outflow),
        money(item.balance),
      ], [62, 240, 292, 384, 476], 17);
    });
    rect(56, y - 5, 483, 20, true, '0.92');
    row(['TOTAL PERIODE', String(transactionCount), money(totalInflow), money(totalOutflow), money(totalInflow - totalOutflow)], [62, 240, 292, 384, 476], 8, 20);
  } else {
    const renderDetail = (title, rows, amountLabel) => {
      row([title], [56], 11, 20);
      tableHeader(['Tanggal', 'Kategori', 'Uraian', 'Petugas', amountLabel], [62, 122, 222, 402, 476]);
      rows.forEach((transaction) => {
        detailTableRow(transaction, amountLabel);
      });
    };
    renderDetail('RINCIAN PENERIMAAN', inflows, 'Nominal');
    y -= 12;
    renderDetail('RINCIAN PENGELUARAN', outflows, 'Nominal');
  }

  addSignatures();
  addFooter();
  streams.push(text.join('\n'));
  return createPdfFromStreams(streams, logoImage);
}

function createRtRecapPdf({
  organizationName,
  ketuaName,
  bendaharaName,
  logoImage,
  formattedPeriod,
  selectedPeriod,
  reportMode,
  rtRecap,
}) {
  const sanitize = (value) => String(value ?? '-')
    .normalize('NFKD')
    .replace(/[^\x20-\x7E]/g, '')
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)');
  const money = (value) => rupiah.format(Number(value || 0)).replace(/\u00a0/g, ' ');
  const fit = (value, length = 28) => {
    const clean = sanitize(value);
    return clean.length > length ? `${clean.slice(0, Math.max(0, length - 3))}...` : clean;
  };
  const reportDate = new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });
  const signedKetuaName = ketuaName || 'Ketua Yayasan';
  const signedBendaharaName = bendaharaName || 'Bendahara';
  const documentName = `Rekap RT ${rtRecap.rt} ${formattedPeriod}`;
  const streams = [];
  let text = [];
  let y = 792;
  let page = 0;
  const add = (value, x, size = 9) => {
    text.push(`BT /F1 ${size} Tf ${x} ${y} Td (${sanitize(value)}) Tj ET`);
  };
  const line = (x1, y1, x2, y2, width = '0.3') => {
    text.push(`${width} w ${x1} ${y1} m ${x2} ${y2} l S`);
  };
  const rect = (x, yPosition, width, height, fill = false, gray = '0.95') => {
    if (fill) {
      text.push(`${gray} g ${x} ${yPosition} ${width} ${height} re f 0 g`);
    } else {
      text.push(`0.3 w ${x} ${yPosition} ${width} ${height} re S`);
    }
  };
  const addFooter = () => {
    text.push('BT /F1 7 Tf 56 34 Td (Dokumen ini dibuat otomatis oleh aplikasi Sinoman. Powered by danawarga.id) Tj ET');
  };
  const newPage = () => {
    if (text.length) {
      addFooter();
      streams.push(text.join('\n'));
    }
    page += 1;
    text = [];
    y = 792;
    if (logoImage) {
      text.push('q 34 0 0 34 56 762 cm /Logo Do Q');
    }
    add(String(organizationName || 'Yayasan Sinoman Rajawali').toUpperCase(), logoImage ? 108 : 56, 14);
    y -= 17;
    add(SINOMAN_HEADER_IDENTITY, logoImage ? 108 : 56, 8);
    y -= 17;
    line(56, y, 539, y, '0.8');
    y -= 6;
    line(56, y, 539, y, '0.3');
    y -= 30;
    add('REKAP ANGGOTA DAN IURAN RT', 176, 15);
    y -= 19;
    add(`Periode: ${formattedPeriod}`, 56, 9);
    add(`RT: ${rtRecap.rt}`, 230, 9);
    add(`Halaman ${page}`, 480, 9);
    y -= 24;
  };
  const ensureSpace = (height = 18) => {
    if (y - height < 56) newPage();
  };
  const row = (cells, xs, size = 8, height = 18) => {
    ensureSpace(height);
    cells.forEach((cell, index) => add(cell, xs[index], size));
    y -= height;
  };
  const tableHeader = (cells, xs, height = 20) => {
    ensureSpace(height);
    rect(56, y - 6, 483, height, true, '0.92');
    rect(56, y - 6, 483, height, false);
    cells.forEach((cell, index) => add(cell, xs[index], 8));
    y -= height;
    line(56, y + 8, 539, y + 8);
  };
  const tableRow = (cells, xs, height = 18) => {
    ensureSpace(height);
    cells.forEach((cell, index) => add(cell, xs[index], 7));
    line(56, y - 5, 539, y - 5, '0.2');
    y -= height;
  };
  const addSummaryBoxes = () => {
    const boxes = [
      ['Total', rtRecap.summary.total],
      ['Aktif', rtRecap.summary.active],
      ['Pasif', rtRecap.summary.passive],
      ['Meninggal', rtRecap.summary.deceased],
      ['Iuran', money(rtRecap.summary.totalPaid)],
    ];
    boxes.forEach(([label, value], index) => {
      const x = 56 + (index * 98);
      rect(x, y - 34, 90, 42, true, index === 1 ? '0.94' : index === 3 ? '0.96' : '0.97');
      rect(x, y - 34, 90, 42, false);
      text.push(`BT /F1 7 Tf ${x + 8} ${y - 7} Td (${sanitize(label)}) Tj ET`);
      text.push(`BT /F1 9 Tf ${x + 8} ${y - 24} Td (${sanitize(value)}) Tj ET`);
    });
    y -= 58;
  };
  const addSignatures = () => {
    ensureSpace(130);
    add(`Surabaya, ${reportDate}`, 392, 9);
    y -= 26;
    add('Mengetahui,', 92, 9);
    add('Bendahara,', 392, 9);
    y -= 15;
    add('Ketua Yayasan', 92, 9);
    text.push(qrPdfCommands(createSignatureQrPayload({
      organizationName,
      documentName,
      reference: `${rtRecap.rt}-${selectedPeriod}`,
      role: 'Ketua Yayasan',
      name: signedKetuaName,
      date: reportDate,
    }), 120, y - 48, 42));
    text.push(qrPdfCommands(createSignatureQrPayload({
      organizationName,
      documentName,
      reference: `${rtRecap.rt}-${selectedPeriod}`,
      role: 'Bendahara',
      name: signedBendaharaName,
      date: reportDate,
    }), 410, y - 48, 42));
    y -= 58;
    line(80, y, 220, y);
    line(360, y, 500, y);
    y -= 13;
    add(fit(signedKetuaName, 26), 92, 8);
    add(fit(signedBendaharaName, 26), 382, 8);
  };

  newPage();
  addSummaryBoxes();
  row(['RINGKASAN RT'], [56], 11, 18);
  tableHeader(['Uraian', 'Jumlah'], [62, 442]);
  tableRow(['Wajib iuran aktif', String(rtRecap.summary.required)], [62, 442], 16);
  tableRow(['Sudah bayar periode ini', String(rtRecap.summary.paid)], [62, 442], 16);
  tableRow(['Aktif belum bayar bulan penuh', rtRecap.eligibleForArrears ? String(rtRecap.summary.unpaidRequired) : 'Belum dihitung'], [62, 442], 16);
  tableRow(['Pasif tapi bayar periode ini', String(rtRecap.passivePaidRows.length)], [62, 442], 16);
  tableRow(['Total iuran periode ini', money(rtRecap.summary.totalPaid)], [62, 442], 18);
  y -= 12;

  if (reportMode === 'summary') {
    row(['PASIF TAPI BAYAR IURAN'], [56], 11, 20);
    tableHeader(['Nomor', 'Nama', 'Periode', 'Nominal'], [62, 138, 372, 456]);
    (rtRecap.passivePaidRows.length ? rtRecap.passivePaidRows : [{ number: '-', name: 'Tidak ada data', amount: 0 }]).forEach((item) => {
      tableRow([fit(item.number, 12), fit(item.name, 34), selectedPeriod, item.amount ? money(item.amount) : '-'], [62, 138, 372, 456], 16);
    });
    y -= 10;
    row(['AKTIF BELUM BAYAR'], [56], 11, 20);
    tableHeader(['Nomor', 'Nama', 'Status', 'Keterangan'], [62, 138, 372, 430]);
    const unpaidRows = rtRecap.unpaidRequiredRows.length
      ? rtRecap.unpaidRequiredRows
      : [{ number: '-', name: rtRecap.eligibleForArrears ? 'Tidak ada data' : 'Bulan berjalan belum dihitung', status: '-', isPaid: false }];
    unpaidRows.forEach((item) => {
      tableRow([fit(item.number, 12), fit(item.name, 34), fit(item.status, 10), item.isPaid ? 'Sudah bayar' : 'Belum bayar'], [62, 138, 372, 430], 16);
    });
  } else {
    row(['RINCIAN ANGGOTA RT'], [56], 11, 20);
    tableHeader(['Nomor', 'Nama', 'Status', 'Bayar', 'Nominal'], [62, 132, 330, 400, 468]);
    rtRecap.rows.forEach((item) => {
      tableRow([
        fit(item.number, 12),
        fit(item.name, 30),
        fit(item.status, 10),
        item.isPaid ? 'Sudah' : '-',
        item.amount ? money(item.amount) : '-',
      ], [62, 132, 330, 400, 468], 16);
    });
  }

  addSignatures();
  addFooter();
  streams.push(text.join('\n'));
  return createPdfFromStreams(streams, logoImage);
}

function createReceiptPdf(transaction, settings = {}, logoImage = null) {
  const sanitize = (value) => String(value ?? '-')
    .normalize('NFKD')
    .replace(/[^\x20-\x7E]/g, '')
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)');
  const money = rupiah.format(transaction.amount).replace(/\u00a0/g, ' ');
  const isRtReceipt = transaction.category === 'Setoran Iuran RT';
  const receiptNo = `SIN-${transaction.rt || 'KAS'}-${transaction.period || transaction.date}-${String(transaction.id || '').slice(-5).toUpperCase()}`;
  const payerName = transaction.coordinator || transaction.payer || (transaction.rt ? `Koordinator RT ${transaction.rt}` : '-');
  const receiverName = transaction.officer && transaction.officer !== 'Bendahara'
    ? transaction.officer
    : settings.bendaharaName || transaction.officer || 'Bendahara';
  const organizationName = settings.nama || 'Yayasan Sinoman Rajawali';
  const rows = [
    ['Nomor', receiptNo],
    ['Tanggal', transaction.date],
    ['Jenis', transaction.category || '-'],
    [isRtReceipt ? 'RT' : 'Uraian', isRtReceipt ? transaction.rt || '-' : transaction.description || '-'],
    ['Periode/Tahun', transaction.period || '-'],
    ['Jumlah', isRtReceipt ? `${transaction.itemCount || transaction.memberCount || '-'} item` : '1 transaksi'],
    ['Total Setoran', money],
    ['Penyetor', payerName],
    ['Diterima Oleh', receiverName],
  ];

  const text = [];
  if (logoImage) {
    text.push('q 34 0 0 34 56 762 cm /Logo Do Q');
  }
  text.push(`BT /F1 14 Tf ${logoImage ? 108 : 56} 792 Td (${sanitize(organizationName).toUpperCase()}) Tj ET`);
  text.push(`BT /F1 8 Tf ${logoImage ? 108 : 56} 775 Td (${sanitize(SINOMAN_HEADER_IDENTITY)}) Tj ET`);
  text.push('0.8 w 56 752 m 539 752 l S');
  text.push('0.3 w 56 746 m 539 746 l S');
  text.push('BT /F1 18 Tf 196 714 Td (TANDA TERIMA SETORAN) Tj ET');
  text.push('0.8 w 50 226 495 454 re S');
  text.push('BT /F1 10 Tf 70 650 Td (Telah diterima setoran dengan rincian sebagai berikut:) Tj ET');
  rows.forEach(([label, value], index) => {
    const y = 622 - (index * 24);
    text.push(`BT /F1 10 Tf 70 ${y} Td (${sanitize(label)}) Tj ET`);
    text.push(`BT /F1 10 Tf 190 ${y} Td (:) Tj ET`);
    text.push(`BT /F1 10 Tf 210 ${y} Td (${sanitize(value)}) Tj ET`);
  });
  text.push('BT /F1 10 Tf 70 410 Td (Catatan:) Tj ET');
  text.push(`BT /F1 10 Tf 130 410 Td (${sanitize(transaction.description || transaction.category || 'Setoran')}) Tj ET`);
  text.push('BT /F1 10 Tf 380 390 Td (Penerima,) Tj ET');
  text.push(qrPdfCommands(createSignatureQrPayload({
    organizationName,
    documentName: 'Tanda Terima Setoran',
    reference: receiptNo,
    role: 'Bendahara',
    name: receiverName,
    date: transaction.date,
  }), 416, 344, 42));
  text.push('0.3 w 360 330 m 520 330 l S');
  text.push(`BT /F1 10 Tf 380 314 Td (${sanitize(receiverName)}) Tj ET`);
  text.push('BT /F1 8 Tf 56 56 Td (Dokumen ini dibuat otomatis oleh aplikasi Sinoman. Powered by danawarga.id) Tj ET');

  return createPdfFromStreams([text.join('\n')], logoImage);
}

export default function App() {
  const [state, setState] = useState(loadState);
  const [session, setSession] = useState(() => {
    try {
      const savedSession = JSON.parse(localStorage.getItem(SESSION_KEY) || 'null');
      return savedSession?.rtScope ? { ...savedSession, rtScope: normalizeRt(savedSession.rtScope) } : savedSession;
    } catch {
      return null;
    }
  });
  const [activeTab, setActiveTab] = useState('dashboard');
  const [cemeteryFilter, setCemeteryFilter] = useState('semua');
  const [memberFilterPreset, setMemberFilterPreset] = useState('');
  const [showMore, setShowMore] = useState(false);
  const [roleActionNote, setRoleActionNote] = useState('');

  const sortedTransactions = useMemo(
    () => [...state.transactions].sort(compareTransactionsNewestFirst(state.transactions)),
    [state.transactions],
  );

  const summary = useMemo(() => state.transactions.reduce(
    (acc, trx) => {
      const amount = Number(trx.amount);
      if (isOpeningBalanceTransaction(trx)) {
        acc.opening += trx.type === 'out' ? -amount : amount;
      } else if (trx.type === 'in') {
        acc.income += amount;
      } else if (trx.type === 'out') {
        acc.expense += amount;
      }
      acc.balance = acc.opening + acc.income - acc.expense;
      return acc;
    },
    { opening: 0, income: 0, expense: 0, balance: 0 },
  ), [state.transactions]);

  function persist(nextState) {
    setState(nextState);
    saveState(nextState);
  }

  function applyMemberUpdate(id, updates, requestUpdates = null) {
    const updatedMembers = state.members.map((member) => member.id === id ? { ...member, ...updates } : member);
    const targetMember = updatedMembers.find((member) => member.id === id);
    const hasStatusUpdate = Object.prototype.hasOwnProperty.call(updates, 'status');
    const targetGraveDraft = updates.status === 'meninggal' && updates.buriedAtRw04 !== false
      ? state.graves.find((grave) => grave.id === updates.graveId) || updates.graveDraft
      : null;
    let targetGraveWasFound = false;
    const updatedGraves = state.graves.map((grave) => {
      if (!hasStatusUpdate) return grave;
      if (updates.status === 'meninggal' && grave.memberId === id && grave.id !== updates.graveId) {
        return { ...grave, status: 'tersedia', memberId: '', occupantType: '', burialRecordId: '', deceasedName: '', deathDate: '', burialDate: '', heirName: '', heirPhone: '', heirs: [], maintenanceRequired: false, needsVerification: false };
      }
      if (grave.memberId === id && updates.status !== 'meninggal') {
        return { ...grave, status: 'tersedia', memberId: '', occupantType: '', burialRecordId: '', deceasedName: '', deathDate: '', burialDate: '', heirName: '', heirPhone: '', heirs: [], maintenanceRequired: false, needsVerification: false };
      }
      if (updates.status === 'meninggal' && targetGraveDraft && grave.id === updates.graveId) {
        targetGraveWasFound = true;
        return {
          ...grave,
          status: 'terpakai',
          memberId: id,
          occupantType: 'anggota',
          deceasedName: targetMember?.name || '',
          deathDate: updates.deathDate,
          burialDate: updates.deathDate,
          heirName: updates.heirName,
          heirPhone: updates.heirPhone,
          heirs: updates.heirs,
          maintenanceRequired: true,
          needsVerification: Boolean(updates.needsVerification),
          notes: updates.notes,
        };
      }
      return grave;
    });
    if (targetGraveDraft && !targetGraveWasFound) {
      updatedGraves.unshift({
        ...targetGraveDraft,
        status: 'terpakai',
        memberId: id,
        occupantType: 'anggota',
        deceasedName: targetMember?.name || '',
        deathDate: updates.deathDate,
        burialDate: updates.deathDate,
        heirName: updates.heirName,
        heirPhone: updates.heirPhone,
        heirs: updates.heirs,
        maintenanceRequired: true,
        needsVerification: Boolean(updates.needsVerification),
        notes: updates.notes,
      });
    }

    let updatedPurchases = state.purchases;
    if (updates.landStatus !== undefined || updates.landTotal !== undefined) {
      const existingPurchase = state.purchases.find((purchase) => purchase.memberId === id);
      if (!existingPurchase) {
        updatedPurchases = [
          {
            id: uid('beli'),
            memberId: id,
            date: targetMember?.joinedAt || today(),
            graveId: '',
            total: updates.landStatus === 'historical_paid' ? 0 : Number(updates.landTotal) || 0,
            paid: 0,
            paymentMode: updates.landStatus === 'historical_paid' ? 'historical_paid' : 'cicil',
            installments: 1,
            officer: 'Pengurus',
            notes: updates.landStatus === 'historical_paid' ? 'Lunas sebelum sistem' : 'Harga lahan disepakati, belum ada pembayaran',
          },
          ...state.purchases,
        ];
      } else {
        updatedPurchases = state.purchases.map((purchase) => {
          if (purchase.memberId === id) {
            if (updates.landStatus === 'historical_paid') {
              return { ...purchase, total: 0, paid: 0, paymentMode: 'historical_paid', notes: 'Lunas sebelum sistem' };
            }
            return {
              ...purchase,
              total: Number(updates.landTotal) || 0,
              paymentMode: 'cicil',
              notes: purchase.notes === 'Lunas sebelum sistem' ? 'Harga lahan disepakati, belum ada pembayaran' : purchase.notes,
            };
          }
          return purchase;
        });
      }
    }

    const memberChangeRequests = requestUpdates
      ? (state.memberChangeRequests || []).map((request) => (
          request.id === requestUpdates.id ? { ...request, ...requestUpdates.patch } : request
        ))
      : (state.memberChangeRequests || []);

    persist({ ...state, members: updatedMembers, graves: updatedGraves, purchases: updatedPurchases, memberChangeRequests });
  }

  function handleLogin(userId, pin, rtScope) {
    const selectedUser = state.settings.users.find((item) => item.id === userId);
    const user = selectedUser?.role === 'koordinator' || userId === 'usr_koordinator'
      ? state.settings.users.find((item) => item.role === 'koordinator' && item.rtScope === normalizeRt(rtScope)) || selectedUser
      : selectedUser;
    if (!user || pin !== user.pin) return false;
    const nextSession = { id: user.id, name: user.name, role: user.role, rtScope: user.role === 'koordinator' ? normalizeRt(user.rtScope || rtScope) : null };
    localStorage.setItem(SESSION_KEY, JSON.stringify(nextSession));
    setSession(nextSession);
    setActiveTab('dashboard');
    setShowMore(false);
    setRoleActionNote('');
    setCemeteryFilter('semua');
    setMemberFilterPreset('');
    return true;
  }

  function handleLogout() {
    localStorage.removeItem(SESSION_KEY);
    setRoleActionNote('');
    setSession(null);
  }

  function addDue(due) {
    if (due.batch) {
      const monthlyItems = (due.items || []).filter((item) => item.type === 'bulanan');
      const dueRows = monthlyItems.map((item) => ({
        id: uid('iur'),
        date: due.date,
        memberId: item.member.id,
        memberName: item.member.name,
        type: 'bulanan',
        period: due.period,
        amount: item.amount,
        payer: due.coordinator,
        officer: due.officer,
        notes: `Setoran RT ${due.rt}${due.notes ? ` - ${due.notes}` : ''}`,
        batchId: due.id,
        rt: due.rt,
      }));
      const totalAmount = (due.items || []).reduce((sum, item) => sum + (Number(item.amount) || 0), 0);
      const transaction = {
        id: uid('kas'),
        date: due.date,
        createdAt: new Date().toISOString(),
        type: 'in',
        category: 'Setoran Iuran RT',
        description: `Setoran RT ${due.rt} periode ${due.period}, ${monthlyItems.length} iuran bulanan`,
        amount: totalAmount,
        officer: due.officer,
        rt: due.rt,
        period: due.period,
        memberCount: dueRows.length,
        itemCount: (due.items || []).length,
        maintenanceCount: 0,
        coordinator: due.coordinator,
        receipt: true,
      };
      persist({
        ...state,
        dues: [...dueRows, ...state.dues],
        transactions: [transaction, ...state.transactions],
      });
      return;
    }
    const member = state.members.find((item) => item.id === due.memberId);
    const transaction = {
      id: uid('kas'),
      date: due.date,
      createdAt: new Date().toISOString(),
      type: 'in',
      category: due.type === 'pemeliharaan' ? 'Pemeliharaan Makam' : 'Iuran Bulanan',
      description: `${due.type === 'pemeliharaan' ? 'Pemeliharaan' : 'Iuran'} ${member?.number || ''} ${member?.name || ''}`,
      amount: due.amount,
      officer: due.officer,
    };
    persist({ ...state, dues: [due, ...state.dues], transactions: [transaction, ...state.transactions] });
  }

  function submitDuesCollection(batch) {
    persist({
      ...state,
      duesCollections: (state.duesCollections || []).some((item) => item.id === batch.id)
        ? (state.duesCollections || []).map((item) => (item.id === batch.id ? batch : item))
        : [batch, ...(state.duesCollections || [])],
    });
  }

  function acceptDuesCollection(batchId, depositorName = '') {
    const batch = (state.duesCollections || []).find((item) => item.id === batchId);
    if (!batch || batch.status !== 'submitted') return;
    const existingKeys = new Set((state.dues || [])
      .filter((due) => due.type === 'bulanan')
      .map((due) => `${due.memberId}:${due.period}`));
    const payableItems = (batch.items || []).filter((item) => !existingKeys.has(`${item.memberId}:${item.period}`));
    const skippedCount = (batch.items || []).length - payableItems.length;
    if (!payableItems.length) {
      alert('Setoran ini tidak punya item baru karena semua sudah tercatat lunas.');
      return;
    }
    const totalAmount = payableItems.reduce((sum, item) => sum + Number(item.amount || 0), 0);
    const confirmed = window.confirm([
      'Terima setoran koordinator ini?',
      '',
      `RT: ${batch.rt}`,
      `Item diterima: ${payableItems.length}`,
      skippedCount ? `Item dilewati karena sudah lunas: ${skippedCount}` : '',
      `Total uang: ${rupiah.format(totalAmount)}`,
      '',
      'Setelah diterima, histori iuran/pemeliharaan dan transaksi kas akan tercatat resmi.',
    ].filter(Boolean).join('\n'));
    if (!confirmed) return;
    const transactionId = uid('kas');
    const acceptedAt = new Date().toISOString();
    const finalDepositorName = depositorName.trim() || batch.coordinator || `Koordinator RT ${batch.rt}`;
    const paymentMethod = batch.paymentMethod === 'transfer' ? 'transfer' : 'cash';
    const paymentMethodLabel = paymentMethod === 'transfer' ? 'Transfer' : 'Cash';
    const dueRows = payableItems.map((item) => ({
      id: uid('iur'),
      date: today(),
      memberId: item.memberId,
      memberName: item.memberName,
      type: 'bulanan',
      period: item.period,
      amount: Number(item.amount || 0),
      payer: finalDepositorName,
      officer: session.name || 'Bendahara',
      notes: `Setoran koleksi RT ${batch.rt}${batch.notes ? ` - ${batch.notes}` : ''}`,
      batchId: batch.id,
      rt: batch.rt,
      auditMetadata: {
        paymentMethod,
        transferBank: batch.transferBank || '',
        transferAmount: batch.transferAmount || null,
        transferProof: batch.transferProof || null,
        depositorName: finalDepositorName,
        coordinator: batch.coordinator || '',
        batchId: batch.id,
      },
    }));
    const transaction = {
      id: transactionId,
      date: today(),
      createdAt: acceptedAt,
      type: 'in',
      category: 'Setoran Iuran RT',
      description: `Setoran koleksi iuran RT ${batch.rt} (${paymentMethodLabel}), ${payableItems.length} item`,
      amount: totalAmount,
      officer: session.name || 'Bendahara',
      rt: batch.rt,
      memberCount: new Set(payableItems.map((item) => item.memberId)).size,
      itemCount: payableItems.length,
      maintenanceCount: 0,
      coordinator: finalDepositorName,
      receipt: true,
      auditMetadata: {
        paymentMethod,
        transferBank: batch.transferBank || '',
        transferAmount: batch.transferAmount || null,
        transferProof: batch.transferProof || null,
        batchId: batch.id,
      },
    };
    persist({
      ...state,
      dues: [...dueRows, ...state.dues],
      transactions: [transaction, ...state.transactions],
      duesCollections: (state.duesCollections || []).map((item) => (
        item.id === batch.id
          ? { ...item, status: 'accepted', acceptedAt, acceptedBy: session.name || 'Bendahara', depositorName: finalDepositorName, transactionId, acceptedItems: payableItems.length, skippedItems: skippedCount }
          : item
      )),
    });
  }

  function rejectDuesCollection(batchId) {
    const batch = (state.duesCollections || []).find((item) => item.id === batchId);
    if (!batch || batch.status !== 'submitted') return;
    const confirmed = window.confirm('Tolak setoran ini? Item iuran akan terbuka lagi untuk dikirim ulang oleh koordinator.');
    if (!confirmed) return;
    persist({
      ...state,
      duesCollections: (state.duesCollections || []).map((item) => (
        item.id === batchId
          ? { ...item, status: 'rejected', rejectedAt: new Date().toISOString(), rejectedBy: session.name || 'Bendahara' }
          : item
      )),
    });
  }

  function addStackedOccupant(grave, record) {
    const linkedMember = record.occupantType === 'anggota'
      ? state.members.find((member) => member.id === record.memberId)
      : null;
    persist({
      ...state,
      members: linkedMember
        ? state.members.map((member) => (
            member.id === linkedMember.id
              ? {
                  ...member,
                  status: 'meninggal',
                  previousStatus: member.previousStatus || member.status,
                  deathDate: record.burialDate,
                  heirName: record.responsibleName || member.heirName || '',
                  heirPhone: record.responsiblePhone || member.heirPhone || '',
                  wajibIuran: false,
                  santunanEligible: false,
                }
              : member
          ))
        : state.members,
      burialRecords: [record, ...(state.burialRecords || [])],
    });
  }

  function resetTestingData() {
    persist({
      ...initialState,
      settings: state.settings,
      officers: [],
      members: [],
      blocks: [],
      graves: [],
      burialRecords: [],
      maintenanceBills: [],
      dues: [],
      duesCollections: [],
      memberChangeRequests: [],
      purchases: [],
      transactions: [],
      inventory: [],
      inventoryUsageLogs: [],
      workPlans: [],
      archives: [],
    });
  }

  function backupAllData() {
    exportJson('backup-sinoman-lengkap', {
      app: 'sinoman',
      type: 'full-backup',
      version: 1,
      exportedAt: new Date().toISOString(),
      state: normalizeState(state),
    });
  }

  async function restoreAllData(file) {
    try {
      const text = await file.text();
      const payload = JSON.parse(text);
      const rawState = payload?.state || payload?.data || payload;
      if (!rawState?.settings || !Array.isArray(rawState.members)) {
        throw new Error('Format file backup Sinoman tidak valid.');
      }
      persist(normalizeState(rawState));
    } catch (error) {
      alert(error?.message || 'Restore backup gagal diproses.');
    }
  }

  if (!session || (session.role === 'koordinator' && !session.rtScope)) return <LoginScreen onLogin={handleLogin} users={state.settings.users} rtList={state.settings.rtList} />;

  const allNavItems = [
    ['dashboard', 'Dashboard', 'D'],
    ['anggota', 'Anggota', 'A'],
    ['kas', 'Buku Kas', 'K'],
    ['kartu', 'e-Sinoman', 'E'],
    ['laporan', 'Laporan', 'L'],
    ['arsip', 'Arsip', 'R'],
    ['inventaris', 'Inventaris', 'I'],
    ['rencana', 'Agenda', 'J'],
    ['penghuni', 'Data Makam', 'M'],
    ['peta', 'Peta Makam', 'P'],
    ['settings', 'Setting', 'S'],
  ];
  const navItems = allNavItems;
  const effectiveActiveTab = navItems.some(([key]) => key === activeTab) ? activeTab : navItems[0]?.[0];
  const mainMobileTabs = navItems.length > 4 ? navItems.slice(0, 3) : navItems;
  const moreMobileTabs = navItems.length > 4 ? navItems.slice(3) : [];
  const activeLabel = navItems.find(([key]) => key === effectiveActiveTab)?.[1];
  const activeInMore = moreMobileTabs.some(([key]) => key === effectiveActiveTab);
  const goTab = (key) => {
    const message = roleAccessMessage(key, session.role);
    if (message) {
      setRoleActionNote(message);
      setShowMore(false);
      return;
    }
    setRoleActionNote('');
    setActiveTab(key);
    setShowMore(false);
  };

  return (
    <div className="app-shell">
      <header className="mobile-header">
        <div className="mobile-brand">
          <div className="brand-mark small">
            <img src="/logo-sinoman.png" alt="Logo" style={{ width: '100%', height: '100%', objectFit: 'contain', padding: '2px' }} onError={(e) => { e.target.style.display = 'none'; e.target.parentElement.innerText = 'S'; }} />
          </div>
          <div>
            <strong>{state.settings.nama}</strong>
            <span>{session.name}{session.rtScope ? ` RT ${session.rtScope}` : ''} - {activeLabel}</span>
          </div>
        </div>
      </header>

      <aside className="sidebar">
        <div>
          <div className="brand-row">
            <div className="brand-mark small">
              <img src="/logo-sinoman.png" alt="Logo" style={{ width: '100%', height: '100%', objectFit: 'contain', padding: '2px' }} onError={(e) => { e.target.style.display = 'none'; e.target.parentElement.innerText = 'S'; }} />
            </div>
            <div>
              <strong>{state.settings.nama}</strong>
              <span>{session.name}{session.rtScope ? ` RT ${session.rtScope}` : ''} - {session.role}</span>
            </div>
          </div>
          <nav className="sidebar-nav">
            {navItems.map(([key, label, icon]) => (
              <button key={key} className={effectiveActiveTab === key ? 'active' : ''} onClick={() => goTab(key)}>
                <span className={`nav-icon-badge ${key}`}><SinomanNavIcon name={key} /></span>
                {label}
              </button>
            ))}
          </nav>
        </div>
        <button className="ghost-button" onClick={handleLogout}>Keluar</button>
      </aside>

      <main className="content">
        {roleActionNote && <div className="role-note">{roleActionNote}</div>}
        <header className="topbar">
          <div>
            <p className="eyebrow">Yayasan Sinoman Rajawali</p>
            <h1>{activeLabel}</h1>
          </div>
          {effectiveActiveTab === 'kas' && (
            <button onClick={() => exportCsv('sinoman-kas', ['Tanggal', 'Jenis', 'Kategori', 'Uraian', 'Nominal', 'Pengurus'], sortedTransactions.map((trx) => [trx.date, trx.type, trx.category, trx.description, trx.amount, trx.officer]))}>
              Export Kas
            </button>
          )}
        </header>

        {effectiveActiveTab === 'dashboard' && <Dashboard state={state} summary={summary} setActiveTab={goTab} setCemeteryFilter={setCemeteryFilter} setMemberFilterPreset={setMemberFilterPreset} currentRole={session.role} />}
        {effectiveActiveTab === 'anggota' && (
          <MembersPage
            state={state}
            onAdd={(member, purchase) => {
              const transaction = purchase?.paid > 0
                ? [{
                    id: uid('kas'),
                    date: purchase.date,
                    type: 'in',
                    category: 'Pembelian Lahan Makam',
                    description: `${member.number} - ${member.name} (${purchase.paymentMode === 'cash' ? 'lunas' : 'uang muka'})`,
                    amount: purchase.paid,
                    officer: purchase.officer,
                    receipt: true,
                  }]
                : [];
              persist({
                ...state,
                members: [member, ...state.members],
                purchases: purchase ? [purchase, ...state.purchases] : state.purchases,
                transactions: [...transaction, ...state.transactions],
              });
            }}
            onDelete={(id) => persist({
              ...state,
              members: state.members.filter((member) => member.id !== id),
              purchases: state.purchases.filter((purchase) => purchase.memberId !== id),
            })}
            currentRole={session.role}
            rtScope={session.rtScope}
            filterPreset={memberFilterPreset}
            onUpdateMember={applyMemberUpdate}
            onRequestMemberChange={(request) => persist({ ...state, memberChangeRequests: [request, ...(state.memberChangeRequests || [])] })}
            onApproveMemberChange={(requestId) => {
              const request = (state.memberChangeRequests || []).find((item) => item.id === requestId);
              if (!request || request.status !== 'pending') return;
              applyMemberUpdate(
                request.memberId,
                { ...(request.proposedData || {}), needsVerification: false },
                {
                  id: requestId,
                  patch: {
                    status: 'approved',
                    reviewedAt: new Date().toISOString(),
                    reviewedBy: session.name || 'Pengurus',
                    reviewedByRole: 'pengurus',
                  },
                },
              );
            }}
            onRejectMemberChange={(requestId) => {
              persist({
                ...state,
                memberChangeRequests: (state.memberChangeRequests || []).map((request) => (
                  request.id === requestId
                    ? {
                        ...request,
                        status: 'rejected',
                        reviewedAt: new Date().toISOString(),
                        reviewedBy: session.name || 'Pengurus',
                        reviewedByRole: 'pengurus',
                      }
                    : request
                )),
              });
            }}
            onMarkDeceased={(deathData) => {
              const member = state.members.find((item) => item.id === deathData.memberId);
              const heirs = deathData.heirs.filter((heir) => heir.name.trim());
              const primaryHeir = heirs[0] || {};
              const members = state.members.map((item) => (
                item.id === deathData.memberId
                  ? {
                      ...item,
                      status: 'meninggal',
                      previousStatus: item.previousStatus || item.status,
                      santunanEligible: item.status === 'aktif',
                      deathDate: deathData.deathDate,
                      heirName: primaryHeir.name || '',
                      heirPhone: primaryHeir.phone || '',
                      heirs,
                    }
                  : item
              ));
              const graves = state.graves.map((grave) => (
                grave.id === deathData.graveId
                  ? {
                      ...grave,
                      status: 'terpakai',
                      memberId: deathData.memberId,
                      deceasedName: member?.name || '',
                      deathDate: deathData.deathDate,
                      heirName: primaryHeir.name || '',
                      heirPhone: primaryHeir.phone || '',
                      heirs,
                      notes: deathData.notes,
                    }
                  : grave
              ));
              persist({ ...state, members, graves });
            }}
          />
        )}
        {effectiveActiveTab === 'kartu' && <MemberCardsPage state={state} currentRole={session.role} rtScope={session.rtScope} />}
        {effectiveActiveTab === 'penghuni' && <GraveOccupantsPage state={state} currentRole={session.role} rtScope={session.rtScope} onAddStackedOccupant={addStackedOccupant} />}
        {effectiveActiveTab === 'makam' && (
          <CemeteryPage
            state={state}
            onAddBlock={(block) => persist({ ...state, blocks: [...state.blocks, block] })}
            onUpdateBlock={(updatedBlock) => {
              const nextBlocks = state.blocks.map(b => b.id === updatedBlock.id ? updatedBlock : b);
              persist({ ...state, blocks: nextBlocks });
            }}
            onDeleteBlock={(blockId) => {
              const nextBlocks = state.blocks.filter(b => b.id !== blockId);
              const nextGraves = state.graves.filter(g => g.blockId !== blockId);
              const removedGraveIds = state.graves.filter(g => g.blockId === blockId).map((grave) => grave.id);
              const nextBurialRecords = (state.burialRecords || []).filter((record) => !removedGraveIds.includes(record.graveId));
              persist({ ...state, blocks: nextBlocks, graves: nextGraves, burialRecords: nextBurialRecords });
            }}
            onAddGrave={(grave) => persist({ ...state, graves: [grave, ...state.graves] })}
            initialFilter={cemeteryFilter}
          />
        )}
        {effectiveActiveTab === 'peta' && (
          <MapPage
            state={state}
            readOnly={session.role === 'koordinator'}
            onSaveMapPlots={({ block, graves }) => {
              const nextBlocks = block
                ? (
                    state.blocks.some((item) => item.id === block.id)
                      ? state.blocks.map((item) => (item.id === block.id ? { ...item, ...block } : item))
                      : [...state.blocks, block]
                  )
                : state.blocks;
              const graveIds = new Set(graves.map((grave) => grave.id));
              persist({
                ...state,
                blocks: nextBlocks,
                graves: [
                  ...graves,
                  ...state.graves.filter((grave) => !graveIds.has(grave.id)),
                ],
              });
            }}
            onSaveBurial={(grave, burialData) => {
              const { targetGraveId, targetGraveDraft, ...recordData } = burialData;
              const sourceGrave = state.graves.find((item) => item.id === grave.id || (item.blockId === grave.blockId && item.number === grave.number));
              const sourceGraveId = sourceGrave?.id || grave.id;
              const selectedTargetGrave = targetGraveDraft || grave;
              const targetGrave = state.graves.find((item) => item.id === (targetGraveId || selectedTargetGrave.id)) || selectedTargetGrave;
              const graveId = targetGrave?.id || uid('mk');
              const movingGrave = sourceGraveId && graveId !== sourceGraveId;
              const linkedMember = state.members.find((member) => member.id === recordData.memberId);
              const existingRecord = state.burialRecords?.find((item) => item.graveId === sourceGraveId || item.graveId === graveId || item.id === sourceGrave?.burialRecordId);
              const record = {
                id: existingRecord?.id || uid('kubur'),
                graveId,
                ...recordData,
                deceasedName: recordData.occupantType === 'anggota' ? linkedMember?.name || recordData.deceasedName : recordData.deceasedName,
                source: recordData.source || 'Pendataan lapangan',
              };
              const gravePayload = {
                ...(targetGrave || grave),
                id: graveId,
                blockId: targetGrave?.blockId || grave.blockId,
                number: targetGrave?.number || grave.number,
                status: 'terpakai',
                occupantType: record.occupantType,
                memberId: record.occupantType === 'anggota' ? record.memberId : '',
                burialRecordId: record.id,
                deceasedName: record.deceasedName,
                burialDate: record.burialDate,
                deathDate: record.burialDate,
                heirName: record.responsibleName,
                heirPhone: record.responsiblePhone,
                responsibleMemberId: record.responsibleMemberId || '',
                maintenanceRequired: record.maintenanceRequired,
                needsVerification: false,
                notes: record.notes,
              };
              const clearedSourceGrave = movingGrave && sourceGrave ? {
                ...sourceGrave,
                status: 'tersedia',
                occupantType: '',
                memberId: '',
                burialRecordId: '',
                deceasedName: '',
                burialDate: '',
                deathDate: '',
                heirName: '',
                heirPhone: '',
                responsibleMemberId: '',
                maintenanceRequired: false,
                needsVerification: false,
                notes: '',
              } : null;
              let hasTargetGrave = false;
              const graves = state.graves.map((item) => {
                if (item.id === graveId) {
                  hasTargetGrave = true;
                  return gravePayload;
                }
                if (clearedSourceGrave && item.id === clearedSourceGrave.id) return clearedSourceGrave;
                return item;
              });
              if (!hasTargetGrave) graves.unshift(gravePayload);
              const burialRecords = [
                record,
                ...(state.burialRecords || []).filter((item) => item.id !== record.id && item.graveId !== sourceGraveId && item.graveId !== graveId),
              ];
              const maintenanceBills = (state.maintenanceBills || []).map((bill) => (
                bill.graveId === sourceGraveId || bill.burialRecordId === existingRecord?.id
                  ? { ...bill, graveId, burialRecordId: record.id }
                  : bill
              ));
              const members = state.members.map((member) => (
                record.occupantType === 'anggota' && member.id === record.memberId
                  ? {
                      ...member,
                      status: 'meninggal',
                      previousStatus: member.previousStatus || member.status,
                      deathDate: record.burialDate,
                      heirName: record.responsibleName || member.heirName || '',
                      heirPhone: record.responsiblePhone || member.heirPhone || '',
                      santunanEligible: false,
                      notes: [member.notes, 'Status meninggal dari pendataan makam lama'].filter(Boolean).join(' | '),
                  }
                  : member
              ));
              persist({ ...state, members, graves, burialRecords, maintenanceBills });
            }}
          />
        )}
        {effectiveActiveTab === 'laporan' && <ReportPage state={state} />}
        {effectiveActiveTab === 'arsip' && (
          <ArchivePage
            state={state}
            currentRole={session.role}
            currentUser={session}
            onSave={(archive) => persist({
              ...state,
              archives: state.archives?.some((item) => item.id === archive.id)
                ? state.archives.map((item) => (item.id === archive.id ? archive : item))
                : [archive, ...(state.archives || [])],
            })}
            onDelete={(id) => persist({ ...state, archives: (state.archives || []).filter((item) => item.id !== id) })}
          />
        )}
        {effectiveActiveTab === 'kas' && (
          <FinancePage
            state={state}
            transactions={sortedTransactions}
            currentRole={session.role}
            currentUser={session}
            rtScope={session.rtScope}
            onAddKas={(trx) => persist({
              ...state,
              transactions: state.transactions.some((item) => item.id === trx.id)
                ? state.transactions.map((item) => (item.id === trx.id ? trx : item))
                : [trx, ...state.transactions],
            })}
            onAddDue={addDue}
            onSubmitDuesCollection={submitDuesCollection}
            onAcceptDuesCollection={acceptDuesCollection}
            onRejectDuesCollection={rejectDuesCollection}
            onGenerateMaintenanceBills={(periodInput) => {
              const periods = [...new Set(Array.isArray(periodInput) ? periodInput : [periodInput])].filter(Boolean);
              const eligibleRows = state.graves
                .filter((grave) => grave.status === 'terpakai' && grave.maintenanceRequired !== false)
                .map((grave) => {
                  const burialRecord = state.burialRecords?.find((record) => record.graveId === grave.id);
                  const member = burialRecord?.memberId ? state.members.find((item) => item.id === burialRecord.memberId) : null;
                  return {
                    grave,
                    burialRecord,
                    member,
                    years: getMaintenanceYearsForGrave(state.settings, grave, burialRecord, member),
                  };
                });
              const newBills = periods.flatMap((period) => eligibleRows
                .filter((row) => row.years.includes(period) && !findMaintenanceBillForPeriod(state.maintenanceBills, row.grave, row.burialRecord, row.member, period))
                .map(({ grave, burialRecord, member }) => {
                  const linkedResponsibleMember = findLivingHouseholdMembers(state.members, member)[0] || null;
                  const explicitResponsibleMember = burialRecord?.responsibleMemberId || grave.responsibleMemberId
                    ? state.members.find((item) => item.id === (burialRecord?.responsibleMemberId || grave.responsibleMemberId))
                    : null;
                  const responsibleMember = explicitResponsibleMember || linkedResponsibleMember;
                  return {
                    id: uid('tagih'),
                    graveId: grave.id,
                    burialRecordId: burialRecord?.id || grave.burialRecordId || '',
                    period,
                    amount: Number(state.settings.iuranPemeliharaan) || 0,
                    status: 'pending',
                    responsibleMemberId: responsibleMember?.id || burialRecord?.responsibleMemberId || grave.responsibleMemberId || '',
                    payerName: burialRecord?.responsibleName || responsibleMember?.name || grave.heirName || member?.heirName || '',
                    responsiblePhone: burialRecord?.responsiblePhone || responsibleMember?.phone || grave.heirPhone || member?.heirPhone || '',
                    notes: `Tagihan pemeliharaan makam ${grave.number} ${formatMaintenancePeriod(period)}`,
                    auditMetadata: {
                      linkedByHousehold: !explicitResponsibleMember && Boolean(linkedResponsibleMember),
                      linkedResponsibleMemberId: linkedResponsibleMember?.id || '',
                      linkedAddressKey: getMemberAddressLinkKey(member),
                    },
                    paidAt: '',
                    officer: '',
                    transactionId: '',
                  };
                }));
              if (!newBills.length) return alert('Semua tagihan pemeliharaan untuk periode terpilih sudah dibuat.');
              persist({ ...state, maintenanceBills: [...newBills, ...(state.maintenanceBills || [])] });
            }}
            onPayMaintenanceBill={(row, period, officerName) => {
              const existingBill = row.bill || findMaintenanceBillForPeriod(state.maintenanceBills, row.grave, row.burialRecord, row.member, period);
              if (existingBill?.status === 'paid') return alert('Tagihan ini sudah lunas.');
              const targetBill = existingBill || {
                id: uid('tagih'),
                graveId: row.grave.id,
                burialRecordId: row.burialRecord?.id || row.grave.burialRecordId || '',
                period,
                amount: Number(state.settings.iuranPemeliharaan) || 0,
                status: 'pending',
                responsibleMemberId: row.responsibleMember?.id || row.burialRecord?.responsibleMemberId || row.grave.responsibleMemberId || '',
                payerName: row.payerName || row.responsibleMember?.name || '',
                responsiblePhone: row.payerPhone || row.responsibleMember?.phone || '',
                notes: `Tagihan pemeliharaan makam ${row.grave.number} ${formatMaintenancePeriod(period)}`,
                auditMetadata: {
                  linkedByHousehold: row.linkedByHousehold || false,
                  linkedResponsibleMemberId: row.responsibleMember?.id || '',
                  linkedAddressKey: getMemberAddressLinkKey(row.member),
                },
                paidAt: '',
                officer: '',
                transactionId: '',
              };
              const paidBill = {
                ...targetBill,
                status: 'paid',
                paidAt: today(),
                officer: officerName || 'Bendahara',
              };
              const transaction = {
                id: uid('kas'),
                date: today(),
                type: 'in',
                category: 'Pemeliharaan Makam',
                description: `Pemeliharaan makam ${row.grave.number} ${formatMaintenancePeriod(period)} - ${formatDeceasedName(row.deceasedName)}`,
                amount: Number(targetBill.amount) || 0,
                officer: officerName || 'Bendahara',
                period: String(period),
                receipt: true,
              };
              paidBill.transactionId = transaction.id;
              const maintenanceBills = existingBill
                ? (state.maintenanceBills || []).map((bill) => bill.id === targetBill.id ? paidBill : bill)
                : [paidBill, ...(state.maintenanceBills || [])];
              persist({ ...state, maintenanceBills, transactions: [transaction, ...state.transactions] });
            }}
            onPayAllMaintenanceBills={(rows, period, officerName) => {
              const payableRows = (rows || []).filter((row) => row?.grave && row.bill?.status !== 'paid');
              if (!payableRows.length) return;
              const transaction = {
                id: uid('kas'),
                date: today(),
                type: 'in',
                category: 'Pemeliharaan Makam',
                description: `Pembayaran pemeliharaan ${payableRows.length} makam ${formatMaintenancePeriod(period)}`,
                amount: payableRows.reduce((total, row) => total + Number(row.bill?.amount || state.settings.iuranPemeliharaan || 0), 0),
                officer: officerName || 'Bendahara',
                period: String(period),
                receipt: true,
              };
              const paidBills = payableRows.map((row) => ({
                ...(row.bill || {}),
                id: row.bill?.id || uid('tagih'),
                graveId: row.grave.id,
                burialRecordId: row.bill?.burialRecordId || row.burialRecord?.id || row.grave.burialRecordId || '',
                period,
                amount: Number(row.bill?.amount || state.settings.iuranPemeliharaan || 0),
                status: 'paid',
                responsibleMemberId: row.bill?.responsibleMemberId || row.responsibleMember?.id || row.burialRecord?.responsibleMemberId || row.grave.responsibleMemberId || '',
                payerName: row.bill?.payerName || row.payerName || row.responsibleMember?.name || '',
                responsiblePhone: row.bill?.responsiblePhone || row.payerPhone || row.responsibleMember?.phone || '',
                notes: row.bill?.notes || `Pembayaran pemeliharaan makam ${row.grave.number}`,
                auditMetadata: {
                  ...(row.bill?.auditMetadata || {}),
                  linkedByHousehold: row.linkedByHousehold || false,
                  linkedResponsibleMemberId: row.responsibleMember?.id || '',
                  linkedAddressKey: getMemberAddressLinkKey(row.member),
                },
                paidAt: today(),
                officer: officerName || 'Bendahara',
                transactionId: transaction.id,
              }));
              const paidKeys = new Set(paidBills.map((bill) => `${bill.graveId}:${bill.period}`));
              persist({
                ...state,
                maintenanceBills: [...paidBills, ...(state.maintenanceBills || []).filter((bill) => !paidKeys.has(`${bill.graveId}:${bill.period}`))],
                transactions: [transaction, ...state.transactions],
              });
            }}
            onAddLahanPayment={(trx, memberId, amount) => {
              const existing = state.purchases.find(p => p.memberId === memberId);
              let nextPurchases;
              if (existing) {
                nextPurchases = state.purchases.map(p => p.memberId === memberId ? { ...p, paid: p.paid + amount } : p);
              } else {
                const newPurchase = {
                  id: uid('beli'),
                  memberId,
                  date: today(),
                  graveId: '',
                  total: amount,
                  paid: amount,
                  paymentMode: 'cicil',
                  installments: 1,
                  officer: trx.officer || 'Bendahara',
                  notes: 'Pembayaran lahan susulan',
                };
                nextPurchases = [newPurchase, ...state.purchases];
              }
              persist({
                ...state,
                transactions: [trx, ...state.transactions],
                purchases: nextPurchases
              });
            }}
            onPayUnverifiedMaintenance={({ grave, form }) => {
              const selectedPeriods = [...new Set(form?.periods || [])].sort();
              if (!grave?.id || !selectedPeriods.length) return;
              const date = today();
              const amountPerPeriod = Number(state.settings.iuranPemeliharaan || 0);
              const transaction = {
                id: uid('kas'),
                date,
                type: 'in',
                category: 'Pemeliharaan Makam',
                description: `Pemeliharaan makam ${grave.number} periode ${selectedPeriods.map(formatMaintenancePeriod).join(', ')} - ${formatDeceasedName(form.deceasedName)}`.trim(),
                amount: amountPerPeriod * selectedPeriods.length,
                officer: form.officer || 'Bendahara',
                period: selectedPeriods.length === 1 ? selectedPeriods[0] : selectedPeriods.join(', '),
                receipt: true,
              };
              const record = {
                id: uid('kubur'),
                graveId: grave.id,
                occupantType: 'belum_jelas',
                memberId: '',
                deceasedName: form.deceasedName,
                burialDate: date,
                responsibleMemberId: '',
                responsibleName: form.payerName,
                responsiblePhone: form.payerPhone,
                responsibleAddress: form.responsibleAddress,
                maintenanceRequired: true,
                source: 'Pembayaran non anggota/lainnya',
                notes: [form.notes, 'Perlu verifikasi pengurus'].filter(Boolean).join(' | '),
              };
              const gravePayload = {
                ...grave,
                status: 'terpakai',
                occupantType: 'belum_jelas',
                memberId: '',
                burialRecordId: record.id,
                deceasedName: form.deceasedName,
                burialDate: date,
                deathDate: date,
                heirName: form.payerName,
                heirPhone: form.payerPhone,
                responsibleMemberId: '',
                maintenanceRequired: true,
                needsVerification: true,
                notes: [grave.notes, form.notes, 'Perlu verifikasi pengurus'].filter(Boolean).join(' | '),
              };
              const paidBills = selectedPeriods.map((targetPeriod) => ({
                id: uid('tagih'),
                graveId: gravePayload.id,
                burialRecordId: record.id,
                period: targetPeriod,
                amount: amountPerPeriod,
                status: 'paid',
                responsibleMemberId: '',
                payerName: form.payerName,
                responsiblePhone: form.payerPhone,
                notes: `Pembayaran non anggota/lainnya makam ${grave.number}`,
                paidAt: date,
                officer: form.officer || 'Bendahara',
                transactionId: transaction.id,
              }));
              const exists = state.graves.some((item) => item.id === gravePayload.id);
              persist({
                ...state,
                graves: exists ? state.graves.map((item) => (item.id === gravePayload.id ? gravePayload : item)) : [gravePayload, ...state.graves],
                burialRecords: [record, ...(state.burialRecords || [])],
                maintenanceBills: [...paidBills, ...(state.maintenanceBills || [])],
                transactions: [transaction, ...state.transactions],
              });
            }}
          />
        )}
        {effectiveActiveTab === 'settings' && (
          <SettingsPanel
            settings={state.settings}
            transactions={state.transactions}
            onSave={(settings) => persist({ ...state, settings })}
            onSaveOpeningBalance={(trx) => persist({
              ...state,
              transactions: state.transactions.some((item) => item.id === trx.id)
                ? state.transactions.map((item) => (item.id === trx.id ? trx : item))
                : [trx, ...state.transactions],
            })}
            onResetTestingData={resetTestingData}
            onBackupData={backupAllData}
            onRestoreData={restoreAllData}
          />
        )}
        {effectiveActiveTab === 'inventaris' && (
          <InventoryPage
            state={state}
            currentRole={session.role}
            onSave={(item) => persist({
              ...state,
              inventory: state.inventory?.some((existing) => existing.id === item.id)
                ? state.inventory.map((existing) => (existing.id === item.id ? item : existing))
                : [item, ...(state.inventory || [])],
            })}
            onDelete={(id) => persist({
              ...state,
              inventory: (state.inventory || []).filter((item) => item.id !== id),
              inventoryUsageLogs: (state.inventoryUsageLogs || []).filter((log) => log.inventoryItemId !== id),
            })}
            onSaveUsageLog={(log) => persist({
              ...state,
              inventoryUsageLogs: (state.inventoryUsageLogs || []).some((existing) => existing.id === log.id)
                ? (state.inventoryUsageLogs || []).map((existing) => (existing.id === log.id ? log : existing))
                : [{ ...log, id: log.id || uid('asetlog') }, ...(state.inventoryUsageLogs || [])],
            })}
            onDeleteUsageLog={(id) => persist({
              ...state,
              inventoryUsageLogs: (state.inventoryUsageLogs || []).filter((log) => log.id !== id),
            })}
          />
        )}
        {effectiveActiveTab === 'rencana' && (
          <WorkPlanPage
            state={state}
            currentRole={session.role}
            onSave={(plan) => persist({
              ...state,
              workPlans: (state.workPlans || []).some((existing) => existing.id === plan.id)
                ? (state.workPlans || []).map((existing) => (existing.id === plan.id ? plan : existing))
                : [plan, ...(state.workPlans || [])],
            })}
            onDelete={(id) => persist({
              ...state,
              workPlans: (state.workPlans || []).filter((plan) => plan.id !== id),
            })}
          />
        )}
      </main>

      <nav className="mobile-bottom-nav">
        {mainMobileTabs.map(([key, label, icon]) => (
          <button key={key} className={effectiveActiveTab === key ? 'active' : ''} onClick={() => goTab(key)}>
            <span className={`nav-icon-badge ${key}`}><SinomanNavIcon name={key} /></span>
            {label}
          </button>
        ))}
        {moreMobileTabs.length > 0 && (
          <button className={activeInMore ? 'active' : ''} onClick={() => setShowMore((value) => !value)}>
            <span className="nav-icon-badge lainnya"><SinomanNavIcon name="lainnya" /></span>
            {activeInMore ? activeLabel : 'Lainnya'}
          </button>
        )}
      </nav>

      {showMore && (
        <div className="mobile-more-sheet">
          <div className="sheet-handle" />
          <strong>Menu Lainnya</strong>
          <div className="more-grid">
            {moreMobileTabs.map(([key, label, icon]) => (
              <button key={key} className={effectiveActiveTab === key ? 'active' : ''} onClick={() => goTab(key)}>
                <span className={`nav-icon-badge ${key}`}><SinomanNavIcon name={key} /></span>
                {label}
              </button>
            ))}
            <button onClick={handleLogout} className="more-grid-logout-btn">
              <span className="nav-icon-badge logout"><SinomanNavIcon name="logout" /></span>
              Keluar
            </button>
          </div>
          <button className="sheet-close" onClick={() => setShowMore(false)}>Tutup</button>
        </div>
      )}
    </div>
  );
}
