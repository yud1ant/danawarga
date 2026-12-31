// Halaman saat link undangan arisan dibuka. Isian baru muncul sesudah menekan "Ikut Arisan";
// yang sudah punya akun tidak mengisi apa pun. Pengurus tetap menyetujui dulu.
import { useEffect, useState } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import { LOGO_SRC } from '../../constants';
import { cacheMemberships } from '../../lib/accountMembership';
import { infoUndangan, mintaIkut } from '../../lib/gabungArisan';
import { identityAccountId } from '../../lib/identitySession';
import { passwordWeakness, WEAK_PASSWORD_MESSAGE } from '../../lib/passwordAuth';
import { joinAsNewUser, joinWithExistingAccount } from '../../lib/registrationRpc';
import { stateTujuan, tujuanDariLokasi } from '../../lib/tujuanLogin';
import useAuthStore from '../../store/authStore';

const Kotak = ({ children }) => (
  <div style={{ minHeight: '100dvh', background: 'linear-gradient(135deg, #fff1f2 0%, #f1f5f9 100%)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
    <main style={{ background: '#fff', borderRadius: 24, padding: '28px 24px', width: '100%', maxWidth: 420, boxShadow: '0 20px 50px rgba(0,0,0,0.06)', textAlign: 'center' }}>
      <img src={LOGO_SRC} style={{ height: 44, width: 'auto', borderRadius: 10, display: 'block', margin: '0 auto 14px' }} alt="DANAWARGA" />
      {children}
    </main>
  </div>
);
const kecil = { fontSize: 14, lineHeight: 1.6, color: '#475569' };
const tombol = { marginTop: 18, padding: 15, fontSize: 16 };

export default function UndanganArisan({ onBelumSiap }) {
  const lokasi = useLocation();
  const [cari] = useSearchParams();
  const [tenantId, refId, arisanId] = [cari.get('tenant'), cari.get('ref'), cari.get('arisan')];
  const user = useAuthStore(s => s.user);
  const akunId = user?.account_id || '';
  const [info, setInfo] = useState(null);
  const [isian, setIsian] = useState(false);
  const [f, setF] = useState({ nama: '', username: '', password: '' });
  const [lihat, setLihat] = useState(false);
  const [terdaftar, setTerdaftar] = useState(false); // akunnya sudah dibuat, tinggal permintaan arisannya
  const [mintaPassword, setMintaPassword] = useState(false);
  const [passwordAkun, setPasswordAkun] = useState('');
  const [sibuk, setSibuk] = useState(false);
  const [error, setError] = useState('');
  const [hasil, setHasil] = useState(''); // 'menunggu' | 'peserta'
  const [coba, setCoba] = useState(0);

  useEffect(() => {
    let batal = false;
    infoUndangan({ tenantId, refId, arisanId }).then(h => {
      if (batal) return;
      if (h.alasan === 'belum_siap') onBelumSiap();
      else setInfo(h);
    });
    return () => { batal = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tenantId, refId, arisanId, akunId, coba]);

  useEffect(() => {
    if (!akunId) return undefined;
    let batal = false;
    identityAccountId().then(id => { if (!batal) setMintaPassword(id !== akunId); });
    return () => { batal = true; };
  }, [akunId]);

  const minta = async (username, password) => {
    const h = await mintaIkut({ tenantId, refId, arisanId, username, password });
    if (h.ok) setHasil(h.hasil);
    else if (h.alasan === 'dikocok') setInfo(p => ({ ...p, dikocok: true }));
    else if (h.alasan !== 'belum_anggota') setError(h.pesan);
    return h;
  };
  const kirimBaru = async e => {
    e.preventDefault();
    if (sibuk) return;
    const [nama, username] = [f.nama.trim(), f.username.trim()];
    if (!nama || !username || !f.password) { setError('Isi nama, username, dan password dulu.'); return; }
    if (passwordWeakness(f.password, username)) { setError(WEAK_PASSWORD_MESSAGE); return; }
    setError('');
    setSibuk(true);
    if (!terdaftar) {
      const h = await joinAsNewUser({ tenantId, refId, nama, username, noHp: username, password: f.password });
      if (!h.ok) { setSibuk(false); setError(h.code === 'weak_password' ? WEAK_PASSWORD_MESSAGE : h.error || 'Belum terkirim. Coba lagi.'); return; }
      setTerdaftar(true);
    }
    await minta(username, f.password);
    setSibuk(false);
  };
  const kirimAkun = async () => {
    if (sibuk) return;
    if (mintaPassword && !passwordAkun) { setError('Masukkan password akun Anda dulu.'); return; }
    setError('');
    setSibuk(true);
    const username = user.hp || user.username || '';
    const password = mintaPassword ? passwordAkun : null;
    const h = await minta(username, password);
    if (h.alasan === 'password') setMintaPassword(true);
    if (h.alasan === 'belum_anggota') {
      const g = await joinWithExistingAccount({ tenantId, refId, username, password });
      if (g.membership) cacheMemberships([g.membership]);
      if (g.ok) await minta(username, password);
      else { if (g.code === 'need_password') setMintaPassword(true); setError(g.error || 'Belum terkirim. Coba lagi.'); }
    }
    setSibuk(false);
  };

  if (!info) return <Kotak><p style={kecil} role="status">Membuka undangan…</p></Kotak>;
  if (!info.ok) {
    const putus = info.alasan === 'gagal';
    return (
      <Kotak>
        <p style={kecil}>{putus ? info.pesan : 'Link undangan ini tidak berlaku. Minta link baru ke pengurus arisannya.'}</p>
        {putus && <button type="button" className="btn-primary btn-block" style={tombol} onClick={() => { setInfo(null); setCoba(n => n + 1); }}>Coba lagi</button>}
      </Kotak>
    );
  }

  const keadaan = hasil || info.saya;
  const undangan = (
    <h1 style={{ fontSize: 18, fontWeight: 500, lineHeight: 1.5, color: '#334155', overflowWrap: 'anywhere' }}>
      Anda diundang oleh <b style={{ color: '#0f172a' }}>{info.pengundang}</b> untuk bergabung dalam grup arisan
      <span style={{ display: 'block', fontSize: 24, fontWeight: 900, lineHeight: 1.25, color: '#be123c', marginTop: 6 }}>{info.arisan}</span>
    </h1>
  );
  if (keadaan === 'peserta') {
    return <Kotak>{undangan}<p style={{ ...kecil, marginTop: 16 }}>✅ Anda sudah ikut arisan ini.</p><Link to={akunId ? '/hub' : '/login'} className="btn-primary btn-block" style={{ ...tombol, textDecoration: 'none' }}>Buka DANAWARGA</Link></Kotak>;
  }
  if (keadaan === 'menunggu') {
    return (
      <Kotak>
        <div style={{ fontSize: 40 }} aria-hidden="true">✅</div>
        <h1 style={{ fontSize: 20, fontWeight: 900, color: '#0f172a', margin: '6px 0' }}>Permintaan terkirim</h1>
        <p style={kecil}>Tunggu disetujui {info.pengundang}.{terdaftar && <> Sesudah itu, masuk dengan username <b style={{ overflowWrap: 'anywhere' }}>{f.username.trim()}</b>.</>}</p>
      </Kotak>
    );
  }
  if (info.dikocok) {
    return <Kotak>{undangan}<p style={{ ...kecil, marginTop: 16 }}>Arisan sudah berjalan, hubungi {info.pengundang}.</p></Kotak>;
  }

  const galat = <p role="alert" style={{ minHeight: 20, marginTop: 8, fontSize: 14, lineHeight: 1.45, color: '#b91c1c' }}>{error}</p>;
  if (akunId) {
    return (
      <Kotak>
        {undangan}
        <p style={{ ...kecil, marginTop: 18 }}>Ikut sebagai <b style={{ color: '#0f172a' }}>{user.nama || user.hp}</b></p>
        {mintaPassword && (
          <div className="field" style={{ textAlign: 'left', marginTop: 10 }}>
            <label className="lbl" htmlFor="ua-akun">Password akun Anda</label>
            <input id="ua-akun" type="password" value={passwordAkun} onChange={e => setPasswordAkun(e.target.value)} autoComplete="current-password" />
          </div>
        )}
        {galat}
        <button type="button" className="btn-primary btn-block" style={{ ...tombol, marginTop: 4 }} disabled={sibuk} onClick={kirimAkun}>{sibuk ? 'Mengirim…' : 'Ikut Arisan'}</button>
      </Kotak>
    );
  }
  return (
    <Kotak>
      {undangan}
      {!isian ? <button type="button" className="btn-primary btn-block" style={tombol} onClick={() => setIsian(true)}>Ikut Arisan</button> : (
        <form onSubmit={kirimBaru} style={{ textAlign: 'left', marginTop: 18 }}>
          <div className="field"><label className="lbl" htmlFor="ua-nama">Nama Anda</label><input id="ua-nama" value={f.nama} maxLength={100} disabled={terdaftar} onChange={e => setF(p => ({ ...p, nama: e.target.value }))} autoComplete="name" /></div>
          <div className="field">
            <label className="lbl" htmlFor="ua-user">Username (boleh No HP)</label>
            <input id="ua-user" value={f.username} maxLength={30} disabled={terdaftar} onChange={e => setF(p => ({ ...p, username: e.target.value.replace(/\s/g, '') }))} autoCapitalize="none" autoComplete="username" />
          </div>
          <div className="field">
            <label className="lbl" htmlFor="ua-pass">Buat password</label>
            <div style={{ position: 'relative' }}>
              <input id="ua-pass" type={lihat ? 'text' : 'password'} value={f.password} disabled={terdaftar} onChange={e => setF(p => ({ ...p, password: e.target.value }))} autoComplete="new-password" placeholder="Min. 6 karakter" style={{ paddingRight: 72 }} />
              <button type="button" onClick={() => setLihat(v => !v)} style={{ position: 'absolute', right: 4, top: 0, bottom: 0, minWidth: 60, border: 'none', background: 'none', fontSize: 13, fontWeight: 800, color: '#475569', cursor: 'pointer' }}>{lihat ? 'Tutup' : 'Lihat'}</button>
            </div>
          </div>
          {galat}
          <button type="submit" className="btn-primary btn-block" style={{ ...tombol, marginTop: 4 }} disabled={sibuk}>{sibuk ? 'Mengirim…' : terdaftar ? 'Kirim lagi' : 'Kirim'}</button>
          <p style={{ textAlign: 'center', marginTop: 10, fontSize: 12, lineHeight: 1.6, color: '#64748b' }}>Data ini dilihat oleh pengurus. Baca <a href="/kebijakan-privasi/" target="_blank" rel="noopener" style={{ color: '#2563eb', fontWeight: 700 }}>Kebijakan Privasi</a>.</p>
        </form>
      )}
      {!terdaftar && <p style={{ marginTop: 18, fontSize: 13, color: '#64748b' }}>Sudah punya akun DANAWARGA? <Link to="/login" state={stateTujuan(tujuanDariLokasi(lokasi))} style={{ display: 'inline-block', padding: '10px 0', color: '#2563eb', fontWeight: 800, textDecoration: 'none' }}>Masuk di sini</Link></p>}
    </Kotak>
  );
}
