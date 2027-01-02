import { useCallback, useEffect, useMemo, useState } from 'react';
import useAppStore from '../../store/appStore';
import { todayStr } from '../../utils';
import useKembaliMenutup from '../../lib/useKembaliMenutup';
import { kopAwal, kopDariFoto, kopTerisi, nilaiContoh, templateKosong } from '../../lib/surat/template';
import { dariSiapPakai, SIAP_PAKAI } from '../../lib/surat/siapPakai';
import { bacaDraf, buangDraf, gantiTemplate, tulisDraf } from '../../lib/surat/drafSurat';
import { infoAi } from '../../lib/surat/suratAi';
import { aturSurat, semuaSurat } from '../../lib/surat/suratRpc';
import { susunSurat } from '../../lib/surat/susun';
import { pdfSurat } from '../../lib/surat/pdfSurat';
import { downloadBlob } from '../../lib/laporan/pdfLaporan';
import EditorTemplate from './EditorTemplate';
import FormKop from './FormKop';
import KirimFoto from './KirimFoto';
import BukuSurat from './BukuSurat';
import Sekretaris from './Sekretaris';
import { segarkanLencana } from '../../lib/surat/lencana';
import KertasSurat from './KertasSurat';
import { BuatkanSurat, PeriksaSurat } from './PermohonanAdmin';
import DaftarPermohonan from './DaftarPermohonan';
import { KepalaDaftar } from '../HalamanDaftar';
import KembaliTutup from '../KembaliTutup';
import { Gagal, Kepala, Tunggu } from './Umum';

function Lihat({ template, kop, onKembali }) {
  useKembaliMenutup(true, onKembali);
  const nilai = useMemo(() => nilaiContoh(template, kop, todayStr()), [template, kop]);
  const unduh = () => downloadBlob(pdfSurat(susunSurat({ template, kop, nilai })), `contoh-${template.nama.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.pdf`);
  return (
    <>
      <header className="dw-head"><div><button type="button" className="dw-link" onClick={onKembali}>‹ Kembali</button><h1>{template.nama}</h1><p>Data karangan. Yang berwarna kuning diisi aplikasi.</p></div></header>
      <KertasSurat template={template} kop={kop} nilai={nilai} tandai />
      <button type="button" className="dw-btn ghost" onClick={unduh}>Unduh contoh PDF</button>
    </>
  );
}

function Tambah({ tenant, dipakai, onPilih, onFoto, onKembali }) {
  const [ai, setAi] = useState(null);
  useEffect(() => { let hidup = true; infoAi(tenant).then(h => { if (hidup) setAi(h); }); return () => { hidup = false; }; }, [tenant]);
  useKembaliMenutup(true, onKembali);
  return (
    <>
      <header className="dw-head"><div><button type="button" className="dw-link" onClick={onKembali}>‹ Kembali</button><h1>Tambah jenis surat</h1><p>Semuanya bisa diubah sesuai format RT Anda.</p></div></header>
      <h2 className="dw-sec">Template siap pakai</h2>
      <div className="sr-pilih">{SIAP_PAKAI.map(s => <button key={s.asal} type="button" onClick={() => onPilih(dariSiapPakai(s.asal))}><b>{s.nama}</b>{s.ket}{dipakai.includes(s.asal) ? '. Sudah ada di daftar Anda.' : ''}</button>)}</div>
      <h2 className="dw-sec">Pakai format sendiri</h2>
      <div className="sr-pilih">
        {ai?.siap && <button type="button" disabled={!ai.sisa} onClick={onFoto}><b>Kirim foto surat</b>{ai.jatah === 0 ? `Jatah ${ai.awal} foto untuk komunitas ini sudah terpakai. Pakai pilihan lain di bawah.` : !ai.sisa ? 'Terlalu banyak percobaan hari ini. Coba lagi besok.' : `Foto format surat yang masih kosong, lalu ditulis ulang jadi template.${ai.jatah == null ? '' : ` Sisa ${ai.jatah} dari ${ai.awal} foto.`}`}</button>}
        <button type="button" onClick={() => onPilih(templateKosong())}><b>Mulai dari kosong</b>Ketik sendiri judul, kalimat, dan isiannya.</button>
      </div>
    </>
  );
}

// Dipakai admin, dan sekretaris (`onSuratSaya` terisi): sekretaris tidak melihat pengaturan kop dan jenis surat.
export default function SuratAdmin({ tenant, settings, wargaList, setToast, onSuratSaya }) {
  const [d, setD] = useState(null);
  const [layar, setLayar] = useState({ nama: 'daftar' }); // daftar | kop | tambah | foto | ubah | lihat | periksa | buatkan | buku | sekretaris
  const [bagian, setBagian] = useState('');
  const [tab, setTab] = useState('menunggu');
  const muat = useCallback(async () => {
    const h = await semuaSurat(tenant);
    if (useAppStore.getState().activeCommunityId !== tenant) return;
    setD(h.ok && !h.ada ? { ...h, aktif: true, ...bacaDraf(tenant) } : h);
    segarkanLencana();
  }, [tenant]);
  useEffect(() => { Promise.resolve().then(muat); }, [muat]);
  const ke = (nama, lain = {}) => { setLayar({ nama, ...lain }); window.scrollTo(0, 0); };
  if (!d) return <Tunggu />;
  if (!d.ok) return <Gagal pesan={d.pesan} onUlang={() => { setD(null); muat(); }} />;
  if (onSuratSaya && !d.ada) return <Gagal pesan="Surat belum diatur admin." onUlang={muat} />;
  const siap = d.ada, kop = d.kop || kopAwal(settings), daftar = () => ke('daftar');
  // Sebelum kop pertama kali disimpan, perubahan template ditahan di HP ini. Mengembalikan pesan salah, '' bila tersimpan.
  const simpan = async ubah => {
    const baru = { aktif: d.aktif, kop, daftar: d.daftar, ...ubah };
    if (!siap && !ubah.kop) { if (!tulisDraf(tenant, { kop: d.kop, daftar: baru.daftar })) return 'Belum tersimpan. Coba lagi.'; setD({ ...d, daftar: baru.daftar }); return ''; }
    const h = await aturSurat(tenant, baru, siap ? d.versi : null);
    if (!h.ok) { if (h.alasan === 'berubah') { await muat(); daftar(); setToast('Pengaturan surat baru saja diubah dari HP lain. Ulangi perubahannya.', 'error'); } return h.pesan; }
    if (!siap) buangDraf(tenant);
    // Menu warga mengikuti pengaturan komunitas.
    if (!siap || baru.aktif !== d.aktif) useAppStore.getState().refreshCommunityFromCloud(tenant).catch(() => {});
    await muat();
    return '';
  };

  // Jam dan tempat biasanya sama terus, jadi diusulkan dari surat terakhir.
  const terakhir = d.permohonan.find(p => p.jadwal)?.jadwal, jadwalLama = terakhir && { jam: terakhir.jam || '', tempat: terakhir.tempat || '' };
  if (layar.nama === 'periksa') return <PeriksaSurat key={layar.id} tenant={tenant} id={layar.id} wargaList={wargaList} jadwalLama={jadwalLama} setToast={setToast} onKembali={layar.dari === 'buku' ? () => ke('buku') : daftar} onBerubah={muat} />;
  if (layar.nama === 'buku') return <BukuSurat tenant={tenant} onKembali={daftar} onBuka={id => ke('periksa', { id, dari: 'buku' })} />;
  if (layar.nama === 'sekretaris') return <Sekretaris tenant={tenant} petugas={d.petugas || []} wargaList={wargaList} setToast={setToast} onSimpan={muat} onKembali={daftar} />;
  if (layar.nama === 'buatkan') return <BuatkanSurat tenant={tenant} daftar={d.daftar} kop={kop} wargaList={wargaList} onKembali={daftar} onJadi={async id => { await muat(); setToast('Surat tersimpan, tinggal disetujui', 'success'); ke('periksa', { id }); }} />;
  if (layar.nama === 'kop') return <FormKop awal={{ ...kop, nomor: { ...kop.nomor, awal: d.berikut || kop.nomor.awal } }} onBatal={daftar} onSimpan={async k => { const g = await simpan({ kop: k }); if (!g) { setToast(siap ? 'Kop surat tersimpan' : 'Layanan surat siap dipakai warga', 'success'); daftar(); } return g; }} />;
  if (layar.nama === 'tambah') return <Tambah tenant={tenant} onFoto={() => ke('foto')} dipakai={d.daftar.map(t => t.asal)} onKembali={daftar} onPilih={t => ke('ubah', { t, baru: true })} />;
  if (layar.nama === 'foto') return <KirimFoto tenant={tenant} onKembali={() => ke('tambah')} onJadi={h => {
    // Komunitas yang belum punya kop dibantu mengisinya dari foto; tetap diperiksa admin sebelum disimpan.
    if (!siap && !d.kop) { const baru = kopDariFoto(kop, h.kop); tulisDraf(tenant, { kop: baru, daftar: d.daftar }); setD({ ...d, kop: baru }); }
    ke('ubah', { t: h.template, baru: true, foto: h.foto });
  }} />;
  if (layar.nama === 'lihat') return <Lihat template={layar.t} kop={kop} onKembali={daftar} />;
  if (layar.nama === 'ubah') {
    const simpanT = async t => {
      // Surat baru bernama sama dengan yang sudah ada: tanpa ini warga melihat dua pilihan kembar.
      const kembar = layar.baru ? d.daftar.filter(x => x.aktif && x.nama.trim().toLowerCase() === t.nama.trim().toLowerCase()) : [];
      const matikan = kembar.length > 0 && window.confirm(`Sudah ada "${t.nama}". Matikan yang lama supaya warga hanya melihat yang baru?`);
      const lama = matikan ? d.daftar.map(x => (kembar.includes(x) ? { ...x, aktif: false } : x)) : d.daftar;
      const g = await simpan({ daftar: gantiTemplate(lama, t) }); if (!g) { setToast(`${t.nama} tersimpan`, 'success'); daftar(); } return g; };
    const hapus = async t => {
      if (!window.confirm(`Hapus jenis surat "${t.nama}"? Template ini tidak bisa dikembalikan. Surat yang sudah dibuat tetap ada.`)) return;
      const g = await simpan({ daftar: d.daftar.filter(x => x.id !== t.id) });
      setToast(g || 'Jenis surat dihapus', g ? 'error' : 'success');
      if (!g) daftar();
    };
    return <EditorTemplate key={layar.t.id} awal={layar.t} baru={layar.baru} foto={layar.foto} kop={kop} onSimpan={simpanT} onBatal={daftar} onHapus={hapus} />;
  }
  const cepat = async ubah => { const g = await simpan(ubah); if (g) setToast(g, 'error'); };
  const buka = onSuratSaya ? 'permohonan' : siap ? bagian || 'permohonan' : 'atur';
  const tutupAtur = () => { setBagian(''); window.scrollTo(0, 0); };
  return (
    <>
      {onSuratSaya ? <Kepala judul="Surat" ket="Permohonan surat dari warga." onKembali={onSuratSaya} />
        : !siap ? <Kepala judul="Surat" ket="Siapkan sekali, lalu warga bisa mengajukan surat dari HP." />
          : buka === 'atur' ? <><KembaliTutup onTutup={tutupAtur} /><Kepala judul="Pengaturan surat" onKembali={tutupAtur} /></>
            : <KepalaDaftar judul="Surat" atur="Pengaturan" onAtur={() => { setBagian('atur'); window.scrollTo(0, 0); }} />}
      {buka === 'permohonan' && (
        <>
          {!d.aktif && <p className="dw-info">Permohonan dari warga sedang ditutup.{!onSuratSaya && ' Bukanya di Pengaturan.'}</p>}
          <DaftarPermohonan permohonan={d.permohonan} tab={tab} setTab={setTab} onBuka={id => ke('periksa', { id })} onBuat={() => ke('buatkan')} onBuku={() => ke('buku')} />
        </>
      )}
      {buka === 'atur' && (
        <>
          <section className="dw-panel">
            <div className="dw-panel-head"><h2>Kop dan nomor surat</h2>{siap && <button type="button" className="dw-link" onClick={() => ke('kop')}>Ubah</button>}</div>
            {siap ? <p>RT {kop.rt}{kop.rw && ` RW ${kop.rw}`}, {kop.kelurahan}, {kop.kecamatan}, {kop.kota}. Nomor surat berikutnya {String(d.berikut || kop.nomor.awal).padStart(3, '0')}.</p>
              : <><p>{kopTerisi(d.kop) ? 'Periksa sekali lagi, lalu simpan.' : 'Isi dulu RT, kelurahan, dan nama ketua. Cukup sekali untuk semua surat.'} Setelah disimpan, warga langsung bisa mengajukan.</p><button type="button" className="dw-btn main" style={{ width: '100%', marginTop: 12 }} onClick={() => ke('kop')}>{kopTerisi(d.kop) ? 'Periksa kop surat' : 'Isi kop surat'}</button></>}
          </section>
          {siap && <section className="dw-panel"><label className="sr-cek"><input type="checkbox" checked={d.aktif} onChange={e => cepat({ aktif: e.target.checked })} /><span>Terima permohonan dari warga</span></label></section>}
          {siap && <section className="dw-panel"><div className="dw-panel-head"><h2>Sekretaris surat</h2><button type="button" className="dw-link" onClick={() => ke('sekretaris')}>{d.petugas?.length ? 'Ubah' : 'Tunjuk'}</button></div><p>{d.petugas?.length ? `${d.petugas.map(id => wargaList.find(w => w.id === id)?.nama || 'Warga yang sudah dihapus').join(', ')} bisa memeriksa dan menyetujui surat.` : 'Belum ada. Hanya admin yang bisa memeriksa dan menyetujui surat.'}</p></section>}
          <h2 className="dw-sec">Jenis surat</h2>
          {d.daftar.length ? (
            <ul className="dw-list">{d.daftar.map(t => (
              <li key={t.id}>
                <div className="dw-row"><span className="dw-main"><span className="dw-name">{t.nama}</span><span className="dw-tags"><span className={`dw-tag${t.aktif && siap && d.aktif ? ' tm-ok' : ''}`}>{!t.aktif ? 'Dimatikan' : !siap ? 'Menunggu kop surat' : d.aktif ? 'Bisa diminta warga' : 'Permohonan ditutup'}</span></span></span>
                  <label className="sr-cek"><input type="checkbox" checked={t.aktif} onChange={e => cepat({ daftar: gantiTemplate(d.daftar, { ...t, aktif: e.target.checked }) })} /><span>Aktif</span></label></div>
                <div className="dw-row-actions"><button type="button" className="dw-btn ghost" onClick={() => ke('lihat', { t })}>Lihat contoh</button><button type="button" className="dw-btn ghost" onClick={() => ke('ubah', { t })}>Ubah</button></div>
              </li>
            ))}</ul>
          ) : <div className="dw-empty"><strong>Tidak ada jenis surat</strong>Pilih template siap pakai, lalu sesuaikan dengan format RT Anda.</div>}
          <button type="button" className="dw-btn main" onClick={() => ke('tambah')}>+ Tambah jenis surat</button>
        </>
      )}
    </>
  );
}
