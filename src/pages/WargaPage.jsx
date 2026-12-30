import { tampilDataWarga } from '../lib/fiturKomunitas';
import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import useAppStore from '../store/appStore';
import { useShallow } from 'zustand/react/shallow';
import useAuthStore from '../store/authStore';
import { getEffectiveDawis, getUserEffectiveDawis, uid } from '../utils';
import { cacheMemberships, isApprovedActiveMembership, isRevokedMembership, membershipCache, updateCachedMembershipByAccountTenant } from '../lib/accountMembership';
import useAdminMode from '../lib/useAdminMode';
import { cocokCari, jabatanOf, labelKeluarga, lencanaOf, namaKoordinator, nomorWa, rolesOf, statusWarga, urutKelola } from '../lib/daftarWarga';
import ConfirmActionModal from '../components/ConfirmActionModal';
import ImportExportWarga from '../components/ImportExportWarga';
import { AvatarWarga, FotoPenuh, KotakCari, PilihKoordinator, TagWarga } from '../components/DaftarWargaParts';
import { kontakWarga, tanpaAplikasi } from '../lib/wargaTanpaAplikasi';
import './DaftarWarga.css';
import KembaliTutup from '../components/KembaliTutup';

const PER_LOAD = 30;
const TANPA_KOOR = '__tanpa__';
const STATUS = [['aktif', 'Aktif'], ['pending', 'Persetujuan'], ['non_aktif', 'Non-aktif'], ['semua', 'Semua']];

// Warga yang sudah disetujui tetapi keanggotaannya belum aktif diperbaiki otomatis.
// Semua keanggotaan komunitas diambil sekaligus, bukan satu permintaan per warga.
async function perbaikiKeanggotaan(rows, tenantId, tautkanAkun) {
  const { db, membershipsDb, wargaDb } = await import('../lib/supabase');
  const semua = await db.selectAll('memberships', { tenant_id: tenantId, orderBy: { column: 'id', ascending: true } });
  const byAkun = new Map(semua.map(m => [m.account_id, m]));
  const byWarga = new Map();
  semua.forEach(m => { if (m.warga_id) byWarga.set(m.warga_id, [...(byWarga.get(m.warga_id) || []), m]); });

  for (const w of rows) {
    let membership = w.account_id ? byAkun.get(w.account_id) : null;
    if (!membership) {
      const cocok = byWarga.get(w.id) || [];
      if (cocok.length > 1) continue; // ganda: jangan menebak
      membership = cocok[0];
    }
    const accountId = w.account_id || membership?.account_id;
    if (!membership || !accountId || isApprovedActiveMembership(membership)) continue;
    if (isRevokedMembership(membership)) continue; // dicabut admin: hanya admin yang mengaktifkan lagi
    try {
      const updated = await membershipsDb.updateStatusByAccountTenant(accountId, tenantId, { status: 'approved', aktif: true });
      if (updated) cacheMemberships([updated]);
      if (!w.account_id) {
        await wargaDb.update(w.id, { account_id: accountId });
        tautkanAkun(w.id, accountId);
      }
    } catch (err) {
      console.warn('[Warga] Approved membership repair skipped:', err);
    }
  }
}

// Simpan persetujuan/penolakan ke server. Melempar error bila gagal.
async function simpanStatusWarga(warga, status, aktif, tenantId) {
  const { isSupabaseConfigured, membershipsDb, wargaDb, supabase } = await import('../lib/supabase');
  const online = isSupabaseConfigured();
  const now = new Date().toISOString();
  let accountId = warga.account_id;
  let existing = accountId
    ? membershipCache.findByAccountAndTenant(accountId, tenantId)
    : membershipCache.getAll().find(item => item.tenant_id === tenantId && item.warga_id === warga.id);
  if (!accountId) accountId = existing?.account_id;

  if (online && !accountId) {
    const { data, error } = await supabase.from('memberships').select('*')
      .eq('tenant_id', tenantId).eq('warga_id', warga.id).maybeSingle();
    if (error) throw error;
    if (data) {
      existing = data;
      accountId = data.account_id;
    }
  }

  if (!accountId) {
    console.warn('[Warga] Approval membership skipped: account_id not found for warga', warga.id);
    if (online) await wargaDb.update(warga.id, { status, aktif });
    return null;
  }

  const membership = {
    ...(existing || {}),
    id: existing?.id || `mem_${uid()}`,
    account_id: accountId,
    tenant_id: tenantId,
    warga_id: existing?.warga_id || warga.id,
    roles: existing?.roles || warga.roles || [warga.role || 'warga'],
    status,
    aktif,
    joined_at: existing?.joined_at || warga.created_at || now,
    created_at: existing?.created_at || warga.created_at || now,
    updated_at: now,
  };
  let saved = membership;
  if (online) {
    saved = await membershipsDb.updateStatusByAccountTenant(accountId, tenantId, { status, aktif })
      || await membershipsDb.upsert(membership) || membership;
    await wargaDb.update(warga.id, { status, aktif, account_id: accountId });
  }
  cacheMemberships([saved]);
  updateCachedMembershipByAccountTenant(accountId, tenantId, { status, aktif });
  return accountId;
}

const IconWa = () => (
  <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M4 20l1.3-3.9A8 8 0 1 1 8.2 19z" /><path d="M9 9.5c0 3 2.5 5.5 5.5 5.5l1-1.5-2-1-1 .8a5 5 0 0 1-1.8-1.8l.8-1-1-2z" />
  </svg>
);

export default function WargaPage() {
  const { wargaList, setWargaListLocal, setModal, setToast, settings, familyGroups, activeCommunityId } = useAppStore(useShallow(s => ({
    wargaList: s.wargaList, setWargaListLocal: s.setWargaListLocal, setModal: s.setModal, setToast: s.setToast,
    settings: s.settings, familyGroups: s.familyGroups, activeCommunityId: s.activeCommunityId,
  })));
  const { user, roles } = useAuthStore();
  const userRoles = roles || [user?.role || 'warga'];
  const isAdmin = useAdminMode(userRoles);
  // Batas "hanya kelompok sendiri" berlaku di mode koordinator, bukan saat Mode Admin.
  const hanyaKelompok = !isAdmin && userRoles.includes('koordinator');
  const kelompokSaya = getUserEffectiveDawis(user, wargaList, familyGroups, activeCommunityId);
  const pakaiKoor = settings?.gunakan_koordinator !== false;
  const sebutan = settings?.sebutan_anggota || 'Warga';

  const [status, setStatus] = useState('aktif');
  const [koor, setKoor] = useState('');
  const [jabatan, setJabatan] = useState('');
  const [search, setSearch] = useState('');
  const [limit, setLimit] = useState(PER_LOAD);
  const [terbuka, setTerbuka] = useState(null);
  const [foto, setFoto] = useState(null);
  const [menu, setMenu] = useState(false);
  const [panel, setPanel] = useState(() => (new URLSearchParams(window.location.search).get('impor') === '1' ? 'import' : null)); // 'import' | 'panduan'
  const [tolak, setTolak] = useState(null);
  const [busyId, setBusyId] = useState(null);

  const ubah = (setter) => (v) => { setter(v); setLimit(PER_LOAD); setTerbuka(null); };

  useEffect(() => {
    if (!isAdmin || !activeCommunityId) return undefined;
    let cancelled = false;
    (async () => {
      try {
        const { isSupabaseConfigured, wargaDb } = await import('../lib/supabase');
        if (!isSupabaseConfigured()) return;
        const cloudWarga = await wargaDb.getByTenant(activeCommunityId);
        if (cancelled || !Array.isArray(cloudWarga) || cloudWarga.length === 0) return;

        const cloudIds = new Set(cloudWarga.map(w => w.id));
        const localOnlyRows = (useAppStore.getState().wargaList || [])
          .filter(w => w?.id && !cloudIds.has(w.id) && (!w.tenant_id || w.tenant_id === activeCommunityId));
        // Data dari server cukup ditampilkan, tidak dikirim balik.
        setWargaListLocal([...cloudWarga, ...localOnlyRows]);
        // Baris yang hanya ada di HP admin (simpan sebelumnya gagal) dikirim ulang.
        if (localOnlyRows.length) {
          const { sync } = await import('../lib/supabaseSync');
          sync.warga(localOnlyRows, activeCommunityId);
        }

        const disetujui = cloudWarga.filter(w => w?.id && w.aktif !== false && !['pending_join', 'pending', 'rejected', 'ditolak'].includes(w.status));
        await perbaikiKeanggotaan(disetujui, activeCommunityId, (id, accountId) => {
          if (useAppStore.getState().activeCommunityId !== activeCommunityId) return;
          setWargaListLocal(cur => cur.map(w => (w.id === id ? { ...w, account_id: accountId } : w)));
        });
      } catch (err) {
        console.warn('[Warga] Cloud warga refresh skipped:', err);
      }
    })();
    return () => { cancelled = true; };
  }, [activeCommunityId, isAdmin, setWargaListLocal]);

  const dasar = useMemo(() => (wargaList || [])
    // Penabung lama ("Penabung saja") ikut tampil supaya datanya tetap bisa dibuka admin.
    .filter(w => w && (w.roles || ['warga']).some(r => r === 'warga' || r === 'penabung'))
    .map(w => ({ w, status: statusWarga(w), koor: getEffectiveDawis(w, familyGroups, wargaList) }))
    .filter(x => !hanyaKelompok || x.koor === kelompokSaya), [wargaList, familyGroups, hanyaKelompok, kelompokSaya]);

  const opsiKoor = useMemo(() => {
    const ids = [...new Set(dasar.map(x => x.koor))];
    const list = ids.filter(Boolean).map(id => ({ id, label: namaKoordinator(id, settings) }))
      .sort((a, b) => a.label.localeCompare(b.label, 'id', { numeric: true }));
    return ids.includes('') && list.length ? [...list, { id: TANPA_KOOR, label: 'Tanpa koordinator' }] : list;
  }, [dasar, settings]);
  const opsiJabatan = useMemo(() => [
    ...[...new Set(dasar.flatMap(x => rolesOf(x.w)))].filter(r => r && r !== 'warga').map(r => ({ id: `role:${r}`, label: jabatanOf(r).label })),
    ...[...new Map(dasar.flatMap(x => lencanaOf(x.w, settings)).map(l => [l.id, l])).values()].map(l => ({ id: `badge:${l.id}`, label: l.label })),
  ], [dasar, settings]);

  // Jumlah di tiap status ikut pencarian dan saringan yang sedang dipakai.
  const cocok = useMemo(() => dasar.filter(x =>
    (!koor || x.koor === (koor === TANPA_KOOR ? '' : koor))
    && (!jabatan || rolesOf(x.w).some(r => `role:${r}` === jabatan) || lencanaOf(x.w, settings).some(l => `badge:${l.id}` === jabatan))
    && cocokCari(x.w, search, { denganKontak: true })), [dasar, koor, jabatan, search, settings]);
  const jumlah = (s) => (s === 'semua' ? cocok.length : cocok.filter(x => x.status === s).length);
  const tampil = useMemo(() => {
    const koorOf = new Map(cocok.map(x => [x.w.id, x.koor]));
    return urutKelola(cocok.filter(x => status === 'semua' || x.status === status).map(x => x.w), settings)
      .map(w => ({ w, koor: koorOf.get(w.id) }));
  }, [cocok, status, settings]);

  const putuskan = async (w, statusBaru, aktif) => {
    if (busyId) return;
    setBusyId(w.id);
    setTolak(null);
    try {
      const accountId = await simpanStatusWarga(w, statusBaru, aktif, activeCommunityId);
      if (useAppStore.getState().activeCommunityId === activeCommunityId) {
        setWargaListLocal(prev => prev.map(item => (item.id === w.id ? { ...item, status: statusBaru, aktif, ...(accountId ? { account_id: accountId } : {}) } : item)));
      }
      setToast(aktif ? `${w.nama} disetujui.` : `${w.nama} ditolak.`, 'success');
    } catch (err) {
      console.warn('[Warga] Status belum tersimpan:', err);
      setToast(`Belum tersimpan untuk ${w.nama}. Periksa koneksi, lalu coba lagi.`, 'error');
    } finally {
      setBusyId(null);
    }
  };

  const adaSaringan = !!(search.trim() || koor || jabatan);

  return (
    <div className="dw">
      <header className="dw-head dw-head-warga">
        <div>
          <h1>{sebutan}</h1>
          {hanyaKelompok && <p>Kelompok {kelompokSaya ? namaKoordinator(kelompokSaya, settings) : 'Anda'}</p>}
        </div>
        {isAdmin && (
          <>
            <Link to="/invite" className="dw-btn ghost dw-undang" aria-label="Undang lewat link">
              <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="9" cy="8" r="4" /><path d="M2 21a7 7 0 0 1 14 0" /><path d="M19 8v6M16 11h6" /></svg>
              <span>Undang</span>
            </Link>
            <button type="button" className="dw-btn main" onClick={() => setModal({ type: 'warga_form', data: null })}>+ Tambah</button>
            <div className="dw-menu-wrap">
              <button type="button" className="dw-btn ghost icon" aria-label="Menu lainnya" aria-expanded={menu} onClick={() => setMenu(!menu)}>
                <svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor" aria-hidden="true"><circle cx="12" cy="5" r="2" /><circle cx="12" cy="12" r="2" /><circle cx="12" cy="19" r="2" /></svg>
              </button>
              {menu && (
                <>
                  <KembaliTutup onTutup={() => setMenu(false)} />
                  <button type="button" className="dw-menu-bg" aria-label="Tutup menu" tabIndex={-1} onClick={() => setMenu(false)} />
                  <div className="dw-menu">
                    <button type="button" onClick={() => { setPanel('import'); setMenu(false); }}>Import / Export</button>
                    <button type="button" onClick={() => { setPanel('panduan'); setMenu(false); }}>Panduan</button>
                  </div>
                </>
              )}
            </div>
          </>
        )}
      </header>

      {isAdmin && tampilDataWarga(settings, true) && <Link to="/data-warga" className="dw-btn ghost">Data Warga: KK, umur, dan statistik ›</Link>}
      {isAdmin && panel === 'import' && <ImportExportWarga onClose={() => setPanel(null)} />}
      {isAdmin && panel === 'panduan' && (
        <section className="dw-panel">
          <div className="dw-panel-head">
            <h2>Panduan</h2>
            <button type="button" className="dw-link" onClick={() => setPanel(null)}>Tutup</button>
          </div>
          <p><b>Undang</b> mengirim link supaya warga mendaftar sendiri, lalu Anda setujui. <b>Tambah</b> untuk mengisi datanya sendiri.</p>
          <p style={{ marginTop: 6 }}>Ketuk nama untuk membuka pilihannya. <b>Iuran</b> mengatur iuran, <b>Edit</b> mengubah data, dan <b>Kelola</b> untuk pengaturan lain seperti keluarga.</p>
        </section>
      )}

      <KotakCari value={search} onChange={ubah(setSearch)} placeholder="Cari nama atau no HP" />

      <div className="dw-chips" role="group" aria-label="Status">
        {STATUS.map(([id, label]) => (
          <button key={id} type="button" className="dw-chip" aria-pressed={status === id} onClick={() => ubah(setStatus)(id)}>
            {label} <b className={id === 'pending' && jumlah(id) > 0 ? 'alert' : undefined}>{jumlah(id)}</b>
          </button>
        ))}
      </div>

      {((pakaiKoor && !hanyaKelompok && opsiKoor.length > 1) || opsiJabatan.length > 0) && (
        <div className="dw-selects">
          {pakaiKoor && !hanyaKelompok && opsiKoor.length > 1 && <PilihKoordinator value={koor} onChange={ubah(setKoor)} options={opsiKoor} />}
          {opsiJabatan.length > 0 && (
            <select value={jabatan} aria-label="Saring jabatan" onChange={e => ubah(setJabatan)(e.target.value)}>
              <option value="">Semua jabatan</option>
              {opsiJabatan.map(o => <option key={o.id} value={o.id}>{o.label}</option>)}
            </select>
          )}
        </div>
      )}

      {tampil.length === 0 ? (
        <div className="dw-empty">
          <strong>{adaSaringan ? 'Tidak ditemukan' : status === 'pending' ? 'Tidak ada yang menunggu' : 'Belum ada data'}</strong>
          {adaSaringan && (
            <button type="button" className="dw-link" onClick={() => { setSearch(''); setKoor(''); setJabatan(''); setLimit(PER_LOAD); }}>Hapus pencarian dan saringan</button>
          )}
        </div>
      ) : (
        <ul className="dw-list">
          {tampil.slice(0, limit).map(({ w, koor: k }) => {
            const pending = w.status === 'pending_join';
            const buka = terbuka === w.id;
            const wa = nomorWa(w);
            const isi = (
              <>
                <span className="dw-name">{w.nama}</span>
                <span className="dw-sub">{[pakaiKoor && k ? namaKoordinator(k, settings) : '', kontakWarga(w)].filter(Boolean).join(' · ')}</span>
                {w.alamat && <span className="dw-sub">{w.alamat}</span>}
                <TagWarga
                  roles={rolesOf(w).filter(r => r !== 'warga')}
                  lencana={lencanaOf(w, settings)}
                  keluarga={labelKeluarga(w, familyGroups, wargaList)}
                  status={pending ? 'Menunggu persetujuan' : ['rejected', 'ditolak'].includes(w.status) ? 'Ditolak' : w.aktif === false ? 'Non-aktif' : ''}
                />
              </>
            );
            return (
              <li key={w.id}>
                <div className={`dw-row${w.aktif === false && !pending ? ' off' : ''}`}>
                  <AvatarWarga warga={w} onZoom={setFoto} />
                  {isAdmin ? (
                    <>
                      <button type="button" className="dw-main" aria-expanded={buka} onClick={() => setTerbuka(buka ? null : w.id)}>{isi}</button>
                      <svg className="dw-caret" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6" /></svg>
                    </>
                  ) : <div className="dw-main">{isi}</div>}
                  {wa && <a className="dw-wa" href={`https://wa.me/${wa}`} target="_blank" rel="noopener noreferrer" aria-label={`WhatsApp ${w.nama}`}><IconWa /></a>}
                </div>
                {isAdmin && pending && (
                  <div className="dw-row-actions">
                    <button type="button" className="dw-btn no" disabled={!!busyId} onClick={() => setTolak(w)}>Tolak</button>
                    <button type="button" className="dw-btn ok" disabled={!!busyId} onClick={() => putuskan(w, 'approved', true)}>{busyId === w.id ? 'Menyimpan…' : 'Setujui'}</button>
                  </div>
                )}
                {isAdmin && buka && (tanpaAplikasi(w)
                  ? <p className="dw-user">Tidak memakai aplikasi</p>
                  : w.hp && w.hp2 && <p className="dw-user">Username: {w.hp}</p>)}
                {isAdmin && buka && (
                  <div className="dw-row-actions">
                    {!pending && <button type="button" className="dw-btn" onClick={() => setModal({ type: 'iuran_warga', data: w })}>Iuran</button>}
                    <button type="button" className="dw-btn ghost" onClick={() => setModal({ type: 'warga_form', data: w })}>Edit</button>
                    <button type="button" className="dw-btn ghost" onClick={() => setModal({ type: 'warga_detail', data: w })}>Kelola</button>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}

      {tampil.length > limit && (
        <button type="button" className="dw-btn ghost" onClick={() => setLimit(limit + PER_LOAD)}>Muat lebih banyak ({tampil.length - limit} lagi)</button>
      )}

      <ConfirmActionModal
        open={!!tolak}
        title={`Tolak ${tolak?.nama || ''}?`}
        message="Pendaftarannya ditolak dan orang ini tidak bisa masuk ke komunitas."
        confirmLabel="Ya, tolak"
        cancelLabel="Batal"
        onCancel={() => setTolak(null)}
        onConfirm={() => putuskan(tolak, 'rejected', false)}
      />
      <FotoPenuh foto={foto} onClose={() => setFoto(null)} />
    </div>
  );
}
