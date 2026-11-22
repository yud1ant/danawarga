import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { readSuperadminSession, clearSuperadminSession, superadminOverview } from '../../lib/passwordAuth';

const requestOverview = async () => {
  const session = readSuperadminSession();
  return session ? superadminOverview(session.token) : { unauthorized: true };
};

// Ringkasan semua komunitas dari server (dw_superadmin_overview).
// Token sesi dicek server; kalau ditolak, kembali ke halaman login.
export default function useSuperadminOverview() {
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [version, setVersion] = useState(0);

  useEffect(() => {
    let cancelled = false;
    requestOverview().then(result => {
      if (cancelled) return;
      if (result?.unauthorized) {
        clearSuperadminSession();
        navigate('/superadmin/login', { replace: true });
        return;
      }
      if (result?.ok) {
        setData(result);
        setError('');
      } else {
        setError(result?.error || 'Gagal memuat data.');
      }
      setLoading(false);
    });
    return () => { cancelled = true; };
  }, [navigate, version]);

  const reload = useCallback(() => {
    setLoading(true);
    setVersion(v => v + 1);
  }, []);

  return { data, loading, error, reload };
}

export const fmtNumber = (n) => new Intl.NumberFormat('id-ID').format(Number(n) || 0);

export const fmtRupiah = (n) => new Intl.NumberFormat('id-ID', {
  style: 'currency', currency: 'IDR', maximumFractionDigits: 0,
}).format(Number(n) || 0);

export const fmtRelative = (iso) => {
  if (!iso) return 'belum ada';
  const days = Math.floor((Date.now() - Date.parse(iso)) / 86400000);
  if (days <= 0) return 'hari ini';
  if (days === 1) return 'kemarin';
  if (days < 30) return `${days} hari lalu`;
  if (days < 365) return `${Math.floor(days / 30)} bulan lalu`;
  return `${Math.floor(days / 365)} tahun lalu`;
};
