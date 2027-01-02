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
import { Ikon, Panah } from './HalamanDaftar';
import HalamanForm, { Kolom, Saklar } from './HalamanForm';

const PILIHAN_TANGGAL = Array.from({ length: TANGGAL_TERAKHIR }, (_, i) => i + 1);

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
    <div className="hf-bungkus" data-sibuk={saving}>
      <HalamanForm judul="Pengingat otomatis" ket={`Muncul di Beranda dan notifikasi HP ${sebutan}`} kaki={<button type="button" className="hd-buat" disabled={saving} onClick={simpan}>{saving ? 'Menyimpan...' : 'Simpan'}</button>}>
        {iuranOn && (
          <section className="hf-kartu">
            <Saklar judul="Iuran bulanan" ket={`Hanya untuk ${sebutan} yang wajib iuran dan belum bayar bulan itu.`} nilai={f.iuran} onUbah={iuran => setF(prev => ({ ...prev, iuran }))} />
            {f.iuran && <>
              <Kolom label="Diingatkan tiap tanggal">{id => (
                <select id={id} value={f.tanggal[0]} onChange={e => setTanggal(0, e.target.value)}>{PILIHAN_TANGGAL.map(d => <option key={d} value={d}>{d}</option>)}</select>
              )}</Kolom>
              <Kolom label="Ingatkan lagi" ket={`${fmtMonth(month)}: ${jumlahBelum} ${sebutan} belum bayar.`}>{id => (
                <select id={id} value={f.tanggal[1] || ''} onChange={e => setTanggal(1, e.target.value)}>
                  <option value="">Tidak</option>
                  {PILIHAN_TANGGAL.filter(d => d !== f.tanggal[0]).map(d => <option key={d} value={d}>Tanggal {d}</option>)}
                </select>
              )}</Kolom>
            </>}
          </section>
        )}
        {spOn && (
          <section className="hf-kartu">
            <Saklar judul="Cicilan pinjaman" ket={`Ikut jadwal tiap pinjaman: ${HARI_SEBELUM_CICILAN} hari sebelum dan saat jatuh tempo.`} nilai={f.cicilan} onUbah={cicilan => setF(prev => ({ ...prev, cicilan }))} />
          </section>
        )}
        <p className="hf-teks">Notifikasi HP hanya sampai ke yang sudah menyalakannya. Jumlah uangnya tidak ditampilkan.</p>
      </HalamanForm>
    </div>
  );
}

// Baris ringkas di halaman Tunggakan.
export default function PengingatOtomatisCard() {
  const siap = usePengingatSiap();
  const { settings, setModal, closeModal } = useAppStore(useShallow(s => ({ settings: s.settings, setModal: s.setModal, closeModal: s.closeModal })));
  if (!siap || (!isIuranAktif(settings) && settings?.sp_aktif !== true)) return null;
  return (
    <button type="button" className="hd-buku" onClick={() => setModal({ type: 'pengingat_otomatis', content: <PengingatForm onClose={closeModal} /> })}>
      <span className="hd-ikon"><Ikon nama="lonceng" /></span>
      <span className="hd-isi"><b>Pengingat otomatis</b><small>{ringkasanPengingat(settings)}</small></span>
      <Panah />
    </button>
  );
}
