// Aturan bersama untuk halaman kelola warga (/warga) dan daftar warga (/direktori).

const AVATAR = [
  { background: '#dbeafe', color: '#1d4ed8' },
  { background: '#dcfce7', color: '#166534' },
  { background: '#fef3c7', color: '#92400e' },
  { background: '#fce7f3', color: '#9d174d' },
  { background: '#ede9fe', color: '#5b21b6' },
];
export const warnaAvatar = (key = '') => AVATAR[[...String(key)].reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, 0) % AVATAR.length];
export const inisial = (nama = '') => String(nama || '').trim().split(/\s+/).slice(0, 2).map(p => p[0]).join('').toUpperCase() || '?';

export const rolesOf = (w) => (w?.roles?.length ? w.roles : [w?.role || 'warga']);

const BELUM_SAH = ['pending', 'pending_join', 'rejected', 'ditolak'];
export const isTampilDiDirektori = (w) => !!w && w.aktif !== false && !BELUM_SAH.includes(w.status);

export const statusWarga = (w) => {
  if (w?.status === 'pending_join') return 'pending';
  return w?.aktif === false ? 'non_aktif' : 'aktif';
};

export const lencanaOf = (w, settings) => {
  const defs = Array.isArray(settings?.badge_defs) ? settings.badge_defs : [];
  const ids = Array.isArray(w?.custom_values?.badges) ? w.custom_values.badges : [];
  return ids.map(id => defs.find(d => d.id === id && d.active !== false && d.label)).filter(Boolean);
};

export const JABATAN = {
  admin: { label: 'Admin', background: '#fee2e2', color: '#b91c1c' },
  bendahara: { label: 'Bendahara', background: '#fdf4ff', color: '#7e22ce' },
  koordinator: { label: 'Koordinator', background: '#eff6ff', color: '#1d4ed8' },
  kolektor: { label: 'Kolektor', background: '#eff6ff', color: '#1d4ed8' },
  penabung: { label: 'Penabung', background: '#ecfdf5', color: '#047857' },
  fotografer: { label: 'Fotografer Galeri', background: '#eef2ff', color: '#4338ca' },
};
export const jabatanOf = (role) => JABATAN[role] || { label: role.charAt(0).toUpperCase() + role.slice(1), background: '#f1f5f9', color: '#475569' };
const URUT_PENGURUS = ['admin', 'bendahara', 'koordinator', 'kolektor'];
// 0 = admin … ; -1 = bukan pengurus.
export const tingkatPengurus = (w) => URUT_PENGURUS.findIndex(r => rolesOf(w).includes(r));

const abjad = (a, b) => (a.nama || '').localeCompare(b.nama || '', 'id', { sensitivity: 'base', numeric: true });
const punyaLencana = (w, settings) => rolesOf(w).includes('fotografer') || lencanaOf(w, settings).length > 0;

// Halaman admin: yang punya lencana di atas, lalu abjad di tiap kelompok.
export const urutKelola = (list, settings) => [...list].sort((a, b) =>
  Number(punyaLencana(b, settings)) - Number(punyaLencana(a, settings)) || abjad(a, b));

// Akun warga: lencana, foto, lalu abjad. Pengurus dipisah oleh pemanggil.
export const urutDirektori = (list, settings) => [...list].sort((a, b) =>
  Number(punyaLencana(b, settings)) - Number(punyaLencana(a, settings))
  || Number(!!b.foto) - Number(!!a.foto) || abjad(a, b));
export const urutPengurus = (list) => [...list].sort((a, b) => tingkatPengurus(a) - tingkatPengurus(b) || abjad(a, b));

const angka = (v) => String(v || '').replace(/\D/g, '');
// 0812…, 62812…, +62 812… → 812… supaya semua penulisan ketemu.
const intiHp = (v) => angka(v).replace(/^(62|0)/, '');

export const cocokCari = (w, teks, { denganKontak = false } = {}) => {
  const q = String(teks || '').toLowerCase().trim();
  if (!q) return true;
  if ([w.nama, w.alamat, ...(denganKontak ? [w.hp, w.hp2] : [])].some(v => String(v || '').toLowerCase().includes(q))) return true;
  if (!denganKontak || !/^[\d\s+()-]+$/.test(q)) return false;
  const inti = intiHp(q);
  return inti.length >= 3 && [w.hp, w.hp2].some(v => angka(v).includes(inti));
};

// Nomor WhatsApp dari no HP, atau dari username bila username-nya nomor HP. '' bila tidak ada.
export const nomorWa = (w) => {
  for (const v of [w?.hp2, w?.hp]) {
    const inti = intiHp(v);
    if (/^8\d{7,12}$/.test(inti) && !/[a-z]/i.test(String(v))) return `62${inti}`;
  }
  return '';
};

export const labelKeluarga = (w, familyGroups, wargaList) => {
  const nama = (id) => (wargaList || []).find(x => x.id === id)?.nama;
  const keluarga = (familyGroups || []).find(f => (f.anggota || []).some(a => a.id === w.id && a.status === 'active'));
  if (keluarga) {
    if (keluarga.admin_id === w.id) return 'Kepala Keluarga';
    return `Keluarga ${nama(keluarga.admin_id) || String(keluarga.nama || '').replace(/^Keluarga\s+/i, '') || 'Warga'}`;
  }
  if (w.source) return w.source.includes('family of') ? w.source.replace('family of ', 'Keluarga ') : w.source;
  if (w.is_sub_account) return nama(w.parent_id) ? `Keluarga ${nama(w.parent_id)}` : 'Sub-akun';
  return '';
};

export const namaKoordinator = (id, settings) => (settings?.koordinator_list || []).find(k => k.id === id)?.nama || `Koordinator ${id}`;
