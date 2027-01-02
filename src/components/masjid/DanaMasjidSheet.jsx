import { useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import useAppStore from '../../store/appStore';
import { DANA_MASJID, danaSudahAda, rencanaDanaMasjid } from '../../lib/masjid';
import { simpanDanaMasjid } from '../../lib/masjidSimpan';
import HalamanForm from '../HalamanForm';

// Pilih dana masjid. Kas dibuat dengan saldo 0; kas yang sudah ada tidak diubah.
export default function DanaMasjidSheet({ onDone }) {
  const { settings, funds, txns, closeModal, setToast } = useAppStore(useShallow(s => ({
    settings: s.settings, funds: s.funds, txns: s.txns, closeModal: s.closeModal, setToast: s.setToast,
  })));
  const belumAda = DANA_MASJID.every(d => !danaSudahAda(d, funds));
  const [pilihan, setPilihan] = useState(() => (belumAda ? DANA_MASJID.filter(d => d.awal).map(d => d.id) : []));
  const [menyimpan, setMenyimpan] = useState(false);
  const ketuk = id => setPilihan(p => (p.includes(id) ? p.filter(x => x !== id) : [...p, id]));

  const simpan = async () => {
    if (menyimpan) return;
    setMenyimpan(true);
    const hasil = await simpanDanaMasjid(rencanaDanaMasjid({ pilihan, funds, txns, settings }));
    setMenyimpan(false);
    if (!hasil.success) return setToast('Dana belum tersimpan. Periksa sinyal lalu coba lagi.', 'error');
    onDone?.({ dana: true });
    closeModal();
    setToast('Dana masjid siap dipakai');
  };

  return (
    <div className="hf-bungkus" data-sibuk={menyimpan}>
      <HalamanForm
        judul="Pilih dana masjid" ket="Tiap dana punya saldo sendiri"
        kaki={<button type="button" className="hd-buat" disabled={menyimpan || !pilihan.length} onClick={simpan}>{menyimpan ? 'Menyimpan...' : pilihan.length ? `Tambah ${pilihan.length} dana` : 'Pilih dana'}</button>}
      >
        <ul className="hd-kartu hd-daftar">{DANA_MASJID.map(d => {
          const ada = danaSudahAda(d, funds);
          const on = ada || pilihan.includes(d.id);
          return (
            <li key={d.id}><button type="button" role="checkbox" aria-checked={on} disabled={ada} className="hd-baris" onClick={() => ketuk(d.id)}>
              <span className="hd-isi"><b>{d.nama}</b><small>{ada ? 'Sudah ada' : d.desc}</small></span>
              <span className="hf-tanda" aria-hidden="true">{on && '✓'}</span>
            </button></li>
          );
        })}</ul>
        <p className="hf-teks">Uang santunan jadi tidak tercampur dengan uang listrik. Dana lain bisa ditambah kapan saja.</p>
      </HalamanForm>
    </div>
  );
}
