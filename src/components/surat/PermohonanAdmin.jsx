import { useCallback, useEffect, useMemo, useState } from 'react';
import { fmtDate, getBirthdayValue, todayStr } from '../../utils';
import { idBaru } from '../../lib/lelang';
import useKembaliMenutup from '../../lib/useKembaliMenutup';
import { isTampilDiDirektori, nomorWa } from '../../lib/daftarWarga';
import { semuaDataWarga } from '../../lib/dataWargaRpc';
import { tanpaAplikasi } from '../../lib/wargaTanpaAplikasi';
import { linkKirimWa } from '../../lib/linkBukti';
import { sendPushBroadcast } from '../../lib/pushNotifications';
import { downloadBlob } from '../../lib/laporan/pdfLaporan';
import { susunSurat } from '../../lib/surat/susun';
import { pdfSurat } from '../../lib/surat/pdfSurat';
import { ajukanSurat, bukaSurat, ubahSurat } from '../../lib/surat/suratRpc';
import { cekNilai, isianAwal, isianSurat, jadwalTampil, labelKolom, nilaiCetak, nomorTampil, orangKeluarga, orangWarga, statusSurat } from '../../lib/surat/permohonan';
import { PilihWarga } from '../datawarga/FormKeluarga';
import { Gagal, Kepala, Tunggu } from './Umum';
import FormPermohonan from './FormPermohonan';
import KertasSurat from './KertasSurat';

const KABAR = {
  setujui: 'Permohonan surat Anda disetujui dan sedang diproses.',
  tolak: 'Permohonan surat Anda belum bisa diproses. Buka untuk melihat alasannya.',
  siap: 'Surat Anda sudah selesai dan bisa diambil.',
  perbaikan: 'Ada isian surat yang perlu dibetulkan. Buka untuk melihatnya.',
};
// Gagal mengirim pemberitahuan tidak membatalkan apa pun; statusnya tetap terlihat di aplikasi.
const kabari = (tenant, wargaId, aksi) => { if (wargaId && KABAR[aksi]) sendPushBroadcast({ tenant_id: tenant, target_mode: 'user_ids', user_ids: [wargaId], type: 'surat', title: 'Surat', body: KABAR[aksi], url: '/surat?buka=1' }).catch(() => {}); };

function FormJadwal({ awal, sibuk, tombol, onSimpan, onBatal }) {
  const [f, setF] = useState({ tanggal: '', jam: '', tempat: '', ...awal });
  const isi = (k, label, lain) => <div className="tm-isian"><label htmlFor={`jw-${k}`}>{label}</label><input id={`jw-${k}`} autoComplete="off" value={f[k]} onChange={e => setF(s => ({ ...s, [k]: e.target.value }))} {...lain} /></div>;
  return (
    <>
      <p><b>Kapan dan di mana suratnya diambil?</b> Boleh dikosongkan.</p>
      {isi('tanggal', 'Mulai tanggal', { type: 'date' })}{isi('jam', 'Jam', { maxLength: 40, placeholder: '19.00 sampai 21.00' })}{isi('tempat', 'Tempat', { maxLength: 120, placeholder: 'Rumah Pak RT' })}
      <div className="tm-aksi"><button type="button" className="tm-tombol tepi" onClick={onBatal}>Batal</button><button type="button" className="tm-tombol" disabled={sibuk} onClick={() => onSimpan(f)}>{tombol}</button></div>
    </>
  );
}

export function PeriksaSurat({ tenant, id, wargaList, jadwalLama, setToast, onKembali, onBerubah }) {
  const [d, setD] = useState(null);
  const [nomor, setNomor] = useState('');
  const [mode, setMode] = useState(''); // '' | ubah | tolak | perbaikan | jadwal
  const [salah, setSalah] = useState([]);
  const [wakil, setWakil] = useState(null); // null = ikut pengaturan kop
  const [alasan, setAlasan] = useState('');
  const [galat, setGalat] = useState('');
  const [sibuk, setSibuk] = useState(false);
  const muat = useCallback(async () => { const h = await bukaSurat(tenant, id); setD(h); if (h.ok) setNomor(String(h.berikut || '')); }, [tenant, id]);
  useEffect(() => { Promise.resolve().then(muat); }, [muat]);
  const mundur = () => { if (mode) { setMode(''); setGalat(''); } else if (!sibuk) onKembali(); };
  useKembaliMenutup(mode !== 'ubah', mundur);
  const s = useMemo(() => (!d?.ok ? null : d.surat.status === 'menunggu' && wakil !== null ? { ...d.surat, kop: { ...d.surat.kop, atas_nama: wakil } } : d.surat), [d, wakil]);
  const nilai = useMemo(() => s && nilaiCetak(s.template, s.kop, s.nilai, { nomor: s.nomor || (s.status === 'menunggu' ? Number(nomor) : null), tanggal: s.tanggal || todayStr() }), [s, nomor]);
  if (!d) return <Tunggu />;
  if (!s) return <><Kepala judul="Surat" onKembali={onKembali} /><Gagal pesan={d.pesan} onUlang={() => { setD(null); muat(); }} /></>;

  const jalankan = async (aksi, data, pesan) => {
    setSibuk(true); setGalat('');
    const h = await ubahSurat(tenant, s, aksi, data);
    if (h.ok) {
      setToast(pesan, 'success'); kabari(tenant, s.warga_id, aksi); setMode(''); setAlasan('');
      await Promise.all([muat(), onBerubah()]); window.scrollTo(0, 0);
    } else { setGalat(h.pesan); if (h.alasan === 'berubah') await muat(); }
    setSibuk(false);
  };
  if (mode === 'ubah') return <FormPermohonan judul={`Perbaiki isian ${s.nama}`} ket="Yang belum diketahui boleh dikosongkan." template={s.template} kop={s.kop} awal={s.nilai} wajib={false} tombol="Simpan perbaikan" onBatal={() => setMode('')}
    onKirim={async baru => { const h = await ubahSurat(tenant, s, 'isian', { nilai: baru }); if (!h.ok) return h.pesan; await Promise.all([muat(), onBerubah()]); setMode(''); setToast('Perbaikan tersimpan', 'success'); return ''; }} />;

  const st = statusSurat(s, true), jadwal = jadwalTampil(s.jadwal), kurang = s.status === 'menunggu' && cekNilai(s.template, s.nilai);
  const w = wargaList.find(x => x.id === s.warga_id), wa = w && nomorWa(w), bisaBetulkan = w && !tanpaAplikasi(w);
  const unduh = () => downloadBlob(pdfSurat(susunSurat({ template: s.template, kop: s.kop, nilai })), `surat-${nomorTampil(s)}-${s.nama.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.pdf`);
  const cetak = <button type="button" className="dw-btn main" onClick={unduh}>Unduh PDF untuk dicetak</button>;
  return (
    <>
      <Kepala judul={s.jenis} ket={`${s.nama}, diajukan ${fmtDate(s.dibuat_at)}${s.dibuat_oleh !== s.nama ? ` oleh ${s.dibuat_oleh}` : ''}`} onKembali={mundur} />
      <section className="dw-panel tm-form">
        <div className="sr-blok"><span className={`dw-tag ${st.kelas}`}>{st.label}</span>{s.nomor && <b>Nomor {nomorTampil(s)}</b>}</div>
        {s.alasan && <p>Alasan: {s.alasan}</p>}
        {s.diputus_oleh && <p>Diperiksa {s.diputus_oleh}, {fmtDate(s.diputus_at)}.</p>}
        {jadwal && <p>Jadwal ambil: {jadwal}.</p>}
        {s.perbaikan && <p className="dw-info">Diminta dibetulkan: {labelKolom(s.template, s.perbaikan.kolom).join(', ')}. {s.perbaikan.catatan}</p>}
        {kurang && <p className="dw-info">{kurang} Di surat akan tercetak titik-titik.</p>}
        {mode === 'tolak' ? (
          <>
            <div className="tm-isian"><label htmlFor="sr-alasan">Alasan ditolak <small>(dibaca pemohon)</small></label><textarea id="sr-alasan" autoFocus rows={2} maxLength={300} value={alasan} onChange={e => setAlasan(e.target.value)} /></div>
            <div className="tm-aksi"><button type="button" className="tm-tombol tepi" onClick={mundur}>Batal</button><button type="button" className="tm-tombol" disabled={sibuk || alasan.trim().length < 3} onClick={() => jalankan('tolak', { alasan }, 'Permohonan ditolak')}>Tolak permohonan</button></div>
          </>
        ) : mode === 'jadwal' ? (
          <FormJadwal awal={s.jadwal || jadwalLama} sibuk={sibuk} tombol={s.status === 'siap' ? 'Simpan jadwal' : 'Bisa diambil'} onBatal={mundur} onSimpan={f => jalankan(s.status === 'siap' ? 'jadwal' : 'siap', f, s.status === 'siap' ? 'Jadwal tersimpan' : 'Ditandai bisa diambil')} />
        ) : mode === 'perbaikan' ? (
          <>
            <fieldset className="sr-salah"><legend>Isian mana yang salah?</legend>{isianSurat(s.template).map(k => <label key={k.id} className="sr-cek"><input type="checkbox" checked={salah.includes(k.id)} onChange={e => setSalah(x => (e.target.checked ? [...x, k.id] : x.filter(i => i !== k.id)))} /><span>{k.label}<small>{s.nilai[k.id] || 'Kosong'}</small></span></label>)}</fieldset>
            <div className="tm-isian"><label htmlFor="sr-catatan">Catatan <small>(boleh kosong)</small></label><textarea id="sr-catatan" rows={2} maxLength={300} placeholder="Contoh: NIK tidak sama dengan KTP" value={alasan} onChange={e => setAlasan(e.target.value)} /></div>
            <div className="tm-aksi"><button type="button" className="tm-tombol tepi" onClick={mundur}>Batal</button><button type="button" className="tm-tombol" disabled={sibuk || !salah.length} onClick={() => jalankan('perbaikan', { kolom: salah, catatan: alasan }, 'Pemohon diminta membetulkan')}>Kirim ke pemohon</button></div>
          </>
        ) : s.status === 'menunggu' ? (
          <>
            {s.kop.wakil_nama?.trim() && <div className="tm-isian"><label htmlFor="sr-ttd">Yang tanda tangan</label><select id="sr-ttd" value={s.kop.atas_nama ? 'wakil' : 'ketua'} onChange={e => setWakil(e.target.value === 'wakil')}><option value="ketua">{s.kop.ketua_rt || 'Ketua RT'}, Ketua RT</option><option value="wakil">{s.kop.wakil_nama}, a.n. Ketua RT</option></select></div>}
            <div className="sr-setuju"><div className="tm-isian"><label htmlFor="sr-nomor">Nomor surat</label><input id="sr-nomor" inputMode="numeric" maxLength={5} value={nomor} onChange={e => { setGalat(''); setNomor(e.target.value.replace(/\D/g, '')); }} /></div>
              <button type="button" className="dw-btn main" disabled={sibuk || !Number(nomor)} onClick={() => jalankan('setujui', { nomor: Number(nomor), versi_setelan: d.versi_setelan, atas_nama: s.kop.atas_nama === true }, 'Surat disetujui')}>Setujui</button></div>
            {bisaBetulkan && <button type="button" className="dw-btn ghost" disabled={sibuk} onClick={() => { setSalah(s.perbaikan?.kolom || []); setAlasan(s.perbaikan?.catatan || ''); setMode('perbaikan'); }}>Minta pemohon membetulkan</button>}
            <div className="dt-dua"><button type="button" className="dw-btn ghost" disabled={sibuk} onClick={() => setMode('ubah')}>Perbaiki sendiri</button><button type="button" className="dw-btn no" disabled={sibuk} onClick={() => setMode('tolak')}>Tolak</button></div>
          </>
        ) : s.status === 'disetujui' ? (
          <>
            {cetak}<p>Cetak, lalu minta tanda tangan dan stempel. Setelah itu tandai di bawah supaya pemohon tahu.</p>
            <button type="button" className="dw-btn ok" disabled={sibuk} onClick={() => setMode('jadwal')}>Tandai bisa diambil</button>
            <button type="button" className="dt-tautan buang" disabled={sibuk} onClick={() => setMode('tolak')}>Batalkan surat ini</button>
          </>
        ) : s.status === 'siap' ? (
          <>
            {cetak}
            {wa && <a className="dw-btn ok" href={linkKirimWa(wa, `Bapak/Ibu ${s.nama}, surat Anda sudah selesai dan bisa diambil${jadwal ? `: ${jadwal}` : ''}.`)} target="_blank" rel="noopener noreferrer">Kabari lewat WA</a>}
            <button type="button" className="dw-btn ghost" disabled={sibuk} onClick={() => setMode('jadwal')}>{jadwal ? 'Ubah jadwal ambil' : 'Isi jadwal ambil'}</button>
            <button type="button" className="dt-tautan" disabled={sibuk} onClick={() => jalankan('belum_siap', {}, 'Kembali ke sedang diproses')}>Belum selesai, kembalikan ke proses</button>
          </>
        ) : null}
        {galat && <p className="tm-galat" role="alert">{galat}</p>}
      </section>
      <KertasSurat template={s.template} kop={s.kop} nilai={nilai} tandai={s.status === 'menunggu'} />
    </>
  );
}

// Admin membuatkan surat, misalnya untuk warga yang tidak memakai aplikasi.
export function BuatkanSurat({ tenant, daftar, kop, wargaList, onKembali, onJadi }) {
  const [t, setT] = useState(null);
  const [o, setO] = useState(null);
  const [orang, setOrang] = useState(null);
  const [id] = useState(idBaru);
  useEffect(() => {
    let hidup = true;
    semuaDataWarga(tenant).then(h => {
      if (!hidup) return;
      const keluarga = h.ok ? h.keluarga : [], sudah = new Set(keluarga.flatMap(k => k.anggota));
      setOrang([...keluarga.flatMap(orangKeluarga), ...wargaList.filter(w => isTampilDiDirektori(w) && !sudah.has(w.id)).map(w => orangWarga(w, getBirthdayValue(w)))].sort((a, b) => a.nama.localeCompare(b.nama)));
    });
    return () => { hidup = false; };
  }, [tenant, wargaList]);
  const mundur = () => { if (t) setT(null); else onKembali(); };
  useKembaliMenutup(!(t && o), mundur);
  if (!t) return <><Kepala judul="Buat Surat" ket="Pilih jenis suratnya." onKembali={mundur} /><div className="sr-pilih">{daftar.map(x => <button key={x.id} type="button" onClick={() => setT(x)}><b>{x.nama}</b></button>)}</div></>;
  if (!o) return (
    <><Kepala judul="Untuk siapa?" ket={t.nama} onKembali={mundur} />
      {orang ? <section className="dw-panel"><PilihWarga daftar={orang} placeholder="Cari nama warga" onPilih={setO} /><button type="button" className="tm-tambah" style={{ width: '100%', marginTop: 12 }} onClick={() => setO({ nama: '', warga_id: null, isi: {} })}>Tidak ada di daftar, isi sendiri</button></section> : <Tunggu />}</>
  );
  return <FormPermohonan judul={t.nama} ket="Yang belum diketahui boleh dikosongkan." template={t} kop={kop} awal={isianAwal(t, o)} wajib={false} tombol="Simpan" onBatal={() => setO(null)}
    onKirim={async nilai => { const h = await ajukanSurat(tenant, { id, jenis: t.id, warga: o.warga_id, nilai }); if (!h.ok) return h.pesan; await onJadi(id); return ''; }} />;
}

const KELOMPOK = [['menunggu', 'Menunggu', ['menunggu']], ['proses', 'Diproses', ['disetujui']], ['selesai', 'Selesai', ['siap', 'ditolak', 'batal']]];
export default function DaftarPermohonan({ permohonan, tab, setTab, onBuka }) {
  const jumlah = st => permohonan.filter(p => st.includes(p.status)).length;
  const isi = permohonan.filter(p => KELOMPOK.find(k => k[0] === tab)[2].includes(p.status));
  return (
    <>
      <div className="dt-tab" role="group" aria-label="Status permohonan">{KELOMPOK.map(([k, l, st]) => <button key={k} type="button" aria-pressed={tab === k} onClick={() => setTab(k)}>{l}{k !== 'selesai' && jumlah(st) > 0 && ` ${jumlah(st)}`}</button>)}</div>
      {isi.length ? <ul className="dw-list">{isi.map(p => (
        <li key={p.id}><div className="dw-row"><button type="button" className="dw-main" onClick={() => onBuka(p.id)}><span className="dw-name">{p.nama}</span><span className="dw-sub">{p.jenis}{p.nomor ? `, nomor ${nomorTampil(p)}` : ''}</span>{p.keperluan && <span className="dw-sub">{p.keperluan}</span>}<span className="dw-tags"><span className={`dw-tag ${statusSurat(p, true).kelas}`}>{statusSurat(p, true).label}</span><span className="dw-tag">{fmtDate(p.dibuat_at)}</span></span></button><span className="dw-caret" aria-hidden="true">›</span></div></li>
      ))}</ul> : <div className="dw-empty"><strong>{tab === 'menunggu' ? 'Tidak ada yang menunggu' : 'Belum ada surat di sini'}</strong>{tab === 'menunggu' && 'Permohonan warga akan tampil di sini.'}</div>}
    </>
  );
}
