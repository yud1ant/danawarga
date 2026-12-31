// Layar awal komunitas jenis Arisan: buat arisannya, isi siapa yang ikut, lalu siapa yang sudah pernah dapat.
// Tidak ada yang menulis saldo. Bahasa di sini sengaja sehari-hari: ikut, setor, dapat, kocok.
import { useRef, useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import useAppStore from '../../store/appStore';
import useAuthStore from '../../store/authStore';
import { arisanSudahJalan, pilihanAwal, ringkasArisanLama } from '../../lib/arisanLama';
import { bulanKocokBerikut, geserBulan, jumlahOrang, mulaiArisan, namaBulan } from '../../lib/arisanView';
import { BATAS_NAMA, kunciNama, namaMirip, pecahNama } from '../../lib/namaPeserta';
import { passwordAcak, usernameOtomatis } from '../../lib/wargaTanpaAplikasi';
import { findUserWarga, fmt, todayStr, uid } from '../../utils';
import RupiahInput from '../RupiahInput';
import '../../pages/DaftarWarga.css';
import '../../pages/ArisanPage.css';

const Judul = ({ children, onClose }) => (
  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, marginBottom: 10 }}>
    <h2 style={{ fontSize: 18, fontWeight: 800, color: '#0f172a', margin: 0 }}>{children}</h2>
    <button type="button" className="btn-sm btn-ghost" aria-label="Tutup" onClick={onClose}>✕</button>
  </div>
);
const centangStyle = { width: 22, height: 22, minHeight: 0, flexShrink: 0 };
const barisCentang = { display: 'flex', alignItems: 'center', gap: 12, minHeight: 48, fontSize: 15, fontWeight: 600, color: '#0f172a' };

// berjalan: putarannya sudah jalan di buku, jadi jumlah orangnya ditanya dan dikunci. Bulan sebelum yang dipilih tidak ditagih.
export function ArisanBaruSheet({ onDone, berjalan = false }) {
  const { settings, wargaList, tenantId, createArisan, closeModal } = useAppStore(useShallow(s => ({
    settings: s.settings, wargaList: s.wargaList, tenantId: s.activeCommunityId, createArisan: s.createArisan, closeModal: s.closeModal,
  })));
  const user = useAuthStore(s => s.user);
  const saya = findUserWarga(user, wargaList || [], tenantId);
  const [f, setF] = useState({ nama: settings?.nama_komunitas || '', nominal: '', tgl: '' });
  const [ikut, setIkut] = useState(true);
  const [bulanDipilih, setBulanDipilih] = useState('');
  const [orang, setOrang] = useState('');
  const jumlah = Math.floor(Number(orang) || 0);
  const hariIni = todayStr();
  const bulanIni = hariIni.slice(0, 7);
  const tgl = Math.floor(Number(f.tgl));
  const mulai = bulanDipilih || bulanKocokBerikut(hariIni, tgl);
  const siap = f.nama.trim() && Number(f.nominal) > 0 && tgl >= 1 && tgl <= 31 && (!berjalan || jumlah >= 2);
  const isi = k => e => setF(p => ({ ...p, [k]: e.target.value }));
  const simpan = e => {
    e.preventDefault();
    if (!siap) return;
    const h = createArisan({ nama: f.nama.trim(), nominal: Number(f.nominal), tgl_kocok: String(tgl), winners_per_draw: 1, round_started_at: mulaiArisan(mulai), pesertaAwal: ikut && saya ? [saya.id] : [], ...(berjalan ? { jumlah_peserta: jumlah } : {}) });
    if (!h?.success) return;
    onDone({});
    closeModal();
  };
  return (
    <form onSubmit={simpan}>
      <Judul onClose={closeModal}>Arisannya apa?</Judul>
      <div className="field"><label className="lbl" htmlFor="ma-nama">Nama arisan</label><input id="ma-nama" value={f.nama} maxLength={80} onChange={isi('nama')} placeholder="cth: Arisan PKK Melati" /></div>
      <div className="field"><label className="lbl" htmlFor="ma-setor">Sekali setor berapa per orang?</label><RupiahInput id="ma-setor" value={f.nominal} onChange={isi('nominal')} placeholder="50.000" /></div>
      <div className="field">
        <label className="lbl" htmlFor="ma-tgl">Dikocok setiap tanggal berapa?</label>
        <input id="ma-tgl" type="number" inputMode="numeric" min="1" max="31" value={f.tgl} onChange={isi('tgl')} placeholder="cth: 10" />
      </div>
      {berjalan && (
        <div className="field">
          <label className="lbl" htmlFor="ma-orang">Ada berapa orang yang ikut?</label>
          <input id="ma-orang" type="number" inputMode="numeric" min="2" value={orang} onChange={e => setOrang(e.target.value)} placeholder="cth: 20" />
          <p className="ar-ket">Yang ikut 2 slot tetap dihitung 1 orang.</p>
        </div>
      )}
      <div className="field">
        <label className="lbl" htmlFor="ma-mulai">{berjalan ? 'Kocokan berikutnya bulan apa?' : 'Kocokan pertama bulan apa?'}</label>
        <select id="ma-mulai" value={mulai} onChange={e => setBulanDipilih(e.target.value)} style={{ width: '100%', minHeight: 46, fontSize: 16 }}>
          {[0, 1, 2, 3].map(n => geserBulan(bulanIni, n)).map(b => <option key={b} value={b}>{namaBulan(b)}</option>)}
        </select>
        <p className="ar-ket">Setoran dicatat di aplikasi mulai bulan yang dipilih. Bulan sebelumnya tidak ditagih.</p>
      </div>
      {saya && <label style={barisCentang}><input type="checkbox" checked={ikut} onChange={e => setIkut(e.target.checked)} style={centangStyle} />Saya juga ikut arisan ini</label>}
      <button type="submit" className="btn-primary btn-block" disabled={!siap} style={{ marginTop: 12, opacity: siap ? 1 : 0.5 }}>Lanjut</button>
    </form>
  );
}

// Tempel banyak nama sekaligus. Setiap nama jadi anggota tanpa aplikasi dan langsung ikut arisan.
export function PesertaSheet({ arisanId, onDone }) {
  const { arisan, settings, wargaList, importWarga, tambahPeserta, closeModal, setToast } = useAppStore(useShallow(s => ({
    settings: s.settings,
    arisan: (s.arisans || []).find(a => a.id === arisanId), wargaList: s.wargaList, importWarga: s.importWarga, tambahPeserta: s.tambahPesertaArisan, closeModal: s.closeModal, setToast: s.setToast,
  })));
  const [teks, setTeks] = useState('');
  const [jawab, setJawab] = useState({}); // kunci nama -> id orang yang sama | 'baru'
  const [sibuk, setSibuk] = useState('');
  const [error, setError] = useState('');
  // Id dan username tiap nama tetap selama layar terbuka, jadi menekan Simpan lagi tidak membuat nama dobel.
  const akun = useRef(new Map());
  if (!arisan) return <Judul onClose={closeModal}>Arisannya tidak ditemukan</Judul>;

  const { nama, dobel } = pecahNama(teks);
  const anggota = (wargaList || []).filter(w => w && w.aktif !== false && w.status !== 'pending_join' && !w.is_sub_account);
  const baris = nama.map(n => {
    const k = kunciNama(n);
    return { n, k, kandidat: namaMirip(n, sibuk ? [] : anggota).slice(0, 4), jawab: jawab[k] || '' };
  });
  const ditanya = baris.filter(b => b.kandidat.length && !(b.kandidat.some(w => w.id === b.jawab) || b.jawab === 'baru'));
  const sudahIkut = new Set((arisan.participants || []).filter(p => p.status === 'ACCEPTED').map(p => p.warga_id));
  const slot = (arisan.participants || []).filter(p => p.status === 'ACCEPTED').reduce((t, p) => t + Math.max(1, Number(p.slots) || 1), 0);
  const dipilih = baris.filter(b => b.jawab && b.jawab !== 'baru').map(b => b.jawab);
  const tambahan = new Set(dipilih.filter(id => !sudahIkut.has(id))).size + baris.filter(b => !b.jawab || b.jawab === 'baru').length;
  const total = sudahIkut.size + tambahan;
  const terlalu = nama.length > BATAS_NAMA;
  const target = jumlahOrang(settings, arisan);
  const lebih = target > 0 && nama.length > 0 && total > target;

  const simpan = async () => {
    if (sibuk || !nama.length || ditanya.length || terlalu || lebih) return;
    setError('');
    setSibuk('Menyimpan…');
    const baru = baris.filter(b => !b.jawab || b.jawab === 'baru').map(b => {
      if (!akun.current.has(b.k)) akun.current.set(b.k, { id_impor: uid(), username: usernameOtomatis(b.n), password: passwordAcak() });
      return { nama: b.n, ...akun.current.get(b.k), custom_values: { tanpa_aplikasi: true } };
    });
    let gagal = 0;
    if (baru.length) {
      const h = await importWarga(baru, (n, dari) => setSibuk(`Menyimpan ${n} dari ${dari}…`));
      if (!h?.success) { setSibuk(''); setError(h?.msg || 'Belum tersimpan. Coba lagi.'); return; }
      gagal = baru.length - (h.added + h.updated);
    }
    const ada = new Set((useAppStore.getState().wargaList || []).map(w => w.id));
    const ids = [...new Set([...dipilih, ...baru.map(b => b.id_impor)])].filter(id => ada.has(id));
    const h = ids.length ? await tambahPeserta(arisanId, ids) : { ok: true };
    setSibuk('');
    if (!h.ok) { setJawab(p => ({ ...p, ...Object.fromEntries(baru.filter(b => ada.has(b.id_impor)).map(b => [kunciNama(b.nama), b.id_impor])) })); setError(h.pesan); return; }
    if (gagal > 0) {
      setTeks(baru.filter(b => !ada.has(b.id_impor)).map(b => b.nama).join('\n'));
      setError(`${gagal} nama belum tersimpan karena sinyal. Tekan Simpan lagi.`);
      return;
    }
    onDone?.({});
    setToast(`${total} orang ikut arisan.`);
    closeModal();
  };

  return (
    <div data-sibuk={!!sibuk}>
      <Judul onClose={() => { if (!sibuk) closeModal(); }}>Siapa saja yang ikut?</Judul>
      <p className="ar-ket" style={{ marginBottom: 8 }}>Satu baris satu nama. Boleh ditempel dari WhatsApp, nomor urutnya dibuang sendiri.</p>
      <textarea aria-label="Nama yang ikut arisan" rows={7} value={teks} disabled={!!sibuk} onChange={e => { setTeks(e.target.value); setError(''); }}
        placeholder={'Bu Ani\nBu Tuti\nBu Wati'} style={{ width: '100%', fontSize: 16, lineHeight: 1.6, padding: 12, border: '1px solid #cbd5e1', borderRadius: 12, resize: 'vertical' }} />
      {dobel.length > 0 && <p className="ar-ket awas">{dobel.join(', ')} tertulis lebih dari sekali, dihitung satu orang. Kalau orangnya berbeda, bedakan namanya.</p>}
      {baris.filter(b => b.kandidat.length).map(b => (
        <div key={b.k} style={{ background: '#fffbeb', border: '1px solid #fde68a', borderRadius: 14, padding: 12, marginTop: 10 }}>
          <p style={{ fontSize: 14, fontWeight: 700, color: '#0f172a', lineHeight: 1.45 }}>{b.n}: orangnya sama dengan yang sudah ada?</p>
          <div style={{ display: 'grid', gap: 8, marginTop: 8 }}>
            {[...b.kandidat.map(w => [w.id, `Ya, ini ${w.nama}`]), ['baru', 'Bukan, belum terdaftar']].map(([v, label]) => (
              <button key={v} type="button" aria-pressed={b.jawab === v} className={`btn-sm ${b.jawab === v ? 'btn-primary' : 'btn-ghost'}`} style={{ minHeight: 44, whiteSpace: 'normal' }}
                onClick={() => setJawab(p => ({ ...p, [b.k]: v }))}>{label}</button>
            ))}
          </div>
        </div>
      ))}
      {nama.length > 0 && !terlalu && (
        <div style={{ background: '#f0fdf4', border: '1px solid #bbf7d0', borderRadius: 14, padding: 12, marginTop: 12, fontSize: 15, lineHeight: 1.5, color: '#166534' }}>
          <b>{total}{target ? ` dari ${target}` : ''} orang ikut.</b> Sekali kocok terkumpul <b style={{ whiteSpace: 'nowrap' }}>{fmt((slot + tambahan) * (Number(arisan.nominal) || 0))}</b>.
        </div>
      )}
      {lebih && <p className="ar-salah">Arisan ini diisi {target} orang. Kurangi {total - target} nama, atau ubah jumlahnya di Edit grup.</p>}
      {terlalu && <p className="ar-salah">Paling banyak {BATAS_NAMA} nama sekali simpan.</p>}
      <p className="ar-salah" role="alert" style={{ minHeight: 18 }}>{error}</p>
      <button type="button" className="btn-primary btn-block" disabled={!!sibuk || !nama.length || ditanya.length > 0 || terlalu || lebih} style={{ opacity: sibuk || !nama.length || ditanya.length || terlalu || lebih ? 0.5 : 1 }} onClick={simpan}>
        {sibuk || (ditanya.length ? 'Jawab dulu yang kuning' : 'Simpan')}
      </button>
    </div>
  );
}

export function SudahDapatSheet({ arisanId, onDone, berjalan = false }) {
  const { arisan, wargaList, simpanArisanLama, closeModal, setToast } = useAppStore(useShallow(s => ({
    arisan: (s.arisans || []).find(a => a.id === arisanId), wargaList: s.wargaList, simpanArisanLama: s.simpanArisanLama, closeModal: s.closeModal, setToast: s.setToast,
  })));
  const [pilihan, setPilihan] = useState(() => (arisan ? pilihanAwal(arisan) : {}));
  const [error, setError] = useState('');
  const [sibuk, setSibuk] = useState(false);
  if (!arisan) return <Judul onClose={closeModal}>Arisannya tidak ditemukan</Judul>;
  const namaOf = id => (wargaList || []).find(w => w.id === id)?.nama || 'Tanpa nama';
  const r = ringkasArisanLama(pilihan, arisan);
  const ubah = (id, dapat) => { setError(''); setPilihan(p => ({ ...p, [id]: { ...p[id], dapat } })); };
  const simpan = async () => {
    if (sibuk) return;
    setSibuk(true);
    const h = await simpanArisanLama(arisanId, pilihan);
    setSibuk(false);
    if (!h.ok) { setError(h.pesan); return; }
    onDone?.({ arisanDapat: r.dapat ? 'ada' : 'tidak' });
    setToast('Tersimpan. Yang sudah dapat tidak ikut dikocok lagi.');
    closeModal();
  };
  return (
    <div data-sibuk={sibuk}>
      <Judul onClose={closeModal}>Siapa yang sudah pernah dapat?</Judul>
      <p className="ar-ket" style={{ marginBottom: 6 }}>Centang namanya. Mereka tetap setor, tapi tidak ikut dikocok lagi.{berjalan && ' Ada yang ikut 2 slot? Atur di halaman Arisan, Kelola.'}</p>
      {Object.keys(pilihan).sort((a, b) => namaOf(a).localeCompare(namaOf(b), 'id-ID')).map(id => {
        const p = pilihan[id];
        return (
          <label key={id} style={{ ...barisCentang, borderBottom: '1px solid #f1f5f9' }}>
            {p.slots > 1
              ? <select aria-label={`Berapa kali ${namaOf(id)} sudah dapat`} value={p.dapat} onChange={e => ubah(id, Number(e.target.value))} style={{ width: 128, minHeight: 44, fontSize: 15 }}>
                  {Array.from({ length: p.slots + 1 }, (_, n) => <option key={n} value={n}>{n ? `Dapat ${n}x` : 'Belum dapat'}</option>)}
                </select>
              : <input type="checkbox" checked={p.dapat > 0} onChange={e => ubah(id, e.target.checked ? 1 : 0)} style={centangStyle} />}
            <span style={{ minWidth: 0, overflowWrap: 'anywhere' }}>{namaOf(id)}</span>
          </label>
        );
      })}
      <p style={{ fontSize: 14, fontWeight: 700, color: '#0f172a', marginTop: 12 }}>{r.dapat} sudah dapat, {r.sisa} masih ikut dikocok.</p>
      <p className="ar-salah" role="alert" style={{ minHeight: 18 }}>{error || (arisanSudahJalan(arisan) ? 'Arisan ini sudah dikocok di aplikasi. Ubah lewat halaman Arisan, Kelola.' : '')}</p>
      <button type="button" className="btn-primary btn-block" disabled={sibuk || arisanSudahJalan(arisan)} style={{ opacity: sibuk || arisanSudahJalan(arisan) ? 0.5 : 1 }} onClick={simpan}>{sibuk ? 'Menyimpan…' : 'Simpan'}</button>
    </div>
  );
}
