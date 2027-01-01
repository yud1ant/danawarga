import useAppStore from '../store/appStore';
import { labelMetode } from '../lib/kasTunai';

// Satu baris "Dibayar lewat / Diterima lewat" untuk kedua jendela Rincian Transaksi. Hanya membaca.
export default function BarisCaraBayar({ item }) {
  const loans = useAppStore(s => s.loans);
  const withdrawals = useAppStore(s => s.withdrawals);
  const cara = labelMetode(item, { loans, withdrawals });
  if (!cara) return null;
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid #f8fafc', paddingBottom: 8 }}>
      <span style={{ fontSize: 12, color: '#64748b' }}>{cara.label}</span>
      <span style={{ fontSize: 13, fontWeight: 700 }}>{cara.nilai}</span>
    </div>
  );
}
