import { useState, useMemo, useRef, useEffect } from 'react';
import useAppStore from '../store/appStore';
import { useShallow } from 'zustand/react/shallow';
import useAuthStore from '../store/authStore';
import { getEffectiveDawis, getUserEffectiveDawis, resolveImageUrl, uid } from '../utils';
import { cacheMemberships, isApprovedActiveMembership, membershipCache, updateCachedMembershipByAccountTenant } from '../lib/accountMembership';
import useAdminMode from '../lib/useAdminMode';

const PER_PAGE = 10;

const parseCsvLine = (line, sep) => {
  const cols = [];
  let cur = '';
  let inQ = false;
  for (const char of line) {
    if (char === '"') inQ = !inQ;
    else if (char === sep && !inQ) {
      cols.push(cur.trim());
      cur = '';
    } else {
      cur += char;
    }
  }
  cols.push(cur.trim());
  return cols;
};

const cleanCsvValue = (value) => (value || '').replace(/^\uFEFF/, '').replace(/^['"]|['"]$/g, '').trim();
const normalizeHeader = (value) => cleanCsvValue(value).toLowerCase().replace(/\s+/g, '_');
const escapeCsvValue = (value) => `"${(value || '').toString().replace(/"/g, '""')}"`;
const preserveCsvText = (value) => {
  const clean = (value || '').toString().trim();
  return clean ? `'${clean.replace(/"/g, '""')}` : '';
};
const roleBadgeMeta = {
  koordinator: { label: 'Koordinator', style: { background: '#eff6ff', color: '#1d4ed8' } },
  bendahara: { label: 'Bendahara', style: { background: '#fdf4ff', color: '#7e22ce' } },
  penabung: { label: 'Penabung', style: { background: '#ecfdf5', color: '#047857' } },
  fotografer: { label: 'Fotografer Galeri', style: { background: '#eef2ff', color: '#4338ca' } },
};
const getRoleBadgeMeta = (role) => roleBadgeMeta[role] || {
  label: role.charAt(0).toUpperCase() + role.slice(1),
  style: { background: '#fee2e2', color: '#b91c1c' },
};
const getAssignedBadges = (warga, settings) => {
  const badgeIds = Array.isArray(warga?.custom_values?.badges) ? warga.custom_values.badges : [];
  const defs = settings?.badge_defs || [];
  return badgeIds
    .map(id => defs.find(def => def.id === id && def.active !== false && def.label))
    .filter(Boolean);
};
const hasVisibleBadge = (warga, settings) => {
  const roles = warga?.roles || [warga?.role].filter(Boolean);
  return roles.includes('fotografer') || getAssignedBadges(warga, settings).length > 0;
};
const prioritizeBadgedWarga = (list, settings) => (
  [...list].sort((a, b) => Number(hasVisibleBadge(b, settings)) - Number(hasVisibleBadge(a, settings)))
);
const wargaListBoxStyle = {
  display: 'flex',
  flexDirection: 'column',
  gap: 10,
  padding: 0,
  background: 'transparent',
  border: 'none',
  boxShadow: 'none',
};
const wargaItemBoxStyle = {
  background: '#fff',
  border: '1px solid #e2e8f0',
  borderRadius: 18,
  boxShadow: '0 10px 24px rgba(15, 23, 42, 0.06)',
  padding: 14,
};
const downloadCsv = (fileName, content) => {
  const blob = new Blob([content], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 0);
};

// ── Pagination Component ──────────────────────────────────────
function Pagination({ page, totalPages, onPageChange, totalItems, perPage }) {
  if (totalPages <= 1) return null;
  const from = (page - 1) * perPage + 1;
  const to = Math.min(page * perPage, totalItems);
  return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '12px 16px', background: '#f8fafc', borderTop: '1px solid rgba(15,23,42,0.05)', borderRadius: '0 0 24px 24px' }}>
      <button className="btn-ghost btn-sm" disabled={page <= 1} onClick={() => onPageChange(page - 1)} style={{ opacity: page <= 1 ? 0.4 : 1 }}>← Prev</button>
      <span style={{ fontSize: 12, color: '#64748b', fontWeight: 600 }}>{from}–{to} dari {totalItems} · Hal {page}/{totalPages}</span>
      <button className="btn-ghost btn-sm" disabled={page >= totalPages} onClick={() => onPageChange(page + 1)} style={{ opacity: page >= totalPages ? 0.4 : 1 }}>Next →</button>
    </div>
  );
}

export default function WargaPage() {
  const { wargaList, setWargaList, setModal, settings, importWarga, familyGroups, activeCommunityId } = useAppStore(useShallow(s => ({ wargaList: s.wargaList, setWargaList: s.setWargaList, setModal: s.setModal, settings: s.settings, importWarga: s.importWarga, familyGroups: s.familyGroups, activeCommunityId: s.activeCommunityId })));
  const { user, roles } = useAuthStore();
  const [showWargaTools, setShowWargaTools] = useState(false);
  const [wargaPreview, setWargaPreview] = useState(null);
  const wargaFileInputRef = useRef(null);
  
  const userRoles = roles || [user?.role || 'warga'];
  const isAdmin = useAdminMode(userRoles);
  const isKolektor = userRoles.includes('koordinator');
  const coordinatorDawis = getUserEffectiveDawis(user, wargaList, familyGroups, activeCommunityId);
  const [filter, setFilter] = useState('aktif');
  const [viewFoto, setViewFoto] = useState(null);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);

  const gunakan_dawis = settings?.gunakan_koordinator !== false;
  const baseWarga = isKolektor ? wargaList.filter(w => getEffectiveDawis(w, familyGroups, wargaList) === coordinatorDawis) : wargaList;
  const pendingWargaCount = baseWarga.filter(w => w.status === 'pending_join' && (w.roles || ['warga']).includes('warga')).length;

  useEffect(() => {
    if (!isAdmin || !activeCommunityId) return;
    let cancelled = false;

    const refreshWargaFromCloud = async () => {
      try {
        const { isSupabaseConfigured, membershipsDb, supabase, wargaDb } = await import('../lib/supabase');
        if (!isSupabaseConfigured()) return;

        const cloudWarga = await wargaDb.getByTenant(activeCommunityId);
        if (cancelled || !Array.isArray(cloudWarga) || cloudWarga.length === 0) return;

        const cloudIds = new Set(cloudWarga.map(w => w.id));
        const localOnlyRows = (useAppStore.getState().wargaList || [])
          .filter(w => w?.id && !cloudIds.has(w.id) && (!w.tenant_id || w.tenant_id === activeCommunityId));
        setWargaList(current => {
          const localOnly = (current || []).filter(w => !cloudIds.has(w.id));
          return [...cloudWarga, ...localOnly];
        });
        // Penyimpanan kini hanya per baris yang berubah (Tahap 2B). Baris yang hanya ada
        // di HP admin (misalnya simpan sebelumnya gagal) tetap dikirim ulang seperti dulu.
        if (localOnlyRows.length) {
          const { sync } = await import('../lib/supabaseSync');
          sync.warga(localOnlyRows, activeCommunityId);
        }

        const approvedRows = cloudWarga.filter(w =>
          w?.id &&
          w.aktif !== false &&
          w.status !== 'pending_join' &&
          w.status !== 'pending' &&
          w.status !== 'rejected' &&
          w.status !== 'ditolak'
        );

        await Promise.all(approvedRows.map(async (w) => {
          try {
            let accountId = w.account_id;
            let membership = accountId
              ? await membershipsDb.getByAccountAndTenant(accountId, activeCommunityId)
              : null;

            if (!membership) {
              const { data, error } = await supabase
                .from('memberships')
                .select('*')
                .eq('tenant_id', activeCommunityId)
                .eq('warga_id', w.id)
                .maybeSingle();
              if (error) throw error;
              membership = data || null;
              accountId = accountId || membership?.account_id;
            }

            if (!membership || !accountId || isApprovedActiveMembership(membership)) return;

            const updatedMembership = await membershipsDb.updateStatusByAccountTenant(accountId, activeCommunityId, { status: 'approved', aktif: true });
            if (updatedMembership) cacheMemberships([updatedMembership]);
            if (!w.account_id) {
              await wargaDb.update(w.id, { account_id: accountId });
              setWargaList(current => current.map(item => item.id === w.id ? { ...item, account_id: accountId } : item));
            }
          } catch (repairErr) {
            console.warn('[Warga] Approved membership repair skipped:', repairErr);
          }
        }));
      } catch (err) {
        console.warn('[Warga] Cloud warga refresh skipped:', err);
      }
    };

    refreshWargaFromCloud();
    return () => { cancelled = true; };
  }, [activeCommunityId, isAdmin, setWargaList]);

  const wName = (id) => wargaList.find(w => w.id === id)?.nama || 'Warga';
  const syncMembershipStatus = async (warga, status, aktif) => {
    if (!warga?.id || !activeCommunityId) return;
    const now = new Date().toISOString();
    let accountId = warga.account_id;
    let existingMembership = accountId
      ? membershipCache.findByAccountAndTenant(accountId, activeCommunityId)
      : membershipCache.getAll().find(item => item.tenant_id === activeCommunityId && item.warga_id === warga.id);

    if (!accountId) accountId = existingMembership?.account_id;

    try {
      const { isSupabaseConfigured, membershipsDb, wargaDb, supabase } = await import('../lib/supabase');
      if (isSupabaseConfigured()) {
        if (!accountId) {
          const { data: cloudMembership, error: membershipLookupErr } = await supabase
            .from('memberships')
            .select('*')
            .eq('tenant_id', activeCommunityId)
            .eq('warga_id', warga.id)
            .maybeSingle();
          if (membershipLookupErr) throw membershipLookupErr;
          if (cloudMembership) {
            existingMembership = cloudMembership;
            accountId = cloudMembership.account_id;
            cacheMemberships([cloudMembership]);
          }
        }
      }

      if (!accountId) {
        console.warn('[Warga] Approval membership skipped: account_id not found for warga', warga.id);
        if (isSupabaseConfigured()) await wargaDb.update(warga.id, { status, aktif });
        return;
      }

      const membership = {
        ...(existingMembership || {}),
        id: existingMembership?.id || `mem_${uid()}`,
        account_id: accountId,
        tenant_id: activeCommunityId,
        warga_id: existingMembership?.warga_id || warga.id,
        roles: existingMembership?.roles || warga.roles || [warga.role || 'warga'],
        status,
        aktif,
        joined_at: existingMembership?.joined_at || warga.created_at || now,
        created_at: existingMembership?.created_at || warga.created_at || now,
        updated_at: now,
      };

      cacheMemberships([membership]);
      updateCachedMembershipByAccountTenant(accountId, activeCommunityId, { status, aktif });
      if (!warga.account_id) {
        setWargaList(prev => prev.map(item => item.id === warga.id ? { ...item, account_id: accountId } : item));
      }

      if (isSupabaseConfigured()) {
        const updatedMembership = await membershipsDb.updateStatusByAccountTenant(accountId, activeCommunityId, { status, aktif });
        if (updatedMembership) {
          cacheMemberships([updatedMembership]);
        } else {
          const upsertedMembership = await membershipsDb.upsert(membership);
          cacheMemberships([upsertedMembership || membership]);
        }

        if (warga.id) {
          await wargaDb.update(warga.id, { status, aktif, account_id: accountId });
        }
      }
    } catch (err) {
      console.warn('[Warga] Membership status sync skipped:', err);
    }
  };

  const updateApprovalStatus = (warga, status, aktif) => {
    const updatedWarga = { ...warga, status, aktif };
    setWargaList(prev => prev.map(item => item.id === warga.id ? updatedWarga : item));
    syncMembershipStatus(updatedWarga, status, aktif);
  };
  const getFamilyMeta = (warga) => {
    const family = (familyGroups || []).find(f => (f.anggota || []).some(a => a.id === warga.id && a.status === 'active'));
    if (family) {
      const kepalaNama = wName(family.admin_id);
      if (family.admin_id === warga.id) {
        return {
          text: 'Kepala Keluarga',
          style: { background: '#fef3c7', color: '#b45309' }
        };
      }
      return {
        text: `Keluarga ${kepalaNama}`,
        style: { background: '#e0e7ff', color: '#4338ca' }
      };
    }
    return null;
  };

  // ── Filter + Search for Warga ────────────────────────────────
  const visibleWarga = useMemo(() => {
    let list = filter === 'semua' ? baseWarga.filter(w => (w.roles || ['warga']).includes('warga'))
      : filter === 'aktif' ? baseWarga.filter(w => w.aktif !== false && w.status !== 'pending_join' && (w.roles || ['warga']).includes('warga'))
      : filter === 'pending' ? baseWarga.filter(w => w.status === 'pending_join' && (w.roles || ['warga']).includes('warga'))
      : baseWarga.filter(w => w.aktif === false && w.status !== 'pending_join' && (w.roles || ['warga']).includes('warga'));
    if (search.trim()) {
      const q = search.toLowerCase().trim();
      list = list.filter(w => w.nama?.toLowerCase().includes(q) || w.hp?.includes(q) || w.alamat?.toLowerCase().includes(q));
    }
    return prioritizeBadgedWarga(list, settings);
  }, [baseWarga, filter, search, settings]);

  // ── Filter + Search for Penabung ─────────────────────────────
  const allPenabung = wargaList.filter(w => (w.roles || []).includes('penabung') && !(w.roles || []).includes('warga'));
  const visiblePenabung = useMemo(() => {
    let list = filter === 'semua' ? allPenabung
      : filter === 'aktif' ? allPenabung.filter(p => p.aktif !== false && p.status !== 'pending')
      : filter === 'pending' ? allPenabung.filter(p => p.status === 'pending')
      : allPenabung.filter(p => p.aktif === false && p.status !== 'pending');
    if (search.trim()) {
      const q = search.toLowerCase().trim();
      list = list.filter(p => p.nama?.toLowerCase().includes(q) || p.hp?.includes(q));
    }
    return list;
  }, [allPenabung, filter, search]);

  // ── Pagination ───────────────────────────────────────────────
  const currentList = visibleWarga;
  const totalPages = Math.max(1, Math.ceil(currentList.length / PER_PAGE));
  const safePage = Math.min(page, totalPages);
  const pagedList = currentList.slice((safePage - 1) * PER_PAGE, safePage * PER_PAGE);

  // Reset page on filter/search/tab change
  const handleFilterChange = (f) => { setFilter(f); setPage(1); };
  const handleSearchChange = (v) => { setSearch(v); setPage(1); };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      {/* Fullscreen foto */}
      {viewFoto && (
        <div onClick={() => setViewFoto(null)} style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,.9)', zIndex: 999, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: 20, cursor: 'pointer' }}>
          <img src={viewFoto.src} style={{ maxWidth: '100%', maxHeight: '80vh', borderRadius: 12, objectFit: 'contain' }} alt={viewFoto.nama} />
          <div style={{ color: '#fff', marginTop: 12, fontSize: 14, fontWeight: 600 }}>{viewFoto.nama}</div>
          <div style={{ color: '#94a3b8', fontSize: 12, marginTop: 4 }}>Ketuk untuk menutup</div>
        </div>
      )}

      {/* WARGA TAB */}
      {true && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {/* Admin Tools for Warga (Import/Export) */}
          {isAdmin && (
            <div style={{ background: '#fff', borderRadius: '16px', padding: '12px', boxShadow: '0 4px 12px rgba(0,0,0,0.05)', border: '1px solid #e2e8f0', marginBottom: 6 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <span style={{ fontSize: 16 }}>📁</span>
                  <span style={{ fontWeight: 800, fontSize: 12, color: '#475569' }}>Import / Export Warga</span>
                </div>
                <div style={{ display: 'flex', gap: 6 }}>
                  <button onClick={() => {
                    const headers = ['nama', 'username', 'no_hp', 'alamat', 'tanggal_lahir', 'koordinator', 'password_default'];
                    
                    const rows = wargaList
                      .filter(w => (w.roles || ['warga']).includes('warga') && !w.is_sub_account)
                      .map(w => [
                        escapeCsvValue(w.nama),
                        preserveCsvText(w.hp),
                        preserveCsvText(w.hp2),
                        escapeCsvValue(w.alamat),
                        escapeCsvValue(w.custom_values?.tanggal_lahir || ''),
                        escapeCsvValue(w.dawis || ''),
                        ''
                      ].join(','));

                    const BOM = '\uFEFF';
                    const csvContent = BOM + [headers.join(','), ...rows].join('\n');
                    downloadCsv(`backup_warga_${new Date().getTime()}.csv`, csvContent);
                  }} style={{ background: '#f1f5f9', border: 'none', padding: '6px 12px', borderRadius: '8px', fontSize: 10, fontWeight: 700, color: '#475569', cursor: 'pointer' }}>Export</button>
                  <button onClick={() => setShowWargaTools(!showWargaTools)} style={{ background: '#fef2f2', border: '1px solid #fecaca', padding: '6px 12px', borderRadius: '8px', fontSize: 10, fontWeight: 700, color: '#991b1b', cursor: 'pointer' }}>
                    {showWargaTools ? 'Tutup' : 'Import'}
                  </button>
                </div>
              </div>

              {showWargaTools && !wargaPreview && (
                <div style={{ marginTop: 10, paddingTop: 10, borderTop: '1px dashed #e2e8f0', display: 'flex', gap: 6, flexDirection: 'column' }}>
                  <div style={{ display: 'flex', gap: 6 }}>
                    <button onClick={() => window.open('/template_import_warga.csv', '_blank', 'noopener,noreferrer')} style={{ flex: 1, background: '#fff', border: '1.5px solid #dc2626', color: '#dc2626', padding: '8px', borderRadius: '8px', fontSize: 10, fontWeight: 800, cursor: 'pointer' }}>
                      📥 Template Import
                    </button>
                    <button onClick={() => wargaFileInputRef.current.click()} style={{ flex: 1, background: '#dc2626', color: '#fff', border: 'none', padding: '8px', borderRadius: '8px', fontSize: 10, fontWeight: 800, cursor: 'pointer' }}>
                      📤 Upload File Terisi
                    </button>
                  </div>
                  <p style={{ fontSize: 10, color: '#64748b', lineHeight: 1.45, margin: 0 }}>
                    Kolom wajib: <b>nama</b>, <b>username</b>, dan <b>no_hp</b>. Kolom lain opsional. Format ini mengikuti form Tambah Warga.
                  </p>
                  <input type="file" ref={wargaFileInputRef} onChange={(e) => {
                    const file = e.target.files[0];
                    if (!file) return;
                    const reader = new FileReader();
                    reader.onload = (evt) => {
                      const text = evt.target.result;
                      const lines = text.split(/\r?\n/).filter(l => l.trim());
                      if (lines.length <= 1) return alert('File kosong');
                      const sep = lines[0].includes(';') ? ';' : ',';
                      const headers = parseCsvLine(lines[0], sep).map(normalizeHeader);
                      const headerMap = Object.fromEntries(headers.map((h, idx) => [h, idx]));
                      const parsed = [];

                      for (let i = 1; i < lines.length; i++) {
                        const cols = parseCsvLine(lines[i], sep);
                        const getVal = (name) => cleanCsvValue(cols[headerMap[name]] || '');
                        const nama = getVal('nama');
                        const username = getVal('username') || getVal('nik') || getVal('hp');
                        const noHp = getVal('no_hp') || getVal('hp2') || getVal('nomor_hp');

                        if (!nama || !username || !noHp) continue;

                        parsed.push({
                          nama,
                          username,
                          no_hp: noHp,
                          alamat: getVal('alamat'),
                          tanggal_lahir: getVal('tanggal_lahir'),
                          dawis: getVal('koordinator') || getVal('dawis'),
                          password_default: getVal('password_default')
                        });
                      }
                      if (parsed.length === 0) {
                        alert('Tidak ada baris valid. Pastikan kolom wajib nama, username, dan no_hp sudah terisi.');
                        e.target.value = '';
                        return;
                      }
                      setWargaPreview(parsed);
                      e.target.value = '';
                    };
                    reader.readAsText(file);
                  }} accept=".csv" style={{ display: 'none' }} />
                </div>
              )}

              {wargaPreview && (
                <div style={{ marginTop: 10, paddingTop: 10, borderTop: '1px dashed #dc2626' }}>
                  <div style={{ fontSize: 11, fontWeight: 700, marginBottom: 6 }}>Pratinjau ({wargaPreview.length} orang):</div>
                  <div style={{ maxHeight: 150, overflowY: 'auto', border: '1px solid #f1f5f9', borderRadius: 8, marginBottom: 10 }}>
                    <table style={{ width: '100%', fontSize: 10, borderCollapse: 'collapse' }}>
                      <thead style={{ background: '#f8fafc', position: 'sticky', top: 0 }}>
                        <tr>
                          <th style={{ padding: 6, textAlign: 'left' }}>Nama</th>
                          <th style={{ padding: 6, textAlign: 'left' }}>Username</th>
                          <th style={{ padding: 6, textAlign: 'left' }}>No HP</th>
                          <th style={{ padding: 6, textAlign: 'left' }}>Alamat</th>
                          <th style={{ padding: 6, textAlign: 'left' }}>Tanggal Lahir</th>
                        </tr>
                      </thead>
                      <tbody>
                        {wargaPreview.map((r, i) => (
                          <tr key={i}>
                            <td style={{ padding: 6, borderTop: '1px solid #f1f5f9' }}>{r.nama}</td>
                            <td style={{ padding: 6, borderTop: '1px solid #f1f5f9' }}>{r.username}</td>
                            <td style={{ padding: 6, borderTop: '1px solid #f1f5f9' }}>{r.no_hp}</td>
                            <td style={{ padding: 6, borderTop: '1px solid #f1f5f9' }}>{r.alamat || '-'}</td>
                            <td style={{ padding: 6, borderTop: '1px solid #f1f5f9' }}>{r.tanggal_lahir || '-'}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <div style={{ display: 'flex', gap: 6 }}>
                    <button onClick={() => {
                      const res = importWarga(wargaPreview);
                      alert(`✅ Selesai!\n- ${res.added} warga baru ditambahkan.\n- ${res.updated} data warga diperbarui.\n- ${res.skipped} baris dilewati (kolom wajib kosong / username atau no HP duplikat).\n\nTotal Warga di Sistem: ${res.total}`);
                      setWargaPreview(null);
                      setShowWargaTools(false);
                    }} style={{ flex: 2, background: '#16a34a', color: '#fff', border: 'none', padding: '8px', borderRadius: '8px', fontSize: 11, fontWeight: 800 }}>Simpan Warga</button>
                    <button onClick={() => setWargaPreview(null)} style={{ flex: 1, background: '#f1f5f9', color: '#475569', border: 'none', padding: '8px', borderRadius: '8px', fontSize: 11, fontWeight: 700 }}>Batal</button>
                  </div>
                </div>
              )}
            </div>
          )}

          {isAdmin && (
            <button className="btn-primary btn-block" onClick={() => setModal({ type: 'warga_form', data: null })}>+ Tambah Warga</button>
          )}
          {isKolektor && <div className="alert-i" style={{ fontSize: 11 }}>Menampilkan warga Koordinator {coordinatorDawis || '-'}</div>}
          
          {/* Search */}
          <div style={{ position: 'relative' }}>
            <span style={{ position: 'absolute', left: 14, top: '50%', transform: 'translateY(-50%)', fontSize: 14, opacity: 0.5 }}>🔍</span>
            <input placeholder="Cari nama, username, atau alamat..." value={search} onChange={e => handleSearchChange(e.target.value)}
              style={{ paddingLeft: 38, background: '#fff', border: '2px solid #e2e8f0' }} />
          </div>

          <div className="chips">
            {['aktif', 'pending', 'non_aktif', 'semua'].map(f => {
              const pendingCount = pendingWargaCount;
              return (
                <button key={f} className={'chip' + (filter === f ? ' active' : '')} onClick={() => handleFilterChange(f)}>
                  {f === 'aktif' ? 'Aktif' : f === 'pending' ? 'Persetujuan' : f === 'non_aktif' ? 'Non-Aktif' : 'Semua'}
                  {f === 'pending' && pendingCount > 0 && (
                    <span style={{ marginLeft: 6, background: '#dc2626', color: '#fff', fontSize: 10, padding: '1px 6px', borderRadius: 10 }}>
                      {pendingCount}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {isAdmin && (
            <div style={{
              background: '#fff',
              border: '1px solid #dbeafe',
              borderRadius: 14,
              padding: '12px 14px',
              boxShadow: '0 8px 18px rgba(15, 23, 42, 0.04)',
              display: 'flex',
              gap: 10,
              alignItems: 'flex-start'
            }}>
              <div style={{
                width: 26,
                height: 26,
                borderRadius: 8,
                background: '#eff6ff',
                color: '#1d4ed8',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: 14,
                fontWeight: 900,
                flexShrink: 0
              }}>i</div>
              <div>
                <div style={{ fontSize: 12, fontWeight: 900, color: '#0f172a', marginBottom: 3 }}>
                  Panduan kelola warga
                </div>
                <div style={{ fontSize: 11, color: '#64748b', lineHeight: 1.55 }}>
                  Gunakan tombol <b>Iuran</b> untuk mengatur iuran, <b>Edit</b> untuk mengubah data warga, dan <b>Kelola</b> untuk pengaturan lain seperti menautkan warga ke keluarga, memindahkan anggota keluarga, atau menjadikan warga sebagai kepala keluarga.
                </div>
              </div>
            </div>
          )}

          {/* Count info */}
          <div style={{ fontSize: 11, color: '#64748b', fontWeight: 600, padding: '0 4px' }}>
            Menampilkan {Math.min(pagedList.length, PER_PAGE)} dari {visibleWarga.length} warga
          </div>

          <div className="card" style={wargaListBoxStyle}>
            {visibleWarga.length === 0 ? <div className="empty">{search ? 'Tidak ditemukan' : 'Tidak ada data'}</div> :
              <>
                {pagedList.map(w => (
                  <div key={w.id} style={{ ...wargaItemBoxStyle, opacity: w.aktif === false ? 0.6 : 1 }}>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                      <div style={{ display: 'flex', alignItems: 'flex-start', gap: 10 }}>
                        {w.foto
                          ? <img src={resolveImageUrl(w.foto, 'thumb')} onClick={(event) => { event.stopPropagation(); setViewFoto({ src: resolveImageUrl(w.foto), nama: w.nama }); }} style={{ width: 38, height: 38, borderRadius: '50%', objectFit: 'cover', border: '2px solid #e2e8f0', flexShrink: 0, cursor: 'pointer' }} alt={w.nama} />
                          : <div style={{ width: 38, height: 38, borderRadius: '50%', background: '#f1f5f9', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 16, flexShrink: 0 }}>👤</div>
                        }
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 6 }}>
                            <div style={{ fontSize: 13, fontWeight: 700 }}>{w.nama}</div>
                            {(() => {
                              const familyMeta = getFamilyMeta(w);
                              return familyMeta ? (
                                <span style={{ fontSize: 10, borderRadius: 10, padding: '1px 6px', fontWeight: 800, ...familyMeta.style }}>
                                  {familyMeta.text}
                                </span>
                              ) : null;
                            })()}
                            {/* Flag untuk pendaftaran keluarga (Opsi 3) */}
                            {w.source && !getFamilyMeta(w) && (
                              <span style={{ fontSize: 10, background: '#e0e7ff', color: '#4338ca', borderRadius: 10, padding: '1px 6px', fontWeight: 800 }}>
                                👨‍👩‍👧‍👦 {w.source.includes('family of') ? w.source.replace('family of ', 'Keluarga ') : w.source}
                              </span>
                            )}
                            {/* Flag untuk sub-akun/anak (Opsi 1) */}
                            {w.is_sub_account && !w.source && !getFamilyMeta(w) && (
                              <span style={{ fontSize: 10, background: '#f0fdf4', color: '#15803d', borderRadius: 10, padding: '1px 6px', fontWeight: 800 }}>
                                👶 Sub-Akun
                              </span>
                            )}
                            {w.status === 'pending_join' && <span className="pill pill-yellow">Pending</span>}
                            {w.aktif === false && w.status !== 'pending_join' && <span style={{ fontSize: 10, background: '#f1f5f9', color: '#64748b', borderRadius: 10, padding: '1px 6px', fontWeight: 600 }}>Non-Aktif</span>}
                          </div>
                          <div style={{ fontSize: 11, color: '#64748b', marginTop: 2 }}>
                            {(() => {
                              const dawis = getEffectiveDawis(w, familyGroups, wargaList);
                              return gunakan_dawis && dawis ? ((settings?.koordinator_list || []).find(k => k.id === dawis)?.nama || 'Koor ' + dawis) + ' · ' : '';
                            })()}
                            {w.hp}{w.hp2 ? ' / ' + w.hp2 : ''} · {w.alamat}
                          </div>
                          {/* Role badges */}
                          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, marginTop: 4 }}>
                            {(w.roles || ['warga']).filter(r => r !== 'warga').map(r => {
                              const meta = getRoleBadgeMeta(r);
                              return (
                                <span key={r} style={{ fontSize: 10, borderRadius: 10, padding: '1px 6px', fontWeight: 600, ...meta.style }}>
                                  {meta.label}
                                </span>
                              );
                            })}
                            {getAssignedBadges(w, settings).map(badge => (
                              <span key={badge.id} style={{ fontSize: 10, borderRadius: 10, padding: '1px 6px', fontWeight: 700, background: badge.color || '#dbeafe', color: '#0f172a', border: '1px solid rgba(15,23,42,0.08)' }}>
                                {badge.label}
                              </span>
                            ))}
                          </div>
                        </div>
                      </div>
                      <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end', flexWrap: 'wrap', paddingTop: 2 }} onClick={e => e.stopPropagation()}>
                        {w.status === 'pending_join' && isAdmin && (
                          <>
                            <button className="btn-sm btn-success" style={{ fontSize: 11 }} onClick={() => updateApprovalStatus(w, 'approved', true)}>Setujui</button>
                            <button className="btn-sm" style={{ background: '#fee2e2', color: '#b91c1c', fontSize: 11 }} onClick={() => updateApprovalStatus(w, 'rejected', false)}>Tolak</button>
                          </>
                        )}
                        {isAdmin && w.status !== 'pending_join' && <button className="btn-sm" style={{ background: '#eff6ff', color: '#1d4ed8' }} onClick={() => setModal({ type: 'iuran_warga', data: w })}>Iuran</button>}
                        {isAdmin && <button className="btn-ghost btn-sm" onClick={() => setModal({ type: 'warga_form', data: w })}>Edit</button>}
                        {isAdmin && (
                          <button
                            className="btn-sm"
                            style={{ background: '#f8fafc', color: '#334155', border: '1px solid #cbd5e1' }}
                            onClick={() => setModal({ type: 'warga_detail', data: w })}
                          >
                            Kelola
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
                <div className="card" style={{ overflow: 'hidden', borderRadius: 18 }}>
                  <Pagination page={safePage} totalPages={totalPages} onPageChange={setPage} totalItems={visibleWarga.length} perPage={PER_PAGE} />
                </div>
              </>
            }
          </div>
        </div>
      )}

      {/* PENABUNG TAB */}
      {false && isAdmin && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <button className="btn-primary btn-block" onClick={() => setModal({ type: 'warga_form', data: { roles: ['penabung'] } })}>+ Tambah Penabung</button>
          
          {/* Search */}
          <div style={{ position: 'relative' }}>
            <span style={{ position: 'absolute', left: 14, top: '50%', transform: 'translateY(-50%)', fontSize: 14, opacity: 0.5 }}>🔍</span>
            <input placeholder="Cari nama atau username..." value={search} onChange={e => handleSearchChange(e.target.value)}
              style={{ paddingLeft: 38, background: '#fff', border: '2px solid #e2e8f0' }} />
          </div>

          <div className="chips">
            {['aktif', 'pending', 'non_aktif', 'semua'].map(f => (
              <button key={f} className={'chip' + (filter === f ? ' active' : '')} onClick={() => handleFilterChange(f)}>
                {f === 'aktif' ? 'Aktif' : f === 'pending' ? 'Persetujuan' : f === 'non_aktif' ? 'Non-Aktif' : 'Semua'}
              </button>
            ))}
          </div>

          <div style={{ fontSize: 11, color: '#64748b', fontWeight: 600, padding: '0 4px' }}>
            Menampilkan {Math.min(pagedList.length, PER_PAGE)} dari {visiblePenabung.length} penabung
          </div>

          <div className="card" style={wargaListBoxStyle}>
            {visiblePenabung.length === 0 ? <div className="empty">{search ? 'Tidak ditemukan' : 'Belum ada penabung'}</div> :
              <>
                {pagedList.map(p => (
                  <div key={p.id} onClick={() => setModal({ type: 'warga_detail', data: p })} style={{ ...wargaItemBoxStyle, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, opacity: p.aktif === false ? 0.6 : 1, cursor: 'pointer' }}>
                    <div style={{ flex: 1 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                        <div style={{ fontSize: 13, fontWeight: 700 }}>{p.nama}</div>
                        {p.aktif === false && <span style={{ fontSize: 10, background: '#f1f5f9', color: '#64748b', borderRadius: 10, padding: '1px 6px', fontWeight: 600 }}>Non-Aktif</span>}
                      </div>
                      <div style={{ fontSize: 11, color: '#64748b', marginTop: 2 }}>
                        {p.hp}{p.alamat ? ' - ' + p.alamat : ''}{p.nama_tabungan ? ' - ' + p.nama_tabungan : ''}
                        {p.referred_by && <span style={{ color: '#0369a1', fontWeight: 600 }}> · 👤 Ref: {wName(p.referred_by)}</span>}
                      </div>
                    </div>
                    <div style={{ display: 'flex', gap: 6, alignItems: 'center' }} onClick={e => e.stopPropagation()}>
                      {p.status === 'pending' && <span className="pill pill-yellow">Pending</span>}
                      <button className="btn-ghost btn-sm" onClick={() => setModal({ type: 'warga_form', data: p })}>Edit</button>
                      {p.status === 'pending' && (
                        <>
                          <button className="btn-sm btn-success" style={{ fontSize: 11 }} onClick={() => updateApprovalStatus(p, 'approved', true)}>Setujui</button>
                          <button className="btn-sm" style={{ background: '#fee2e2', color: '#b91c1c', fontSize: 11 }} onClick={() => updateApprovalStatus(p, 'rejected', false)}>Tolak</button>
                        </>
                      )}
                    </div>
                  </div>
                ))}
                <div className="card" style={{ overflow: 'hidden', borderRadius: 18 }}>
                  <Pagination page={safePage} totalPages={totalPages} onPageChange={setPage} totalItems={visiblePenabung.length} perPage={PER_PAGE} />
                </div>
              </>
            }
          </div>
        </div>
      )}
    </div>
  );
}
