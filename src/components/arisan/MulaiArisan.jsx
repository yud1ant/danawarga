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
import HalamanForm, { Centang, Kolom, Salah } from '../HalamanForm';
import NamaMirip from '../NamaMirip';
import './FormArisan.css';

const TidakAda = () => <HalamanForm judul="Arisan"><div className="hd-kartu hd-kosong">Arisannya tidak ditemukan.</div></HalamanForm>;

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
    <form className="hf-bungkus" onSubmit={simpan}>
      <HalamanForm judul="Arisannya apa?" ket="Bisa diubah lagi nanti" kaki={<button type="submit" className="hd-buat" disabled={!siap}>{siap ? 'Lanjut' : 'Lengkapi data'}</button>}>
        <section className="hf-kartu">
          <Kolom label="Nama arisan">{id => <input id={id} type="text" autoComplete="off" value={f.nama} maxLength={80} onChange={isi('nama')} placeholder="Contoh: Arisan PKK Melati" />}</Kolom>
          <Kolom label="Sekali setor berapa per orang?">{id => <RupiahInput id={id} className="hf-besar" value={f.nominal} onChange={isi('nominal')} placeholder="50.000" />}</Kolom>
          {berjalan && <Kolom label="Ada berapa orang yang ikut?" ket="Yang ikut 2 slot tetap dihitung 1 orang.">{id => <input id={id} type="number" inputMode="numeric" min="2" value={orang} onChange={e => setOrang(e.target.value)} placeholder="Contoh: 20" />}</Kolom>}
        </section>
        <section className="hf-kartu">
          <Kolom label="Dikocok setiap tanggal berapa?" salah={f.tgl !== '' && !(tgl >= 1 && tgl <= 31) ? 'Isi tanggal 1 sampai 31.' : ''}>{id => <input id={id} type="number" inputMode="numeric" min="1" max="31" value={f.tgl} onChange={isi('tgl')} placeholder="Contoh: 10" />}</Kolom>
          <Kolom label={berjalan ? 'Kocokan berikutnya bulan apa?' : 'Kocokan pertama bulan apa?'} ket="Setoran dicatat mulai bulan ini. Bulan sebelumnya tidak ditagih.">{id => (
            <select id={id} value={mulai} onChange={e => setBulanDipilih(e.target.value)}>{[0, 1, 2, 3].map(n => geserBulan(bulanIni, n)).map(b => <option key={b} value={b}>{namaBulan(b)}</option>)}</select>
          )}</Kolom>
        </section>
        {saya && <Centang nilai={ikut} onUbah={setIkut}>Saya juga ikut arisan ini</Centang>}
      </HalamanForm>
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
  if (!arisan) return <TidakAda />;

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

  const tertahan = !!sibuk || !nama.length || ditanya.length > 0 || terlalu || lebih;
  return (
    <div className="hf-bungkus" data-sibuk={!!sibuk}>
      <HalamanForm
        judul="Siapa saja yang ikut?" ket={arisan.nama}
        kaki={<>
          <div><small>Sekali kocok</small><b>{fmt((slot + tambahan) * (Number(arisan.nominal) || 0))}</b></div>
          <button type="button" className="hd-buat" disabled={tertahan} onClick={simpan}>{sibuk || (ditanya.length ? 'Jawab dulu di atas' : 'Simpan')}</button>
        </>}
      >
        <section className="hf-kartu">
          <Kolom label="Nama yang ikut arisan" ket="Satu baris satu nama. Nomor urut dari WhatsApp dibuang sendiri.">{id => (
            <textarea id={id} rows={7} value={teks} disabled={!!sibuk} onChange={e => { setTeks(e.target.value); setError(''); }} placeholder={'Bu Ani\nBu Tuti\nBu Wati'} />
          )}</Kolom>
        </section>
        {nama.length > 0 && !terlalu && !lebih && <p className="wf-terbaca">{total}{target ? ` dari ${target}` : ''} orang ikut</p>}
        {lebih && <p className="hf-ingat hf-bahaya" role="alert">Arisan ini diisi {target} orang. Kurangi {total - target} nama, atau ubah jumlahnya di Edit grup.</p>}
        {terlalu && <p className="hf-ingat hf-bahaya" role="alert">Paling banyak {BATAS_NAMA} nama sekali simpan.</p>}
        {dobel.length > 0 && <p className="hf-ingat">{dobel.join(', ')} tertulis lebih dari sekali, dihitung satu orang. Kalau orangnya berbeda, bedakan namanya.</p>}
        <NamaMirip baris={baris} sibuk={!!sibuk} onJawab={(k, v) => setJawab(p => ({ ...p, [k]: v }))} />
        <Salah>{error}</Salah>
      </HalamanForm>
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
  if (!arisan) return <TidakAda />;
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
  const jalan = arisanSudahJalan(arisan);
  const daftar = Object.keys(pilihan).sort((a, b) => namaOf(a).localeCompare(namaOf(b), 'id-ID'));
  return (
    <div className="hf-bungkus" data-sibuk={sibuk}>
      <HalamanForm
        judul="Siapa yang sudah dapat?" ket="Mereka tetap setor, tapi tidak dikocok lagi"
        kaki={<>
          <div><small>Sudah dapat</small><b>{r.dapat} dari {r.dapat + r.sisa}</b></div>
          <button type="button" className="hd-buat" disabled={sibuk || jalan} onClick={simpan}>{sibuk ? 'Menyimpan...' : 'Simpan'}</button>
        </>}
      >
        {jalan && <p className="hf-ingat">Arisan ini sudah dikocok di aplikasi. Ubah lewat halaman Arisan, Kelola.</p>}
        {daftar.length > 0 ? <section className="hd-kartu">{daftar.map(id => {
          const p = pilihan[id];
          return p.slots > 1 ? (
            <div key={id} className="fa-baris fa-satu">
              <span className="hd-isi"><b>{namaOf(id)}</b><small>Ikut {p.slots} slot</small></span>
              <select aria-label={`Berapa kali ${namaOf(id)} sudah dapat`} className={p.dapat ? 'ada' : undefined} value={p.dapat} onChange={e => ubah(id, Number(e.target.value))}>
                {Array.from({ length: p.slots + 1 }, (_, n) => <option key={n} value={n}>{n ? `Dapat ${n}x` : 'Belum dapat'}</option>)}
              </select>
            </div>
          ) : <div key={id} className="fa-baris kanan"><Centang polos nilai={p.dapat > 0} onUbah={v => ubah(id, v ? 1 : 0)}>{namaOf(id)}</Centang></div>;
        })}</section> : <div className="hd-kartu hd-kosong">Belum ada peserta.</div>}
        {berjalan && <p className="hf-teks">Ada yang ikut 2 slot? Atur di halaman Arisan, Kelola.</p>}
        <Salah>{error}</Salah>
      </HalamanForm>
    </div>
  );
}
