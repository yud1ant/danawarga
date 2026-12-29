import { useState } from 'react';
import useAppStore from '../store/appStore';
import { useShallow } from 'zustand/react/shallow';
import { sync } from '../lib/supabaseSync';
import PilihKota from './PilihKota';
import './KartuKota.css';

const TUNDA = 7 * 24 * 60 * 60 * 1000;
const kunci = komunitas => `dw_kartu_kota_nanti_${komunitas}`;
const ditunda = komunitas => {
  try { return Date.now() - Number(localStorage.getItem(kunci(komunitas)) || 0) < TUNDA; } catch { return false; }
};

// Ajakan mengisi kabupaten/kota untuk komunitas yang mendaftar sebelum isian ini ada.
// Dipasang di Home hanya untuk mode admin. Tidak memaksa: "Nanti" menyembunyikannya 7 hari di HP ini.
export default function KartuKota({ komunitas }) {
  const { settings, setToast } = useAppStore(useShallow(s => ({ settings: s.settings, setToast: s.setToast })));
  const [kota, setKota] = useState('');
  const [proses, setProses] = useState(false);
  const [tutup, setTutup] = useState(() => ditunda(komunitas));
  if (tutup) return null;

  const nanti = () => {
    try { localStorage.setItem(kunci(komunitas), String(Date.now())); } catch { /* penyimpanan penuh: muncul lagi nanti */ }
    setTutup(true);
  };
  const simpan = async () => {
    if (!kota || proses) return;
    setProses(true);
    const hasil = await sync.settingsPatch({ kota_komunitas: kota }, { ...settings, kota_komunitas: kota }, komunitas);
    setProses(false);
    if (!hasil?.success) { setToast('Belum tersimpan. Periksa sinyal lalu coba lagi.', 'error'); return; }
    if (useAppStore.getState().activeCommunityId === komunitas) {
      useAppStore.getState().pasangSettingsLokal({ ...useAppStore.getState().settings, kota_komunitas: kota });
    }
    setToast('Kabupaten/kota tersimpan', 'success');
  };

  return (
    <section className="kk-kartu" aria-labelledby="kk-judul">
      <h2 id="kk-judul">Komunitas Anda di kota mana?</h2>
      <p>Nama kota ini juga dipakai di atas tanda tangan laporan. Bisa diganti di Setting.</p>
      <PilihKota value={kota} onChange={setKota} />
      <div className="kk-tombol">
        <button type="button" className="btn-ghost" onClick={nanti}>Nanti</button>
        <button type="button" className="btn-primary" onClick={simpan} disabled={!kota || proses}>{proses ? 'Menyimpan...' : 'Simpan'}</button>
      </div>
    </section>
  );
}
