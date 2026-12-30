import { useCallback, useEffect, useState } from 'react';
import useAppStore from '../../store/appStore';
import { fmtDate, getBirthdayValue, todayStr } from '../../utils';
import { idBaru } from '../../lib/lelang';
import useKembaliMenutup from '../../lib/useKembaliMenutup';
import { dataKeluargaSaya } from '../../lib/dataWargaRpc';
import { notifyApprovers } from '../../lib/pushNotifications';
import { ajukanSurat, bukaSurat, suratSaya, ubahSurat } from '../../lib/surat/suratRpc';
import { isianAwal, nilaiCetak, jadwalTampil, labelKolom, nomorTampil, orangKeluarga, orangWarga, statusSurat } from '../../lib/surat/permohonan';
import { segarkanLencana, tandaiDilihat } from '../../lib/surat/lencana';
import { Gagal, Kepala, Tunggu } from './Umum';
import FormPermohonan from './FormPermohonan';
import KertasSurat from './KertasSurat';

const LANGKAH = [['menunggu', 'Diperiksa'], ['disetujui', 'Diproses'], ['siap', 'Bisa diambil']];

function Rincian({ tenant, id, setToast, onKembali, onUbah, onBerubah }) {
  const [d, setD] = useState(null);
  const [sibuk, setSibuk] = useState(false);
  const muat = useCallback(() => bukaSurat(tenant, id).then(setD), [tenant, id]);
  useEffect(() => { muat(); }, [muat]);
  useKembaliMenutup(true, onKembali);
  if (!d) return <Tunggu />;
  if (!d.ok) return <><Kepala judul="Surat" onKembali={onKembali} /><Gagal pesan={d.pesan} onUlang={() => { setD(null); muat(); }} /></>;
  const s = d.surat, st = statusSurat(s), ke = LANGKAH.findIndex(x => x[0] === s.status);
  const batal = async () => {
    if (!window.confirm('Batalkan permohonan surat ini?')) return;
    setSibuk(true);
    const h = await ubahSurat(tenant, s, 'batal');
    setToast(h.ok ? 'Permohonan dibatalkan' : h.pesan, h.ok ? 'success' : 'error');
    setSibuk(false);
    if (h.ok) onBerubah(); else muat();
  };
  return (
    <>
      <Kepala judul={s.jenis} ket={`Diajukan ${fmtDate(s.dibuat_at)}`} onKembali={onKembali} />
      <section className="dw-panel">
        {ke >= 0 && <ol className="sr-langkah">{LANGKAH.map(([k, l], i) => <li key={k} className={i <= ke ? 'sudah' : ''} aria-current={i === ke ? 'step' : undefined}>{l}</li>)}</ol>}
        <p><b>{st.label}.</b> {st.ket}</p>
        {s.perbaikan && <p>Yang perlu dibetulkan: {labelKolom(s.template, s.perbaikan.kolom).join(', ')}.{s.perbaikan.catatan && ` Catatan pengurus: ${s.perbaikan.catatan}`}</p>}
        {s.jadwal && <p><b>Ambil suratnya:</b> {jadwalTampil(s.jadwal)}.</p>}
        {s.alasan && <p>Alasan: {s.alasan}</p>}
        {s.nomor && <p>Nomor surat {nomorTampil(s)}{s.diputus_at && `, disetujui ${fmtDate(s.diputus_at)}`}.</p>}
      </section>
      {s.status === 'menunggu' && <div className="dt-dua"><button type="button" className={`dw-btn ${s.perbaikan ? 'main' : 'ghost'}`} disabled={sibuk} onClick={() => onUbah(s)}>{s.perbaikan ? 'Betulkan' : 'Perbaiki isian'}</button><button type="button" className="dw-btn no" disabled={sibuk} onClick={batal}>Batalkan</button></div>}
      <KertasSurat template={s.template} kop={s.kop} nilai={nilaiCetak(s.template, s.kop, s.nilai, { nomor: s.nomor, tanggal: s.tanggal || todayStr() })} />
    </>
  );
}

export default function SuratWarga({ tenant, wargaList, setToast, onPeriksa }) {
  const [d, setD] = useState(null);
  const [layar, setLayar] = useState({ nama: 'daftar' }); // daftar | siapa | isi | rinci | ubah
  const muat = useCallback(async () => {
    // Data keluarga hanya untuk mengisi otomatis; bila belum dipakai, warga mengetik sendiri.
    const [h, k] = await Promise.all([suratSaya(tenant), dataKeluargaSaya(tenant)]);
    if (h.ok) tandaiDilihat(tenant, h.permohonan);
    segarkanLencana();
    setD({ ...h, orang: k.ok && k.keluarga ? orangKeluarga(k.keluarga) : [] });
  }, [tenant]);
  useEffect(() => { Promise.resolve().then(muat); }, [muat]);
  const ke = (nama, lain = {}) => { setLayar({ nama, ...lain }); window.scrollTo(0, 0); };
  const daftar = () => ke('daftar');
  useKembaliMenutup(layar.nama === 'siapa', daftar);
  if (!d) return <Tunggu />;
  if (!d.ok) return <Gagal pesan={d.pesan} onUlang={() => { setD(null); muat(); }} />;
  if (!d.aktif && !d.permohonan.length && !d.petugas) return <div className="dw-empty"><strong>Layanan surat belum dibuka</strong>Hubungi admin RT Anda untuk meminta surat.</div>;

  const isi = (t, o) => ke('isi', { t, o, id: idBaru() });
  const pilih = t => {
    if (d.orang.length > 1) return ke('siapa', { t });
    const w = wargaList.find(x => x.id === d.warga_id) || useAppStore.getState().wargaList.find(x => x.id === d.warga_id);
    return isi(t, d.orang[0] || orangWarga(w || { id: d.warga_id, nama: '' }, w ? getBirthdayValue(w) : ''));
  };
  if (layar.nama === 'siapa') return (
    <><Kepala judul="Surat untuk siapa?" ket={layar.t.nama} onKembali={daftar} />
      <div className="sr-pilih">{d.orang.map(o => <button key={o.id} type="button" onClick={() => isi(layar.t, o)}><b>{o.nama}</b></button>)}<button type="button" onClick={() => isi(layar.t, { nama: '', isi: {} })}><b>Orang lain</b>Isi datanya sendiri</button></div></>
  );
  if (layar.nama === 'isi') return <FormPermohonan key={layar.id} judul={layar.t.nama} ket="Lengkapi isiannya, lalu lihat hasil suratnya." template={layar.t} kop={d.kop} awal={isianAwal(layar.t, layar.o, d.permohonan)} onBatal={daftar}
    onKirim={async nilai => {
      const h = await ajukanSurat(tenant, { id: layar.id, jenis: layar.t.id, warga: d.warga_id, nilai });
      if (!h.ok) return h.pesan;
      // Tanpa nama dan jenis surat, karena notifikasi bisa tampil di layar HP yang terkunci.
      notifyApprovers({ tenantId: tenant, roles: ['admin'], title: 'Permohonan surat baru', body: 'Ada warga yang mengajukan surat. Buka untuk memeriksa.', url: '/surat?buka=1', type: 'surat' });
      await muat(); setToast('Permohonan terkirim', 'success'); daftar();
      return '';
    }} />;
  if (layar.nama === 'ubah') return <FormPermohonan judul={layar.s.jenis} ket="Perbaiki isiannya, lalu lihat hasil suratnya." template={layar.s.template} kop={layar.s.kop} awal={layar.s.nilai} tombol="Simpan perbaikan" hanya={layar.s.perbaikan?.kolom} catatan={layar.s.perbaikan?.catatan} onBatal={() => ke('rinci', { id: layar.s.id })}
    onKirim={async nilai => { const h = await ubahSurat(tenant, layar.s, 'isian', { nilai }); if (!h.ok) return h.pesan; if (layar.s.perbaikan) notifyApprovers({ tenantId: tenant, roles: ['admin'], title: 'Isian surat sudah dibetulkan', body: 'Pemohon sudah membetulkan isiannya. Buka untuk memeriksa.', url: '/surat?buka=1', type: 'surat' }); await muat(); setToast('Perbaikan tersimpan', 'success'); ke('rinci', { id: layar.s.id }); return ''; }} />;
  if (layar.nama === 'rinci') return <Rincian tenant={tenant} id={layar.id} setToast={setToast} onKembali={daftar} onUbah={s => ke('ubah', { s })} onBerubah={async () => { await muat(); daftar(); }} />;
  return (
    <>
      <Kepala judul="Surat" ket="Ajukan dari sini, ambil suratnya setelah selesai." />
      {d.petugas && onPeriksa && <section className="dw-panel"><p>Anda ditunjuk sebagai sekretaris surat.</p><button type="button" className="dw-btn main" style={{ width: '100%', marginTop: 12 }} onClick={onPeriksa}>Urus surat warga</button></section>}
      {d.permohonan.length > 0 && <><h2 className="dw-sec">Surat saya</h2><ul className="dw-list">{d.permohonan.map(p => (
        <li key={p.id}><div className="dw-row"><button type="button" className="dw-main" onClick={() => ke('rinci', { id: p.id })}><span className="dw-name">{p.jenis}</span><span className="dw-sub">{[p.nama, fmtDate(p.dibuat_at)].filter(Boolean).join(', ')}</span>{p.status === 'siap' && p.jadwal && <span className="dw-sub">Ambil: {jadwalTampil(p.jadwal)}</span>}<span className="dw-tags"><span className={`dw-tag ${statusSurat(p).kelas}`}>{statusSurat(p).label}</span></span></button><span className="dw-caret" aria-hidden="true">›</span></div></li>
      ))}</ul></>}
      {d.daftar.length > 0 ? <><h2 className="dw-sec">Ajukan surat</h2><div className="sr-pilih">{d.daftar.map(t => <button key={t.id} type="button" onClick={() => pilih(t)}><b>{t.nama}</b></button>)}</div></>
        : <p className="dw-info">{d.aktif ? 'Belum ada jenis surat yang bisa diajukan.' : 'Admin sedang menutup permohonan surat baru.'}</p>}
    </>
  );
}
