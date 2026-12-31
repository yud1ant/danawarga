import { useMemo, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import useAppStore from '../store/appStore';
import { useShallow } from 'zustand/react/shallow';
import useAuthStore from '../store/authStore';
import { fmtMonth, genMonths, getEffectiveDawis, getUserEffectiveDawis, getBulanAwalTagihan } from '../utils';
import { DEFAULT_JENIS_IURAN } from '../constants';
import CustomSelect from '../components/CustomSelect';
import { uploadArchiveFile } from '../lib/mediaUpload';
import { getSpWithdrawalLiquidity } from '../lib/withdrawalLiquidity';
import { computeKasBulanan, txnMonth } from '../lib/laporan/kasBulanan';
import { computeSimpanPinjam } from '../lib/laporan/simpanPinjam';
import { computeArisanReport, visibleArisans } from '../lib/laporan/arisan';
import { computeTunggakanIuran } from '../lib/tunggakanIuran';
import {
  MAX_ARCHIVE_FILE_SIZE,
  buildArisanPdf,
  buildKasPdf,
  buildSpPdf,
  buildTunggakanPdf,
  downloadBlob,
  pdfContext,
} from '../lib/laporan/pdfLaporan';
import { isMasjid } from '../lib/masjid';
import LaporanJumatView from '../components/masjid/LaporanJumatView';
import { ArisanView, Chips, KasView, SpView, TunggakanView } from '../components/laporan/LaporanViews';

// Halaman Laporan: 4 jenis laporan (ANALISIS-REDESIGN-LAPORAN-2026-12-21.md).
// Hanya MEMBACA data. Satu-satunya tulisan: arsip PDF Kas yang diterbitkan (sama dengan dulu).

const JENIS = {
  jumat: { label: 'Laporan Jumat', desc: 'Kas Jumat pekan lalu sampai Kamis, PDF dan teks WA', icon: '🕌', bg: '#ecfdf5' },
  kas: { label: 'Kas bulanan', desc: 'Saldo semua dana kas, pemasukan per iuran, pengeluaran', icon: '💵', bg: '#eff6ff' },
  sp: { label: 'Simpan pinjam', desc: 'Dana SP, piutang, angsuran, simpanan anggota', icon: '🤝', bg: '#f0fdf4' },
  tunggakan: { label: 'Tunggakan', desc: 'Siapa belum bayar, per jenis iuran', icon: '⚠️', bg: '#fef2f2' },
  arisan: { label: 'Arisan', desc: 'Putaran, pemenang, setoran', icon: '🎲', bg: '#f5f3ff' },
};

const addMonths = (ym, delta) => {
  const [y, m] = ym.split('-').map(Number);
  const d = new Date(y, m - 1 + delta, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
};

export default function LaporanPage() {
  const { isAdmin, isBendahara, isKoordinator } = useOutletContext() || {};
  const isPengurus = !!(isAdmin || isBendahara);
  const {
    txns, payments, funds, loans, wargaList, familyGroups, settings, withdrawals, archives, arisans,
    activeCommunityId, addArchive, setToast, getFin, lunasiTalanganManual,
  } = useAppStore(useShallow(s => ({
    txns: s.txns, payments: s.payments, funds: s.funds, loans: s.loans, wargaList: s.wargaList, familyGroups: s.familyGroups,
    settings: s.settings, withdrawals: s.withdrawals, archives: s.archives, arisans: s.arisans,
    activeCommunityId: s.activeCommunityId, addArchive: s.addArchive, setToast: s.setToast, getFin: s.getFin,
    lunasiTalanganManual: s.lunasiTalanganManual,
  })));
  const { user } = useAuthStore();
  // getFin() menghitung dari isi store; dimemo per perubahan data supaya rumus laporan tidak diulang tiap render.
  const fin = useMemo(() => getFin(), [getFin, funds, loans, settings, txns, withdrawals, arisans]); // eslint-disable-line react-hooks/exhaustive-deps
  const financeFunds = useMemo(() => fin.funds || funds, [fin, funds]);
  const jenisIuran = settings?.jenis_iuran || DEFAULT_JENIS_IURAN;
  const spAktif = settings?.sp_aktif !== false;
  const masjid = isMasjid(settings);
  // Masjid tanpa iuran: tidak ada tunggakan, dan jenis iuran yang nol tidak perlu tampil.
  const tanpaIuran = masjid && settings?.iuran_aktif === false;
  const sebutanWarga = settings?.sebutan_anggota || 'Warga';
  const userWargaId = user?.id || user?.warga_id || '';

  const now = new Date();
  const curM = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;

  const myArisans = useMemo(() => visibleArisans(arisans || [], { isPengurus, wargaId: userWargaId }), [arisans, isPengurus, userWargaId]);

  // Jenis laporan per peran.
  const allowed = useMemo(() => {
    const list = masjid ? ['jumat', 'kas'] : ['kas'];
    if (isPengurus && spAktif) list.push('sp');
    if ((isPengurus || isKoordinator) && !tanpaIuran) list.push('tunggakan');
    if (myArisans.length > 0 && (isPengurus || !isKoordinator)) list.push('arisan');
    return list;
  }, [masjid, tanpaIuran, isPengurus, isKoordinator, spAktif, myArisans.length]);

  // /laporan?jenis=jumat (tombol di Home masjid) langsung membuka laporannya.
  const [jenis, setJenis] = useState(() => (new URLSearchParams(window.location.search).get('jenis') === 'jumat' ? 'jumat' : ''));
  const active = allowed.includes(jenis) ? jenis : '';
  // Tunggakan & arisan dilihat per bulan (sampai bulan X), bukan rentang.
  const perBulan = active === 'tunggakan' || active === 'arisan';

  // ── Periode ──
  const firstMonth = useMemo(() => {
    const months = (txns || []).map(txnMonth).filter(Boolean).sort();
    return months[0] || settings?.iuran_mulai || curM;
  }, [txns, settings?.iuran_mulai, curM]);
  const allMonths = useMemo(() => genMonths(firstMonth < curM ? firstMonth : curM), [firstMonth, curM]);
  const [preset, setPreset] = useState('bulan_ini');
  const [customStart, setCustomStart] = useState(curM);
  const [customEnd, setCustomEnd] = useState(curM);
  const presets = [
    { id: 'bulan_ini', label: 'Bulan ini', range: [curM, curM] },
    { id: 'bulan_lalu', label: 'Bulan lalu', range: [addMonths(curM, -1), addMonths(curM, -1)] },
    { id: 'tiga_bulan', label: '3 bulan', range: [addMonths(curM, -2), curM] },
    { id: 'tahun_ini', label: 'Tahun ini', range: [`${curM.slice(0, 4)}-01`, curM] },
    { id: 'pilih', label: 'Pilih sendiri', range: perBulan ? [customEnd, customEnd] : [customStart, customEnd < customStart ? customStart : customEnd] },
  ];
  const [startMonth, endMonth] = (presets.find(p => p.id === preset) || presets[0]).range;

  // ── Data per jenis (dihitung hanya saat jenisnya dibuka) ──
  const dataJumat = useMemo(() => ({ txns, financeFunds, funds, jenisIuran, arisans }), [txns, financeFunds, funds, jenisIuran, arisans]);
  const kas = useMemo(() => {
    if (active !== 'kas') return null;
    const hasil = computeKasBulanan({ txns, financeFunds, funds, settings, jenisIuran, arisans, wargaList, familyGroups, startMonth, endMonth });
    return tanpaIuran ? { ...hasil, pemasukanIuran: hasil.pemasukanIuran.filter(g => g.total > 0) } : hasil;
  }, [tanpaIuran, active, txns, financeFunds, funds, settings, jenisIuran, arisans, wargaList, familyGroups, startMonth, endMonth]);

  const sp = useMemo(() => (active === 'sp' ? computeSimpanPinjam({
    txns, financeFunds, funds, jenisIuran, loans, payments, withdrawals, wargaList, startMonth, endMonth,
  }) : null), [active, txns, financeFunds, funds, jenisIuran, loans, payments, withdrawals, wargaList, startMonth, endMonth]);

  const coordinatorDawis = isKoordinator ? getUserEffectiveDawis(user, wargaList, familyGroups, activeCommunityId) : '';
  const tunggakanScopeLabel = isPengurus
    ? 'Semua wilayah'
    : ((settings?.koordinator_list || []).find(k => k.id === coordinatorDawis)?.nama || `Koordinator ${coordinatorDawis || '-'}`);
  const tunggakanRows = useMemo(() => {
    if (active !== 'tunggakan') return [];
    // Sama dengan halaman Tunggakan: pengurus semua warga aktif berperan warga, koordinator wilayahnya.
    const scoped = isPengurus
      ? (wargaList || []).filter(w => w.aktif !== false && (w.roles || ['warga']).includes('warga'))
      : (wargaList || []).filter(w => getEffectiveDawis(w, familyGroups, wargaList) === coordinatorDawis && w.aktif !== false);
    const months = genMonths(getBulanAwalTagihan(settings, scoped)).filter(m => m <= endMonth);
    return computeTunggakanIuran({ warga: scoped, txns, settings, jenisIuran, arisans, familyGroups, months });
  }, [active, isPengurus, wargaList, familyGroups, coordinatorDawis, settings, endMonth, txns, jenisIuran, arisans]);

  const [arisanId, setArisanId] = useState('');
  const currentArisan = myArisans.find(a => a.id === arisanId) || myArisans[0] || null;
  const arisanReport = useMemo(() => (active === 'arisan' ? computeArisanReport({ arisan: currentArisan, txns, wargaList, month: endMonth }) : null), [active, currentArisan, txns, wargaList, endMonth]);

  // ── Laporan resmi yang sudah diterbitkan ──
  const published = useMemo(() => (archives || [])
    .filter(a => a?.metadata?.generatedFrom === 'laporan' && a.visibility !== 'private' && a.file?.url)
    .sort((a, b) => String(b.created_at || b.document_date || '').localeCompare(String(a.created_at || a.document_date || '')))
    .slice(0, 6), [archives]);

  // ── PDF ──
  const [sheetOpen, setSheetOpen] = useState(false);
  const [pdfMode, setPdfMode] = useState('summary');
  const [loading, setLoading] = useState(false);
  const canPublish = active === 'kas' && isPengurus;
  const hasModes = active === 'kas' || active === 'sp';

  const makePdf = () => {
    const ctx = pdfContext({ settings, user });
    const filePeriod = `${startMonth}${startMonth === endMonth ? '' : `-${endMonth}`}`;
    const modeSlug = pdfMode === 'summary' ? 'ringkas' : 'rinci';
    if (active === 'kas') return { ...buildKasPdf({ kas, mode: pdfMode, ctx }), filename: `laporan-kas-${modeSlug}-${filePeriod}.pdf` };
    if (active === 'sp') return { ...buildSpPdf({ sp, mode: pdfMode, ctx }), filename: `laporan-simpan-pinjam-${modeSlug}-${filePeriod}.pdf` };
    if (active === 'tunggakan') return { ...buildTunggakanPdf({ rows: tunggakanRows, sampaiLabel: fmtMonth(endMonth), scopeLabel: tunggakanScopeLabel, ctx }), filename: `laporan-tunggakan-${endMonth}.pdf` };
    if (active === 'arisan' && arisanReport) return { ...buildArisanPdf({ report: arisanReport, month: endMonth, ctx }), filename: `laporan-arisan-${endMonth}.pdf` };
    return null;
  };

  const handleDownload = () => {
    setLoading(true);
    setTimeout(() => {
      try {
        const result = makePdf();
        if (result) downloadBlob(result.blob, result.filename);
      } catch (error) {
        console.error('Gagal membuat PDF:', error);
        setToast('PDF gagal dibuat. Coba ulangi.', 'error');
      } finally {
        setLoading(false);
      }
    }, 50);
  };

  const handlePublish = () => {
    if (!canPublish || !kas) return;
    const reportKey = `laporan|kas|${pdfMode}|${startMonth}|${endMonth}`;
    const legacyKey = `laporan|${pdfMode}|${startMonth}|${endMonth}`;
    const revision = (archives || []).filter(item => [reportKey, legacyKey].includes(item.metadata?.reportKey)).length;
    const message = revision
      ? `Laporan periode dan jenis ini sudah pernah diterbitkan. Simpan sebagai Revisi ${revision}?`
      : 'Laporan ini akan diterbitkan ke arsip dan bisa diunduh semua ' + (masjid ? sebutanWarga.toLowerCase() : 'warga') + '. Lanjutkan?';
    if (!window.confirm(message)) return;
    setLoading(true);
    setTimeout(async () => {
      try {
        const result = makePdf();
        if (result.blob.size > MAX_ARCHIVE_FILE_SIZE) throw new Error('Ukuran PDF melebihi batas arsip 5 MB.');
        const file = new File([result.blob], result.filename, { type: 'application/pdf' });
        const uploaded = await uploadArchiveFile(file, { folder: 'danawarga/archives' });
        const modeLabel = pdfMode === 'summary' ? 'Ringkas' : 'Rinci';
        addArchive({
          title: `Laporan Kas - ${kas.periodLabel} - ${modeLabel}${revision ? ` (Revisi ${revision})` : ''}`,
          category: 'Laporan',
          document_date: pdfContext({ settings, user }).createdDate,
          visibility: 'public',
          description: `Dibuat dari menu Laporan oleh ${user?.nama || user?.name || 'Admin'}.`,
          file: uploaded,
          created_by: user?.id || user?.warga_id || '',
          created_by_name: user?.nama || user?.name || 'Admin',
          metadata: { generatedFrom: 'laporan', jenis: 'kas', reportKey, reportMode: pdfMode, startMonth, endMonth, revision },
        });
        setToast('Laporan resmi berhasil diterbitkan.');
        setSheetOpen(false);
      } catch (error) {
        console.error('Gagal menerbitkan laporan:', error);
        alert(error?.message || 'Laporan gagal diterbitkan. Coba ulangi.');
      } finally {
        setLoading(false);
      }
    }, 50);
  };

  const openJenis = (id) => {
    setJenis(id);
    setSheetOpen(false);
    setPdfMode('summary');
    window.scrollTo?.({ top: 0 });
  };

  // ── Halaman pembuka ──
  if (!active) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div style={{ fontSize: 14, fontWeight: 800, color: '#334155' }}>Mau lihat laporan apa?</div>
        {allowed.map(id => (
          <button
            key={id}
            type="button"
            className="card"
            onClick={() => openJenis(id)}
            style={{ display: 'flex', alignItems: 'center', gap: 12, padding: 14, textAlign: 'left', cursor: 'pointer', border: '1px solid #e2e8f0', width: '100%', font: 'inherit', color: 'inherit' }}
          >
            <span aria-hidden="true" style={{ width: 42, height: 42, borderRadius: 12, background: JENIS[id].bg, display: 'grid', placeItems: 'center', fontSize: 21, flex: 'none' }}>{JENIS[id].icon}</span>
            <span style={{ minWidth: 0 }}>
              <span style={{ display: 'block', fontWeight: 900, fontSize: 15, color: '#0f172a' }}>{JENIS[id].label}</span>
              <span style={{ display: 'block', fontSize: 12, color: '#64748b' }}>{JENIS[id].desc}</span>
            </span>
            <span style={{ marginLeft: 'auto', color: '#cbd5e1', fontSize: 18 }}>›</span>
          </button>
        ))}
        <div className="card" style={{ padding: 0, overflow: 'hidden', marginTop: 6 }}>
          <div style={{ padding: '12px 14px 8px', fontSize: 13, fontWeight: 900 }}>Laporan resmi yang sudah diterbitkan</div>
          {published.length === 0 && <div className="empty" style={{ padding: '10px 14px', borderTop: '1px solid #f1f5f9' }}>Belum ada laporan resmi.</div>}
          {published.map(item => (
            <a
              key={item.id}
              href={item.file.url}
              download={item.file?.filename || item.title}
              target="_blank"
              rel="noreferrer"
              style={{ display: 'flex', justifyContent: 'space-between', gap: 10, padding: '10px 14px', borderTop: '1px solid #f1f5f9', textDecoration: 'none', color: '#1e293b', fontSize: 13 }}
            >
              <span>📄 {item.title}</span>
              <span style={{ color: '#1d4ed8', fontWeight: 800, whiteSpace: 'nowrap' }}>Unduh</span>
            </a>
          ))}
        </div>
      </div>
    );
  }

  if (active === 'jumat') return <LaporanJumatView data={dataJumat} settings={settings} user={user} setToast={setToast} onBack={() => setJenis('')} />;

  // ── Isi satu jenis laporan ──
  const periodChips = perBulan
    ? presets.filter(p => ['bulan_ini', 'bulan_lalu', 'pilih'].includes(p.id))
    : presets;
  const monthOptions = allMonths.filter(m => m <= curM).map(m => ({ id: m, nama: fmtMonth(m) }));

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <button type="button" onClick={() => setJenis('')} aria-label="Kembali ke daftar laporan" className="btn-sm btn-ghost" style={{ padding: '6px 10px' }}>←</button>
        <div style={{ fontSize: 16, fontWeight: 900, color: '#0f172a' }}>{JENIS[active].icon} {JENIS[active].label}</div>
      </div>

      <Chips items={periodChips.map(p => ({ id: p.id, label: p.label }))} value={periodChips.some(p => p.id === preset) ? preset : 'bulan_ini'} onChange={setPreset} />
      {preset === 'pilih' && (
        <div className="card" style={{ display: 'flex', gap: 10, padding: '10px 14px', position: 'relative', zIndex: 2 }}>
          {!perBulan && (
            <div style={{ flex: 1 }}>
              <CustomSelect label="Mulai" options={monthOptions} value={customStart} onChange={val => { setCustomStart(val); if (customEnd < val) setCustomEnd(val); }} />
            </div>
          )}
          <div style={{ flex: 1 }}>
            <CustomSelect label={active === 'tunggakan' ? 'Sampai bulan' : (perBulan ? 'Bulan' : 'Sampai')} options={monthOptions.filter(m => perBulan || m.id >= customStart)} value={perBulan ? customEnd : (customEnd < customStart ? customStart : customEnd)} onChange={setCustomEnd} />
          </div>
        </div>
      )}
      {!perBulan && (
        <div style={{ fontSize: 12, color: '#64748b', fontWeight: 700 }}>
          Periode {startMonth === endMonth ? fmtMonth(startMonth) : `${fmtMonth(startMonth)} s/d ${fmtMonth(endMonth)}`}
        </div>
      )}

      {active === 'arisan' && myArisans.length > 1 && (
        <Chips items={myArisans.map(a => ({ id: a.id, label: a.nama || 'Arisan' }))} value={currentArisan?.id} onChange={setArisanId} />
      )}

      {active === 'kas' && kas && <KasView kas={kas} sebutanWarga={sebutanWarga} judulMasuk={masjid ? 'Pemasukan per jenis' : undefined} />}
      {active === 'sp' && sp && (
        <SpView
          sp={sp}
          txns={txns}
          withdrawals={withdrawals}
          financeFunds={financeFunds}
          kasSp={getSpWithdrawalLiquidity(fin, withdrawals).availableCash}
          isAdmin={isAdmin}
          onLunasi={lunasiTalanganManual}
          endMonth={endMonth}
          wName={id => (wargaList || []).find(x => x.id === id)?.nama || '-'}
          fundNames={Object.fromEntries([...(funds || []).map(f => [f.id, f.nama]), ['SP', 'Simpan Pinjam']])}
          sebutanWarga={sebutanWarga}
        />
      )}
      {active === 'tunggakan' && (
        <TunggakanView
          rows={tunggakanRows}
          jenisIuran={jenisIuran}
          scopeLabel={tunggakanScopeLabel}
          sampaiLabel={fmtMonth(endMonth)}
          organizationName={settings?.nama_komunitas || settings?.nama_rt || 'komunitas'}
          onToast={setToast}
        />
      )}
      {active === 'arisan' && <ArisanView report={arisanReport} month={endMonth} />}

      {/* Tombol PDF menempel di bawah */}
      <div style={{ position: 'sticky', bottom: 'calc(env(safe-area-inset-bottom, 0px) + 76px)', zIndex: 5, marginTop: 4 }}>
        {sheetOpen && (
          <div className="card" style={{ marginBottom: 8, padding: 14, border: '1px solid #cbd5e1', boxShadow: '0 12px 32px rgba(15,23,42,.18)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
              <span style={{ fontWeight: 900, fontSize: 14 }}>Buat PDF {JENIS[active].label.toLowerCase()}</span>
              <button type="button" className="btn-sm btn-ghost" onClick={() => setSheetOpen(false)} aria-label="Tutup">✕</button>
            </div>
            {hasModes && (
              <div style={{ marginBottom: 12 }}>
                <Chips items={[{ id: 'summary', label: 'Ringkas' }, { id: 'detail', label: 'Rinci' }]} value={pdfMode} onChange={setPdfMode} />
                <div style={{ fontSize: 11, color: '#64748b', marginTop: 6 }}>
                  {active === 'kas'
                    ? (pdfMode === 'summary' ? 'Ringkasan, penerimaan per jenis iuran, dan rincian pengeluaran.' : 'Seperti Ringkas, ditambah rincian setiap penerimaan.')
                    : (pdfMode === 'summary' ? 'Ringkasan dana SP, pinjaman berjalan, dan simpanan anggota.' : 'Seperti Ringkas, ditambah rincian pengeluaran dana SP.')}
                </div>
              </div>
            )}
            {active === 'tunggakan' && <div style={{ fontSize: 11, color: '#64748b', marginBottom: 12 }}>Dokumen internal pengurus, hanya bisa diunduh.</div>}
            <div style={{ display: 'grid', gridTemplateColumns: canPublish ? '1fr 1fr' : '1fr', gap: 8 }}>
              <button type="button" className="btn-ghost" onClick={handleDownload} disabled={loading} style={{ padding: '12px 8px', borderRadius: 10, fontWeight: 800 }}>
                {loading ? 'Memproses...' : '⬇ Unduh'}
              </button>
              {canPublish && (
                <button type="button" className="btn-primary" onClick={handlePublish} disabled={loading} style={{ padding: '12px 8px', borderRadius: 10, fontWeight: 800 }}>
                  {loading ? 'Memproses...' : 'Terbitkan ke warga'}
                </button>
              )}
            </div>
          </div>
        )}
        {!sheetOpen && (active !== 'arisan' || arisanReport) && (
          <button
            type="button"
            onClick={() => setSheetOpen(true)}
            style={{ width: '100%', background: '#1d4ed8', color: '#fff', padding: '13px 8px', borderRadius: 12, fontSize: 14, fontWeight: 800, border: 'none', cursor: 'pointer', boxShadow: '0 10px 24px rgba(29,78,216,.25)' }}
          >
            📄 Buat PDF
          </button>
        )}
      </div>
    </div>
  );
}
