// Pengaturan pengingat otomatis (SQL 45) untuk admin & bendahara.
// Hanya menyimpan pilihan di settings.pengingat_tagihan; tidak menyentuh dana atau transaksi.
import { useMemo, useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import useAppStore from '../store/appStore';
import { sync } from '../lib/supabaseSync';
import { isIuranAktif } from '../lib/fiturKomunitas';
import usePengingatSiap from '../lib/usePengingatSiap';
import {
  adaIuranBelumBayar, HARI_SEBELUM_CICILAN, normalisasiPengingat, ringkasanPengingat, TANGGAL_TERAKHIR,
} from '../lib/pengingatTagihan';
import { fmtMonth, todayStr } from '../utils';

const PILIHAN_TANGGAL = Array.from({ length: TANGGAL_TERAKHIR }, (_, i) => i + 1);

function Saklar({ judul, keterangan, checked, onChange }) {
  return (
    <div style={{ display: 'flex', alignItems: 'flex-start', gap: 14 }}>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontSize: 15, fontWeight: 800, color: '#0f172a' }}>{judul}</div>
        <div style={{ fontSize: 13, color: '#64748b', marginTop: 2, lineHeight: 1.5 }}>{keterangan}</div>
      </div>
      <button
        type="button" role="switch" aria-checked={checked} aria-label={judul} onClick={() => onChange(!checked)}
        style={{ width: 50, height: 28, borderRadius: 14, border: 'none', padding: 0, position: 'relative', flexShrink: 0, background: checked ? '#e11d48' : '#cbd5e1', cursor: 'pointer' }}
      >
        <span style={{ position: 'absolute', top: 3, left: checked ? 25 : 3, width: 22, height: 22, borderRadius: '50%', background: '#fff', boxShadow: '0 1px 3px rgba(0,0,0,.25)', transition: 'left .15s' }} />
      </button>
    </div>
  );
}

const kotak = { border: '1px solid #e2e8f0', borderRadius: 14, padding: 14 };

export function PengingatForm({ onClose }) {
  const { settings, wargaList, familyGroups, arisans, txns, transferReports, activeCommunityId, setToast } = useAppStore(useShallow(s => ({
    settings: s.settings, wargaList: s.wargaList, familyGroups: s.familyGroups, arisans: s.arisans, txns: s.txns,
    transferReports: s.transferReports, activeCommunityId: s.activeCommunityId, setToast: s.setToast,
  })));
  const [f, setF] = useState(() => normalisasiPengingat(settings?.pengingat_tagihan));
  const [saving, setSaving] = useState(false);
  const sebutan = String(settings?.sebutan_anggota || 'Warga').toLowerCase();
  const iuranOn = isIuranAktif(settings);
  const spOn = settings?.sp_aktif === true;
  const month = todayStr().slice(0, 7);

  const jumlahBelum = useMemo(() => {
    if (!iuranOn) return 0;
    const bulanIni = (txns || []).filter(t => t.jenis_txn === 'IURAN' && t.bulan === month);
    return (wargaList || []).filter(w => w.aktif !== false && w.status !== 'pending_join' && w.status !== 'rejected' && adaIuranBelumBayar({
      wargaId: w.id, month, wargaList: [w], familyGroups, settings, arisans, txns: bulanIni, transferReports,
    })).length;
  }, [iuranOn, txns, wargaList, familyGroups, settings, arisans, transferReports, month]);

  const setTanggal = (i, value) => setF(prev => {
    const tanggal = [...prev.tanggal];
    if (value) tanggal[i] = Number(value); else tanggal.splice(i, 1);
    return { ...prev, tanggal };
  });

  const simpan = async () => {
    // Pengaturan komunitas lain / belum dimuat tidak boleh tersimpan ke sini.
    if (saving || settings?.tenant_id !== activeCommunityId) {
      setToast('Pengaturan belum selesai dimuat. Tunggu sebentar lalu coba lagi.', 'error');
      return;
    }
    const pengingat_tagihan = normalisasiPengingat(f);
    setSaving(true);
    const hasil = await sync.settingsPatch({ pengingat_tagihan }, { ...settings, pengingat_tagihan }, activeCommunityId);
    setSaving(false);
    if (!hasil?.success) {
      setToast('Belum tersimpan. Periksa sinyal lalu coba lagi.', 'error');
      return;
    }
    if (useAppStore.getState().activeCommunityId === activeCommunityId) {
      useAppStore.setState(s => ({ settings: { ...s.settings, pengingat_tagihan } }));
    }
    setToast('Pengingat otomatis tersimpan', 'success');
    onClose();
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <div>
        <h3 style={{ fontSize: 17, fontWeight: 900, color: '#0f172a', margin: 0 }}>Pengingat otomatis</h3>
        <p style={{ fontSize: 13, color: '#64748b', margin: '4px 0 0', lineHeight: 1.55 }}>
          Muncul di Beranda {sebutan}, dan di HP yang notifikasinya menyala. Nominal tidak ditampilkan.
        </p>
      </div>

      {iuranOn && (
        <div style={kotak}>
          <Saklar
            judul="Iuran bulanan"
            keterangan={`Hanya untuk ${sebutan} yang wajib iuran dan belum bayar bulan itu.`}
            checked={f.iuran} onChange={iuran => setF(prev => ({ ...prev, iuran }))}
          />
          {f.iuran && (
            <>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginTop: 12 }}>
                <label style={{ fontSize: 12, fontWeight: 700, color: '#475569' }}>
                  Tiap tanggal
                  <select value={f.tanggal[0]} onChange={e => setTanggal(0, e.target.value)} style={{ marginTop: 4, width: '100%' }}>
                    {PILIHAN_TANGGAL.map(d => <option key={d} value={d}>{d}</option>)}
                  </select>
                </label>
                <label style={{ fontSize: 12, fontWeight: 700, color: '#475569' }}>
                  Ingatkan lagi
                  <select value={f.tanggal[1] || ''} onChange={e => setTanggal(1, e.target.value)} style={{ marginTop: 4, width: '100%' }}>
                    <option value="">Tidak</option>
                    {PILIHAN_TANGGAL.filter(d => d !== f.tanggal[0]).map(d => <option key={d} value={d}>Tanggal {d}</option>)}
                  </select>
                </label>
              </div>
              <div style={{ fontSize: 12, color: '#64748b', marginTop: 10, lineHeight: 1.5 }}>
                {fmtMonth(month)}: {jumlahBelum} {sebutan} belum bayar.
              </div>
            </>
          )}
        </div>
      )}

      {spOn && (
        <div style={kotak}>
          <Saklar
            judul="Cicilan pinjaman"
            keterangan={`Tanggalnya ikut jadwal tiap pinjaman: ${HARI_SEBELUM_CICILAN} hari sebelum dan saat jatuh tempo.`}
            checked={f.cicilan} onChange={cicilan => setF(prev => ({ ...prev, cicilan }))}
          />
        </div>
      )}

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
        <button type="button" className="btn-ghost btn-block" style={{ margin: 0, padding: 12 }} onClick={onClose} disabled={saving}>Batal</button>
        <button type="button" className="btn-primary btn-block" style={{ margin: 0, padding: 12 }} onClick={simpan} disabled={saving}>
          {saving ? 'Menyimpan...' : 'Simpan'}
        </button>
      </div>
    </div>
  );
}

// Baris ringkas di halaman Tunggakan.
export default function PengingatOtomatisCard() {
  const siap = usePengingatSiap();
  const { settings, setModal, closeModal } = useAppStore(useShallow(s => ({ settings: s.settings, setModal: s.setModal, closeModal: s.closeModal })));
  if (!siap || (!isIuranAktif(settings) && settings?.sp_aktif !== true)) return null;
  return (
    <button
      type="button"
      onClick={() => setModal({ content: <PengingatForm onClose={closeModal} /> })}
      style={{ display: 'flex', alignItems: 'center', gap: 12, width: '100%', textAlign: 'left', padding: '12px 14px', background: '#fff', border: '1px solid #e2e8f0', borderRadius: 16, cursor: 'pointer' }}
    >
      <span aria-hidden="true" style={{ fontSize: 20 }}>🔔</span>
      <span style={{ flex: 1, minWidth: 0 }}>
        <span style={{ display: 'block', fontSize: 14, fontWeight: 800, color: '#0f172a' }}>Pengingat otomatis</span>
        <span style={{ display: 'block', fontSize: 12, color: '#64748b', marginTop: 1 }}>{ringkasanPengingat(settings)}</span>
      </span>
      <span style={{ fontSize: 13, fontWeight: 800, color: '#e11d48' }}>Atur</span>
    </button>
  );
}
