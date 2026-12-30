import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate, useOutletContext, useSearchParams } from 'react-router-dom';
import { useShallow } from 'zustand/react/shallow';
import useAppStore from '../store/appStore';
import useAuthStore from '../store/authStore';
import { getBirthdayValue, todayStr } from '../utils';
import { KotakCari } from '../components/DaftarWargaParts';
import AturKolom from '../components/datawarga/AturKolom';
import CariUnduh from '../components/datawarga/CariUnduh';
import FormKeluarga, { PilihWarga } from '../components/datawarga/FormKeluarga';
import ConfirmActionModal from '../components/ConfirmActionModal';
import LihatKeluarga from '../components/datawarga/LihatKeluarga';
import StatistikWarga from '../components/datawarga/StatistikWarga';
import { isTampilDiDirektori, nomorWa } from '../lib/daftarWarga';
import { belumMengisi, daftarOrang, kepala, orangBaru, teksMohonIsi } from '../lib/dataWarga';
import { aturDataWarga, dataKeluargaSaya, hapusKeluarga, semuaDataWarga, simpanKeluarga } from '../lib/dataWargaRpc';
import { idBaru } from '../lib/lelang';
import { sendPushBroadcast } from '../lib/pushNotifications';
import { hitungPerlu, kolomBaruDiminta, simpanPerlu, teksDiminta, teksHasilHp } from '../lib/perluLengkapi';
import { linkKirimWa } from '../lib/linkBukti';
import { labelMasjid } from '../lib/masjid';
import './DaftarWarga.css';
import '../components/TamuForm.css';
import '../components/datawarga/DataWarga.css';

// Isian awal dari yang sudah diketahui: nama, alamat, dan tanggal lahir. Warga tinggal melengkapi.
const isianAwal = w => {
  const lahir = w ? getBirthdayValue(w) : '';
  return {
    k: w?.alamat ? { alamat: w.alamat } : {},
    orang: [orangBaru(idBaru(), { nama: w?.nama || '', hubungan: 'kepala', warga_id: w?.id || null, n: lahir && lahir <= todayStr() ? { lahir } : {} })],
  };
};
// Data yang sudah ada tetapi alamat atau tanggal lahirnya masih kosong diisikan dari profil; tersimpan saat menekan Simpan.
const lengkapi = (isi, pemilik) => {
  const cari = id => useAppStore.getState().wargaList.find(w => w.id === id);
  const alamat = isi.k.alamat || cari(pemilik)?.alamat;
  return {
    k: alamat ? { ...isi.k, alamat } : isi.k,
    orang: isi.orang.map(o => { const lahir = o.n.lahir || (o.warga_id && getBirthdayValue(cari(o.warga_id))); return lahir && lahir <= todayStr() ? { ...o, n: { ...o.n, lahir } } : o; }),
  };
};
const waktuUbah = iso => new Date(iso).toLocaleString('id-ID', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

function Kepala({ judul, ket, onKembali, children }) {
  return <header className="dw-head"><div>{onKembali && <button type="button" className="dw-link" onClick={onKembali}>‹ Kembali</button>}<h1>{judul}</h1>{ket && <p>{ket}</p>}</div>{children}</header>;
}
const Tunggu = () => <div className="dw-empty" role="status">Memuat data…</div>;
const Gagal = ({ pesan, onUlang }) => <div className="dw-empty"><strong>Belum bisa dibuka</strong>{pesan}<div className="dw-actions"><button type="button" className="dw-btn ghost" onClick={onUlang}>Coba lagi</button></div></div>;

// ── Warga: keluarganya sendiri. Yang sudah tersimpan dibuka untuk dibaca; formulir hanya saat mengisi pertama atau menekan Ubah. ──
function KeluargaSaya({ tenant, wargaList, setToast }) {
  const [d, setD] = useState({ status: 'muat' });
  const [ubah, setUbah] = useState(false);
  const akun = useAuthStore(s => s.user?.account_id || s.user?.id || '');
  const muat = useCallback(() => dataKeluargaSaya(tenant).then(h => { if (h.ok) simpanPerlu(tenant, akun, hitungPerlu(h)); setD(h.ok
    ? { status: h.aktif ? 'ada' : 'mati', ...h, baruId: idBaru(), awal: h.keluarga ? lengkapi(h.keluarga.isi, h.keluarga.warga_id) : isianAwal(useAppStore.getState().wargaList.find(w => w.id === h.warga_id)) }
    : { status: 'gagal', pesan: h.pesan }); }), [tenant, akun]);
  useEffect(() => { muat(); }, [muat]);
  if (d.status === 'muat') return <Tunggu />;
  if (d.status === 'gagal') return <Gagal pesan={d.pesan} onUlang={() => { setD({ status: 'muat' }); muat(); }} />;
  if (d.status === 'mati' || !d.warga_id) return <div className="dw-empty"><strong>Data Warga belum dipakai</strong>Admin belum menyalakannya di komunitas ini.</div>;
  const bukanPemilik = d.keluarga && d.keluarga.warga_id !== d.warga_id;
  const gantiMode = nyala => { setUbah(nyala); window.scrollTo(0, 0); };
  // Dimuat ulang supaya yang tampil isi terbaru, misalnya bila keluarga lain baru saja mengubahnya.
  const batal = berubah => {
    if (berubah && !window.confirm('Batalkan perubahan? Yang baru Anda isi tidak akan tersimpan.')) return;
    gantiMode(false); muat();
  };
  const simpan = async isi => {
    const h = await simpanKeluarga(tenant, { id: d.keluarga?.id || d.baruId, versi: d.keluarga?.versi ?? null, isi });
    if (!h.ok) return h.pesan;
    setToast('Data keluarga tersimpan', 'success');
    await muat();
    gantiMode(false);
    return '';
  };
  const lepas = async () => {
    if (!window.confirm('Keluar dari keluarga ini? Setelah itu Anda bisa mengisi data keluarga sendiri.')) return;
    const h = await hapusKeluarga(tenant, d.keluarga.id);
    setToast(h.ok ? 'Anda sudah keluar dari keluarga itu' : h.pesan, h.ok ? 'success' : 'error');
    if (h.ok) { setD({ status: 'muat' }); muat(); }
  };
  return (
    <>
      <Kepala judul="Data keluarga saya" ket="Untuk keperluan administrasi. Hanya bisa dilihat admin dan keluarga Anda." />
      {d.keluarga && d.baru > 0 && <p className="dw-info">Ada {d.baru} data baru yang perlu diisi.</p>}
      <section className="dw-panel">
        {d.keluarga && !ubah ? <LihatKeluarga key={`${d.keluarga.id}-${d.keluarga.versi}`} kolom={d.kolom} isi={d.keluarga.isi} baru={d.baru} onUbah={() => gantiMode(true)} />
          : <FormKeluarga key={d.keluarga ? `${d.keluarga.id}-${d.keluarga.versi}` : d.baruId} kolom={d.kolom} awal={d.awal} pemilik={d.keluarga?.warga_id || d.warga_id} calon={wargaList.filter(w => isTampilDiDirektori(w) && w.id !== d.warga_id)} onSimpan={simpan} onBatal={d.keluarga ? batal : undefined} />}
      </section>
      {bukanPemilik && <button type="button" className="dt-tautan buang" onClick={lepas}>Ini bukan keluarga saya</button>}
      {d.keluarga && <p className="dw-info">Terakhir diubah {waktuUbah(d.keluarga.diubah_at)} oleh {d.keluarga.diubah_oleh}.</p>}
    </>
  );
}

// ── Admin: daftar keluarga ──
function DaftarKeluarga({ data, belum, komunitas, onBuka, onIsi }) {
  const [cari, setCari] = useState('');
  const [lihat, setLihat] = useState('sudah');
  const q = cari.trim().toLowerCase();
  const sudah = data.keluarga.filter(k => !q || k.isi.orang.some(o => o.nama.toLowerCase().includes(q)));
  const kurang = belum.filter(w => !q || (w.nama || '').toLowerCase().includes(q));
  return (
    <>
      <div className="dt-dua">
        <button type="button" className="dw-btn main" onClick={() => onIsi('pilih')}>+ Isi manual</button>
        <a className="dw-btn ghost" href={linkKirimWa('', teksMohonIsi(komunitas))} target="_blank" rel="noopener noreferrer">Ajak isi lewat WA</a>
      </div>
      <KotakCari value={cari} onChange={setCari} placeholder="Cari nama anggota keluarga" />
      <div className="dt-tab" style={{ gridTemplateColumns: '1fr 1fr' }} role="group" aria-label="Status isian">
        <button type="button" aria-pressed={lihat === 'sudah'} onClick={() => setLihat('sudah')}>Sudah ({data.keluarga.length})</button>
        <button type="button" aria-pressed={lihat === 'belum'} onClick={() => setLihat('belum')}>Belum ({belum.length})</button>
      </div>
      {lihat === 'sudah' && (sudah.length ? (
        <ul className="dw-list">{sudah.map(k => (
          <li key={k.id}><div className="dw-row"><button type="button" className="dw-main" onClick={() => onBuka(k)}><span className="dw-name">{kepala(k).nama}</span><span className="dw-sub">{k.isi.orang.length} orang{k.isi.k.alamat ? `, ${k.isi.k.alamat}` : ''}</span><span className="dw-sub">Diubah {waktuUbah(k.diubah_at)} oleh {k.diubah_oleh}</span></button><span className="dw-caret" style={{ transform: 'rotate(-90deg)' }} aria-hidden="true">▾</span></div></li>
        ))}</ul>
      ) : <div className="dw-empty"><strong>{q ? 'Nama tidak ditemukan' : 'Belum ada yang mengisi'}</strong>{q ? 'Coba nama lain.' : 'Ajak warga mengisi lewat WA, atau isikan sendiri untuk mereka.'}</div>)}
      {lihat === 'belum' && (kurang.length ? (
        <ul className="dw-list">{kurang.map(w => {
          const wa = nomorWa(w);
          return (
            <li key={w.id}><div className="dw-row"><span className="dw-main"><span className="dw-name">{w.nama}</span>{w.alamat && <span className="dw-sub">{w.alamat}</span>}</span></div>
              <div className="dw-row-actions"><button type="button" className="dw-btn ghost" onClick={() => onIsi(w)}>Isikan</button>{wa && <a className="dw-btn ghost" href={linkKirimWa(wa, teksMohonIsi(komunitas, w.nama))} target="_blank" rel="noopener noreferrer">Ingatkan lewat WA</a>}</div></li>
          );
        })}</ul>
      ) : <div className="dw-empty"><strong>{q ? 'Nama tidak ditemukan' : 'Semua sudah mengisi'}</strong></div>)}
    </>
  );
}

// Selama belum menyala, admin melihat petunjuk dan pernyataan menjaga kerahasiaan dulu, baru ke pengaturan.
const Petunjuk = ({ pernah, setuju, setSetuju, onAtur }) => (
  <section className="dw-panel">
    <h2 className="dw-sec" style={{ marginTop: 0 }}>{pernah ? 'Sedang dimatikan' : 'Masih kosong, atur dulu sebentar'}</h2>
    <p style={{ marginTop: 4 }}>Tempat menyimpan data keluarga untuk administrasi: KK, NIK, anggota keluarga, tanggal lahir, dan kolom lain yang Anda perlukan.</p>
    <ol className="dt-langkah">
      <li><b>Atur datanya.</b> Pilih data yang diperlukan, atau tambah kolom sendiri.</li>
      <li><b>Isi datanya.</b> Warga mengisi sendiri lewat aplikasi, atau Anda isikan untuk mereka.</li>
      <li><b>Lihat hasilnya.</b> Ada statistik, pencarian, dan unduhan Excel.</li>
    </ol>
    <p>Warga belum melihat apa pun sampai pengaturannya selesai.</p>
    <label className="dt-setuju" style={{ marginTop: 12 }}><input type="checkbox" checked={setuju} onChange={e => setSetuju(e.target.checked)} /><span>Data ini milik warga. Saya menjaga kerahasiaannya dan tidak membagikannya ke grup.</span></label>
    <button type="button" className="dw-btn main" style={{ width: '100%', marginTop: 12 }} disabled={!setuju} onClick={onAtur}>Atur sekarang</button>
    <p className="dw-info" style={{ marginTop: 10 }}>Nanti bisa diubah lagi lewat Pengaturan, bagian Data Warga.</p>
  </section>
);

function KelolaData({ tenant, settings, wargaList, setToast }) {
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const [d, setD] = useState({ status: 'muat' });
  const [sibuk, setSibuk] = useState(false);
  const [lanjut, setLanjut] = useState(false); // sudah menekan Atur sekarang
  const [setuju, setSetuju] = useState(false); // dicentang di halaman petunjuk, dicatat server saat fitur dinyalakan
  const [tab, setTab] = useState('keluarga');
  const [saringan, setSaringan] = useState([]);
  const [form, setForm] = useState(null); // 'pilih' | { id, versi, warga, awal, nama }
  const komunitas = settings?.nama_komunitas || '';
  const [kabar, setKabar] = useState(null);
  const muat = useCallback(async () => {
    const h = await semuaDataWarga(tenant);
    if (useAppStore.getState().activeCommunityId !== tenant) return;
    setD(h.ok ? { status: 'ada', ...h } : { status: 'gagal', pesan: h.pesan });
  }, [tenant]);
  useEffect(() => { Promise.resolve().then(muat); }, [muat]);
  const aktif = useMemo(() => wargaList.filter(isTampilDiDirektori), [wargaList]);
  const belum = useMemo(() => (d.keluarga ? belumMengisi(aktif, d.keluarga) : []), [aktif, d.keluarga]);
  if (d.status === 'muat') return <Tunggu />;
  if (d.status === 'gagal') return <Gagal pesan={d.pesan} onUlang={() => { setD({ status: 'muat' }); muat(); }} />;

  if (!d.aktif && !(params.get('atur') && lanjut)) return <><Kepala judul={labelMasjid('Data Warga', settings)} /><Petunjuk pernah={d.pernah} setuju={setuju} setSetuju={setSetuju} onAtur={() => { setLanjut(true); setParams({ atur: '1' }); window.scrollTo(0, 0); }} /></>;
  if (params.get('atur')) {
    const simpan = async isi => {
      setSibuk(true);
      const diminta = isi.aktif ? kolomBaruDiminta(d.aktif ? d.kolom : [], isi.kolom) : [];
      const pertama = !d.aktif;
      const h = await aturDataWarga(tenant, d.aktif ? isi : { ...isi, setuju });
      if (h.ok) {
        await Promise.all([muat(), useAppStore.getState().refreshCommunityFromCloud(tenant).catch(() => {})]);
        setToast(!isi.aktif ? 'Data Warga dimatikan. Isinya tetap tersimpan.' : h.dipindah ? `Data Warga siap dipakai. ${h.dipindah} isian lama sudah dipindah.` : d.aktif ? 'Kolom tersimpan' : 'Data Warga siap dipakai', 'success');
        if (isi.aktif) setParams({}, { replace: true }); else navigate('/settings', { replace: true });
        if (diminta.length) {
          const teks = teksDiminta({ pertama, diminta });
          setKabar({ teks: teks.admin, hp: null });
          sendPushBroadcast({ tenant_id: tenant, type: 'data_warga', target_mode: 'all_warga', title: teks.judul, body: teks.isi, url: '/data-warga' })
            .then(r => ({ jumlah: Number(r?.success_count) || 0 }), e => ({ jumlah: 0, kosong: /belum ada perangkat/i.test(e?.message || '') }))
            .then(hp => setKabar(k => k && { ...k, hp }));
        }
      } else setToast(h.pesan, 'error');
      setSibuk(false);
    };
    return <><Kepala judul={d.aktif ? 'Atur kolom' : labelMasjid('Data Warga', settings)} /><AturKolom data={d} sibuk={sibuk} onSimpan={simpan} onBatal={() => (d.aktif ? setParams({}, { replace: true }) : navigate(-1))} /></>;
  }

  if (form === 'pilih') {
    return (
      <><Kepala judul="Isi untuk siapa?" ket="Pilih kepala keluarganya." onKembali={() => setForm(null)} />
        <section className="dw-panel">
          <PilihWarga daftar={belum} placeholder="Cari warga yang belum mengisi" onPilih={w => setForm({ id: idBaru(), versi: null, warga: w.id, awal: isianAwal(w), nama: w.nama })} />
          <button type="button" className="tm-tambah" style={{ width: '100%', marginTop: 12 }} onClick={() => setForm({ id: idBaru(), versi: null, warga: null, awal: isianAwal(null), nama: '' })}>Keluarga ini tidak ada di daftar warga</button>
        </section></>
    );
  }
  if (form) {
    const milik = new Set(d.keluarga.filter(k => k.id !== form.id).flatMap(k => k.anggota));
    const simpan = async isi => {
      const h = await simpanKeluarga(tenant, { ...form, isi });
      if (!h.ok) return h.pesan;
      await muat(); setForm(null); setToast('Data keluarga tersimpan', 'success');
      return '';
    };
    const hapus = async () => {
      if (!window.confirm(`Hapus data keluarga ${form.nama}? Semua isiannya hilang dan tidak bisa dikembalikan. Akun dan uangnya tidak terpengaruh.`)) return false;
      const h = await hapusKeluarga(tenant, form.id);
      if (!h.ok) return h.pesan;
      await muat(); setForm(null); setToast('Data keluarga dihapus', 'success');
      return '';
    };
    return (
      <><Kepala judul={form.nama ? `Keluarga ${form.nama}` : 'Keluarga baru'} onKembali={() => setForm(null)} />
        <section className="dw-panel"><FormKeluarga key={form.id} kolom={d.kolom} awal={form.awal} pemilik={form.warga || undefined} calon={aktif.filter(w => !milik.has(w.id))} onSimpan={simpan} onBatal={() => setForm(null)} onHapus={form.versi === null ? undefined : hapus} /></section></>
    );
  }

  return (
    <>
      <ConfirmActionModal
        info open={Boolean(kabar)} title={labelMasjid('Warga sudah diberi tahu', settings)} confirmLabel="Oke"
        message={kabar && <>{kabar.teks}<span style={{ display: 'block', marginTop: 8 }}>{teksHasilHp(kabar.hp)}</span></>}
        onConfirm={() => setKabar(null)} onCancel={() => setKabar(null)}
      />
      <Kepala judul={labelMasjid('Data Warga', settings)} ket={`${daftarOrang(d.keluarga).length} orang di ${d.keluarga.length} keluarga`}><button type="button" className="dw-btn ghost" onClick={() => setParams({ atur: '1' })}>Atur kolom</button></Kepala>
      <div className="dt-tab" role="group" aria-label="Bagian Data Warga">
        {[['keluarga', 'Keluarga'], ['statistik', 'Statistik'], ['cari', 'Cari & Unduh']].map(([k, label]) => <button key={k} type="button" aria-pressed={tab === k} onClick={() => setTab(k)}>{label}</button>)}
      </div>
      {tab === 'keluarga' && <DaftarKeluarga data={d} belum={belum} komunitas={komunitas} onIsi={w => setForm(w === 'pilih' ? w : { id: idBaru(), versi: null, warga: w.id, awal: isianAwal(w), nama: w.nama })} onBuka={k => setForm({ id: k.id, versi: k.versi, warga: k.warga_id, awal: lengkapi(k.isi, k.warga_id), nama: kepala(k).nama })} />}
      {tab === 'statistik' && <StatistikWarga keluarga={d.keluarga} kolom={d.kolom} komunitas={komunitas} belum={belum.length} setToast={setToast} onBuka={s => { setSaringan([s]); setTab('cari'); window.scrollTo(0, 0); }} />}
      {tab === 'cari' && <CariUnduh keluarga={d.keluarga} kolom={d.kolom} komunitas={komunitas} saringan={saringan} setSaringan={setSaringan} />}
    </>
  );
}

export default function DataWargaPage() {
  const { effectiveMode } = useOutletContext() || {};
  const { settings, wargaList, tenant, setToast } = useAppStore(useShallow(s => ({ settings: s.settings, wargaList: s.wargaList, tenant: s.activeCommunityId, setToast: s.setToast })));
  const Isi = effectiveMode === 'admin' ? KelolaData : KeluargaSaya;
  return <div className="dw"><Isi key={`${tenant}-${effectiveMode}`} tenant={tenant} settings={settings} wargaList={wargaList} setToast={setToast} /></div>;
}
