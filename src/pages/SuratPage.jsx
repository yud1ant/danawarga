import { useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { useShallow } from 'zustand/react/shallow';
import useAppStore from '../store/appStore';
import SuratAdmin from '../components/surat/SuratAdmin';
import SuratWarga from '../components/surat/SuratWarga';
import './DaftarWarga.css';
import '../components/TamuForm.css';
import '../components/datawarga/DataWarga.css';
import '../components/surat/Surat.css';

export default function SuratPage() {
  const { effectiveMode } = useOutletContext() || {};
  const { settings, wargaList, tenant, setToast } = useAppStore(useShallow(s => ({ settings: s.settings, wargaList: s.wargaList, tenant: s.activeCommunityId, setToast: s.setToast })));
  // Sekretaris surat adalah warga biasa yang ditunjuk admin; ia berpindah dari "Surat" miliknya ke surat semua warga.
  const [urus, setUrus] = useState('');
  const kunci = `${tenant}-${effectiveMode}`, admin = effectiveMode === 'admin', sekretaris = !admin && urus === kunci;
  const bahan = { tenant, settings, wargaList, setToast };
  const pindah = ke => { setUrus(ke); window.scrollTo(0, 0); };
  return <div className="dw">{admin || sekretaris ? <SuratAdmin key={kunci} {...bahan} onSuratSaya={sekretaris ? () => pindah('') : undefined} /> : <SuratWarga key={kunci} {...bahan} onPeriksa={() => pindah(kunci)} />}</div>;
}
