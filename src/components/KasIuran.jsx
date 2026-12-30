import { useState } from 'react';
import CustomSelect from './CustomSelect';
import { buatIdKas, iuranSekas, namaKasIuran, pilihanKasIuran, sudahAdaPembayaran } from '../lib/kasIuran';

const OTOMATIS = '__otomatis__';
const tautan = { padding: '6px 0', minHeight: 32, border: 'none', background: 'none', color: '#e11d48', fontSize: 12, fontWeight: 800, cursor: 'pointer', textAlign: 'left' };

// Keterangan ke kas mana uang iuran masuk. Setelah ada pembayaran, kasnya tidak bisa diganti dari sini:
// pembayaran lama tercatat di kas lama dan akan terbaca belum lunas.
export default function KasIuran({ iuran, jenisIuran, funds, txns, onChange }) {
  const [pilih, setPilih] = useState(false);
  const kas = (funds || []).find(f => f.id === iuran.fund_id);
  const dibayar = sudahAdaPembayaran(iuran, txns);
  const terkunci = dibayar || String(iuran.fund_id || '').startsWith('FUND-');
  const sekas = iuranSekas(iuran, jenisIuran);
  const lain = pilihanKasIuran(iuran, jenisIuran, funds);
  const bisaPilih = !terkunci && lain.some(f => f.id !== iuran.fund_id);
  const pisah = () => { onChange(buatIdKas()); setPilih(false); };

  return (
    <div style={{ fontSize: 12, color: '#64748b', lineHeight: 1.5 }}>
      <div>Uangnya masuk ke <strong style={{ color: '#334155' }}>{kas?.nama || namaKasIuran(iuran.nama, funds)}</strong>{kas ? '.' : ', dibuat otomatis.'}</div>
      {sekas.length > 0 && (
        <div role="note" style={{ marginTop: 6, padding: '8px 10px', borderRadius: 12, background: '#fffbeb', border: '1px solid #fde68a', color: '#78350f' }}>
          Satu kas dengan {sekas.map(j => j.nama || 'iuran lain').join(', ')}. Kalau salah satunya dibayar, yang lain ikut terbaca lunas.
          {!terkunci && <button type="button" style={{ ...tautan, display: 'block' }} onClick={pisah}>Pisahkan kasnya</button>}
        </div>
      )}
      {bisaPilih && !pilih && sekas.length === 0 && (
        <button type="button" style={{ ...tautan, color: '#64748b', textDecoration: 'underline' }} onClick={() => setPilih(true)}>Pakai kas yang sudah ada</button>
      )}
      {bisaPilih && pilih && (
        <div style={{ marginTop: 8 }}>
          <CustomSelect
            label="Masuk ke kas"
            options={[...(kas ? [] : [{ id: OTOMATIS, nama: `${namaKasIuran(iuran.nama, funds)} (otomatis)` }]), ...lain.map(f => ({ id: f.id, nama: f.nama || 'Tanpa Nama' })), ...(kas ? [{ id: OTOMATIS, nama: 'Buat kas baru otomatis' }] : [])]}
            value={kas ? iuran.fund_id : OTOMATIS}
            onChange={id => (id === OTOMATIS ? (kas ? pisah() : setPilih(false)) : onChange(id))}
          />
        </div>
      )}
    </div>
  );
}
