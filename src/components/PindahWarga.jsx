// Pindahan warga dari buku/Excel: tempel banyak nama tanpa Username, lalu "Lunas sampai bulan apa?".
// Tidak ada transaksi dan saldo tidak disentuh: yang disimpan hanya data warga dan bulan mulai ditagih.
import { useRef, useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import useAppStore from '../store/appStore';
import { BATAS_NAMA, kunciNama, namaMirip } from '../lib/namaPeserta';
import { passwordAcak, usernameOtomatis } from '../lib/wargaTanpaAplikasi';
import { BATAS_MUNDUR, geser, isianTersimpan, kunciLepas, mulaiKomunitas, pecahTempel, rencanaLunas, rentang, totalTunggak, wargaDitagih } from '../lib/lunasSampai';
import { isIuranAktif } from '../lib/fiturKomunitas';
import { fmt, fmtMonth, todayStr, uid } from '../utils';
import HalamanForm, { Kolom, Salah } from './HalamanForm';
import { KotakCari } from './DaftarWargaParts';
import '../pages/DaftarWarga.css';
import './FormWarga.css';

const siapIuran = settings => isIuranAktif(settings) && (settings?.jenis_iuran || []).some(j => !j?.arisan_id && Number(j?.nominal_default) > 0);

// data: baris dari file Excel tanpa Username ({ nama, no_hp, alamat, tanggal_lahir, dawis, lunas }).
// tanyaLunas: sesudah tersimpan langsung lanjut ke "Lunas sampai". hanyaBaru: yang ditanya hanya nama yang baru ditempel.
export function TempelWargaSheet({ data = [], tanyaLunas = false, hanyaBaru = false, onDone }) {
  const { settings, wargaList, importWarga, setModal, closeModal, setToast } = useAppStore(useShallow(s => ({
    settings: s.settings, wargaList: s.wargaList, importWarga: s.importWarga, setModal: s.setModal, closeModal: s.closeModal, setToast: s.setToast,
  })));
  const [teks, setTeks] = useState(() => (data.some(d => d.lunas)
    ? ['Nama\tLunas sampai', ...data.map(d => `${d.nama}\t${d.lunas || ''}`)] : data.map(d => d.nama)).join('\n'));
  const [jawab, setJawab] = useState({}); // kunci nama -> id orang yang sama | 'baru'
  const [sibuk, setSibuk] = useState('');
  const [error, setError] = useState('');
  const akun = useRef(new Map()); // id dan username tetap, jadi menekan Simpan lagi tidak membuat nama dobel
  const rinci = new Map(data.map(d => [kunciNama(d.nama), d]));

  const { nama, dobel, lunas, takTerbaca } = pecahTempel(teks);
  const anggota = (wargaList || []).filter(w => w && w.aktif !== false && w.status !== 'pending_join' && !w.is_sub_account);
  const baris = nama.map(n => {
    const k = kunciNama(n);
    return { n, k, kandidat: namaMirip(n, sibuk ? [] : anggota).slice(0, 4), jawab: jawab[k] || '' };
  });
  const ditanya = baris.filter(b => b.kandidat.length && !(b.kandidat.some(w => w.id === b.jawab) || b.jawab === 'baru'));
  const baruSemua = baris.filter(b => !b.jawab || b.jawab === 'baru');
  const terlalu = nama.length > BATAS_NAMA;
  const adaBulan = lunas.size > 0 || takTerbaca.size > 0;
  const bisaLunas = siapIuran(settings);
  const lanjutLunas = bisaLunas && (tanyaLunas || adaBulan);
  const tertahan = !!sibuk || !nama.length || ditanya.length > 0 || terlalu;

  const simpan = async () => {
    if (tertahan) return;
    setError('');
    setSibuk('Menyimpan…');
    // Satu nomor HP hanya untuk satu orang. Yang sama (misalnya suami istri) dikosongkan, orangnya tetap masuk.
    const rapi = useAppStore.getState().normalizeUsername;
    const hpDipakai = new Set((wargaList || []).flatMap(w => [rapi(w?.hp), rapi(w?.hp2)]).filter(Boolean));
    let hpKosong = 0;
    const baru = baruSemua.map(b => {
      if (!akun.current.has(b.k)) akun.current.set(b.k, { id_impor: uid(), username: usernameOtomatis(b.n), password: passwordAcak() });
      const d = rinci.get(b.k) || {};
      let hp = rapi(d.no_hp);
      if (hp && hpDipakai.has(hp)) { hp = ''; hpKosong += 1; }
      if (hp) hpDipakai.add(hp);
      return { nama: b.n, no_hp: hp, alamat: d.alamat || '', tanggal_lahir: d.tanggal_lahir || '', dawis: d.dawis || '', ...akun.current.get(b.k), custom_values: { tanpa_aplikasi: true } };
    });
    if (baru.length) {
      const h = await importWarga(baru, (n, dari) => setSibuk(`Menyimpan ${n} dari ${dari}…`));
      if (!h?.success) { setSibuk(''); setError(h?.msg || 'Belum tersimpan. Coba lagi.'); return; }
    }
    const ada = new Set((useAppStore.getState().wargaList || []).map(w => w.id));
    const gagal = baru.filter(b => !ada.has(b.id_impor));
    setSibuk('');
    if (gagal.length) {
      // Yang sudah masuk dijawab otomatis, supaya menekan Simpan lagi tidak menanyakan atau menambahnya dua kali.
      setJawab(p => ({ ...p, ...Object.fromEntries(baru.filter(b => ada.has(b.id_impor)).map(b => [kunciNama(b.nama), b.id_impor])) }));
      setError(`${gagal.length} nama belum tersimpan karena sinyal. Tekan Simpan lagi.`);
      return;
    }
    onDone?.({});
    setToast(`${baru.length} nama ditambahkan.${hpKosong ? ` ${hpKosong} nomor HP dikosongkan karena sama dengan orang lain.` : ''}`, 'success');
    const idOf = new Map(baris.map(b => [b.k, b.jawab && b.jawab !== 'baru' ? b.jawab : akun.current.get(b.k)?.id_impor]));
    if (!lanjutLunas) { closeModal(); return; }
    setModal({
      type: 'lunas_sampai',
      content: <LunasSampaiSheet onDone={onDone} hanya={hanyaBaru ? [...idOf.values()] : null}
        awal={Object.fromEntries([...lunas].map(([k, b]) => [idOf.get(k), b]))} perlu={[...takTerbaca].map(k => idOf.get(k))} />,
    });
  };

  const ditambah = baris.filter(b => !ditanya.includes(b) && (!b.jawab || b.jawab === 'baru')).length;
  return (
    <div className="hf-bungkus" data-sibuk={!!sibuk}>
      <HalamanForm
        judul="Tempel daftar nama" ket="Satu baris satu nama"
        kaki={<>
          <div><small>Ditambahkan</small><b>{ditambah} orang</b></div>
          <button type="button" className="hd-buat" disabled={tertahan} onClick={simpan}>{sibuk || (ditanya.length ? 'Jawab dulu di atas' : lanjutLunas ? 'Simpan, lanjut' : 'Simpan')}</button>
        </>}
      >
        <section className="hf-kartu">
          <Kolom label="Daftar nama warga" ket={`Salin dari WhatsApp atau Excel. Orangnya tidak perlu daftar dulu.${bisaLunas ? ' Dari Excel boleh ikut kolom "Lunas sampai", misalnya Desember 2026.' : ''}`}>{id => (
            <textarea id={id} rows={7} value={teks} disabled={!!sibuk} onChange={e => { setTeks(e.target.value); setError(''); }} placeholder={'Pak Budi\nBu Sri\nPak Joko'} />
          )}</Kolom>
        </section>
        {nama.length > 0 && !terlalu && <p className="wf-terbaca">{nama.length} nama terbaca{lunas.size > 0 && `, ${lunas.size} dengan bulan lunas`}</p>}
        {terlalu && <p className="hf-ingat hf-bahaya" role="alert">Paling banyak {BATAS_NAMA} nama sekali simpan.</p>}
        {dobel.length > 0 && <p className="hf-ingat">{dobel.join(', ')} tertulis lebih dari sekali, dihitung satu orang. Kalau orangnya berbeda, bedakan namanya.</p>}
        {adaBulan && !bisaLunas && <p className="hf-ingat">Kolom bulannya belum bisa dipakai karena iuran bulanan belum diatur. Atur iurannya dulu, atau simpan namanya saja.</p>}
        {baris.filter(b => b.kandidat.length).map(b => (
          <section key={b.k} className="hf-kartu" aria-label={b.n}>
            <div className="wf-nama"><b>{b.n}</b><span>Orangnya sama dengan yang sudah ada?</span></div>
            <div className="wf-pilih">
              {[...b.kandidat.map(w => [w.id, `Ya, ini ${w.nama}`]), ['baru', 'Bukan, orang baru']].map(([v, label]) => (
                <button key={v} type="button" aria-pressed={b.jawab === v} disabled={!!sibuk} onClick={() => setJawab(p => ({ ...p, [b.k]: v }))}>{label}</button>
              ))}
            </div>
          </section>
        ))}
        <Salah>{error}</Salah>
      </HalamanForm>
    </div>
  );
}

// Bulan yang menunggak satu orang. Ditekan = tidak dimasukkan, misalnya sudah dibayar atau nominalnya dulu berbeda.
function RincianTunggak({ id, jenis = [], total, dibayar, balik, sibuk, terpotong }) {
  const ada = jenis.filter(j => j.bulan.length);
  const semua = ada.flatMap(j => j.bulan.map(b => kunciLepas(id, j.id, b.m)));
  const kosong = ada.length > 0 && ada.every(j => j.bulan.every(b => b.lepas));
  const biasa = [...new Set(jenis.flatMap(j => j.biasa))];
  return (
    <div className="wf-tunggak">
      <span><b>{total > 0 ? `Menunggak ${fmt(total)}` : 'Tidak dimasukkan ke aplikasi'}</b>{ada.length > 0 && total > 0 && '. Tekan bulan yang ternyata sudah dibayar.'}</span>
      {ada.map(j => (
        <div key={j.id}>
          {jenis.length > 1 && <small>{j.nama}</small>}
          <div className="hf-cip">{j.bulan.map(b => {
            const lunas = dibayar.has(`${id}|${j.dana}|${b.m}`);
            return <button key={b.m} type="button" aria-pressed={!b.lepas && !lunas} disabled={sibuk || lunas} onClick={() => balik([kunciLepas(id, j.id, b.m)])}>{fmtMonth(b.m)}{lunas && ' ✓'}</button>;
          })}</div>
        </div>
      ))}
      {biasa.length > 0 && <span>Termasuk {biasa.map(m => fmtMonth(m)).join(', ')}, yang memang sudah ditagih di sini.</span>}
      {terpotong && <span>Hanya {BATAS_MUNDUR} bulan terakhir yang bisa dimasukkan. Sisanya tetap di buku lama.</span>}
      {ada.length > 0 && !kosong && <button type="button" className="wf-kosong" disabled={sibuk} onClick={() => balik(semua.filter(k => !ada.some(j => j.bulan.some(b => b.lepas && kunciLepas(id, j.id, b.m) === k))))}>Biarkan di buku lama saja</button>}
      {kosong && <button type="button" className="wf-kosong" disabled={sibuk} onClick={() => balik(semua)}>Masukkan ke aplikasi</button>}
    </div>
  );
}

// awal: { id: 'YYYY-MM' } dari tempelan. perlu: id yang bulannya tidak terbaca, wajib dipilih. hanya: batasi ke id ini.
export function LunasSampaiSheet({ awal = {}, perlu = [], hanya = null, onDone }) {
  const { settings, wargaList, familyGroups, txns, tenantId, setSettings, setWargaListLocal, closeModal, setToast } = useAppStore(useShallow(s => ({
    settings: s.settings, wargaList: s.wargaList, familyGroups: s.familyGroups, txns: s.txns, tenantId: s.activeCommunityId,
    setSettings: s.setSettings, setWargaListLocal: s.setWargaListLocal, closeModal: s.closeModal, setToast: s.setToast,
  })));
  const semua = wargaDitagih({ wargaList, settings, familyGroups });
  const daftar = hanya ? semua.filter(w => hanya.includes(w.id)) : semua;
  const lantai = geser(mulaiKomunitas(settings), -1);
  const bulanIni = todayStr().slice(0, 7);
  // Hanya nama baru: sarannya bulan lalu, supaya tidak ditagih sejak komunitas dibuat. Semua warga: tidak mengubah apa pun sebelum dipilih.
  const [umum, setUmum] = useState(() => (hanya && geser(bulanIni, -1) > lantai ? geser(bulanIni, -1) : lantai));
  const [tersimpan] = useState(() => isianTersimpan({ daftar, settings, familyGroups }));
  const [beda, setBeda] = useState(() => ({ ...tersimpan.lunas, ...awal, ...Object.fromEntries(perlu.map(id => [id, ''])) }));
  const [lepas, setLepas] = useState(() => new Set(tersimpan.lepas.filter(k => !awal[k.split('|')[0]])));
  const [cari, setCari] = useState('');
  const [sibuk, setSibuk] = useState(false);
  const [error, setError] = useState('');

  const lunasOf = id => beda[id] ?? umum;
  const kosong = daftar.filter(w => !lunasOf(w.id));
  const bolehGeser = !hanya && !(txns || []).some(t => t?.jenis_txn === 'IURAN');
  const r = rencanaLunas({ daftar: daftar.filter(w => lunasOf(w.id)), settings, familyGroups, umum, lunasOf, lepas, bolehGeser, utuh: id => !!tersimpan.lunas[id] && beda[id] === tersimpan.lunas[id] });
  const dibayar = new Set((txns || []).filter(t => t?.jenis_txn === 'IURAN' && t.bulan).map(t => `${t.warga_id}|${t.dana}|${t.bulan}`));
  const tunggakOf = id => totalTunggak(r.rincian.get(id), (dana, m) => dibayar.has(`${id}|${dana}|${m}`));
  const tunggak = daftar.map(w => tunggakOf(w.id)).filter(n => n > 0);
  const diBuku = daftar.filter(w => lunasOf(w.id) && lunasOf(w.id) < umum && !tunggakOf(w.id)).length;
  const balik = kunci => setLepas(p => { const n = new Set(p); kunci.forEach(k => (p.has(kunci[0]) ? n.delete(k) : n.add(k))); return n; });
  const akhir = [geser(bulanIni, 12), geser(lantai, 12)].sort()[1];
  const pilihanUmum = rentang(geser(lantai, -12), akhir);
  const pilihanOrang = rentang(geser(lantai, -BATAS_MUNDUR), akhir);
  const kata = cari.trim().toLowerCase();

  const simpan = async () => {
    if (sibuk || kosong.length || !daftar.length) return;
    setSibuk(true);
    setError('');
    const { sync } = await import('../lib/supabaseSync');
    const antre = [...r.ubah];
    let gagal = 0;
    const kerja = async () => {
      while (antre.length) {
        const { id, iuran } = antre.shift();
        const w = (useAppStore.getState().wargaList || []).find(x => x.id === id);
        if (!w || useAppStore.getState().activeCommunityId !== tenantId) { gagal += 1; continue; }
        const isi = { ...w, iuran };
        delete isi.password;
        delete isi.pin;
        const h = await sync.wargaPatch(isi, { iuran }, tenantId).catch(() => null);
        if (!h?.success) { gagal += 1; continue; }
        if (useAppStore.getState().activeCommunityId === tenantId) setWargaListLocal(p => p.map(x => (x.id === id ? { ...x, iuran } : x)));
      }
    };
    await Promise.all([kerja(), kerja(), kerja(), kerja()]);
    setSibuk(false);
    if (gagal) { setError(`${gagal} orang belum tersimpan karena sinyal. Tekan Simpan lagi.`); return; }
    if (useAppStore.getState().activeCommunityId !== tenantId) { closeModal(); return; }
    // Paling akhir, sesudah semua tunggakan tersimpan: bulan mulai komunitas hanya bisa maju, tidak pernah menambah tagihan.
    if (r.komunitas) setSettings(prev => ({ ...prev, iuran_mulai: r.komunitas }));
    if (!hanya) onDone?.({ dimuka: 'ada' });
    setToast('Tersimpan. Saldo kas tidak berubah.', 'success');
    closeModal();
  };

  if (!daftar.length) return (
    <HalamanForm judul="Lunas sampai bulan apa?"><div className="hd-kartu hd-kosong">Belum ada warga yang ditagih iuran. Isi dulu nama warga dan iuran bulanannya.</div></HalamanForm>
  );
  const totalSemua = tunggak.reduce((a, b) => a + b, 0);
  const tampil = daftar.filter(w => !kata || String(w.nama).toLowerCase().includes(kata));
  return (
    <div className="hf-bungkus" data-sibuk={sibuk}>
      <HalamanForm
        judul="Lunas sampai bulan apa?" ket="Cocokkan dengan buku lama"
        kaki={<>
          <div><small>Menunggak</small><b>{fmt(totalSemua)}</b></div>
          <button type="button" className="hd-buat" disabled={sibuk || kosong.length > 0} onClick={simpan}>{sibuk ? 'Menyimpan...' : kosong.length ? 'Pilih bulannya' : 'Simpan'}</button>
        </>}
      >
        <section className="hf-kartu">
          <Kolom label="Kebanyakan warga lunas sampai" ket={`Mulai ditagih di sini ${fmtMonth(geser(umum, 1))}.${geser(lantai, 1) === bulanIni ? ` Yang sudah bayar ${fmtMonth(bulanIni)} di buku lama, pilih ${fmtMonth(bulanIni)}.` : ''}`}>{id => (
            <select id={id} value={umum} disabled={sibuk} onChange={e => setUmum(e.target.value)}>{pilihanUmum.map(b => <option key={b} value={b}>{fmtMonth(b)}</option>)}</select>
          )}</Kolom>
        </section>
        <p className="hf-teks">Di bawah ini ubah yang berbeda saja: yang menunggak atau yang bayar di muka.</p>
        {kosong.length > 0 && <p className="hf-ingat">{kosong.length} orang belum dipilih bulannya: {kosong.slice(0, 5).map(w => w.nama).join(', ')}</p>}
        {daftar.length > 10 && <KotakCari value={cari} onChange={setCari} placeholder="Cari nama" />}
        {tampil.length > 0 ? <section className="hd-kartu">{tampil.map(w => {
          const v = lunasOf(w.id);
          return (
            <div key={w.id} className="wf-lunas">
              <div>
                <b>{w.nama}</b>
                <select aria-label={`${w.nama} lunas sampai`} value={v} disabled={sibuk} className={!v ? 'perlu' : v !== umum ? 'beda' : undefined}
                  onChange={e => { const b = e.target.value; setBeda(p => { const n = { ...p }; if (b === umum) delete n[w.id]; else n[w.id] = b; return n; }); }}>
                  {!v && <option value="">Pilih bulan</option>}
                  {v && !pilihanOrang.includes(v) && <option value={v}>{fmtMonth(v)}</option>}
                  {pilihanOrang.map(b => <option key={b} value={b}>{fmtMonth(b)}</option>)}
                </select>
              </div>
              {v && v < umum && <RincianTunggak id={w.id} jenis={r.rincian.get(w.id)} total={tunggakOf(w.id)} dibayar={dibayar} balik={balik} sibuk={sibuk} terpotong={v < geser(r.komunitas || mulaiKomunitas(settings), -BATAS_MUNDUR - 1)} />}
            </div>
          );
        })}</section> : <div className="hd-kartu hd-kosong">Nama itu tidak ditemukan.</div>}
        <p className="hf-teks">{daftar.length} warga: {[
          `${daftar.filter(w => lunasOf(w.id) === umum).length} lunas sampai ${fmtMonth(umum)}`,
          daftar.some(w => lunasOf(w.id) > umum) && `${daftar.filter(w => lunasOf(w.id) > umum).length} bayar di muka`,
          tunggak.length && `${tunggak.length} menunggak ${fmt(totalSemua)}`,
          diBuku && `${diBuku} tidak dimasukkan`,
        ].filter(Boolean).join(', ')}. Saldo kas tidak berubah.</p>
        <Salah>{error}</Salah>
      </HalamanForm>
    </div>
  );
}
