import { useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import useAppStore from '../store/appStore';
import { useShallow } from 'zustand/react/shallow';
import { isSupabaseConfigured, supabase } from '../lib/supabase';

const PAGE_SIZE = 1000;

async function fetchAllTenantRows(table, tenantId, orderColumn) {
  const rows = [];
  let offset = 0;

  while (true) {
    let query = supabase
      .from(table)
      .select('*')
      .eq('tenant_id', tenantId)
      .range(offset, offset + PAGE_SIZE - 1);

    if (orderColumn) query = query.order(orderColumn, { ascending: true });

    const { data, error } = await query;
    if (error) throw error;

    const page = data || [];
    rows.push(...page);
    if (page.length < PAGE_SIZE) return rows;
    offset += PAGE_SIZE;
  }
}

function protectCsvText(value) {
  const text = value == null ? '' : String(value);
  return /^[=+\-@]/.test(text.trimStart()) ? `'${text}` : text;
}

function csvCell(value) {
  return `"${protectCsvText(value).replace(/"/g, '""')}"`;
}

function formatTalangan(talangan) {
  if (!talangan) return '';
  const label = talangan.type === 'BAILOUT' ? 'Ditalangi oleh' : talangan.type === 'REPAYMENT' ? 'Pelunasan ke' : talangan.type;
  return `${label || ''}${talangan.source ? `: ${talangan.source}` : ''}`.trim();
}

function downloadCsv(rows, filename) {
  const text = rows.map(row => row.map(csvCell).join(';')).join('\r\n');
  const blob = new Blob(['\uFEFF', text], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

export default function BackupPage() {
  const { isAdmin, isBendahara } = useOutletContext() || {};
  const { activeCommunityId, settings, txns, funds, wargaList, setToast, exportFullData } = useAppStore(useShallow(s => ({ activeCommunityId: s.activeCommunityId, settings: s.settings, txns: s.txns, funds: s.funds, wargaList: s.wargaList, setToast: s.setToast, exportFullData: s.exportFullData })));
  const [exporting, setExporting] = useState(false);
  const [fullExporting, setFullExporting] = useState(false);

  const handleTransactionExport = async () => {
    if (exporting) return;
    setExporting(true);

    let source = 'cloud';
    let exportTxns = txns || [];
    let exportFunds = funds || [];
    let exportWarga = wargaList || [];

    try {
      if (!activeCommunityId) throw new Error('Komunitas aktif tidak ditemukan.');
      if (!isSupabaseConfigured()) throw new Error('Sinkronisasi cloud belum tersedia.');

      [exportTxns, exportFunds, exportWarga] = await Promise.all([
        fetchAllTenantRows('transaksi', activeCommunityId, 'created_at'),
        fetchAllTenantRows('funds', activeCommunityId, 'nama'),
        fetchAllTenantRows('warga', activeCommunityId, 'nama'),
      ]);
    } catch (error) {
      const proceed = window.confirm(
        `Data cloud tidak dapat dimuat (${error.message || 'koneksi gagal'}). Download backup dari data yang tersimpan di perangkat ini?`
      );
      if (!proceed) {
        setExporting(false);
        return;
      }
      source = 'perangkat';
    }

    try {
      const fundMap = new Map((exportFunds || []).map(fund => [fund.id, fund.nama || fund.id]));
      const wargaMap = new Map((exportWarga || []).map(warga => [warga.id, warga]));
      const orderedTxns = [...(exportTxns || [])].sort((a, b) => {
        const first = a.tanggal || a.created_at || '';
        const second = b.tanggal || b.created_at || '';
        return first.localeCompare(second) || String(a.created_at || '').localeCompare(String(b.created_at || ''));
      });

      const csvRows = [[
        'No',
        'ID Transaksi',
        'Tanggal',
        'Arus Kas',
        'Jenis Transaksi',
        'Kode Dana',
        'Nama Dana',
        'Jumlah',
        'ID Anggota',
        'Nama Anggota',
        'Username / HP',
        'Jenis Simpanan',
        'Bulan',
        'Keterangan',
        'Metode',
        'Penginput',
        'Tanggal Dibuat',
        'URL Bukti',
        'Catatan Talangan',
      ]];

      orderedTxns.forEach((transaction, index) => {
        const warga = wargaMap.get(transaction.warga_id) || {};
        const proofUrl = transaction.bukti_url || (typeof transaction.bukti === 'string' ? transaction.bukti : '');
        const inputName = transaction.created_by_name || wargaMap.get(transaction.created_by)?.nama || transaction.created_by || '';
        csvRows.push([
          index + 1,
          transaction.id,
          transaction.tanggal,
          transaction.jenis,
          transaction.jenis_txn,
          transaction.dana,
          fundMap.get(transaction.dana) || transaction.dana,
          Number(transaction.jumlah) || 0,
          transaction.warga_id,
          warga.nama,
          warga.hp,
          transaction.jenis_simpanan,
          transaction.bulan,
          transaction.keterangan,
          transaction.metode,
          inputName,
          transaction.created_at,
          proofUrl,
          formatTalangan(transaction.talangan),
        ]);
      });

      const rawName = settings?.nama_komunitas || 'DANAWARGA';
      const safeName = rawName.replace(/[^a-z0-9]+/gi, '_').replace(/^_+|_+$/g, '').toUpperCase() || 'DANAWARGA';
      const date = new Date().toISOString().slice(0, 10);
      downloadCsv(csvRows, `TRANSAKSI_DETAIL_${safeName}_${date}.csv`);
      setToast(`Backup ${orderedTxns.length} transaksi berhasil diunduh dari ${source}.`, 'success');
    } catch (error) {
      setToast(error.message || 'Gagal membuat file backup transaksi.', 'error');
    } finally {
      setExporting(false);
    }
  };

  const handleFullBackupExport = async () => {
    if (fullExporting) return;
    setFullExporting(true);

    try {
      const result = await exportFullData();
      if (result) {
        setToast(`Backup total JSON berhasil diunduh dari ${result.source}.`, 'success');
      }
    } catch (error) {
      setToast(error.message || 'Gagal membuat backup total JSON.', 'error');
    } finally {
      setFullExporting(false);
    }
  };

  if (!isAdmin && !isBendahara) {
    return <div className="card"><div className="empty">Backup hanya untuk Admin/Bendahara.</div></div>;
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <div className="card" style={{ padding: 18 }}>
        <div className="sec-title">Backup Data</div>
        <div style={{ fontSize: 13, color: '#64748b', lineHeight: 1.65 }}>
          Simpan salinan data komunitas untuk arsip dan pemeriksaan. File CSV mudah dibuka di Excel dan tidak mengubah data aplikasi.
        </div>
      </div>

      <div className="card" style={{ padding: 18 }}>
        <div style={{ fontSize: 15, fontWeight: 900, color: '#0f172a', marginBottom: 6 }}>Riwayat Transaksi Detail</div>
        <div style={{ fontSize: 13, color: '#64748b', lineHeight: 1.65, marginBottom: 16 }}>
          Unduh seluruh transaksi komunitas aktif, lengkap dengan tanggal, jenis transaksi, dana, anggota terkait, keterangan, bukti, dan nominal.
        </div>
        <div style={{ fontSize: 11, color: '#94a3b8', lineHeight: 1.55, marginBottom: 14 }}>
          Data diambil dari cloud terbaru. Jika koneksi gagal, Anda dapat memilih menggunakan data yang tersimpan di perangkat.
        </div>
        <button className="btn-primary btn-block" onClick={handleTransactionExport} disabled={exporting} style={{ opacity: exporting ? 0.65 : 1 }}>
          {exporting ? 'Menyiapkan CSV...' : 'Download Transaksi CSV'}
        </button>
      </div>

      <div className="card" style={{ padding: 18 }}>
        <div style={{ fontSize: 15, fontWeight: 900, color: '#0f172a', marginBottom: 6 }}>Backup Total Komunitas</div>
        <div style={{ fontSize: 13, color: '#64748b', lineHeight: 1.65, marginBottom: 16 }}>
          Unduh salinan lengkap data komunitas dalam format JSON, termasuk pengaturan, dana, transaksi, warga, simpan pinjam, setoran, arisan, dan arsip pendukung.
        </div>
        <div style={{ fontSize: 11, color: '#94a3b8', lineHeight: 1.55, marginBottom: 14 }}>
          Gunakan file ini sebelum migrasi atau rekonsiliasi data. Fitur ini hanya mengunduh backup dan tidak mengubah data aplikasi.
        </div>
        <button className="btn-primary btn-block" onClick={handleFullBackupExport} disabled={fullExporting} style={{ opacity: fullExporting ? 0.65 : 1 }}>
          {fullExporting ? 'Menyiapkan JSON...' : 'Download Backup Total JSON'}
        </button>
      </div>
    </div>
  );
}
