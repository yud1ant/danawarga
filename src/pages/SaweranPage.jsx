import { useCallback, useEffect, useState } from 'react';
import { useOutletContext, useSearchParams } from 'react-router-dom';
import { useShallow } from 'zustand/react/shallow';
import useAppStore from '../store/appStore';
import { fmt, fmtDate, resolveImageUrl } from '../utils';
import RupiahInput from '../components/RupiahInput';
import { CatatSaweran, FormSaweran, IkutSaweran, SerahSaweran } from '../components/saweran/FormSaweran';
import { INFO_NOMINAL, ketNama, namaKeperluan, persenSaweran, teksBagikan } from '../lib/saweran';
import { sync } from '../lib/supabaseSync';
import { aturSaweran, daftarSaweran, ikutSaweran, kabariSaweran, periksaSumbangan, serahkanSaweran, simpanSaweran } from '../lib/saweranRpc';

const KARTU = { padding: 16 };
const keadaanSaweran = s => {
  if (s.status === 'usulan') return ['Menunggu persetujuan', 'tunggu'];
  if (s.status === 'ditolak') return ['Belum disetujui', 'tunggu'];
  if (s.status === 'selesai') return ['Selesai', 'selesai'];
  return s.tutup ? ['Ditutup', 'selesai'] : ['Sedang berjalan', ''];
};
const KET_SUMBANGAN = { menunggu: 'Menunggu diperiksa pengurus', diterima: 'Sudah dicatat', ditolak: 'Belum diterima' };
const METODE = { cash: 'Tunai', transfer: 'Transfer', qris: 'QRIS' };

// Satu sumbangan. Pengurus memeriksa; penyumbang melihat miliknya sendiri.
function Sumbangan({ i, pengurus, sibuk, onPeriksa }) {
  const [buka, setBuka] = useState(false);
  const [nominal, setNominal] = useState(String(i.nominal));
  const menunggu = i.keadaan === 'menunggu';
  const terima = () => {
    const n = Number(nominal) || 0;
    if (!(n > 0)) return alert('Isi uang yang masuk.');
    return window.confirm(`Uang ${fmt(n)} dari ${i.nama} sudah benar-benar masuk?`) && onPeriksa('terima', i, { nominal: n });
  };
  const tolak = () => {
    const teks = window.prompt(`Kenapa sumbangan ${i.nama} belum bisa diterima? (terbaca olehnya)`, '');
    return teks !== null && onPeriksa('tolak', i, { teks });
  };
  return (
    <div className="saw-baris">
      <div><b>{pengurus ? i.nama : fmtDate(i.dibuat_at)}</b><span>{fmt(i.keadaan === 'diterima' ? i.dibayar : i.nominal)}</span></div>
      {KET_SUMBANGAN[i.keadaan]} · {METODE[i.metode] || i.metode}{pengurus && ` · ${fmtDate(i.dibuat_at)}`}{i.sembunyi && ' · nama disembunyikan'}
      {i.keadaan === 'ditolak' && i.alasan && <div>Keterangan: {i.alasan}</div>}
      {buka && i.bukti && <img className="saw-bukti" src={resolveImageUrl(i.bukti)} alt={`Bukti dari ${i.nama}`} />}
      {buka && pengurus && menunggu && <div className="field" style={{ marginTop: 10 }}><label className="lbl" htmlFor={`saw-${i.id}`}>Uang yang masuk</label><RupiahInput id={`saw-${i.id}`} value={nominal} onChange={e => setNominal(e.target.value)} /></div>}
      <div className="saw-aksi">
        {pengurus && menunggu && !buka && <button type="button" className="btn-sm btn-primary" onClick={() => setBuka(true)}>Periksa</button>}
        {pengurus && menunggu && buka && <><button type="button" className="btn-sm btn-primary" disabled={sibuk} onClick={terima}>Terima</button><button type="button" className="btn-sm btn-ghost" disabled={sibuk} onClick={tolak}>Tolak</button></>}
        {i.bukti && !(pengurus && menunggu) && <button type="button" className="btn-sm btn-ghost" onClick={() => setBuka(b => !b)}>{buka ? 'Tutup bukti' : 'Lihat bukti'}</button>}
        {pengurus && i.keadaan === 'ditolak' && <button type="button" className="btn-sm btn-ghost" disabled={sibuk} onClick={terima}>Terima</button>}
        {!pengurus && i.keadaan !== 'diterima' && i.milikku && i.bukti && <button type="button" className="btn-sm btn-ghost" style={{ color: '#dc2626' }} disabled={sibuk} onClick={() => window.confirm('Batalkan kiriman ini?') && onPeriksa('batal', i)}>Batalkan</button>}
      </div>
    </div>
  );
}

export default function SaweranPage() {
  const { effectiveMode } = useOutletContext() || {};
  const [params, setParams] = useSearchParams();
  const { settings, funds, wargaList, tenant, setToast } = useAppStore(useShallow(s => ({ settings: s.settings, funds: s.funds, wargaList: s.wargaList, tenant: s.activeCommunityId, setToast: s.setToast })));
  const pengurus = effectiveMode === 'admin' || effectiveMode === 'bendahara';
  const [data, setData] = useState({ status: 'muat', saweran: [] });
  const [form, setForm] = useState(''); // 'baru' | 'ubah' | 'ikut' | 'catat' | 'serah'
  const [sibuk, setSibuk] = useState(false);

  const muat = useCallback(async () => {
    const h = await daftarSaweran(tenant, { segar: true });
    if (useAppStore.getState().activeCommunityId !== tenant) return;
    setData(d => (h.ok ? { status: 'ada', saweran: h.saweran || [] } : { ...d, status: d.status === 'ada' ? 'ada' : 'gagal', pesan: h.pesan }));
  }, [tenant]);
  useEffect(() => { Promise.resolve().then(muat); }, [muat]);

  const bukaId = params.get('buka');
  const buka = data.saweran.find(s => s.id === bukaId) || null;
  const pilih = id => { setForm(''); setParams(id ? { buka: id } : {}); window.scrollTo?.(0, 0); };

  // Semua perubahan lewat sini: satu per satu, daftar dimuat ulang, dan saldo di layar ikut disegarkan bila uangnya bergerak.
  const kerjakan = async (tugas, pesan, { uang = false, tutup = true } = {}) => {
    if (sibuk) return false;
    setSibuk(true);
    try {
      const h = await tugas();
      await Promise.all([muat(), h.ok && uang ? useAppStore.getState().refreshCommunityFromCloud(tenant).catch(() => {}) : null]);
      if (h.ok && tutup) setForm('');
      setToast(h.ok ? (typeof pesan === 'function' ? pesan(h) : pesan) : h.pesan, h.ok ? 'success' : 'error');
      return h.ok;
    } finally { setSibuk(false); }
  };

  const simpan = (id, isi) => kerjakan(async () => {
    const h = await simpanSaweran(tenant, id, isi);
    if (h.ok && form === 'baru') {
      if (h.status === 'usulan') kabariSaweran('usulan', tenant, { id, ...isi });
      setParams({ buka: id });
    }
    return h;
  }, h => (h.status === 'usulan' ? 'Usulan terkirim ke pengurus' : 'Saweran tersimpan'));
  const atur = (aksi, pesan, teks) => kerjakan(async () => {
    const h = await aturSaweran(tenant, aksi, buka.id, teks);
    if (h.ok && aksi === 'hapus') pilih('');
    // Pengurus yang mengusulkan sendiri tidak perlu dikabari.
    if (h.ok && ['setujui', 'tolak'].includes(aksi) && buka.pembuat_id && !buka.milikku) kabariSaweran(aksi, tenant, buka, buka.pembuat_id);
    return h;
  }, pesan);
  const tolakUsulan = () => {
    const teks = window.prompt('Kenapa belum disetujui? (terbaca oleh pengusulnya)', '');
    return teks !== null && atur('tolak', 'Usulan ditolak', teks);
  };
  const periksa = (aksi, i, isi) => kerjakan(async () => {
    const h = await periksaSumbangan(tenant, aksi, i.id, isi);
    if (h.ok && !h.ulang && aksi !== 'batal' && i.warga_id && !i.milikku) kabariSaweran(aksi === 'terima' ? 'terima' : 'tolak_bukti', tenant, buka, i.warga_id);
    return h;
  }, { terima: 'Sumbangan dicatat', tolak: 'Sumbangan ditolak', batal: 'Kiriman dibatalkan' }[aksi], { uang: aksi === 'terima' });
  const kirimIkut = isi => kerjakan(async () => {
    const h = await ikutSaweran(tenant, { ...isi, saweran: buka.id });
    if (h.ok && !isi.orangLain) kabariSaweran('bukti', tenant, buka);
    return h;
  }, isi.orangLain ? 'Sumbangan dicatat' : 'Terima kasih! Buktinya menunggu diperiksa pengurus.', { uang: !!isi.orangLain, tutup: !isi.orangLain });

  if (data.status !== 'ada') {
    return <div className="card saw-ket" style={{ padding: 24, textAlign: 'center' }} aria-live="polite">{data.status === 'muat' ? 'Membuka saweran…' : <>{data.pesan}<button type="button" className="btn-ghost btn-block" style={{ marginTop: 14, minHeight: 48 }} onClick={() => { setData({ status: 'muat', saweran: [] }); muat(); }}>Coba lagi</button></>}</div>;
  }
  const batal = () => setForm('');
  if (form === 'baru') return <FormSaweran pengurus={pengurus} sibuk={sibuk} onSimpan={simpan} onBatal={batal} />;
  if (buka && form === 'ubah') return <FormSaweran awal={buka} pengurus={pengurus} sibuk={sibuk} onSimpan={simpan} onBatal={batal} />;
  if (buka && form === 'ikut') return <IkutSaweran saweran={buka} settings={settings} sibuk={sibuk} onSimpan={kirimIkut} onBatal={batal} />;
  if (buka && form === 'catat' && pengurus) return <CatatSaweran saweran={buka} wargaList={wargaList.filter(w => w.nama && w.aktif !== false && w.status !== 'pending_join')} sibuk={sibuk} onSimpan={kirimIkut} onBatal={batal} />;
  if (buka && form === 'serah' && pengurus) return <SerahSaweran saweran={buka} funds={funds} sibuk={sibuk} onSimpan={(id, isi) => kerjakan(async () => {
    // Kas bawaan (mis. Dana Lain-Lain) kadang baru ada di HP; dibuat dulu di server, saldonya 0.
    if (isi.ke_kas) await sync.ensureFund({ id: isi.ke_kas, nama: funds.find(f => f.id === isi.ke_kas)?.nama || isi.ke_kas }, tenant);
    return serahkanSaweran(tenant, id, buka.id, isi);
  }, isi.ke_kas ? 'Sisa sudah dipindahkan' : 'Penyerahan dicatat', { uang: true })} onBatal={batal} />;

  if (!buka) {
    const urut = s => (s.status === 'usulan' ? 0 : s.status === 'jalan' && !s.tutup ? 1 : 2);
    const daftar = data.saweran.filter(s => pengurus || s.milikku || ['jalan', 'selesai'].includes(s.status)).sort((a, b) => urut(a) - urut(b));
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <div className="card" style={KARTU}>
          <h2 className="saw-judul">Saweran</h2>
          <p className="saw-ket" style={{ marginTop: 4 }}>Kumpulkan bantuan untuk anggota yang sakit, kena musibah, atau berduka. Seikhlasnya, bukan iuran.</p>
          <button type="button" className="btn-primary btn-block" style={{ marginTop: 12, minHeight: 48 }} onClick={() => setForm('baru')}>+ {pengurus ? 'Buat saweran' : 'Usulkan saweran'}</button>
          {!pengurus && <p className="saw-ket" style={{ marginTop: 8 }}>Siapa pun boleh mengusulkan. Uangnya dikelola admin dan bendahara.</p>}
        </div>
        {bukaId && <div className="card saw-ket" role="alert" style={KARTU}>Saweran dari link itu tidak ada di komunitas ini, atau belum disetujui.</div>}
        {daftar.length === 0 && <div className="card saw-ket" style={KARTU}>Belum ada saweran saat ini.</div>}
        {daftar.map(s => {
          const [teks, kelas] = keadaanSaweran(s), tunggu = pengurus ? s.ikut.filter(i => i.keadaan === 'menunggu').length : 0;
          return (
            <button key={s.id} type="button" className="card" style={{ ...KARTU, width: '100%', textAlign: 'left', font: 'inherit', cursor: 'pointer' }} onClick={() => pilih(s.id)}>
              <span className={`saw-label ${kelas}`}>{teks}</span>
              <strong style={{ display: 'block', margin: '8px 0 2px', fontSize: 15, color: '#0f172a', overflowWrap: 'anywhere' }}>Untuk {s.untuk}</strong>
              <span className="saw-ket">{namaKeperluan(s.keperluan)}{['jalan', 'selesai'].includes(s.status) && ` · terkumpul ${fmt(s.terkumpul)} dari ${s.penyumbang} orang`}</span>
              {tunggu > 0 && <span className="saw-ket" style={{ display: 'block', fontWeight: 800, color: '#92400e' }}>{tunggu} bukti menunggu diperiksa</span>}
            </button>
          );
        })}
      </div>
    );
  }

  const [teks, kelas] = keadaanSaweran(buka);
  const persen = persenSaweran(buka);
  const tampil = ['jalan', 'selesai'].includes(buka.status);
  const ikut = pengurus ? buka.ikut : buka.ikut.filter(i => i.milikku);
  const ket = ketNama(buka);
  const sisa = Number(buka.sisa) || 0;
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <div><button type="button" className="btn-sm btn-ghost" style={{ minHeight: 44 }} onClick={() => pilih('')}>‹ Semua saweran</button></div>
      <div className="card" style={KARTU}>
        <span className={`saw-label ${kelas}`}>{teks}</span>
        <h2 className="saw-judul" style={{ marginTop: 8 }}>Saweran untuk {buka.untuk}</h2>
        <p className="saw-ket">{namaKeperluan(buka.keperluan)} · inisiator {buka.pembuat}{buka.batas && ` · sampai ${fmtDate(buka.batas)}`}</p>
        {buka.cerita && <p className="saw-ket" style={{ marginTop: 8, fontSize: 14, color: '#0f172a', whiteSpace: 'pre-line' }}>{buka.cerita}</p>}
        {buka.status === 'ditolak' && <p className="saw-info">{buka.alasan ? `Keterangan pengurus: ${buka.alasan}` : 'Pengurus belum menyetujui usulan ini.'}</p>}
        {buka.status === 'usulan' && !pengurus && <p className="saw-info">Usulan ini baru terlihat oleh Anda dan pengurus. Setelah disetujui, tampil ke semua anggota.</p>}
        {tampil && (
          <>
            <div className="saw-uang">{fmt(buka.terkumpul)}</div>
            <p className="saw-ket">terkumpul dari {buka.penyumbang} orang{persen !== null && `, target ${fmt(buka.target)}`}</p>
            {persen !== null && <div className="saw-batang" role="img" aria-label={`${persen}% dari target`}><i style={{ width: `${persen}%` }} /></div>}
            {buka.status === 'jalan' && !buka.tutup && <button type="button" className="btn-primary btn-block" style={{ marginTop: 14, minHeight: 48 }} onClick={() => setForm('ikut')}>Ikut saweran</button>}
            <p className="saw-info">{INFO_NOMINAL}</p>
          </>
        )}
        {pengurus && buka.status === 'usulan' && (
          <>
            <p className="saw-info">Sudah ada izin dari keluarganya? Setelah disetujui, cerita ini tampil ke semua anggota.</p>
            <div className="saw-dua"><button type="button" className="btn-ghost" disabled={sibuk} onClick={tolakUsulan}>Tolak</button><button type="button" className="btn-primary" disabled={sibuk} onClick={() => atur('setujui', 'Saweran tampil ke semua anggota')}>Setujui</button></div>
          </>
        )}
        <div className="saw-aksi">
          {buka.status === 'jalan' && !buka.tutup && <a className="btn-sm btn-ghost" href={`https://wa.me/?text=${encodeURIComponent(teksBagikan(buka, { tenant, komunitas: settings?.nama_komunitas || '' }))}`} target="_blank" rel="noopener noreferrer">Bagikan ke WA</a>}
          {(pengurus ? ['usulan', 'jalan'].includes(buka.status) : buka.milikku && buka.status === 'usulan') && <button type="button" className="btn-sm btn-ghost" onClick={() => setForm('ubah')}>Ubah</button>}
          {pengurus && buka.status === 'ditolak' && <button type="button" className="btn-sm btn-ghost" disabled={sibuk} onClick={() => atur('setujui', 'Saweran tampil ke semua anggota')}>Setujui</button>}
          {buka.ikut.length === 0 && (pengurus || (buka.milikku && ['usulan', 'ditolak'].includes(buka.status))) && <button type="button" className="btn-sm btn-ghost" style={{ color: '#dc2626' }} disabled={sibuk} onClick={() => window.confirm(`Hapus saweran untuk ${buka.untuk}?`) && atur('hapus', 'Saweran dihapus')}>Hapus</button>}
        </div>
      </div>

      {pengurus && tampil && (
        <div className="card" style={KARTU}>
          <h3 className="saw-sub">Uang titipan</h3>
          <p className="saw-ket">Belum diserahkan: <b>{fmt(sisa)}</b>. Disimpan terpisah di kas Titipan Saweran, tidak ikut laporan kas bulanan.</p>
          <div className="saw-aksi">
            {buka.status === 'jalan' && <button type="button" className="btn-sm btn-primary" onClick={() => setForm('catat')}>+ Catat sumbangan</button>}
            {buka.status === 'jalan' && sisa > 0 && <button type="button" className="btn-sm btn-ghost" onClick={() => setForm('serah')}>Serahkan uang</button>}
            {buka.status === 'jalan' && !buka.tutup && <button type="button" className="btn-sm btn-ghost" disabled={sibuk} onClick={() => window.confirm('Tutup saweran ini? Anggota tidak bisa mengirim sumbangan lagi.') && atur('tutup', 'Saweran ditutup')}>Tutup saweran</button>}
            {buka.status === 'jalan' && buka.tutup && sisa === 0 && <button type="button" className="btn-sm btn-primary" disabled={sibuk} onClick={() => atur('selesai', 'Saweran selesai')}>Tandai selesai</button>}
            {buka.tutup && <button type="button" className="btn-sm btn-ghost" disabled={sibuk} onClick={() => atur('buka', 'Saweran dibuka lagi')}>Buka lagi</button>}
          </div>
        </div>
      )}

      {buka.serah.length > 0 && (
        <div className="card" style={{ padding: '16px 16px 4px' }}>
          <h3 className="saw-sub">Penyerahan</h3>
          {buka.serah.map(t => (
            <div key={t.id} className="saw-baris">
              <div><b>{t.pindah ? `Sisa dipindahkan ke ${funds.find(f => f.id === t.ke_kas)?.nama || 'kas lain'}` : `Diterima ${t.penerima || '-'}`}</b><span>{fmt(t.nominal)}</span></div>
              {fmtDate(t.tanggal)}
              {t.bukti && <img className="saw-bukti" src={resolveImageUrl(t.bukti, 'thumb')} alt="Foto penyerahan" loading="lazy" />}
            </div>
          ))}
        </div>
      )}

      {ikut.length > 0 && (
        <div className="card" style={{ padding: '16px 16px 4px' }}>
          <h3 className="saw-sub">{pengurus ? `Sumbangan (${ikut.length})` : 'Sumbangan saya'}</h3>
          {ikut.map(i => <Sumbangan key={`${i.id}-${i.keadaan}`} i={i} pengurus={pengurus} sibuk={sibuk} onPeriksa={periksa} />)}
        </div>
      )}

      {tampil && (
        <div className="card" style={KARTU}>
          <h3 className="saw-sub">Yang sudah ikut</h3>
          {buka.nama.length > 0 && <ul className="saw-nama">{buka.nama.map((n, x) => <li key={`${n}-${x}`}>{n}</li>)}</ul>}
          {ket && <p className="saw-ket">{ket}</p>}
        </div>
      )}
    </div>
  );
}
