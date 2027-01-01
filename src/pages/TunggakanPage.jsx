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

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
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

      <div className="alert-i" style={{ fontSize: 11 }}>{scopeLabel} · {rekap.length} warga masih punya tunggakan</div>

      {(isAdmin || isBendahara) && <PengingatOtomatisCard />}

      {isAdmin && <button type="button" className="btn-ghost btn-block" style={{ minHeight: 44 }} onClick={() => setModal({ type: 'lunas_sampai', content: <LunasSampaiSheet /> })}>Isi tunggakan dari buku lama</button>}

      {(isAdmin || isBendahara) && rekap.length > 0 && <TipsHalaman halaman="tunggakan" judul="Ada nama yang seharusnya tidak di sini?" isi={tipsTunggakan({ isAdmin })} tombol="Catat pembayaran" onTombol={() => setModal({ type: 'masuk_pilih' })} />}

      {rekap.length > 0 && (
        <div className="stat-card" style={{ borderLeft: '3px solid #dc2626' }}>
          <div className="stat-lbl">Total Tunggakan {scopeLabel}</div>
          <div className="stat-val" style={{ color: '#dc2626', fontSize: 16 }}>{fmt(grandTotal)}</div>
          <div className="stat-sub">{rekap.length} warga · {totalBulan} total bulan tunggakan</div>
          {canSendReminder && (
            <button
              className="btn-primary btn-block"
              onClick={() => setShowConfirm(true)}
              disabled={sending}
              style={{ marginTop: 12, background: '#dc2626', borderColor: '#dc2626', opacity: sending ? 0.65 : 1 }}
            >
              {sending ? 'Mengirim Pengingat...' : 'Kirim Pengingat Iuran'}
            </button>
          )}
        </div>
      )}

      {rekap.length === 0 ? (
        <div className="card">
          <div className="empty" style={{ color: '#16a34a' }}>Semua warga {scopeLabel} sudah lunas</div>
        </div>
      ) : (
        <div className="card">
          <div className="sec-title">Daftar Tunggakan</div>
          {rekap.map(w => (
            <div key={w.id} className="list-item">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 4 }}>
                <div>
                  <div style={{ fontSize: 13, fontWeight: 700 }}>{w.nama}</div>
                  <div style={{ fontSize: 11, color: '#64748b', marginTop: 2 }}>{w.alamat}</div>
                </div>
                <span style={{ fontSize: 13, fontWeight: 700, color: '#dc2626' }}>{fmt(w.total)}</span>
              </div>

              {w.tPerJenis.filter(j => j.tunggakan.length > 0).map(j => (
                <div key={j.id} style={{ display: 'flex', flexWrap: 'wrap', gap: 4, marginTop: 4 }}>
                  <span style={{ fontSize: 10, color: '#64748b', marginRight: 2 }}>{j.nama}:</span>
                  {j.tunggakan.map(m => (
                    <span
                      key={m}
                      style={{ fontSize: 10, background: '#fee2e2', color: '#b91c1c', padding: '2px 6px', borderRadius: 10, fontWeight: 600 }}
                    >
                      {fmtMonth(m)}
                    </span>
                  ))}
                </div>
              ))}
              {w.usulanMulai && (
                <div style={{ marginTop: 8, padding: '8px 10px', background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: 12, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                  <span style={{ fontSize: 11, color: '#475569', lineHeight: 1.4 }}>
                    Bayar pertama {fmtMonth(w.usulanMulai)}. Warga baru?
                  </span>
                  <button
                    type="button"
                    className="btn-ghost"
                    disabled={savingMulai === w.id}
                    onClick={() => setMulaiIuran(w, w.usulanMulai)}
                    style={{ fontSize: 11, padding: '6px 10px', whiteSpace: 'nowrap' }}
                  >
                    {savingMulai === w.id ? 'Menyimpan...' : `Mulai ditagih ${fmtMonth(w.usulanMulai)}`}
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
