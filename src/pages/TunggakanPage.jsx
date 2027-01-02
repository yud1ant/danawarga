import TipsHalaman from '../components/TipsHalaman';
import { tipsTunggakan } from '../lib/tipsHalaman';
import { useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import useAppStore from '../store/appStore';
import { useShallow } from 'zustand/react/shallow';
import useAuthStore from '../store/authStore';
import { computeTunggakanIuran } from '../lib/tunggakanIuran';
import { fmt, fmtMonth, genMonths, IURAN_MULAI_KEY, getEffectiveDawis, getUserEffectiveDawis, getBulanAwalTagihan } from '../utils';
import { DEFAULT_JENIS_IURAN } from '../constants';
import { sendPushBroadcast } from '../lib/pushNotifications';
import DaftarTunggakan from '../components/tunggakan/DaftarTunggakan';
import PengingatOtomatisCard from '../components/PengingatOtomatis';
import KembaliTutupForm from '../components/KembaliTutupForm';
import { LunasSampaiSheet } from '../components/PindahWarga';

function ReminderConfirmModal({ count, message, onMessageChange, onClose, onConfirm, loading }) {
  return (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(15,23,42,0.55)', backdropFilter: 'blur(4px)', zIndex: 1200, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
      <KembaliTutupForm onTutup={onClose} />
      <div className="card" style={{ width: '100%', maxWidth: 380, padding: 20, borderRadius: 20, boxShadow: '0 20px 40px rgba(15,23,42,0.18)' }}>
        <div style={{ fontSize: 18, fontWeight: 900, color: '#0f172a', marginBottom: 6 }}>Kirim Pengingat Iuran</div>
        <div style={{ fontSize: 13, color: '#64748b', lineHeight: 1.55, marginBottom: 18 }}>
          Pengingat akan dikirim ke <strong style={{ color: '#0f172a' }}>{count} warga</strong> yang masih memiliki tunggakan iuran.
        </div>

        <div style={{ marginBottom: 18 }}>
          <div style={{ fontSize: 12, fontWeight: 800, color: '#475569', marginBottom: 8 }}>Isi notifikasi</div>
          <textarea
            value={message}
            onChange={e => onMessageChange(e.target.value)}
            rows={4}
            maxLength={220}
            style={{
              width: '100%',
              boxSizing: 'border-box',
              background: '#f8fafc',
              border: '1px solid #e2e8f0',
              borderRadius: 14,
              padding: '12px 14px',
              fontSize: 12,
              color: '#475569',
              lineHeight: 1.55,
              resize: 'vertical',
              fontFamily: 'inherit',
            }}
          />
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
          <button className="btn-ghost btn-block" onClick={onClose} disabled={loading} style={{ padding: 11 }}>
            Batal
          </button>
          <button className="btn-primary btn-block" onClick={onConfirm} disabled={loading} style={{ padding: 11, background: '#dc2626', borderColor: '#dc2626', opacity: loading ? 0.7 : 1 }}>
            {loading ? 'Mengirim...' : 'Kirim'}
          </button>
        </div>
      </div>
    </div>
  );
}

export default function TunggakanPage() {
  const { txns, settings, wargaList, familyGroups, arisans, activeCommunityId, setToast, setWargaListLocal, setModal } = useAppStore(useShallow(s => ({ txns: s.txns, settings: s.settings, wargaList: s.wargaList, familyGroups: s.familyGroups, arisans: s.arisans, activeCommunityId: s.activeCommunityId, setToast: s.setToast, setWargaListLocal: s.setWargaListLocal, setModal: s.setModal })));
  const { user } = useAuthStore();
  const { effectiveMode, isAdmin, isBendahara, isKoordinator } = useOutletContext() || {};
  const [sending, setSending] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [savingMulai, setSavingMulai] = useState('');
  const [reminderMessage, setReminderMessage] = useState('Masih terdapat kewajiban iuran yang belum tercatat. Silakan lihat daftar iuran untuk detailnya.');

  const months = genMonths(getBulanAwalTagihan(settings, wargaList));
  const ji = settings?.jenis_iuran || DEFAULT_JENIS_IURAN;
  const now = new Date();
  const curMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  const pastMonths = months.filter(m => m <= curMonth);
  const coordinatorDawis = getUserEffectiveDawis(user, wargaList, familyGroups, activeCommunityId);

  const scopedWarga = (isAdmin || isBendahara)
    ? wargaList.filter(w => w.aktif !== false && (w.roles || ['warga']).includes('warga'))
    : wargaList.filter(w => getEffectiveDawis(w, familyGroups, wargaList) === coordinatorDawis && w.aktif !== false);

  const scopeLabel = (isAdmin || isBendahara)
    ? 'Semua Wilayah'
    : ((settings?.koordinator_list || []).find(k => k.id === coordinatorDawis)?.nama || ('Koordinator ' + (coordinatorDawis || '-')));


  // Simpan bulan mulai ditagih warga (hanya data iuran warga, tidak menyentuh transaksi/saldo).
  async function setMulaiIuran(w, month) {
    const source = wargaList.find(x => x.id === w.id);
    if (!source || savingMulai) return;
    setSavingMulai(w.id);
    try {
      const updated = { ...source, iuran: { ...(source.iuran || {}), [IURAN_MULAI_KEY]: month } };
      delete updated.password;
      delete updated.pin;
      setWargaListLocal(p => p.map(x => x.id === w.id ? updated : x));
      const { sync } = await import('../lib/supabaseSync');
      const result = await sync.wargaPatch(updated, { iuran: updated.iuran }, activeCommunityId);
      if (!result.success) {
        setWargaListLocal(p => p.map(x => x.id === w.id ? { ...x, iuran: source.iuran } : x));
        throw new Error('Bulan mulai belum tersimpan. Periksa sinyal lalu coba lagi.');
      }
      setToast(`${w.nama} mulai ditagih sejak ${fmtMonth(month)}`, 'success');
    } catch (err) {
      setToast(err?.message || 'Gagal menyimpan bulan mulai', 'error');
    } finally {
      setSavingMulai('');
    }
  }

  // Rumus tunggakan bersama (sama dengan laporan Tunggakan), dipindah apa adanya.
  const rekap = computeTunggakanIuran({
    warga: scopedWarga,
    txns,
    settings,
    jenisIuran: ji,
    arisans,
    familyGroups,
    months: pastMonths,
    suggestStart: !!(isAdmin || isBendahara),
  });

  const grandTotal = rekap.reduce((sum, w) => sum + w.total, 0);
  const totalBulan = rekap.reduce((sum, w) => sum + w.tPerJenis.reduce((inner, jenis) => inner + jenis.tunggakan.length, 0), 0);
  const canSendReminder = (isAdmin || isBendahara || isKoordinator) && rekap.length > 0;

  async function handleSendReminder() {
    if (!canSendReminder || sending) return;

    const userIds = [...new Set(rekap.map(w => w.id).filter(Boolean))];
    if (userIds.length === 0) {
      setToast('Tidak ada target pengingat.', 'info');
      return;
    }
    if (!reminderMessage.trim()) {
      setToast('Isi notifikasi tidak boleh kosong.', 'error');
      return;
    }

    setSending(true);
    try {
      const res = await sendPushBroadcast({
        tenant_id: activeCommunityId,
        sender_id: user?.id,
        sender_role: effectiveMode || user?.roles?.[0] || user?.role || 'koordinator',
        type: 'iuran_reminder',
        target_mode: 'user_ids',
        user_ids: userIds,
        title: 'Pengingat Iuran',
        body: reminderMessage.trim(),
        url: '/iuran',
      });

      const internalCount = res.internal_count || userIds.length;
      const pushCount = res.success_count || 0;
      setToast(`Pengingat internal ke ${internalCount} warga${pushCount > 0 ? `, push ke ${pushCount} device` : ''}`, 'success');
      setShowConfirm(false);
    } catch (err) {
      setToast(err.message || 'Gagal mengirim pengingat', 'error');
    } finally {
      setSending(false);
    }
  }

  const pengurusKas = isAdmin || isBendahara;
  return (
    <div className="tgk">
      {showConfirm && (
        <ReminderConfirmModal
          count={rekap.length}
          message={reminderMessage}
          onMessageChange={setReminderMessage}
          loading={sending}
          onClose={() => { if (!sending) setShowConfirm(false); }}
          onConfirm={handleSendReminder}
        />
      )}

      <header className="hd-kepala tgk-kepala">
        <div><h1>Tunggakan</h1>{!pengurusKas && <p>{scopeLabel}</p>}</div>
        {pengurusKas && rekap.length > 0 && <TipsHalaman halaman="tunggakan" judul="Ada nama yang seharusnya tidak di sini?" isi={tipsTunggakan({ isAdmin })} tombol="Catat pembayaran" onTombol={() => setModal({ type: 'masuk_pilih' })} />}
      </header>

      {rekap.length > 0 ? (
        <section className="tgk-total" aria-label="Total tunggakan">
          <small>Total belum dibayar</small>
          <b>{fmt(grandTotal)}</b>
          <small>{rekap.length} warga, {totalBulan} bulan iuran</small>
          {canSendReminder && <button type="button" className="hd-buat" disabled={sending} onClick={() => setShowConfirm(true)}>{sending ? 'Mengirim...' : 'Kirim pengingat'}</button>}
        </section>
      ) : (
        <div className="hd-kartu hd-kosong tgk-lunas"><b>Semua sudah lunas</b>Tidak ada tunggakan iuran{pengurusKas ? '' : ` di ${scopeLabel}`}.</div>
      )}

      {pengurusKas && <PengingatOtomatisCard />}
      {rekap.length > 0 && <DaftarTunggakan rekap={rekap} menyimpan={savingMulai} onMulai={setMulaiIuran} />}
      {isAdmin && <button type="button" className="tgk-lama" onClick={() => setModal({ type: 'lunas_sampai', content: <LunasSampaiSheet /> })}>Isi tunggakan dari buku lama</button>}
    </div>
  );
}
