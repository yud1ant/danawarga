import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import CustomSelect from '../../components/CustomSelect';
import {
  readSuperadminSession,
  clearSuperadminSession,
  superadminAnnouncements,
  superadminAnnounce,
  superadminWithdrawAnnouncement,
  superadminSetPasswordReminder,
} from '../../lib/passwordAuth';

const card = { background: '#1e293b', border: '1px solid rgba(255,255,255,.1)', borderRadius: 12, padding: 20 };
const input = { width: '100%', padding: '10px 14px', borderRadius: 8, background: '#0f172a', border: '1px solid rgba(255,255,255,.1)', color: '#f8fafc', outline: 'none', fontSize: 14 };
const TIPE_LABEL = { info: 'Info', warning: 'Peringatan', success: 'Kabar baik' };
const TARGET_LABEL = { all: 'Semua pengguna', admin_only: 'Admin komunitas' };
const EMPTY = { judul: '', pesan: '', tipe: 'info', target: 'all' };

const requestAnnouncements = async () => {
  const session = readSuperadminSession();
  return session ? superadminAnnouncements(session.token) : { unauthorized: true };
};

export default function SuperAdminNotifications() {
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [version, setVersion] = useState(0);
  const [form, setForm] = useState(EMPTY);
  const [armedWithdraw, setArmedWithdraw] = useState(null);

  const handleResult = (result) => {
    if (result?.unauthorized) {
      clearSuperadminSession();
      navigate('/superadmin/login', { replace: true });
      return false;
    }
    if (!result?.ok) {
      setError(result?.error || 'Permintaan gagal.');
      return false;
    }
    setError('');
    return true;
  };

  useEffect(() => {
    let cancelled = false;
    requestAnnouncements().then(result => {
      if (cancelled) return;
      if (result?.unauthorized) {
        clearSuperadminSession();
        navigate('/superadmin/login', { replace: true });
        return;
      }
      if (result?.ok) { setData(result); setError(''); }
      else setError(result?.error || 'Gagal memuat data.');
    });
    return () => { cancelled = true; };
  }, [navigate, version]);

  const token = () => readSuperadminSession()?.token || '';
  const refresh = () => setVersion(v => v + 1);

  const toggleReminder = async () => {
    const next = !data?.pengingat_password;
    const ok = next || window.confirm('Matikan pengingat ganti password untuk semua pengguna?');
    if (!ok) return;
    setBusy(true);
    const result = await superadminSetPasswordReminder(token(), next);
    setBusy(false);
    if (handleResult(result)) refresh();
  };

  const send = async () => {
    if (!form.judul.trim() || !form.pesan.trim()) { setError('Judul dan pesan wajib diisi.'); return; }
    const targetText = TARGET_LABEL[form.target].toLowerCase();
    if (!window.confirm(`Kirim pengumuman ke ${targetText} di SEMUA komunitas?`)) return;
    setBusy(true);
    const result = await superadminAnnounce(token(), form);
    setBusy(false);
    if (handleResult(result)) {
      setForm(EMPTY);
      refresh();
      window.alert('Pengumuman terkirim. Akan muncul saat pengguna membuka aplikasi.');
    }
  };

  const withdraw = async (id) => {
    if (armedWithdraw !== id) {
      setArmedWithdraw(id);
      setTimeout(() => setArmedWithdraw(cur => (cur === id ? null : cur)), 3000);
      return;
    }
    setArmedWithdraw(null);
    setBusy(true);
    const result = await superadminWithdrawAnnouncement(token(), id);
    setBusy(false);
    if (handleResult(result)) refresh();
  };

  const reminderOn = data?.pengingat_password === true;
  const list = data?.pengumuman || [];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div>
        <h1 style={{ fontSize: 24, fontWeight: 800, color: '#f8fafc', margin: 0 }}>Pusat Pengumuman</h1>
        <p style={{ fontSize: 13, color: '#94a3b8', marginTop: 4 }}>Pengingat keamanan dan pengumuman untuk semua komunitas.</p>
      </div>

      {error && (
        <div style={{ background: '#7f1d1d', border: '1px solid #dc2626', borderRadius: 8, padding: '10px 12px', fontSize: 13, color: '#fca5a5' }}>{error}</div>
      )}

      {/* ── Saklar pengingat ganti password ── */}
      <div style={{ ...card, display: 'flex', gap: 16, alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap' }}>
        <div style={{ flex: '1 1 280px' }}>
          <h2 style={{ fontSize: 16, fontWeight: 700, color: '#f8fafc', margin: 0 }}>🔐 Pengingat Ganti Password</h2>
          <p style={{ fontSize: 12, color: '#94a3b8', marginTop: 6, lineHeight: 1.5 }}>
            Saat aktif, pengguna yang password-nya masih 123456, terlalu lemah, atau belum pernah diganti akan melihat
            pengingat di aplikasi sampai mereka mengganti password. "Nanti" menunda 3 hari (warga) / 1 hari (admin &amp; bendahara).
          </p>
        </div>
        <button
          onClick={toggleReminder}
          disabled={busy || !data}
          style={{
            padding: '10px 18px', borderRadius: 999, fontSize: 13, fontWeight: 800, border: 'none', cursor: busy ? 'wait' : 'pointer',
            background: reminderOn ? 'rgba(16,185,129,.2)' : 'rgba(255,255,255,.08)',
            color: reminderOn ? '#34d399' : '#94a3b8', minWidth: 120,
          }}
        >
          {!data ? '…' : reminderOn ? '● AKTIF' : '○ MATI'}
        </button>
      </div>

      {/* ── Kirim pengumuman global ── */}
      <div style={card}>
        <h2 style={{ fontSize: 16, fontWeight: 700, color: '#f8fafc', marginBottom: 6 }}>Kirim Pengumuman Global</h2>
        <p style={{ fontSize: 12, color: '#94a3b8', marginBottom: 16 }}>
          Muncul sebagai pop-up di aplikasi semua komunitas (sekali per HP, bisa ditutup). Bisa ditarik kembali kapan saja.
        </p>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 16, marginBottom: 16 }}>
          <CustomSelect
            label="Target Penerima"
            options={[
              { id: 'all', nama: 'Semua Pengguna (Admin, Bendahara, Warga)' },
              { id: 'admin_only', nama: 'Hanya Admin Komunitas (Pengurus)' },
            ]}
            value={form.target}
            onChange={val => setForm(f => ({ ...f, target: val }))}
            dark={true}
          />
          <CustomSelect
            label="Tipe Pesan"
            options={[
              { id: 'info', nama: 'Info / Pemberitahuan Umum' },
              { id: 'warning', nama: 'Peringatan / Maintenance' },
              { id: 'success', nama: 'Pembaruan Fitur / Kabar Baik' },
            ]}
            value={form.tipe}
            onChange={val => setForm(f => ({ ...f, tipe: val }))}
            dark={true}
          />
        </div>

        <div style={{ marginBottom: 16 }}>
          <label style={{ display: 'block', fontSize: 12, fontWeight: 600, color: '#94a3b8', marginBottom: 6 }}>Judul Pengumuman ({form.judul.length}/120)</label>
          <input maxLength={120} placeholder="Cth: Demi keamanan, mohon ganti password" value={form.judul}
            onChange={e => setForm(f => ({ ...f, judul: e.target.value }))} style={input} />
        </div>
        <div style={{ marginBottom: 16 }}>
          <label style={{ display: 'block', fontSize: 12, fontWeight: 600, color: '#94a3b8', marginBottom: 6 }}>Isi Pesan ({form.pesan.length}/1000)</label>
          <textarea maxLength={1000} rows={4} placeholder="Ketik isi pengumuman di sini..." value={form.pesan}
            onChange={e => setForm(f => ({ ...f, pesan: e.target.value }))} style={{ ...input, resize: 'vertical' }} />
        </div>
        <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
          <button onClick={send} disabled={busy} style={{ background: '#dc2626', color: '#fff', padding: '12px 24px', borderRadius: 8, fontSize: 14, fontWeight: 700, border: 'none', cursor: busy ? 'wait' : 'pointer', opacity: busy ? 0.7 : 1 }}>
            {busy ? 'Memproses...' : '🚀 Kirim ke Semua Komunitas'}
          </button>
        </div>
      </div>

      {/* ── Riwayat ── */}
      <div style={{ ...card, padding: 0, overflow: 'hidden' }}>
        <div style={{ padding: 16, borderBottom: '1px solid rgba(255,255,255,.05)' }}>
          <h2 style={{ fontSize: 15, fontWeight: 700, color: '#f8fafc', margin: 0 }}>Riwayat Pengumuman Global</h2>
        </div>
        {data && list.length === 0 && <div style={{ padding: 16, fontSize: 13, color: '#94a3b8' }}>Belum ada pengumuman global.</div>}
        {list.map(p => (
          <div key={p.id} style={{ padding: 16, borderBottom: '1px solid rgba(255,255,255,.05)', display: 'flex', gap: 12, alignItems: 'flex-start', opacity: p.aktif ? 1 : 0.55 }}>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontSize: 14, fontWeight: 700, color: '#f8fafc' }}>{p.judul}</div>
              <div style={{ fontSize: 13, color: '#cbd5e1', marginTop: 4, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{p.pesan}</div>
              <div style={{ fontSize: 11, color: '#64748b', marginTop: 6 }}>
                {TIPE_LABEL[p.tipe] || p.tipe} · {TARGET_LABEL[p.target] || p.target} · {new Date(p.created_at).toLocaleString('id-ID')}
                {!p.aktif && p.withdrawn_at ? ` · ditarik ${new Date(p.withdrawn_at).toLocaleString('id-ID')}` : ''}
              </div>
            </div>
            {p.aktif ? (
              <button onClick={() => withdraw(p.id)} disabled={busy}
                style={{ flexShrink: 0, padding: '6px 12px', borderRadius: 6, fontSize: 12, fontWeight: 600, cursor: 'pointer',
                  background: armedWithdraw === p.id ? '#dc2626' : 'rgba(239,68,68,.12)', color: armedWithdraw === p.id ? '#fff' : '#fca5a5',
                  border: '1px solid rgba(239,68,68,.3)' }}>
                {armedWithdraw === p.id ? 'Yakin tarik?' : 'Tarik kembali'}
              </button>
            ) : (
              <span style={{ flexShrink: 0, fontSize: 11, fontWeight: 700, color: '#94a3b8' }}>DITARIK</span>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
