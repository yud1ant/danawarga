import { useState } from 'react';
import useAppStore from '../../store/appStore';
import CustomSelect from '../CustomSelect';
import { JABATAN_KETUA, jabatanKetua } from '../../lib/masjid';
import { simpanDataMasjid, useMasjidSiap } from '../../lib/masjidSimpan';

// Jabatan di tanda tangan PDF. Langsung tersimpan saat dipilih.
export default function JabatanKetua() {
  const siap = useMasjidSiap();
  const settings = useAppStore(s => s.settings);
  const setToast = useAppStore(s => s.setToast);
  const [sibuk, setSibuk] = useState(false);
  if (!siap) return null;
  const pilih = async jabatan => {
    if (sibuk) return;
    setSibuk(true);
    const hasil = await simpanDataMasjid(m => ({ ...m, jabatan_ketua: jabatan }));
    setSibuk(false);
    setToast(hasil.success ? `Tanda tangan laporan memakai "${jabatan}"` : 'Belum tersimpan. Periksa sinyal lalu coba lagi.', hasil.success ? 'success' : 'error');
  };
  return <CustomSelect label="Jabatan ketua di tanda tangan laporan" options={JABATAN_KETUA.map(j => ({ id: j, nama: j }))} value={jabatanKetua(settings)} onChange={pilih} />;
}
