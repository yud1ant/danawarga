import { useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import useAppStore from '../../store/appStore';
import { DANA_MASJID, danaSudahAda, rencanaDanaMasjid } from '../../lib/masjid';
import { simpanDanaMasjid } from '../../lib/masjidSimpan';

// Pilih dana masjid. Dompet dibuat dengan saldo 0; dompet yang sudah ada tidak diubah.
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
    <div>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginBottom: 6 }}>
        <div style={{ fontSize: 17, fontWeight: 800, color: '#0f172a' }}>Pilih dana masjid</div>
        <button type="button" className="btn-sm btn-ghost" onClick={closeModal} aria-label="Tutup" style={{ minWidth: 36 }}>✕</button>
      </div>
      <p style={{ fontSize: 13, color: '#64748b', margin: '0 0 12px', lineHeight: 1.5 }}>
        Tiap dana punya saldo sendiri, jadi uang santunan tidak tercampur dengan uang listrik. Dana lain bisa ditambah kapan saja.
      </p>
      {DANA_MASJID.map(d => {
        const ada = danaSudahAda(d, funds);
        const on = ada || pilihan.includes(d.id);
        return (
          <button
            key={d.id} type="button" role="checkbox" aria-checked={on} disabled={ada} onClick={() => ketuk(d.id)}
            style={{
              display: 'flex', alignItems: 'center', gap: 12, width: '100%', textAlign: 'left', padding: '10px 12px', marginBottom: 8,
              borderRadius: 14, cursor: ada ? 'default' : 'pointer', opacity: ada ? 0.7 : 1,
              background: on ? '#f0fdf4' : '#fff', border: on ? '2px solid #16a34a' : '1px solid #e2e8f0',
            }}
          >
            <span style={{ flex: 1, minWidth: 0 }}>
              <span style={{ display: 'block', fontSize: 14, fontWeight: 800, color: '#0f172a' }}>{d.nama}</span>
              <span style={{ display: 'block', fontSize: 12, color: '#64748b', marginTop: 1 }}>{ada ? 'Sudah ada' : d.desc}</span>
            </span>
            <span aria-hidden="true" style={{ width: 24, height: 24, borderRadius: 8, display: 'grid', placeItems: 'center', flexShrink: 0, color: '#fff', fontWeight: 900, background: on ? '#16a34a' : '#fff', border: on ? 'none' : '2px solid #cbd5e1' }}>{on ? '✓' : ''}</span>
          </button>
        );
      })}
      <button type="button" className="btn-primary btn-block" style={{ marginTop: 6, opacity: menyimpan || !pilihan.length ? 0.5 : 1 }} disabled={menyimpan || !pilihan.length} onClick={simpan}>
        {menyimpan ? 'Menyimpan…' : 'Simpan'}
      </button>
    </div>
  );
}
