// Menyetujui orang yang mendaftar lewat link: anggota baru, permintaan ikut arisan (SQL 69), atau keduanya sekaligus.
// Selama ada nama yang belum punya akun, selalu ditanya dulu: nama panggilan tidak bisa dikenali dari kemiripan tulisan.
import { useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import useAppStore from '../store/appStore';
import { updateCachedMembershipByAccountTenant } from '../lib/accountMembership';
import { putusMinat, sambungWarga } from '../lib/gabungArisan';
import { pesanPenuh } from '../lib/arisanView';
import { namaMirip } from '../lib/namaPeserta';
import { simpanStatusWarga } from '../lib/simpanStatusWarga';
import useMinatArisan from '../lib/useMinatArisan';
import { tanpaAplikasi } from '../lib/wargaTanpaAplikasi';
import ConfirmActionModal from './ConfirmActionModal';
import KabariDisetujui from './KabariDisetujui';
import '../pages/DaftarWarga.css';

// orang: { id, nama, pending, akun }. minat: daftar arisan yang ingin diikutinya.
export function AksiGabung({ orang, minat = [], siap = false, onSelesai }) {
  const { tenantId, wargaList, setWargaListLocal, patchArisan, setToast } = useAppStore(useShallow(s => ({
    tenantId: s.activeCommunityId, wargaList: s.wargaList, setWargaListLocal: s.setWargaListLocal, patchArisan: s.patchArisanFromServer, setToast: s.setToast,
  })));
  const [tanya, setTanya] = useState(false);
  const [pilih, setPilih] = useState('');
  const [cari, setCari] = useState('');
  const [tolak, setTolak] = useState(false);
  const [sibuk, setSibuk] = useState(false);

  const bisaDisamakan = orang.pending && siap
    ? (wargaList || []).filter(w => w?.id !== orang.id && tanpaAplikasi(w) && w.aktif !== false && !w.is_sub_account).sort((a, b) => a.nama.localeCompare(b.nama, 'id-ID'))
    : [];
  const kandidat = namaMirip(orang.nama, bisaDisamakan).slice(0, 5);
  const namaArisan = minat.map(m => m.arisan).join(' dan ');

  const jalankan = async (setuju, lamaId = '') => {
    if (sibuk) return;
    setSibuk(true);
    setTolak(false);
    try {
      let nama = orang.nama;
      let diterima = null; // anggota baru yang perlu dikabari
      const masihDisini = () => useAppStore.getState().activeCommunityId === tenantId;
      if (lamaId) {
        const h = await sambungWarga(tenantId, orang.id, lamaId);
        if (!h.ok) { setToast(h.pesan, 'error'); return; }
        nama = h.warga.nama;
        diterima = h.warga;
        updateCachedMembershipByAccountTenant(h.warga.account_id, tenantId, { status: 'approved', aktif: true, warga_id: lamaId });
        if (masihDisini()) setWargaListLocal(p => p.filter(w => w.id !== orang.id).map(w => (w.id === lamaId ? { ...w, ...h.warga } : w)));
      } else if (orang.pending) {
        const w = (wargaList || []).find(x => x.id === orang.id) || { id: orang.id, nama: orang.nama, account_id: orang.akun, roles: ['warga'] };
        const status = setuju ? 'approved' : 'rejected';
        const akun = await simpanStatusWarga(w, status, setuju, tenantId);
        if (setuju) diterima = w;
        if (masihDisini()) setWargaListLocal(p => p.map(x => (x.id === orang.id ? { ...x, status, aktif: setuju, ...(akun ? { account_id: akun } : {}) } : x)));
      }
      let kabar = '';
      for (const m of minat) {
        // Arisan yang jumlahnya dikunci: anggotanya tetap disetujui, permintaan arisannya menunggu.
        const { settings, arisans } = useAppStore.getState();
        const penuh = setuju ? pesanPenuh(settings, (arisans || []).find(a => a.id === m.arisan_id), [lamaId || orang.id]) : '';
        if (penuh) { kabar = `${nama} belum masuk arisan. ${penuh}`; continue; }
        const h = await putusMinat(tenantId, m.arisan_id, m.akun, setuju);
        if (h.ok && setuju && masihDisini()) patchArisan(m.arisan_id, { participants: h.participants, updated_at: h.updated_at });
        // "hilang": nama lamanya memang sudah peserta, jadi permintaannya selesai.
        if (!h.ok && setuju && h.alasan !== 'hilang') kabar = h.alasan === 'dikocok' ? `${nama} disetujui. ${h.pesan}` : `${nama} belum masuk arisan. ${h.pesan}`;
      }
      setToast(kabar || (!setuju ? `${nama} ditolak.` : namaArisan ? `${nama} ikut arisan ${namaArisan}.` : `${nama} disetujui.`), kabar ? 'info' : 'success');
      setTanya(false);
      if (diterima && masihDisini()) {
        const { setModal, settings } = useAppStore.getState();
        setModal({ type: 'kabari_disetujui', content: <KabariDisetujui warga={diterima} komunitas={settings?.nama_komunitas} /> });
      }
    } catch (err) {
      console.warn('[Gabung] Belum tersimpan:', err);
      setToast(err?.hint === 'kunci_uang' ? err.message : `Belum tersimpan untuk ${orang.nama}. Periksa koneksi, lalu coba lagi.`, 'error');
    } finally {
      setSibuk(false);
      onSelesai?.();
    }
  };

  if (tanya) {
    const kata = cari.trim().toLowerCase();
    const urut = [...kandidat, ...bisaDisamakan.filter(w => !kandidat.includes(w))];
    const daftar = urut.filter(w => !kata || `${w.nama} ${w.alamat || ''}`.toLowerCase().includes(kata));
    const terpilih = bisaDisamakan.find(w => w.id === pilih);
    return (
      <div style={{ background: '#fffbeb', border: '1px solid #fde68a', borderRadius: 14, padding: 12, margin: '0 14px 14px' }}>
        <div style={{ fontSize: 15, fontWeight: 800, color: '#0f172a', overflowWrap: 'anywhere' }}>{orang.nama} sudah ada di daftar dengan nama lain?</div>
        <p style={{ fontSize: 13, lineHeight: 1.5, color: '#475569', margin: '2px 0 10px' }}>Misalnya nama panggilan. Kalau ada, pilih namanya supaya catatannya tersambung dan tidak dobel.</p>
        {urut.length > 6 && <input type="search" aria-label="Cari nama" placeholder="Cari nama atau alamat" value={cari} onChange={e => setCari(e.target.value)} style={{ marginBottom: 8 }} />}
        <div style={{ display: 'grid', gap: 8, maxHeight: 280, overflowY: 'auto' }}>
          {daftar.map(w => (
            <button key={w.id} type="button" className="dw-btn ghost" aria-pressed={pilih === w.id} disabled={sibuk} onClick={() => setPilih(pilih === w.id ? '' : w.id)}
              style={{ whiteSpace: 'normal', justifyContent: 'space-between', textAlign: 'left', padding: '8px 14px', ...(pilih === w.id ? { borderColor: '#15803d', background: '#f0fdf4' } : {}) }}>
              <span style={{ minWidth: 0, overflowWrap: 'anywhere' }}>{w.nama}{w.alamat && <span style={{ display: 'block', fontSize: 13, fontWeight: 400, color: '#64748b' }}>{w.alamat}</span>}</span>
              {pilih === w.id ? <span aria-hidden="true">✓</span> : kandidat.includes(w) && <span style={{ fontSize: 12, color: '#92400e' }}>Mirip</span>}
            </button>
          ))}
          {daftar.length === 0 && <p style={{ fontSize: 13, color: '#64748b' }}>Nama tidak ditemukan.</p>}
        </div>
        {terpilih
          ? <button type="button" className="dw-btn ok" style={{ width: '100%', marginTop: 10, whiteSpace: 'normal' }} disabled={sibuk} onClick={() => jalankan(true, terpilih.id)}>{sibuk ? 'Menyimpan…' : `Ya, ini ${terpilih.nama}`}</button>
          : <button type="button" className="dw-btn ok" style={{ width: '100%', marginTop: 10 }} disabled={sibuk} onClick={() => jalankan(true)}>{sibuk ? 'Menyimpan…' : 'Belum terdaftar'}</button>}
        <button type="button" className="dw-link" style={{ minHeight: 44, width: '100%' }} disabled={sibuk} onClick={() => setTanya(false)}>Batal</button>
      </div>
    );
  }

  return (
    <>
      <div className="dw-row-actions">
        <button type="button" className="dw-btn no" disabled={sibuk} onClick={() => setTolak(true)}>Tolak</button>
        <button type="button" className="dw-btn ok" disabled={sibuk} onClick={() => (bisaDisamakan.length ? (setCari(''), setPilih(''), setTanya(true)) : jalankan(true))}>{sibuk ? 'Menyimpan…' : 'Setujui'}</button>
      </div>
      <ConfirmActionModal
        open={tolak}
        title={`Tolak ${orang.nama}?`}
        message={orang.pending ? 'Pendaftarannya ditolak dan orang ini tidak bisa masuk.' : `Tidak ikut arisan ${namaArisan}. Orang ini tetap menjadi anggota.`}
        confirmLabel="Ya, tolak"
        cancelLabel="Batal"
        onCancel={() => setTolak(false)}
        onConfirm={() => jalankan(false)}
      />
    </>
  );
}

// Daftar "ingin ikut arisan" untuk halaman Arisan dan kartu Mulai. isAdmin: hanya admin yang menerima anggota baru.
export default function PermintaanArisan({ arisanId = '', isAdmin, gaya }) {
  const { siap, minat, muat } = useMinatArisan(true);
  const perOrang = new Map();
  minat.filter(m => !arisanId || m.arisan_id === arisanId).forEach(m => perOrang.set(m.akun, [...(perOrang.get(m.akun) || []), m]));
  return [...perOrang.values()].map(daftar => {
    const [m] = daftar;
    return (
      <section key={m.akun} style={{ background: '#fff', border: '1px solid #fde68a', borderRadius: 16, paddingTop: 12, ...gaya }}>
        <p style={{ fontSize: 15, padding: '0 14px 10px', lineHeight: 1.45, color: '#0f172a', overflowWrap: 'anywhere' }}><b>{m.nama}</b> ingin ikut arisan{arisanId ? '' : ` ${daftar.map(x => x.arisan).join(' dan ')}`}.</p>
        {isAdmin || m.anggota
          ? <AksiGabung orang={{ id: m.warga_id, nama: m.nama, pending: !m.anggota, akun: m.akun }} minat={daftar} siap={siap} onSelesai={muat} />
          : <p style={{ fontSize: 13, color: '#64748b', padding: '0 14px 12px' }}>Menunggu admin menyetujui pendaftarannya.</p>}
      </section>
    );
  });
}
