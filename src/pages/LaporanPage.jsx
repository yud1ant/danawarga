import { useEffect, useMemo, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import QRCodeLib from 'qrcode';
import useAppStore from '../store/appStore';
import { useShallow } from 'zustand/react/shallow';
import useAuthStore from '../store/authStore';
import { fmt, fmtDate, fmtMonth, genMonths, getIuranStartMonth, resolveIuranNominal, isIuranActiveForWarga, getEffectiveDawis } from '../utils';
import { DEFAULT_JENIS_IURAN } from '../constants';
import CustomSelect from '../components/CustomSelect';
import { uploadArchiveFile } from '../lib/mediaUpload';
import { isFundTransferTransaction } from '../lib/fundTransfer';
import TalanganSpCard from '../components/TalanganSpCard';
import BukuTabunganModal from '../components/BukuTabungan';
import { getBukuTabungan } from '../lib/bukuTabungan';
import { getSpWithdrawalLiquidity } from '../lib/withdrawalLiquidity';

const MAX_ARCHIVE_FILE_SIZE = 5 * 1024 * 1024;

function textBytes(text) {
  return new TextEncoder().encode(text);
}

function concatBytes(parts) {
  const total = parts.reduce((sum, part) => sum + part.length, 0);
  const output = new Uint8Array(total);
  let offset = 0;
  parts.forEach((part) => {
    output.set(part, offset);
    offset += part.length;
  });
  return output;
}

function createPdfFromStreams(streams) {
  const pageObjects = streams.map((stream, index) => ({
    pageId: 4 + (index * 2),
    contentId: 5 + (index * 2),
    stream,
  }));
  const pageKids = pageObjects.map(page => `${page.pageId} 0 R`).join(' ');
  const objects = [
    textBytes(`1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n`),
    textBytes(`2 0 obj\n<< /Type /Pages /Kids [${pageKids}] /Count ${streams.length} >>\nendobj\n`),
    textBytes(`3 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n`),
  ];

  pageObjects.forEach(page => {
    const streamBytes = textBytes(page.stream);
    objects.push(textBytes(`${page.pageId} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R >> >> /Contents ${page.contentId} 0 R >>\nendobj\n`));
    objects.push(textBytes(`${page.contentId} 0 obj\n<< /Length ${streamBytes.length} >>\nstream\n${page.stream}\nendstream\nendobj\n`));
  });

  const parts = [textBytes('%PDF-1.4\n')];
  const offsets = [0];
  objects.forEach(object => {
    offsets.push(parts.reduce((sum, part) => sum + part.length, 0));
    parts.push(object);
  });
  const body = concatBytes(parts);
  const xrefOffset = body.length;
  let xref = `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  offsets.slice(1).forEach(offset => {
    xref += `${String(offset).padStart(10, '0')} 00000 n \n`;
  });
  xref += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`;
  return new Blob([body, textBytes(xref)], { type: 'application/pdf' });
}

function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

function createSignatureQrPayload({ organizationName, role, name, documentName, reference, date }) {
  return [
    'DANAWARGA_SIGNATURE',
    `KOMUNITAS=${organizationName || 'DANAWARGA'}`,
    `DOKUMEN=${documentName || '-'}`,
    `REFERENSI=${reference || '-'}`,
    `JABATAN=${role || '-'}`,
    `NAMA=${name || '-'}`,
    `TANGGAL=${date || '-'}`,
  ].join('\n');
}

function localDateStr(date = new Date()) {
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, '0'),
    String(date.getDate()).padStart(2, '0'),
  ].join('-');
}

function qrPdfCommands(value, x, y, size) {
  const qr = QRCodeLib.create(value || '-', { errorCorrectionLevel: 'M' });
  const matrixSize = qr.modules.size;
  const modules = qr.modules.data;
  const cellSize = size / matrixSize;
  const commands = [
    `q 1 g ${x - 2} ${y - 2} ${size + 4} ${size + 4} re f 0.8 G 0.3 w ${x - 2} ${y - 2} ${size + 4} ${size + 4} re S 0 g`,
  ];

  modules.forEach((isDark, index) => {
    if (!isDark) return;
    const col = index % matrixSize;
    const row = Math.floor(index / matrixSize);
    const px = x + (col * cellSize);
    const py = y + ((matrixSize - row - 1) * cellSize);
    commands.push(`${px.toFixed(2)} ${py.toFixed(2)} ${Math.max(cellSize, 0.6).toFixed(2)} ${Math.max(cellSize, 0.6).toFixed(2)} re f`);
  });

  commands.push('Q');
  return commands.join('\n');
}

export default function LaporanPage() {
  const [loading, setLoading] = useState(false);
  // ── Roles ──
  const { isAdmin, isBendahara, isKoordinator } = useOutletContext() || {};
  const canSeeSP = isAdmin || isBendahara;           // Simpan Pinjam: hanya admin & bendahara
  const canSeeTunggakan = isAdmin || isBendahara || isKoordinator;  // Tunggakan: + koordinator

  const { txns, payments, funds, loans, wargaList, familyGroups, settings, withdrawals, archives, addArchive, setToast, getFin, lunasiTalanganManual } = useAppStore(useShallow(s => ({ txns: s.txns, payments: s.payments, funds: s.funds, loans: s.loans, wargaList: s.wargaList, familyGroups: s.familyGroups, settings: s.settings, withdrawals: s.withdrawals, archives: s.archives, addArchive: s.addArchive, setToast: s.setToast, getFin: s.getFin, lunasiTalanganManual: s.lunasiTalanganManual, arisans: s.arisans })));
  const { user } = useAuthStore();
  const fin = getFin();
  const financeFunds = fin.funds || funds;
  const now = new Date();
  const curM = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  const getTxnMonthValue = (t) => (t?.tanggal || t?._date || t?.created_at || '').slice(0, 7);
  const reportStartMonth = useMemo(() => {
    const txnMonths = (txns || [])
      .map(getTxnMonthValue)
      .filter(Boolean)
      .sort();
    return txnMonths[0] || settings?.iuran_mulai || curM;
  }, [curM, settings?.iuran_mulai, txns]);
  const iuranStartMonth = settings?.iuran_mulai && settings.iuran_mulai <= curM ? settings.iuran_mulai : curM;
  const reportMths = useMemo(() => genMonths(reportStartMonth), [reportStartMonth]);
  const iuranMths = useMemo(() => genMonths(iuranStartMonth), [iuranStartMonth]);
  const defaultMonth = reportMths.includes(curM) ? curM : (reportMths[0] || curM);
  
  const [startMonth, setStartMonth] = useState(defaultMonth);
  const [endMonth, setEndMonth] = useState(defaultMonth);
  const [reportMode, setReportMode] = useState('detail');
  const [bukuWarga, setBukuWarga] = useState(null);

  useEffect(() => {
    if (!reportMths.includes(startMonth)) setStartMonth(defaultMonth);
    if (!reportMths.includes(endMonth) || endMonth < startMonth) setEndMonth(defaultMonth >= startMonth ? defaultMonth : startMonth);
  }, [defaultMonth, endMonth, reportMths, startMonth]);

  const ji = settings?.jenis_iuran || DEFAULT_JENIS_IURAN;
  const spAktif = settings?.sp_aktif !== false;
  const koordList = settings?.koordinator_list || [];
  const sebutanWarga = settings?.sebutan_anggota || 'Warga';
  const sebutanKoordinator = settings?.sebutan_koordinator || 'Koordinator';
  const wName = id => wargaList.find(w => w.id === id)?.nama || '-';

  // Helper: baca tanggal dari transaksi (support lama & baru)
  const getTxnMonth = (t) => (t.tanggal || t._date || t.created_at || '').slice(0, 7);
  const getTxnDate = (t) => (t.tanggal || t._date || t.created_at || '').slice(0, 10);
  const getPrevMonth = (ym) => {
    const [y, m] = ym.split('-').map(Number);
    if (!y || !m) return '';
    return m === 1 ? `${y - 1}-12` : `${y}-${String(m - 1).padStart(2, '0')}`;
  };
  const getFundName = (fundId) => {
    const iuran = ji.find(j => j.fund_id === fundId);
    const fund = financeFunds.find(f => f.id === fundId) || funds.find(f => f.id === fundId);
    return iuran?.nama || fund?.nama || fundId || 'Kas';
  };
  const getTxnCategory = (t) => {
    if (t.jenis_txn === 'IURAN') return `Setoran ${getFundName(t.dana)}`;
    if (t.jenis_txn === 'SIMPANAN') return 'Simpanan Warga';
    if (t.jenis_txn === 'PINJAMAN') return 'Pinjaman';
    if (t.jenis_txn === 'PENARIKAN') return 'Penarikan Simpanan';
    if (t.jenis_txn === 'SALDO_AWAL') return 'Saldo Awal';
    if (isFundTransferTransaction(t)) return 'Transfer Dompet';
    return t.kategori || t.jenis_txn || getFundName(t.dana);
  };
  const getTxnDescription = (t) => {
    const wargaName = t.warga_id ? wName(t.warga_id) : '';
    const parts = [
      t.ket || t.keterangan || t.deskripsi || t.catatan || '',
      t.bulan ? `Periode ${fmtMonth(t.bulan)}` : '',
      wargaName && wargaName !== '-' ? wargaName : '',
    ].filter(Boolean);
    return parts.join(' - ') || getTxnCategory(t);
  };
  const getTxnOfficer = (t) => (
    t.petugas
    || t.created_by_name
    || t.metadata?.actor?.nama
    || t.admin_name
    || t.operator
    || 'Bendahara'
  );
  const htmlEscape = (value) => String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
  const normalizeFundName = (value) => String(value || '').trim().toLowerCase().replace(/\s+/g, ' ');
  const txnsByFund = useMemo(() => (txns || []).reduce((acc, t) => {
    if (!t.dana) return acc;
    acc[t.dana] = (acc[t.dana] || 0) + 1;
    return acc;
  }, {}), [txns]);
  const settingsFundIds = useMemo(() => new Set((ji || []).map(j => j.fund_id).filter(Boolean)), [ji]);
  const reportFunds = useMemo(() => {
    const fundsByName = (financeFunds || []).reduce((acc, fund) => {
      const key = normalizeFundName(fund.nama);
      if (!key) return acc;
      if (!acc[key]) acc[key] = [];
      acc[key].push(fund);
      return acc;
    }, {});

    return (financeFunds || []).filter(fund => {
      const key = normalizeFundName(fund.nama);
      const hasTransactions = (txnsByFund[fund.id] || 0) > 0;
      const usedInSettings = settingsFundIds.has(fund.id);
      const isArchivedFund = String(fund?.nama || '').trim().toLowerCase().startsWith('arsip -');
      const duplicatePeers = (fundsByName[key] || []).filter(peer => peer.id !== fund.id);
      const hasActiveDuplicatePeer = duplicatePeers.some(peer => (
        settingsFundIds.has(peer.id) || (txnsByFund[peer.id] || 0) > 0
      ));

      if (isArchivedFund && !usedInSettings) return false;
      if (hasActiveDuplicatePeer && !hasTransactions && !usedInSettings) return false;
      return true;
    });
  }, [financeFunds, settingsFundIds, txnsByFund]);

  // Rekap simpanan sampai akhir periode. Rumusnya sama dengan rekap SIMPIN dan buku tabungan:
  // hanya SIMPANAN MASUK dan PENARIKAN dana SP (angsuran dan pencairan pinjaman tidak ikut).
  const rekapSimpanan = (wargaList || []).map(w => {
    const buku = getBukuTabungan(txns, withdrawals, w.id, { sampaiBulan: endMonth });
    return { ...w, totalMasuk: buku.totalSetor, totalTarik: buku.totalTarik, saldo: buku.saldo };
  }).filter(w => w.saldo !== 0 || w.totalMasuk > 0).sort((a, b) => b.saldo - a.saldo);

  // Filter Mutasi Kas berdasarkan periode - FIXED: pakai getTxnMonth
  const isOpeningBalanceTxn = (t) => t.jenis_txn === 'SALDO_AWAL';
  const isLoanDisbursementTxn = (t) => (
    t.jenis_txn === 'PENGELUARAN'
    && String(t.keterangan || '').toLowerCase().includes('pencairan pinjaman')
  );
  const periodTxns = txns.filter(t => {
    const m = getTxnMonth(t);
    return m >= startMonth && m <= endMonth && m !== ''; // buang yg tanggal kosong
  });
  const filteredTxns = periodTxns.filter(t => !isOpeningBalanceTxn(t));
  const fundMutationTxns = filteredTxns.filter(t => !isLoanDisbursementTxn(t));
  const cashFlowTxns = filteredTxns.filter(t => (
    !isLoanDisbursementTxn(t) && !isFundTransferTransaction(t)
  ));

  const filteredPayments = payments.filter(p => {
    const m = p.tanggal?.slice(0, 7);
    return m >= startMonth && m <= endMonth;
  });

  const filteredWithdrawals = (withdrawals || []).filter(w => {
    const m = (w.tanggal_dicairkan || w.tanggal || '').slice(0, 7);
    return w.status === 'APPROVED' && m >= startMonth && m <= endMonth;
  });

  const sortedReportTxns = [...cashFlowTxns].sort((a, b) => {
    const ad = getTxnDate(a);
    const bd = getTxnDate(b);
    return ad === bd ? String(a.id || '').localeCompare(String(b.id || '')) : ad.localeCompare(bd);
  });
  const reportInflows = sortedReportTxns
    .filter(t => t.jenis === 'MASUK')
    .map(t => ({
      date: getTxnDate(t) || '-',
      category: getTxnCategory(t),
      description: getTxnDescription(t),
      officer: getTxnOfficer(t),
      amount: Number(t.jumlah || 0),
    }));
  const reportOutflows = sortedReportTxns
    .filter(t => t.jenis === 'KELUAR')
    .map(t => ({
      date: getTxnDate(t) || '-',
      category: getTxnCategory(t),
      description: getTxnDescription(t),
      officer: getTxnOfficer(t),
      amount: Number(t.jumlah || 0),
    }));
  const reportSummary = Object.values(sortedReportTxns.reduce((acc, t) => {
    const key = getTxnCategory(t);
    if (!acc[key]) acc[key] = { category: key, count: 0, inflow: 0, outflow: 0 };
    acc[key].count += 1;
    if (t.jenis === 'MASUK') acc[key].inflow += Number(t.jumlah || 0);
    if (t.jenis === 'KELUAR') acc[key].outflow += Number(t.jumlah || 0);
    return acc;
  }, {})).map(item => ({ ...item, balance: item.inflow - item.outflow }));

  // ── Fungsi Hitung Saldo Historis - FIXED: ikut kurangi withdrawals APPROVED ──
  const getFundCurrentBalance = (fundId) => Number((financeFunds || []).find(f => f.id === fundId)?.saldo || 0);
  const getFundNetMutation = (fundId, predicate) => (txns || [])
    .filter(t => t.dana === fundId && !isOpeningBalanceTxn(t) && !isLoanDisbursementTxn(t) && predicate(getTxnMonth(t), t))
    .reduce((total, t) => {
      const amount = Number(t.jumlah || 0);
      if (t.jenis === 'MASUK') return total + amount;
      if (t.jenis === 'KELUAR') return total - amount;
      return total;
    }, 0);
  const getFundBalanceAt = (fundId, endM) => {
    const netAfterPeriod = getFundNetMutation(fundId, m => m && m > endM);
    return getFundCurrentBalance(fundId) - netAfterPeriod;
  };
  const getFundOpeningBalanceAt = (fundId, startM) => {
    const endingBalance = getFundBalanceAt(fundId, endMonth);
    const netInPeriod = getFundNetMutation(fundId, m => m && m >= startM && m <= endMonth);
    return endingBalance - netInPeriod;
  };
  const getTotalOpeningBalanceAt = (startM) => reportFunds.reduce((s, f) => s + getFundOpeningBalanceAt(f.id, startM), 0);

  const mutasi = {
    masuk: cashFlowTxns.filter(t => t.jenis === 'MASUK').reduce((s, t) => s + t.jumlah, 0),
    keluarTxns: cashFlowTxns.filter(t => t.jenis === 'KELUAR').reduce((s, t) => s + t.jumlah, 0),
    // APPROVED withdrawals pada periode ini sebagai sumber pengeluaran
    keluarWd: filteredWithdrawals.reduce((s, w) => s + w.jumlah, 0),
  };
  // Anti double-count: withdrawal APPROVED biasanya sudah masuk ke txns KELUAR saat dicairkan.
  // Pakai nilai terbesar agar tidak ada yang tertinggal, tanpa hitung ganda.
  mutasi.keluar = Math.max(mutasi.keluarTxns, mutasi.keluarWd);
  mutasi.selisih = mutasi.masuk - mutasi.keluar;

  // ── Total Piutang Aktual (sinkron dengan Dashboard) ──
  // Pakai l.sisa (sisa hutang warga), bukan l.jumlah - total_payments.
  // Filter: hanya pinjaman yang dicairkan s.d. akhir periode, masih aktif/terlambat.
  const totalPiutang = loans
    .filter(l => {
      const loanMonth = (l.tanggal || '').slice(0, 7);
      return loanMonth !== '' && loanMonth <= endMonth && ['AKTIF', 'TERLAMBAT', 'DISETUJUI'].includes(l.status);
    })
    .reduce((s, l) => s + (l.sisa || 0), 0);

  // Tunggakan per koordinator
  const reportMonths = iuranMths.filter(m => m >= startMonth && m <= endMonth);
  const dawisGroups = [...koordList.map(k => ({ dawis: k.id, label: k.nama })), { dawis: '', label: `Tanpa ${sebutanKoordinator}` }].map(({ dawis, label }) => {
    const dWarga = wargaList.filter(w => (dawis ? getEffectiveDawis(w, familyGroups, wargaList) === dawis : !getEffectiveDawis(w, familyGroups, wargaList)) && w.aktif !== false);
    const wargaTunggakan = dWarga.map(w => {
      const tgPerJenis = ji.map(j => {
        const aktif = isIuranActiveForWarga(w, j, familyGroups);
        if (!aktif) return { ...j, tg: [] };
        const paid = new Set(txns.filter(t => t.jenis_txn === 'IURAN' && t.dana === j.fund_id && t.warga_id === w.id && t.bulan).map(t => t.bulan));
        const mulai = getIuranStartMonth(w, settings, j);
        return { ...j, tg: reportMonths.filter(m => m >= mulai && !paid.has(m)) };
      });
      const total = tgPerJenis.reduce((s, j) => s + (j.tg.length * resolveIuranNominal(w, j)), 0);
      return { ...w, tgPerJenis, total };
    }).filter(w => w.total > 0);
    return { dawis, label, wargaTunggakan, totalDawis: wargaTunggakan.reduce((s, w) => s + w.total, 0) };
  });
  const grandTotal = dawisGroups.reduce((s, d) => s + d.totalDawis, 0);

  const cetakPDF = (action = 'download') => {
    const reportKey = `laporan|${reportMode}|${startMonth}|${endMonth}`;
    const existingReports = (archives || []).filter(item => item.metadata?.reportKey === reportKey);
    const revision = existingReports.length;
    if (action === 'archive') {
      const message = revision
        ? `Laporan periode dan jenis ini sudah pernah diarsipkan. Simpan sebagai Revisi ${revision}?`
        : 'Laporan ini akan disimpan sebagai arsip publik dan dapat didownload warga. Lanjutkan?';
      if (!window.confirm(message)) return;
    }
    setLoading(true);
    setTimeout(async () => {
      const saldoAwal = getTotalOpeningBalanceAt(startMonth);
      const saldoAkhir = reportFunds.reduce((s, f) => s + getFundBalanceAt(f.id, endMonth), 0);
      const fundSummaryRows = reportFunds
        .map(fund => {
          const fundTxns = fundMutationTxns.filter(t => t.dana === fund.id);
          const kasMasuk = fundTxns.filter(t => t.jenis === 'MASUK').reduce((s, t) => s + Number(t.jumlah || 0), 0);
          const kasKeluar = fundTxns.filter(t => t.jenis === 'KELUAR').reduce((s, t) => s + Number(t.jumlah || 0), 0);
          return {
            id: fund.id,
            name: fund.nama || getFundName(fund.id),
            saldoAwal: getFundOpeningBalanceAt(fund.id, startMonth),
            kasMasuk,
            kasKeluar,
            saldoAkhir: getFundBalanceAt(fund.id, endMonth),
            transaksi: fundTxns.length,
          };
        })
        .filter(item => item.saldoAwal !== 0 || item.kasMasuk !== 0 || item.kasKeluar !== 0 || item.saldoAkhir !== 0 || item.transaksi !== 0)
        .sort((a, b) => a.name.localeCompare(b.name));
      const periodLabel = startMonth === endMonth ? fmtMonth(startMonth) : `${fmtMonth(startMonth)} s/d ${fmtMonth(endMonth)}`;
      const createdDate = localDateStr();
      const todayLabel = fmtDate(createdDate);
      const organizationName = settings?.nama_komunitas || settings?.nama_rt || 'DANAWARGA';
      const signatureCity = settings?.kota_komunitas || 'Kota';
      const ketuaName = settings?.ketua_komunitas || 'Ketua Komunitas';
      const bendaharaName = settings?.bendahara_komunitas || user?.nama || user?.name || 'Bendahara';
      const useSignatureQr = settings?.tanda_tangan_qr_aktif !== false;
      const documentName = `Laporan Kas ${periodLabel}`;
      const sanitize = (value) => String(value ?? '-')
        .normalize('NFKD')
        .replace(/[^\x20-\x7E]/g, '')
        .replace(/\\/g, '\\\\')
        .replace(/\(/g, '\\(')
        .replace(/\)/g, '\\)');
      const money = (value) => fmt(value).replace(/\u00a0/g, ' ');
      const fit = (value, length = 28) => {
        const clean = sanitize(value);
        return clean.length > length ? `${clean.slice(0, Math.max(0, length - 3))}...` : clean;
      };
      const streams = [];
      let text = [];
      let y = 792;
      let page = 0;
      const add = (value, x, size = 9) => {
        text.push(`BT /F1 ${size} Tf ${x} ${y} Td (${sanitize(value)}) Tj ET`);
      };
      const line = (x1, y1, x2, y2, width = '0.3') => {
        text.push(`${width} w ${x1} ${y1} m ${x2} ${y2} l S`);
      };
      const rect = (x, yPosition, width, height, fill = false, gray = '0.95') => {
        text.push(fill ? `${gray} g ${x} ${yPosition} ${width} ${height} re f 0 g` : `0.3 w ${x} ${yPosition} ${width} ${height} re S`);
      };
      const addFooter = () => {
        text.push('BT /F1 7 Tf 56 34 Td (Dokumen ini dibuat otomatis oleh aplikasi DANAWARGA. Powered by danawarga.id) Tj ET');
      };
      const newPage = () => {
        if (text.length) {
          addFooter();
          streams.push(text.join('\n'));
        }
        page += 1;
        text = [];
        y = 792;
        add(String(organizationName).toUpperCase(), 56, 14);
        y -= 17;
        add(settings?.nama_rt || settings?.jenis_komunitas || 'Laporan Keuangan Komunitas', 56, 8);
        y -= 17;
        line(56, y, 539, y, '0.8');
        y -= 6;
        line(56, y, 539, y, '0.3');
        y -= 30;
        add('LAPORAN KAS BULANAN', 196, 16);
        y -= 19;
        add(`Periode: ${periodLabel}`, 56, 9);
        add(`Jenis: ${reportMode === 'summary' ? 'Ringkasan per Dompet' : 'Rincian Transaksi'}`, 230, 9);
        add(`Halaman ${page}`, 480, 9);
        y -= 24;
      };
      const ensureSpace = (height = 18) => {
        if (y - height < 56) newPage();
      };
      const row = (cells, xs, size = 8, height = 18) => {
        ensureSpace(height);
        cells.forEach((cell, index) => add(cell, xs[index], size));
        y -= height;
      };
      const tableHeader = (cells, xs, height = 20) => {
        ensureSpace(height);
        rect(56, y - 6, 483, height, true, '0.92');
        rect(56, y - 6, 483, height, false);
        cells.forEach((cell, index) => add(cell, xs[index], 8));
        y -= height;
        line(56, y + 8, 539, y + 8);
      };
      const tableRow = (cells, xs, height = 18) => {
        ensureSpace(height);
        cells.forEach((cell, index) => add(cell, xs[index], 7));
        line(56, y - 5, 539, y - 5, '0.2');
        y -= height;
      };
      const addSummaryBoxes = () => {
        const boxes = [
          ['Saldo Awal', money(saldoAwal)],
          ['Kas Masuk', money(mutasi.masuk)],
          ['Kas Keluar', money(mutasi.keluar)],
          ['Saldo Akhir', money(saldoAkhir)],
          ['Transaksi', String(sortedReportTxns.length)],
        ];
        boxes.forEach(([label, value], index) => {
          const x = 56 + (index * 98);
          rect(x, y - 34, 90, 42, true, index === 1 ? '0.94' : index === 2 ? '0.96' : '0.97');
          rect(x, y - 34, 90, 42, false);
          text.push(`BT /F1 7 Tf ${x + 8} ${y - 7} Td (${sanitize(label)}) Tj ET`);
          text.push(`BT /F1 9 Tf ${x + 8} ${y - 24} Td (${sanitize(value)}) Tj ET`);
        });
        y -= 58;
      };
      const addFundSummaryDetails = () => {
        row(['RINGKASAN PER DOMPET'], [56], 11, 20);
        tableHeader(['Dompet Dana', 'Saldo Awal', 'Kas Masuk', 'Kas Keluar', 'Saldo Akhir'], [62, 200, 292, 384, 476]);
        if (fundSummaryRows.length === 0) {
          tableRow(['Tidak ada data pada periode ini.', '', '', '', ''], [62, 200, 292, 384, 476], 18);
        }
        fundSummaryRows.forEach(item => {
          tableRow([
            fit(item.name, 24),
            money(item.saldoAwal),
            money(item.kasMasuk),
            money(item.kasKeluar),
            money(item.saldoAkhir),
          ], [62, 200, 292, 384, 476], 17);
        });
        rect(56, y - 5, 483, 20, true, '0.92');
        row(['TOTAL', money(saldoAwal), money(mutasi.masuk), money(mutasi.keluar), money(saldoAkhir)], [62, 200, 292, 384, 476], 8, 20);
        y -= 10;
      };
      const addSignatures = () => {
        ensureSpace(130);
        add(`${signatureCity}, ${todayLabel}`, 392, 9);
        y -= 26;
        add('Mengetahui,', 92, 9);
        add('Bendahara,', 392, 9);
        y -= 15;
        add('Ketua', 92, 9);
        if (useSignatureQr) {
          text.push(qrPdfCommands(createSignatureQrPayload({
            organizationName,
            documentName,
            reference: periodLabel,
            role: 'Ketua Komunitas',
            name: ketuaName,
            date: todayLabel,
          }), 120, y - 48, 42));
          text.push(qrPdfCommands(createSignatureQrPayload({
            organizationName,
            documentName,
            reference: periodLabel,
            role: 'Bendahara Komunitas',
            name: bendaharaName,
            date: todayLabel,
          }), 410, y - 48, 42));
        }
        y -= 58;
        line(80, y, 220, y);
        line(360, y, 500, y);
        y -= 13;
        add(fit(ketuaName, 26), 92, 8);
        add(fit(bendaharaName, 26), 382, 8);
      };

      newPage();
      addSummaryBoxes();
      addFundSummaryDetails();
      if (reportMode === 'summary') {
        row(['CATATAN'], [56], 11, 18);
        row([`Total transaksi periode ini: ${sortedReportTxns.length}`], [62], 8, 16);
      } else {
        const renderDetail = (title, rows) => {
          row([title], [56], 11, 20);
          tableHeader(['Tanggal', 'Kategori', 'Uraian', 'Petugas', 'Nominal'], [62, 122, 222, 402, 476]);
          if (rows.length === 0) {
            tableRow(['Tidak ada data pada periode ini.', '', '', '', ''], [62, 122, 222, 402, 476], 18);
          }
          rows.forEach(transaction => {
            tableRow([
              transaction.date || '-',
              fit(transaction.category, 18),
              fit(transaction.description, 34),
              fit(transaction.officer, 12),
              money(transaction.amount),
            ], [62, 122, 222, 402, 476], 16);
          });
        };
        renderDetail('RINCIAN PENERIMAAN', reportInflows);
        y -= 12;
        renderDetail('RINCIAN PENGELUARAN', reportOutflows);
      }
      addSignatures();
      addFooter();
      streams.push(text.join('\n'));
      const pdfBlob = createPdfFromStreams(streams);
      const filePeriod = `${startMonth}${startMonth === endMonth ? '' : `-${endMonth}`}`;
      const modeLabel = reportMode === 'summary' ? 'Ringkas' : 'Rinci';
      const filename = `laporan-kas-${reportMode === 'summary' ? 'ringkas' : 'rinci'}-${filePeriod}.pdf`;
      if (action === 'download') {
        downloadBlob(pdfBlob, filename);
        setLoading(false);
        return;
      }

      try {
        if (pdfBlob.size > MAX_ARCHIVE_FILE_SIZE) throw new Error('Ukuran PDF melebihi batas arsip 5 MB.');
        const file = new File([pdfBlob], filename, { type: 'application/pdf' });
        const uploaded = await uploadArchiveFile(file, { folder: 'danawarga/archives' });
        addArchive({
          title: `Laporan Kas - ${periodLabel} - ${modeLabel}${revision ? ` (Revisi ${revision})` : ''}`,
          category: 'Laporan',
          document_date: createdDate,
          visibility: 'public',
          description: `Dibuat dari menu Laporan oleh ${user?.nama || user?.name || 'Admin'}.`,
          file: uploaded,
          created_by: user?.id || user?.warga_id || '',
          created_by_name: user?.nama || user?.name || 'Admin',
          metadata: {
            generatedFrom: 'laporan',
            reportKey,
            reportMode,
            startMonth,
            endMonth,
            revision,
          },
        });
        setToast('Laporan resmi berhasil diarsipkan.');
      } catch (error) {
        console.error('Gagal mengarsipkan laporan:', error);
        alert(error?.message || 'Laporan gagal diarsipkan. Coba ulangi.');
      } finally {
        setLoading(false);
      }
    }, 100);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      {/* Filter Periode */}
      <div className="card" style={{ padding: '16px 20px', background: '#eff6ff', border: '1px solid #bfdbfe', position: 'relative', zIndex: 1 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
          <div style={{ flex: 1 }}>
            <CustomSelect 
              label="Mulai"
              options={reportMths.map(m => ({ id: m, nama: fmtMonth(m) }))}
              value={startMonth}
              onChange={val => setStartMonth(val)}
            />
          </div>
          <div style={{ flex: 1 }}>
            <CustomSelect 
              label="Sampai"
              options={reportMths.filter(m => m >= startMonth).map(m => ({ id: m, nama: fmtMonth(m) }))}
              value={endMonth}
              onChange={val => setEndMonth(val)}
            />
          </div>
        </div>
        <div style={{ marginTop: 14, display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
          <span style={{ fontSize: 11, fontWeight: 900, color: '#64748b', textTransform: 'uppercase', letterSpacing: 0.8 }}>Jenis Laporan</span>
          {[
            { id: 'detail', label: 'Rinci' },
            { id: 'summary', label: 'Ringkas' },
          ].map(mode => (
            <button
              key={mode.id}
              type="button"
              onClick={() => setReportMode(mode.id)}
              style={{
                border: 'none',
                borderRadius: 999,
                padding: '8px 14px',
                fontSize: 12,
                fontWeight: 800,
                cursor: 'pointer',
                background: reportMode === mode.id ? '#1d4ed8' : '#fff',
                color: reportMode === mode.id ? '#fff' : '#334155',
                boxShadow: reportMode === mode.id ? '0 10px 18px rgba(29,78,216,.18)' : 'inset 0 0 0 1px #cbd5e1',
              }}
            >
              {mode.label}
            </button>
          ))}
        </div>
      </div>

      {/* Dana per jenis iuran - Rincian Penuh per Dompet */}
      {ji.map(j => {
        const saldoAwal   = getFundOpeningBalanceAt(j.fund_id, startMonth);
        const saldoAkhir  = getFundBalanceAt(j.fund_id, endMonth);

        // Pemasukan periode ini
        const pemasukanTxns = fundMutationTxns.filter(t => t.dana === j.fund_id && t.jenis === 'MASUK');
        const totalMasuk    = pemasukanTxns.reduce((s, t) => s + t.jumlah, 0);

        // Pengeluaran per jenis (rincian)
        const pengeluaranTxns = fundMutationTxns.filter(t => t.dana === j.fund_id && t.jenis === 'KELUAR');
        const totalKeluar = pengeluaranTxns.reduce((s, t) => s + t.jumlah, 0);
        // Urutkan pengeluaran dari terlama ke terbaru
        const pengeluaranSorted = [...pengeluaranTxns].sort((a, b) => (getTxnMonth(a) > getTxnMonth(b) ? 1 : -1));

        return (
          <div key={j.id} className="card" style={{ padding: 0, overflow: 'hidden' }}>
            {/* Header Dompet */}
            <div style={{ padding: '10px 14px', background: j.warna ? j.warna + '15' : '#f8fafc', borderLeft: `4px solid ${j.warna || '#dc2626'}`, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div style={{ fontWeight: 900, fontSize: 13, color: j.warna || '#1e293b', textTransform: 'uppercase' }}>{j.nama}</div>
              <div style={{ fontSize: 12, fontWeight: 800, color: saldoAkhir >= 0 ? '#1d4ed8' : '#dc2626' }}>{fmt(saldoAkhir)}</div>
            </div>

            <div style={{ padding: '10px 14px', display: 'flex', flexDirection: 'column', gap: 6 }}>
              {/* Saldo Awal */}
              <div className="row" style={{ padding: '3px 0' }}>
                <span style={{ fontSize: 11, color: '#94a3b8', fontStyle: 'italic' }}>Saldo Awal Periode</span>
                <span style={{ fontSize: 12, fontWeight: 700, color: '#64748b' }}>{fmt(saldoAwal)}</span>
              </div>

              {/* Pemasukan */}
              <div className="row" style={{ padding: '3px 0', borderTop: '1px solid #f1f5f9', marginTop: 2 }}>
                <span style={{ fontSize: 12, color: '#15803d', fontWeight: 700 }}>+ Total Pemasukan</span>
                <span style={{ fontSize: 12, fontWeight: 800, color: '#15803d' }}>{fmt(totalMasuk)}</span>
              </div>

              {/* Pengeluaran - Rincian per Transaksi */}
              {totalKeluar > 0 && (
                <>
                  <div className="row" style={{ padding: '3px 0', borderTop: '1px solid #f1f5f9', marginTop: 2 }}>
                    <span style={{ fontSize: 12, color: '#dc2626', fontWeight: 700 }}>− Total Pengeluaran</span>
                    <span style={{ fontSize: 12, fontWeight: 800, color: '#dc2626' }}>{fmt(totalKeluar)}</span>
                  </div>
                  {/* Daftar tiap transaksi keluar */}
                  {pengeluaranSorted.map((t, idx) => (
                    <div key={t.id || idx} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', padding: '4px 4px 4px 14px', borderBottom: idx < pengeluaranSorted.length - 1 ? '1px dashed #f8fafc' : 'none', gap: 8 }}>
                      <div style={{ flex: 1 }}>
                        <div style={{ fontSize: 11, color: '#475569', fontWeight: 600 }}>{t.ket || t.keterangan || t.jenis_txn || 'Pengeluaran'}</div>
                        <div style={{ fontSize: 10, color: '#94a3b8', marginTop: 1 }}>{fmtDate(t.tanggal || t._date || '')}</div>
                      </div>
                      <span style={{ fontSize: 11, fontWeight: 800, color: '#ef4444', whiteSpace: 'nowrap' }}>−{fmt(t.jumlah)}</span>
                    </div>
                  ))}
                </>
              )}

              {/* Saldo Akhir */}
              <div className="row" style={{ padding: '6px 0', borderTop: '2px solid #e2e8f0', marginTop: 4 }}>
                <span style={{ fontSize: 12, fontWeight: 900 }}>Saldo Akhir Periode</span>
                <span style={{ fontSize: 13, fontWeight: 900, color: saldoAkhir >= 0 ? '#1d4ed8' : '#dc2626' }}>{fmt(saldoAkhir)}</span>
              </div>
            </div>
          </div>
        );
      })}

      {/* Dana SP & Rekap Simpanan - KHUSUS ADMIN & BENDAHARA */}
      {spAktif && canSeeSP && (
        <>
          {/* Kartu SP */}
          {(() => {
            const saldoAwal  = getFundOpeningBalanceAt('SP', startMonth);
            const saldoAkhir = getFundBalanceAt('SP', endMonth);
            const pemasukanTxns = fundMutationTxns.filter(t => t.dana === 'SP' && t.jenis === 'MASUK');
            const totalMasuk    = pemasukanTxns.reduce((s, t) => s + t.jumlah, 0);
            const pengeluaranTxns = fundMutationTxns.filter(t => t.dana === 'SP' && t.jenis === 'KELUAR');
            const totalKeluar = pengeluaranTxns.reduce((s, t) => s + t.jumlah, 0);
            const pengeluaranSorted = [...pengeluaranTxns].sort((a, b) => (getTxnMonth(a) > getTxnMonth(b) ? 1 : -1));
            return (
              <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
                <div style={{ padding: '10px 14px', background: '#f0fdf4', borderLeft: '4px solid #15803d', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div style={{ fontWeight: 900, fontSize: 13, color: '#15803d' }}>💰 SIMPAN PINJAM</div>
                  <div style={{ fontSize: 12, fontWeight: 800, color: '#1d4ed8' }}>{fmt(saldoAkhir)}</div>
                </div>
                <div style={{ padding: '10px 14px', display: 'flex', flexDirection: 'column', gap: 6 }}>
                  <div className="row" style={{ padding: '3px 0' }}>
                    <span style={{ fontSize: 11, color: '#94a3b8', fontStyle: 'italic' }}>Saldo Awal Periode</span>
                    <span style={{ fontSize: 12, fontWeight: 700, color: '#64748b' }}>{fmt(saldoAwal)}</span>
                  </div>
                  <div className="row" style={{ padding: '3px 0', borderTop: '1px solid #f1f5f9', marginTop: 2 }}>
                    <span style={{ fontSize: 12, color: '#15803d', fontWeight: 700 }}>+ Total Pemasukan</span>
                    <span style={{ fontSize: 12, fontWeight: 800, color: '#15803d' }}>{fmt(totalMasuk)}</span>
                  </div>
                  {totalKeluar > 0 && (
                    <>
                      <div className="row" style={{ padding: '3px 0', borderTop: '1px solid #f1f5f9', marginTop: 2 }}>
                        <span style={{ fontSize: 12, color: '#dc2626', fontWeight: 700 }}>− Total Pengeluaran</span>
                        <span style={{ fontSize: 12, fontWeight: 800, color: '#dc2626' }}>{fmt(totalKeluar)}</span>
                      </div>
                      {pengeluaranSorted.map((t, idx) => (
                        <div key={t.id || idx} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', padding: '4px 4px 4px 14px', borderBottom: idx < pengeluaranSorted.length - 1 ? '1px dashed #f8fafc' : 'none', gap: 8 }}>
                          <div style={{ flex: 1 }}>
                            <div style={{ fontSize: 11, color: '#475569', fontWeight: 600 }}>{t.ket || t.keterangan || t.jenis_txn || 'Pengeluaran'}</div>
                            <div style={{ fontSize: 10, color: '#94a3b8', marginTop: 1 }}>{fmtDate(t.tanggal || t._date || '')}</div>
                          </div>
                          <span style={{ fontSize: 11, fontWeight: 800, color: '#ef4444', whiteSpace: 'nowrap' }}>−{fmt(t.jumlah)}</span>
                        </div>
                      ))}
                    </>
                  )}
                  <div className="row" style={{ padding: '4px 0', borderTop: '1px dashed #dcfce7', marginTop: 2 }}>
                    <span style={{ fontSize: 11, color: '#94a3b8' }}>Sisa Piutang Aktif</span>
                    <span style={{ fontSize: 12, fontWeight: 700, color: '#dc2626' }}>{fmt(totalPiutang)}</span>
                  </div>
                  <div className="row" style={{ padding: '6px 0', borderTop: '2px solid #e2e8f0', marginTop: 4 }}>
                    <span style={{ fontSize: 12, fontWeight: 900 }}>Saldo Akhir Periode</span>
                    <span style={{ fontSize: 13, fontWeight: 900, color: '#1d4ed8' }}>{fmt(saldoAkhir)}</span>
                  </div>
                </div>
              </div>
            );
          })()}

          {/* Talangan antar dana (SQL 15): muncul hanya kalau pernah ada talangan */}
          <TalanganSpCard
            txns={txns}
            funds={financeFunds}
            withdrawals={withdrawals}
            kasSp={getSpWithdrawalLiquidity(getFin(), withdrawals).availableCash}
            isAdmin={isAdmin}
            onLunasi={lunasiTalanganManual}
          />

          <div className="card">
            <div className="sec-title">Rekap Simpanan per {settings?.sebutan_anggota || 'Warga'}</div>
            {rekapSimpanan.length === 0 ? <div className="empty">Tidak ada saldo simpanan</div> :
              rekapSimpanan.map(w => (
                <div
                  key={w.id}
                  className="list-item"
                  role="button"
                  tabIndex={0}
                  title="Lihat buku tabungan"
                  onClick={() => setBukuWarga(w)}
                  onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setBukuWarga(w); } }}
                  style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', cursor: 'pointer' }}
                >
                  <div>
                    <div style={{ fontSize: 13, fontWeight: 600 }}>{w.nama}</div>
                    <div style={{ fontSize: 11, color: '#64748b' }}>Setor: {fmt(w.totalMasuk)} · Tarik: {fmt(w.totalTarik)}</div>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span style={{ fontSize: 13, fontWeight: 700, color: '#15803d' }}>{fmt(w.saldo)}</span>
                    <span style={{ color: '#cbd5e1', fontSize: 14 }}>›</span>
                  </div>
                </div>
              ))
            }
          </div>
          <BukuTabunganModal
            warga={bukuWarga}
            txns={txns}
            withdrawals={withdrawals}
            sampaiBulan={endMonth}
            wName={id => (wargaList || []).find(x => x.id === id)?.nama || '-'}
            fundNames={Object.fromEntries([...(funds || []).map(f => [f.id, f.nama]), ['SP', 'Simpan Pinjam']])}
            onClose={() => setBukuWarga(null)}
          />
        </>
      )}

      {/* Tunggakan Iuran - KHUSUS ADMIN, BENDAHARA & KOORDINATOR */}
      {false && settings?.gunakan_koordinator !== false && canSeeTunggakan && (
        <div className="card">
          <div className="sec-title">Tunggakan Iuran per Koordinator</div>
          {grandTotal === 0
            ? <div className="empty" style={{ color: '#16a34a' }}>✓ Tidak ada tunggakan iuran</div>
            : dawisGroups.filter(d => d.totalDawis > 0).map(d => (
              <div key={d.dawis} style={{ borderBottom: '1px solid #f1f5f9' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '10px 14px', background: '#f8fafc' }}>
                  <span style={{ fontSize: 13, fontWeight: 700, color: '#1d4ed8' }}>{d.label}</span>
                  <span style={{ fontSize: 13, fontWeight: 700, color: '#dc2626' }}>{fmt(d.totalDawis)}</span>
                </div>
                {d.wargaTunggakan.map(w => (
                  <div key={w.id} style={{ padding: '8px 14px 8px 24px', borderTop: '1px solid #f8fafc' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                      <span style={{ fontSize: 13, fontWeight: 600 }}>{w.nama} · {w.alamat || ''}</span>
                      <span style={{ fontSize: 13, fontWeight: 700, color: '#dc2626' }}>{fmt(w.total)}</span>
                    </div>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                      {w.tgPerJenis.filter(j => j.tg.length > 0).map(j => (
                        <span key={j.id} style={{ fontSize: 10, background: '#fee2e2', color: '#b91c1c', padding: '2px 6px', borderRadius: 10, fontWeight: 600 }}>{j.nama}: {j.tg.length} bln</span>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            ))
          }
          {grandTotal > 0 && (
            <div className="row" style={{ background: '#fef2f2', borderTop: '1px solid #fca5a5' }}>
              <span style={{ fontSize: 13, fontWeight: 700 }}>Total Tunggakan</span>
              <span style={{ fontSize: 14, fontWeight: 700, color: '#dc2626' }}>{fmt(grandTotal)}</span>
            </div>
          )}
        </div>
      )}

      <div style={{ display: 'grid', gridTemplateColumns: (isAdmin || isBendahara) ? '1fr 1fr' : '1fr', gap: 8, marginTop: 10 }}>
        <button
          style={{ background: loading ? '#93c5fd' : '#1d4ed8', color: '#fff', padding: '13px 8px', borderRadius: 8, fontSize: 14, fontWeight: 700, width: '100%', border: 'none', cursor: 'pointer' }}
          onClick={() => cetakPDF('download')} disabled={loading}
        >
          {loading ? 'Memproses...' : 'Download'}
        </button>
        {(isAdmin || isBendahara) && (
          <button
            className="btn-primary"
            style={{ padding: '13px 8px', borderRadius: 8, fontSize: 14, fontWeight: 700, width: '100%', border: 'none', cursor: 'pointer' }}
            onClick={() => cetakPDF('archive')} disabled={loading}
          >
            {loading ? 'Memproses...' : 'Arsipkan'}
          </button>
        )}
      </div>
    </div>
  );
}
