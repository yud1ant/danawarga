import useAppStore from '../store/appStore';
import { useShallow } from 'zustand/react/shallow';

export default function BankAccountInfo() {
  const { settings } = useAppStore(useShallow(s => ({ settings: s.settings })));
  
  if (!settings?.rek_aktif) return null;

  return (
    <div style={{ 
      background: '#f8fafc', 
      padding: '16px', 
      borderRadius: '16px', 
      border: '2px solid #e2e8f0',
      display: 'flex',
      flexDirection: 'column',
      gap: '4px'
    }}>
      <div style={{ fontSize: 11, fontWeight: 800, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
        Rekening Tujuan Transfer
      </div>
      <div style={{ fontSize: 16, fontWeight: 800, color: '#1e293b' }}>
        {settings.rek_bank}
      </div>
      <div style={{ fontSize: 20, fontWeight: 900, color: '#2563eb', letterSpacing: '1px' }}>
        {settings.rek_nomor}
      </div>
      <div style={{ fontSize: 13, fontWeight: 600, color: '#64748b' }}>
        a.n. {settings.rek_nama}
      </div>
    </div>
  );
}
