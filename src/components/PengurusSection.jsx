import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import useAppStore from '../store/appStore';
import useAuthStore from '../store/authStore';
import { useShallow } from 'zustand/react/shallow';
import { callPengurus, isPengurusReady, pengurusCandidates } from '../lib/pengurusRpc';
import KembaliTutup from './KembaliTutup';
import KembaliTutupForm from './KembaliTutupForm';
import HalamanForm, { Angka, Kolom, OrangDipilih, Salah } from './HalamanForm';
import PilihWarga from './PilihWarga';

const AKSI = {
  tambah: {
    judul: 'Tambah admin',
    ikon: '➕',
    desc: 'Warga terpilih ikut jadi admin. Anda tetap admin.',
    pilih: 'Pilih warga yang ikut jadi admin',
    akibat: 'Anda tetap admin',
    tombol: 'Jadikan admin',
    kosong: 'Belum ada warga lain yang punya akun di komunitas ini.',
  },
  serahkan: {
    judul: 'Serahkan admin',
    ikon: '🤝',
    desc: 'Warga terpilih jadi admin, lalu peran admin Anda dilepas. Peran lain Anda (warga, bendahara) tetap; akun yang hanya admin dinonaktifkan dari komunitas ini.',
    pilih: 'Pilih warga yang akan jadi admin',
    akibat: 'Setelah ini Anda bukan admin lagi',
    tombol: 'Serahkan admin',
    kosong: 'Belum ada warga lain yang punya akun di komunitas ini.',
  },
  cabut: {
    judul: 'Cabut admin',
    ikon: '➖',
    desc: 'Lepas peran admin dari admin lain. Peran warga/bendahara/koordinatornya tetap.',
    pilih: 'Pilih admin yang dicabut',
    akibat: 'Peran lainnya tetap',
    tombol: 'Cabut admin',
    kosong: 'Tidak ada admin lain di komunitas ini.',
  },
};

const PERAN = { admin: 'Admin', bendahara: 'Bendahara', koordinator: 'Koordinator', kolektor: 'Kolektor', warga: 'Warga' };
const namaPeran = w => (w.roles || []).map(r => PERAN[r] || r).join(', ') || 'Warga';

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
  const saya = (wargaList || []).find(w => w.id === user?.warga_id || w.id === user?.id);
  const hanyaAdmin = !(saya?.roles || []).some(r => r !== 'admin');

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

      {cfg && createPortal(
        <div className="hf-latar hf-halaman" data-sibuk={busy}>
          <KembaliTutup onTutup={close} />
          {!target ? (
            <PilihWarga
              judul={cfg.judul} ket={cfg.pilih} kosong={cfg.kosong} catatan={aksi === 'cabut' ? '' : 'Hanya warga yang sudah punya akun.'}
              daftar={candidates.map(w => ({ id: w.id, nama: w.nama, ket: namaPeran(w) }))} onPilih={setWargaId}
            />
          ) : (
            <form className="hf-bungkus" onSubmit={e => { e.preventDefault(); submit(); }}>
              <KembaliTutupForm onTutup={() => { if (!busy) { setWargaId(''); setPassword(''); setError(''); } }} />
              <HalamanForm judul={cfg.judul} ket={cfg.akibat} kaki={<button type="submit" className="hd-buat" disabled={!password || busy}>{busy ? 'Menyimpan...' : cfg.tombol}</button>}>
                <OrangDipilih nama={target.nama} ket={namaPeran(target)} />
                <section className="hf-kartu"><Angka baris={[
                  [target.nama, aksi === 'cabut' ? 'Peran admin dilepas' : 'Jadi admin'],
                  ['Anda', aksi === 'serahkan' ? 'Peran admin dilepas' : 'Tetap admin'],
                ]} /></section>
                {aksi === 'serahkan' && (hanyaAdmin
                  ? <p className="hf-ingat">Peran Anda di sini hanya admin. Setelah diserahkan, akun Anda tidak aktif lagi di komunitas ini.</p>
                  : <p className="hf-teks">Peran Anda yang lain tidak berubah.</p>)}
                {aksi === 'cabut' && <p className="hf-teks">Peran {target.nama} yang lain tidak berubah.</p>}
                <section className="hf-kartu">
                  <Kolom label="Password Anda" ket="Untuk memastikan ini memang Anda.">{id => <input id={id} type="password" autoComplete="current-password" value={password} disabled={busy} onChange={e => setPassword(e.target.value)} />}</Kolom>
                </section>
                <Salah>{error}</Salah>
              </HalamanForm>
            </form>
          )}
        </div>,
        document.body,
      )}
    </div>
  );
}
