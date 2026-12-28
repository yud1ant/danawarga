import { isMasjid } from '../lib/masjid';
import { useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import useAppStore from '../store/appStore';
import { useShallow } from 'zustand/react/shallow';
import useAuthStore from '../store/authStore';
import { sendPushBroadcast } from '../lib/pushNotifications';
import KembaliTutup from '../components/KembaliTutup';

const DEFAULT_FORM = {
  target_mode: 'all_warga',
  title: '',
  body: '',
  url: '/home',
};

function BroadcastConfirmModal({ count, title, body, loading, onClose, onConfirm }) {
  return (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(15,23,42,0.55)', backdropFilter: 'blur(4px)', zIndex: 1200, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
      <KembaliTutup onTutup={onClose} />
      <div className="card" style={{ width: '100%', maxWidth: 380, padding: 20, borderRadius: 20, boxShadow: '0 20px 40px rgba(15,23,42,0.18)' }}>
        <div style={{ fontSize: 18, fontWeight: 900, color: '#0f172a', marginBottom: 6 }}>Kirim Broadcast</div>
        <div style={{ fontSize: 13, color: '#64748b', lineHeight: 1.55, marginBottom: 18 }}>
          Notifikasi akan dikirim ke <strong style={{ color: '#0f172a' }}>{count} warga aktif</strong>.
        </div>

        <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: 14, padding: '12px 14px', marginBottom: 18 }}>
          <div style={{ fontSize: 13, fontWeight: 900, color: '#0f172a', marginBottom: 6, wordBreak: 'break-word' }}>{title}</div>
          <div style={{ fontSize: 12, color: '#475569', lineHeight: 1.55, wordBreak: 'break-word', overflowWrap: 'anywhere' }}>{body}</div>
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

export default function BroadcastPage() {
  const masjid = useAppStore(s => isMasjid(s.settings));
  const { activeCommunityId, wargaList, setToast } = useAppStore(useShallow(s => ({ activeCommunityId: s.activeCommunityId, wargaList: s.wargaList, setToast: s.setToast })));
  const { user } = useAuthStore();
  const { effectiveMode, isAdmin, isBendahara } = useOutletContext() || {};
  const [form, setForm] = useState(DEFAULT_FORM);
  const [busy, setBusy] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  const activeWarga = (wargaList || []).filter(w => w.aktif !== false && (w.roles || ['warga']).includes('warga'));
  const targetCount = form.target_mode === 'all_warga' ? activeWarga.length : 0;
  const canSend = (isAdmin || isBendahara) && form.title.trim() && form.body.trim() && !busy;

  const submit = async () => {
    if (!canSend) return;
    setBusy(true);
    try {
      const res = await sendPushBroadcast({
        tenant_id: activeCommunityId,
        sender_id: user?.id,
        sender_role: effectiveMode || user?.roles?.[0] || user?.role || 'admin',
        type: 'announcement',
        target_mode: form.target_mode,
        title: form.title.trim(),
        body: form.body.trim(),
        url: form.url || '/home',
      });
      setToast(`Terkirim ke ${res.success_count || 0} device`, 'success');
      setForm(DEFAULT_FORM);
      setShowConfirm(false);
    } catch (err) {
      setToast(err.message || 'Gagal mengirim broadcast', 'error');
    } finally {
      setBusy(false);
    }
  };

  if (!isAdmin && !isBendahara) {
    return <div className="card"><div className="empty">Broadcast hanya untuk Admin/Bendahara.</div></div>;
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      {showConfirm && (
        <BroadcastConfirmModal
          count={targetCount}
          title={form.title.trim()}
          body={form.body.trim()}
          loading={busy}
          onClose={() => { if (!busy) setShowConfirm(false); }}
          onConfirm={submit}
        />
      )}

      <div className="card" style={{ padding: 18 }}>
        <div className="sec-title">Broadcast Notifikasi</div>
        <div style={{ fontSize: 13, color: '#64748b', marginBottom: 16, lineHeight: 1.65 }}>
          Broadcast digunakan untuk mengirim pengumuman push ke perangkat warga/anggota yang sudah login dan mengaktifkan izin notifikasi. Pesan ini bukan SMS atau WhatsApp, jadi hanya diterima oleh perangkat yang mendukung dan sudah menyalakan notifikasi DANAWARGA. Pilih target penerima, isi judul dan pesan singkat, lalu tentukan halaman tujuan saat notifikasi diketuk, misalnya Home, Iuran, Transaksi, atau Kata Warga.
        </div>

        <div className="field">
          <label className="lbl">Target</label>
          <select value={form.target_mode} onChange={e => setForm(p => ({ ...p, target_mode: e.target.value }))}>
            <option value="all_warga">Semua warga aktif ({activeWarga.length})</option>
          </select>
        </div>

        <div className="field">
          <label className="lbl">Judul</label>
          <input value={form.title} onChange={e => setForm(p => ({ ...p, title: e.target.value }))} placeholder={masjid ? 'Contoh: Kajian Ahad Subuh' : 'Contoh: Kerja Bakti Minggu Pagi'} maxLength={80} />
        </div>

        <div className="field">
          <label className="lbl">Pesan</label>
          <textarea value={form.body} onChange={e => setForm(p => ({ ...p, body: e.target.value }))} placeholder="Tulis isi pengumuman..." rows={4} style={{ resize: 'vertical' }} maxLength={220} />
        </div>

        <div className="field">
          <label className="lbl">Halaman saat notifikasi diketuk</label>
          <select value={form.url} onChange={e => setForm(p => ({ ...p, url: e.target.value }))}>
            <option value="/home">Home</option>
            <option value="/iuran">Iuran</option>
            <option value="/transaksi">Transaksi</option>
            <option value="/kata-warga">Kata Warga</option>
          </select>
        </div>

        <button className="btn-primary btn-block" disabled={!canSend} onClick={() => setShowConfirm(true)} style={{ opacity: canSend ? 1 : 0.5 }}>
          {busy ? 'Mengirim...' : `Kirim ke ${targetCount} warga`}
        </button>
      </div>
    </div>
  );
}
