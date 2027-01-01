import { useState, useEffect, useMemo, useRef } from 'react';
import { bungaJatuhTempo } from '../lib/bungaPinjaman';
import { useOutletContext, useLocation } from 'react-router-dom';
import useAppStore from '../store/appStore';
import { useShallow } from 'zustand/react/shallow';
import useAuthStore from '../store/authStore';
import { fmt, fmtDate, genMonths, genMonthsForYear, getIuranStartMonth, uid, compressImage, resolveImageUrl, resolveIuranNominal, getArisanParticipantDue, getArisanParticipantSlots, isLoanAdminFeePaid, getBulanAwalTagihan, getTunggakanLama } from '../utils';
import useUnggahBukti from '../lib/useUnggahBukti';
import { setoranDariItem } from '../lib/laporanTransfer';
import ConfirmActionModal from '../components/ConfirmActionModal';
import { DEFAULT_JENIS_IURAN } from '../constants';
import { notifyApprovers } from '../lib/pushNotifications';
import CustomSelect from '../components/CustomSelect';
import IuranMonthPicker from '../components/IuranMonthPicker';
import { payableIuranSelection } from '../lib/iuranMonthSelection';
import './TransferPaymentPage.css';
import { isMasjid } from '../lib/masjid';
import RupiahInput from '../components/RupiahInput';
import KembaliTutup from '../components/KembaliTutup';
import BelumAdaRekening from '../components/BelumAdaRekening';
import { adaTujuanBayar } from '../lib/tujuanBayar';
import { labelItem } from '../lib/ringkasBulan';
import usePenjagaPerubahan from '../lib/usePenjagaPerubahan';

const PaymentIcon = ({ type }) => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true" style={{ flexShrink: 0 }}>
    {type === 'savings' ? (
      <>
        <path d="M5 11h14v8H5z" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
        <path d="M7 11V8a5 5 0 0 1 10 0v3" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        <path d="M12 14v2" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      </>
    ) : (
      <>
        <path d="M4 7h16v12H4z" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
        <path d="M7 7V5h10v2" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M8 12h8M8 15h5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      </>
    )}
  </svg>
);

const normalizeTransferStatus = (status = '') => String(status || '').trim().toUpperCase().replace(/\s+/g, '_');
const parseNominal = (value) => parseInt((value || '').toString().replace(/\D/g, ''), 10) || 0;
const isReportTxn = (txn, reportId) => {
  if (!reportId) return false;
  const marker = `[TR:${reportId}]`;
  return txn?.source_report_id === reportId
    || txn?.metadata?.source_report_id === reportId
    || String(txn?.keterangan || '').includes(marker);
};

export default function TransferPaymentPage() {
  const { txns, loans, payments, settings, transferReports, simpanDrafLaporan, kirimLaporanTransfer, deleteTransferReport, wargaList, familyGroups, arisans, activeCommunityId } = useAppStore(useShallow(s => ({ txns: s.txns, loans: s.loans, payments: s.payments, settings: s.settings, transferReports: s.transferReports, simpanDrafLaporan: s.simpanDrafLaporan, kirimLaporanTransfer: s.kirimLaporanTransfer, deleteTransferReport: s.deleteTransferReport, wargaList: s.wargaList, familyGroups: s.familyGroups, arisans: s.arisans, activeCommunityId: s.activeCommunityId })));
  const { user, tenant_id: authTenantId } = useAuthStore();
  const location = useLocation();
  const spAktif = settings?.sp_aktif !== false;
  const adaTujuan = adaTujuanBayar(settings);
  
  const isAnak = user?.role === 'penabung';
  const initialMode = location.state?.mode || (isAnak ? 'tabungan' : 'multi');
  const [viewMode, setViewMode] = useState(!spAktif && initialMode === 'tabungan' ? 'multi' : initialMode); // multi or tabungan
  const [step, setStep] = useState('pilih'); // pilih → qris → upload → done
  const [items, setItems] = useState([]); // [{jenis,label,nominal,meta}]
  const [memberSavings, setMemberSavings] = useState({}); // { [wargaId]: nominalString }
  const [loanPayments, setLoanPayments] = useState({}); // { [loanId]: nominalString }
  const [donationAmount, setDonationAmount] = useState('');
  const [donationDescription, setDonationDescription] = useState('');
  const { bukti, mengunggah, galatUnggah, pilihFoto, pasangBukti, batalkanUnggah } = useUnggahBukti('danawarga/bukti');
  const [draftId, setDraftId] = useState(null);
  const [mengubah, setMengubah] = useState(false); // sedang mengubah isi draf yang sudah ada
  const [mengirim, setMengirim] = useState(false);
  const [galatKirim, setGalatKirim] = useState('');
  const [hapusId, setHapusId] = useState(null);
  const [selectedTr, setSelectedTr] = useState(null);
  const currentYear = new Date().getFullYear();
  const [paymentYear, setPaymentYear] = useState(() => (Number(String(settings?.iuran_mulai || '').slice(0, 4)) > currentYear ? currentYear + 1 : currentYear));

  const TrDetailModal = ({ item, onClose }) => {
    if (!item) return null;
    return (
      <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,.5)', zIndex: 1050, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
        <KembaliTutup onTutup={onClose} />
        <div className="card" style={{ width: '100%', maxWidth: 360, padding: 20 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 16 }}>
            <div style={{ fontWeight: 800, fontSize: 16 }}>Rincian Laporan</div>
            <button onClick={onClose} style={{ border: 'none', background: 'none', fontSize: 20, cursor: 'pointer' }}>×</button>
          </div>
          <div style={{ marginBottom: 16 }}>
            <div style={{ fontSize: 11, color: '#64748b', marginBottom: 4 }}>Daftar Item:</div>
            {item.items?.map((it, i) => (
              <div key={i} style={{ fontSize: 13, display: 'flex', justifyContent: 'space-between', padding: '4px 0', borderBottom: '1px solid #f1f5f9' }}>
                <span>
                  {labelItem(it)}
                  {it.meta?.slots > 1 && (
                    <span style={{ display: 'block', fontSize: 10, color: '#64748b', marginTop: 2 }}>
                      {fmt(it.meta.nominal_per_slot || 0)} x {it.meta.slots} slot/nama
                    </span>
                  )}
                </span>
                <span>{fmt(it.nominal)}</span>
              </div>
            ))}
            <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 800, fontSize: 14, marginTop: 8 }}>
              <span>TOTAL</span><span>{fmt(item.total)}</span>
            </div>
          </div>
          {item.bukti && (
            <div style={{ marginBottom: 16 }}>
              <div style={{ fontSize: 11, color: '#64748b', marginBottom: 6 }}>Bukti Transfer:</div>
              <img src={resolveImageUrl(item.bukti)} style={{ width: '100%', borderRadius: 8, border: '1px solid #e2e8f0' }} alt="Bukti" />
            </div>
          )}
          <button className="btn-primary btn-block" onClick={onClose}>Tutup</button>
        </div>
      </div>
    );
  };

  const ji = settings?.jenis_iuran || DEFAULT_JENIS_IURAN;
  const arisanByFund = useMemo(() => {
    const map = new Map();
    (arisans || []).forEach(a => {
      const fundId = a.fund_id || (a.id ? `FUND-${a.id}` : '');
      if (fundId) map.set(fundId, a);
    });
    return map;
  }, [arisans]);
  const wargaData = wargaList.find(w => w.id === (user?.warga_id || user?.id));
  const months = useMemo(() => (
    paymentYear === currentYear
      ? genMonths(getBulanAwalTagihan(settings, wargaList))
      : genMonthsForYear(settings?.iuran_mulai || '2025-01', paymentYear)
  ), [settings, wargaList, paymentYear, currentYear]);
  // Kedua pilihan periode sekaligus, supaya centang di tahun lain tetap terhitung saat periodenya diganti.
  const semuaBulan = useMemo(() => [...new Set([
    ...genMonthsForYear(settings?.iuran_mulai || '2025-01', currentYear + 1),
    ...genMonths(getBulanAwalTagihan(settings, wargaList)),
  ])], [settings, wargaList, currentYear]);

  const realWargaId = user?.warga_id || user?.id;
  const currentTenantId = authTenantId && authTenantId !== 'default' && authTenantId !== 'local' ? authTenantId : activeCommunityId;
  const myFamily = familyGroups.find(f =>
    f.admin_id === (user?.id || realWargaId) ||
    f.anggota.some(a => a.id === realWargaId || a.id === user?.id)
  );
  const hasFamily = !!myFamily;
  const isKepalaKeluarga = myFamily?.admin_id === realWargaId || myFamily?.admin_id === user?.id;
  const familyMembers = hasFamily
    ? (myFamily.anggota || [])
      .filter(m => m.status === 'active' && (!m.hidden || m.id === realWargaId || m.id === user?.id))
      .map(m => wargaList.find(w => w.id === m.id))
      .filter(Boolean)
    : [];

  // My active loans
  const myLoans = loans.filter(l => l.warga_id === realWargaId && ['AKTIF', 'TERLAMBAT'].includes(l.status));
  const calcAdminFee = (loan) => {
    if (!settings?.admin_fee_aktif) return 0;
    const baseFee = Number(loan?.admin_fee) || 0;
    if (baseFee > 0 && loan?.admin_fee_lunas !== true) return baseFee;

    const isInitialLoan = loan?.is_initial_loan === true
      || /pinjaman sebelum sistem/i.test(loan?.tujuan || '')
      || /migrasi pinjaman awal/i.test(loan?.keterangan || '');
    const hasAdminPayment = isLoanAdminFeePaid(loan, payments, txns);

    if (!isInitialLoan || hasAdminPayment) return 0;
    const calculated = Math.round((Number(loan?.jumlah) || 0) * ((settings?.admin_fee_persen || 0) / 100));
    return Math.max(calculated, Number(settings?.admin_fee_minimal) || 0);
  };
  const pendingLoanPaymentIds = useMemo(() => {
    const ids = new Set();
    (transferReports || [])
      .filter(r => normalizeTransferStatus(r.status) === 'MENUNGGU_KONFIRMASI' && !(txns || []).some(txn => isReportTxn(txn, r.id)))
      .forEach(r => (r.items || []).forEach(it => {
        if (it.jenis === 'angsuran' && it.meta?.loan_id) ids.add(it.meta.loan_id);
      }));
    return ids;
  }, [transferReports, txns]);
  
  // My existing drafts
  const myDrafts = transferReports.filter(r => r.warga_id === realWargaId && normalizeTransferStatus(r.status) === 'DRAFT');
  const myPending = transferReports.filter(r => r.warga_id === realWargaId && normalizeTransferStatus(r.status) === 'MENUNGGU_KONFIRMASI');
  const pendingIuranMonths = useMemo(() => {
    const map = new Map();
    (transferReports || [])
      .filter(r => normalizeTransferStatus(r.status) === 'MENUNGGU_KONFIRMASI')
      .forEach(r => {
        (r.items || [])
          .filter(it => it.jenis === 'iuran')
          .forEach(it => {
            const targetWargaId = it.meta?.target_warga_id || r.warga_id;
            const fundId = it.meta?.dana;
            if (!targetWargaId || !fundId) return;
            const key = `${targetWargaId}__${fundId}`;
            const months = map.get(key) || new Set();
            (it.meta?.bulan || []).forEach(month => months.add(month));
            map.set(key, months);
          });
      });
    return map;
  }, [transferReports]);

  // Load draft
  const loadDraft = r => {
    setDraftId(r.id); setItems(r.items || []); pasangBukti(r.bukti || '');
    setMengubah(false); setGalatKirim('');
    const sm = {};
    (r.items || []).filter(it => it.jenis === 'iuran').forEach(it => {
      const key = it.meta?.selection_key || `${it.meta?.target_warga_id || realWargaId}__${it.meta?.jenis_id}`;
      sm[key] = it.meta?.bulan || [];
    });
    const lp = {};
    (r.items || []).filter(it => it.jenis === 'angsuran' && it.meta?.loan_id).forEach(it => {
      lp[it.meta.loan_id] = String(Number(it.nominal) || '');
    });
    const donationItem = (r.items || []).find(it => it.jenis === 'donasi');
    setSelMonths(sm);
    const draftYears = Object.values(sm).flat().map(month => Number(String(month).slice(0, 4))).filter(Number.isInteger);
    setPaymentYear(draftYears.some(year => year === currentYear + 1) ? currentYear + 1 : currentYear);
    setLoanPayments(lp);
    setMemberSavings(setoranDariItem(r.items));
    setDonationAmount(donationItem ? String(Number(donationItem.nominal) || '') : '');
    setDonationDescription(donationItem?.meta?.keterangan || '');
    const adaItem = r.items?.length > 0;
    if (!adaItem) setMengubah(true);
    // Fotonya sudah ada: tinggal dikirim, jadi langsung ke langkah terakhir.
    setStep(!adaItem ? 'pilih' : (r.bukti ? 'upload' : 'qris'));
  };

  const kosongkanForm = () => {
    setStep('pilih');
    setMengubah(false);
    setGalatKirim('');
    setItems([]);
    pasangBukti('');
    setSelMonths({});
    setMemberSavings({});
    setLoanPayments({});
    setDonationAmount('');
    setDonationDescription('');
    setDraftId(null);
  };

  const mulaiUbah = () => {
    const punyaLain = items.some(it => ['iuran', 'angsuran', 'donasi'].includes(it.jenis));
    if (spAktif && !punyaLain) setViewMode('tabungan');
    else if (!isAnak) setViewMode('multi');
    setMengubah(true);
    setStep('pilih');
  };

  const hapusLaporan = () => {
    const id = hapusId;
    setHapusId(null);
    if (!id) return;
    deleteTransferReport(id);
    if (id === draftId) kosongkanForm();
  };

  const total = items.reduce((s, it) => s + it.nominal, 0);

  const isiLaporan = (id, daftarItem) => ({
    id, warga_id: realWargaId, nama: user.nama, items: daftarItem, bukti,
    total: daftarItem.reduce((s, it) => s + it.nominal, 0),
    created_at: transferReports.find(r => r.id === id)?.created_at || new Date().toISOString(),
    tenant_id: currentTenantId,
  });

  const saveDraft = (extraFields = {}) => {
    const id = draftId || uid();
    const currentItems = extraFields.items || items;
    const validItems = currentItems.filter(it => it.nominal > 0);
    const tot = validItems.reduce((s, it) => s + it.nominal, 0);
    if (tot === 0 && !extraFields.bukti) return draftId || id;
    simpanDrafLaporan({ ...isiLaporan(id, validItems), bukti: extraFields.bukti || bukti });
    setDraftId(id);
    return id;
  };

  const submitBukti = async () => {
    if (mengirim || mengunggah) return;
    setGalatKirim('');
    if (!currentTenantId || currentTenantId === 'default' || currentTenantId === 'local') {
      return alert('Komunitas belum terbaca. Silakan kembali ke Hub lalu buka komunitas lagi sebelum mengirim bukti transfer.');
    }
    if (!bukti) return alert('Upload foto bukti transfer terlebih dahulu');
    if (items.length === 0) return alert('Pilih minimal satu item pembayaran');
    const blockedLoanItem = items.find(it => {
      if (it.jenis !== 'angsuran') return false;
      const loan = loans.find(l => l.id === it.meta?.loan_id);
      const sisa = Number(loan?.sisa) || 0;
      return !loan || !['AKTIF', 'TERLAMBAT'].includes(loan.status) || Number(it.nominal) > sisa
        || (transferReports || []).some(r => (
          r.id !== draftId
          && normalizeTransferStatus(r.status) === 'MENUNGGU_KONFIRMASI'
          && !(txns || []).some(txn => isReportTxn(txn, r.id))
          && (r.items || []).some(reportItem => reportItem.jenis === 'angsuran' && reportItem.meta?.loan_id === it.meta?.loan_id)
        ));
    });
    if (blockedLoanItem) return alert('Ada angsuran yang sudah berubah atau sedang menunggu approval. Refresh halaman lalu isi ulang nominal angsuran.');
    const blockedItem = items.find(it => {
      if (it.jenis !== 'iuran') return false;
      const targetWargaId = it.meta?.target_warga_id || realWargaId;
      const fundId = it.meta?.dana;
      const bulanList = it.meta?.bulan || [];
      return bulanList.some(bulan => (
        txns.some(t => t.jenis_txn === 'IURAN' && t.dana === fundId && t.warga_id === targetWargaId && t.bulan === bulan)
        || (transferReports || []).some(r => (
          r.id !== draftId
          && normalizeTransferStatus(r.status) === 'MENUNGGU_KONFIRMASI'
          && (r.items || []).some(reportItem => (
            reportItem.jenis === 'iuran'
            && (reportItem.meta?.target_warga_id || r.warga_id) === targetWargaId
            && reportItem.meta?.dana === fundId
            && (reportItem.meta?.bulan || []).includes(bulan)
          ))
        ))
      ));
    });
    if (blockedItem) return alert('Ada iuran yang sudah dibayar atau sedang menunggu approval. Refresh halaman lalu pilih ulang bulan yang tersedia.');
    const id = draftId || uid();
    setDraftId(id);
    setMengirim(true);
    const hasil = await kirimLaporanTransfer({
      ...isiLaporan(id, items.filter(it => it.nominal > 0)),
      submitted_at: new Date().toISOString(),
    });
    setMengirim(false);
    if (!hasil.success) return setGalatKirim(hasil.msg);
    notifyApprovers({
      tenantId: currentTenantId,
      sender: user,
      roles: ['admin', 'bendahara'],
      title: 'Pembayaran Menunggu Konfirmasi',
      body: `${user?.nama || 'Warga'} mengirim bukti pembayaran ${fmt(total)}.`,
      url: '/transaksi',
    });
    
    // Kembali ke daftar, yang sekarang menampilkan laporan ini sebagai "Menunggu".
    kosongkanForm();
    useAppStore.getState().setToast('Laporan terkirim. Menunggu konfirmasi pengurus.');
  };

  const iuranTargets = (() => {
    const wargaAktif = (wargaData?.roles || ['warga']).includes('warga') || (user?.role === 'user');
    if (!wargaAktif || !wargaData) return [];
    if (isKepalaKeluarga) {
      return [
        { warga: wargaData, scope: 'kepala' },
        ...familyMembers.filter(m => m.id !== realWargaId).map(m => ({ warga: m, scope: 'anggota' }))
      ];
    }
    return [{ warga: wargaData, scope: 'self' }];
  })();

  const iuranItems = iuranTargets.flatMap(({ warga, scope }) => {
    const wargaAktif = (warga?.roles || ['warga']).includes('warga');
    if (!wargaAktif) return [];

    return ji.map(j => {
      const appliesToKk = j?.berlaku_kk !== false;
      const appliesToAnggota = j?.berlaku_anggota === true;
      const linkedArisan = arisanByFund.get(j.fund_id) || (j.arisan_id ? (arisans || []).find(a => a.id === j.arisan_id) : null);

      if (scope === 'kepala' && !appliesToKk) return null;
      if (scope === 'anggota' && !appliesToAnggota) return null;
      if (scope === 'self' && hasFamily && !isKepalaKeluarga) return null;
      if (linkedArisan?.status === 'CLOSED') return null;

      const arisanNominal = linkedArisan ? getArisanParticipantDue(linkedArisan, warga.id) : 0;
      if (linkedArisan && arisanNominal <= 0) return null;
      const arisanParticipant = linkedArisan
        ? (linkedArisan.participants || []).find(p => p.warga_id === warga.id && p.status === 'ACCEPTED')
        : null;
      const arisanSlots = arisanParticipant ? getArisanParticipantSlots(arisanParticipant) : 0;
      const arisanNominalPerSlot = Number(linkedArisan?.nominal || 0);
      const iuranAktif = linkedArisan ? true : warga?.iuran?.[j.id]?.aktif !== false;
      if (!iuranAktif) return null;

      const nom = linkedArisan ? arisanNominal : resolveIuranNominal(warga, j);
      if (nom <= 0) return null;

      const paid = new Set();
      if (linkedArisan) {
        const paidByMonth = {};
        txns
          .filter(t => t.jenis_txn === 'IURAN' && t.dana === j.fund_id && t.warga_id === warga.id && t.bulan)
          .forEach(t => { paidByMonth[t.bulan] = (paidByMonth[t.bulan] || 0) + (Number(t.jumlah) || 0); });
        Object.entries(paidByMonth).forEach(([bulan, total]) => {
          if (total >= nom) paid.add(bulan);
        });
      } else {
        txns
          .filter(t => t.jenis_txn === 'IURAN' && t.dana === j.fund_id && t.warga_id === warga.id && t.bulan)
          .forEach(t => paid.add(t.bulan));
      }
      const pending = pendingIuranMonths.get(`${warga.id}__${j.fund_id}`) || new Set();
      const unavailable = new Set([...paid, ...pending]);
      const arisanBillingStart = linkedArisan?.round_started_at ? String(linkedArisan.round_started_at).slice(0, 7) : '';
      // Iuran biasa mulai dari bulan mulai warga; arisan mengikuti putaran.
      const wargaStart = linkedArisan ? '' : getIuranStartMonth(warga, settings, j);
      const lama = linkedArisan ? [] : getTunggakanLama(warga, j);
      const billingMonths = semuaBulan.filter(m => (!arisanBillingStart || m >= arisanBillingStart) && (!wargaStart || m >= wargaStart || paid.has(m) || lama.includes(m)));
      const unpaid = billingMonths.filter(m => !unavailable.has(m));
      return {
        ...j,
        selectionKey: `${warga.id}__${j.id}`,
        target_warga_id: warga.id,
        target_nama: warga.nama,
        scope,
        allMonths: billingMonths,
        paid,
        pending,
        unpaid,
        nom,
        arisan: linkedArisan ? {
          arisan_id: linkedArisan.id,
          arisan_nama: linkedArisan.nama,
          round_no: Number(linkedArisan.current_round || 1),
          fund_id: linkedArisan.fund_id || `FUND-${linkedArisan.id}`,
          jenis_iuran_id: linkedArisan.jenis_iuran_id || j.id,
          slots: arisanSlots,
          nominal_per_slot: arisanNominalPerSlot,
          billing_start_month: arisanBillingStart,
        } : null,
      };
    }).filter(Boolean);
  });

  const [selMonths, setSelMonths] = useState({});
  const [keluar, setKeluar] = useState(null); // { lanjut } menunggu jawaban: keluar membuang isian
  const payableSelection = payableIuranSelection(iuranItems, selMonths);
  const selectedIuranCount = Object.values(payableSelection).flat().length;

  useEffect(() => {
    // No specific initialization needed for memberSavings, empty is fine
  }, [user]);

  const buildItems = () => {
    const its = [];
    iuranItems.forEach(j => {
      const sel = (payableSelection[j.selectionKey] || []);
      if (sel.length > 0) {
        const suffix = j.scope === 'anggota' ? ` - ${j.target_nama}` : '';
        const slotSuffix = j.arisan?.slots > 1 ? ` - ${j.arisan.slots} slot` : '';
        its.push({
          jenis: 'iuran',
          label: j.nama + suffix + slotSuffix + ' (' + sel.length + ' bln)',
          nominal: sel.length * j.nom,
          meta: {
            bulan: sel,
            dana: j.fund_id,
            jenis_id: j.id,
            target_warga_id: j.target_warga_id,
            target_nama: j.target_nama,
            selection_key: j.selectionKey,
            scope: j.scope,
            arisan_id: j.arisan?.arisan_id || null,
            arisan_nama: j.arisan?.arisan_nama || '',
            round_no: j.arisan?.round_no || null,
            slots: j.arisan?.slots || null,
            nominal_per_slot: j.arisan?.nominal_per_slot || null,
            fund_id: j.arisan?.fund_id || j.fund_id,
            jenis_iuran_id: j.arisan?.jenis_iuran_id || j.id,
          }
        });
      }
    });

    myLoans.forEach(loan => {
      const sisa = Number(loan.sisa) || 0;
      const nom = Math.min(parseNominal(loanPayments[loan.id]), sisa);
      if (nom > 0 && sisa > 0) {
        const adminFee = nom >= sisa ? calcAdminFee(loan) : 0;
        its.push({
          jenis: 'angsuran',
          label: `Angsuran: ${loan.tujuan || 'Pinjaman'} (${loan.nama_peminjam || user?.nama || 'Warga'})`,
          nominal: nom,
          meta: {
            loan_id: loan.id,
            min: 1,
            max: sisa,
            adminFeeFull: calcAdminFee(loan)
          }
        });
        const bunga = bungaJatuhTempo(loan, nom);
        if (bunga > 0) {
          its.push({
            jenis: 'bunga',
            label: `Bunga: ${loan.tujuan || 'Pinjaman'}`,
            nominal: bunga,
            meta: { loan_id: loan.id }
          });
        }
        if (adminFee > 0) {
          its.push({
            jenis: 'biaya_admin',
            label: 'Biaya Admin (Pelunasan)',
            nominal: adminFee,
            meta: { loan_id: loan.id }
          });
        }
      }
    });
    
    // Add Kas Keluarga
    if (spAktif) {
      const nomKeluarga = parseNominal(memberSavings['keluarga']);
      if (nomKeluarga > 0) {
        its.push({
          jenis: 'tabungan_keluarga',
          label: 'Setoran Kas Keluarga (Publik)',
          nominal: nomKeluarga,
          meta: { type: 'keluarga' }
        });
      }
    }

    // Add Kantong Impian
    if (spAktif && myFamily && myFamily.goals) {
      myFamily.goals.forEach(g => {
        const nomGoal = parseNominal(memberSavings[g.id]);
        if (nomGoal > 0) {
          its.push({
            jenis: 'simpanan_goal',
            label: `Setoran Kantong: ${g.nama}`,
            nominal: nomGoal,
            meta: { type: 'goal', goal_id: g.id, target_warga_id: realWargaId }
          });
        }
      });
    }

    // Add Member Savings (Pribadi)
    if (spAktif) {
      Object.entries(memberSavings).forEach(([key, val]) => {
        if (key === 'keluarga' || key.startsWith('goal_') || myFamily?.goals?.some(g => g.id === key)) return;
        const nom = parseNominal(val);
        if (nom > 0) {
          const targetWarga = wargaList.find(w => w.id === key);
          its.push({
            jenis: 'simpanan',
            label: `Setoran Tabungan Pribadi (${targetWarga?.nama || 'Warga'})`,
            nominal: nom,
            meta: { type: 'pribadi', target_warga_id: key }
          });
        }
      });
    }

    const donationNominal = parseNominal(donationAmount);
    if (donationNominal > 0) {
      const description = donationDescription.trim();
      its.push({
        jenis: 'donasi',
        label: description || 'Sumbangan sukarela',
        nominal: donationNominal,
        meta: {
          target_warga_id: realWargaId,
          keterangan: description,
        }
      });
    }
    return its;
  };

  // Pre-calculate status for button
  const hasIuran = selectedIuranCount > 0;
  const totalMemberSavings = Object.values(memberSavings || {}).reduce((s, v) => s + parseNominal(v), 0);
  const hasSimpanan = spAktif && totalMemberSavings > 0;
  const hasAngsuran = Object.values(loanPayments || {}).some(v => parseNominal(v) > 0);
  const hasDonation = parseNominal(donationAmount) > 0;
  const canProceed = hasIuran || hasSimpanan || hasAngsuran || hasDonation;

  // Semua yang masuk ke total, dari kedua tab.
  const isiSekarang = canProceed ? buildItems() : [];
  const hapusItem = it => {
    if (it.jenis === 'iuran') setSelMonths(prev => ({ ...prev, [it.meta.selection_key]: [] }));
    else if (it.jenis === 'angsuran') setLoanPayments(prev => ({ ...prev, [it.meta.loan_id]: '' }));
    else if (it.jenis === 'donasi') { setDonationAmount(''); setDonationDescription(''); }
    else {
      const kunci = it.jenis === 'tabungan_keluarga' ? 'keluarga' : it.jenis === 'simpanan_goal' ? it.meta.goal_id : it.meta.target_warga_id;
      setMemberSavings(prev => ({ ...prev, [kunci]: '' }));
    }
  };

  // Isian yang belum masuk draf: ditanya dulu sebelum halaman ini ditinggalkan.
  const cap = daftar => JSON.stringify((daftar || []).map(it => [it.label, it.nominal, [...(it.meta?.bulan || [])].sort()]));
  const drafTersimpan = draftId ? myDrafts.find(r => r.id === draftId) : null;
  const belumDisimpan = step === 'pilih' && (
    drafTersimpan ? cap(isiSekarang) !== cap(drafTersimpan.items) : canProceed || donationDescription.trim() !== ''
  );
  usePenjagaPerubahan(belumDisimpan, lanjut => setKeluar({ lanjut }));

  // Step 'done' skipped to show game immediately

  const hasActiveDraft = myDrafts.length > 0 || myPending.length > 0;
  // Selama satu draf dibuka (diubah, dibayar, diunggah), daftar laporan disembunyikan.
  const sedangMengisi = mengubah || step !== 'pilih';

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      <TrDetailModal item={selectedTr} onClose={() => setSelectedTr(null)} />

      <ConfirmActionModal
        open={Boolean(hapusId)}
        title="Hapus laporan ini?"
        message="Isian dan foto buktinya ikut terhapus. Uang yang sudah ditransfer tidak terpengaruh, tetapi pengurus tidak akan menerima laporannya."
        confirmLabel="Ya, Hapus"
        cancelLabel="Batal"
        onConfirm={hapusLaporan}
        onCancel={() => setHapusId(null)}
      />

      <ConfirmActionModal
        open={Boolean(keluar)}
        title="Buang isian pembayaran?"
        message="Isian ini belum disimpan. Kalau keluar sekarang, isinya hilang."
        confirmLabel="Buang Isian"
        cancelLabel="Lanjut Isi"
        onConfirm={() => { const { lanjut } = keluar; setKeluar(null); lanjut(); }}
        onCancel={() => setKeluar(null)}
      />

      {/* Existing drafts & pending */}
      {hasActiveDraft && !sedangMengisi && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {[...myPending, ...myDrafts].map(r => {
            const isRejected = r.catatan_admin && r.catatan_admin.trim() !== '';
            return (
              <div key={r.id} className="card" style={{ 
                padding: 20, 
                border: isRejected ? '2px solid #fee2e2' : '1px solid #e2e8f0',
                background: isRejected ? '#fff8f8' : '#fff',
                borderRadius: 24,
                boxShadow: isRejected ? '0 10px 15px -3px rgba(239, 68, 68, 0.05)' : 'none'
              }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 16 }}>
                  <div>
                    <div style={{ fontSize: 10, fontWeight: 900, color: '#64748b', textTransform: 'uppercase', letterSpacing: 1, marginBottom: 6 }}>Laporan Transfer Aktif</div>
                    <div style={{ fontSize: 20, fontWeight: 900, color: '#1e293b' }}>{fmt(r.total)}</div>
                    <div style={{ fontSize: 12, color: '#94a3b8', marginTop: 2 }}>{r.items.length} item · {fmtDate(r.created_at?.slice(0, 10))}</div>
                    {r.items.map((it, i) => (
                      <div key={i} style={{ fontSize: 12, color: '#475569', marginTop: 4, lineHeight: 1.4, overflowWrap: 'anywhere' }}>{labelItem(it)}</div>
                    ))}
                  </div>
                  <span style={{ 
                    padding: '4px 12px', 
                    borderRadius: 100, 
                    fontSize: 10, 
                    fontWeight: 900, 
                    textTransform: 'uppercase',
                    background: r.status === 'DRAFT' ? '#fef9c3' : '#e0f2fe',
                    color: r.status === 'DRAFT' ? '#854d0e' : '#0369a1',
                    border: '1px solid rgba(0,0,0,0.05)'
                  }}>
                    {r.status === 'DRAFT' ? 'Draft' : 'Menunggu'}
                  </span>
                </div>

                {isRejected && (
                  <div style={{ 
                    background: '#fff', 
                    border: '1.5px solid #ef4444', 
                    borderRadius: 16, 
                    padding: '16px', 
                    marginBottom: 20,
                    boxShadow: '0 4px 6px -1px rgba(239, 68, 68, 0.1)'
                  }}>
                    <div style={{ fontSize: 13, color: '#ef4444', fontWeight: 900, marginBottom: 6, display: 'flex', gap: 8, alignItems: 'center' }}>
                      <span style={{ fontSize: 18 }}>⚠️</span> Pembayaran Ditolak Admin
                    </div>
                    <div style={{ fontSize: 14, color: '#450a0a', lineHeight: 1.6 }}>
                      Alasan: <b style={{ color: '#ef4444' }}>"{r.catatan_admin}"</b>.
                    </div>
                    <div style={{ fontSize: 12, color: '#991b1b', marginTop: 10, paddingTop: 10, borderTop: '1px dashed #fee2e2' }}>
                      Silakan hapus laporan ini dan buat transaksi baru yang sesuai.
                    </div>
                  </div>
                )}

                {r.status === 'DRAFT' && !isRejected && r.bukti && (
                  <div className="alert-w" style={{ fontSize: 12, lineHeight: 1.5, marginBottom: 14 }}>
                    Fotonya sudah ada, tetapi laporan ini <b>belum dikirim</b> ke pengurus. Tekan Lanjutkan, lalu Kirim.
                  </div>
                )}

                <div style={{ display: 'flex', gap: 10 }}>
                  {r.status === 'DRAFT' && !isRejected && (
                    <button className="btn-primary" style={{ flex: 2, padding: '12px', borderRadius: 14, fontSize: 13, fontWeight: 700 }} onClick={() => loadDraft(r)}>Lanjutkan</button>
                  )}
                  {(r.status === 'DRAFT' || isRejected) && (
                    <button 
                      className={isRejected ? "btn-primary" : "btn-ghost"} 
                      style={{ 
                        flex: 1, 
                        padding: '12px', 
                        borderRadius: 14, 
                        fontSize: 13, 
                        fontWeight: 700, 
                        color: isRejected ? '#fff' : '#ef4444', 
                        background: isRejected ? '#ef4444' : '#fff', 
                        border: isRejected ? 'none' : '1.5px solid #fee2e2' 
                      }} 
                      onClick={() => setHapusId(r.id)}
                    >
                      {isRejected ? "Hapus & Buat Laporan Baru" : "Hapus Laporan"}
                    </button>
                  )}
                  {r.status !== 'DRAFT' && !isRejected && (
                    <div style={{ flex: 1, padding: '16px', textAlign: 'center', background: '#f8fafc', borderRadius: 14 }}>
                      <div style={{ fontSize: 13, color: '#64748b', fontWeight: 800, marginBottom: 6 }}>⏳ Laporan sedang diverifikasi admin.</div>
                      <div style={{ fontSize: 11, color: '#94a3b8', lineHeight: 1.4, marginBottom: 12 }}>
                        Setelah disetujui admin, pembayaran akan otomatis tercatat secara terperinci di riwayat transaksi Anda.
                      </div>
                      <div style={{ fontSize: 13, color: '#4f46e5', fontWeight: 800, paddingTop: 10, borderTop: '1px dashed #e2e8f0' }}>
                        🎮 Sambil nunggu yuk main game...
                      </div>
                      <TebakHewan />
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* New draft form OR notice */}
      {hasActiveDraft && !sedangMengisi ? (
        <></>
      ) : (
        <>
          {step === 'pilih' && (
            <>
              {!adaTujuan && <BelumAdaRekening />}
              {mengubah && (
                <div className="card" style={{ padding: '12px 16px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
                  <span style={{ fontSize: 13, fontWeight: 700, color: '#1e293b' }}>Mengubah isi laporan</span>
                  <button type="button" className="btn-ghost" style={{ fontSize: 12, padding: '8px 12px' }} onClick={() => {
                    const draf = myDrafts.find(r => r.id === draftId);
                    if (draf?.items?.length) loadDraft(draf); else kosongkanForm();
                  }}>Batal Ubah</button>
                </div>
              )}
              {/* Toggle Mode (Hanya muncul untuk non-anak) */}
              {!isAnak && (
                <div style={{ display: 'flex', background: '#f1f5f9', padding: 4, borderRadius: 20, marginBottom: 20, border: '1px solid #e2e8f0' }}>
                  <button
                    onClick={() => setViewMode('multi')}
                    style={{
                      flex: 1,
                      padding: '12px 10px',
                      borderRadius: 16,
                      border: 'none',
                      background: viewMode === 'multi' ? 'linear-gradient(135deg, #4f46e5, #7c3aed)' : 'transparent',
                      color: viewMode === 'multi' ? '#fff' : '#64748b',
                      fontSize: 13,
                      fontWeight: 800,
                      cursor: 'pointer',
                      boxShadow: viewMode === 'multi' ? '0 10px 15px -3px rgba(79, 70, 229, 0.3)' : 'none',
                      transition: 'all 0.3s ease',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: 8
                    }}
                  >
                    <PaymentIcon type="iuran" /> Bayar Iuran
                  </button>
                  {spAktif && (
                    <button
                      onClick={() => setViewMode('tabungan')}
                      style={{
                        flex: 1,
                        padding: '12px 10px',
                        borderRadius: 16,
                        border: 'none',
                        background: viewMode === 'tabungan' ? 'linear-gradient(135deg, #059669, #10b981)' : 'transparent',
                        color: viewMode === 'tabungan' ? '#fff' : '#64748b',
                        fontSize: 13,
                        fontWeight: 800,
                        cursor: 'pointer',
                        boxShadow: viewMode === 'tabungan' ? '0 10px 15px -3px rgba(16, 185, 129, 0.3)' : 'none',
                        transition: 'all 0.3s ease',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: 8
                      }}
                    >
                      <PaymentIcon type="savings" /> Setor Tabungan
                    </button>
                  )}
                </div>
              )}

              {!spAktif && (
                <div style={{ background: '#fff7ed', border: '1px solid #fed7aa', color: '#9a3412', padding: '12px 14px', borderRadius: 16, marginBottom: 16, fontSize: 12, fontWeight: 700 }}>
                  Modul Simpan Pinjam sedang nonaktif. Halaman ini hanya bisa dipakai untuk pembayaran non-SP seperti iuran.
                </div>
              )}

              {/* Info Motivasi Menabung - Muncul jika mode tabungan atau memang tidak ada iuran */}
              {spAktif && (viewMode === 'tabungan' || iuranItems.length === 0) && (
                <div style={{ 
                  background: 'linear-gradient(135deg, #065f46 0%, #059669 50%, #10b981 100%)', 
                  color: '#fff', 
                  padding: '24px', 
                  marginBottom: 20, 
                  borderRadius: 24, 
                  position: 'relative',
                  overflow: 'hidden',
                  boxShadow: '0 20px 25px -5px rgba(16, 185, 129, 0.2)',
                  border: '1px solid rgba(255,255,255,0.1)'
                }}>
                  {/* Decorative Elements */}
                  <div style={{ position: 'absolute', top: -20, right: -20, width: 100, height: 100, background: 'rgba(255,255,255,0.1)', borderRadius: '50%', filter: 'blur(20px)' }} />
                  <div style={{ position: 'absolute', bottom: -20, left: -20, width: 80, height: 80, background: 'rgba(255,255,255,0.05)', borderRadius: '50%', filter: 'blur(15px)' }} />

                  <div style={{ position: 'relative', zIndex: 1 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 15, marginBottom: 16 }}>
                      <div style={{ 
                        width: 44, 
                        height: 44, 
                        background: 'rgba(255,255,255,0.2)', 
                        backdropFilter: 'blur(10px)',
                        borderRadius: 14, 
                        display: 'flex', 
                        alignItems: 'center', 
                        justifyContent: 'center', 
                        fontSize: 24,
                        boxShadow: '0 8px 16px rgba(0,0,0,0.1)'
                      }}>
                        🌱
                      </div>
                      <div>
                        <div style={{ fontSize: 13, fontWeight: 900, textTransform: 'uppercase', letterSpacing: 1.5, opacity: 0.9 }}>Masa Depan Cerah</div>
                        <div style={{ fontSize: 18, fontWeight: 900 }}>Ayo Semangat Menabung!</div>
                      </div>
                    </div>
                    
                    <p style={{ fontSize: 14, lineHeight: 1.6, margin: '0 0 12px 0', color: 'rgba(255,255,255,0.95)', fontWeight: 500 }}>
                      "Menabung sedikit demi sedikit, lama-lama menjadi <b>Honda Beat!</b>" 🛵💨
                    </p>
                    <div style={{ fontSize: 12, background: 'rgba(0,0,0,0.15)', padding: '8px 12px', borderRadius: 10, display: 'inline-block', fontWeight: 600 }}>
                      Setiap rupiah yang Anda simpan adalah langkah menuju impian.
                    </div>
                  </div>
                </div>
              )}

              {/* Info Multi Payment - Only show if in multi mode and there are iuran items to pay */}
              {viewMode === 'multi' && iuranItems.length > 0 && (
                <div style={{ 
                  background: 'linear-gradient(135deg, #4f46e5 0%, #7c3aed 100%)', 
                  color: '#fff', 
                  padding: '11px 14px',
                  marginBottom: 12,
                  borderRadius: 14,
                  position: 'relative',
                  overflow: 'hidden',
                  boxShadow: '0 8px 16px -8px rgba(79, 70, 229, 0.26)',
                  border: '1px solid rgba(255,255,255,0.1)',
                  display: 'block'
                }}>
                  <div>
                    <div style={{ fontSize: 10, fontWeight: 900, textTransform: 'uppercase', letterSpacing: 0.8, opacity: 0.8 }}>Fitur Baru</div>
                    <div style={{ fontSize: 13, fontWeight: 900, marginBottom: 1 }}>Multi-Payment Aktif!</div>
                    <div style={{ fontSize: 11, color: 'rgba(255,255,255,0.92)', lineHeight: 1.35 }}>Satu kali transfer untuk banyak bulan. Rincian tetap tercatat per bulan.</div>
                  </div>
                </div>
              )}

              <div className="card" style={{ padding: 20 }}>
                {viewMode === 'multi' && iuranItems.length > 0 && (
                  <div style={{ marginBottom: 20 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
                      <div>
                        <div style={{ fontWeight: 800, fontSize: 15, color: '#1e293b' }}>Pilih Item Pembayaran</div>
                          <div style={{ fontSize: 11, color: '#64748b' }}>
                            Daftar iuran yang bisa Anda bayarkan.
                          </div>
                      </div>
                      <div style={{ textAlign: 'right' }}>
                        <div style={{ fontSize: 12, color: '#6366f1', fontWeight: 900 }}>{selectedIuranCount} terpilih</div>
                        <div style={{ fontSize: 9, color: '#94a3b8', fontWeight: 800, textTransform: 'uppercase' }}>Multi-payment</div>
                      </div>
                    </div>

                    <div style={{ marginBottom: 12 }}>
                        <div style={{ marginBottom: 14 }}>
                          <CustomSelect
                            label="Periode Iuran"
                            options={[
                              { id: currentYear, nama: `S.d. ${currentYear}` },
                              { id: currentYear + 1, nama: String(currentYear + 1) },
                            ]}
                            value={paymentYear}
                            onChange={value => {
                              const tahun = Number(value);
                              if (tahun !== paymentYear) setPaymentYear(tahun);
                            }}
                          />
                        </div>
                        <div style={{ fontSize: 11, fontWeight: 700, color: '#64748b', marginBottom: 10, textTransform: 'uppercase' }}>
                          Iuran Per Bulan
                        </div>
                        <IuranMonthPicker
                          key={paymentYear}
                          items={iuranItems}
                          months={months}
                          selection={payableSelection}
                          onChange={setSelMonths}
                        />
                    </div>
                  </div>
                )}

                {myLoans.length > 0 && (
                  <div style={{ marginBottom: 16, paddingTop: (viewMode === 'multi' && iuranItems.length > 0) ? 16 : 0, borderTop: (viewMode === 'multi' && iuranItems.length > 0) ? '2px dashed #f1f5f9' : 'none' }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 12 }}>
                      <div style={{ fontSize: 15, fontWeight: 900, color: '#1e293b' }}>Bayar Angsuran Pinjaman</div>
                      <div style={{ fontSize: 10, color: '#64748b', fontWeight: 800, textTransform: 'uppercase' }}>Transfer</div>
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                      {myLoans.map(loan => {
                        const sisa = Number(loan.sisa) || 0;
                        const value = loanPayments[loan.id] || '';
                        const nominal = parseNominal(value);
                        const pending = pendingLoanPaymentIds.has(loan.id);
                        const adminFee = nominal >= sisa ? calcAdminFee(loan) : 0;
                        const bungaTagih = nominal > 0 ? bungaJatuhTempo(loan, Math.min(nominal, sisa)) : 0;
                        return (
                          <div key={loan.id} style={{ background: '#fff', border: pending ? '2px solid #fcd34d' : '2px solid #f59e0b', borderRadius: 16, padding: 14 }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10, marginBottom: 10 }}>
                              <div>
                                <div style={{ fontSize: 11, fontWeight: 900, color: '#b45309', textTransform: 'uppercase', marginBottom: 4 }}>Pinjaman Aktif</div>
                                <div style={{ fontSize: 13, fontWeight: 900, color: '#1e293b' }}>{loan.tujuan || 'Pinjaman'}</div>
                              </div>
                              <div style={{ textAlign: 'right' }}>
                                <div style={{ fontSize: 10, color: '#64748b', fontWeight: 800 }}>Sisa Pinjaman</div>
                                <div style={{ fontSize: 13, color: '#b45309', fontWeight: 900 }}>{fmt(sisa)}</div>
                              </div>
                            </div>
                            {pending ? (
                              <div style={{ padding: '10px 12px', borderRadius: 12, background: '#fef3c7', color: '#92400e', fontSize: 12, fontWeight: 800, textAlign: 'center' }}>
                                Angsuran pinjaman ini sedang menunggu verifikasi.
                              </div>
                            ) : (
                              <>
                                <div style={{ position: 'relative' }}>
                                  <span style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', fontWeight: 900, color: '#f59e0b', fontSize: 12 }}>Rp</span>
                                  <RupiahInput
                                    inputMode="numeric"
                                    className="input"
                                    value={value}
                                    min="0"
                                    max={sisa}
                                    onChange={e => {
                                      const next = Math.min(parseNominal(e.target.value), sisa);
                                      setLoanPayments(p => ({ ...p, [loan.id]: next > 0 ? String(next) : '' }));
                                    }}
                                    placeholder="0"
                                    style={{ paddingLeft: 32, fontSize: 16, fontWeight: 900, color: '#0f172a', border: 'none', background: '#fffbeb', borderRadius: 10 }}
                                  />
                                </div>
                                <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 8, fontSize: 10, color: '#64748b', fontWeight: 800 }}>
                                  <span>Isi nominal pokok angsuran</span>
                                  <span>Maks {fmt(sisa)}</span>
                                </div>
                                {bungaTagih > 0 && (
                                  <div style={{ marginTop: 8, padding: '8px 10px', borderRadius: 10, background: '#fffbeb', color: '#b45309', fontSize: 11, fontWeight: 800 }}>
                                    + Bunga {fmt(bungaTagih)}{nominal >= sisa ? ' (sisa bunga dilunasi)' : ''} ikut dibayar.
                                  </div>
                                )}
                                {adminFee > 0 && (
                                  <div style={{ marginTop: 8, padding: '8px 10px', borderRadius: 10, background: '#f0fdf4', color: '#15803d', fontSize: 11, fontWeight: 800 }}>
                                    Pelunasan ikut menambahkan biaya admin {fmt(adminFee)}.
                                  </div>
                                )}
                              </>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {spAktif && (
                  <details className="payment-savings-accordion" key={viewMode} open={viewMode === 'tabungan'} style={{ marginBottom: 16, paddingTop: (viewMode === 'multi' && iuranItems.length > 0) ? 16 : 0, borderTop: (viewMode === 'multi' && iuranItems.length > 0) ? '2px dashed #f1f5f9' : 'none' }}>
                    <summary className="payment-savings-toggle">
                      <span className="payment-savings-icon"><PaymentIcon type="savings" /></span>
                      <span className="payment-savings-heading">
                        <span className="payment-savings-title">{viewMode === 'tabungan' ? 'Setor Tabungan' : 'Juga Mau Menabung?'}</span>
                        {totalMemberSavings > 0 && <span className="payment-savings-total">{fmt(totalMemberSavings)}</span>}
                      </span>
                      <span className="payment-savings-chevron" aria-hidden="true" />
                    </summary>
                    {viewMode === 'tabungan' && (
                      <div style={{ marginBottom: 16 }}>
                        <div style={{ fontSize: 12, color: '#64748b' }}>Anda bisa menabung untuk pribadi dan keluarga sekaligus.</div>
                      </div>
                    )}

                    <div style={{ display: 'flex', flexDirection: 'column', gap: 12, paddingTop: 12 }}>
                      {hasFamily && (
                        <>
                          <div style={{ background: '#fff', border: '2px solid #2563eb', borderRadius: 16, padding: '14px' }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                              <label style={{ fontSize: 11, fontWeight: 800, color: '#1d4ed8', textTransform: 'uppercase', display: 'flex', alignItems: 'center', gap: 6 }}>
                                <span>K</span> Kas Keluarga
                              </label>
                              <div style={{ fontSize: 9, color: '#94a3b8', fontWeight: 700 }}>Publik</div>
                            </div>
                            <div style={{ position: 'relative' }}>
                              <span style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', fontWeight: 800, color: '#2563eb', fontSize: 12 }}>Rp</span>
                              <RupiahInput
                                inputMode="numeric"
                                className="input"
                                value={memberSavings.keluarga || ''}
                                onChange={e => setMemberSavings(p => ({ ...p, keluarga: e.target.value }))}
                                placeholder="0"
                                style={{ paddingLeft: 32, fontSize: 16, fontWeight: 900, color: '#0f172a', border: 'none', background: '#eff6ff', borderRadius: 10 }}
                              />
                            </div>
                          </div>

                          {(myFamily.goals || []).map(g => (
                            <div key={g.id} style={{ background: '#fff', border: '2px dashed #8b5cf6', borderRadius: 16, padding: '14px' }}>
                              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                                <label style={{ fontSize: 11, fontWeight: 800, color: '#7c3aed', textTransform: 'uppercase', display: 'flex', alignItems: 'center', gap: 6 }}>
                                  <span>G</span> Kantong: {g.nama}
                                </label>
                                <div style={{ fontSize: 9, color: '#94a3b8', fontWeight: 700 }}>Impian</div>
                              </div>
                              <div style={{ position: 'relative' }}>
                                <span style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', fontWeight: 800, color: '#7c3aed', fontSize: 12 }}>Rp</span>
                                <RupiahInput
                                  inputMode="numeric"
                                  className="input"
                                  value={memberSavings[g.id] || ''}
                                  onChange={e => setMemberSavings(p => ({ ...p, [g.id]: e.target.value }))}
                                  placeholder="0"
                                  style={{ paddingLeft: 32, fontSize: 16, fontWeight: 900, color: '#0f172a', border: 'none', background: '#f5f3ff', borderRadius: 10 }}
                                />
                              </div>
                            </div>
                          ))}
                        </>
                      )}

                      {familyMembers.map(m => {
                        const isMe = m.id === realWargaId;
                        return (
                          <div key={m.id} style={{ background: '#fff', border: '2px solid #10b981', borderRadius: 16, padding: '14px' }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                              <label style={{ fontSize: 11, fontWeight: 800, color: '#059669', textTransform: 'uppercase', display: 'flex', alignItems: 'center', gap: 6 }}>
                                <span>{isMe ? 'P' : 'A'}</span> {isMe ? 'Tabungan Pribadi Saya' : `Tabungan ${m.nama.split(' ')[0]}`}
                              </label>
                              {isMe && <div style={{ fontSize: 9, color: '#94a3b8', fontWeight: 700 }}>Privat</div>}
                            </div>
                            <div style={{ position: 'relative' }}>
                              <span style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', fontWeight: 800, color: '#10b981', fontSize: 12 }}>Rp</span>
                              <RupiahInput
                                inputMode="numeric"
                                className="input"
                                value={memberSavings[m.id] || ''}
                                onChange={e => setMemberSavings(p => ({ ...p, [m.id]: e.target.value }))}
                                placeholder="0"
                                style={{ paddingLeft: 32, fontSize: 16, fontWeight: 900, color: '#0f172a', border: 'none', background: '#f0fdf4', borderRadius: 10 }}
                              />
                            </div>
                          </div>
                        );
                      })}

                      {!hasFamily && (
                        <div style={{ background: '#fff', border: '2px solid #10b981', borderRadius: 16, padding: '14px' }}>
                          <label style={{ fontSize: 11, fontWeight: 800, color: '#059669', textTransform: 'uppercase', marginBottom: 8, display: 'block' }}>P Tabungan Pribadi</label>
                          <div style={{ position: 'relative' }}>
                            <span style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', fontWeight: 800, color: '#10b981', fontSize: 12 }}>Rp</span>
                            <RupiahInput
                              inputMode="numeric"
                              className="input"
                              value={memberSavings[realWargaId] || ''}
                              onChange={e => setMemberSavings(p => ({ ...p, [realWargaId]: e.target.value }))}
                              placeholder="0"
                              style={{ paddingLeft: 32, fontSize: 16, fontWeight: 900, color: '#0f172a', border: 'none', background: '#f0fdf4', borderRadius: 10 }}
                            />
                          </div>
                        </div>
                      )}
                    </div>
                  </details>
                )}

                {/* Masjid memakai halaman Infaq / Donasi sendiri karena dananya harus dipilih. */}
                {(!isMasjid(settings) || hasDonation) && (
                <div style={{ marginBottom: 16, paddingTop: 16, borderTop: '2px dashed #f1f5f9' }}>
                  <div style={{ marginBottom: 12 }}>
                    <div style={{ fontSize: 15, fontWeight: 900, color: '#1e293b' }}>Mau Ikut Berdonasi?</div>
                    <div style={{ fontSize: 11, color: '#64748b', marginTop: 2 }}>Opsional, digabung dalam transfer yang sama.</div>
                  </div>
                  <div style={{ background: '#fff1f2', border: '2px solid #fb7185', borderRadius: 16, padding: 14, boxShadow: '0 8px 20px rgba(225,29,72,0.08)' }}>
                    <label htmlFor="multi-payment-donation" style={{ fontSize: 11, fontWeight: 800, color: '#be123c', textTransform: 'uppercase', marginBottom: 8, display: 'block' }}>
                      Nominal Donasi
                    </label>
                    <div style={{ position: 'relative' }}>
                      <span style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', fontWeight: 900, color: '#e11d48', fontSize: 12 }}>Rp</span>
                      <RupiahInput
                        id="multi-payment-donation"
                        inputMode="numeric"
                        className="input"
                        value={donationAmount}
                        min="0"
                        onChange={e => setDonationAmount(e.target.value)}
                        placeholder="0"
                        style={{ paddingLeft: 32, fontSize: 16, fontWeight: 900, color: '#0f172a', border: '1px solid #fecdd3', background: '#ffffff', borderRadius: 10 }}
                      />
                    </div>
                    <label htmlFor="multi-payment-donation-description" style={{ fontSize: 11, fontWeight: 800, color: '#64748b', textTransform: 'uppercase', margin: '12px 0 8px', display: 'block' }}>
                      Keterangan (Opsional)
                    </label>
                    <input
                      id="multi-payment-donation-description"
                      type="text"
                      className="input"
                      value={donationDescription}
                      maxLength={120}
                      onChange={e => setDonationDescription(e.target.value)}
                      placeholder="Contoh: Sumbangan kegiatan warga"
                      style={{ fontSize: 13, fontWeight: 700, color: '#0f172a', border: '1px solid #fecdd3', background: '#ffffff', borderRadius: 10 }}
                    />
                  </div>
                </div>
                )}

                <div style={{ padding: '0 4px', marginTop: 12 }}>
                  {canProceed && (
                    <div style={{ border: '1px solid #e2e8f0', background: '#f8fafc', borderRadius: 14, padding: '10px 12px', marginBottom: 12 }}>
                      <div style={{ fontSize: 12, fontWeight: 800, color: '#1e293b', marginBottom: 4 }}>Yang akan dibayar</div>
                      {isiSekarang.map((it, i) => (
                        <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 8, minHeight: 40, fontSize: 12, color: '#334155', borderTop: i ? '1px solid #e2e8f0' : 'none' }}>
                          <span style={{ flex: 1, minWidth: 0, lineHeight: 1.4, overflowWrap: 'anywhere' }}>{labelItem(it)}</span>
                          <span style={{ fontWeight: 800, whiteSpace: 'nowrap' }}>{fmt(it.nominal)}</span>
                          {/* Bunga dan biaya admin mengikuti angsurannya, jadi tidak dihapus sendiri. */}
                          {['bunga', 'biaya_admin'].includes(it.jenis)
                            ? <span style={{ width: 36 }} />
                            : <button type="button" aria-label={`Hapus ${labelItem(it)}`} onClick={() => hapusItem(it)} style={{ width: 36, height: 40, border: 'none', background: 'none', color: '#dc2626', fontSize: 18, fontWeight: 800, cursor: 'pointer' }}>×</button>}
                        </div>
                      ))}
                    </div>
                  )}
                  {canProceed && (
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, marginBottom: 12, padding: '0 12px' }}>
                      <span style={{ fontSize: 11, fontWeight: 800, color: '#64748b', textTransform: 'uppercase' }}>Estimasi Total Transfer:</span>
                      <span style={{ fontSize: 16, fontWeight: 900, color: '#1e293b', whiteSpace: 'nowrap' }}>{fmt(isiSekarang.reduce((s, it) => s + it.nominal, 0))}</span>
                    </div>
                  )}
                  <button
                    className="btn-primary btn-block"
                    style={{
                      marginTop: 16,
                      opacity: canProceed ? 1 : 0.5,
                      cursor: canProceed ? 'pointer' : 'not-allowed',
                      filter: canProceed ? 'none' : 'grayscale(0.5)'
                    }}
                    disabled={!canProceed}
                    onClick={() => {
                      const its = buildItems();
                      setItems(its);
                      saveDraft({ items: its });
                      setMengubah(false);
                      setStep('qris');
                    }}
                  >
                    {canProceed ? 'Lanjutkan ke Pembayaran ->' : 'Pilih Pembayaran / Isi Nominal'}
                  </button>
                </div>
              </div>
            </>
          )}
        </>
      )}

      {step === 'qris' && (
        <div className="card" style={{ padding: 20 }}>
          <div style={{ fontWeight: 700, fontSize: 14, marginBottom: 12, textAlign: 'center' }}>📱 Transfer ke Pengurus</div>
          <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: 8, padding: 16, marginBottom: 12 }}>
            {items.map((it, i) => (
              <div key={i} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, padding: '3px 0', gap: 10, borderBottom: '1px solid #f1f5f9' }}>
                <span>{labelItem(it)}</span><span style={{ fontWeight: 600, whiteSpace: 'nowrap' }}>{fmt(it.nominal)}</span>
              </div>
            ))}
            <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 700, marginTop: 8, fontSize: 14 }}>
              <span>TOTAL</span><span style={{ color: '#dc2626' }}>{fmt(total)}</span>
            </div>
          </div>

          {adaTujuan && <div style={{ 
            background: '#fff7ed', 
            border: '1px solid #ffedd5', 
            borderRadius: 8, 
            padding: '8px 12px', 
            marginBottom: 16,
            fontSize: 11,
            color: '#9a3412',
            lineHeight: 1.4,
            display: 'flex',
            gap: 8,
            alignItems: 'center'
          }}>
            <span>💡</span>
            <span>Pembayaran di atas <b>{fmt(500000)}</b> kemungkinan dikenakan biaya admin oleh sistem/bank.</span>
          </div>}
          
          {settings?.qris_image && (
            <div style={{ marginBottom: 12 }}>
              <div style={{ fontSize: 12, fontWeight: 700, color: '#64748b', marginBottom: 6, textAlign: 'center' }}>Scan QRIS</div>
              <img src={resolveImageUrl(settings.qris_image)} style={{ width: '100%', maxWidth: 200, height: 'auto', margin: '0 auto 8px', display: 'block', borderRadius: 8, border: '1px solid #e2e8f0' }} alt="QRIS" />
            </div>
          )}
          
          {settings?.rek_aktif && settings?.rek_nomor && (
            <div style={{ background: '#eff6ff', borderRadius: 8, padding: '10px 12px', marginBottom: 12 }}>
              <div style={{ fontSize: 11, fontWeight: 700, color: '#1d4ed8', marginBottom: 4 }}>Transfer via Rekening Bank</div>
              <div style={{ fontSize: 13, fontWeight: 700, color: '#1e293b' }}>{settings.rek_bank}</div>
              <div style={{ fontSize: 16, fontWeight: 700, color: '#1e293b', letterSpacing: '1px', margin: '2px 0' }}>{settings.rek_nomor}</div>
              <div style={{ fontSize: 12, color: '#64748b' }}>a.n. {settings.rek_nama}</div>
            </div>
          )}
          
          {adaTujuan
            ? <div style={{ fontSize: 12, color: '#64748b', textAlign: 'center', marginBottom: 16 }}>Transfer tepat {fmt(total)} sesuai nominal di atas</div>
            : <BelumAdaRekening kerangka />}
          <button className="btn-primary btn-block" disabled={!adaTujuan} style={adaTujuan ? undefined : { opacity: 0.45, cursor: 'not-allowed', filter: 'grayscale(1)' }} onClick={() => setStep('upload')}>Sudah Transfer, Upload Bukti →</button>
          
          <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
            <button className="btn-ghost" style={{ flex: 1, fontSize: 12, padding: '10px' }} onClick={() => {
              saveDraft({ items });
              kosongkanForm();
            }}>💾 Simpan & Bayar Nanti</button>
            
            <button className="btn-ghost" style={{ flex: 1, fontSize: 12, padding: '10px' }} onClick={mulaiUbah}>← Ubah Item</button>
          </div>
          <button type="button" className="btn-ghost btn-block" style={{ marginTop: 8, fontSize: 12, padding: '10px', color: '#dc2626' }} onClick={() => setHapusId(draftId)}>Hapus Laporan</button>
        </div>
      )}

      {step === 'upload' && (
        <div className="card" style={{ padding: 20 }}>
          <div style={{ fontWeight: 700, fontSize: 14, marginBottom: 12 }}>📎 Upload Bukti Transfer</div>
          {bukti && !mengunggah && <img src={resolveImageUrl(bukti, 'thumb')} style={{ width: '100%', maxWidth: 300, height: 'auto', borderRadius: 8, marginBottom: 12, display: 'block' }} alt="Bukti" />}
          <label style={{ display: 'block', border: '2px dashed #e2e8f0', borderRadius: 8, padding: '20px', textAlign: 'center', cursor: mengirim ? 'not-allowed' : 'pointer', marginBottom: 12 }}>
            <div style={{ fontSize: 24, marginBottom: 4 }}>📷</div>
            <div style={{ fontSize: 13, color: '#64748b' }}>{mengunggah ? 'Mengunggah foto...' : (bukti ? 'Ganti foto bukti' : 'Foto bukti transfer')}</div>
            <input type="file" accept="image/*" disabled={mengirim} style={{ display: 'none' }} onChange={e => pilihFoto(e, media => saveDraft({ bukti: media }))} />
          </label>
          {(galatUnggah || galatKirim) && (
            <div className="alert-w" role="alert" style={{ fontSize: 12, lineHeight: 1.5, marginBottom: 12 }}>{galatUnggah || galatKirim}</div>
          )}
          <button className="btn-primary btn-block" onClick={submitBukti} disabled={mengunggah || mengirim || !bukti} style={{ opacity: (mengunggah || mengirim || !bukti) ? 0.5 : 1 }}>
            {mengunggah ? 'Tunggu foto selesai...' : (mengirim ? 'Mengirim...' : 'Kirim Bukti Transfer')}
          </button>
          <button className="btn-ghost btn-block" style={{ marginTop: 4 }} disabled={mengirim} onClick={() => { batalkanUnggah(); setGalatKirim(''); setStep('qris'); }}>← Kembali</button>
        </div>
      )}
      
    </div>
  );
}

// --- MINI GAME ABSURD: TEBAK KELAMIN HEWAN ---
const TebakHewan = () => {
  const animals = [
    { emoji: '🐟', nama: 'Ikan Kembung' },
    { emoji: '🦈', nama: 'Ikan Hiu' },
    { emoji: '🐳', nama: 'Ikan Paus' },
    { emoji: '🐙', nama: 'Gurita Paul' },
    { emoji: '🐊', nama: 'Buaya Darat' },
    { emoji: '🦖', nama: 'T-Rex (Lagi Galau)' },
    { emoji: '🦕', nama: 'Brontosaurus' },
    { emoji: '🦁', nama: 'Singa Raja Hutan' },
    { emoji: '🐯', nama: 'Macan Loreng' },
    { emoji: '🐘', nama: 'Gajah Lagi Diet' },
    { emoji: '🦒', nama: 'Jerapah (Leher Pegal)' },
    { emoji: '🐒', nama: 'Monyet Cari Kutu' },
    { emoji: '🦓', nama: 'Zebra Berbaju Garis' },
    { emoji: '🦄', nama: 'Unicorn Mitos' },
    { emoji: '🐉', nama: 'Naga Sariawan' },
    { emoji: '🦘', nama: 'Kangguru Gendong Anak' },
    { emoji: '🦥', nama: 'Sloth (Beresnya Besok)' },
    { emoji: '🦩', nama: 'Flamingo Senam' },
    { emoji: '🦚', nama: 'Merak Pamer Bulu' },
    { emoji: '🦇', nama: 'Batman (Eh, Kelelawar)' },
    { emoji: '🦉', nama: 'Burung Hantu Begadang' },
    { emoji: '🐸', nama: 'Katak Buduk' },
    { emoji: '🐢', nama: 'Penyu Tua (Suhu)' },
    { emoji: '🐻‍❄️', nama: 'Beruang Kutub' },
    { emoji: '🦆', nama: 'Bebek Nyungsep' },
    { emoji: '🦢', nama: 'Angsa Galak' },
    { emoji: '🐕', nama: 'Anjing Kompleks' },
    { emoji: '🐈', nama: 'Kucing Oren (Bar-bar)' },
    { emoji: '🐓', nama: 'Ayam Jago' },
    { emoji: '🦢', nama: 'Soang (Teror Jalanan)' },
    { emoji: '🐖', nama: 'Babi Ngepet' },
    { emoji: '🦏', nama: 'Badak Bercula Satu' },
    { emoji: '🐫', nama: 'Unta Arab' },
    { emoji: '🦙', nama: 'Alpaca Lucu' },
    { emoji: '🐀', nama: 'Tikus Kantor' },
    { emoji: '🦋', nama: 'Kupu-kupu Malam' },
    { emoji: '🪰', nama: 'Lalat Pengganggu' },
    { emoji: '🐝', nama: 'Lebah Pekerja' },
    { emoji: '🐞', nama: 'Kepik Manis' },
    { emoji: '🕷️', nama: 'Spiderman (Laba-laba)' },
    { emoji: '🦂', nama: 'Kalajengking Maut' },
    { emoji: '🦐', nama: 'Udang di Balik Batu' },
    { emoji: '🦑', nama: 'Cumi-cumi Hitam' },
    { emoji: '🦞', nama: 'Lobster Mewah' },
    { emoji: '🦀', nama: 'Kepiting Soka' }
  ];

  const reasons = [
    "Karena dia tadi kelihatan lagi rapihin dasi.",
    "Bulu matanya lentik banget, fix cewek.",
    "Gaya jalannya sangat maskulin.",
    "Dia lebih suka warna pink, tapi bisa jadi cowok juga sih.",
    "Katanya dia jago masak, kemungkinan besar emak-emak.",
    "Tatonya banyak, sangar banget nih bapak-bapak.",
    "Doi tadi nanya jalan terus, fix bukan cowok.",
    "Suaranya ngebass banget pas bilang 'Halo'.",
    "Tadi dia ketahuan lagi pakai lipstick warna peach.",
    "Gayanya sok tahu banget, fix bapak-bapak kompleks.",
    "Dia nggak mau ngalah pas papasan, fix emak-emak.",
    "Bulunya rapi banget, kayak habis dari salon.",
    "Tadi dia minta jatah preman ke hewan lain, fix jantan.",
    "Jalannya pelan banget, kayaknya lagi galau putus cinta.",
    "Dia bawa tas belanjaan banyak banget, fix ibu-ibu.",
    "Doi tadi lagi asyik main game di balik semak-semak.",
    "Lagi pakai kacamata hitam, berasa paling ganteng se-hutan.",
    "Matanya jelalatan liat lawan jenis lewat, fix jantan.",
    "Cara dia mengaum/bersuara terdengar sangat anggun.",
    "Doi ketahuan lagi dandan di depan genangan air."
  ];

  const [currentAnim, setCurrentAnim] = useState(animals[Math.floor(Math.random() * animals.length)]);
  const [result, setResult] = useState(null); 
  const [score, setScore] = useState(0);
  const [pool, setPool] = useState(animals.filter(a => a !== currentAnim));

  const guess = (gender) => {
    const isCorrect = Math.random() > 0.5; 
    const randomReason = reasons[Math.floor(Math.random() * reasons.length)];
    
    setResult({
      correct: isCorrect,
      gender: isCorrect ? (gender === 'j' ? 'Jantan' : 'Betina') : (gender === 'j' ? 'Betina' : 'Jantan'),
      reason: randomReason
    });

    if (isCorrect) setScore(s => s + 1);
  };

  const nextAnim = () => {
    let currentPool = [...pool];
    if (currentPool.length === 0) currentPool = [...animals];
    
    const randomIndex = Math.floor(Math.random() * currentPool.length);
    const next = currentPool[randomIndex];
    const newPool = currentPool.filter((_, i) => i !== randomIndex);
    
    setCurrentAnim(next);
    setPool(newPool);
    setResult(null);
  };

  return (
    <div style={{ textAlign: 'center', padding: '24px', background: '#f0fdf4', borderRadius: 30, border: '2px dashed #10b981', marginTop: 16 }}>
      <div style={{ fontSize: 12, fontWeight: 800, color: '#059669', textTransform: 'uppercase', marginBottom: 20, letterSpacing: 1 }}>🐾 Tebak Kelamin Warga Hewan</div>
      
      {!result ? (
        <>
          <div style={{ fontSize: 13, color: '#065f46', marginBottom: 15, fontWeight: 700 }}>Menurut intuisi Anda, apa jenis kelamin {currentAnim.nama} ini?</div>
          <div style={{ fontSize: 100, margin: '20px 0', animation: 'bounce 2s infinite' }}>{currentAnim.emoji}</div>
          
          <div style={{ display: 'flex', gap: 10, justifyContent: 'center' }}>
            <button 
              className="btn-primary" 
              style={{ flex: 1, background: '#059669', padding: '15px' }}
              onClick={() => guess('j')}
            >
              ♂️ Jantan
            </button>
            <button 
              className="btn-primary" 
              style={{ flex: 1, background: '#db2777', padding: '15px' }}
              onClick={() => guess('b')}
            >
              ♀️ Betina
            </button>
          </div>
        </>
      ) : (
        <div style={{ animation: 'fadeIn 0.3s' }}>
          <div style={{ fontSize: 50, marginBottom: 10 }}>{result.correct ? '✅' : '❌'}</div>
          <h3 style={{ fontSize: 18, fontWeight: 900, color: result.correct ? '#059669' : '#dc2626', marginBottom: 8 }}>
            {result.correct ? 'Tebakan Anda Benar!' : 'Tebakan Anda Salah!'}
          </h3>
          <p style={{ fontSize: 14, color: '#065f46', lineHeight: 1.5, marginBottom: 20 }}>
            {currentAnim.emoji} Ternyata dia adalah <b>{result.gender}</b>. <br/>
            <span style={{ fontSize: 12, fontStyle: 'italic', opacity: 0.8 }}>"{result.reason}"</span>
          </p>
          <button className="btn-ghost" style={{ fontWeight: 800, color: '#059669' }} onClick={nextAnim}>Cari Hewan Lain ❯</button>
        </div>
      )}

      <div style={{ marginTop: 20, paddingTop: 15, borderTop: '1px solid #dcfce7', fontSize: 12, fontWeight: 700, color: '#059669' }}>
        Akurasi Pakar Zoologi: {score} Lulus
      </div>
    </div>
  );
};
