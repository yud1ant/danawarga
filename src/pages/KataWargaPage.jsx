import { Fragment, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { useShallow } from 'zustand/react/shallow';
import useAppStore from '../store/appStore';
import useAuthStore from '../store/authStore';
import useIdentityConfirm from '../components/useIdentityConfirm';
import { identityAccountId } from '../lib/identitySession';
import { findUserWarga } from '../utils';
import { inisial, warnaAvatar as tone } from '../lib/daftarWarga';
import './KataWargaPage.css';

const CHAT_REFRESH_MS = 15000;
const SAYA_REFRESH_MS = 30000;
const CHAT_MAX = 1000;
const SAYA_MAX = 2000;

const jam = (iso) => new Date(iso).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
const labelHari = (iso) => {
  const d = new Date(iso);
  const kemarin = new Date();
  kemarin.setDate(kemarin.getDate() - 1);
  if (d.toDateString() === new Date().toDateString()) return 'Hari ini';
  if (d.toDateString() === kemarin.toDateString()) return 'Kemarin';
  return d.toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });
};
const waktu = (iso) => (iso ? `${labelHari(iso)}, ${jam(iso)}` : '-');
const ms = (iso) => new Date(iso || 0).getTime();

// Jalankan saat dibuka, lalu berkala selama layar terlihat.
function useMuatBerkala(muat, jeda, aktif) {
  useEffect(() => {
    if (!aktif) return undefined;
    const run = () => { if (document.visibilityState === 'visible') muat(); };
    run();
    const t = setInterval(run, jeda);
    return () => clearInterval(t);
  }, [muat, jeda, aktif]);
}

function Obrolan({ wargaId, pengirimId, nama, sebutan }) {
  const { kataWarga, addKataWarga, kirimUlangKata, muatKataWarga } = useAppStore(useShallow(s => ({
    kataWarga: s.kataWarga, addKataWarga: s.addKataWarga, kirimUlangKata: s.kirimUlangKata, muatKataWarga: s.muatKataWarga,
  })));
  const [text, setText] = useState('');
  const [adaBaru, setAdaBaru] = useState(false);
  const boxRef = useRef(null);
  const scrollRef = useRef(null);
  const inputRef = useRef(null);
  const diBawah = useRef(true);
  const readKey = `lastRead_kataWarga_${wargaId}`;
  // Batas "pesan baru" dibekukan saat halaman dibuka.
  const [terakhirDibaca] = useState(() => ms(localStorage.getItem(readKey)));

  useMuatBerkala(muatKataWarga, CHAT_REFRESH_MS, true);

  const pesan = useMemo(() => [...(kataWarga || [])].sort((a, b) => ms(a.timestamp) - ms(b.timestamp)), [kataWarga]);
  const punyaSaya = (m) => (m.senderId ? m.senderId === wargaId : m.senderName === nama);
  const idBaru = terakhirDibaca ? pesan.find(m => ms(m.timestamp) > terakhirDibaca && !punyaSaya(m))?.id : null;
  const idTerakhir = pesan[pesan.length - 1]?.id;

  const keBawah = () => {
    const el = scrollRef.current;
    if (el) el.scrollTop = el.scrollHeight;
    setAdaBaru(false);
  };

  useEffect(() => {
    const tandai = () => localStorage.setItem(readKey, new Date().toISOString());
    tandai();
    return tandai;
  }, [readKey, idTerakhir]);

  // Ikut turun hanya bila pembaca memang sedang di bawah; bila tidak, tampilkan tombol.
  useLayoutEffect(() => {
    if (!idTerakhir) return;
    const el = scrollRef.current;
    if (diBawah.current) el.scrollTop = el.scrollHeight;
    else setAdaBaru(true);
  }, [idTerakhir]);

  // Tinggi kotak = sisa layar di bawah banner/judul, supaya kolom tulis selalu terlihat.
  useLayoutEffect(() => {
    const box = boxRef.current;
    const atur = () => {
      const atas = box.getBoundingClientRect().top + window.scrollY;
      const bawah = window.innerWidth >= 768 ? 32 : 96; // jarak menu bawah
      box.style.height = `${Math.max(340, window.innerHeight - atas - bawah)}px`;
      if (diBawah.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    };
    atur();
    const ro = new ResizeObserver(atur);
    const induk = box.closest('.kw')?.parentElement;
    if (induk) [...induk.children].forEach(c => { if (!c.contains(box)) ro.observe(c); });
    ro.observe(document.documentElement);
    window.addEventListener('resize', atur);
    return () => { ro.disconnect(); window.removeEventListener('resize', atur); };
  }, []);

  useLayoutEffect(() => {
    const el = inputRef.current;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight + 2, 120)}px`;
  }, [text]);

  const kirim = (e) => {
    e?.preventDefault();
    const isi = text.trim();
    if (!isi) return;
    diBawah.current = true;
    setAdaBaru(false);
    setText('');
    addKataWarga(pengirimId, nama, isi);
  };

  return (
    <section className="kw-chat" ref={boxRef} aria-label="Obrolan bersama">
      <div
        className="kw-scroll"
        ref={scrollRef}
        role="log"
        aria-live="polite"
        tabIndex={0}
        onScroll={(e) => {
          const el = e.currentTarget;
          diBawah.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
          if (diBawah.current && adaBaru) setAdaBaru(false);
        }}
      >
        {pesan.length === 0 && (
          <div className="kw-empty">
            <strong>Belum ada obrolan</strong>
            Tulis pesan pertama untuk menyapa {sebutan} lain.
          </div>
        )}
        {pesan.map((m, i) => {
          const prev = pesan[i - 1];
          const gantiHari = !prev || new Date(prev.timestamp).toDateString() !== new Date(m.timestamp).toDateString();
          const saya = punyaSaya(m);
          const pertama = gantiHari || m.id === idBaru || prev.senderId !== m.senderId || prev.senderName !== m.senderName
            || ms(m.timestamp) - ms(prev.timestamp) > 5 * 60 * 1000;
          const warna = tone(m.senderId || m.senderName);
          return (
            <Fragment key={m.id}>
              {gantiHari && <div className="kw-day"><span>{labelHari(m.timestamp)}</span></div>}
              {m.id === idBaru && <div className="kw-new">Pesan baru</div>}
              <div className={`kw-row${saya ? ' me' : ''}${pertama ? ' first' : ''}`}>
                {!saya && (
                  <div className="kw-avatar" style={pertama ? warna : { visibility: 'hidden' }} aria-hidden="true">{inisial(m.senderName)}</div>
                )}
                <div className="kw-bubble">
                  {!saya && pertama && <div className="kw-name" style={{ color: warna.color }}>{m.senderName}</div>}
                  <div className="kw-text">{m.text}</div>
                  <div className="kw-meta">{m._status === 'kirim' ? 'Mengirim…' : m._status === 'gagal' ? 'Belum terkirim' : jam(m.timestamp)}</div>
                </div>
              </div>
              {m._status === 'gagal' && (
                <div className="kw-fail">
                  <button type="button" className="kw-link" onClick={() => kirimUlangKata('kataWarga', m.id)}>Kirim ulang</button>
                </div>
              )}
            </Fragment>
          );
        })}
      </div>

      {adaBaru && <button type="button" className="kw-jump" onClick={keBawah}>Lihat pesan baru</button>}

      <form className="kw-compose" onSubmit={kirim}>
        <textarea
          ref={inputRef}
          rows={1}
          value={text}
          maxLength={CHAT_MAX}
          aria-label="Tulis pesan"
          placeholder="Tulis pesan"
          onChange={e => setText(e.target.value)}
          onKeyDown={e => {
            // Komputer: Enter mengirim, Shift+Enter baris baru. HP: Enter = baris baru.
            if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing && window.matchMedia('(pointer: fine)').matches) kirim(e);
          }}
        />
        <button type="submit" className="kw-send" disabled={!text.trim()} aria-label="Kirim pesan">
          <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M12 19V5M5 12l7-7 7 7" />
          </svg>
        </button>
      </form>
    </section>
  );
}

function KonfirmasiKartu({ user, onSelesai }) {
  const { password, setPassword, busy, message, submit } = useIdentityConfirm({
    accountId: user?.account_id || '', username: user?.username || '', onSuccess: onSelesai,
  });
  return (
    <form className="kw-card" onSubmit={submit}>
      <h2>Konfirmasi password dulu</h2>
      <p className="kw-note">Kata Saya bersifat pribadi, jadi kami perlu memastikan ini benar Anda. Cukup sekali di HP ini.</p>
      <input type="text" name="username" autoComplete="username" value={user?.username || ''} readOnly hidden />
      <input type="password" name="password" autoComplete="current-password" aria-label="Password" placeholder="Password" value={password} disabled={busy} onChange={e => setPassword(e.target.value)} />
      {message && <p className="kw-error" role="alert">{message.text}</p>}
      <div className="kw-actions">
        <button type="submit" className="kw-btn" disabled={busy || !password}>{busy ? 'Memeriksa…' : 'Konfirmasi'}</button>
      </div>
    </form>
  );
}

function TulisKataSaya({ user, wargaId, nama }) {
  const { addKataSaya, setToast } = useAppStore(useShallow(s => ({ addKataSaya: s.addKataSaya, setToast: s.setToast })));
  const [isi, setIsi] = useState('');
  const [busy, setBusy] = useState(false);

  const kirim = async (e) => {
    e.preventDefault();
    if (!isi.trim() || busy) return;
    setBusy(true);
    const hasil = await addKataSaya({ senderId: wargaId, senderName: nama, userId: user?.id, wargaId, message: isi });
    setBusy(false);
    setIsi('');
    setToast(hasil.ok ? 'Pesan terkirim ke pengurus.' : 'Pesan belum terkirim. Tekan "Kirim ulang" pada pesan itu.', hasil.ok ? 'success' : 'error');
  };

  return (
    <form className="kw-card" onSubmit={kirim}>
      <h2>Tulis ke pengurus</h2>
      <p className="kw-note">Saran, keluhan, atau curhat. Hanya Anda dan pengurus yang bisa membacanya.</p>
      <textarea rows={4} value={isi} maxLength={SAYA_MAX} disabled={busy} aria-label="Pesan untuk pengurus" placeholder="Tulis pesan Anda" onChange={e => setIsi(e.target.value)} />
      <div className="kw-actions">
        <span className="kw-len">{isi.length}/{SAYA_MAX}</span>
        <button type="submit" className="kw-btn" disabled={busy || !isi.trim()}>{busy ? 'Mengirim…' : 'Kirim'}</button>
      </div>
    </form>
  );
}

function KartuPesan({ item, pengurus, baru, user, nama }) {
  const { replyKataSaya, kirimUlangKata, setToast } = useAppStore(useShallow(s => ({
    replyKataSaya: s.replyKataSaya, kirimUlangKata: s.kirimUlangKata, setToast: s.setToast,
  })));
  const [draft, setDraft] = useState(null); // null = form balasan tertutup
  const [busy, setBusy] = useState(false);

  const simpan = async () => {
    setBusy(true);
    const hasil = await replyKataSaya(item.id, draft, { ...user, nama });
    setBusy(false);
    if (hasil.ok) setDraft(null);
    setToast(hasil.ok ? 'Balasan terkirim.' : 'Balasan belum tersimpan. Coba lagi.', hasil.ok ? 'success' : 'error');
  };

  const [kelas, status] = item._status === 'kirim' ? ['', 'Mengirim…']
    : item._status ? ['baru', 'Belum terkirim']
      : item.admin_reply ? ['dibalas', 'Dibalas']
        : pengurus ? (baru ? ['baru', 'Baru'] : ['', 'Belum dibalas'])
          : item.read_by_admin_at ? ['dibaca', 'Dibaca pengurus'] : ['', 'Terkirim'];

  return (
    <article className="kw-card">
      <div className="kw-msg-head">
        {pengurus && <div className="kw-avatar" style={tone(item.senderId || item.senderName)} aria-hidden="true">{inisial(item.senderName || '')}</div>}
        <div className="kw-msg-who">
          {pengurus && <b>{item.senderName || 'Warga'}</b>}
          <span>{waktu(item.created_at)}</span>
        </div>
        <span className={`kw-status ${kelas}`}>{status}</span>
      </div>
      <div className="kw-body">{item.message}</div>

      {item._status === 'gagal' && (
        <div className="kw-actions">
          <button type="button" className="kw-btn ghost" onClick={() => kirimUlangKata('kataSaya', item.id)}>Kirim ulang</button>
        </div>
      )}

      {item.admin_reply && draft === null && (
        <div className="kw-reply">
          <small>{item.replied_by_name || 'Pengurus'} · {waktu(item.replied_at)}</small>
          <div className="kw-body">{item.admin_reply}</div>
        </div>
      )}

      {pengurus && !item._status && (draft === null ? (
        <div className="kw-actions">
          <button type="button" className={`kw-btn${item.admin_reply ? ' ghost' : ''}`} onClick={() => setDraft(item.admin_reply || '')}>
            {item.admin_reply ? 'Ubah balasan' : 'Balas'}
          </button>
        </div>
      ) : (
        <>
          <textarea rows={3} autoFocus maxLength={SAYA_MAX} value={draft} disabled={busy} aria-label={`Balasan untuk ${item.senderName || 'warga'}`} placeholder="Tulis balasan" onChange={e => setDraft(e.target.value)} />
          <div className="kw-actions">
            <button type="button" className="kw-btn ghost" disabled={busy} onClick={() => setDraft(null)}>Batal</button>
            <button type="button" className="kw-btn" disabled={busy || !draft.trim()} onClick={simpan}>{busy ? 'Menyimpan…' : 'Kirim balasan'}</button>
          </div>
        </>
      ))}
    </article>
  );
}

function KataSaya({ user, wargaId, nama, pengurus, items }) {
  const { muatKataSaya, tandaiAdmin, tandaiWarga } = useAppStore(useShallow(s => ({
    muatKataSaya: s.muatKataSaya, tandaiAdmin: s.markKataSayaReadForAdmin, tandaiWarga: s.markKataSayaReplyReadForUser,
  })));
  const [kartu, setKartu] = useState(null); // null = sedang dicek
  const [gagalMuat, setGagalMuat] = useState(false);
  const [sudahMuat, setSudahMuat] = useState(false);
  const [filter, setFilter] = useState('belum');
  // Label "Baru" tetap terlihat selama halaman dibuka walau sudah ditandai dibaca.
  const [idBaru, setIdBaru] = useState(() => new Set());

  useEffect(() => {
    let batal = false;
    identityAccountId().then(id => { if (!batal) setKartu(!!id); });
    return () => { batal = true; };
  }, []);

  const muat = useCallback(async () => {
    const hasil = await muatKataSaya(wargaId);
    setGagalMuat(!hasil.ok);
    setSudahMuat(true);
    if (!hasil.ok) return;
    if (pengurus) {
      const baru = hasil.rows.filter(i => !i.read_by_admin_at).map(i => i.id);
      if (baru.length) setIdBaru(prev => new Set([...prev, ...baru]));
      tandaiAdmin();
    } else {
      tandaiWarga(wargaId);
    }
  }, [muatKataSaya, wargaId, pengurus, tandaiAdmin, tandaiWarga]);
  useMuatBerkala(muat, SAYA_REFRESH_MS, kartu === true);

  if (kartu === null) return <div className="kw-empty">Memuat pesan…</div>;
  if (!kartu) return <KonfirmasiKartu user={user} onSelesai={() => setKartu(true)} />;

  const belum = items.filter(i => !i.admin_reply);
  const tampil = pengurus && filter === 'belum' ? belum : items;

  return (
    <>
      {pengurus ? (
        <div className="kw-filter" role="group" aria-label="Saring pesan">
          <button type="button" className="kw-chip" aria-pressed={filter === 'belum'} onClick={() => setFilter('belum')}>Belum dibalas ({belum.length})</button>
          <button type="button" className="kw-chip" aria-pressed={filter === 'semua'} onClick={() => setFilter('semua')}>Semua ({items.length})</button>
        </div>
      ) : (
        <TulisKataSaya user={user} wargaId={wargaId} nama={nama} />
      )}

      {gagalMuat && (
        <p className="kw-error" role="alert">Pesan belum bisa dimuat. <button type="button" className="kw-link" onClick={muat}>Coba lagi</button></p>
      )}

      {tampil.length === 0 ? (!gagalMuat && (
        <div className="kw-empty">
          {!sudahMuat ? 'Memuat pesan…' : pengurus && items.length
            ? <><strong>Semua sudah dibalas</strong>Pesan lama ada di Semua.</>
            : <><strong>Belum ada pesan</strong>{pengurus ? 'Pesan pribadi untuk pengurus akan muncul di sini.' : 'Balasan pengurus akan muncul di sini.'}</>}
        </div>
      )) : tampil.map(item => (
        <KartuPesan key={item.id} item={item} pengurus={pengurus} baru={idBaru.has(item.id)} user={user} nama={nama} />
      ))}
    </>
  );
}

export default function KataWargaPage() {
  const { kataSaya, wargaList, activeCommunityId, settings } = useAppStore(useShallow(s => ({
    kataSaya: s.kataSaya, wargaList: s.wargaList, activeCommunityId: s.activeCommunityId, settings: s.settings,
  })));
  const { user, roles } = useAuthStore();
  const outlet = useOutletContext() || {};
  const [tab, setTab] = useState('obrolan');

  const warga = findUserWarga(user || {}, wargaList, activeCommunityId);
  const wargaId = warga?.id || user?.warga_id || user?.id;
  // Server hanya menerima id warga yang terdaftar; akun tanpa data warga dikenali dari nama.
  const pengirimId = warga?.id || user?.warga_id || '';
  const nama = warga?.nama || user?.nama || 'Warga';
  const sebutan = (settings?.sebutan_anggota || 'Warga').toLowerCase();
  const peran = roles || user?.roles || [user?.role || 'warga'];
  const pengurus = outlet.isAdmin || outlet.isBendahara || outlet.isKoordinator
    // Tanpa mode (di luar AppLayout): pakai peran.
    || (!outlet.effectiveMode && ['admin', 'bendahara', 'koordinator', 'kolektor'].some(r => peran.includes(r)));

  const items = useMemo(() => (kataSaya || [])
    .filter(i => (pengurus ? !i._status : [i.senderId, i.warga_id, i.user_id].includes(wargaId)))
    .sort((a, b) => ms(b.created_at) - ms(a.created_at)), [kataSaya, pengurus, wargaId]);
  const belumDibaca = items.filter(i => (pengurus ? !i.read_by_admin_at : !i._status && i.admin_reply && !i.reply_read_by_user_at));

  const tombolTab = (id, label, jumlah = 0) => (
    <button type="button" role="tab" id={`kw-tab-${id}`} aria-selected={tab === id} aria-controls="kw-panel" className="kw-tab" onClick={() => setTab(id)}>
      {label}
      {jumlah > 0 && <span className="kw-count" aria-label={`${jumlah} belum dibaca`}>{jumlah}</span>}
    </button>
  );

  return (
    <div className="kw">
      <header className="kw-head">
        <h1>Kata Warga</h1>
        <p>{tab === 'obrolan' ? `Obrolan bersama, terbaca semua ${sebutan}` : pengurus ? `Pesan pribadi dari ${sebutan} untuk pengurus` : 'Pesan pribadi Anda ke pengurus'}</p>
      </header>
      <div className="kw-tabs" role="tablist" aria-label="Jenis pesan">
        {tombolTab('obrolan', 'Obrolan')}
        {tombolTab('saya', pengurus ? 'Pesan pribadi' : 'Kata Saya', belumDibaca.length)}
      </div>
      <div id="kw-panel" role="tabpanel" aria-labelledby={`kw-tab-${tab}`}>
        {tab === 'obrolan'
          ? <Obrolan key={wargaId} wargaId={wargaId} pengirimId={pengirimId} nama={nama} sebutan={sebutan} />
          : <KataSaya key={`${wargaId}-${pengurus}`} user={user} wargaId={wargaId} nama={nama} pengurus={pengurus} items={items} />}
      </div>
    </div>
  );
}
