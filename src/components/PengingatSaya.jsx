// Kartu pengingat iuran & cicilan di Beranda warga. Dihitung di HP ini dari data yang sudah
// dimuat, jadi daftar siapa yang belum bayar tidak disimpan di mana pun.
import { useMemo, useState } from 'react';
import { useNavigate, useOutletContext } from 'react-router-dom';
import { useShallow } from 'zustand/react/shallow';
import useAppStore from '../store/appStore';
import useAuthStore from '../store/authStore';
import { isPengingatCicilanAktif, isPengingatIuranAktif, kartuPengingat } from '../lib/pengingatTagihan';
import { findUserWarga, todayStr } from '../utils';

const KEY_TUTUP = 'dw_pengingat_ditutup';
const KEY_AJAKAN = 'dw_ajakan_notifikasi_ditutup';
const JEDA_AJAKAN = 14 * 24 * 3600 * 1000;

const baca = (key, bawaan) => {
  try { return JSON.parse(localStorage.getItem(key)) ?? bawaan; } catch { return bawaan; }
};
const tulis = (key, value) => {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* penyimpanan penuh: kartu muncul lagi nanti */ }
};

// iPhone/iPad hanya mendukung notifikasi bila aplikasi dipasang ke layar utama.
const isIosBelumDipasang = () => /iPhone|iPad|iPod/.test(navigator.userAgent)
  && navigator.standalone !== true && !window.matchMedia?.('(display-mode: standalone)').matches;

function TombolTutup({ onClick, label }) {
  return (
    <button type="button" onClick={onClick} aria-label={label} style={{ width: 36, height: 36, marginRight: -8, flexShrink: 0, border: 'none', background: 'none', color: '#64748b', fontSize: 20, lineHeight: 1, cursor: 'pointer' }}>×</button>
  );
}

function AjakanNotifikasi() {
  const { pushStatus, pushBusy, enablePush } = useOutletContext() || {};
  const [tutup, setTutup] = useState(() => Date.now() - Number(baca(KEY_AJAKAN, 0)) < JEDA_AJAKAN);
  const bisa = ['default', 'ready', 'needs_update'].includes(pushStatus) && enablePush;
  const ios = !bisa && pushStatus === 'unsupported' && isIosBelumDipasang();
  if (tutup || (!bisa && !ios)) return null;
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 10, background: '#eff6ff', border: '1px solid #bfdbfe', borderRadius: 16, padding: '10px 14px' }}>
      <div style={{ flex: 1, minWidth: 0, fontSize: 13, color: '#334155', lineHeight: 1.45 }}>
        {ios
          ? 'Mau diingatkan lewat iPhone? Pasang dulu DANAWARGA: tombol Bagikan, lalu Tambah ke Layar Utama. Buka dari sana dan nyalakan notifikasi.'
          : 'Mau diingatkan lewat HP?'}
      </div>
      {bisa && (
        <button type="button" onClick={enablePush} disabled={pushBusy} style={{ padding: '10px 12px', borderRadius: 12, border: 'none', background: '#2563eb', color: '#fff', fontSize: 13, fontWeight: 800, cursor: 'pointer', whiteSpace: 'nowrap' }}>
          {pushBusy ? 'Menyalakan...' : 'Nyalakan notifikasi'}
        </button>
      )}
      <TombolTutup label="Tutup ajakan notifikasi" onClick={() => { tulis(KEY_AJAKAN, Date.now()); setTutup(true); }} />
    </div>
  );
}

export default function PengingatSaya() {
  const navigate = useNavigate();
  const user = useAuthStore(s => s.user);
  const data = useAppStore(useShallow(s => ({
    settings: s.settings, wargaList: s.wargaList, familyGroups: s.familyGroups, arisans: s.arisans, txns: s.txns,
    loans: s.loans, payments: s.payments, transferReports: s.transferReports, activeCommunityId: s.activeCommunityId,
  })));
  const [ditutup, setDitutup] = useState(() => baca(KEY_TUTUP, []));
  const today = todayStr();
  const kartu = useMemo(() => {
    const wargaId = findUserWarga(user, data.wargaList, data.activeCommunityId)?.id;
    return kartuPengingat({ ...data, wargaId, today }).map(k => ({ ...k, kunci: `${wargaId}:${k.kunci}` }));
  }, [data, user, today]);

  if (!isPengingatIuranAktif(data.settings) && !isPengingatCicilanAktif(data.settings)) return null;

  const tutupKartu = (kunci) => {
    const baru = [...ditutup, kunci].slice(-40);
    setDitutup(baru);
    tulis(KEY_TUTUP, baru);
  };

  const tampil = kartu.filter(k => !ditutup.includes(k.kunci));
  return (
    <>
      {tampil.length > 0 && (
        <div role="status" style={{ background: '#fffbeb', border: '1px solid #fde68a', borderRadius: 16, overflow: 'hidden' }}>
          {tampil.map((k, i) => (
            <div key={k.kunci} style={{ display: 'flex', alignItems: 'center', paddingRight: 14, borderTop: i ? '1px solid #fde68a' : 'none' }}>
              <button type="button" onClick={() => navigate(k.url)} style={{ flex: 1, minWidth: 0, padding: '12px 0 12px 14px', border: 'none', background: 'none', textAlign: 'left', cursor: 'pointer' }}>
                <span style={{ display: 'block', fontSize: 14, fontWeight: 800, color: '#92400e' }}>{k.judul} ›</span>
                <span style={{ display: 'block', fontSize: 13, fontWeight: 500, color: '#475569', marginTop: 2, lineHeight: 1.45 }}>{k.isi}</span>
              </button>
              <TombolTutup label={`Tutup ${k.judul.toLowerCase()}`} onClick={() => tutupKartu(k.kunci)} />
            </div>
          ))}
        </div>
      )}
      <AjakanNotifikasi />
    </>
  );
}
