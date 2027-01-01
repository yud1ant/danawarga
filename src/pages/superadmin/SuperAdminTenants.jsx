import { useCallback, useEffect, useMemo, useState } from 'react';
import { readSuperadminSession, superadminNonaktif, superadminSapa } from '../../lib/passwordAuth';
import { SARINGAN, baruDaftar, bisaDipilih, gabungStatus, ikutPilihSemua, masihDipakai } from '../../lib/komunitasDitutup';
import { fmtDate } from '../../utils';
import { bacaKota } from '../../lib/kotaIndonesia';
import useSuperadminOverview, { fmtNumber, fmtRelative } from './useSuperadminOverview';
import ResetAdminPasswordModal from './ResetAdminPasswordModal';
import NonaktifkanModal from './NonaktifkanModal';
import KontakPendaftar from './KontakPendaftar';

const SORTS = {
  terbaru: { label: 'Terbaru daftar', fn: (a, b) => Date.parse(b.created_at || 0) - Date.parse(a.created_at || 0) },
  aktif: { label: 'Aktivitas terakhir', fn: (a, b) => Date.parse(b.txn_terakhir || 0) - Date.parse(a.txn_terakhir || 0) },
  warga: { label: 'Jumlah warga', fn: (a, b) => (b.warga_total || 0) - (a.warga_total || 0) },
  nama: { label: 'Nama (A-Z)', fn: (a, b) => String(a.nama).localeCompare(String(b.nama), 'id') },
};

const tombol = (warna) => ({
  minHeight: 44, background: `rgba(${warna},.15)`, color: `rgb(${warna})`, border: `1px solid rgba(${warna},.4)`,
  borderRadius: 8, padding: '8px 12px', fontSize: 12, fontWeight: 700, cursor: 'pointer',
});
const KUNING = '251,191,36', MERAH = '248,113,113', HIJAU = '52,211,153', ABU = '203,213,225';

export default function SuperAdminTenants() {
  const { data, loading, error, reload } = useSuperadminOverview();
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState('terbaru');
  const [resetTenant, setResetTenant] = useState(null);
  const [saringan, setSaringan] = useState('semua');
  const [dipilih, setDipilih] = useState([]);
  const [proses, setProses] = useState(null); // { nonaktif, tenants }
  const [status, setStatus] = useState(null); // daftar nonaktif dari server (SQL 52)
  const [sapa, setSapa] = useState(null); // nomor WA pendaftar (SQL 71)
  const [pesan, setPesan] = useState('');
  const [kini, setKini] = useState(() => Date.now());

  const muatStatus = useCallback(() => superadminNonaktif(readSuperadminSession()?.token || ''), []);
  const muatSapa = useCallback(() => superadminSapa(readSuperadminSession()?.token || ''), []);
  useEffect(() => {
    let batal = false;
    muatStatus().then(hasil => { if (!batal) setStatus(hasil); });
    muatSapa().then(hasil => { if (!batal) setSapa(hasil); });
    return () => { batal = true; };
  }, [muatStatus, muatSapa]);
  const siap = status?.ok === true;

  const muatUlang = () => {
    setKini(Date.now());
    setPesan('');
    reload();
    muatStatus().then(setStatus);
    muatSapa().then(setSapa);
  };
  // Mengembalikan pesan galat, atau '' bila tersimpan.
  const ubahKontak = async (id, aksi, jawaban) => {
    const hasil = await superadminSapa(readSuperadminSession()?.token || '', id, aksi, jawaban);
    if (hasil?.ok !== true) return hasil?.error || 'Belum tersimpan. Coba lagi.';
    setSapa(hasil);
    return '';
  };

  const tenants = useMemo(() => gabungStatus(data?.tenants, status).map(t => ({ ...t, lokasi: bacaKota(t.kota), kontak: sapa?.kontak?.[t.id] || null })), [data, status, sapa]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = tenants.filter(t => SARINGAN[saringan].cocok(t, kini)).filter(t => !q || [t.nama, t.admin_nama, t.admin_username, t.admin_no_hp, t.kontak?.wa, t.id, t.lokasi.kota, t.lokasi.provinsi]
      .some(v => String(v || '').toLowerCase().includes(q)));
    return [...list].sort(SORTS[sort].fn);
  }, [tenants, saringan, kini, search, sort]);

  const terpilih = tenants.filter(t => dipilih.includes(t.id) && bisaDipilih(t));
  const calonSemua = filtered.filter(t => ikutPilihSemua(t, kini));
  const dilewati = filtered.filter(t => bisaDipilih(t) && !ikutPilihSemua(t, kini)).length;
  const centang = (id) => setDipilih(d => (d.includes(id) ? d.filter(x => x !== id) : [...d, id]));

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', gap: 12, flexWrap: 'wrap' }}>
        <div>
          <h1 style={{ fontSize: 24, fontWeight: 800, color: '#f8fafc', margin: 0 }}>Manajemen Komunitas</h1>
          <p style={{ fontSize: 13, color: '#94a3b8', marginTop: 4 }}>
            {data ? `${fmtNumber(data.tenants.length)} komunitas terdaftar di DANAWARGA.` : 'Daftar semua komunitas yang menggunakan DANAWARGA.'}
          </p>
        </div>
        <button onClick={muatUlang} disabled={loading} style={{ background: 'rgba(255,255,255,.08)', color: '#e2e8f0', border: '1px solid rgba(255,255,255,.1)', borderRadius: 8, padding: '8px 12px', fontSize: 12, fontWeight: 600, cursor: loading ? 'wait' : 'pointer' }}>
          {loading ? 'Memuat...' : '↻ Muat ulang'}
        </button>
      </div>

      {error && (
        <div style={{ background: '#7f1d1d', border: '1px solid #dc2626', borderRadius: 8, padding: '10px 12px', fontSize: 13, color: '#fca5a5' }}>{error}</div>
      )}

      <div style={{ background: 'rgba(59,130,246,.1)', border: '1px solid rgba(59,130,246,.3)', borderRadius: 8, padding: '10px 12px', fontSize: 12, color: '#bfdbfe' }}>
        Reset password di sini khusus akun admin komunitas. Password warga tetap direset oleh admin komunitas masing-masing.
        Komunitas yang dinonaktifkan tidak bisa dibuka lagi oleh anggotanya. Datanya tidak dihapus dan bisa diaktifkan lagi kapan saja.
      </div>

      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
        <input
          type="text"
          placeholder="Cari komunitas, kota, provinsi, admin, atau no HP..."
          value={search}
          onChange={e => setSearch(e.target.value)}
          style={{ flex: '1 1 240px', padding: '10px 14px', borderRadius: 8, background: '#1e293b', border: '1px solid rgba(255,255,255,.1)', color: '#f8fafc', outline: 'none' }}
        />
        <select
          value={sort}
          onChange={e => setSort(e.target.value)}
          style={{ flex: '0 1 200px', padding: '10px 12px', borderRadius: 8, background: '#1e293b', border: '1px solid rgba(255,255,255,.1)', color: '#f8fafc' }}
        >
          {Object.entries(SORTS).map(([key, s]) => <option key={key} value={key}>Urut: {s.label}</option>)}
        </select>
      </div>

      {status && !siap && (
        <div role="alert" style={{ background: 'rgba(251,191,36,.12)', border: '1px solid rgba(251,191,36,.4)', borderRadius: 8, padding: '10px 12px', fontSize: 13, color: '#fde68a' }}>
          {status.missingRpc ? 'Fitur nonaktifkan komunitas belum siap: jalankan SQL 52 di Supabase dulu.' : `Status nonaktif belum termuat. ${status.error || ''}`}
        </div>
      )}
      {sapa && sapa.ok !== true && (
        <div role="alert" style={{ background: 'rgba(251,191,36,.12)', border: '1px solid rgba(251,191,36,.4)', borderRadius: 8, padding: '10px 12px', fontSize: 13, color: '#fde68a' }}>
          {sapa.missingRpc ? 'Nomor WA pendaftar belum siap: jalankan SQL 71 di Supabase dulu.' : `Nomor WA pendaftar belum termuat. ${sapa.error || ''}`}
        </div>
      )}
      {pesan && <div role="status" style={{ background: 'rgba(16,185,129,.12)', border: '1px solid rgba(16,185,129,.4)', borderRadius: 8, padding: '10px 12px', fontSize: 13, color: '#6ee7b7' }}>{pesan}</div>}

      {siap && data && (
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {Object.entries(SARINGAN).map(([key, s]) => (
            <button key={key} type="button" aria-pressed={saringan === key} onClick={() => setSaringan(key)}
              style={{ ...tombol(ABU), ...(saringan === key ? { background: '#dc2626', color: '#fff', borderColor: '#dc2626' } : {}) }}>
              {s.label} {fmtNumber(tenants.filter(t => s.cocok(t, kini)).length)}
            </button>
          ))}
        </div>
      )}

      {siap && data && saringan !== 'nonaktif' && (
        <div style={{ position: 'sticky', top: 60, zIndex: 5, background: '#0f172a', border: '1px solid rgba(255,255,255,.15)', borderRadius: 10, padding: 10, display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
          {terpilih.length === 0 ? (
            <button type="button" disabled={!calonSemua.length} onClick={() => setDipilih(calonSemua.map(t => t.id))} style={{ ...tombol(ABU), opacity: calonSemua.length ? 1 : .5 }}>
              Pilih semua yang tampil ({fmtNumber(calonSemua.length)})
            </button>
          ) : (
            <>
              <button type="button" onClick={() => setProses({ nonaktif: true, tenants: terpilih })} style={{ ...tombol(MERAH), background: '#dc2626', color: '#fff' }}>
                Nonaktifkan {fmtNumber(terpilih.length)} komunitas
              </button>
              <button type="button" onClick={() => setDipilih([])} style={tombol(ABU)}>Batal pilih</button>
            </>
          )}
          {terpilih.length === 0 && dilewati > 0 && (
            <span style={{ flex: '1 1 200px', fontSize: 12, color: '#94a3b8', lineHeight: 1.45 }}>
              {fmtNumber(dilewati)} tidak ikut karena baru daftar atau masih bertransaksi dalam 30 hari. Centang sendiri bila perlu.
            </span>
          )}
        </div>
      )}

      <div style={{ background: '#1e293b', border: '1px solid rgba(255,255,255,.1)', borderRadius: 12, overflow: 'hidden' }}>
        {loading && !data && <div style={{ padding: 24, textAlign: 'center', color: '#94a3b8' }}>Memuat data komunitas...</div>}
        {data && filtered.length === 0 && <div style={{ padding: 24, textAlign: 'center', color: '#94a3b8' }}>Tidak ada komunitas yang cocok.</div>}
        {filtered.map(t => {
          const active = t.status === 'active' && !t.nonaktif;
          const pilih = dipilih.includes(t.id);
          return (
            <div key={t.id} style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', padding: 16, borderBottom: '1px solid rgba(255,255,255,.05)', gap: 12 }}>
              <div style={{ flex: '1 1 240px', minWidth: 0 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  <div style={{ fontSize: 15, fontWeight: 700, color: '#f8fafc' }}>{t.nama}</div>
                  <span style={{ display: 'inline-block', padding: '2px 6px', borderRadius: 6, fontSize: 9, fontWeight: 700, background: active ? 'rgba(16, 185, 129, 0.2)' : 'rgba(239, 68, 68, 0.2)', color: active ? '#34d399' : '#f87171', textTransform: 'uppercase' }}>
                    {t.nonaktif ? 'Nonaktif' : t.status}
                  </span>
                  {t.jenis && <span style={{ fontSize: 10, color: '#64748b' }}>{t.jenis}</span>}
                  {t.dilindungi && <span style={{ fontSize: 10, fontWeight: 700, color: '#93c5fd' }}>Dilindungi</span>}
                  {siap && baruDaftar(t, kini) && <span style={{ fontSize: 10, fontWeight: 700, color: '#fbbf24' }}>Baru daftar</span>}
                </div>
                <div style={{ fontSize: 12, color: '#94a3b8', marginTop: 4 }}>
                  Admin: <span style={{ color: '#cbd5e1' }}>{t.admin_nama || '-'}</span>
                  {t.admin_username ? ` · @${t.admin_username}` : ''}
                  {t.admin_no_hp ? ` · ${t.admin_no_hp}` : ''}
                </div>
                {'kota' in t && (
                  <div style={{ fontSize: 12, color: t.lokasi.kota ? '#cbd5e1' : '#94a3b8', marginTop: 2 }}>
                    {t.lokasi.kota ? `📍 ${[t.lokasi.kota, t.lokasi.provinsi].filter(Boolean).join(', ')}` : 'Kota belum diisi'}
                  </div>
                )}
                <div style={{ fontSize: 11, color: '#64748b', marginTop: 2 }}>
                  Terdaftar: {t.created_at ? fmtDate(t.created_at) : '-'} · Kode: {t.id}
                </div>
                {t.nonaktif && (
                  <div style={{ fontSize: 12, color: '#fca5a5', marginTop: 4 }}>
                    Dinonaktifkan {fmtDate(t.nonaktif.sejak)}{t.nonaktif.alasan ? ` · ${t.nonaktif.alasan}` : ''}
                  </div>
                )}
                {t.kontak && <KontakPendaftar tenant={t} onUbah={ubahKontak} />}
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center', marginTop: 8 }}>
                  <button type="button" onClick={() => setResetTenant(t)} style={tombol(KUNING)}>
                    🔑 Reset password admin
                  </button>
                  {siap && t.nonaktif && (
                    <button type="button" onClick={() => setProses({ nonaktif: false, tenants: [t] })} style={tombol(HIJAU)}>Aktifkan lagi</button>
                  )}
                  {siap && bisaDipilih(t) && (
                    <label style={{ ...tombol(pilih ? MERAH : ABU), display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                      <input type="checkbox" checked={pilih} onChange={() => centang(t.id)} aria-label={`Pilih ${t.nama}`} style={{ width: 18, height: 18, accentColor: '#dc2626' }} />
                      {pilih ? 'Dipilih' : 'Pilih'}
                    </label>
                  )}
                </div>
              </div>

              <div style={{ display: 'flex', gap: 16, flexShrink: 0, textAlign: 'right' }}>
                <div>
                  <div style={{ fontSize: 16, fontWeight: 800, color: '#f8fafc' }}>{fmtNumber(t.warga_aktif)}</div>
                  <div style={{ fontSize: 10, color: '#64748b' }}>warga aktif</div>
                </div>
                <div>
                  <div style={{ fontSize: 16, fontWeight: 800, color: '#f8fafc' }}>{fmtNumber(t.txn_total)}</div>
                  <div style={{ fontSize: 10, color: '#64748b' }}>transaksi</div>
                </div>
                <div>
                  <div style={{ fontSize: 12, fontWeight: 700, color: t.txn_30_hari > 0 ? '#34d399' : '#94a3b8', marginTop: 3 }}>{fmtRelative(t.txn_terakhir)}</div>
                  <div style={{ fontSize: 10, color: '#64748b' }}>aktivitas terakhir</div>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {proses && (
        <NonaktifkanModal
          nonaktif={proses.nonaktif}
          tenants={proses.tenants}
          masihDipakai={t => masihDipakai(t, kini)}
          onClose={() => setProses(null)}
          onSelesai={hasil => {
            setStatus(hasil);
            setDipilih([]);
            setProses(null);
            setPesan(`${fmtNumber(hasil.diubah)} komunitas ${proses.nonaktif ? 'dinonaktifkan' : 'diaktifkan lagi'}.`);
          }}
        />
      )}
      {resetTenant && <ResetAdminPasswordModal tenant={resetTenant} onClose={() => setResetTenant(null)} />}
    </div>
  );
}
