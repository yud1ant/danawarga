import { useState } from 'react';
import useAppStore from '../store/appStore';
import { useShallow } from 'zustand/react/shallow';
import useAuthStore from '../store/authStore';
import { fmt, todayStr } from '../utils';

export default function ArisanBayarForm({ arisan, onClose }) {
  const { addTxn, setModal } = useAppStore(useShallow(s => ({ addTxn: s.addTxn, setModal: s.setModal })));
  const { user } = useAuthStore();
  const [metode, setMetode] = useState('transfer');
  const [bulan, setBulan] = useState(todayStr().slice(0, 7));

  const handlePay = () => {
    if (metode === 'transfer') {
      setModal({ 
        type: 'bayar_transfer', 
        items: [{ 
          jenis: 'arisan',
          label: 'Setoran Arisan: ' + arisan.nama,
          nominal: arisan.nominal,
          meta: { arisan_id: arisan.id, arisan_nama: arisan.nama, bulan }
        }],
        total: arisan.nominal
      });
    }
  };

  return (
    <div style={{ padding: '10px 0' }}>
      <h2 style={{ fontSize: 18, fontWeight: 900, color: '#0f172a', marginBottom: 6 }}>Setor Arisan</h2>
      <p style={{ fontSize: 13, color: '#64748b', marginBottom: 20 }}>
        Grup: <b>{arisan.nama}</b>
      </p>

      <div className="card" style={{ background: '#f8fafc', padding: 20, marginBottom: 20, textAlign: 'center' }}>
        <div style={{ fontSize: 11, fontWeight: 800, color: '#94a3b8', textTransform: 'uppercase', marginBottom: 4 }}>NOMINAL SETORAN</div>
        <div style={{ fontSize: 24, fontWeight: 900, color: '#16a34a' }}>{fmt(arisan.nominal)}</div>
      </div>

      <div className="field">
        <label className="lbl">Bulan Arisan</label>
        <input
          type="month"
          value={bulan}
          onChange={e => setBulan(e.target.value)}
        />
      </div>

      <div className="field">
        <label className="lbl">Metode Pembayaran</label>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div className="card" style={{ display: 'flex', alignItems: 'center', gap: 12, padding: 16, border: '2px solid #2563eb', background: '#eff6ff' }}>
            <div style={{ width: 20, height: 20, borderRadius: '50%', border: '2px solid #2563eb', background: '#2563eb', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
              <div style={{ width: 8, height: 8, borderRadius: '50%', background: '#fff' }} />
            </div>
            <div>
              <div style={{ fontSize: 14, fontWeight: 800 }}>📱 Transfer / QRIS</div>
              <div style={{ fontSize: 11, color: '#64748b' }}>Unggah bukti bayar untuk dikonfirmasi Admin</div>
            </div>
          </div>
          <div style={{ fontSize: 11, color: '#64748b', fontStyle: 'italic', padding: '0 4px' }}>
            * Untuk pembayaran <b>Tunai</b>, silakan serahkan uang langsung ke Admin/Bendahara agar dicatat manual.
          </div>
        </div>
      </div>

      <div style={{ display: 'flex', gap: 10, marginTop: 30 }}>
        <button className="btn-ghost" style={{ flex: 1 }} onClick={onClose}>Batal</button>
        <button className="btn-primary" style={{ flex: 2, padding: 14 }} onClick={handlePay}>Konfirmasi Setoran</button>
      </div>
    </div>
  );
}
