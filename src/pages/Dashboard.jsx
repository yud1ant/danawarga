import { useMemo } from 'react';
import { useOutletContext, useNavigate } from 'react-router-dom';
import useAppStore from '../store/appStore';
import { useShallow } from 'zustand/react/shallow';
import { fmt, fmtNum, todayStr } from '../utils';
import { getTalanganOutstanding } from '../lib/withdrawalLiquidity';
import { getRingkasanTunggakan } from '../lib/tunggakanPinjaman';
import TombolDataWarga from '../components/datawarga/TombolDataWarga';
import DaftarKas from '../components/dashboard/DaftarKas';
import RingkasanSaldo from '../components/RingkasanSaldo';
import KasTunaiKartu from '../components/kas/KasTunaiKartu';
import { useKasSiap } from '../lib/kasSiap';

export default function Dashboard() {
  const { isAdmin, isBendahara } = useOutletContext() || {};
  // Selector memuat SEMUA data yang dipakai getFin()/computeFin (funds, loans,
  // settings, txns, withdrawals, arisans), jadi angka saldo tetap ikut diperbarui
  // setiap data itu berubah; perubahan lain (toast, modal, dll.) tidak menggambar ulang.
  const store = useAppStore(useShallow(s => ({
    funds: s.funds,
    txns: s.txns,
    wargaList: s.wargaList,
    familyGroups: s.familyGroups,
    settings: s.settings,
    loans: s.loans,
    payments: s.payments,
    withdrawals: s.withdrawals,
    arisans: s.arisans,
    getFin: s.getFin,
  })));
  const kasSiap = useKasSiap();
  const navigate = useNavigate();
  const { funds, txns, wargaList = [], familyGroups = [], settings } = store;
  
  const fin = store.getFin();
  // Talangan SP antar dompet (SQL 15). Hanya informasi; angka kas efektif tidak berubah.
  const talangan = useMemo(() => getTalanganOutstanding(txns), [txns]);
  const showTalangan = (isAdmin || isBendahara) && talangan.total > 0;
  // Tunggakan cicilan (hanya admin & bendahara). Dihitung untuk tampilan; status pinjaman tidak diubah.
  const tunggakan = useMemo(
    () => getRingkasanTunggakan(store.loans || [], store.payments || [], todayStr()),
    [store.loans, store.payments],
  );
  const displayFunds = fin.funds || funds;
  const spAktif = settings?.sp_aktif !== false;
  // Simpanan saja (SQL 38): kartu pinjaman disembunyikan bila tidak ada pinjaman berjalan.
  const pinjamanOn = spAktif && settings?.pinjaman_aktif !== false;
  const sebutan = settings?.sebutan_anggota || 'Warga';
  const punyaPinjamanBerjalan = fin.totalPiutang > 0 || fin.activeLoans.length > 0;
  const tampilkanPinjamanAktif = pinjamanOn || punyaPinjamanBerjalan;

  // Fintech style stat cards
  const statCards = [
    { label: 'Tercatat', value: fmtNum(fin.totalKas), color: '#3b82f6', sub: 'Semua dana' },
    ...(pinjamanOn ? [
      { label: 'Tersedia', value: fmtNum(Math.max(0, fin.danaArsedia)), color: '#10b981', sub: 'Bisa dipinjam' },
      { label: 'Piutang', value: fmtNum(fin.totalPiutang), color: '#ef4444', sub: fin.jumlahPeminjam + ' peminjam' },
      { label: 'Cadangan', value: fmtNum(fin.cadangan), color: '#f59e0b', sub: 'Ditahan' },
    ] : punyaPinjamanBerjalan ? [
      { label: 'Piutang', value: fmtNum(fin.totalPiutang), color: '#ef4444', sub: fin.jumlahPeminjam + ' peminjam' },
    ] : []),
  ];

  const canSeeCommunityStats = isAdmin || isBendahara;
  const canSeeFinancialSummary = isAdmin || isBendahara;

  const communityStats = useMemo(() => {
    const allWarga = Array.isArray(wargaList) ? wargaList : [];
    const families = Array.isArray(familyGroups) ? familyGroups : [];
    const familyAdminIds = new Set(families.map(f => f.admin_id).filter(Boolean));
    const familyMemberIds = new Set(
      families.flatMap(f => (f.anggota || []).map(a => a.id)).filter(Boolean)
    );
    const anggotaIds = new Set([...familyMemberIds].filter(id => !familyAdminIds.has(id)));
    const activeIuranIds = new Set(
      (txns || [])
        .filter(t => t.jenis_txn === 'IURAN' && t.warga_id)
        .map(t => t.warga_id)
    );
    const activeMenabungIds = new Set(
      (txns || [])
        .filter(t => t.warga_id && (t.jenis_txn === 'SIMPANAN' || (t.dana === 'SP' && t.jenis === 'MASUK')))
        .map(t => t.warga_id)
    );

    // Statistik anggota (berlaku untuk semua jenis komunitas).
    const pendingStatuses = new Set(['pending_join', 'pending', 'rejected', 'ditolak']);
    const terdaftar = allWarga.filter(w => w && w.aktif !== false && !pendingStatuses.has(w.status)).length;
    const menunggu = allWarga.filter(w => w?.status === 'pending_join').length;
    const nonaktif = allWarga.filter(w => w && w.aktif === false && !pendingStatuses.has(w.status)).length;
    const main = [
      ['Terdaftar', terdaftar], ['Menunggu disetujui', menunggu], ['Pernah bayar iuran', activeIuranIds.size],
      ...(spAktif ? [['Pernah menabung', activeMenabungIds.size]] : []),
    ];
    // Kartu Keluarga (KK) hanya untuk komunitas yang memang memakai data KK.
    const kk = families.length > 0 ? [['Jumlah KK', families.length], ['Kepala KK', familyAdminIds.size], ['Anggota KK', anggotaIds.size]] : [];
    return { main, kk, nonaktif };
  }, [wargaList, familyGroups, txns, spAktif]);

  const angka = isi => <dl className="dash-angka">{isi.map(([nama, nilai]) => <div key={nama}><dt>{nama}</dt><dd>{kasSiap ? fmtNum(nilai) : '…'}</dd></div>)}</dl>;

  return (
    <div className="dash">
      <header className="hd-kepala"><h1>Dashboard</h1></header>
      {canSeeFinancialSummary && <RingkasanSaldo angka={statCards} />}
      {canSeeFinancialSummary && <KasTunaiKartu fin={fin} />}
      <DaftarKas fin={fin} funds={displayFunds} talangan={showTalangan ? talangan : null} siap={kasSiap} />
      {isAdmin && <TombolDataWarga />}

      {canSeeCommunityStats && (
        <section className="hd-kartu" aria-label={`Statistik ${sebutan}`}>
          <div className="dash-kepala"><h2>{sebutan}</h2></div>
          {angka(communityStats.main)}
          {communityStats.nonaktif > 0 && kasSiap && <p className="dash-ket">Ditambah {fmtNum(communityStats.nonaktif)} {sebutan.toLowerCase()} nonaktif</p>}
          {communityStats.kk.length > 0 && angka(communityStats.kk)}
        </section>
      )}

      {/* Cicilan terlambat: khusus admin dan bendahara */}
      {canSeeFinancialSummary && spAktif && (tunggakan.countPenunggak > 0 || fin.activeLoans.length > 0) && (
        <section className="hd-kartu" aria-label="Cicilan terlambat">
          <div className="dash-kepala">
            <div><h2>Cicilan terlambat</h2>{tunggakan.countPenunggak > 0 && <small>{tunggakan.countPenunggak} orang, {tunggakan.countPinjaman} pinjaman{tunggakan.countLewatAkhir > 0 && `, ${tunggakan.countLewatAkhir} lewat jatuh tempo akhir`}</small>}</div>
            {tunggakan.countPenunggak > 0 && <span className="hd-uang keluar">{fmt(tunggakan.totalNominal)}</span>}
          </div>
          {tunggakan.countPenunggak === 0 ? <div className="dash-lancar">Semua cicilan lancar</div> : (
            <>
              <ul className="hd-daftar">{tunggakan.warga.slice(0, 5).map(row => (
                <li key={row.warga_id}><div className="hd-baris">
                  <span className="hd-isi"><b>{row.nama || '-'}</b><small>{row.kali} kali, terlambat {row.hariTerlambat} hari</small></span>
                  <span className="hd-uang keluar">{fmt(row.nominal)}</span>
                </div></li>
              ))}</ul>
              <button type="button" className="dash-teks" onClick={() => navigate('/simpan-pinjam')}>{tunggakan.warga.length > 5 ? `Lihat semua (${tunggakan.warga.length})` : 'Buka Simpan Pinjam'}</button>
            </>
          )}
        </section>
      )}

      {canSeeFinancialSummary && tampilkanPinjamanAktif && (
        <section className="hd-kartu" aria-label="Pinjaman aktif">
          <div className="dash-kepala"><h2>Pinjaman aktif</h2></div>
          {fin.activeLoans.length === 0 ? <div className="dash-ket">Tidak ada pinjaman aktif saat ini</div> : (
            <ul className="hd-daftar">{fin.activeLoans.slice(0, 5).map(l => (
              <li key={l.id}><div className="hd-baris">
                <span className="hd-isi"><b>{l.nama_peminjam}</b><small>{{ AKTIF: 'Aktif', TERLAMBAT: 'Terlambat', DISETUJUI: 'Disetujui' }[l.status]}</small></span>
                <span className="hd-uang sisa">{fmt(l.sisa)}</span>
              </div></li>
            ))}</ul>
          )}
          {fin.activeLoans.length > 5 && <button type="button" className="dash-teks" onClick={() => navigate('/pinjaman')}>Lihat semua ({fin.activeLoans.length})</button>}
        </section>
      )}
    </div>
  );
}
