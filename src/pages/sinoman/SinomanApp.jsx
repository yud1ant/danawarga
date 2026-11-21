import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import QRCodeLib from 'qrcode';
import './sinoman.css';
import { isSupabaseConfigured } from '../../lib/supabase';
import { ArchivePage as StandaloneArchivePage, CemeteryPage as StandaloneCemeteryPage, Dashboard as StandaloneDashboard, FilterDropdown, FinancePage as StandaloneFinancePage, GraveOccupantsPage as StandaloneGraveOccupantsPage, InventoryPage as StandaloneInventoryPage, MapPage as StandaloneMapPage, MemberCardsPage as StandaloneMemberCardsPage, MembersPage as StandaloneMembersPage, ReportPage as StandaloneReportPage, SettingsPanel as StandaloneSettingsPanel, SinomanNavIcon, TunggakanPage as StandaloneTunggakanPage, WorkPlanPage as StandaloneWorkPlanPage } from './StandaloneSinoman';
import SinomanDanawargaImport from './SinomanDanawargaImport';
import {
  formatAddress,
  getSinomanSummary,
  normalizeAddress,
  normalizeRt,
  normalizeState,
  sinomanInitialState,
  today,
  uid,
} from './sinomanData';
import {
  deleteSinomanBlock,
  deleteSinomanBurialRecord,
  deleteSinomanMemberWithOperationalData,
  deleteSinomanDuesCollections,
  loadSinomanSnapshot,
  saveSinomanBurialRecord,
  saveSinomanBlock,
  saveSinomanDue,
  saveSinomanDues,
  saveSinomanDuesCollections,
  saveSinomanMemberChangeRequest,
  saveSinomanGrave,
  saveSinomanGraves,
  saveSinomanMaintenanceBill,
  saveSinomanMaintenanceBills,
  saveSinomanMember,
  saveSinomanPurchase,
  saveSinomanSettings,
  saveSinomanTransaction,
  saveSinomanArchive,
  deleteSinomanArchive,
  saveSinomanInventoryItem,
  deleteSinomanInventoryItem,
  saveSinomanInventoryUsageLog,
  deleteSinomanInventoryUsageLog,
  saveSinomanWorkPlan,
  deleteSinomanWorkPlan,
  resetSinomanOperationalData,
  resetSinomanFinancialData,
  subscribeSinomanImportantRealtime,
  pushSinomanSnapshotToSupabase,
  replaceSinomanSnapshotInSupabase,
} from './lib/sinomanDb';
import {
  clearSinomanSession,
  loadSinomanSession,
  saveSinomanLocalState,
  saveSinomanSession,
  setSinomanLocalStateCacheEnabled,
} from './lib/sinomanStorage';

const navItems = [
  ['dashboard', 'Dashboard', 'D'],
  ['anggota', 'Anggota', 'A'],
  ['kas', 'Buku Kas', 'K'],
  ['tunggakan', 'Tunggakan', 'T'],
  ['kartu', 'e-Sinoman', 'E'],
  ['penghuni', 'Data Makam', 'M'],
  ['peta', 'Peta Makam', 'P'],
  ['laporan', 'Laporan', 'L'],
  ['arsip', 'Arsip', 'R'],
  ['inventaris', 'Inventaris', 'I'],
  ['rencana', 'Agenda', 'J'],
  ['settings', 'Pengaturan', 'S'],
];

const PENGURUS_OPERATOR_KEY = 'sinoman_pengurus_operator_v1';
const COORDINATOR_OPERATOR_KEY = 'sinoman_coordinator_collector_tag_v1';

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
const getSettingsAuthVersion = (settings = {}) => settings?.auditMetadata?.authVersion || '';
const getUsersAccessSignature = (settings = {}) => JSON.stringify({
  pin: settings?.pin || '',
  users: (settings?.users || [])
    .map((user) => ({
      id: user.id || '',
      role: user.role || '',
      rtScope: user.rtScope || '',
      pin: user.pin || '',
    }))
    .sort((a, b) => `${a.id}-${a.rtScope}`.localeCompare(`${b.id}-${b.rtScope}`)),
});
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
const compareTransactionsNewestFirst = (transactions = []) => (a, b) => {
  const dateCompare = String(b.date || '').localeCompare(String(a.date || ''));
  if (dateCompare !== 0) return dateCompare;
  const timeCompare = String(b.createdAt || b.updatedAt || '').localeCompare(String(a.createdAt || a.updatedAt || ''));
  if (timeCompare !== 0) return timeCompare;
  return transactions.indexOf(a) - transactions.indexOf(b);
};

const currentYear = () => new Date().getFullYear();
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
  return bills.find((item) => getBillGraveId(item) === grave?.id && keys.includes(String(item.period || '')));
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
const formatDeceasedName = (name, fallback = '') => {
  const cleanName = String(name || '').trim();
  if (!cleanName) return fallback;
  if (/^(alm\.?|almarhum(?:ah)?)\s+/i.test(cleanName)) return cleanName;
  return `Alm. ${cleanName}`;
};
const formatCitizenMoney = new Intl.NumberFormat('id-ID', {
  style: 'currency',
  currency: 'IDR',
  maximumFractionDigits: 0,
});
const normalizeHouseBlock = (value) => String(value || '')
  .trim()
  .replace(/^wisma\s+lidah\s+kulon\s*/i, '')
  .replace(/[^a-z0-9]/gi, '')
  .replace(/\d+/g, (digits) => String(Number(digits)))
  .toUpperCase();
const normalizeCitizenName = (value) => String(value || '')
  .normalize('NFKD')
  .replace(/[\u0300-\u036f]/g, '')
  .replace(/\b(alm|almarhum|almarhumah|bapak|ibu|pak|bu|h|hj)\b\.?/gi, ' ')
  .replace(/[^a-z0-9]+/gi, ' ')
  .trim()
  .replace(/\s+/g, ' ')
  .toUpperCase();
const boundedNameDistance = (left, right, maxDistance) => {
  if (Math.abs(left.length - right.length) > maxDistance) return maxDistance + 1;
  let previous = Array.from({ length: right.length + 1 }, (_, index) => index);
  for (let i = 1; i <= left.length; i += 1) {
    const current = [i];
    let rowMin = current[0];
    for (let j = 1; j <= right.length; j += 1) {
      const cost = left[i - 1] === right[j - 1] ? 0 : 1;
      current[j] = Math.min(previous[j] + 1, current[j - 1] + 1, previous[j - 1] + cost);
      rowMin = Math.min(rowMin, current[j]);
    }
    if (rowMin > maxDistance) return maxDistance + 1;
    previous = current;
  }
  return previous[right.length];
};
const isCitizenNameMatch = (memberName, inputName) => {
  const candidate = normalizeCitizenName(memberName);
  const query = normalizeCitizenName(inputName);
  const queryCompact = query.replace(/\s/g, '');
  if (queryCompact.length < 4 || !candidate) return false;
  const candidateCompact = candidate.replace(/\s/g, '');
  if (candidateCompact.includes(queryCompact)) return true;
  const candidateTokens = candidate.split(' ').filter((token) => token.length >= 3);
  const queryTokens = query.split(' ').filter((token) => token.length >= 3);
  if (!queryTokens.length) return false;
  return queryTokens.every((queryToken) => candidateTokens.some((candidateToken) => {
    if (candidateToken.includes(queryToken) || queryToken.includes(candidateToken)) return true;
    const maxDistance = queryToken.length >= 7 ? 2 : 1;
    return boundedNameDistance(candidateToken, queryToken, maxDistance) <= maxDistance;
  }));
};
const getMemberHouseBlock = (member = {}) => normalizeHouseBlock(
  member.houseBlock
    || member.block
    || String(member.ktpAddress?.street || member.address || '').replace(/^Wisma Lidah Kulon\s*/i, ''),
);
const getMemberRt = (member = {}) => normalizeRt(member.ktpAddress?.rt || member.domicileAddress?.rt);
const getMemberAddressKey = (member = {}) => {
  const rt = getMemberRt(member);
  const block = getMemberHouseBlock(member);
  return rt && block ? `${rt}:${block}` : '';
};
const findLivingHouseholdMembers = (members = [], deceasedMember = {}) => {
  const addressKey = getMemberAddressKey(deceasedMember);
  if (!addressKey) return [];
  return (members || [])
    .filter((member) => (
      member.id !== deceasedMember.id
      && ['aktif', 'pasif'].includes(member.status)
      && getMemberAddressKey(member) === addressKey
    ))
    .sort((a, b) => {
      const statusScore = (member) => member.status === 'aktif' ? 0 : 1;
      return statusScore(a) - statusScore(b)
        || String(a.number || '').localeCompare(String(b.number || ''), 'id', { numeric: true });
    });
};
const getRequiredMemberRt = (member = {}) => normalizeRt(member.ktpAddress?.rt || member.domicileAddress?.rt);
const getDueMemberId = (due = {}) => due.memberId || due.member_id || '';
const getDueGraveId = (due = {}) => due.graveId || due.grave_id || '';
const getBillGraveId = (bill = {}) => bill.graveId || bill.grave_id || '';
const formatCitizenDate = (date) => {
  if (!date) return '-';
  const parsed = new Date(`${String(date).slice(0, 10)}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return String(date);
  return parsed.toLocaleDateString('id-ID', { day: '2-digit', month: 'long', year: 'numeric' });
};
const buildCitizenQrPayload = (member) => {
  const number = encodeURIComponent(String(member?.number || '').trim());
  const token = encodeURIComponent(String(member?.publicToken || member?.id || '').trim());
  return number ? `https://danawarga.id/sinoman/detail-anggota/${number}${token ? `?t=${token}` : ''}` : 'https://danawarga.id/sinoman';
};
function loadCardImage(src) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = reject;
    image.src = src;
  });
}
function fitCardText(ctx, text, x, y, maxWidth, baseSize, minSize, weight = 900) {
  let size = baseSize;
  const value = String(text || '-');
  do {
    ctx.font = `${weight} ${size}px Arial`;
    if (ctx.measureText(value).width <= maxWidth || size <= minSize) break;
    size -= 1;
  } while (size >= minSize);
  ctx.fillText(value, x, y);
}
function wrapCardText(ctx, text, x, y, maxWidth, lineHeight, maxLines, size, weight = 900) {
  ctx.font = `${weight} ${size}px Arial`;
  const words = String(text || '-').split(/\s+/).filter(Boolean);
  const lines = [];
  let currentLine = '';
  words.forEach((word) => {
    const nextLine = currentLine ? `${currentLine} ${word}` : word;
    if (ctx.measureText(nextLine).width <= maxWidth) {
      currentLine = nextLine;
    } else {
      if (currentLine) lines.push(currentLine);
      currentLine = word;
    }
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
async function createCitizenMemberCardPng(member, settings = {}) {
  const canvasWidth = 856;
  const canvasHeight = 540;
  const canvas = document.createElement('canvas');
  canvas.width = canvasWidth;
  canvas.height = canvasHeight;
  const ctx = canvas.getContext('2d');
  const cardAddress = formatAddress(member.ktpAddress) || member.address || '-';
  const qrDataUrl = await QRCodeLib.toDataURL(buildCitizenQrPayload(member), {
    errorCorrectionLevel: 'M',
    margin: 4,
    width: 320,
    color: { dark: '#0f172a', light: '#ffffff' },
  });
  const qrImage = await loadCardImage(qrDataUrl);

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvasWidth, canvasHeight);
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(2, 2, canvasWidth - 4, canvasHeight - 4);
  ctx.fillStyle = '#0f766e';
  ctx.fillRect(0, 0, 26, canvasHeight);
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 2;
  ctx.strokeRect(1, 1, canvasWidth - 2, canvasHeight - 2);

  try {
    const logo = await loadCardImage('/logo-sinoman.png');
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
  ctx.fillText(String(settings.nama || 'Sinoman Rajawali RW 4').toUpperCase(), 252, 164);

  ctx.fillStyle = '#0f172a';
  fitCardText(ctx, member.status === 'meninggal' ? formatDeceasedName(member.name, member.name) : member.name, 56, 266, 390, 38, 24);

  ctx.fillStyle = '#64748b';
  ctx.font = '900 18px Arial';
  ctx.fillText('TANGGAL LAHIR', 56, 320);
  ctx.fillStyle = '#0f172a';
  fitCardText(ctx, member.birthDate || '-', 56, 352, 180, 25, 18);

  ctx.fillStyle = '#64748b';
  ctx.font = '900 18px Arial';
  ctx.fillText('ALAMAT', 56, 392);
  ctx.fillStyle = '#0f172a';
  wrapCardText(ctx, cardAddress, 56, 424, 430, 26, 3, 20, 900);

  ctx.textAlign = 'right';
  ctx.fillStyle = '#0f172a';
  fitCardText(ctx, member.number || '-', 800, 286, 270, 28, 18);
  ctx.textAlign = 'left';

  const qrSize = 138;
  const qrX = 800 - qrSize;
  const qrY = 302;
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(qrX - 10, qrY - 10, qrSize + 20, qrSize + 20);
  ctx.strokeStyle = '#e2e8f0';
  ctx.strokeRect(qrX - 10, qrY - 10, qrSize + 20, qrSize + 20);
  ctx.drawImage(qrImage, qrX, qrY, qrSize, qrSize);

  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error('Kartu gagal dibuat.'));
    }, 'image/png');
  });
}
async function downloadCitizenMemberCardPng(member, settings) {
  const blob = await createCitizenMemberCardPng(member, settings);
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `kartu-sinoman-${member.number || member.id || 'anggota'}-${today()}.png`;
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 3000);
}
const memberImportHeaders = [
  'NAMA',
  'RT',
  'BLOK',
  'TANGGAL LAHIR',
  'STATUS',
  'WAJIB IURAN',
  'STATUS HIDUP',
  'TANGGAL MENINGGAL',
  'STATUS PEMBELIAN MAKAM',
  'ALAMAT',
  'KTP_JALAN',
  'KTP_RT',
  'KTP_RW',
  'KTP_KELURAHAN',
  'KTP_KECAMATAN',
  'KTP_KOTA',
  'DOMISILI_SAMA_KTP',
  'DOMISILI_JALAN',
  'DOMISILI_RT',
  'DOMISILI_RW',
  'DOMISILI_KELURAHAN',
  'DOMISILI_KECAMATAN',
  'DOMISILI_KOTA',
  'NO_HP',
  'NAMA_AHLI_WARIS',
  'NO_HP_AHLI_WARIS',
  'CATATAN',
];
const memberTemplateRows = [
  {
    NAMA: 'CONTOH ANGGOTA',
    RT: '08',
    BLOK: 'XF31',
    'TANGGAL LAHIR': '1968-12-04',
    STATUS: 'aktif',
    'WAJIB IURAN': 'TRUE',
    'STATUS HIDUP': 'hidup',
    'TANGGAL MENINGGAL': '',
    'STATUS PEMBELIAN MAKAM': 'lunas sebelum sistem',
    ALAMAT: 'Wisma Lidah Kulon XF31, RT 08 / RW 04, Bangkingan, Lakarsantri, Surabaya',
    KTP_JALAN: 'Wisma Lidah Kulon XF31',
    KTP_RT: '08',
    KTP_RW: '04',
    KTP_KELURAHAN: 'Bangkingan',
    KTP_KECAMATAN: 'Lakarsantri',
    KTP_KOTA: 'Surabaya',
    DOMISILI_SAMA_KTP: 'TRUE',
    DOMISILI_JALAN: 'Wisma Lidah Kulon XF31',
    DOMISILI_RT: '08',
    DOMISILI_RW: '04',
    DOMISILI_KELURAHAN: 'Bangkingan',
    DOMISILI_KECAMATAN: 'Lakarsantri',
    DOMISILI_KOTA: 'Surabaya',
    NO_HP: '',
    NAMA_AHLI_WARIS: '',
    NO_HP_AHLI_WARIS: '',
    CATATAN: 'Contoh. Hapus baris ini sebelum import data asli.',
  },
];

function normalizeImportHeader(value) {
  return String(value || '')
    .trim()
    .replace(/^\uFEFF/, '')
    .replace(/\s+/g, ' ')
    .toUpperCase();
}

function parseCsv(text) {
  const rows = [];
  let row = [];
  let cell = '';
  let inQuotes = false;

  for (let index = 0; index < text.length; index += 1) {
    const char = text[index];
    const nextChar = text[index + 1];

    if (char === '"') {
      if (inQuotes && nextChar === '"') {
        cell += '"';
        index += 1;
      } else {
        inQuotes = !inQuotes;
      }
      continue;
    }

    if (char === ',' && !inQuotes) {
      row.push(cell);
      cell = '';
      continue;
    }

    if ((char === '\n' || char === '\r') && !inQuotes) {
      if (char === '\r' && nextChar === '\n') index += 1;
      row.push(cell);
      if (row.some((item) => String(item || '').trim())) rows.push(row);
      row = [];
      cell = '';
      continue;
    }

    cell += char;
  }

  row.push(cell);
  if (row.some((item) => String(item || '').trim())) rows.push(row);

  if (!rows.length) return [];
  const headers = rows[0].map(normalizeImportHeader);
  return rows.slice(1).map((values) => headers.reduce((record, header, index) => {
    if (header) record[header] = String(values[index] || '').trim();
    return record;
  }, {}));
}

function csvEscape(value) {
  const text = String(value ?? '');
  return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

function toCsv(headers, rows) {
  return [
    headers.map(csvEscape).join(','),
    ...rows.map((row) => headers.map((header) => csvEscape(row[header])).join(',')),
  ].join('\r\n');
}

function downloadCsv(filename, headers, rows) {
  const blob = new Blob([toCsv(headers, rows)], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

function downloadJson(filename, payload) {
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

function normalizeImportStatus(value) {
  const status = String(value || '').trim().toLowerCase().replace(/[_-]+/g, ' ');
  if (['pasif', 'tidak aktif', 'non aktif', 'nonaktif'].includes(status)) return 'pasif';
  if (status === 'meninggal') return 'meninggal';
  return 'aktif';
}

function normalizeBoolean(value, fallback = false) {
  const text = String(value ?? '').trim().toLowerCase();
  if (['true', '1', 'ya', 'y', 'yes', 'iya'].includes(text)) return true;
  if (['false', '0', 'tidak', 'no', 'n'].includes(text)) return false;
  return fallback;
}

function normalizeImportDate(value) {
  const text = String(value || '').trim();
  return /^\d{4}-\d{2}-\d{2}$/.test(text) ? text : '';
}

function normalizeBlock(value) {
  return String(value || '')
    .trim()
    .replace(/\s*-\s*/g, '-')
    .replace(/\s+/g, '')
    .toUpperCase();
}

function getAvailableGravesForApproval(state, currentMemberId = '') {
  const mappedGraves = (state.graves || [])
    .filter((grave) => grave.mapPlotId && (grave.blockId || grave.number))
    .filter((grave) => grave.status !== 'terpakai' || grave.memberId === currentMemberId)
    .sort((a, b) => String(a.number || '').localeCompare(String(b.number || ''), 'id-ID', { numeric: true }));
  if (mappedGraves.length) return mappedGraves;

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

function getNextMemberNumber(members = [], rt = '', offset = 0) {
  const maxNumber = members.reduce((max, member) => {
    const match = String(member.number || '').match(/^SR-(?:\d{2}-)?(\d+)$/i);
    return match ? Math.max(max, Number(match[1]) || 0) : max;
  }, 0);
  const normalizedRt = normalizeRt(rt) || '00';
  return `SR-${normalizedRt}-${String(maxNumber + offset + 1).padStart(3, '0')}`;
}

function buildAddressFromImport(row) {
  const rt = normalizeRt(row.KTP_RT || row.RT);
  const block = normalizeBlock(row.BLOK);
  const street = row.KTP_JALAN || (block ? `Wisma Lidah Kulon ${block}` : 'Wisma Lidah Kulon');
  return {
    street,
    rt,
    rw: String(row.KTP_RW || '04').replace(/\D/g, '').padStart(2, '0') || '04',
    village: row.KTP_KELURAHAN || 'Bangkingan',
    district: row.KTP_KECAMATAN || 'Lakarsantri',
    city: row.KTP_KOTA || 'Surabaya',
  };
}

function formatImportAddress(address) {
  return [
    address.street,
    address.rt || address.rw ? `RT ${address.rt || '-'} / RW ${address.rw || '-'}` : '',
    address.village,
    address.district,
    address.city,
  ].filter(Boolean).join(', ');
}

function buildImportPayloadFromRows(rows, existingMembers = []) {
  let importedIndex = 0;
  const members = [];
  const purchases = [];

  rows.forEach((row) => {
    const name = String(row.NAMA || row.NAMA_ANGGOTA || '').trim();
    if (!name) return;
    const status = normalizeImportStatus(row.STATUS);
    const ktpAddress = buildAddressFromImport(row);
    if (!normalizeRt(ktpAddress.rt)) return;
    const domicileSameAsKtp = normalizeBoolean(row.DOMISILI_SAMA_KTP, true);
    const domicileAddress = domicileSameAsKtp ? ktpAddress : {
      street: row.DOMISILI_JALAN || ktpAddress.street,
      rt: normalizeRt(row.DOMISILI_RT || ktpAddress.rt),
      rw: String(row.DOMISILI_RW || ktpAddress.rw || '04').replace(/\D/g, '').padStart(2, '0') || '04',
      village: row.DOMISILI_KELURAHAN || ktpAddress.village,
      district: row.DOMISILI_KECAMATAN || ktpAddress.district,
      city: row.DOMISILI_KOTA || ktpAddress.city,
    };
    const wajibIuran = status === 'aktif'
      ? normalizeBoolean(row['WAJIB IURAN'], true)
      : false;
    const member = {
      id: uid('ang'),
      number: getNextMemberNumber(existingMembers, ktpAddress.rt, importedIndex),
      name,
      phone: row.NO_HP || row.PHONE || '',
      birthDate: normalizeImportDate(row['TANGGAL LAHIR'] || row.BIRTH_DATE),
      photo: '',
      photoPublicId: '',
      photoThumbUrl: '',
      address: row.ALAMAT || formatImportAddress(ktpAddress),
      ktpAddress,
      domicileSameAsKtp,
      domicileAddress,
      status,
      wajibIuran,
      joinedAt: today(),
      deathDate: status === 'meninggal' ? normalizeImportDate(row['TANGGAL MENINGGAL']) : '',
      previousStatus: '',
      santunanEligible: status === 'aktif',
      heirs: [],
      heirName: row.NAMA_AHLI_WARIS || '',
      heirPhone: row.NO_HP_AHLI_WARIS || '',
      notes: row.CATATAN || 'Import awal Sinoman; pembelian makam/lahan dianggap lunas sebelum sistem.',
    };
    const purchaseStatus = String(row['STATUS PEMBELIAN MAKAM'] || '').trim().toLowerCase();
    if (purchaseStatus.includes('lunas')) {
      purchases.push({
        id: uid('beli'),
        memberId: member.id,
        date: member.joinedAt,
        graveId: '',
        total: 0,
        paid: 0,
        paymentMode: 'historical_paid',
        installments: 1,
        officer: 'Import Anggota',
        notes: 'Lunas sebelum sistem',
      });
    }
    members.push(member);
    importedIndex += 1;
  });

  return { members, purchases };
}

function memberImportKey(member) {
  return [
    String(member.name || '').trim().toLowerCase(),
    normalizeRt(member.ktpAddress?.rt),
    normalizeBlock(member.ktpAddress?.street?.replace(/^Wisma Lidah Kulon\s*/i, '') || ''),
    member.birthDate || '',
  ].join('|');
}

function membersToExportRows(members = []) {
  return members.map((member) => {
    const ktp = member.ktpAddress || {};
    const domicile = member.domicileAddress || {};
    return {
      NAMA: member.name || '',
      RT: normalizeRt(ktp.rt),
      BLOK: normalizeBlock(String(ktp.street || '').replace(/^Wisma Lidah Kulon\s*/i, '')),
      'TANGGAL LAHIR': member.birthDate || '',
      STATUS: member.status || 'aktif',
      'WAJIB IURAN': member.wajibIuran ? 'TRUE' : 'FALSE',
      'STATUS HIDUP': member.status === 'meninggal' ? 'meninggal' : 'hidup',
      'TANGGAL MENINGGAL': member.deathDate || '',
      'STATUS PEMBELIAN MAKAM': 'lunas sebelum sistem',
      ALAMAT: member.address || formatImportAddress(ktp),
      KTP_JALAN: ktp.street || '',
      KTP_RT: normalizeRt(ktp.rt),
      KTP_RW: ktp.rw || '04',
      KTP_KELURAHAN: ktp.village || 'Bangkingan',
      KTP_KECAMATAN: ktp.district || 'Lakarsantri',
      KTP_KOTA: ktp.city || 'Surabaya',
      DOMISILI_SAMA_KTP: member.domicileSameAsKtp ? 'TRUE' : 'FALSE',
      DOMISILI_JALAN: domicile.street || ktp.street || '',
      DOMISILI_RT: normalizeRt(domicile.rt || ktp.rt),
      DOMISILI_RW: domicile.rw || ktp.rw || '04',
      DOMISILI_KELURAHAN: domicile.village || ktp.village || 'Bangkingan',
      DOMISILI_KECAMATAN: domicile.district || ktp.district || 'Lakarsantri',
      DOMISILI_KOTA: domicile.city || ktp.city || 'Surabaya',
      NO_HP: member.phone || '',
      NAMA_AHLI_WARIS: member.heirName || '',
      NO_HP_AHLI_WARIS: member.heirPhone || '',
      CATATAN: member.notes || '',
    };
  });
}

function LoginScreen({ users, rtList = [], onLogin, error }) {
  const loginUsers = useMemo(() => getUsersForLogin(users), [users]);
  const [selectedUserId, setSelectedUserId] = useState(loginUsers[0]?.id || '');
  const [rtScope, setRtScope] = useState(rtList[0] || '01');
  const [pin, setPin] = useState('');
  const effectiveSelectedUserId = loginUsers.some((user) => user.id === selectedUserId)
    ? selectedUserId
    : loginUsers[0]?.id || '';
  const selectedUser = loginUsers.find((user) => user.id === effectiveSelectedUserId);

  function submit(event) {
    event.preventDefault();
    onLogin(effectiveSelectedUserId, pin, rtScope);
  }

  return (
    <section className="sinoman-shell__login-wrap">
      <div className="sinoman-shell__login-card">
        <div className="sinoman-shell__login-brand">
          <div className="dashboard-footer-emblem">
            <img
              src="/logo-sinoman.png"
              alt="Logo Yayasan Sinoman Rajawali"
              style={{ width: 100, height: 100, objectFit: 'contain' }}
              onError={(e) => e.target.style.display = 'none'}
            />
            <span className="emblem-city">SURABAYA</span>
          </div>
        </div>
        <div className="sinoman-shell__login-bismillah" lang="ar">بِسْمِ اللّٰهِ الرَّحْمٰنِ الرَّحِيْمِ</div>
        <div className="sinoman-shell__login-tagline">Menjaga Amanat. Persiapkan <em>Masa Depan</em> Umat</div>
        <form className="sinoman-shell__login-form" onSubmit={submit}>
          <label>
            <span>Peran</span>
            <FilterDropdown
              label="Pilih peran"
              value={effectiveSelectedUserId}
              options={loginUsers.map((user) => ({ value: user.id, label: `${user.name} - ${user.role}` }))}
              onChange={setSelectedUserId}
            />
          </label>
          {selectedUser?.role === 'koordinator' && (
            <fieldset className="sinoman-login-rt-picker">
              <legend>RT Koordinator</legend>
              <div className="sinoman-login-rt-grid">
                {(rtList.length ? rtList : ['01']).map((rt) => {
                  const normalizedRt = normalizeRt(rt);
                  return (
                    <button
                      key={normalizedRt}
                      type="button"
                      className={`sinoman-login-rt-option ${normalizeRt(rtScope) === normalizedRt ? 'is-selected' : ''}`}
                      onClick={() => setRtScope(normalizedRt)}
                    >
                      {normalizedRt}
                    </button>
                  );
                })}
              </div>
            </fieldset>
          )}
          <label>
            <span>{selectedUser?.role === 'anggota' ? 'Password' : 'PIN'}</span>
            <input
              type="password"
              inputMode={selectedUser?.role === 'anggota' ? 'text' : 'numeric'}
              value={pin}
              onChange={(event) => setPin(event.target.value)}
              placeholder={selectedUser?.role === 'anggota' ? 'Masukkan password' : 'Masukkan PIN'}
            />
          </label>
          {error && <div className="sinoman-shell__login-error">{error}</div>}
          <button type="submit" className="sinoman-shell__login-btn">Masuk</button>
        </form>
      </div>
      <button type="button" className="sinoman-login-home-link" onClick={() => window.location.href = '/sinoman'}>
        Beranda
      </button>
    </section>
  );
}

function CitizenField({ label, children }) {
  return (
    <label className="citizen-field">
      <span>{label}</span>
      {children}
    </label>
  );
}

function CitizenPoweredFooter() {
  return (
    <div className="sinoman-shell__dashboard-note citizen-powered-footer">
      <a className="sinoman-shell__powered-by" href="https://danawarga.id" target="_blank" rel="noreferrer">
        <span>Powered by</span>
        <img className="sinoman-shell__powered-logo" src="/logo-danawarga-d.png" alt="" aria-hidden="true" />
        <span>danawarga.id</span>
      </a>
    </div>
  );
}

function CitizenPortal({ state, session, onClaimHouse, onUpdateBirthDate, onLogout, onBackToLanding }) {
  const rtList = state.settings?.rtList?.length ? state.settings.rtList : ['01'];
  const [rt, setRt] = useState(session?.citizenRt || rtList[0] || '01');
  const [houseBlock, setHouseBlock] = useState(session?.citizenHouseBlock || '');
  const [claimName, setClaimName] = useState('');
  const [activeMenu] = useState('keanggotaan');
  const [selectedMemberId, setSelectedMemberId] = useState(session?.citizenSelectedMemberId || '');
  const [memberQr, setMemberQr] = useState('');
  const [claimError, setClaimError] = useState('');
  const [claimFailures, setClaimFailures] = useState(0);
  const [claimLockedUntil, setClaimLockedUntil] = useState(0);
  const [birthDateDraft, setBirthDateDraft] = useState('');
  const [birthDateNote, setBirthDateNote] = useState('');
  const [isSavingBirthDate, setIsSavingBirthDate] = useState(false);
  const [isDownloadingCard, setIsDownloadingCard] = useState(false);
  const claimedRt = normalizeRt(session?.citizenRt);
  const claimedBlockKey = normalizeHouseBlock(session?.citizenHouseBlock);
  const claimedMembers = useMemo(() => {
    if (!claimedRt || !claimedBlockKey) return [];
    return (state.members || []).filter((member) => (
      normalizeRt(member.ktpAddress?.rt || member.domicileAddress?.rt) === claimedRt
      && getMemberHouseBlock(member) === claimedBlockKey
    ));
  }, [state.members, claimedRt, claimedBlockKey]);
  const selectedMember = claimedMembers.find((member) => member.id === selectedMemberId) || claimedMembers[0] || null;
  const memberGraves = selectedMember
    ? (state.graves || []).filter((grave) => grave.memberId === selectedMember.id)
    : [];
  const memberBurialRecords = selectedMember
    ? (state.burialRecords || []).filter((record) => record.memberId === selectedMember.id || memberGraves.some((grave) => grave.id === record.graveId))
    : [];
  const memberDues = selectedMember
    ? (state.dues || [])
        .filter((due) => due.type === 'bulanan' && getDueMemberId(due) === selectedMember.id)
        .sort((a, b) => String(b.period || b.date || '').localeCompare(String(a.period || a.date || '')))
    : [];
  const memberLandPurchases = selectedMember
    ? (state.purchases || [])
        .filter((purchase) => purchase.memberId === selectedMember.id && purchase.paymentMode !== 'historical_paid')
        .map((purchase) => {
          const total = Number(purchase.total || 0);
          const paid = Number(purchase.paid || 0);
          const remaining = Math.max(0, total - paid);
          return { ...purchase, total, paid, remaining };
        })
        .filter((purchase) => purchase.total > 0)
        .sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')))
    : [];
  const familyMaintenanceBills = useMemo(() => {
    const claimedAddressKey = claimedRt && claimedBlockKey ? `${claimedRt}:${claimedBlockKey}` : '';
    if (!claimedAddressKey) return [];
    const familyMembers = (state.members || []).filter((member) => getMemberAddressKey(member) === claimedAddressKey);
    if (!familyMembers.length) return [];
    const familyMemberIds = new Set(familyMembers.map((member) => member.id).filter(Boolean));
    const familyDeceasedIds = new Set(
      familyMembers
        .filter((member) => member.status === 'meninggal')
        .map((member) => member.id)
        .filter(Boolean),
    );
    const familyBurialRecords = (state.burialRecords || []).filter((record) => familyMemberIds.has(record.memberId));
    const familyGraveIds = new Set([
      ...(state.graves || [])
        .filter((grave) => familyDeceasedIds.has(grave.memberId))
        .map((grave) => grave.id),
      ...familyBurialRecords.map((record) => record.graveId).filter(Boolean),
    ]);
    return (state.graves || [])
      .filter((grave) => familyGraveIds.has(grave.id) && grave.status === 'terpakai' && grave.maintenanceRequired !== false)
      .flatMap((grave) => {
        const record = (state.burialRecords || []).find((item) => item.id === grave.burialRecordId || item.graveId === grave.id);
        const deceasedMember = familyMembers.find((member) => member.id === (record?.memberId || grave.memberId));
        if (!deceasedMember || deceasedMember.status !== 'meninggal') return [];
        return getMaintenanceYearsForGrave(state.settings || {}, grave, record, deceasedMember).map((period) => {
          const periodKeys = getMaintenancePeriodKeys(period, grave, record, deceasedMember);
          const bill = findMaintenanceBillForPeriod(state.maintenanceBills || [], grave, record, deceasedMember, period);
          const due = (state.dues || []).find((item) => (
            item.type === 'pemeliharaan'
            && periodKeys.includes(String(item.period || ''))
            && (getDueGraveId(item) === grave.id || getDueMemberId(item) === deceasedMember.id)
          ));
          const paid = bill?.status === 'paid' || Boolean(due?.date);
          return {
            ...(bill || {}),
            id: bill?.id || due?.id || `family-maintenance-${grave.id}-${period}`,
            type: 'pemeliharaan_keluarga',
            graveId: grave.id,
            graveNumber: grave.number || '',
            burialRecordId: bill?.burialRecordId || record?.id || '',
            period,
            displayPeriod: formatMaintenancePeriod(period),
            amount: Number(bill?.amount || due?.amount || state.settings?.iuranPemeliharaan || 0),
            status: paid ? 'paid' : 'pending',
            date: due?.date || bill?.paidAt || '',
            relatedMemberName: deceasedMember.name || record?.deceasedName || grave.deceasedName || '',
          };
        });
      })
      .sort((a, b) => (
        String(b.period || '').localeCompare(String(a.period || ''))
        || String(a.graveNumber || '').localeCompare(String(b.graveNumber || ''), 'id', { numeric: true })
      ));
  }, [claimedRt, claimedBlockKey, state.members, state.graves, state.burialRecords, state.maintenanceBills, state.dues, state.settings]);

  useEffect(() => {
    let alive = true;
    setMemberQr('');
    if (!selectedMember) return () => { alive = false; };
    QRCodeLib.toDataURL(buildCitizenQrPayload(selectedMember), {
      errorCorrectionLevel: 'M',
      margin: 1,
      scale: 5,
      color: { dark: '#0f172a', light: '#ffffff' },
    }).then((src) => {
      if (alive) setMemberQr(src);
    }).catch(() => {
      if (alive) setMemberQr('');
    });
    return () => { alive = false; };
  }, [selectedMember]);

  useEffect(() => {
    setBirthDateDraft(selectedMember?.birthDate || '');
    setBirthDateNote('');
    setIsSavingBirthDate(false);
    setIsDownloadingCard(false);
  }, [selectedMember?.id, selectedMember?.birthDate]);

  function submitClaim(event) {
    event.preventDefault();
    const normalizedRt = normalizeRt(rt);
    const normalizedBlock = normalizeHouseBlock(houseBlock);
    const normalizedName = normalizeCitizenName(claimName);
    const lockedRemaining = Math.ceil((claimLockedUntil - Date.now()) / 1000);
    if (lockedRemaining > 0) {
      setClaimError(`Percobaan terlalu banyak. Coba lagi sekitar ${Math.ceil(lockedRemaining / 60)} menit.`);
      return;
    }
    if (!normalizedRt || !normalizedBlock || !normalizedName) {
      setClaimError('RT, blok rumah, dan nama salah satu anggota wajib diisi.');
      return;
    }
    if (normalizedName.replace(/\s/g, '').length < 4) {
      setClaimError('Nama anggota minimal 4 huruf.');
      return;
    }
    const matches = (state.members || []).filter((member) => (
      normalizeRt(member.ktpAddress?.rt || member.domicileAddress?.rt) === normalizedRt
      && getMemberHouseBlock(member) === normalizedBlock
    ));
    if (!matches.length) {
      const nextFailures = claimFailures + 1;
      setClaimFailures(nextFailures);
      if (nextFailures >= 5) setClaimLockedUntil(Date.now() + 5 * 60 * 1000);
      setClaimError(`Data anggota untuk RT ${normalizedRt} blok ${normalizedBlock} belum ditemukan.`);
      return;
    }
    const matchedMember = matches.find((member) => isCitizenNameMatch(member.name, claimName));
    if (!matchedMember) {
      const nextFailures = claimFailures + 1;
      setClaimFailures(nextFailures);
      if (nextFailures >= 5) setClaimLockedUntil(Date.now() + 5 * 60 * 1000);
      setClaimError('Nama anggota belum cocok dengan data di alamat tersebut.');
      return;
    }
    setClaimError('');
    setClaimFailures(0);
    setClaimLockedUntil(0);
    setSelectedMemberId(matchedMember.id || matches[0]?.id || '');
    onClaimHouse({ rt: normalizedRt, houseBlock: normalizedBlock });
  }

  async function submitBirthDate(event) {
    event.preventDefault();
    if (!selectedMember) return;
    if (!birthDateDraft) {
      setBirthDateNote('Tanggal lahir wajib diisi.');
      return;
    }
    setIsSavingBirthDate(true);
    setBirthDateNote('');
    try {
      await onUpdateBirthDate(selectedMember.id, birthDateDraft);
      setBirthDateNote('Tanggal lahir tersimpan.');
    } catch (error) {
      setBirthDateNote(error?.message || 'Tanggal lahir gagal disimpan.');
    } finally {
      setIsSavingBirthDate(false);
    }
  }

  async function saveSelectedCardImage() {
    if (!selectedMember) return;
    setIsDownloadingCard(true);
    try {
      await downloadCitizenMemberCardPng(selectedMember, state.settings || {});
    } catch (error) {
      window.alert(error?.message || 'Kartu gagal disimpan.');
    } finally {
      setIsDownloadingCard(false);
    }
  }

  if (!claimedRt || !claimedBlockKey) {
    return (
      <main className="sinoman-shell sinoman-standalone-scope">
        <div className="sinoman-shell__inner">
          <section className="citizen-claim-card">
            <div className="dashboard-footer-emblem">
              <img src="/logo-sinoman.png" alt="Logo Yayasan Sinoman Rajawali" style={{ width: 100, height: 100, objectFit: 'contain' }} />
              <span className="emblem-city">SURABAYA</span>
            </div>
            <div>
              <span className="sinoman-shell__eyebrow">Portal Anggota</span>
              <h1>Verifikasi</h1>
              <p>Masukkan RT, blok rumah, dan nama salah satu anggota keluarga untuk menampilkan data yang tercatat di Sinoman.</p>
            </div>
            <form className="entry-form" onSubmit={submitClaim}>
              <CitizenField label="RT">
                <FilterDropdown
                  label="Pilih RT"
                  value={normalizeRt(rt)}
                  options={rtList.map((item) => ({ value: normalizeRt(item), label: `RT ${normalizeRt(item)}` }))}
                  onChange={setRt}
                />
              </CitizenField>
              <CitizenField label="Blok Rumah">
                <input value={houseBlock} onChange={(event) => setHouseBlock(event.target.value)} placeholder="Contoh: XF50" />
              </CitizenField>
              <CitizenField label="Nama Salah Satu Anggota">
                <input value={claimName} onChange={(event) => setClaimName(event.target.value)} placeholder="Contoh: Putra" />
              </CitizenField>
              {claimError && <div className="sinoman-shell__login-error">{claimError}</div>}
              <button type="submit" className="primary-button">Lanjut</button>
              <button type="button" className="small-button ghost" onClick={onBackToLanding}>Kembali</button>
            </form>
          </section>
        </div>
      </main>
    );
  }

  return (
    <main className="sinoman-shell sinoman-standalone-scope citizen-portal">
      <header className="mobile-header">
        <div className="mobile-brand">
          <div className="brand-mark small">
            <img src="/logo-sinoman.png" alt="Logo Sinoman" style={{ width: '100%', height: '100%', objectFit: 'contain', padding: '2px' }} />
          </div>
          <div>
            <strong>{state.settings?.nama || 'Sinoman'}</strong>
            <span>{`ANGGOTA - RT ${claimedRt} BLOK ${claimedBlockKey}`}</span>
          </div>
        </div>
        <button type="button" onClick={onBackToLanding}>Kembali</button>
      </header>
      <div className="sinoman-shell__inner">
        <section className="sinoman-shell__hero">
          <div className="sinoman-shell__hero-copy">
            <div>
              <span className="sinoman-shell__eyebrow">Portal Anggota</span>
              <h1>{state.settings?.nama || 'Yayasan Sinoman Rajawali'}</h1>
              <p>RT {claimedRt} - Blok {claimedBlockKey}</p>
            </div>
          </div>
          <div className="sinoman-shell__hero-actions">
            <button type="button" className="sinoman-shell__back" onClick={() => onClaimHouse({ rt: '', houseBlock: '' })}>Ganti Alamat</button>
            <button type="button" className="sinoman-shell__back" onClick={onBackToLanding}>Kembali</button>
          </div>
        </section>

        {activeMenu === 'yayasan' && (
          <section className="citizen-panel">
            <article className="citizen-section">
              <span>Prakata</span>
              <p>
                Bismillahirrahmanirrahim.
              </p>
              <p>
                Setiap insan akan menempuh perjalanan yang sama pada waktunya. Karena itulah, kepedulian terhadap
                sesama tidak hanya diwujudkan dalam kehidupan, tetapi juga dalam penghormatan terhadap mereka yang
                telah berpulang.
              </p>
              <p>
                Yayasan Sinoman Rajawali RW 4 hadir sebagai amanah kebersamaan warga untuk mengelola pemakaman,
                keanggotaan, dan dana sosial secara transparan dan berkelanjutan. Dengan semangat gotong royong,
                kami berupaya memastikan setiap anggota mendapatkan pelayanan yang layak, sehingga keluarga yang
                ditinggalkan dapat lebih fokus pada doa dan penguatan satu sama lain.
              </p>
              <p>
                Bersama, kita menjaga kepedulian, mempersiapkan kebutuhan umat, dan melanjutkan tradisi saling
                membantu lintas generasi.
              </p>
            </article>
            <article className="citizen-section">
              <span>Daftar Pengurus</span>
              <div className="citizen-officer-table" role="table" aria-label="Daftar Pengurus">
                {[
                  ['Ketua', 'Drs. Kasno'],
                  ['Sekretaris', 'Sapuan'],
                  ['Bendahara', 'Yoeniarti, SE'],
                  ['Pembina 1', 'Drs. Ec. Purnomo'],
                  ['Pembina 2', 'H. Sumantri'],
                  ['Pengawas', 'Ketua RT 01 s/d RT 10'],
                ].map(([role, name]) => (
                  <div className="citizen-officer-row" role="row" key={role}>
                    <span>{role}</span>
                    <strong>{name}</strong>
                  </div>
                ))}
              </div>
            </article>
            <article className="citizen-section">
              <span>Hak dan Kewajiban</span>
              <p>
                Keanggotaan Yayasan Sinoman Rajawali RW 04 memberikan hak atas berbagai layanan dan manfaat yang
                diselenggarakan yayasan sesuai ketentuan yang berlaku. Sebagai bagian dari komunitas yang saling
                peduli, setiap anggota juga memiliki tanggung jawab untuk menjaga keberlangsungan program melalui
                kepatuhan terhadap aturan dan pembayaran iuran secara tertib.
              </p>
              <p>
                Karena pada dasarnya, manfaat yang diterima hari ini berasal dari kepedulian bersama, dan manfaat
                yang akan diterima di masa depan bergantung pada partisipasi kita semua.
              </p>
            </article>
            <article className="citizen-section">
              <span>Keuangan</span>
              <p>
                Keberlangsungan pelayanan Yayasan Sinoman Rajawali ditopang oleh iuran dan partisipasi seluruh
                anggota. Dana yang terkumpul dikelola secara bertanggung jawab untuk mendukung operasional yayasan,
                pemeliharaan area pemakaman, penyediaan sarana dan prasarana, pemberian santunan kepada anggota
                yang membutuhkan, serta berbagai kebutuhan pelayanan kepada anggota.
              </p>
              <p>
                Kami berkomitmen menjaga transparansi dalam setiap pengelolaan dana. Melalui pencatatan yang tertib
                dan laporan yang dapat diakses oleh anggota, kami berupaya memastikan bahwa setiap rupiah yang
                dipercayakan kepada yayasan digunakan sesuai dengan tujuan dan manfaatnya bagi umat.
              </p>
            </article>
            <CitizenPoweredFooter />
          </section>
        )}

        {activeMenu === 'keanggotaan' && (
          <section className="citizen-panel">
            <div className="citizen-member-grid">
              <article className="citizen-section">
                <span>Anggota di Alamat Ini</span>
                <div className="citizen-data-note">
                  Jika data yang tampil belum sesuai, silakan hubungi Koordinator RT atau pengurus Yayasan Sinoman.
                </div>
                <div className="citizen-list">
                  {claimedMembers.map((member) => (
                    <button
                      type="button"
                      className={`citizen-member-button ${selectedMember?.id === member.id ? 'is-active' : ''}`}
                      key={member.id}
                      onClick={() => setSelectedMemberId(member.id)}
                    >
                      <strong>{member.name}</strong>
                      <span>{member.number || '-'} - {member.status || '-'}</span>
                    </button>
                  ))}
                </div>
              </article>

              {selectedMember && (
                <article className="citizen-section">
                  <span>Kartu e-Sinoman</span>
                  <div className="member-card-preview citizen-member-card-preview">
                    <div className="member-card-header">
                      <img src="/logo-sinoman.png" alt="Logo Yayasan" onError={(e) => e.target.style.display = 'none'} />
                      <div>
                        <strong>Kartu Sinoman</strong>
                        <span>{state.settings?.nama || 'Sinoman Rajawali RW 4'}</span>
                      </div>
                    </div>
                    <div className="member-card-body">
                      <strong className="member-card-name">{selectedMember.status === 'meninggal' ? formatDeceasedName(selectedMember.name, selectedMember.name) : selectedMember.name}</strong>
                      <span>Tanggal Lahir</span>
                      <strong className="member-card-birth">{selectedMember.birthDate || '-'}</strong>
                      <span>Alamat</span>
                      <strong className="member-card-address">{formatAddress(selectedMember.ktpAddress) || selectedMember.address || '-'}</strong>
                    </div>
                    <div className="member-card-identity">
                      <div className="member-card-code">
                        <strong>{selectedMember.number || '-'}</strong>
                      </div>
                      <div className="member-card-qr" aria-label={`QR ${selectedMember.number || '-'}`}>
                        {memberQr ? <img src={memberQr} alt="" /> : <span className="member-card-qr-fallback">QR</span>}
                      </div>
                    </div>
                  </div>
                  <div className="citizen-card-actions">
                    <button type="button" className="small-button accent" onClick={saveSelectedCardImage} disabled={isDownloadingCard}>
                      {isDownloadingCard ? 'Menyimpan...' : 'Simpan Kartu'}
                    </button>
                  </div>
                  <div className="detail-grid">
                    <form className="info-item citizen-birth-date-form" onSubmit={submitBirthDate}>
                      <span>Tanggal Lahir</span>
                      <input type="date" value={birthDateDraft} onChange={(event) => setBirthDateDraft(event.target.value)} />
                      <button type="submit" className="small-button" disabled={isSavingBirthDate || birthDateDraft === (selectedMember.birthDate || '')}>
                        {isSavingBirthDate ? 'Menyimpan...' : 'Simpan'}
                      </button>
                      {birthDateNote && <small>{birthDateNote}</small>}
                    </form>
                  </div>
                </article>
              )}
            </div>

            {selectedMember && (
              <article className="citizen-section">
                <span>Riwayat dan Tagihan</span>
                <div className="citizen-payment-grid">
                  <div className="citizen-payment-info">
                    Catatan: riwayat yang tampil adalah pembayaran sejak penggunaan sistem digital. Pembayaran melalui RT/koordinator akan muncul setelah disetorkan dan diverifikasi oleh bendahara yayasan.
                  </div>
                  <strong className="citizen-payment-subtitle">Iuran Bulanan Anggota Ini</strong>
                  {memberDues.map((item) => (
                    <div className="citizen-row" key={`${item.id}-${item.type || 'bulanan'}`}>
                      <strong>
                        Iuran Bulanan {item.displayPeriod || item.period || ''}
                      </strong>
                      <span>{formatCitizenMoney.format(Number(item.amount || item.paid || state.settings?.iuranBulanan || 0))} - {item.status === 'paid' || item.date ? 'Lunas' : 'Belum lunas'}</span>
                    </div>
                  ))}
                  {!memberDues.length && (
                    <div className="empty-state compact">Belum ada riwayat iuran bulanan yang tercatat untuk anggota ini.</div>
                  )}

                  {!!memberLandPurchases.length && (
                    <>
                      <strong className="citizen-payment-subtitle">Tagihan Pembayaran Lahan</strong>
                      {memberLandPurchases.map((purchase) => (
                        <div className={`citizen-row ${purchase.remaining > 0 ? 'is-unpaid' : ''}`} key={purchase.id}>
                          <strong>Pembayaran Petak Makam</strong>
                          <span>Total: {formatCitizenMoney.format(purchase.total)}</span>
                          <span>Sudah Dibayar: {formatCitizenMoney.format(purchase.paid)}</span>
                          <span>Sisa Tagihan: {formatCitizenMoney.format(purchase.remaining)} - {purchase.remaining > 0 ? 'Belum lunas' : 'Lunas'}</span>
                          {purchase.notes && <span>{purchase.notes}</span>}
                        </div>
                      ))}
                    </>
                  )}

                  <strong className="citizen-payment-subtitle">Tagihan Pemeliharaan Makam Keluarga</strong>
                  <small className="citizen-payment-note">Tagihan pemeliharaan makam dihitung mulai tahun 2025.</small>
                  {familyMaintenanceBills.map((item) => (
                    <div className={`citizen-row ${item.status === 'paid' || item.date ? '' : 'is-unpaid'}`} key={`${item.id}-${item.type || 'pemeliharaan'}`}>
                      <strong>Pemeliharaan Makam Keluarga</strong>
                      {item.displayPeriod && <span>Umur Makam: {item.displayPeriod}</span>}
                      {item.graveNumber && <span>No Makam: {item.graveNumber}</span>}
                      {item.relatedMemberName && <span>Almarhum: {formatDeceasedName(item.relatedMemberName, item.relatedMemberName)}</span>}
                      <span>{formatCitizenMoney.format(Number(item.amount || item.paid || state.settings?.iuranPemeliharaan || 0))} - {item.status === 'paid' || item.date ? 'Lunas' : 'Belum lunas'}</span>
                    </div>
                  ))}
                  {!familyMaintenanceBills.length && (
                    <div className="empty-state compact">Belum ada tagihan pemeliharaan makam keluarga untuk alamat ini.</div>
                  )}
                </div>
              </article>
            )}
            <CitizenPoweredFooter />
          </section>
        )}
      </div>
    </main>
  );
}

export default function SinomanApp({ initialSession = null, persistSession = true }) {
  const navigate = useNavigate();
  const [sinomanState, setSinomanState] = useState(sinomanInitialState);
  const [isLoading, setIsLoading] = useState(true);
  const [session, setSession] = useState(() => {
    if (initialSession) return initialSession;
    const storedSession = loadSinomanSession();
    return storedSession?.role === 'anggota' ? null : storedSession;
  });
  const [loginError, setLoginError] = useState('');
  const [activeTab, setActiveTab] = useState('dashboard');
  const [showMore, setShowMore] = useState(false);
  const [memberQualityFilter, setMemberQualityFilter] = useState('semua');
  const [memberActionNote, setMemberActionNote] = useState('');
  const [graveFilter, setGraveFilter] = useState('semua');
  const [graveActionNote, setGraveActionNote] = useState('');
  const [kasActionNote, setKasActionNote] = useState('');
  const [roleActionNote, setRoleActionNote] = useState('');
  const [showDanawargaImport, setShowDanawargaImport] = useState(false);
  const actionToast = memberActionNote || graveActionNote || kasActionNote;
  const actionToastType = /gagal|error|tidak/i.test(actionToast) ? 'error' : 'success';

  useEffect(() => {
    let cancelled = false;

    async function hydrate() {
      setIsLoading(true);
      const snapshot = await loadSinomanSnapshot();

      if (cancelled) return;

      setSinomanLocalStateCacheEnabled(snapshot.source !== 'supabase');
      setSinomanState(snapshot.state);
      setIsLoading(false);
    }

    hydrate();

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    document.title = 'Sinoman Rajawali - Danawarga';
    return () => {
      document.title = 'DANAWARGA';
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    let refreshTimer = null;

    const unsubscribe = subscribeSinomanImportantRealtime(() => {
      if (refreshTimer) window.clearTimeout(refreshTimer);
      refreshTimer = window.setTimeout(async () => {
        try {
          const snapshot = await loadSinomanSnapshot();
          if (cancelled || snapshot.source !== 'supabase') return;
          setSinomanLocalStateCacheEnabled(false);
          setSinomanState(snapshot.state);
          saveSinomanLocalState(snapshot.state);
        } catch (error) {
          console.warn('[Sinoman] Realtime refresh skipped:', error);
        }
      }, 450);
    });

    return () => {
      cancelled = true;
      if (refreshTimer) window.clearTimeout(refreshTimer);
      unsubscribe?.();
    };
  }, []);

  useEffect(() => {
    if (!actionToast) return undefined;
    const timer = window.setTimeout(() => {
      setMemberActionNote('');
      setGraveActionNote('');
      setKasActionNote('');
    }, 2800);
    return () => window.clearTimeout(timer);
  }, [actionToast]);

  const sinomanUsers = sinomanState.settings?.users || [];
  const activeUser = sinomanUsers.find((user) => user.id === session?.id)
    || (session?.role === 'anggota' ? { id: 'usr_anggota', name: 'Anggota', role: 'anggota', pin: 'sinoman' } : null);

  const summary = useMemo(() => getSinomanSummary(sinomanState), [sinomanState]);

  useEffect(() => {
    if (!session) return;
    if (session.role === 'anggota') return;
    const authVersion = getSettingsAuthVersion(sinomanState.settings);
    if (!authVersion || session.authVersion === authVersion) return;
    setSession(null);
    clearSinomanSession();
    setLoginError('PIN sudah diperbarui. Silakan masuk ulang dengan PIN terbaru.');
  }, [session, sinomanState.settings]);

  function getPengurusOperatorName() {
    if (activeUser?.role !== 'pengurus') return '';
    try {
      const stored = localStorage.getItem(PENGURUS_OPERATOR_KEY);
      if (stored?.trim()) return stored.trim();
    } catch {
      // Ignore unavailable localStorage.
    }
    const input = window.prompt('Masukan nama Anda sebagai penginput.');
    const value = String(input || '').trim();
    if (!value) {
      alert('Nama penginput wajib diisi untuk menyimpan perubahan.');
      return '';
    }
    try {
      localStorage.setItem(PENGURUS_OPERATOR_KEY, value);
    } catch {
      // Data still gets attached to the saved record even if localStorage fails.
    }
    return value;
  }

  function getCoordinatorOperatorName() {
    if (activeUser?.role !== 'koordinator') return '';
    try {
      const stored = localStorage.getItem(COORDINATOR_OPERATOR_KEY);
      if (stored?.trim()) return stored.trim();
    } catch {
      // Ignore unavailable localStorage.
    }
    const input = window.prompt('Masukan nama Anda sebagai penginput.');
    const value = String(input || '').trim();
    if (!value) {
      alert('Nama penginput wajib diisi untuk menyimpan perubahan.');
      return '';
    }
    try {
      localStorage.setItem(COORDINATOR_OPERATOR_KEY, value);
    } catch {
      // Data still gets attached to the saved record even if localStorage fails.
    }
    return value;
  }

  function withPengurusAudit(payload, action) {
    if (!['pengurus', 'koordinator'].includes(activeUser?.role)) return payload;
    const operatorName = activeUser?.role === 'koordinator'
      ? getCoordinatorOperatorName()
      : getPengurusOperatorName();
    if (!operatorName) return null;
    const entry = {
      action,
      operatorName,
      collectorTag: activeUser?.role === 'koordinator' ? operatorName : '',
      loginName: activeUser?.name || '',
      loginId: activeUser?.id || '',
      role: activeUser?.role || '',
      rtScope: activeUser?.role === 'koordinator' ? (session?.rtScope || activeUser?.rtScope || '') : '',
      at: new Date().toISOString(),
    };
    const history = Array.isArray(payload?.auditMetadata?.history) ? payload.auditMetadata.history : [];
    return {
      ...payload,
      auditMetadata: {
        ...(payload?.auditMetadata || {}),
        last: entry,
        history: [...history.slice(-19), entry],
      },
    };
  }
  const dashboardSummary = useMemo(
    () => ({ ...summary, balance: summary.kasBalance }),
    [summary],
  );
  const mainMobileTabs = navItems.slice(0, 3);
  const moreMobileTabs = navItems.slice(3);
  const activeLabel = navItems.find(([key]) => key === activeTab)?.[1] || 'Dashboard';
  const activeInMore = moreMobileTabs.some(([key]) => key === activeTab);

  async function handleLogin(userId, pin, rtScope) {
    setLoginError('');
    let loginState = sinomanState;
    try {
      const snapshot = await loadSinomanSnapshot();
      if (snapshot.source === 'supabase') {
        loginState = snapshot.state;
        setSinomanLocalStateCacheEnabled(false);
        setSinomanState(snapshot.state);
        saveSinomanLocalState(snapshot.state);
      } else if (isSupabaseConfigured()) {
        setLoginError('Data online Sinoman belum bisa dibaca. Login ditolak agar tidak memakai PIN lama dari cache.');
        return;
      }
    } catch (error) {
      console.warn('[Sinoman] Login refresh skipped:', error);
      if (isSupabaseConfigured()) {
        setLoginError('Data online Sinoman gagal dibaca. Login ditolak agar tidak memakai PIN lama dari cache.');
        return;
      }
    }
    const sourceUsers = loginState.settings?.users || [];
    const loginUsers = getUsersForLogin(sourceUsers);
    const selectedUser = loginUsers.find((item) => item.id === userId);
    const normalizedRtScope = normalizeRt(rtScope);
    const user = selectedUser?.role === 'koordinator' || userId === 'usr_koordinator'
      ? sourceUsers.find((item) => item.role === 'koordinator' && normalizeRt(item.rtScope || item.rt) === normalizedRtScope)
      : selectedUser;
    if (!user || user.pin !== pin) {
      setLoginError('PIN tidak cocok untuk peran yang dipilih.');
      return;
    }
    const nextSession = {
      id: user.id,
      name: user.name,
      role: user.role,
      rtScope: user.role === 'koordinator' ? normalizeRt(user.rtScope || user.rt || rtScope) : null,
      authVersion: getSettingsAuthVersion(loginState.settings),
    };
    setSession(nextSession);
    if (persistSession && nextSession.role !== 'anggota') {
      saveSinomanSession(nextSession);
    }
    setActiveTab('dashboard');
    setShowMore(false);
    setRoleActionNote('');
    setMemberQualityFilter('semua');
    setGraveFilter('semua');
    setLoginError('');
  }

  function handleLogout() {
    setSession(null);
    clearSinomanSession();
    setRoleActionNote('');
    setLoginError('');
  }

  function handleCitizenBackToLanding() {
    setSession(null);
    navigate('/sinoman');
  }

  function handleCitizenClaim({ rt, houseBlock }) {
    const nextSession = {
      ...session,
      citizenRt: normalizeRt(rt),
      citizenHouseBlock: normalizeHouseBlock(houseBlock),
    };
    setSession(nextSession);
  }

  async function handleCitizenBirthDateUpdate(memberId, birthDate) {
    const claimedRt = normalizeRt(session?.citizenRt);
    const claimedBlockKey = normalizeHouseBlock(session?.citizenHouseBlock);
    const member = (sinomanState.members || []).find((item) => item.id === memberId);
    if (!member) throw new Error('Data anggota tidak ditemukan.');
    const sameAddress = claimedRt
      && claimedBlockKey
      && normalizeRt(member.ktpAddress?.rt || member.domicileAddress?.rt) === claimedRt
      && getMemberHouseBlock(member) === claimedBlockKey;
    if (!sameAddress) throw new Error('Anggota ini tidak sesuai alamat yang sedang dipilih.');
    if (!birthDate) throw new Error('Tanggal lahir wajib diisi.');
    const entry = {
      action: 'citizen_update_birth_date',
      operatorName: 'Portal Anggota',
      loginName: session?.name || 'Anggota',
      loginId: session?.id || '',
      role: session?.role || 'anggota',
      rtScope: claimedRt,
      at: new Date().toISOString(),
    };
    const history = Array.isArray(member.auditMetadata?.history) ? member.auditMetadata.history : [];
    const updatedMember = {
      ...member,
      birthDate,
      updatedAt: new Date().toISOString(),
      auditMetadata: {
        ...(member.auditMetadata || {}),
        last: entry,
        history: [...history.slice(-19), entry],
      },
    };
    patchSinomanState((current) => ({
      ...current,
      members: (current.members || []).map((item) => (item.id === memberId ? updatedMember : item)),
    }));
    await saveSinomanMember(updatedMember);
  }

  function goTab(key) {
    const message = roleAccessMessage(key, activeUser?.role);
    if (message) {
      setRoleActionNote(message);
      setShowMore(false);
      return;
    }
    setRoleActionNote('');
    setActiveTab(key);
    setShowMore(false);
  }

  function patchSinomanState(updater) {
    setSinomanState((current) => {
      const nextState = typeof updater === 'function' ? updater(current) : updater;
      saveSinomanLocalState(nextState);
      return nextState;
    });
  }

  async function refreshSinomanFromSupabase() {
    const snapshot = await loadSinomanSnapshot();
    if (snapshot.source !== 'supabase') return false;
    setSinomanLocalStateCacheEnabled(false);
    setSinomanState(snapshot.state);
    saveSinomanLocalState(snapshot.state);
    return true;
  }

  async function handleStandaloneSaveSettings(settings) {
    const authChanged = getUsersAccessSignature(settings) !== getUsersAccessSignature(sinomanState.settings);
    const nextSettings = withPengurusAudit({
      ...settings,
      monthlyDuesStartPeriod: String(settings.monthlyDuesStartPeriod || today().slice(0, 7)).slice(0, 7),
      maintenanceStartYear: Number(settings.maintenanceStartYear || settings.tahunMulaiPemeliharaan || currentYear()) || currentYear(),
      auditMetadata: {
        ...(settings.auditMetadata || {}),
        authVersion: authChanged ? new Date().toISOString() : getSettingsAuthVersion(settings) || getSettingsAuthVersion(sinomanState.settings),
      },
    }, 'save_settings');
    if (!nextSettings) return;
    patchSinomanState((current) => ({ ...current, settings: nextSettings }));

    try {
      await saveSinomanSettings(nextSettings);
      const snapshot = await loadSinomanSnapshot();
      if (snapshot.source === 'supabase') {
        setSinomanLocalStateCacheEnabled(false);
        const syncedPeriod = snapshot.state.settings?.monthlyDuesStartPeriod || '';
        if (syncedPeriod === nextSettings.monthlyDuesStartPeriod) {
          setSinomanState(snapshot.state);
          saveSinomanLocalState(snapshot.state);
          setKasActionNote('Pengaturan Sinoman disimpan ke lokal dan Supabase.');
          return;
        }
      }
      patchSinomanState((current) => ({ ...current, settings: nextSettings }));
      setKasActionNote('Pengaturan tersimpan lokal. Nilai Mulai Iuran Bulanan belum terbaca kembali dari Supabase, pastikan kolom SQL sudah aktif.');
    } catch (error) {
      setKasActionNote(error?.message || 'Pengaturan tersimpan lokal, tapi gagal dikirim ke Supabase.');
    }
  }

  async function handleStandaloneResetTestingData() {
    const cleanState = {
      ...sinomanInitialState,
      settings: sinomanState.settings,
      officers: [],
      members: [],
      blocks: [],
      graves: [],
      burialRecords: [],
      maintenanceBills: [],
      dues: [],
      purchases: [],
      transactions: [],
      inventory: [],
      inventoryUsageLogs: [],
      workPlans: [],
      archives: [],
    };
    patchSinomanState(cleanState);

    try {
      await resetSinomanOperationalData(cleanState);
      await refreshSinomanFromSupabase();
      setKasActionNote('Data testing berhasil direset. Pengaturan dan PIN tetap dipertahankan.');
    } catch (error) {
      setKasActionNote(error?.message || 'Data lokal berhasil direset, tapi reset Supabase gagal.');
    }
  }

  async function handleStandaloneResetFinancialData() {
    const cleanState = {
      ...sinomanState,
      maintenanceBills: [],
      dues: [],
      duesCollections: [],
      purchases: [],
      transactions: [],
    };
    patchSinomanState(cleanState);

    try {
      await resetSinomanFinancialData();
      await refreshSinomanFromSupabase();
      setKasActionNote('Transaksi keuangan berhasil direset. Daftar anggota tetap dipertahankan.');
    } catch (error) {
      setKasActionNote(error?.message || 'Data keuangan lokal berhasil direset, tapi reset Supabase gagal.');
    }
  }

  function handleStandaloneExportMemberTemplate() {
    downloadCsv('template-import-anggota-sinoman.csv', memberImportHeaders, memberTemplateRows);
  }

  function handleStandaloneExportMembers() {
    downloadCsv(
      `export-anggota-sinoman-${today()}.csv`,
      memberImportHeaders,
      membersToExportRows(sinomanState.members),
    );
  }

  async function handleStandaloneImportMembers({ file, mode }) {
    if (!file) {
      setKasActionNote('Pilih file CSV import anggota terlebih dahulu.');
      return;
    }
    if (!/\.csv$/i.test(file.name)) {
      setKasActionNote('Import saat ini memakai CSV. Simpan file Excel sebagai CSV dulu, lalu import ulang.');
      return;
    }

    try {
      const text = await file.text();
      const importedRows = parseCsv(text);
      const sourceMembers = mode === 'append' ? sinomanState.members : [];
      const { members: importedMembers, purchases: importedPurchases } = buildImportPayloadFromRows(importedRows, sourceMembers);
      if (!importedMembers.length) {
        setKasActionNote('Tidak ada anggota valid yang bisa diimport dari file CSV.');
        return;
      }

      const existingKeys = new Set(sinomanState.members.map(memberImportKey));
      const appendMembers = importedMembers.filter((member) => !existingKeys.has(memberImportKey(member)));
      const appendMemberIds = new Set(appendMembers.map((member) => member.id));
      const appendPurchases = importedPurchases.filter((purchase) => appendMemberIds.has(purchase.memberId));
      const nextState = normalizeState(mode === 'replace'
        ? {
            ...sinomanState,
            members: importedMembers,
            blocks: [],
            graves: [],
            burialRecords: [],
            maintenanceBills: [],
            dues: [],
            purchases: importedPurchases,
            transactions: [],
            inventory: [],
            inventoryUsageLogs: [],
            workPlans: [],
            archives: [],
          }
        : {
            ...sinomanState,
            members: [
              ...appendMembers,
              ...sinomanState.members,
            ],
            purchases: [
              ...appendPurchases,
              ...sinomanState.purchases,
            ],
          });

      patchSinomanState(nextState);

      if (mode === 'replace') {
        await resetSinomanOperationalData({ ...nextState, settings: sinomanState.settings });
      }
      await pushSinomanSnapshotToSupabase(nextState);
      await refreshSinomanFromSupabase();

      const addedCount = mode === 'append'
        ? appendMembers.length
        : importedMembers.length;
      setKasActionNote(`${addedCount} anggota berhasil diimport (${mode === 'replace' ? 'replace' : 'append'}).`);
    } catch (error) {
      setKasActionNote(error?.message || 'Import anggota gagal diproses.');
    }
  }

  function handleStandaloneBackupData() {
    const backupState = normalizeState(sinomanState);
    downloadJson(`backup-sinoman-lengkap-${today()}.json`, {
      app: 'sinoman',
      type: 'full-backup',
      version: 1,
      exportedAt: new Date().toISOString(),
      state: backupState,
    });
    setKasActionNote('Backup lengkap Sinoman berhasil diunduh.');
  }

  async function handleStandaloneRestoreData(file) {
    if (!file) {
      setKasActionNote('Pilih file backup Sinoman terlebih dahulu.');
      return;
    }
    if (!/\.json$/i.test(file.name)) {
      setKasActionNote('Restore hanya menerima file backup JSON Sinoman.');
      return;
    }

    try {
      const text = await file.text();
      const payload = JSON.parse(text);
      const rawState = payload?.state || payload?.data || payload;
      if (!rawState?.settings || !Array.isArray(rawState.members)) {
        throw new Error('Format file backup Sinoman tidak valid.');
      }

      const restoredState = normalizeState(rawState);
      patchSinomanState(restoredState);

      try {
        await replaceSinomanSnapshotInSupabase(restoredState);
        await refreshSinomanFromSupabase();
        setKasActionNote('Restore lengkap berhasil. Data lokal dan Supabase sudah diganti sesuai file backup.');
      } catch (syncError) {
        setKasActionNote(syncError?.message === 'Supabase belum dikonfigurasi.'
          ? 'Restore lengkap berhasil di data lokal.'
          : syncError?.message || 'Restore lokal berhasil, tapi sinkron Supabase gagal.');
      }
    } catch (error) {
      setKasActionNote(error?.message || 'Restore backup gagal diproses.');
    }
  }

  async function ensureMembersSaved(memberIds) {
    const ids = [...new Set((memberIds || []).filter(Boolean))];
    if (!ids.length) return;
    const members = ids
      .map((id) => sinomanState.members.find((member) => member.id === id))
      .filter(Boolean);
    await Promise.all(members.map((member) => saveSinomanMember(member)));
  }

  async function ensureGravesSaved(graveIds) {
    const ids = [...new Set((graveIds || []).filter(Boolean))];
    if (!ids.length) return;
    const graves = ids
      .map((id) => sinomanState.graves.find((grave) => grave.id === id))
      .filter(Boolean);
    await Promise.all(graves.map((grave) => saveSinomanGrave(grave)));
  }

  async function handleStandaloneAddMember(member, purchase, deceasedPlacement = null) {
    if (!getRequiredMemberRt(member)) {
      const message = 'RT anggota wajib diisi sebelum data bisa disimpan.';
      setMemberActionNote(message);
      return { ok: false, message };
    }
    const auditedMember = withPengurusAudit(member, 'add_member');
    if (!auditedMember) return { ok: false, message: 'Nama penginput wajib diisi sebelum data anggota bisa disimpan.' };
    const auditedPurchase = purchase ? withPengurusAudit(purchase, 'add_member_purchase') : null;
    if (purchase && !auditedPurchase) return { ok: false, message: 'Nama penginput wajib diisi sebelum data lahan bisa disimpan.' };
    const transaction = purchase?.paid > 0
      ? withPengurusAudit({
          id: uid('kas'),
          date: purchase.date,
          type: 'in',
          category: 'Pembelian Lahan Makam',
          description: `${member.number} - ${member.name} (${purchase.paymentMode === 'cash' ? 'lunas' : 'uang muka'})`,
          amount: purchase.paid,
          officer: purchase.officer,
          receipt: true,
        }, 'add_member_purchase_transaction')
      : null;
    if (purchase?.paid > 0 && !transaction) return;
    const deceasedHeirs = (deceasedPlacement?.heirs || []).filter((heir) => String(heir.name || '').trim());
    const primaryHeir = deceasedHeirs[0] || {};
    const shouldUseRw04Grave = auditedMember.status === 'meninggal' && deceasedPlacement?.buriedAtRw04 !== false;
    const graveDraft = shouldUseRw04Grave
      ? sinomanState.graves.find((grave) => grave.id === deceasedPlacement?.graveId)
        || deceasedPlacement?.graveDraft
        || getAvailableGravesForApproval(sinomanState, auditedMember.id)[0]
      : null;
    if (shouldUseRw04Grave && !graveDraft) {
      setMemberActionNote('Pilih makam sebelum menyimpan data almarhum.');
      return { ok: false, message: 'Pilih makam sebelum menyimpan data almarhum.' };
    }
    const burialRecord = graveDraft
      ? {
          id: `kubur_${graveDraft.id}`,
          graveId: graveDraft.id,
          occupantType: 'anggota',
          memberId: auditedMember.id,
          deceasedName: auditedMember.name,
          burialDate: auditedMember.deathDate || new Date().toISOString().slice(0, 10),
          responsibleMemberId: primaryHeir.memberId || '',
          responsibleName: primaryHeir.name || auditedMember.heirName || '',
          responsiblePhone: primaryHeir.phone || auditedMember.heirPhone || '',
          responsibleAddress: '',
          maintenanceRequired: true,
          source: 'Tambah data almarhum',
          notes: auditedMember.notes || '',
        }
      : null;
    const gravePayload = graveDraft
      ? {
          ...graveDraft,
          status: 'terpakai',
          memberId: auditedMember.id,
          occupantType: 'anggota',
          burialRecordId: burialRecord.id,
          deceasedName: auditedMember.name,
          deathDate: auditedMember.deathDate || burialRecord.burialDate,
          burialDate: auditedMember.deathDate || burialRecord.burialDate,
          heirName: primaryHeir.name || auditedMember.heirName || '',
          heirPhone: primaryHeir.phone || auditedMember.heirPhone || '',
          responsibleMemberId: primaryHeir.memberId || '',
          maintenanceRequired: true,
          notes: auditedMember.notes || graveDraft.notes || '',
        }
      : null;
    const auditedGrave = gravePayload ? withPengurusAudit(gravePayload, 'add_deceased_member_grave') : null;
    if (gravePayload && !auditedGrave) return { ok: false, message: 'Nama penginput wajib diisi sebelum data makam bisa disimpan.' };
    const auditedBurialRecord = burialRecord ? withPengurusAudit(burialRecord, 'add_deceased_member_burial_record') : null;
    if (burialRecord && !auditedBurialRecord) return { ok: false, message: 'Nama penginput wajib diisi sebelum data pemakaman bisa disimpan.' };
    patchSinomanState((current) => ({
      ...current,
      members: [auditedMember, ...current.members],
      purchases: auditedPurchase ? [auditedPurchase, ...current.purchases] : current.purchases,
      transactions: transaction ? [transaction, ...current.transactions] : current.transactions,
      graves: auditedGrave
        ? [
            ...(current.graves.some((grave) => grave.id === auditedGrave.id) ? [] : [auditedGrave]),
            ...current.graves.map((grave) => (grave.id === auditedGrave.id ? auditedGrave : grave)),
          ]
        : current.graves,
      burialRecords: auditedBurialRecord
        ? [
            auditedBurialRecord,
            ...(current.burialRecords || []).filter((record) => record.id !== auditedBurialRecord.id && record.graveId !== auditedBurialRecord.graveId),
          ]
        : current.burialRecords,
    }));

    try {
      await saveSinomanMember(auditedMember);
      if (auditedPurchase) {
        await saveSinomanPurchase(auditedPurchase);
      }
      if (transaction) {
        await saveSinomanTransaction(transaction);
      }
      if (auditedGrave) {
        await saveSinomanGrave(auditedGrave);
      }
      if (auditedBurialRecord) {
        await saveSinomanBurialRecord(auditedBurialRecord);
      }
      setMemberActionNote('Data berhasil disimpan.');
      return { ok: true };
    } catch (error) {
      setMemberActionNote(error?.message || 'Anggota baru tersimpan lokal, tapi gagal dikirim ke Supabase.');
      return { ok: false, message: error?.message || 'Anggota baru tersimpan lokal, tapi gagal dikirim ke Supabase.' };
    }
  }

  async function handleStandaloneUpdateMember(memberId, updates) {
    setMemberActionNote('');
    const failedUpdate = (message) => ({ ok: false, message });
    const currentMember = sinomanState.members.find((member) => member.id === memberId);
    if (!currentMember) return failedUpdate('Anggota yang diajukan tidak ditemukan di data anggota. Coba refresh data lalu approve lagi.');

    const hasStatusUpdate = Object.prototype.hasOwnProperty.call(updates, 'status');
    const deathDate = updates.deathDate || new Date().toISOString().slice(0, 10);
    const heirs = (updates.heirs || []).filter((heir) => String(heir.name || '').trim());
    const primaryHeir = heirs[0] || {};
    let nextMember = {
      ...currentMember,
      ...updates,
      ktpAddress: updates.ktpAddress ? normalizeAddress(updates.ktpAddress) : currentMember.ktpAddress,
      domicileAddress: updates.domicileAddress ? normalizeAddress(updates.domicileAddress) : currentMember.domicileAddress,
    };
    if (!getRequiredMemberRt(nextMember)) {
      const message = 'RT anggota wajib diisi sebelum data bisa disimpan.';
      setMemberActionNote(message);
      return failedUpdate(message);
    }

    let gravePayloads = [];
    let burialRecordPayload = null;
    let deletedBurialRecordIds = [];

    if (hasStatusUpdate) {
      if (updates.status === 'meninggal') {
        const buriedAtRw04 = updates.buriedAtRw04 !== false;
        let targetGrave = null;
        if (buriedAtRw04) {
          const pendingProposedGraveIds = new Set((sinomanState.memberChangeRequests || [])
            .filter((request) => request.status === 'pending')
            .map((request) => request.proposedData?.graveId)
            .filter(Boolean));
          const autoApprovalGrave = getAvailableGravesForApproval(sinomanState, memberId)
            .find((graveItem) => !pendingProposedGraveIds.has(graveItem.id) || graveItem.id === updates.graveId);
          const grave = sinomanState.graves.find((item) => item.id === updates.graveId)
            || updates.graveDraft
            || autoApprovalGrave;
          if (!grave) {
            const message = 'Pilih makam sebelum mengubah status anggota menjadi meninggal.';
            setMemberActionNote(message);
            return failedUpdate(message);
          }

          const existingRecord = sinomanState.burialRecords?.find((record) => record.graveId === grave.id);
          const verificationNote = updates.needsVerification ? 'Perlu verifikasi pengurus' : '';
          burialRecordPayload = {
            id: existingRecord?.id || `kubur_${grave.id}`,
            graveId: grave.id,
            occupantType: 'anggota',
            memberId,
            deceasedName: nextMember.name,
            burialDate: deathDate,
            responsibleMemberId: primaryHeir.memberId || '',
            responsibleName: primaryHeir.name || '',
            responsiblePhone: primaryHeir.phone || '',
            responsibleAddress: '',
            maintenanceRequired: true,
            source: 'Edit status anggota',
            notes: [updates.notes || currentMember.notes || '', verificationNote].filter(Boolean).join(' | '),
          };

          targetGrave = {
            ...grave,
            status: 'terpakai',
            memberId,
            occupantType: 'anggota',
            burialRecordId: burialRecordPayload.id,
            deceasedName: nextMember.name,
            deathDate,
            burialDate: deathDate,
            heirName: primaryHeir.name || '',
            heirPhone: primaryHeir.phone || '',
            responsibleMemberId: primaryHeir.memberId || '',
            maintenanceRequired: true,
            needsVerification: Boolean(updates.needsVerification),
            notes: [updates.notes || grave.notes || '', verificationNote].filter(Boolean).join(' | '),
          };
        }

        gravePayloads = sinomanState.graves
          .filter((graveItem) => graveItem.memberId === memberId && graveItem.id !== targetGrave?.id)
          .map((graveItem) => ({
            ...graveItem,
            status: 'tersedia',
            memberId: '',
            occupantType: '',
            burialRecordId: '',
            deceasedName: '',
            deathDate: '',
            burialDate: '',
            heirName: '',
            heirPhone: '',
            responsibleMemberId: '',
            maintenanceRequired: false,
            needsVerification: false,
          }));
        const clearedGraveIds = new Set(gravePayloads.map((graveItem) => graveItem.id));
        deletedBurialRecordIds = (sinomanState.burialRecords || [])
          .filter((record) => record.memberId === memberId || clearedGraveIds.has(record.graveId))
          .filter((record) => record.id !== burialRecordPayload?.id)
          .map((record) => record.id);
        if (targetGrave) gravePayloads.push(targetGrave);

        nextMember = {
          ...nextMember,
          status: 'meninggal',
          deathDate,
          previousStatus: currentMember.status === 'meninggal' ? currentMember.previousStatus : currentMember.status,
          santunanEligible: currentMember.status === 'meninggal'
            ? currentMember.santunanEligible
            : currentMember.status !== 'pasif',
          wajibIuran: false,
          heirs,
          heirName: primaryHeir.name || '',
          heirPhone: primaryHeir.phone || '',
          graveId: '',
          graveDraft: null,
          buriedAtRw04,
          maintenanceRequired: false,
          needsVerification: false,
          passiveReason: '',
          passiveNote: '',
          passiveCurrentAddress: '',
        };
      } else {
        if (currentMember.status === 'meninggal') {
          const linkedGraves = sinomanState.graves.filter((grave) => grave.memberId === memberId);
          const linkedGraveIds = new Set(linkedGraves.map((grave) => grave.id));
          gravePayloads = linkedGraves.map((grave) => ({
            ...grave,
            status: 'tersedia',
            memberId: '',
            occupantType: '',
            burialRecordId: '',
            deceasedName: '',
            deathDate: '',
            burialDate: '',
            heirName: '',
            heirPhone: '',
            responsibleMemberId: '',
            maintenanceRequired: false,
          }));
          deletedBurialRecordIds = (sinomanState.burialRecords || [])
            .filter((record) => record.memberId === memberId || linkedGraveIds.has(record.graveId))
            .map((record) => record.id);
        }
        nextMember = {
          ...nextMember,
          status: updates.status,
          deathDate: '',
          previousStatus: '',
          santunanEligible: false,
          wajibIuran: updates.status === 'aktif' ? updates.wajibIuran ?? true : false,
          passiveReason: updates.status === 'pasif' ? updates.passiveReason || '' : '',
          passiveNote: updates.status === 'pasif' ? updates.passiveNote || '' : '',
          passiveCurrentAddress: updates.status === 'pasif' ? updates.passiveCurrentAddress || '' : '',
        };
      }
    }

    const updatedPurchase = updates.landStatus || updates.landTotal
      ? sinomanState.purchases.find((purchase) => purchase.memberId === memberId)
      : null;
    const nextPurchase = updatedPurchase
      ? updates.landStatus === 'historical_paid'
        ? { ...updatedPurchase, total: 0, paid: 0, paymentMode: 'historical_paid', notes: 'Lunas sebelum sistem' }
        : { ...updatedPurchase, total: Number(updates.landTotal) || updatedPurchase.total, paymentMode: 'cicil', notes: updatedPurchase.notes === 'Lunas sebelum sistem' ? 'Harga lahan disepakati, belum ada pembayaran' : updatedPurchase.notes }
      : null;
    const auditedNextMember = withPengurusAudit(nextMember, 'update_member');
    if (!auditedNextMember) return failedUpdate('Nama penginput wajib diisi sebelum approval bisa disimpan.');
    const auditedGravePayloads = gravePayloads
      .map((grave) => withPengurusAudit(grave, 'update_member_grave'))
      .filter(Boolean);
    if (gravePayloads.length !== auditedGravePayloads.length) return failedUpdate('Nama penginput wajib diisi sebelum data makam bisa disimpan.');
    const auditedBurialRecordPayload = burialRecordPayload
      ? withPengurusAudit(burialRecordPayload, 'update_member_burial_record')
      : null;
    if (burialRecordPayload && !auditedBurialRecordPayload) return failedUpdate('Nama penginput wajib diisi sebelum data pemakaman bisa disimpan.');
    const auditedNextPurchase = nextPurchase ? withPengurusAudit(nextPurchase, 'update_member_purchase') : null;
    if (nextPurchase && !auditedNextPurchase) return failedUpdate('Nama penginput wajib diisi sebelum data lahan bisa disimpan.');

    patchSinomanState((current) => ({
      ...current,
      members: current.members.map((member) => (member.id === memberId ? auditedNextMember : member)),
      graves: hasStatusUpdate
        ? [
            ...auditedGravePayloads.filter((changedGrave) => !current.graves.some((grave) => grave.id === changedGrave.id)),
            ...current.graves.map((grave) => {
              const changedGrave = auditedGravePayloads.find((item) => item.id === grave.id);
              return changedGrave || grave;
            }),
          ]
        : current.graves,
      burialRecords: hasStatusUpdate
        ? [
            ...(auditedBurialRecordPayload
              ? [auditedBurialRecordPayload]
              : []),
            ...(current.burialRecords || []).filter((record) => (
              record.id !== auditedBurialRecordPayload?.id
              && !deletedBurialRecordIds.includes(record.id)
            )),
          ]
        : current.burialRecords,
      purchases: current.purchases.map((purchase) => (
        purchase.memberId === memberId && (updates.landStatus || updates.landTotal)
          ? auditedNextPurchase || purchase
          : purchase
      )),
    }));

    try {
      await saveSinomanMember(auditedNextMember);
      if (auditedNextPurchase) {
        await saveSinomanPurchase(auditedNextPurchase);
      }
      await Promise.all(auditedGravePayloads.map((grave) => saveSinomanGrave(grave)));
      if (auditedBurialRecordPayload) {
        await saveSinomanBurialRecord(auditedBurialRecordPayload);
      }
      await Promise.all(deletedBurialRecordIds.map((id) => deleteSinomanBurialRecord(id)));
      if (hasStatusUpdate || nextPurchase) {
        await refreshSinomanFromSupabase();
      }
      setMemberActionNote('Data berhasil disimpan.');
      return { ok: true };
    } catch (error) {
      const message = error?.message || 'Perubahan anggota tersimpan lokal, tapi gagal dikirim ke Supabase.';
      setMemberActionNote(message);
      return failedUpdate(message);
    }
  }

  async function handleStandaloneRequestMemberChange(request) {
    const nextRequest = {
      ...request,
      submittedByName: request.submittedByName || activeUser?.name || `Koordinator RT ${session?.rtScope || ''}`.trim(),
      submittedByRt: request.submittedByRt || session?.rtScope || activeUser?.rtScope || '',
      updatedAt: new Date().toISOString(),
    };
    patchSinomanState((current) => ({
      ...current,
      memberChangeRequests: [
        nextRequest,
        ...(current.memberChangeRequests || []),
      ],
    }));
    try {
      await saveSinomanMemberChangeRequest(nextRequest);
      setMemberActionNote('Perubahan dikirim ke pengurus untuk disetujui.');
    } catch (error) {
      setMemberActionNote(error?.message || 'Perubahan tersimpan lokal, tapi gagal dikirim ke Supabase.');
    }
  }

  async function handleStandaloneApproveMemberRegistration(request) {
    const proposed = request?.proposedData || {};
    const rt = normalizeRt(proposed.ktpAddress?.rt || proposed.domicileAddress?.rt || request.submittedByRt);
    if (!rt) {
      const message = 'RT pendaftaran wajib diisi sebelum pengajuan bisa disetujui.';
      setMemberActionNote(message);
      return { ok: false, message };
    }
    const address = normalizeAddress(proposed.ktpAddress || {
      street: proposed.address || proposed.houseBlock ? `Wisma Lidah Kulon ${proposed.houseBlock || ''}`.trim() : 'Wisma Lidah Kulon',
      rt,
      rw: '04',
      village: 'Bangkingan',
      district: 'Lakarsantri',
      city: 'Surabaya',
    });
    const memberId = proposed.memberId || uid('ang');
    const paymentPlan = proposed.paymentPlan === 'installment' ? 'cicilan' : 'sekaligus';
    const landTotal = Number(proposed.landTotal || sinomanState.settings?.hargaLahan || 3500000);
    const normalizedNik = String(proposed.nik || '').replace(/\D/g, '');
    if (normalizedNik.length !== 16) {
      const message = 'NIK pendaftaran wajib diisi 16 digit sebelum pengajuan bisa disetujui.';
      setMemberActionNote(message);
      return { ok: false, message };
    }
    const nikAlreadyRegistered = (sinomanState.members || []).some((member) => (
      member.id !== memberId
      && member.verificationStatus !== 'rejected'
      && String(member.nik || '').replace(/\D/g, '') === normalizedNik
    ));
    if (nikAlreadyRegistered) {
      const message = 'NIK pendaftaran sudah tercatat pada anggota lain. Approval dibatalkan untuk mencegah data ganda.';
      setMemberActionNote(message);
      return { ok: false, message };
    }
    const member = {
      id: memberId,
      number: proposed.number || getNextMemberNumber(sinomanState.members || [], rt),
      name: String(proposed.name || request.memberName || '').trim(),
      nik: normalizedNik,
      gender: proposed.gender || '',
      birthPlace: proposed.birthPlace || '',
      birthDate: proposed.birthDate || '',
      phone: proposed.phone || '',
      job: proposed.job || '',
      photo: proposed.photo || '',
      photoPublicId: proposed.photoPublicId || '',
      photoThumbUrl: proposed.photoThumbUrl || '',
      address: address.street,
      ktpAddress: address,
      domicileSameAsKtp: true,
      domicileAddress: normalizeAddress(proposed.domicileAddress || address),
      status: 'aktif',
      wajibIuran: proposed.wajibIuran !== false,
      joinedAt: today(),
      heirName: '',
      heirPhone: '',
      notes: proposed.notes || 'Pengajuan pendaftaran anggota dari portal warga.',
      verificationStatus: 'approved',
      submittedByRole: request.submittedByRole || 'anggota',
      submittedByRt: rt,
      submittedByName: request.submittedByName || proposed.name || '',
      submittedAt: request.createdAt || today(),
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      auditMetadata: {
        source: 'portal_pendaftaran_anggota',
        registrationRequestId: request.id,
      },
    };
    const purchase = {
      id: uid('lahan'),
      memberId,
      graveId: '',
      date: today(),
      total: landTotal,
      paid: 0,
      paymentMode: 'cicil',
      installments: proposed.paymentPlan === 'installment' ? 12 : 1,
      officer: 'Pengurus',
      notes: `Pengajuan pendaftaran warga - rencana pembayaran ${paymentPlan}, belum ada pembayaran.`,
      auditMetadata: {
        registrationRequestId: request.id,
        paymentPlan: proposed.paymentPlan === 'installment' ? 'installment' : 'cash',
        paymentPlanLabel: paymentPlan,
        paymentStatus: 'unpaid_commitment',
      },
    };
    const result = await handleStandaloneAddMember(member, purchase);
    return result?.ok ? { ...result, member, purchase } : result;
  }

  async function handleStandaloneApproveMemberChange(requestId) {
    const request = (sinomanState.memberChangeRequests || []).find((item) => item.id === requestId);
    if (!request || request.status !== 'pending') return;
    const updateResult = request.type === 'member_registration'
      ? await handleStandaloneApproveMemberRegistration(request)
      : await handleStandaloneUpdateMember(request.memberId, { ...(request.proposedData || {}), needsVerification: false });
    if (!updateResult?.ok) {
      setMemberActionNote(updateResult?.message || 'Approval belum disimpan karena perubahan data anggota belum berhasil diterapkan.');
      return;
    }
    const reviewedRequest = {
      ...request,
      status: 'approved',
      memberId: request.type === 'member_registration' ? (updateResult.member?.id || request.memberId) : request.memberId,
      memberNumber: request.type === 'member_registration' ? (updateResult.member?.number || request.memberNumber) : request.memberNumber,
      memberName: request.type === 'member_registration' ? (updateResult.member?.name || request.memberName) : request.memberName,
      reviewedAt: new Date().toISOString(),
      reviewedBy: activeUser?.name || 'Pengurus',
      reviewedByRole: 'pengurus',
      updatedAt: new Date().toISOString(),
    };
    patchSinomanState((current) => ({
      ...current,
      memberChangeRequests: (current.memberChangeRequests || []).map((item) => (
        item.id === requestId ? reviewedRequest : item
      )),
    }));
    try {
      await saveSinomanMemberChangeRequest(reviewedRequest);
    } catch (error) {
      setMemberActionNote(error?.message || 'Perubahan disetujui lokal, tapi status review gagal dikirim ke Supabase.');
      return;
    }
    setMemberActionNote(request.type === 'member_registration'
      ? 'Pendaftaran anggota disetujui dan data anggota baru sudah dibuat.'
      : 'Perubahan koordinator disetujui dan data sudah diterapkan.');
  }

  async function handleStandaloneRejectMemberChange(requestId) {
    const request = (sinomanState.memberChangeRequests || []).find((item) => item.id === requestId);
    if (!request || request.status !== 'pending') return;
    const reviewedRequest = {
      ...request,
      status: 'rejected',
      reviewedAt: new Date().toISOString(),
      reviewedBy: activeUser?.name || 'Pengurus',
      reviewedByRole: 'pengurus',
      updatedAt: new Date().toISOString(),
    };
    patchSinomanState((current) => ({
      ...current,
      memberChangeRequests: (current.memberChangeRequests || []).map((item) => (
        item.id === requestId ? reviewedRequest : item
      )),
    }));
    try {
      await saveSinomanMemberChangeRequest(reviewedRequest);
    } catch (error) {
      setMemberActionNote(error?.message || 'Perubahan ditolak lokal, tapi status review gagal dikirim ke Supabase.');
      return;
    }
    setMemberActionNote('Perubahan koordinator ditolak.');
  }

  async function handleStandaloneDeleteMember(memberId) {
    const targetGraveIds = new Set([
      ...sinomanState.graves
        .filter((grave) => grave.memberId === memberId)
        .map((grave) => grave.id),
      ...sinomanState.burialRecords
        .filter((record) => record.memberId === memberId)
        .map((record) => record.graveId)
        .filter(Boolean),
    ]);
    patchSinomanState((current) => ({
      ...current,
      members: current.members.filter((member) => member.id !== memberId),
      purchases: current.purchases.filter((purchase) => purchase.memberId !== memberId),
      dues: (current.dues || []).filter((due) => due.memberId !== memberId && !targetGraveIds.has(due.graveId)),
      burialRecords: (current.burialRecords || []).filter((record) => record.memberId !== memberId),
      maintenanceBills: (current.maintenanceBills || []).filter((bill) => !targetGraveIds.has(bill.graveId)),
      graves: (current.graves || []).map((grave) => (
        targetGraveIds.has(grave.id)
          ? {
              ...grave,
              status: 'tersedia',
              memberId: '',
              occupantType: '',
              deceasedName: '',
              deathDate: '',
              burialDate: '',
              heirName: '',
              heirPhone: '',
              responsibleMemberId: '',
              burialRecordId: '',
              maintenanceRequired: false,
              needsVerification: false,
              notes: '',
            }
          : grave
      )),
    }));
    try {
      await deleteSinomanMemberWithOperationalData(memberId);
      await refreshSinomanFromSupabase();
      setMemberActionNote('Data berhasil dihapus.');
    } catch (error) {
      setMemberActionNote(error?.message || 'Anggota dihapus lokal, tapi gagal dihapus dari Supabase.');
    }
  }

  async function handleStandaloneMarkDeceased(deathData) {
    const member = sinomanState.members.find((item) => item.id === deathData.memberId);
    const grave = sinomanState.graves.find((item) => item.id === deathData.graveId) || deathData.graveDraft;
    if (!member || !grave) return;

    const heirs = (deathData.heirs || []).filter((heir) => String(heir.name || '').trim());
    const primaryHeir = heirs[0] || {};
    const updatedMember = {
      ...member,
      status: 'meninggal',
      deathDate: deathData.deathDate,
      previousStatus: member.status,
      santunanEligible: member.status !== 'pasif',
      wajibIuran: false,
      heirs,
      heirName: primaryHeir.name || member.heirName || '',
      heirPhone: primaryHeir.phone || member.heirPhone || '',
      notes: deathData.notes || member.notes || '',
    };
    const updatedGrave = {
      ...grave,
      status: 'terpakai',
      memberId: member.id,
      occupantType: 'anggota',
      deceasedName: member.name,
      deathDate: deathData.deathDate,
      burialDate: deathData.deathDate,
      heirName: primaryHeir.name || member.heirName || '',
      maintenanceRequired: true,
      notes: deathData.notes || grave.notes || '',
    };
    const burialRecord = {
      id: `kubur_${grave.id}`,
      graveId: grave.id,
      occupantType: 'anggota',
      memberId: member.id,
      deceasedName: member.name,
      burialDate: deathData.deathDate,
      responsibleMemberId: primaryHeir.memberId || '',
      responsibleName: primaryHeir.name || member.heirName || '',
      responsiblePhone: primaryHeir.phone || member.heirPhone || '',
      responsibleAddress: '',
      maintenanceRequired: true,
      source: 'Input anggota meninggal',
      notes: deathData.notes || '',
    };

    const auditedMember = withPengurusAudit(updatedMember, 'mark_deceased_member');
    const auditedGrave = withPengurusAudit(updatedGrave, 'mark_deceased_grave');
    const auditedBurialRecord = withPengurusAudit(burialRecord, 'mark_deceased_burial_record');
    if (!auditedMember || !auditedGrave || !auditedBurialRecord) return;

    patchSinomanState((current) => {
      const graveExists = current.graves.some((item) => item.id === grave.id);
      return {
        ...current,
        members: current.members.map((item) => (item.id === member.id ? auditedMember : item)),
        graves: graveExists
          ? current.graves.map((item) => (item.id === grave.id ? auditedGrave : item))
          : [auditedGrave, ...current.graves],
        burialRecords: current.burialRecords.some((item) => item.graveId === grave.id)
          ? current.burialRecords.map((item) => (item.graveId === grave.id ? auditedBurialRecord : item))
          : [auditedBurialRecord, ...current.burialRecords],
      };
    });

    try {
      await saveSinomanMember(auditedMember);
      await saveSinomanGrave(auditedGrave);
      await saveSinomanBurialRecord(auditedBurialRecord);
      await refreshSinomanFromSupabase();
      setMemberActionNote('Data berhasil disimpan.');
    } catch (error) {
      setMemberActionNote(error?.message || 'Data meninggal tersimpan lokal, tapi gagal dikirim ke Supabase.');
    }
  }

  async function handleStandaloneAddBlock(block) {
    const payload = withPengurusAudit(block, 'add_block');
    if (!payload) return;
    patchSinomanState((current) => ({
      ...current,
      blocks: [...current.blocks, payload],
    }));
    try {
      await saveSinomanBlock(payload);
      setGraveActionNote('Data berhasil disimpan.');
    } catch (error) {
      setGraveActionNote(error?.message || 'Blok makam tersimpan lokal, tapi gagal dikirim ke Supabase.');
    }
  }

  async function handleStandaloneUpdateBlock(updatedBlock) {
    const payload = withPengurusAudit(updatedBlock, 'update_block');
    if (!payload) return;
    patchSinomanState((current) => ({
      ...current,
      blocks: current.blocks.map((block) => (block.id === payload.id ? payload : block)),
    }));
    try {
      await saveSinomanBlock(payload);
      setGraveActionNote('Data berhasil disimpan.');
    } catch (error) {
      setGraveActionNote(error?.message || 'Perubahan blok makam tersimpan lokal, tapi gagal dikirim ke Supabase.');
    }
  }

  async function handleStandaloneDeleteBlock(blockId) {
    patchSinomanState((current) => ({
      ...current,
      blocks: current.blocks.filter((block) => block.id !== blockId),
      graves: current.graves.filter((grave) => grave.blockId !== blockId),
      burialRecords: current.burialRecords.filter((record) => {
        const grave = current.graves.find((item) => item.id === record.graveId);
        return grave?.blockId !== blockId;
      }),
    }));
    try {
      await deleteSinomanBlock(blockId);
      await refreshSinomanFromSupabase();
      setGraveActionNote('Data berhasil dihapus.');
    } catch (error) {
      setGraveActionNote(error?.message || 'Blok makam dihapus lokal, tapi gagal dihapus dari Supabase.');
    }
  }

  async function handleStandaloneAddGrave(grave) {
    const nextGrave = withPengurusAudit({
      ...grave,
      occupantType: grave.memberId ? 'anggota' : (grave.status === 'terpakai' ? 'belum_jelas' : ''),
      maintenanceRequired: grave.status === 'terpakai',
    }, 'add_grave');
    if (!nextGrave) return;

    patchSinomanState((current) => ({
      ...current,
      graves: [nextGrave, ...current.graves],
    }));

    try {
      await saveSinomanGrave(nextGrave);
      setGraveActionNote('Data berhasil disimpan.');
    } catch (error) {
      setGraveActionNote(error?.message || 'Makam baru tersimpan lokal, tapi gagal dikirim ke Supabase.');
    }
  }

  async function handleStandaloneAddKas(trx) {
    const payload = withPengurusAudit({ ...trx, createdAt: trx.createdAt || new Date().toISOString() }, 'add_kas');
    if (!payload) return;
    patchSinomanState((current) => ({
      ...current,
      transactions: current.transactions.some((item) => item.id === payload.id)
        ? current.transactions.map((item) => (item.id === payload.id ? payload : item))
        : [payload, ...current.transactions],
    }));

    try {
      await saveSinomanTransaction(payload);
      setKasActionNote('Transaksi berhasil disimpan.');
    } catch (error) {
      setKasActionNote(error?.message || 'Transaksi kas tersimpan lokal, tapi gagal dikirim ke Supabase.');
    }
  }

  async function handleStandaloneSaveArchive(archive) {
    const payload = withPengurusAudit(archive, archive.id ? 'save_archive' : 'add_archive');
    if (!payload) return;
    patchSinomanState((current) => ({
      ...current,
      archives: current.archives?.some((item) => item.id === payload.id)
        ? current.archives.map((item) => (item.id === payload.id ? payload : item))
        : [payload, ...(current.archives || [])],
    }));

    try {
      await saveSinomanArchive(payload);
      setKasActionNote('Arsip berhasil disimpan.');
    } catch (error) {
      setKasActionNote(error?.message || 'Arsip tersimpan lokal, tapi gagal dikirim ke Supabase.');
    }
  }

  async function handleStandaloneDeleteArchive(id) {
    const archive = (sinomanState.archives || []).find((item) => item.id === id);
    if (archive?.auditMetadata?.generatedFrom === 'laporan') {
      setKasActionNote('Laporan resmi tidak dapat dihapus. Buat revisi baru dari menu Laporan bila diperlukan.');
      return;
    }
    patchSinomanState((current) => ({
      ...current,
      archives: (current.archives || []).filter((item) => item.id !== id),
    }));

    try {
      await deleteSinomanArchive(id);
      setKasActionNote('Arsip berhasil dihapus.');
    } catch (error) {
      setKasActionNote(error?.message || 'Arsip dihapus lokal, tapi gagal menghapus dari Supabase.');
    }
  }

  async function handleStandaloneSaveInventoryItem(item) {
    const payload = withPengurusAudit({
      id: item.id || uid('inv'),
      ...item,
      updatedAt: new Date().toISOString(),
      createdAt: item.createdAt || new Date().toISOString(),
    }, item.id ? 'update_inventory' : 'add_inventory');
    if (!payload) return;
    patchSinomanState((current) => ({
      ...current,
      inventory: (current.inventory || []).some((existing) => existing.id === payload.id)
        ? (current.inventory || []).map((existing) => (existing.id === payload.id ? payload : existing))
        : [payload, ...(current.inventory || [])],
    }));

    try {
      await saveSinomanInventoryItem(payload);
      setKasActionNote('Inventaris yayasan berhasil disimpan.');
    } catch (error) {
      setKasActionNote(error?.message || 'Inventaris tersimpan lokal, tapi gagal dikirim ke Supabase.');
    }
  }

  async function handleStandaloneDeleteInventoryItem(id) {
    patchSinomanState((current) => ({
      ...current,
      inventory: (current.inventory || []).filter((item) => item.id !== id),
      inventoryUsageLogs: (current.inventoryUsageLogs || []).filter((log) => log.inventoryItemId !== id),
    }));

    try {
      await deleteSinomanInventoryItem(id);
      setKasActionNote('Inventaris yayasan berhasil dihapus.');
    } catch (error) {
      setKasActionNote(error?.message || 'Inventaris dihapus lokal, tapi gagal menghapus dari Supabase.');
    }
  }

  async function handleStandaloneSaveInventoryUsageLog(log) {
    const payload = withPengurusAudit({
      id: log.id || uid('asetlog'),
      ...log,
      updatedAt: new Date().toISOString(),
      createdAt: log.createdAt || new Date().toISOString(),
    }, log.id ? 'update_inventory_usage_log' : 'add_inventory_usage_log');
    if (!payload) return;
    patchSinomanState((current) => ({
      ...current,
      inventoryUsageLogs: (current.inventoryUsageLogs || []).some((existing) => existing.id === payload.id)
        ? (current.inventoryUsageLogs || []).map((existing) => (existing.id === payload.id ? payload : existing))
        : [payload, ...(current.inventoryUsageLogs || [])],
    }));

    try {
      await saveSinomanInventoryUsageLog(payload);
      setKasActionNote('Riwayat penggunaan aset berhasil disimpan.');
    } catch (error) {
      setKasActionNote(error?.message || 'Riwayat penggunaan aset tersimpan lokal, tapi gagal dikirim ke Supabase.');
    }
  }

  async function handleStandaloneDeleteInventoryUsageLog(id) {
    patchSinomanState((current) => ({
      ...current,
      inventoryUsageLogs: (current.inventoryUsageLogs || []).filter((log) => log.id !== id),
    }));

    try {
      await deleteSinomanInventoryUsageLog(id);
      setKasActionNote('Riwayat penggunaan aset berhasil dihapus.');
    } catch (error) {
      setKasActionNote(error?.message || 'Riwayat penggunaan aset dihapus lokal, tapi gagal menghapus dari Supabase.');
    }
  }

  async function handleStandaloneSaveWorkPlan(plan) {
    const payload = withPengurusAudit({
      id: plan.id || uid('rky'),
      ...plan,
      updatedAt: new Date().toISOString(),
      createdAt: plan.createdAt || new Date().toISOString(),
    }, plan.id ? 'update_work_plan' : 'add_work_plan');
    if (!payload) return;
    patchSinomanState((current) => ({
      ...current,
      workPlans: (current.workPlans || []).some((existing) => existing.id === payload.id)
        ? (current.workPlans || []).map((existing) => (existing.id === payload.id ? payload : existing))
        : [payload, ...(current.workPlans || [])],
    }));

    try {
      await saveSinomanWorkPlan(payload);
      setKasActionNote('Agenda berhasil disimpan.');
    } catch (error) {
      setKasActionNote(error?.message || 'Agenda tersimpan lokal, tapi gagal dikirim ke Supabase.');
    }
  }

  async function handleStandaloneDeleteWorkPlan(id) {
    patchSinomanState((current) => ({
      ...current,
      workPlans: (current.workPlans || []).filter((plan) => plan.id !== id),
    }));

    try {
      await deleteSinomanWorkPlan(id);
      setKasActionNote('Agenda berhasil dihapus.');
    } catch (error) {
      setKasActionNote(error?.message || 'Agenda dihapus lokal, tapi gagal menghapus dari Supabase.');
    }
  }

  async function handleStandaloneAddDue(due) {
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
      const newDues = dueRows.map((row) => withPengurusAudit(row, 'add_due_batch_item'));
      const auditedTransaction = withPengurusAudit(transaction, 'add_due_batch_transaction');
      if (newDues.some((row) => !row) || !auditedTransaction) return;
      patchSinomanState((current) => ({
        ...current,
        dues: [...newDues, ...current.dues],
        transactions: [auditedTransaction, ...current.transactions],
      }));
      try {
        await ensureMembersSaved(newDues.map((item) => item.memberId));
        await ensureGravesSaved(newDues.map((item) => item.graveId));
        await saveSinomanDues(newDues);
        await saveSinomanTransaction(auditedTransaction);
        await refreshSinomanFromSupabase();
        setKasActionNote('Setoran RT berhasil disimpan.');
      } catch (error) {
        setKasActionNote(error?.message || 'Setoran RT kolektif tersimpan lokal, tapi gagal dikirim ke Supabase.');
      }
      return;
    }

    const member = sinomanState.members.find((item) => item.id === due.memberId);
    const transaction = {
      id: uid('kas'),
      date: due.date,
      createdAt: new Date().toISOString(),
      type: 'in',
      category: due.type === 'pemeliharaan' ? 'Pemeliharaan Makam' : 'Iuran Bulanan',
      description: `${due.type === 'pemeliharaan' ? 'Pemeliharaan' : 'Iuran'} ${member?.number || ''} ${member?.name || ''}`.trim(),
      amount: due.amount,
      officer: due.officer,
    };
    const auditedDue = withPengurusAudit(due, 'add_due');
    const auditedTransaction = withPengurusAudit(transaction, 'add_due_transaction');
    if (!auditedDue || !auditedTransaction) return;
    patchSinomanState((current) => ({
      ...current,
      dues: [auditedDue, ...current.dues],
      transactions: [auditedTransaction, ...current.transactions],
    }));
    try {
      await ensureMembersSaved([auditedDue.memberId]);
      await ensureGravesSaved([auditedDue.graveId]);
      await saveSinomanDue(auditedDue);
      await saveSinomanTransaction(auditedTransaction);
      setKasActionNote('Iuran berhasil disimpan.');
    } catch (error) {
      setKasActionNote(error?.message || 'Iuran tersimpan lokal, tapi gagal dikirim ke Supabase.');
    }
  }

  async function handleStandaloneSubmitDuesCollection(batch) {
    const auditedBatch = withPengurusAudit(
      batch,
      batch.status === 'submitted' ? 'submit_dues_collection' : 'save_dues_collection',
    );
    if (!auditedBatch) return;
    const mergedDraftIds = Array.isArray(auditedBatch.auditMetadata?.mergedDraftIds)
      ? auditedBatch.auditMetadata.mergedDraftIds.filter(Boolean)
      : [];
    patchSinomanState((current) => ({
      ...current,
      duesCollections: (() => {
        const currentCollections = mergedDraftIds.length > 1
          ? (current.duesCollections || []).filter((item) => !mergedDraftIds.includes(item.id) || item.id === auditedBatch.id)
          : (current.duesCollections || []);
        return currentCollections.some((item) => item.id === batch.id)
          ? currentCollections.map((item) => (item.id === auditedBatch.id ? auditedBatch : item))
          : [auditedBatch, ...currentCollections];
      })(),
    }));

    try {
      await saveSinomanDuesCollections([auditedBatch]);
      const staleDraftIds = mergedDraftIds.filter((id) => id && id !== auditedBatch.id);
      if (staleDraftIds.length) {
        await deleteSinomanDuesCollections(staleDraftIds);
      }
      setKasActionNote(
        auditedBatch.status === 'submitted'
          ? 'Setoran koordinator dikirim ke bendahara.'
          : auditedBatch.auditMetadata?.silentToast ? '' : 'Koleksi iuran tersimpan di kas koordinator.',
      );
    } catch (error) {
      setKasActionNote(error?.message || 'Koleksi iuran tersimpan lokal, tapi gagal dikirim ke Supabase.');
    }
  }

  async function handleDanawargaImportToKasKoordinator(items, period) {
    const rtScope = session?.rtScope || activeUser?.rtScope || '';
    const normalizeImportedMemberNumber = (item) => (
      item.no_anggota_sinoman
      || item.noSinoman
      || item.memberNumber
      || item.member_number
      || ''
    );
    const collectionKey = (item) => `${item.memberId || item.warga_id || ''}:${item.period || item.bulan || period}:bulanan`;
    const importedItems = items.filter((item) => Number(item.nominal || item.amount || 0) > 0).map((item) => {
      const memberNumber = normalizeImportedMemberNumber(item);
      return {
        ...item,
        memberNumber,
        member_number: memberNumber,
        no_anggota_sinoman: memberNumber,
        memberName: item.nama,
        memberId: item.warga_id,
        type: 'bulanan',
        period: item.bulan || period,
        amount: Number(item.nominal || 0),
        source: 'danawarga',
        auditMetadata: {
          ...(item.auditMetadata || {}),
          source: 'danawarga',
        },
      };
    });
    const importKeys = new Set();
    const newItems = importedItems.filter((item) => {
      const key = collectionKey(item);
      if (importKeys.has(key)) return false;
      importKeys.add(key);
      return true;
    });
    const submittedOrAcceptedKeys = new Set((sinomanState.duesCollections || [])
      .filter((batchItem) => ['submitted', 'accepted'].includes(batchItem.status))
      .filter((batchItem) => (
        batchItem.status === 'accepted'
          ? Boolean(batchItem.acceptedAt || batchItem.transactionId)
          : Boolean(batchItem.submittedAt || batchItem.transferProof || batchItem.depositorName)
      ))
      .flatMap((batchItem) => batchItem.items || [])
      .filter((item) => !item.type || item.type === 'bulanan')
      .filter((item) => Number(item.amount || item.nominal || 0) > 0)
      .map(collectionKey));
    const importableItems = newItems.filter((item) => !submittedOrAcceptedKeys.has(collectionKey(item)));
    const existingDraft = (sinomanState.duesCollections || [])
      .find((batchItem) => batchItem.rt === rtScope && batchItem.status === 'draft');
    const existingDraftKeys = new Set();
    const existingDraftItems = (existingDraft?.items || []).filter((item) => {
      if (Number(item.amount || item.nominal || 0) <= 0) return false;
      const key = collectionKey(item);
      if (existingDraftKeys.has(key)) return false;
      existingDraftKeys.add(key);
      return true;
    });
    if (!newItems.length) {
      setKasActionNote(`Import DANAWARGA ${period} dilewati karena semua item sudah ada di Kas Koordinator atau histori.`);
      setShowDanawargaImport(false);
      return;
    }
    const dueRows = importableItems.map((item) => ({
      id: uid('iur'),
      date: today(),
      memberId: item.memberId,
      memberName: item.memberName,
      type: 'bulanan',
      period: item.period,
      amount: Number(item.amount || 0),
      payer: activeUser?.name || 'Koordinator',
      officer: activeUser?.name || 'Koordinator',
      notes: `Import dari DANAWARGA · RT ${rtScope}`,
      rt: rtScope,
      auditMetadata: { source: 'danawarga', imported_at: new Date().toISOString(), status: 'kas_koordinator_belum_disetor' },
    }));
    void dueRows;
    const appendItems = importableItems.filter((item) => !existingDraftKeys.has(collectionKey(item)));
    if (!appendItems.length) {
      const allInDraft = newItems.every((item) => existingDraftKeys.has(collectionKey(item)));
      setKasActionNote(allInDraft
        ? `Import DANAWARGA ${period} dilewati karena semua item sudah ada di Kas Koordinator.`
        : `Import DANAWARGA ${period} dilewati karena semua item sudah pernah disetor ke bendahara.`);
      setShowDanawargaImport(false);
      return;
    }
    const batch = {
      ...(existingDraft || {}),
      id: existingDraft?.id || uid('setor'),
      date: existingDraft?.date || today(),
      rt: rtScope,
      items: [...existingDraftItems, ...appendItems],
      coordinator: activeUser?.name || 'Koordinator',
      notes: `Import DANAWARGA · RT ${rtScope} · ${period}`,
      status: 'draft', danawargaImport: true,
      updatedAt: new Date().toISOString(),
    };
    const auditedBatch = withPengurusAudit(batch, 'import_danawarga');
    if (!auditedBatch) return;
    patchSinomanState((current) => ({
      ...current,
      duesCollections: (current.duesCollections || []).some((item) => item.id === auditedBatch.id)
        ? (current.duesCollections || []).map((item) => (item.id === auditedBatch.id ? auditedBatch : item))
        : [auditedBatch, ...(current.duesCollections || [])],
    }));
    try {
      await saveSinomanDuesCollections([auditedBatch]);
    } catch { /* simpan lokal tetap jalan */ }
    setKasActionNote(`${appendItems.length} item iuran RT ${rtScope} berhasil diimpor ke Kas Koordinator.`);
    setShowDanawargaImport(false);
  }

  async function handleDanawargaSaveSetting(rtScope, config) {
    const nextSettings = {
      ...(sinomanState.settings || {}),
      auditMetadata: {
        ...(sinomanState.settings?.auditMetadata || {}),
        danawargaByRt: {
          ...(sinomanState.settings?.auditMetadata?.danawargaByRt || {}),
          [rtScope]: config,
        },
      },
    };
    patchSinomanState((current) => ({ ...current, settings: nextSettings }));
    await saveSinomanSettings(nextSettings);
    setKasActionNote(`Konfigurasi DANAWARGA RT ${rtScope} tersimpan.`);
  }

  async function handleStandaloneAcceptDuesCollection(batchId, depositorName = '') {
    const batch = (sinomanState.duesCollections || []).find((item) => item.id === batchId);
    if (!batch || batch.status !== 'submitted') return;
    const existingMonthlyKeys = new Set((sinomanState.dues || [])
      .filter((due) => due.type === 'bulanan')
      .map((due) => `${due.memberId}:${due.period}`));
    const existingMaintenanceKeys = new Set([
      ...(sinomanState.dues || [])
        .filter((due) => due.type === 'pemeliharaan')
        .map((due) => `${due.graveId}:${due.period}`),
      ...(sinomanState.maintenanceBills || [])
        .filter((bill) => bill.status === 'paid')
        .map((bill) => `${bill.graveId}:${bill.period}`),
    ]);
    const payableItems = (batch.items || []).filter((item) => {
      if (item.type !== 'pemeliharaan') return !existingMonthlyKeys.has(`${item.memberId}:${item.period}`);
      const grave = sinomanState.graves.find((graveItem) => graveItem.id === item.graveId) || { id: item.graveId };
      const burialRecord = sinomanState.burialRecords?.find((record) => record.id === item.burialRecordId || record.graveId === item.graveId);
      const member = burialRecord?.memberId ? sinomanState.members.find((memberItem) => memberItem.id === burialRecord.memberId) : null;
      return !getMaintenancePeriodKeys(item.period, grave, burialRecord, member)
        .some((periodKey) => existingMaintenanceKeys.has(`${item.graveId}:${periodKey}`));
    });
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
      `Total uang: ${new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(totalAmount)}`,
      '',
      'Setelah diterima, histori iuran/pemeliharaan dan transaksi kas akan tercatat resmi.',
    ].filter(Boolean).join('\n'));
    if (!confirmed) return;
    const transactionId = uid('kas');
    const acceptedAt = new Date().toISOString();
    const finalDepositorName = depositorName.trim() || batch.coordinator || `Koordinator RT ${batch.rt}`;
    const paymentMethod = batch.paymentMethod === 'transfer' ? 'transfer' : 'cash';
    const paymentMethodLabel = paymentMethod === 'transfer' ? 'Transfer' : 'Cash';
    const monthlyItems = payableItems.filter((item) => !item.type || item.type === 'bulanan');
    const maintenanceItems = payableItems.filter((item) => item.type === 'pemeliharaan');
    const updatedBatch = {
      ...batch,
      status: 'accepted',
      acceptedAt,
      acceptedBy: activeUser?.name || 'Bendahara',
      depositorName: finalDepositorName,
      transactionId,
      acceptedItems: payableItems.length,
      skippedItems: skippedCount,
    };
    const monthlyDueRows = monthlyItems.map((item) => ({
      id: uid('iur'),
      date: today(),
      memberId: item.memberId,
      memberName: item.memberName,
      type: 'bulanan',
      period: item.period,
      amount: Number(item.amount || 0),
      payer: finalDepositorName,
      officer: activeUser?.name || 'Bendahara',
      notes: `Setoran koleksi RT ${batch.rt}${batch.notes ? ` - ${batch.notes}` : ''}`,
      batchId: batch.id,
      rt: batch.rt,
      auditMetadata: {
        paymentMethod,
        transferBank: batch.transferBank || '',
        transferProof: batch.transferProof || null,
        depositorName: finalDepositorName,
        coordinator: batch.coordinator || '',
        batchId: batch.id,
      },
    }));
    const maintenanceDueRows = maintenanceItems.map((item) => ({
      id: uid('iur'),
      date: today(),
      memberId: item.memberId || '',
      memberName: item.memberName || item.deceasedName || '',
      graveId: item.graveId,
      type: 'pemeliharaan',
      period: item.period,
      amount: Number(item.amount || 0),
      payer: item.payerName || finalDepositorName,
      officer: activeUser?.name || 'Bendahara',
      notes: [
        item.notes || `Setoran pemeliharaan makam ${item.graveNumber || ''} RT ${batch.rt}`.trim(),
        item.deceasedName ? `Almarhum: ${item.deceasedName}` : '',
        item.payerName ? `PJ: ${item.payerName}` : '',
        `Penyetor: ${finalDepositorName}`,
      ].filter(Boolean).join(' | '),
      batchId: batch.id,
      rt: batch.rt,
      auditMetadata: {
        deceasedName: item.deceasedName || item.memberName || '',
        graveNumber: item.graveNumber || '',
        payerName: item.payerName || '',
        payerPhone: item.payerPhone || '',
        depositorName: finalDepositorName,
        coordinator: batch.coordinator || '',
        batchId: batch.id,
        paymentMethod,
        transferBank: batch.transferBank || '',
        transferProof: batch.transferProof || null,
      },
    }));
    const paidMaintenanceBills = maintenanceItems.map((item) => {
      const grave = sinomanState.graves.find((graveItem) => graveItem.id === item.graveId) || { id: item.graveId };
      const burialRecord = sinomanState.burialRecords?.find((record) => record.id === item.burialRecordId || record.graveId === item.graveId);
      const member = burialRecord?.memberId ? sinomanState.members.find((memberItem) => memberItem.id === burialRecord.memberId) : null;
      const existingBill = findMaintenanceBillForPeriod(sinomanState.maintenanceBills, grave, burialRecord, member, item.period);
      return {
        ...(existingBill || {}),
        id: existingBill?.id || uid('tagih'),
        graveId: item.graveId,
        burialRecordId: existingBill?.burialRecordId || item.burialRecordId || '',
        period: item.period,
        amount: Number(existingBill?.amount || item.amount || 0),
        status: 'paid',
        responsibleMemberId: existingBill?.responsibleMemberId || item.responsibleMemberId || '',
        payerName: existingBill?.payerName || item.payerName || finalDepositorName,
        responsiblePhone: existingBill?.responsiblePhone || item.payerPhone || '',
        notes: [
          item.notes || existingBill?.notes || `Setoran pemeliharaan makam ${item.graveNumber || ''}`.trim(),
          item.deceasedName ? `Almarhum: ${item.deceasedName}` : '',
          item.payerName ? `PJ: ${item.payerName}` : '',
          `Penyetor: ${finalDepositorName}`,
        ].filter(Boolean).join(' | '),
        paidAt: today(),
        officer: activeUser?.name || 'Bendahara',
        transactionId,
        auditMetadata: {
          ...(existingBill?.auditMetadata || {}),
          deceasedName: item.deceasedName || item.memberName || '',
          graveNumber: item.graveNumber || '',
          payerName: item.payerName || '',
          payerPhone: item.payerPhone || '',
          depositorName: finalDepositorName,
          coordinator: batch.coordinator || '',
          batchId: batch.id,
          paymentMethod,
          transferBank: batch.transferBank || '',
          transferProof: batch.transferProof || null,
        },
      };
    });
    const dueRows = [...monthlyDueRows, ...maintenanceDueRows];
    const transaction = {
      id: transactionId,
      date: today(),
      createdAt: acceptedAt,
      type: 'in',
      category: maintenanceItems.length && monthlyItems.length ? 'Setoran Koordinator' : maintenanceItems.length ? 'Pemeliharaan Makam' : 'Setoran Iuran RT',
      description: `Setoran koleksi RT ${batch.rt} (${paymentMethodLabel}): ${monthlyItems.length} iuran bulanan, ${maintenanceItems.length} pemeliharaan makam`,
      amount: totalAmount,
      officer: activeUser?.name || 'Bendahara',
      rt: batch.rt,
      memberCount: new Set(payableItems.map((item) => item.memberId || item.graveId).filter(Boolean)).size,
      itemCount: payableItems.length,
      maintenanceCount: maintenanceItems.length,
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

    patchSinomanState((current) => ({
      ...current,
      dues: [...dueRows, ...current.dues],
      maintenanceBills: [
        ...paidMaintenanceBills,
        ...(current.maintenanceBills || []).filter((bill) => !paidMaintenanceBills.some((paidBill) => paidBill.id === bill.id || (paidBill.graveId === bill.graveId && paidBill.period === bill.period))),
      ],
      transactions: [transaction, ...current.transactions],
      duesCollections: (current.duesCollections || []).map((item) => (item.id === batchId ? updatedBatch : item)),
    }));

    try {
      await ensureMembersSaved(dueRows.map((item) => item.memberId).filter(Boolean));
      await ensureGravesSaved(paidMaintenanceBills.map((bill) => bill.graveId));
      await saveSinomanTransaction(transaction);
      await saveSinomanDues(dueRows);
      if (paidMaintenanceBills.length) await saveSinomanMaintenanceBills(paidMaintenanceBills);
      await saveSinomanDuesCollections([updatedBatch]);
      await refreshSinomanFromSupabase();
      setKasActionNote('Setoran koordinator diterima dan histori iuran/pemeliharaan sudah tercatat.');
    } catch (error) {
      setKasActionNote(error?.message || 'Setoran diterima lokal, tapi gagal dikirim ke Supabase.');
    }
  }

  async function handleStandaloneRejectDuesCollection(batchId) {
    const batch = (sinomanState.duesCollections || []).find((item) => item.id === batchId);
    if (!batch || batch.status !== 'submitted') return;
    const confirmed = window.confirm('Tolak setoran ini? Item iuran akan terbuka lagi untuk dikirim ulang oleh koordinator.');
    if (!confirmed) return;
    const updatedBatch = {
      ...batch,
      status: 'rejected',
      rejectedAt: new Date().toISOString(),
      rejectedBy: activeUser?.name || 'Bendahara',
    };
    patchSinomanState((current) => ({
      ...current,
      duesCollections: (current.duesCollections || []).map((item) => (item.id === batchId ? updatedBatch : item)),
    }));

    try {
      await saveSinomanDuesCollections([updatedBatch]);
      setKasActionNote('Setoran koordinator ditolak.');
    } catch (error) {
      setKasActionNote(error?.message || 'Setoran ditolak lokal, tapi gagal dikirim ke Supabase.');
    }
  }

  async function handleStandaloneGenerateMaintenanceBills(periodInput) {
    const periods = [...new Set(Array.isArray(periodInput) ? periodInput : [periodInput])].filter(Boolean);
    if (!periods.length) return;
    const eligibleRows = sinomanState.graves
      .filter((grave) => grave.status === 'terpakai' && grave.maintenanceRequired !== false)
      .map((grave) => {
        const burialRecord = sinomanState.burialRecords?.find((record) => record.graveId === grave.id);
        const member = burialRecord?.memberId ? sinomanState.members.find((item) => item.id === burialRecord.memberId) : null;
        return {
          grave,
          burialRecord,
          member,
          years: getMaintenanceYearsForGrave(sinomanState.settings, grave, burialRecord, member),
        };
      });
    const newBills = periods.flatMap((period) => eligibleRows
      .filter((row) => row.years.includes(period) && !findMaintenanceBillForPeriod(sinomanState.maintenanceBills, row.grave, row.burialRecord, row.member, period))
      .map(({ grave, burialRecord, member }) => {
        const linkedResponsibleMember = findLivingHouseholdMembers(sinomanState.members, member)[0] || null;
        const explicitResponsibleMember = burialRecord?.responsibleMemberId || grave.responsibleMemberId
          ? sinomanState.members.find((item) => item.id === (burialRecord?.responsibleMemberId || grave.responsibleMemberId))
          : null;
        const responsibleMember = explicitResponsibleMember || linkedResponsibleMember;
        return {
          id: uid('tagih'),
          graveId: grave.id,
          burialRecordId: burialRecord?.id || grave.burialRecordId || '',
          period,
          amount: Number(sinomanState.settings.iuranPemeliharaan) || 0,
          status: 'pending',
          responsibleMemberId: responsibleMember?.id || burialRecord?.responsibleMemberId || grave.responsibleMemberId || '',
          payerName: burialRecord?.responsibleName || responsibleMember?.name || grave.heirName || member?.heirName || '',
          responsiblePhone: burialRecord?.responsiblePhone || responsibleMember?.phone || grave.heirPhone || member?.heirPhone || '',
          notes: `Tagihan pemeliharaan makam ${grave.number} ${formatMaintenancePeriod(period)}`,
          auditMetadata: {
            linkedByHousehold: !explicitResponsibleMember && Boolean(linkedResponsibleMember),
            linkedResponsibleMemberId: linkedResponsibleMember?.id || '',
            linkedAddressKey: getMemberAddressKey(member),
          },
          paidAt: '',
          officer: '',
          transactionId: '',
        };
      }));

    if (!newBills.length) {
      setKasActionNote('Semua tagihan pemeliharaan untuk periode terpilih sudah dibuat.');
      return;
    }

    patchSinomanState((current) => ({
      ...current,
      maintenanceBills: [...newBills, ...(current.maintenanceBills || [])],
    }));
    try {
      await ensureGravesSaved(newBills.map((bill) => bill.graveId));
      await saveSinomanMaintenanceBills(newBills);
      await refreshSinomanFromSupabase();
      setKasActionNote(`Tagihan pemeliharaan ${periods.length} tagihan berhasil disimpan.`);
    } catch (error) {
      setKasActionNote(error?.message || 'Tagihan pemeliharaan tersimpan lokal, tapi gagal dikirim ke Supabase.');
    }
  }

  async function handleStandalonePayMaintenanceBill(row, period, officerName) {
    const existingBill = row.bill || findMaintenanceBillForPeriod(sinomanState.maintenanceBills, row.grave, row.burialRecord, row.member, period);
    if (existingBill?.status === 'paid') return;
    const targetBill = existingBill || {
      id: uid('tagih'),
      graveId: row.grave.id,
      burialRecordId: row.burialRecord?.id || row.grave.burialRecordId || '',
      period,
      amount: Number(sinomanState.settings.iuranPemeliharaan) || 0,
      status: 'pending',
      responsibleMemberId: row.responsibleMember?.id || row.burialRecord?.responsibleMemberId || row.grave.responsibleMemberId || '',
      payerName: row.payerName || row.responsibleMember?.name || '',
      responsiblePhone: row.payerPhone || row.responsibleMember?.phone || '',
      notes: `Tagihan pemeliharaan makam ${row.grave.number} ${formatMaintenancePeriod(period)}`,
      auditMetadata: {
        linkedByHousehold: row.linkedByHousehold || false,
        linkedResponsibleMemberId: row.responsibleMember?.id || '',
        linkedAddressKey: getMemberAddressKey(row.member),
      },
      paidAt: '',
      officer: '',
      transactionId: '',
    };

    const transaction = {
      id: uid('kas'),
      date: new Date().toISOString().slice(0, 10),
      type: 'in',
      category: 'Pemeliharaan Makam',
      description: `Pemeliharaan makam ${row.grave.number} ${formatMaintenancePeriod(period)} - ${formatDeceasedName(row.deceasedName)}`,
      amount: Number(targetBill.amount) || 0,
      officer: officerName || 'Bendahara',
      period: String(period),
      receipt: true,
    };
    const paidBill = {
      ...targetBill,
      status: 'paid',
      paidAt: new Date().toISOString().slice(0, 10),
      officer: officerName || 'Bendahara',
      transactionId: transaction.id,
    };

    patchSinomanState((current) => ({
      ...current,
      maintenanceBills: existingBill
        ? (current.maintenanceBills || []).map((bill) => (bill.id === targetBill.id ? paidBill : bill))
        : [paidBill, ...(current.maintenanceBills || [])],
      transactions: [transaction, ...current.transactions],
    }));

    try {
      await saveSinomanTransaction(transaction);
      await ensureGravesSaved([paidBill.graveId]);
      await saveSinomanMaintenanceBill(paidBill);
      setKasActionNote('Pembayaran pemeliharaan berhasil disimpan.');
    } catch (error) {
      setKasActionNote(error?.message || 'Pembayaran pemeliharaan tersimpan lokal, tapi gagal dikirim ke Supabase.');
    }
  }

  async function handleStandalonePayAllMaintenanceBills(rows, period, officerName) {
    const payableRows = (rows || []).filter((row) => row?.grave && row.bill?.status !== 'paid');
    if (!payableRows.length) return;

    const date = new Date().toISOString().slice(0, 10);
    const paidBills = payableRows.map((row) => {
      const existingBill = row.bill || findMaintenanceBillForPeriod(sinomanState.maintenanceBills, row.grave, row.burialRecord, row.member, period);
      return {
        ...(existingBill || {}),
        id: existingBill?.id || uid('tagih'),
        graveId: row.grave.id,
        burialRecordId: existingBill?.burialRecordId || row.burialRecord?.id || row.grave.burialRecordId || '',
        period,
        amount: Number(existingBill?.amount || sinomanState.settings.iuranPemeliharaan || 0),
        status: 'paid',
        responsibleMemberId: existingBill?.responsibleMemberId || row.responsibleMember?.id || row.burialRecord?.responsibleMemberId || row.grave.responsibleMemberId || '',
        payerName: existingBill?.payerName || row.payerName || row.responsibleMember?.name || '',
        responsiblePhone: existingBill?.responsiblePhone || row.payerPhone || row.responsibleMember?.phone || '',
        notes: existingBill?.notes || `Pembayaran pemeliharaan makam ${row.grave.number} ${formatMaintenancePeriod(period)}`,
        auditMetadata: {
          ...(existingBill?.auditMetadata || {}),
          linkedByHousehold: row.linkedByHousehold || false,
          linkedResponsibleMemberId: row.responsibleMember?.id || '',
          linkedAddressKey: getMemberAddressKey(row.member),
        },
        paidAt: date,
        officer: officerName || 'Bendahara',
      };
    });
    const transaction = {
      id: uid('kas'),
      date,
      type: 'in',
      category: 'Pemeliharaan Makam',
      description: `Pembayaran pemeliharaan ${paidBills.length} makam ${formatMaintenancePeriod(period)}`,
      amount: paidBills.reduce((total, bill) => total + Number(bill.amount || 0), 0),
      officer: officerName || 'Bendahara',
      period: String(period),
      receipt: true,
    };
    const finalBills = paidBills.map((bill) => ({ ...bill, transactionId: transaction.id }));

    patchSinomanState((current) => {
      const paidBillIds = new Set(finalBills.map((bill) => bill.id));
      const paidBillKeys = new Set(finalBills.map((bill) => `${bill.graveId}:${bill.period}`));
      return {
        ...current,
        maintenanceBills: [
          ...finalBills,
          ...(current.maintenanceBills || []).filter((bill) => !paidBillIds.has(bill.id) && !paidBillKeys.has(`${bill.graveId}:${bill.period}`)),
        ],
        transactions: [transaction, ...current.transactions],
      };
    });

    try {
      await saveSinomanTransaction(transaction);
      await ensureGravesSaved(finalBills.map((bill) => bill.graveId));
      await saveSinomanMaintenanceBills(finalBills);
      await refreshSinomanFromSupabase();
      setKasActionNote('Pembayaran pemeliharaan berhasil disimpan.');
    } catch (error) {
      setKasActionNote(error?.message || 'Pembayaran massal pemeliharaan tersimpan lokal, tapi gagal dikirim ke Supabase.');
    }
  }

  async function handleStandalonePayMaintenancePeriods({ row, periods, officerName, notes }) {
    if (activeUser?.role !== 'bendahara') {
      setKasActionNote('Pembayaran hanya bisa dicatat oleh bendahara.');
      return;
    }
    const selectedPeriods = [...new Set(periods || [])].sort();
    if (!row?.grave || !selectedPeriods.length) return;

    const amountPerPeriod = Number(row.bill?.amount || sinomanState.settings.iuranPemeliharaan || 0);
    const totalAmount = amountPerPeriod * selectedPeriods.length;
    const transaction = {
      id: uid('kas'),
      date: new Date().toISOString().slice(0, 10),
      type: 'in',
      category: 'Pemeliharaan Makam',
      description: `Pemeliharaan makam ${row.grave.number} periode ${selectedPeriods.map(formatMaintenancePeriod).join(', ')} - ${formatDeceasedName(row.member?.name || row.record?.deceasedName || row.grave.deceasedName)}`.trim(),
      amount: totalAmount,
      officer: officerName || 'Bendahara',
      period: selectedPeriods.length === 1 ? selectedPeriods[0] : selectedPeriods.join(', '),
      receipt: true,
    };

    const paidBills = selectedPeriods.map((targetPeriod) => {
      const existingBill = findMaintenanceBillForPeriod(sinomanState.maintenanceBills, row.grave, row.record, row.member, targetPeriod);
      return {
        ...(existingBill || {}),
        id: existingBill?.id || uid('tagih'),
        graveId: row.grave.id,
        burialRecordId: existingBill?.burialRecordId || row.record?.id || row.grave.burialRecordId || '',
        period: targetPeriod,
        amount: Number(existingBill?.amount || amountPerPeriod || 0),
        status: 'paid',
        responsibleMemberId: existingBill?.responsibleMemberId || row.responsibleMember?.id || row.record?.responsibleMemberId || row.grave.responsibleMemberId || '',
        payerName: existingBill?.payerName || row.payerName || row.responsibleMember?.name || '',
        responsiblePhone: existingBill?.responsiblePhone || row.payerPhone || row.responsibleMember?.phone || '',
        notes: notes || existingBill?.notes || `Pembayaran pemeliharaan makam ${row.grave.number}`,
        paidAt: transaction.date,
        officer: officerName || 'Bendahara',
        transactionId: transaction.id,
        auditMetadata: {
          ...(existingBill?.auditMetadata || {}),
          deceasedName: row.member?.name || row.record?.deceasedName || row.grave.deceasedName || '',
          graveNumber: row.grave.number || '',
          payerName: row.payerName || '',
          payerPhone: row.payerPhone || '',
          depositorName: row.payerName || '',
          batchId: '',
          linkedByHousehold: row.linkedByHousehold || false,
          linkedResponsibleMemberId: row.responsibleMember?.id || '',
          linkedAddressKey: getMemberAddressKey(row.member),
        },
      };
    });

    patchSinomanState((current) => {
      const paidBillIds = new Set(paidBills.map((bill) => bill.id));
      const paidBillKeys = new Set(paidBills.map((bill) => `${bill.graveId}:${bill.period}`));
      return {
        ...current,
        maintenanceBills: [
          ...paidBills,
          ...(current.maintenanceBills || []).filter((bill) => !paidBillIds.has(bill.id) && !paidBillKeys.has(`${bill.graveId}:${bill.period}`)),
        ],
        transactions: [transaction, ...current.transactions],
      };
    });

    try {
      await saveSinomanTransaction(transaction);
      await ensureGravesSaved(paidBills.map((bill) => bill.graveId));
      await saveSinomanMaintenanceBills(paidBills);
      await refreshSinomanFromSupabase();
      setKasActionNote('Pembayaran pemeliharaan berhasil disimpan.');
    } catch (error) {
      setKasActionNote(error?.message || 'Pembayaran pemeliharaan tersimpan lokal, tapi gagal dikirim ke Supabase.');
    }
  }

  async function handleStandalonePayUnverifiedMaintenance({ grave, form }) {
    const selectedPeriods = [...new Set(form?.periods || [])].sort();
    if (!grave?.id || !selectedPeriods.length) return;

    const date = new Date().toISOString().slice(0, 10);
    const amountPerPeriod = Number(sinomanState.settings.iuranPemeliharaan || 0);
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
    const burialRecord = {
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
      id: grave.id,
      status: 'terpakai',
      occupantType: 'belum_jelas',
      memberId: '',
      burialRecordId: burialRecord.id,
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
      burialRecordId: burialRecord.id,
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

    patchSinomanState((current) => {
      const exists = current.graves.some((item) => item.id === gravePayload.id);
      return {
        ...current,
        graves: exists
          ? current.graves.map((item) => (item.id === gravePayload.id ? gravePayload : item))
          : [gravePayload, ...current.graves],
        burialRecords: [burialRecord, ...(current.burialRecords || [])],
        maintenanceBills: [...paidBills, ...(current.maintenanceBills || [])],
        transactions: [transaction, ...current.transactions],
      };
    });

    try {
      await saveSinomanTransaction(transaction);
      await saveSinomanGrave(gravePayload);
      await saveSinomanBurialRecord(burialRecord);
      await saveSinomanMaintenanceBills(paidBills);
      await refreshSinomanFromSupabase();
      setKasActionNote('Pembayaran non anggota/lainnya berhasil disimpan dan ditandai perlu verifikasi.');
    } catch (error) {
      setKasActionNote(error?.message || 'Pembayaran tersimpan lokal, tapi gagal dikirim ke Supabase.');
    }
  }

  async function handleStandaloneAddLahanPayment(trx, memberId, amount) {
    let nextPurchase = null;
    const transaction = { ...trx, receipt: true };
    patchSinomanState((current) => {
      const existing = current.purchases.find((purchase) => purchase.memberId === memberId);
      let nextPurchases;
      if (existing) {
        nextPurchase = { ...existing, paid: Number(existing.paid || 0) + Number(amount || 0) };
        nextPurchases = current.purchases.map((purchase) => (purchase.memberId === memberId ? nextPurchase : purchase));
      } else {
        nextPurchase = {
          id: uid('beli'),
          memberId,
          date: transaction.date || new Date().toISOString().slice(0, 10),
          graveId: '',
          total: Number(amount || 0),
          paid: Number(amount || 0),
          paymentMode: 'cicil',
          installments: 1,
          officer: transaction.officer || 'Bendahara',
          notes: 'Pembayaran lahan susulan',
        };
        nextPurchases = [nextPurchase, ...current.purchases];
      }
      return {
        ...current,
        transactions: [transaction, ...current.transactions],
        purchases: nextPurchases,
      };
    });

    try {
      await saveSinomanTransaction(transaction);
      if (nextPurchase) {
        await saveSinomanPurchase(nextPurchase);
      }
      setKasActionNote('Pembayaran lahan berhasil disimpan.');
    } catch (error) {
      setKasActionNote(error?.message || 'Pembayaran lahan tersimpan lokal, tapi gagal dikirim ke Supabase.');
    }
  }

  async function handleStandaloneSaveBurial(grave, burialData) {
    const { targetGraveId, targetGraveDraft, ...recordData } = burialData;
    const sourceGrave = sinomanState.graves.find((item) => item.id === grave.id || (item.blockId === grave.blockId && item.number === grave.number));
    const sourceGraveId = sourceGrave?.id || grave.id;
    const selectedTargetGrave = targetGraveDraft || grave;
    const targetGrave = sinomanState.graves.find((item) => item.id === (targetGraveId || selectedTargetGrave.id)) || selectedTargetGrave;
    const graveId = targetGrave?.id || uid('mk');
    const movingGrave = sourceGraveId && graveId !== sourceGraveId;
    const linkedMember = sinomanState.members.find((member) => member.id === recordData.memberId);
    const existingRecord = sinomanState.burialRecords?.find((item) => item.graveId === sourceGraveId || item.graveId === graveId || item.id === sourceGrave?.burialRecordId);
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
    const auditedRecord = withPengurusAudit(record, 'save_burial_record');
    const auditedGravePayload = withPengurusAudit(gravePayload, 'save_burial_grave');
    const auditedClearedSourceGrave = clearedSourceGrave ? withPengurusAudit(clearedSourceGrave, 'clear_source_grave') : null;
    if (!auditedRecord || !auditedGravePayload || (clearedSourceGrave && !auditedClearedSourceGrave)) return;

    const movedMaintenanceBills = (sinomanState.maintenanceBills || [])
      .filter((bill) => bill.graveId === sourceGraveId || bill.burialRecordId === existingRecord?.id)
      .map((bill) => ({ ...bill, graveId, burialRecordId: auditedRecord.id }));

    let updatedMember = null;
    patchSinomanState((current) => {
      let hasTargetGrave = false;
      const graves = current.graves.map((item) => {
        if (item.id === graveId) {
          hasTargetGrave = true;
          return auditedGravePayload;
        }
        if (auditedClearedSourceGrave && item.id === auditedClearedSourceGrave.id) return auditedClearedSourceGrave;
        return item;
      });
      if (!hasTargetGrave) graves.unshift(auditedGravePayload);
      const burialRecords = [
        auditedRecord,
        ...(current.burialRecords || []).filter((item) => item.id !== auditedRecord.id && item.graveId !== sourceGraveId && item.graveId !== graveId),
      ];
      const maintenanceBills = (current.maintenanceBills || []).map((bill) => (
        bill.graveId === sourceGraveId || bill.burialRecordId === existingRecord?.id
          ? { ...bill, graveId, burialRecordId: auditedRecord.id }
          : bill
      ));
      const members = current.members.map((member) => {
        if (!(auditedRecord.occupantType === 'anggota' && member.id === auditedRecord.memberId)) return member;
        updatedMember = {
          ...member,
          status: 'meninggal',
          previousStatus: member.previousStatus || member.status,
          deathDate: auditedRecord.burialDate,
          heirName: auditedRecord.responsibleName || member.heirName || '',
          heirPhone: auditedRecord.responsiblePhone || member.heirPhone || '',
          santunanEligible: false,
          notes: [member.notes, 'Status meninggal dari pendataan makam lama'].filter(Boolean).join(' | '),
        };
        return updatedMember;
      });
      return { ...current, members, graves, burialRecords, maintenanceBills };
    });

    try {
      await saveSinomanGrave(auditedGravePayload);
      if (auditedClearedSourceGrave) {
        await saveSinomanGrave(auditedClearedSourceGrave);
      }
      await saveSinomanBurialRecord(auditedRecord);
      if (movedMaintenanceBills.length) {
        await saveSinomanMaintenanceBills(movedMaintenanceBills);
      }
      if (updatedMember) {
        await saveSinomanMember(updatedMember);
      }
      await refreshSinomanFromSupabase();
      setGraveActionNote('Data makam berhasil disimpan.');
    } catch (error) {
      setGraveActionNote(error?.message || 'Pendataan makam dari peta tersimpan lokal, tapi gagal dikirim ke Supabase.');
    }
  }

  async function handleStandaloneAddStackedOccupant(grave, record) {
    const auditedRecord = withPengurusAudit(record, 'add_stacked_burial_record');
    if (!auditedRecord) return;
    const linkedMember = auditedRecord.occupantType === 'anggota'
      ? sinomanState.members.find((member) => member.id === auditedRecord.memberId)
      : null;
    const updatedMember = linkedMember
      ? withPengurusAudit({
          ...linkedMember,
          status: 'meninggal',
          previousStatus: linkedMember.previousStatus || linkedMember.status,
          deathDate: auditedRecord.burialDate,
          heirName: auditedRecord.responsibleName || linkedMember.heirName || '',
          heirPhone: auditedRecord.responsiblePhone || linkedMember.heirPhone || '',
          wajibIuran: false,
          santunanEligible: false,
        }, 'add_stacked_burial_member')
      : null;
    if (linkedMember && !updatedMember) return;

    patchSinomanState((current) => ({
      ...current,
      members: updatedMember
        ? current.members.map((member) => (member.id === updatedMember.id ? updatedMember : member))
        : current.members,
      burialRecords: [auditedRecord, ...(current.burialRecords || [])],
    }));

    try {
      await saveSinomanBurialRecord(auditedRecord);
      if (updatedMember) {
        await saveSinomanMember(updatedMember);
      }
      await refreshSinomanFromSupabase();
      setGraveActionNote(`Penghuni tumpangan makam ${grave.number || ''} berhasil ditambahkan.`);
    } catch (error) {
      setGraveActionNote(error?.message || 'Penghuni tumpangan tersimpan lokal, tapi gagal dikirim ke Supabase.');
    }
  }


  if (isLoading) {
    if ((initialSession?.role || session?.role) === 'anggota') {
      return (
        <main className="sinoman-shell sinoman-standalone-scope sinoman-citizen-loading">
          <section className="sinoman-citizen-loading__card">
            <img src="/logo-sinoman.png" alt="" />
            <div className="sinoman-citizen-loading__spinner" aria-hidden="true" />
            <h1>Membuka portal keanggotaan...</h1>
            <p>Sedang menyiapkan data keluarga, kartu e-Sinoman, dan riwayat pembayaran.</p>
          </section>
        </main>
      );
    }
    return (
      <main className="sinoman-shell sinoman-standalone-scope">
        <div className="sinoman-shell__inner">
          <section className="sinoman-shell__hero">
            <div className="sinoman-shell__hero-copy">
              <span className="sinoman-shell__eyebrow">Sinoman</span>
              <div>
                <h1>Memuat Data Sinoman</h1>
                <p>Sedang menyiapkan data anggota, iuran, kas, dan makam.</p>
              </div>
            </div>
          </section>
        </div>
      </main>
    );
  }

  if (!session || !activeUser || (activeUser.role === 'koordinator' && !session.rtScope)) {
    return (
      <main className="sinoman-shell sinoman-standalone-scope">
        <div className="sinoman-shell__inner">
          <LoginScreen users={sinomanUsers} rtList={sinomanState.settings?.rtList || []} onLogin={handleLogin} error={loginError} />
        </div>
      </main>
    );
  }

  if (activeUser.role === 'anggota') {
    return (
      <CitizenPortal
        state={sinomanState}
        session={session}
        onClaimHouse={handleCitizenClaim}
        onUpdateBirthDate={handleCitizenBirthDateUpdate}
        onLogout={handleLogout}
        onBackToLanding={handleCitizenBackToLanding}
      />
    );
  }

  return (
    <main className="sinoman-shell sinoman-standalone-scope">
      <header className="mobile-header">
        <div className="mobile-brand">
          <div className="brand-mark small">
            <img src="/logo-sinoman.png" alt="Logo Sinoman" style={{ width: '100%', height: '100%', objectFit: 'contain', padding: '2px' }} />
          </div>
          <div>
            <strong>{sinomanState.settings?.nama || 'Sinoman'}</strong>
            <span>{`${activeUser.name}${session?.rtScope ? ` RT ${session.rtScope}` : ''} - ${activeLabel}`.toUpperCase()}</span>
          </div>
        </div>
      </header>

      <div className="sinoman-shell__layout">
        <aside className="sinoman-shell__sidebar">
          <div className="sinoman-shell__sidebar-brand">
            <div className="brand-mark small">
              <img src="/logo-sinoman.png" alt="Logo Sinoman" style={{ width: '100%', height: '100%', objectFit: 'contain', padding: '2px' }} />
            </div>
            <div>
              <strong>{sinomanState.settings?.nama || 'Sinoman'}</strong>
              <span>{`${activeUser.name}${session?.rtScope ? ` RT ${session.rtScope}` : ''} - ${activeLabel}`.toUpperCase()}</span>
            </div>
          </div>
          <nav className="sinoman-shell__sidebar-nav" aria-label="Navigasi Sinoman">
            {navItems.map(([key, label, icon]) => (
              <button
                key={key}
                type="button"
                className={`sinoman-shell__sidebar-tab ${activeTab === key ? 'is-active' : ''}`}
                onClick={() => goTab(key)}
              >
              <span className={`nav-icon-badge ${key}`}><SinomanNavIcon name={key} /></span>
                <span>{label}</span>
              </button>
            ))}
          </nav>
          <div className="sinoman-shell__sidebar-actions">
            <button type="button" className="sinoman-shell__back" onClick={handleLogout}>
              Keluar
            </button>
          </div>
        </aside>

        <div className="sinoman-shell__inner">
          {roleActionNote && <div className="sinoman-shell__role-note">{roleActionNote}</div>}
          <section className="sinoman-shell__hero">
            <div className="sinoman-shell__hero-copy">
              <div>
                <h1>Sinoman</h1>
                <p>Administrasi anggota, makam, kartu anggota, dan buku kas yayasan.</p>
              </div>
            </div>
            <div className="sinoman-shell__hero-actions">
              <div className="sinoman-shell__session-chip">
                <strong>{activeUser.name}</strong>
                <span>{activeUser.role}</span>
              </div>
              <button type="button" className="sinoman-shell__back" onClick={handleLogout}>
                Keluar
              </button>
            </div>
          </section>

          {activeTab === 'dashboard' && (
            <StandaloneDashboard
              state={sinomanState}
              summary={dashboardSummary}
              setActiveTab={goTab}
              currentRole={activeUser?.role || 'bendahara'}
              setCemeteryFilter={setGraveFilter}
              setMemberFilterPreset={setMemberQualityFilter}
            />
          )}

          {activeTab === 'dashboard' && (
            <div className="sinoman-shell__dashboard-note">
              <a className="sinoman-shell__powered-by" href="https://danawarga.id" target="_blank" rel="noreferrer">
                <span>Powered by</span>
                <img className="sinoman-shell__powered-logo" src="/logo-danawarga-d.png" alt="" aria-hidden="true" />
                <span>danawarga.id</span>
              </a>
            </div>
          )}

          {activeTab === 'anggota' && (
            <>
              <StandaloneMembersPage
                state={sinomanState}
                onAdd={handleStandaloneAddMember}
                onDelete={handleStandaloneDeleteMember}
                onMarkDeceased={handleStandaloneMarkDeceased}
                currentRole={activeUser?.role || 'bendahara'}
                rtScope={session?.rtScope || '01'}
                filterPreset={memberQualityFilter}
                onUpdateMember={handleStandaloneUpdateMember}
                onRequestMemberChange={handleStandaloneRequestMemberChange}
                onApproveMemberChange={handleStandaloneApproveMemberChange}
                onRejectMemberChange={handleStandaloneRejectMemberChange}
              />
            </>
          )}

          {activeTab === 'makam' && (
            <>
              <StandaloneCemeteryPage
                state={sinomanState}
                onAddGrave={handleStandaloneAddGrave}
                onAddBlock={handleStandaloneAddBlock}
                onUpdateBlock={handleStandaloneUpdateBlock}
                onDeleteBlock={handleStandaloneDeleteBlock}
                initialFilter={graveFilter}
              />
            </>
          )}

          {activeTab === 'penghuni' && (
            <StandaloneGraveOccupantsPage
              state={sinomanState}
              currentRole={activeUser?.role || ''}
              rtScope={session?.rtScope || ''}
              onAddStackedOccupant={handleStandaloneAddStackedOccupant}
            />
          )}

          {activeTab === 'peta' && (
            <>
              <StandaloneMapPage
                state={sinomanState}
                readOnly={activeUser?.role === 'koordinator'}
                onSaveMapPlots={async ({ block, graves }) => {
                  const graveIds = new Set(graves.map((grave) => grave.id));
                  patchSinomanState((current) => ({
                    ...current,
                    blocks: block
                      ? (
                          current.blocks.some((item) => item.id === block.id)
                            ? current.blocks.map((item) => (item.id === block.id ? { ...item, ...block } : item))
                            : [...current.blocks, block]
                        )
                      : current.blocks,
                    graves: [
                      ...graves,
                      ...current.graves.filter((grave) => !graveIds.has(grave.id)),
                    ],
                  }));
                  try {
                    if (block) {
                      await saveSinomanBlock(block);
                    }
                    await saveSinomanGraves(graves);
                    await refreshSinomanFromSupabase();
                    setGraveActionNote(block ? `${graves.length} petak berhasil dijadikan ${block.name}.` : `${graves.length} petak berhasil dilepas dari blok.`);
                  } catch (error) {
                    setGraveActionNote(error?.message || 'Perubahan peta makam tersimpan lokal, tapi gagal dikirim ke Supabase.');
                  }
                }}
                onSaveBurial={handleStandaloneSaveBurial}
              />
            </>
          )}

          {activeTab === 'kartu' && (
            <StandaloneMemberCardsPage state={sinomanState} currentRole={activeUser?.role} rtScope={session?.rtScope} />
          )}

          {activeTab === 'kas' && (
            <>
              {!showDanawargaImport && session?.rtScope && ['pengurus', 'bendahara'].includes(activeUser?.role) && (
                <div style={{ marginBottom: 16 }}>
                  <button type="button" className="small-button accent" onClick={() => setShowDanawargaImport(true)} style={{ fontSize: 13 }}>
                    Ambil Iuran RT {session.rtScope} dari DANAWARGA
                  </button>
                </div>
              )}
              {showDanawargaImport && (
                <div className="panel" style={{ padding: 24, marginBottom: 20 }}>
                  <SinomanDanawargaImport
                    sinomanState={sinomanState}
                    rtScope={session?.rtScope || ''}
                    onImportToKasKoordinator={handleDanawargaImportToKasKoordinator}
                    onSaveSetting={handleDanawargaSaveSetting}
                    onClose={() => setShowDanawargaImport(false)}
                  />
                </div>
              )}
              {!(showDanawargaImport && activeUser?.role === 'koordinator') && (
                <StandaloneFinancePage
                  state={sinomanState}
                  transactions={sinomanState.transactions.slice().sort(compareTransactionsNewestFirst(sinomanState.transactions))}
                  currentRole={activeUser?.role || 'bendahara'}
                  currentUser={activeUser}
                  rtScope={session?.rtScope || ''}
                  onAddKas={handleStandaloneAddKas}
                  onAddDue={handleStandaloneAddDue}
                  onSubmitDuesCollection={handleStandaloneSubmitDuesCollection}
                  onAcceptDuesCollection={handleStandaloneAcceptDuesCollection}
                  onRejectDuesCollection={handleStandaloneRejectDuesCollection}
                  onOpenDanawargaImport={() => setShowDanawargaImport(true)}
                  onSaveSettings={handleStandaloneSaveSettings}
                  onGenerateMaintenanceBills={handleStandaloneGenerateMaintenanceBills}
                  onPayMaintenanceBill={handleStandalonePayMaintenanceBill}
                  onPayAllMaintenanceBills={handleStandalonePayAllMaintenanceBills}
                  onPayMaintenancePeriods={handleStandalonePayMaintenancePeriods}
                  onPayUnverifiedMaintenance={handleStandalonePayUnverifiedMaintenance}
                  onAddLahanPayment={handleStandaloneAddLahanPayment}
                />
              )}
            </>
          )}

          {activeTab === 'tunggakan' && (
            <>
              <StandaloneTunggakanPage
                state={sinomanState}
                currentRole={activeUser?.role || 'bendahara'}
                currentUser={activeUser}
                rtScope={session?.rtScope || ''}
                onPayMaintenancePeriods={handleStandalonePayMaintenancePeriods}
                onSubmitDuesCollection={handleStandaloneSubmitDuesCollection}
              />
            </>
          )}

          {activeTab === 'laporan' && (
            <StandaloneReportPage
              state={sinomanState}
              currentUser={activeUser}
              onArchive={handleStandaloneSaveArchive}
            />
          )}

          {activeTab === 'arsip' && (
            <>
              <StandaloneArchivePage
                state={sinomanState}
                currentRole={activeUser?.role || 'bendahara'}
                currentUser={activeUser}
                onSave={handleStandaloneSaveArchive}
                onDelete={handleStandaloneDeleteArchive}
              />
            </>
          )}

          {activeTab === 'inventaris' && (
            <StandaloneInventoryPage
              state={sinomanState}
              currentRole={activeUser?.role || 'bendahara'}
              onSave={handleStandaloneSaveInventoryItem}
              onDelete={handleStandaloneDeleteInventoryItem}
              onSaveUsageLog={handleStandaloneSaveInventoryUsageLog}
              onDeleteUsageLog={handleStandaloneDeleteInventoryUsageLog}
            />
          )}

          {activeTab === 'rencana' && (
            <StandaloneWorkPlanPage
              state={sinomanState}
              currentRole={activeUser?.role || 'bendahara'}
              onSave={handleStandaloneSaveWorkPlan}
              onDelete={handleStandaloneDeleteWorkPlan}
            />
          )}

          {activeTab === 'settings' && (
            <>
              <StandaloneSettingsPanel
                settings={sinomanState.settings}
                transactions={sinomanState.transactions}
                onSave={handleStandaloneSaveSettings}
                onSaveOpeningBalance={handleStandaloneAddKas}
                onResetTestingData={handleStandaloneResetTestingData}
                onResetFinancialData={handleStandaloneResetFinancialData}
                onExportMemberTemplate={handleStandaloneExportMemberTemplate}
                onExportMembers={handleStandaloneExportMembers}
                onImportMembers={handleStandaloneImportMembers}
                onBackupData={handleStandaloneBackupData}
                onRestoreData={handleStandaloneRestoreData}
              />
            </>
          )}

        </div>
      </div>

      {actionToast && (
        <div className={`sinoman-shell__toast ${actionToastType}`} role="status" aria-live="polite">
          {actionToast}
        </div>
      )}

      <nav className="mobile-bottom-nav">
        {mainMobileTabs.map(([key, label, icon]) => (
          <button key={key} className={activeTab === key ? 'active' : ''} onClick={() => goTab(key)}>
            <span className={`nav-icon-badge ${key}`}><SinomanNavIcon name={key} /></span>
            {label}
          </button>
        ))}
        <button className={activeInMore ? 'active' : ''} onClick={() => setShowMore((value) => !value)}>
          <span className="nav-icon-badge lainnya"><SinomanNavIcon name="lainnya" /></span>
          {activeInMore ? activeLabel : 'Lainnya'}
        </button>
      </nav>

      {showMore && (
        <div className="mobile-more-sheet">
          <div className="sheet-handle" />
          <strong>Menu Lainnya</strong>
          <div className="more-grid">
            {moreMobileTabs.map(([key, label, icon]) => (
              <button key={key} className={activeTab === key ? 'active' : ''} onClick={() => goTab(key)}>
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
    </main>
  );
}
