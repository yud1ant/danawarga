import useAppStore from '../store/appStore';

// Saldo belum pernah datang di HP ini: jangan tampilkan 0, karena bisa dikira kasnya kosong.
// 'siap' = angka boleh tampil (termasuk 0 yang memang nol), 'memuat', atau 'gagal' (dicoba lagi otomatis).
const PESAN = { memuat: 'Memuat saldo…', gagal: 'Saldo belum termuat' };
const KETERANGAN = { memuat: 'Mengambil data dari server.', gagal: 'Periksa koneksi internet. Aplikasi mencoba lagi sendiri.' };

// Pengganti satu angka saldo: <AngkaKas>{fmt(total)}</AngkaKas>
export function AngkaKas({ children }) {
  const status = useAppStore(s => s.kasStatus);
  if (!PESAN[status]) return children;
  return <span aria-live="polite" style={{ fontSize: 14, fontWeight: 700, letterSpacing: 0, color: '#64748b' }}>{PESAN[status]}</span>;
}

// Untuk halaman yang seluruh isinya dihitung dari transaksi: isinya menunggu sampai datanya ada.
export function PerluKas({ children }) {
  const status = useAppStore(s => s.kasStatus);
  if (!PESAN[status]) return children;
  return (
    <div className="card" role="status" style={{ padding: '28px 20px', textAlign: 'center' }}>
      <div style={{ fontSize: 16, fontWeight: 800, color: '#0f172a' }}>{PESAN[status]}</div>
      <div style={{ fontSize: 13, color: '#64748b', marginTop: 6, lineHeight: 1.5 }}>{KETERANGAN[status]}</div>
    </div>
  );
}
