import useAppStore from '../store/appStore';
import { useShallow } from 'zustand/react/shallow';
import { fmtNum, todayStr } from '../utils';
import RingkasanSaldo from '../components/RingkasanSaldo';
import DaftarKas from '../components/dashboard/DaftarKas';
import PengeluaranBulanan from '../components/dashboard/PengeluaranBulanan';

// Dashboard untuk warga. Kartu total dan daftar kasnya sama dengan milik pengurus (Dashboard.jsx).
export default function LaporanRTPage() {
  const { funds, txns, settings, getFin } = useAppStore(useShallow(s => ({ funds: s.funds, txns: s.txns, settings: s.settings, getFin: s.getFin, loans: s.loans, withdrawals: s.withdrawals, arisans: s.arisans })));
  const fin = getFin();
  const spAktif = settings?.sp_aktif !== false;
  const punyaPinjamanBerjalan = fin.totalPiutang > 0 || fin.activeLoans.length > 0;
  const statCards = [
    { label: 'Tercatat', value: fmtNum(fin.totalKas), color: '#3b82f6', sub: 'Semua dana' },
    ...(spAktif ? [
      { label: 'Tersedia', value: fmtNum(Math.max(0, fin.danaArsedia)), color: '#10b981', sub: 'Bisa dipinjam' },
      { label: 'Piutang', value: fmtNum(fin.totalPiutang), color: '#ef4444', sub: fin.jumlahPeminjam + ' peminjam' },
      { label: 'Cadangan', value: fmtNum(fin.cadangan), color: '#f59e0b', sub: 'Ditahan' },
    ] : punyaPinjamanBerjalan ? [
      { label: 'Piutang', value: fmtNum(fin.totalPiutang), color: '#ef4444', sub: fin.jumlahPeminjam + ' peminjam' },
    ] : []),
  ];

  return (
    <div className="dash">
      <header className="hd-kepala"><h1>Dashboard</h1></header>
      <RingkasanSaldo angka={statCards} />
      <DaftarKas fin={fin} funds={fin.funds || funds} />
      <PengeluaranBulanan txns={txns} funds={funds} bulanIni={todayStr().slice(0, 7)} />
    </div>
  );
}
