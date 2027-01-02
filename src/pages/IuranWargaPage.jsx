import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import useAppStore from '../store/appStore';
import { useShallow } from 'zustand/react/shallow';
import useAuthStore from '../store/authStore';
import { fmt, fmtDate, fmtMonth, genMonths, bulanIniStr, getBulanAwalTagihan, resolveIuranNominal, stripBatchMarker } from '../utils';
import { DEFAULT_JENIS_IURAN } from '../constants';
import InfoPrivat from '../components/InfoPrivat';
import StatusLaporan from '../components/StatusLaporan';
import { iuranMenunggu } from '../lib/laporanSaya';
import { sisaIuranSaya } from '../lib/iuranSaya';
import { gabungBulan } from '../lib/gabungBulan';
import '../components/HalamanDaftar.css';
import './IuranWarga.css';

export default function IuranWargaPage() {
  const { txns, settings, wargaList, familyGroups, transferReports, arisans } = useAppStore(useShallow(s => ({ arisans: s.arisans, transferReports: s.transferReports, txns: s.txns, settings: s.settings, wargaList: s.wargaList, familyGroups: s.familyGroups })));
  const { user } = useAuthStore();
  const wargaData = wargaList?.find(w => (
    w.id === user?.warga_id
    || w.id === user?.id
    || (user?.account_id && w.account_id === user.account_id)
  ));
  const wargaId = wargaData?.id || user?.warga_id || user?.id;
  const ji = settings?.jenis_iuran || DEFAULT_JENIS_IURAN;
  const myFamily = (familyGroups || []).find(f =>
    f.admin_id === wargaId || (f.anggota || []).some(a => a.id === wargaId)
  );
  const isKepalaKeluarga = myFamily?.admin_id === wargaId;
  const kepalaKeluarga = myFamily ? wargaList.find(w => w.id === myFamily.admin_id) : null;
  const familyMembers = useMemo(() => (
    myFamily ? (myFamily.anggota || []).map(a => wargaList.find(w => w.id === a.id)).filter(Boolean) : []
  ), [myFamily, wargaList]);

  const currentYear = new Date().getFullYear();
  const bulanAwal = getBulanAwalTagihan(settings, [wargaData, ...familyMembers]);
  const startYear = parseInt(bulanAwal.split('-')[0]) || currentYear;
  const yearOptions = [];
  for (let y = currentYear; y >= Math.min(startYear, currentYear); y--) yearOptions.push(y);
  const [tahun, setTahun] = useState(currentYear);

  const iuranStats = useMemo(() => {
    if (!wargaData) return [];

    const targets = isKepalaKeluarga
      ? [
          { warga: wargaData, scope: 'kepala' },
          ...familyMembers.filter(m => m.id !== wargaId).map(m => ({ warga: m, scope: 'anggota' }))
        ]
      : [{ warga: wargaData, scope: 'self' }];

    return targets.flatMap(({ warga, scope }) => {
      return ji.map(j => {
        const appliesToKk = j?.berlaku_kk !== false;
        const appliesToAnggota = j?.berlaku_anggota === true;

        if (scope === 'kepala' && !appliesToKk) return null;
        if (scope === 'anggota' && !appliesToAnggota) return null;
        if (scope === 'self' && myFamily && !isKepalaKeluarga) return null;

        const aktif = warga?.iuran?.[j.id]?.aktif !== false;
        const nominal = resolveIuranNominal(warga, j);
        const myTxns = txns.filter(t => t.jenis_txn === 'IURAN' && t.dana === j.fund_id && t.warga_id === warga.id);
        const myTxnsYear = myTxns.filter(t => t.bulan?.startsWith(String(tahun)));
        const paid = new Set(myTxns.map(t => t.bulan).filter(Boolean));

        return {
          ...j,
          key: `${warga.id}__${j.id}`,
          aktif,
          scope,
          target_warga_id: warga.id,
          target_nama: warga.nama,
          nominal,
          myTxns,
          myTxnsYear,
          paid,
          totalBayar: myTxnsYear.reduce((s, t) => s + t.jumlah, 0)
        };
      }).filter(Boolean);
    });
  }, [ji, wargaData, txns, wargaId, tahun, myFamily, isKepalaKeluarga, familyMembers]);

  const menunggu = useMemo(() => iuranMenunggu({ transferReports, txns }), [transferReports, txns]);
  const myDonations = useMemo(() => (txns || [])
    .filter(txn => txn?.jenis === 'MASUK'
      && (txn?.warga_id === wargaId || txn?.metadata?.target_warga_id === wargaId)
      && (
        txn?.metadata?.kontribusi?.jenis === 'DONASI'
        || (txn?.jenis_txn === 'LAIN_LAIN' && txn?.dana === 'DONASI')
      ))
    .sort((a, b) => String(b.tanggal || '').localeCompare(String(a.tanggal || ''))), [txns, wargaId]);

  const data = {
    warga: [wargaData, ...(isKepalaKeluarga ? familyMembers.filter(m => m.id !== wargaId) : [])],
    txns, settings, jenisIuran: ji, arisans, familyGroups, menunggu,
  };
  return (
    <IsiIuran iuranStats={iuranStats} myDonations={myDonations} data={data} bulanAwal={bulanAwal}
      tahun={tahun} yearOptions={yearOptions} onTahun={setTahun} kepala={myFamily && !isKepalaKeluarga ? kepalaKeluarga?.nama || 'kepala keluarga' : ''} />
  );
}

function IsiIuran({ iuranStats, myDonations, data, bulanAwal, tahun, yearOptions, onTahun, kepala }) {
  const navigate = useNavigate();
  const [bulanBuka, setBulanBuka] = useState('');
  const [donasiBuka, setDonasiBuka] = useState(false);
  const allMonths = genMonths(bulanAwal);
  const aktifStats = iuranStats.filter(s => s.aktif && s.nominal > 0);
  const visibleStats = iuranStats.filter(s => (
    (s.aktif && s.nominal > 0) || s.myTxnsYear.length > 0
  ));
  const showPayButton = aktifStats.length > 0;
  const totalDonations = myDonations.reduce((total, txn) => total + Number(txn.jumlah || 0), 0);

  // Sisa semua tahun, bukan hanya tahun yang dipilih, supaya tidak tertulis lunas saat tahun lalu masih kurang.
  const bulanIni = bulanIniStr();
  const sisa = sisaIuranSaya({ ...data, baris: aktifStats, months: allMonths.filter(m => m <= bulanIni) });
  const ringkas = isi => {
    const nama = [...new Set(isi.map(x => x.baris.nama))];
    return `${nama.length > 3 ? `${nama.length} jenis iuran` : nama.join(', ')}, ${gabungBulan(isi.map(x => x.bulan))}`;
  };
  const pernahBayar = iuranStats.some(s => s.myTxns.length > 0);
  const totalTahun = visibleStats.reduce((n, s) => n + s.totalBayar, 0);
  const sudahBayar = visibleStats.filter(s => s.myTxnsYear.length > 0);
  // Bulan yang belum tiba hanya tampil bila sudah dibayar di muka.
  const daftarBulan = allMonths.filter(m => m.startsWith(String(tahun))).map(m => ({
    m,
    lunas: visibleStats.filter(s => s.paid.has(m)),
    belum: sisa.belum.filter(x => x.bulan === m),
    diperiksa: sisa.diperiksa.filter(x => x.bulan === m),
  })).filter(b => b.m <= bulanIni || b.lunas.length > 0);
  const namaIuran = b => `${b.nama}${b.scope === 'anggota' ? `, ${b.target_nama}` : ''}`;
  const bayar = () => navigate('/transaksi', { state: { openWizard: true } });

  return (
    <div className="iur">
      <header className="hd-kepala">
        <h1>Iuran saya</h1>
        <select className="iur-tahun" aria-label="Pilih tahun" value={tahun} onChange={e => { onTahun(+e.target.value); setBulanBuka(''); }}>{yearOptions.map(y => <option key={y} value={y}>{y}</option>)}</select>
      </header>
      <StatusLaporan />

      {visibleStats.length === 0 ? (
        <section className="hd-kartu iur-kosong">
          <b>Belum ada iuran yang wajib Anda bayar</b>
          <p>
            {kepala
              ? `Kewajiban iuran keluarga Anda kemungkinan ditagihkan lewat akun ${kepala}, atau admin belum menetapkan jenis iuran untuk akun Anda.`
              : 'Kemungkinan akun Anda tidak memiliki kewajiban iuran, atau admin belum menetapkan jenis iuran untuk akun Anda.'}
          </p>
          Jika Anda merasa wajib membayar iuran, atau ingin ikut berkontribusi, silakan hubungi admin/pengurus komunitas.
        </section>
      ) : (
        <section className="hd-kartu iur-status" aria-label="Status iuran">
          {sisa.belum.length > 0 ? (
            <>
              <small>Belum dibayar</small>
              <b className="belum">{fmt(sisa.totalBelum)}</b>
              <small>{ringkas(sisa.belum)}</small>
              {sisa.diperiksa.length > 0 && <small>{fmt(sisa.totalDiperiksa)} lagi sedang diperiksa pengurus.</small>}
            </>
          ) : sisa.diperiksa.length > 0 ? (
            <><b className="periksa">Sedang diperiksa pengurus</b><small>{fmt(sisa.totalDiperiksa)}, {ringkas(sisa.diperiksa)}</small></>
          ) : showPayButton && pernahBayar ? (
            <><b>Iuran Anda sudah lunas</b><small>Terima kasih, tidak ada iuran yang kurang sampai {fmtMonth(bulanIni)}.</small></>
          ) : (
            <><b className="kosong">Tidak ada tagihan saat ini</b><small>Tidak ada iuran yang perlu dibayar sampai {fmtMonth(bulanIni)}.</small></>
          )}
          {showPayButton && <button type="button" className={sisa.belum.length > 0 ? 'hd-buat' : 'hd-garis'} onClick={bayar}>{sisa.belum.length > 0 || !pernahBayar ? 'Bayar iuran' : 'Bayar lagi'}</button>}
        </section>
      )}

      {visibleStats.length > 0 && (
        <section className="hd-kartu" aria-label="Status per bulan">
          <div className="iur-kepala"><h2>Status per bulan</h2></div>
          <ul className="hd-daftar">
            {daftarBulan.length === 0 && <li className="hd-kosong">Tidak ada data iuran untuk tahun {tahun}</li>}
            {daftarBulan.map(({ m, lunas, belum, diperiksa }) => {
              const semua = lunas.length + belum.length + diperiksa.length, terbuka = bulanBuka === m;
              const [jenis, teks] = !semua ? ['', 'Tidak ditagih'] : belum.length ? ['belum', `${belum.length} belum`] : diperiksa.length ? ['periksa', 'Diperiksa'] : ['lunas', 'Lunas'];
              const isi = <><span className="hd-isi"><b>{fmtMonth(m)}</b>{semua > 0 && <small>{lunas.length} dari {semua} iuran lunas</small>}</span><span className={`iur-tanda ${jenis}`}>{teks}</span></>;
              if (!semua) return <li key={m}><div className="hd-baris">{isi}</div></li>;
              return (
                <li key={m}>
                  <button type="button" className="hd-baris iur-buka" aria-expanded={terbuka} onClick={() => setBulanBuka(terbuka ? '' : m)}>{isi}<span className="hd-panah" aria-hidden="true">›</span></button>
                  {terbuka && (
                    <ul className="iur-rinci">
                      {belum.map(x => <li key={x.key}><span>{namaIuran(x.baris)}<small className="belum">Belum dibayar</small></span><b>{fmt(x.nominal)}</b></li>)}
                      {diperiksa.map(x => <li key={x.key}><span>{namaIuran(x.baris)}<small className="periksa">Sedang diperiksa pengurus</small></span><b>{fmt(x.nominal)}</b></li>)}
                      {lunas.flatMap(s => s.myTxns.filter(t => t.bulan === m).map(t => (
                        <li key={t.id}><span>{namaIuran(s)}<small>{fmtDate(t.tanggal)}{t.keterangan?.includes('[Transfer]') ? ', Transfer' : ''}</small></span><b>{fmt(t.jumlah)}</b></li>
                      )))}
                    </ul>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {visibleStats.length > 0 && (
        <section className="hd-kartu" aria-label={`Sudah dibayar tahun ${tahun}`}>
          <div className="iur-kepala"><h2>Sudah dibayar tahun {tahun}</h2><span className="hd-uang sisa">{fmt(totalTahun)}</span></div>
          {sudahBayar.length > 0 && <ul className="hd-daftar">{sudahBayar.map(s => (
            <li key={s.key}><div className="hd-baris">
              <span className="hd-isi"><b>{namaIuran(s)}</b><small>{new Set(s.myTxnsYear.map(t => t.bulan)).size} bulan</small></span>
              <span className="hd-uang sisa">{fmt(s.totalBayar)}</span>
            </div></li>
          ))}</ul>}
        </section>
      )}

      {myDonations.length > 0 && (
        <section className="hd-kartu" aria-label="Donasi saya">
          <div className="hd-daftar">
            <button type="button" className="hd-baris iur-buka" aria-expanded={donasiBuka} onClick={() => setDonasiBuka(b => !b)}>
              <span className="hd-isi"><b>Donasi saya</b><small>{myDonations.length} kali, semua tahun</small></span>
              <span className="hd-uang sisa">{fmt(totalDonations)}</span><span className="hd-panah" aria-hidden="true">›</span>
            </button>
          </div>
          {donasiBuka && <ul className="iur-rinci">{myDonations.map(t => <li key={t.id}><span>{stripBatchMarker(t.keterangan) || 'Donasi'}<small>{fmtDate(t.tanggal)}</small></span><b>{fmt(t.jumlah)}</b></li>)}</ul>}
        </section>
      )}
      <InfoPrivat halaman="iuran" />
    </div>
  );
}
