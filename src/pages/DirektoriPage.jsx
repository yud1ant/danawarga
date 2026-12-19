import { useState } from 'react';
import useAppStore from '../store/appStore';
import { useShallow } from 'zustand/react/shallow';
import { resolveImageUrl, getEffectiveDawis } from '../utils';

const directoryListStyle = {
  display: 'flex',
  flexDirection: 'column',
  gap: 10,
  padding: 0,
  background: 'transparent',
  border: 'none',
  boxShadow: 'none',
};

const directoryItemStyle = {
  display: 'flex',
  alignItems: 'center',
  gap: 12,
  background: '#fff',
  border: '1px solid #e2e8f0',
  borderRadius: 18,
  boxShadow: '0 10px 24px rgba(15, 23, 42, 0.06)',
  padding: 14,
};

const PER_PAGE = 20;

function Pagination({ page, totalPages, onPageChange, totalItems, perPage }) {
  if (totalPages <= 1) return null;
  const from = (page - 1) * perPage + 1;
  const to = Math.min(page * perPage, totalItems);
  return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '10px 12px', background: '#fff', border: '1px solid #e2e8f0', borderRadius: 16, gap: 8 }}>
      <button className="btn-ghost btn-sm" disabled={page <= 1} onClick={() => onPageChange(page - 1)} style={{ opacity: page <= 1 ? 0.4 : 1 }}>Prev</button>
      <span style={{ fontSize: 12, color: '#64748b', fontWeight: 700, textAlign: 'center' }}>{from}-{to} dari {totalItems} · Hal {page}/{totalPages}</span>
      <button className="btn-ghost btn-sm" disabled={page >= totalPages} onClick={() => onPageChange(page + 1)} style={{ opacity: page >= totalPages ? 0.4 : 1 }}>Next</button>
    </div>
  );
}

export default function DirektoriPage() {
  const { wargaList, settings, familyGroups } = useAppStore(useShallow(s => ({ wargaList: s.wargaList, settings: s.settings, familyGroups: s.familyGroups })));
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [selectedPhoto, setSelectedPhoto] = useState(null); // For zoom feature
  
  const koordList = settings?.koordinator_list || [];
  const gunakanDawis = settings?.gunakan_koordinator !== false;
  const sebutan = settings?.sebutan_anggota || 'Warga';
  const badgeDefs = settings?.badge_defs || [];
  
  // Ambil semua user yang aktif (termasuk Admin, Bendahara, dll)
  const aktifWarga = wargaList.filter(w => w.aktif !== false);
  
  const filtered = aktifWarga.filter(w => 
    w.nama.toLowerCase().includes(search.toLowerCase()) || 
    (w.alamat && w.alamat.toLowerCase().includes(search.toLowerCase()))
  );

  const getRoleLabel = (roles) => {
    if (!roles || roles.length === 0) return sebutan;
    if (roles.includes('admin')) return '👑 Admin';
    if (roles.includes('bendahara')) return '💰 Bendahara';
    if (roles.includes('koordinator')) return '🏘️ Koor';
    if (roles.includes('penabung')) return '🏦 Penabung';
    return sebutan;
  };

  const getFamilyLabel = (warga) => {
    const family = (familyGroups || []).find(f => (f.anggota || []).some(a => a.id === warga.id && a.status === 'active'));
    if (family) {
      const kepala = wargaList.find(p => p.id === family.admin_id);
      return kepala?.nama || family.nama?.replace(/^Keluarga\s+/i, '') || 'Warga';
    }
    if (warga.source) return warga.source.replace('family of ', '');
    if (warga.is_sub_account) return wargaList.find(p => p.id === warga.parent_id)?.nama || 'Warga';
    return '';
  };

  const getBadgeList = (warga) => {
    const badgeIds = Array.isArray(warga?.custom_values?.badges) ? warga.custom_values.badges : [];
    return badgeIds
      .map(id => badgeDefs.find(badge => badge.id === id && badge.active !== false && badge.label))
      .filter(Boolean);
  };

  const getRoleBadges = (warga) => {
    const roles = warga?.roles || [warga?.role].filter(Boolean);
    const badges = [];
    if (roles.includes('fotografer')) {
      badges.push({
        id: 'role_fotografer',
        label: 'Fotografer Galeri',
        color: '#eef2ff',
        textColor: '#4338ca',
      });
    }
    return badges;
  };

  const hasRoleBadge = (warga) => getRoleBadges(warga).length > 0;
  const hasCustomBadge = (warga) => getBadgeList(warga).length > 0;
  const hasOfficerRole = (warga) => {
    const roles = warga?.roles || [warga?.role].filter(Boolean);
    return roles.some(role => ['admin', 'bendahara', 'koordinator'].includes(role));
  };
  const hasPhoto = (warga) => Boolean(warga?.foto);
  const sortedFiltered = [...filtered].sort((a, b) =>
    Number(hasCustomBadge(b)) - Number(hasCustomBadge(a)) ||
    Number(hasOfficerRole(b)) - Number(hasOfficerRole(a)) ||
    Number(hasRoleBadge(b)) - Number(hasRoleBadge(a)) ||
    Number(hasPhoto(b)) - Number(hasPhoto(a)) ||
    (a.nama || '').localeCompare(b.nama || '', 'id', { sensitivity: 'base' })
  );
  const totalPages = Math.max(1, Math.ceil(sortedFiltered.length / PER_PAGE));
  const safePage = Math.min(page, totalPages);
  const pagedList = sortedFiltered.slice((safePage - 1) * PER_PAGE, safePage * PER_PAGE);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      <div className="card" style={{ padding: 12 }}>
        <input 
          type="text" 
          placeholder="Cari nama atau alamat..." 
          value={search} 
          onChange={e => { setSearch(e.target.value); setPage(1); }}
          style={{ width: '100%', padding: '10px 14px', borderRadius: 8, border: '1px solid #e2e8f0', fontSize: 13, outline: 'none' }}
        />
      </div>

      <div className="card" style={directoryListStyle}>
        <div className="sec-title" style={{ borderRadius: 18, background: '#fff', border: '1px solid #e2e8f0' }}>Direktori Warga ({sortedFiltered.length})</div>
        {sortedFiltered.length === 0 ? <div className="empty">Tidak ada warga ditemukan</div> :
          pagedList.map(w => (
            <div key={w.id} style={directoryItemStyle}>
              {/* Foto Profile yang bisa diklik */}
              <div 
                onClick={() => w.foto && setSelectedPhoto(w.foto)}
                style={{ 
                  width: 44, height: 44, borderRadius: '50%', background: '#f1f5f9', 
                  display: 'flex', alignItems: 'center', justifyContent: 'center', 
                  fontSize: 18, flexShrink: 0, overflow: 'hidden', cursor: w.foto ? 'zoom-in' : 'default',
                  border: '1.5px solid #f1f5f9'
                }}
              >
                {w.foto
                  ? <img src={resolveImageUrl(w.foto, 'thumb')} style={{ width: '100%', height: '100%', objectFit: 'cover' }} alt="Foto" />
                  : <img src="/avatar.png" style={{ width: '100%', height: '100%', objectFit: 'cover' }} alt="Avatar default" />}
              </div>
              
                <div style={{ flex: 1 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <div style={{ fontSize: 13, fontWeight: 700, color: '#1e293b' }}>{w.nama}</div>
                    <span style={{ 
                      fontSize: 9, fontWeight: 800, padding: '2px 6px', borderRadius: 100,
                      background: (w.roles || []).includes('admin') ? '#fef2f2' : '#f1f5f9',
                      color: (w.roles || []).includes('admin') ? '#dc2626' : '#64748b',
                      border: (w.roles || []).includes('admin') ? '1px solid #fecaca' : '1px solid #e2e8f0'
                    }}>
                      {getRoleLabel(w.roles || [w.role])}
                    </span>
                  </div>
                  
                  <div style={{ fontSize: 11, color: '#64748b', marginTop: 2 }}>
                    {(() => {
                      const dawis = getEffectiveDawis(w, familyGroups, wargaList);
                      return gunakanDawis && dawis ? ((koordList.find(k => k.id === dawis)?.nama || 'Koord ' + dawis) + ' · ') : '';
                    })()}
                    {w.alamat || '-'}
                  </div>

                  {(getBadgeList(w).length > 0 || getRoleBadges(w).length > 0) && (
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, marginTop: 5 }}>
                      {getRoleBadges(w).map(badge => (
                        <span
                          key={badge.id}
                          style={{
                            fontSize: 9,
                            fontWeight: 800,
                            padding: '2px 8px',
                            borderRadius: 100,
                            background: badge.color,
                            color: badge.textColor,
                            border: '1px solid rgba(67,56,202,0.12)',
                            display: 'inline-block',
                          }}
                        >
                          {badge.label}
                        </span>
                      ))}
                      {getBadgeList(w).map(badge => (
                        <span
                          key={badge.id}
                          style={{
                            fontSize: 9,
                            fontWeight: 800,
                            padding: '2px 8px',
                            borderRadius: 100,
                            background: badge.color || '#dbeafe',
                            color: '#0f172a',
                            border: '1px solid rgba(15,23,42,0.08)',
                            display: 'inline-block',
                          }}
                        >
                          {badge.label}
                        </span>
                      ))}
                    </div>
                  )}

                  {/* Flag Keluarga Pindah ke Sini */}
                  {getFamilyLabel(w) && (
                    <div style={{ marginTop: 4 }}>
                      <span style={{ fontSize: 9, background: '#e0e7ff', color: '#4338ca', borderRadius: 100, padding: '2px 8px', fontWeight: 800, border: '1px solid #c7d2fe', display: 'inline-block' }}>
                        Family: {getFamilyLabel(w)}
                      </span>
                    </div>
                  )}
                </div>
            </div>
          ))
        }
        <Pagination page={safePage} totalPages={totalPages} onPageChange={setPage} totalItems={sortedFiltered.length} perPage={PER_PAGE} />
      </div>

      {/* Modal Zoom Foto */}
      {selectedPhoto && (
        <div 
          onClick={() => setSelectedPhoto(null)}
          style={{ 
            position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.85)', 
            display: 'flex', alignItems: 'center', justifyContent: 'center', 
            zIndex: 9999, padding: 20, backdropFilter: 'blur(5px)'
          }}
        >
          <div style={{ position: 'relative', maxWidth: '100%', maxHeight: '100%' }}>
            <img 
              src={resolveImageUrl(selectedPhoto)} 
              style={{ maxWidth: '100%', maxHeight: '90vh', borderRadius: 16, boxShadow: '0 20px 50px rgba(0,0,0,0.5)' }} 
              alt="Zoom" 
            />
            <div style={{ position: 'absolute', top: -40, right: 0, color: '#fff', fontWeight: 800, cursor: 'pointer', fontSize: 16 }}>Tutup [×]</div>
          </div>
        </div>
      )}
    </div>
  );
}

