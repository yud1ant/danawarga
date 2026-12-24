import { useEffect, useMemo, useState } from 'react';
import useAppStore from '../store/appStore';
import useAuthStore from '../store/authStore';
import { useShallow } from 'zustand/react/shallow';
import { callPengurus, isPengurusReady, pengurusCandidates } from '../lib/pengurusRpc';
import KembaliTutupForm from './KembaliTutupForm';

const AKSI = {
  tambah: {
    judul: 'Tambah admin',
    ikon: '➕',
    desc: 'Warga terpilih ikut jadi admin. Anda tetap admin.',
    tombol: 'Jadikan admin',
    kosong: 'Belum ada warga lain yang punya akun di komunitas ini.',
  },
  serahkan: {
    judul: 'Serahkan admin',
    ikon: '🤝',
    desc: 'Warga terpilih jadi admin, lalu peran admin Anda dilepas. Peran lain Anda (warga, bendahara) tetap; akun yang hanya admin dinonaktifkan dari komunitas ini.',
    tombol: 'Serahkan admin',
    kosong: 'Belum ada warga lain yang punya akun di komunitas ini.',
  },
  cabut: {
    judul: 'Cabut admin',
    ikon: '➖',
    desc: 'Lepas peran admin dari admin lain. Peran warga/bendahara/koordinatornya tetap.',
    tombol: 'Cabut admin',
    kosong: 'Tidak ada admin lain di komunitas ini.',
  },
};

export default function PengurusSection() {
  const { wargaList, activeCommunityId, setWargaListLocal, setToast } = useAppStore(useShallow(s => ({
    wargaList: s.wargaList, activeCommunityId: s.activeCommunityId, setWargaListLocal: s.setWargaListLocal, setToast: s.setToast,
  })));
  const user = useAuthStore(s => s.user);
  const account = useAuthStore(s => s.account);

  const [ready, setReady] = useState(null); // null = memeriksa
  const [aksi, setAksi] = useState(null);
  const [wargaId, setWargaId] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let alive = true;
    isPengurusReady().then(ok => { if (alive) setReady(ok); });
    return () => { alive = false; };
  }, []);

  const selfIds = [user?.warga_id, user?.id, user?.account_id, account?.id];
  const admins = useMemo(
    () => (wargaList || []).filter(w => (w.roles || []).includes('admin') && w.aktif !== false),
    [wargaList],
  );
  const candidates = useMemo(
    () => (aksi ? pengurusCandidates(wargaList, { selfIds, aksi }) : []),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [wargaList, aksi, user?.warga_id, user?.id, user?.account_id, account?.id],
  );
  const target = candidates.find(w => w.id === wargaId) || null;

  const open = next => { setAksi(next); setWargaId(''); setPassword(''); setError(''); };
  const close = () => { if (!busy) open(null); };

  const submit = async () => {
    if (!target || !password) return;
    const cfg = AKSI[aksi];
    const pesan = aksi === 'serahkan'
      ? `Serahkan admin ke ${target.nama}?\n\nSesudah ini Anda bukan admin lagi. Lanjutkan?`
      : `${cfg.judul}: ${target.nama}?`;
    if (!window.confirm(pesan)) return;
    setBusy(true);
    setError('');
    const username = account?.username || user?.username || user?.hp;
    const res = await callPengurus(aksi, { tenantId: activeCommunityId, username, password, wargaId: target.id });
    setBusy(false);
    if (!res.ok) {
      setError(res.error || 'Gagal menyimpan. Coba lagi.');
      if (res.missing) setReady(false);
      return;
    }
    // Cermin di HP; data asli sudah diubah server.
    const myWargaId = user?.warga_id || user?.id;
    setWargaListLocal(list => (list || []).map(w => {
      if (w.id === target.id) {
        const roles = (w.roles || []).filter(r => r !== 'admin');
        return { ...w, roles: aksi === 'cabut' ? (roles.length ? roles : w.roles) : [...roles, 'admin'] };
      }
      if (aksi === 'serahkan' && w.id === myWargaId) {
        const roles = (w.roles || []).filter(r => r !== 'admin');
        return { ...w, roles: roles.length ? roles : ['warga'] };
      }
      return w;
    }));
    open(null);
    if (aksi === 'serahkan') {
      alert(`Admin sudah diserahkan ke ${target.nama}. Aplikasi dimuat ulang dengan peran baru Anda.`);
      window.location.assign('/home');
      return;
    }
    setToast?.(aksi === 'tambah' ? `${target.nama} sekarang admin` : `Peran admin ${target.nama} dicabut`, 'success');
  };

  if (ready === null) {
    return <div className="card" style={{ padding: 16, fontSize: 13, color: '#64748b' }}>Memeriksa…</div>;
  }
  if (!ready) {
    return (
      <div className="card" style={{ padding: 16, fontSize: 13, color: '#64748b', lineHeight: 1.6 }}>
        Menu pengurus belum aktif. Fitur ini butuh pembaruan server (SQL 31).
      </div>
    );
  }

  const cfg = aksi ? AKSI[aksi] : null;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14, maxWidth: 720 }}>
      <div className="card" style={{ padding: 16 }}>
        <div style={{ fontSize: 12, fontWeight: 800, color: '#64748b', textTransform: 'uppercase', letterSpacing: '.04em', marginBottom: 8 }}>
          Admin sekarang ({admins.length})
        </div>
        {admins.map(w => (
          <div key={w.id} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '6px 0', fontSize: 14, fontWeight: 700, color: '#0f172a' }}>
            <span>🔑</span>
            <span style={{ flex: 1 }}>{w.nama}</span>
            {(w.id === user?.warga_id || w.id === user?.id) && <span style={{ fontSize: 11, color: '#e11d48', fontWeight: 800 }}>Anda</span>}
          </div>
        ))}
        <div style={{ fontSize: 12, color: '#94a3b8', marginTop: 8, lineHeight: 1.5 }}>
          Warga baru bisa dipilih bila sudah punya akun (daftar lewat link undangan). Bendahara & koordinator tetap diatur dari data warga.
        </div>
      </div>

      {Object.entries(AKSI).map(([key, item]) => (
        <button
          key={key}
          type="button"
          className="card"
          onClick={() => open(key)}
          style={{ display: 'flex', alignItems: 'center', gap: 12, padding: 16, textAlign: 'left', border: '1px solid #e2e8f0', cursor: 'pointer', background: '#fff' }}
        >
          <span style={{ fontSize: 22 }}>{item.ikon}</span>
          <span style={{ flex: 1 }}>
            <span style={{ display: 'block', fontSize: 15, fontWeight: 800, color: '#0f172a' }}>{item.judul}</span>
            <span style={{ display: 'block', fontSize: 12, color: '#64748b', marginTop: 2 }}>{item.desc}</span>
          </span>
          <span style={{ color: '#94a3b8' }}>›</span>
        </button>
      ))}

      {cfg && (
        <div className="modal-bg" onClick={close}>
          <KembaliTutupForm onTutup={close} />
          <div className="modal" onClick={e => e.stopPropagation()} style={{ maxWidth: 440 }}>
            <h3 style={{ fontSize: 17, fontWeight: 900, color: '#0f172a', margin: '0 0 4px' }}>{cfg.ikon} {cfg.judul}</h3>
            <p style={{ fontSize: 13, color: '#64748b', margin: '0 0 14px', lineHeight: 1.6 }}>{cfg.desc}</p>

            {candidates.length === 0 ? (
              <div style={{ fontSize: 13, color: '#64748b', padding: 12, background: '#f8fafc', borderRadius: 12, marginBottom: 14 }}>{cfg.kosong}</div>
            ) : (
              <div className="field">
                <label className="lbl">Pilih warga</label>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6, maxHeight: 240, overflowY: 'auto' }}>
                  {candidates.map(w => (
                    <button
                      key={w.id}
                      type="button"
                      onClick={() => setWargaId(w.id)}
                      style={{
                        textAlign: 'left', padding: '10px 12px', borderRadius: 12, cursor: 'pointer',
                        border: wargaId === w.id ? '2px solid #e11d48' : '1px solid #e2e8f0',
                        background: wargaId === w.id ? '#fff1f2' : '#fff', fontSize: 14, fontWeight: 700, color: '#0f172a',
                      }}
                    >
                      {w.nama}
                      <span style={{ display: 'block', fontSize: 11, fontWeight: 600, color: '#94a3b8' }}>
                        {(w.roles || []).join(', ') || 'warga'}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {candidates.length > 0 && (
              <div className="field">
                <label className="lbl">Password Anda</label>
                <input
                  type="password"
                  autoComplete="current-password"
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  placeholder="Untuk konfirmasi"
                />
              </div>
            )}

            {error && <div style={{ fontSize: 13, color: '#be123c', fontWeight: 700, marginBottom: 10 }}>{error}</div>}

            <div style={{ display: 'flex', gap: 8 }}>
              <button type="button" className="btn-ghost" style={{ flex: 1, margin: 0 }} onClick={close} disabled={busy}>Batal</button>
              {candidates.length > 0 && (
                <button
                  type="button"
                  className="btn-primary"
                  style={{ flex: 1, margin: 0, opacity: target && password && !busy ? 1 : 0.5 }}
                  disabled={!target || !password || busy}
                  onClick={submit}
                >
                  {busy ? 'Menyimpan…' : cfg.tombol}
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
