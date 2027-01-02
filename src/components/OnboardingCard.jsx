// Kartu "Mulai di sini" untuk admin komunitas baru (onboarding).
// Semua langkah dicentang otomatis dari data. Tidak ada SQL baru dan tidak menyentuh saldo:
// - asal catatan -> penanda lokal; bulan mulai iuran -> settings.iuran_mulai
// - iuran, simpan pinjam, arisan -> settings.iuran_aktif / sp_aktif / arisan_aktif, ditanya satu per satu
// - iuran        -> settings.jenis_iuran (dompet baru dibuat saldo 0 lewat buildFundsFromSettings)
// - saldo awal   -> membuka form resmi 'saldo_awal_admin' (RPC ledger, sekali per kas)
// - pinjaman     -> pakai aturan bawaan (penanda lokal) atau buka Setting tab pinjaman
// - arisan       -> halaman Arisan
// - ajak warga   -> halaman Undang (paling akhir)
import { bukanTitipan } from '../lib/saweran';
import { isIuranAktif } from '../lib/fiturKomunitas';
import { danaMasjid, isMasjid } from '../lib/masjid';
import DanaMasjidSheet from './masjid/DanaMasjidSheet';
import HalamanForm, { Angka, Kolom, Salah } from './HalamanForm';
import { Panah } from './HalamanDaftar';
import KembaliTutup from './KembaliTutup';
import KembaliTutupForm from './KembaliTutupForm';
import './FormWarga.css';
import './FormMulai.css';
import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import useAppStore from '../store/appStore';
import { useShallow } from 'zustand/react/shallow';
import { fmt, fmtDateLong, fmtMonth, localDateStr, todayStr } from '../utils';
import { batasBuku, kasBolehKosong, kasTanpaIuran, bulanPindahBuku, mulaiSah, ringkasKas, tanggalPindah, tempatSah } from '../lib/pindahBuku';
import { isKasTunaiAktif, lihatKas, ringkasKas as ringkasUang } from '../lib/kasTunai';
import { simpanTempatUang } from '../lib/tempatUangAwal';
import { belumAdaTabungan, daftarPeriksaSp, jumlahCatatanLama, selisihSpLama, statusSpLama } from '../lib/pinjamanLama';
import { cocokkanSpLama, lihatSpLama } from '../lib/simpanSpLama';
import { langkahTampil } from '../lib/langkahMulai';
import TempatUang from './kas/TempatUang';
import BingungLangkah from './BingungLangkah';
import { sync } from '../lib/supabaseSync';
import { ADMIN_MULTI_PAYMENT_ENABLED, FINANCIAL_BALANCE_ADMIN_ENABLED } from '../config/featureFlags';
import RupiahInput from './RupiahInput';
import { readOnboardingFlags, simpanTinggiKartu, tinggiKartu, writeOnboardingFlags } from '../lib/onboardingFlags';
import { simpanDompet } from '../lib/dompetBaru';
import { buatIdKas, kasIuranBaru, namaDompetAda } from '../lib/kasIuran';
import KasIuran from './KasIuran';
import { LunasSampaiSheet, TempelWargaSheet } from './PindahWarga';
import { bagikanWa, buildInvite, copyText, undanganArisan } from '../lib/inviteLink';
import { arisanSudahDikocok } from '../lib/arisanLama';
import { fundIdArisan, jumlahOrang } from '../lib/arisanView';
import PermintaanArisan from './PermintaanGabung';
import useAuthStore from '../store/authStore';
import { TUTORIAL_PLAYLIST_URL } from '../lib/tutorial';

const RED = '#e11d48';
const OPENING = 'SALDO_AWAL';

const isArchived = fund => String(fund?.nama || '').trim().toLowerCase().startsWith('arsip -');

// Dompet yang dipakai untuk saldo awal (mirip pilihan di form saldo awal).
const kasFunds = (funds, settings) => {
  const iuranFundIds = new Set((settings?.jenis_iuran || []).map(j => j?.fund_id).filter(Boolean));
  return (funds || []).filter(fund => {
    if (!fund?.id || !bukanTitipan(fund) || isArchived(fund) || fund.arisan_id) return false;
    if (iuranFundIds.has(fund.id)) return true;
    if (fund.id === 'SP') return settings?.sp_aktif === true;
    if (fund.id === 'DONASI' || fund.id === 'JASA_ADMIN') return false;
    return true;
  });
};

const hintStyle = { fontSize: 13, color: '#64748b', lineHeight: 1.5 };
const tautanStyle = { display: 'block', width: '100%', textAlign: 'center', minHeight: 40, padding: '8px 0', border: 'none', background: 'none', color: RED, fontSize: 13, fontWeight: 800, cursor: 'pointer' };

// Jawaban yang dipilih lalu disimpan lewat tombol di bawah.
const Opsi = ({ nilai, judul, ket, mati, onClick }) => (
  <button type="button" className="fm-pilih" aria-pressed={nilai} disabled={mati} onClick={onClick}>
    <span className="hd-isi"><b>{judul}</b><small>{ket}</small></span><span className="hf-tanda" aria-hidden="true">{nilai && '✓'}</span>
  </button>
);
// Jawaban yang langsung berlaku begitu ditekan.
const DuaJalan = ({ judul, daftar }) => (
  <HalamanForm judul={judul} ket="Pilih salah satu">
    <ul className="hd-kartu hd-daftar">{daftar.map(([nama, ket, onClick]) => (
      <li key={nama}><button type="button" className="hd-baris" onClick={onClick}><span className="hd-isi"><b>{nama}</b><small>{ket}</small></span><Panah /></button></li>
    ))}</ul>
  </HalamanForm>
);

// Bulan mulai penagihan (settings.iuran_mulai). Tidak ditawarkan lagi bila iuran sudah pernah dibayar.
const bulanIni = () => localDateStr(new Date()).slice(0, 7);
const batasBulan = () => `${new Date().getFullYear() + 1}-12`;
const bulanSah = value => /^\d{4}-(0[1-9]|1[0-2])$/.test(String(value || '')) && value <= batasBulan();
const adaIuranDibayar = txns => (txns || []).some(t => t?.jenis_txn === 'IURAN');

const pilihanBulan = nilai => {
  const now = new Date();
  const akhir = batasBulan();
  const daftar = Array.from({ length: 36 }, (_, i) => localDateStr(new Date(now.getFullYear(), now.getMonth() - 12 + i, 1)).slice(0, 7)).filter(b => b <= akhir);
  return [...new Set([...daftar, nilai])].filter(Boolean).sort();
};

// ── Pop-up 0: mulai dari nol atau lanjut dari catatan lama ────────────────
function AsalSheet({ onDone, awal, adaSaldoAwal, mulaiAwal }) {
  const { settings, setSettings, txns, closeModal } = useAppStore(useShallow(s => ({
    settings: s.settings, setSettings: s.setSettings, txns: s.txns, closeModal: s.closeModal,
  })));
  const [asal, setAsal] = useState(awal || '');
  const [mulai, setMulai] = useState(mulaiAwal || '');
  const [error, setError] = useState('');
  const iuranBelumDiatur = !(settings?.jenis_iuran || []).some(j => Number(j?.nominal_default) > 0) && !adaIuranDibayar(txns);

  const save = () => {
    if (!asal) return setError('Pilih salah satu dulu');
    if (asal === 'lama' && !mulaiSah(mulai)) return setError('Pilih mulai bulan apa');
    const bulan = asal === 'lama' ? mulai.slice(0, 7) : '';
    // Bulan iuran mengikuti jawaban ini. Dibuka lagi tanpa mengganti bulan: yang sudah diatur per warga tidak diubah.
    if (!adaIuranDibayar(txns) && (iuranBelumDiatur || bulan !== String(mulaiAwal || '').slice(0, 7)) && bulanSah(bulan) && bulan !== settings?.iuran_mulai) setSettings(prev => ({ ...prev, iuran_mulai: bulan }));
    onDone(asal === 'lama' ? { asal, mulaiTanggal: mulai } : { asal });
    closeModal();
  };
  const bulanPindah = bulanPindahBuku();
  // Bulan yang sama tetap memakai batas buku yang dulu, supaya tidak bergeser dari saldo yang sudah dicatat.
  const pilihMulai = value => { setMulai(mulaiAwal && value.slice(0, 7) === mulaiAwal.slice(0, 7) ? mulaiAwal : value); setError(''); };

  return (
    <HalamanForm judul="Sudah punya catatan kas?" ket="Supaya langkah berikutnya pas" kaki={<button type="button" className="hd-buat" disabled={!asal || (asal === 'lama' && !mulaiSah(mulai))} onClick={save}>{!asal ? 'Pilih salah satu' : asal === 'lama' && !mulaiSah(mulai) ? 'Pilih bulannya' : 'Simpan'}</button>}>
      <Opsi nilai={asal === 'nol'} mati={adaSaldoAwal} onClick={() => { setAsal('nol'); setError(''); }} judul="Mulai dari nol" ket={adaSaldoAwal ? 'Tidak bisa dipilih lagi karena saldo awal sudah dicatat' : 'Belum ada uang kas dan belum ada catatan'} />
      <Opsi nilai={asal === 'lama'} onClick={() => { setAsal('lama'); setError(''); }} judul="Lanjut dari catatan lama" ket="Ada buku, Excel, atau aplikasi lain" />
      {asal === 'lama' && (
        <section className="hf-kartu">
          <Kolom label="Mulai dicatat di sini sejak" ket={mulaiSah(mulai) ? '' : 'Catatan lama tidak perlu diketik ulang, cukup saldo akhirnya.'}>{id => (
            <select id={id} className={mulai ? undefined : 'kosong'} value={mulai.slice(0, 7)} onChange={e => pilihMulai(tanggalPindah(e.target.value))}>
              <option value="">Pilih bulan</option>
              {mulai && !bulanPindah.includes(mulai.slice(0, 7)) && <option value={mulai.slice(0, 7)}>{fmtMonth(mulai.slice(0, 7))}</option>}
              {bulanPindah.map((b, n) => <option key={b} value={b}>{fmtMonth(b)}{n === 12 ? ' (bulan ini)' : n === 13 ? ' (bulan depan)' : ''}</option>)}
            </select>
          )}</Kolom>
          {mulaiSah(mulai) && <p className="hf-teks">
            Buku lama ditutup <b>{fmtDateLong(batasBuku(mulai))}</b>. Uang masuk dan keluar sejak <b>{fmtDateLong(mulai)}</b> dicatat di sini. Catatan lama tidak perlu diketik ulang, cukup saldo akhirnya.
            {!mulai.endsWith('-01') && <> Warga yang sudah bayar iuran {fmtMonth(mulai.slice(0, 7))} di buku lama ditandai lunas setelah namanya masuk.</>}
          </p>}
        </section>
      )}
      {asal === 'lama' && mulaiSah(mulai) && adaSaldoAwal && mulaiAwal && mulai !== mulaiAwal && <p className="hf-ingat" role="alert">Saldo awal sudah dicatat memakai buku sampai {fmtDateLong(batasBuku(mulaiAwal))} dan tidak ikut berubah.</p>}
      <Salah>{error}</Salah>
    </HalamanForm>
  );
}

// ── Pop-up 2: iuran bulanan (bisa beberapa jenis) ─────────────────────────
function IuranSheet() {
  const { txns, settings, setSettings, funds, activeCommunityId, closeModal, setToast, navigateTo } = useAppStore(useShallow(s => ({
    txns: s.txns, settings: s.settings, setSettings: s.setSettings, funds: s.funds, activeCommunityId: s.activeCommunityId,
    closeModal: s.closeModal, setToast: s.setToast, navigateTo: s.modal?.data?.navigate,
  })));
  const savedIds = new Set((settings?.jenis_iuran || []).map(j => j.id));
  const [rows, setRows] = useState(() => {
    const existing = (settings?.jenis_iuran || []).map(j => ({ ...j, nominal_default: Number(j.nominal_default || 0) }));
    return existing.length ? existing : [{ id: 'IUR' + Date.now().toString(36), nama: '', fund_id: buatIdKas(), nominal_default: 0, _new: true }];
  });
  const [error, setError] = useState('');
  const [bulan, setBulan] = useState(settings?.iuran_mulai || bulanIni());
  const [saranBulan] = useState(() => {
    const { asal, mulaiTanggal } = readOnboardingFlags(activeCommunityId);
    const saran = asal === 'lama' ? String(mulaiTanggal || '').slice(0, 7) : '';
    return bulanSah(saran) ? saran : '';
  });
  // Yang pindah dari buku lama sudah menjawab bulannya di langkah pertama.
  const tanyaBulan = !adaIuranDibayar(txns) && !saranBulan;

  const update = (index, key, value) => {
    setError('');
    setRows(prev => prev.map((row, i) => (i === index ? { ...row, [key]: value } : row)));
  };
  const addRow = () => setRows(prev => [...prev, {
    id: 'IUR' + Date.now().toString(36) + prev.length, nama: '', fund_id: buatIdKas(), nominal_default: 0, _new: true,
  }]);
  const removeRow = index => setRows(prev => prev.filter((_, i) => i !== index));
  const total = rows.reduce((sum, row) => sum + (Number(row.nominal_default) || 0), 0);

  const save = () => {
    if (rows.some(row => !String(row.nama || '').trim())) return setError('Setiap iuran perlu nama, contoh: Iuran Sampah');
    if (rows.some(row => !(Number(row.nominal_default) > 0))) return setError('Isi nominal setiap iuran, contoh 20.000');
    if (tanyaBulan && !bulanSah(bulan)) return setError('Pilih bulan mulai iuran');

    const nextIuran = rows.map(row => {
      const { _new, ...clean } = row;
      const base = _new || !savedIds.has(row.id)
        ? { warna: '#64748b', berlaku_kk: true, berlaku_anggota: false, masuk_cadangan: true, bisa_dipinjam: true }
        : {};
      return {
        ...base,
        ...clean,
        nama: String(row.nama).trim(),
        nominal_default: Number(row.nominal_default) || 0,
      };
    });

    const kasBaru = kasIuranBaru(nextIuran, funds);
    setSettings(prev => ({ ...prev, jenis_iuran: nextIuran, ...(tanyaBulan ? { iuran_mulai: bulan } : {}) }));

    // setSettings sudah menambah kasnya di HP (saldo 0); di sini namanya dirapikan lalu dikirim ke server.
    // sync.funds tidak pernah mengirim saldo bila pengaman saldo aktif.
    if (kasBaru.length) {
      const nama = new Map(kasBaru.map(kas => [kas.id, kas.nama]));
      const funds = (useAppStore.getState().funds || []).map(fund => (nama.has(fund.id) ? { ...fund, nama: nama.get(fund.id) } : fund));
      useAppStore.getState()._persist('funds', funds);
      useAppStore.setState({ funds });
      sync.funds(kasBaru, activeCommunityId);
    }

    closeModal();
    setToast('Iuran disimpan');
  };

  return (
    <HalamanForm judul="Iuran bulanan" ket="Yang ditarik tiap bulan" kaki={<>
      <div><small>Per warga tiap bulan</small><b>{fmt(total)}</b></div>
      <button type="button" className="hd-buat" onClick={save}>Simpan</button>
    </>}>
      {rows.map((row, index) => (
        <section key={row.id} className="hf-kartu">
          <Kolom label="Nama iuran">{id => <input id={id} type="text" autoComplete="off" value={row.nama} placeholder="Iuran Sampah" onChange={e => update(index, 'nama', e.target.value)} />}</Kolom>
          <Kolom label="Jumlah per bulan">{id => <RupiahInput id={id} className="hf-besar" value={row.nominal_default || ''} placeholder="20.000" onChange={e => update(index, 'nominal_default', Number(e.target.value) || 0)} />}</Kolom>
          <KasIuran iuran={row} jenisIuran={rows} funds={funds} txns={txns} onChange={id => update(index, 'fund_id', id)} />
          {!(savedIds.has(row.id) && !row._new) && rows.length > 1 && <button type="button" className="hf-taut hf-kiri hf-hapus" onClick={() => removeRow(index)}>Hapus iuran ini</button>}
        </section>
      ))}
      <button type="button" className="hd-garis" onClick={addRow}>+ Tambah jenis iuran</button>
      {tanyaBulan && (
        <section className="hf-kartu">
          <Kolom label="Ditagih mulai bulan" ket="Bulan sebelumnya tidak dihitung sebagai tunggakan.">{id => (
            <select id={id} value={bulan} onChange={e => { setBulan(e.target.value); setError(''); }}>{pilihanBulan(bulan).map(b => <option key={b} value={b}>{fmtMonth(b)}</option>)}</select>
          )}</Kolom>
        </section>
      )}
      {saranBulan && !adaIuranDibayar(txns) && <p className="hf-teks">Ditagih mulai {fmtMonth(settings?.iuran_mulai || saranBulan)}. Yang menunggak atau bayar di muka diatur setelah nama warganya masuk.</p>}
      <p className="hf-teks">Jumlahnya masih bisa dibedakan per warga nanti.</p>
      <Salah>{error}</Salah>
      <button type="button" className="hf-taut hf-kiri" data-kembali onClick={() => { closeModal(); navigateTo?.('/settings?tab=finansial'); }}>Pengaturan lengkap</button>
    </HalamanForm>
  );
}

// ── Pop-up 3: saldo awal per dompet ───────────────────────────────────────
// Dompet di luar iuran bulanan (mis. Kas Sosial): dibuat dengan saldo 0, lalu form Saldo Awal dibuka.
function TambahDompet({ tanggal = '' }) {
  const { funds, activeCommunityId, setModal } = useAppStore(useShallow(s => ({
    funds: s.funds, activeCommunityId: s.activeCommunityId, setModal: s.setModal,
  })));
  const [buka, setBuka] = useState(false);
  const [nama, setNama] = useState('');
  const [error, setError] = useState('');
  const [menyimpan, setMenyimpan] = useState(false);
  // ID tetap selama isian terbuka, supaya mencoba lagi setelah gagal tidak membuat dompet ganda.
  const [id] = useState(() => 'F' + Date.now().toString(36).toUpperCase());

  if (!buka) {
    return <button type="button" className="hd-garis" aria-expanded="false" onClick={() => setBuka(true)}>+ Tambah kas lain</button>;
  }
  const simpan = async () => {
    if (menyimpan) return;
    const bersih = nama.trim().replace(/\s+/g, ' ');
    if (!bersih) return setError('Isi nama kasnya, contoh: Kas Sosial');
    if (namaDompetAda(bersih, funds)) return setError('Kas dengan nama ini sudah ada di daftar.');
    setMenyimpan(true);
    const hasil = await simpanDompet([{ id, nama: bersih }], activeCommunityId).catch(() => null);
    setMenyimpan(false);
    if (!hasil?.success) return setError('Kas belum tersimpan. Periksa sinyal lalu coba lagi.');
    setModal({ type: 'saldo_awal_admin', data: { fundId: id, tanggal, kembali: useAppStore.getState().modal } });
  };
  return (
    <section className="hf-kartu" data-sibuk={menyimpan}>
      <KembaliTutupForm onTutup={() => { setBuka(false); setNama(''); setError(''); }} />
      <Kolom label="Nama kas baru" salah={error} ket="Untuk uang di luar iuran bulanan, misalnya Kas Sosial atau dana 17-an.">{id => <input id={id} type="text" autoComplete="off" value={nama} maxLength={40} placeholder="Kas Sosial" onChange={e => { setNama(e.target.value); setError(''); }} />}</Kolom>
      <button type="button" className="hd-garis" disabled={menyimpan} onClick={simpan}>{menyimpan ? 'Menyimpan...' : 'Buat dan isi saldonya'}</button>
    </section>
  );
}

const daftarKas = ({ settings, funds, txns }) => {
  if (isMasjid(settings)) return danaMasjid({ funds, txns, settings });
  const kas = kasFunds(funds, settings);
  return isIuranAktif(settings) ? kas : kasTanpaIuran(kas, txns);
};
const saldoAwalPerKas = (txns, tenantId) => new Map(
  (txns || [])
    .filter(t => t?.jenis_txn === OPENING && (!t.tenant_id || t.tenant_id === tenantId))
    .map(t => [t.dana, Number(t.jumlah) || 0])
);

// Tempat uang di daftar kas: ringkasannya bila sudah diisi, atau isian untuk saldo yang belum disebut tempatnya.
// Hanya catatan tunai/bank, saldo kas tidak berubah.
function TempatKas({ tenant }) {
  const { settings, loans, setToast, getFin } = useAppStore(useShallow(s => ({
    settings: s.settings, loans: s.loans, setToast: s.setToast, getFin: s.getFin, funds: s.funds, txns: s.txns,
  })));
  const aktif = isKasTunaiAktif(settings);
  const [data, setData] = useState(null); // null = belum tahu
  const [buka, setBuka] = useState(false); // tidak wajib, jadi terlipat dulu supaya tidak menahan pengurus
  const [nilai, setNilai] = useState({ tunai: '', bank: '' });
  const [id] = useState(() => crypto.randomUUID());
  const [sibuk, setSibuk] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => {
    if (!aktif) return undefined;
    let hidup = true;
    lihatKas(tenant).then(h => { if (hidup) setData(h.ok ? h : { gagal: true }); });
    return () => { hidup = false; };
  }, [aktif, tenant]);
  const total = ringkasUang({ ...getFin(), activeLoans: loans }).seharusnya;

  if (data?.siap) {
    const beda = total - Number(data.tunai) - Number(data.bank);
    return (
      <section className="hf-kartu">
        <Angka baris={[['Tunai di tangan', fmt(data.tunai)], ['Di bank', fmt(data.bank)]]} />
        <p className="hf-teks">{beda > 0 ? `${fmt(beda)} belum disebut tempatnya. Lengkapi di Dashboard, Kas & Bank, Kelola, lalu Cocokkan.` : 'Samakan dengan uang dan rekening Anda. Rinciannya di Dashboard, Kas & Bank.'}</p>
      </section>
    );
  }
  if (total <= 0 || (aktif && (!data || data.gagal))) return null;

  if (!buka) {
    return (
      <section className="hd-kartu hd-daftar"><button type="button" className="hd-baris" aria-expanded="false" onClick={() => setBuka(true)}>
        <span className="hd-isi"><b>Pisahkan uang tunai dan bank</b><small>Tidak wajib, boleh nanti</small></span><Panah />
      </button></section>
    );
  }
  const sah = tempatSah(total, nilai);
  const simpan = async () => {
    if (!sah || sibuk) return;
    setSibuk(true);
    setError('');
    const tunai = Number(nilai.tunai);
    const bank = Number(nilai.bank);
    const h = await simpanTempatUang(tenant, { id, tunai, bank });
    setSibuk(false);
    if (!h?.ok) return setError(h?.pesan || 'Belum tersimpan. Periksa sinyal lalu coba lagi.');
    setData({ siap: true, tunai, bank });
    setToast('Tersimpan. Kas & Bank aktif di Dashboard');
  };
  return (
    <section className="hf-kartu" data-sibuk={sibuk}>
      <KembaliTutupForm onTutup={() => { setBuka(false); setNilai({ tunai: '', bank: '' }); setError(''); }} />
      <div className="wf-nama"><b>Uangnya sekarang di mana?</b><span>Total semua kas {fmt(total)}</span></div>
      <TempatUang total={total} nilai={nilai} onChange={v => { setNilai(v); setError(''); }} />
      <p className="hf-teks">Setelah diisi, setiap uang masuk dan keluar perlu dipilih tunai atau transfer.</p>
      <Salah>{error}</Salah>
      <button type="button" className="hd-garis" disabled={!sah || sibuk} onClick={simpan}>{sibuk ? 'Menyimpan...' : 'Simpan tunai dan bank'}</button>
    </section>
  );
}

function KasSheet({ onDone, lama }) {
  const { settings, funds, txns, activeCommunityId, setModal, closeModal } = useAppStore(useShallow(s => ({
    settings: s.settings, funds: s.funds, txns: s.txns, activeCommunityId: s.activeCommunityId,
    setModal: s.setModal, closeModal: s.closeModal,
  })));
  // Dibaca ulang tiap lembar ini dibuka lagi sesudah formulir saldo awal.
  const [catatan, setCatatan] = useState(() => readOnboardingFlags(activeCommunityId));
  const list = daftarKas({ settings, funds, txns });
  const openingByFund = saldoAwalPerKas(txns, activeCommunityId);
  const status = catatan.kasStatus || {};
  const ringkas = ringkasKas(list, openingByFund, status);
  const batas = lama ? batasBuku(catatan.mulaiTanggal) : '';
  const belumTutup = batas > todayStr();

  const ingat = patch => { setCatatan(c => ({ ...c, ...patch })); onDone(patch); };
  const jawab = (id, nilai) => ingat({ kasStatus: { ...status, [id]: nilai } });
  const isi = id => setModal({ type: 'saldo_awal_admin', data: { fundId: id, tanggal: batas, kembali: useAppStore.getState().modal } });

  const selesai = ringkas.lengkap || !list.some(f => f.id !== 'SP');

  return (
    <HalamanForm
      judul={lama ? 'Saldo akhir buku lama' : 'Uang kas saat ini'}
      ket={batas ? `Pakai saldo sampai ${fmtDateLong(batas)}` : lama ? 'Isi saldo akhir di buku untuk tiap kas' : 'Isi uang yang sudah ada di tiap kas'}
      kaki={<>
        {ringkas.kas.length > 0 && <div><small>Sudah jelas</small><b>{ringkas.kas.length - ringkas.belum.length} dari {ringkas.kas.length} kas</b></div>}
        {selesai ? <button type="button" className="hd-buat" onClick={() => { onDone({ kas: true }); closeModal(); }}>Selesai</button>
          : <button type="button" className="hd-garis" onClick={closeModal}>Lanjutkan nanti</button>}
      </>}
    >
      {belumTutup && <p className="hf-ingat">Bukunya belum ditutup. Isi saldonya setelah tanggal itu, atau ubah bulannya di langkah &quot;Sudah punya catatan kas?&quot;.</p>}
      {batas && !belumTutup && <p className="hf-teks">Transaksi mulai {fmtDateLong(catatan.mulaiTanggal)} dicatat di sini, sekali saja.</p>}
      {list.filter(f => f.id !== 'SP').length > 1 && <p className="hf-teks">Kalau di buku cuma ada satu saldo, isi di satu kas saja.</p>}
      <section className="hd-kartu">
        {list.map(fund => {
          const opening = openingByFund.get(fund.id);
          const sp = fund.id === 'SP';
          const jawaban = status[fund.id];
          const teks = opening !== undefined ? `Saldo awal ${fmt(opening)}`
            : sp ? 'Tidak diisi totalnya di sini. Tabungan dan pinjaman dicatat per nama warga.'
              : jawaban === 'nol' ? 'Memang nol' : jawaban === 'tunggu' ? 'Belum tahu, diisi nanti' : kasBolehKosong(fund.id, list) ? 'Boleh dikosongkan' : 'Belum diisi';
          const beres = opening !== undefined || jawaban === 'nol';
          return (
            <div key={fund.id} className="fm-baris">
              <span className="hd-isi"><b>{fund.nama || fund.id}</b><small className={beres ? 'hf-beres' : jawaban === 'tunggu' ? 'nanti' : undefined}>{teks}</small>{fund.utama && !beres && <small>Kas utama. Uang masuk biasa tercatat di sini.</small>}</span>
              {opening === undefined && !sp && !belumTutup && (
                <div className="fm-jawab" role="group" aria-label={`Saldo ${fund.nama || fund.id}`}>
                  {FINANCIAL_BALANCE_ADMIN_ENABLED && <button type="button" onClick={() => isi(fund.id)}>Isi jumlah</button>}
                  {[['nol', 'Memang nol'], ['tunggu', 'Belum tahu']].map(([nilai, label]) => (
                    <button key={nilai} type="button" aria-pressed={jawaban === nilai} onClick={() => jawab(fund.id, jawaban === nilai ? '' : nilai)}>{label}</button>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </section>
      {FINANCIAL_BALANCE_ADMIN_ENABLED && !isMasjid(settings) && !belumTutup && <TambahDompet tanggal={batas} />}
      {!belumTutup && <TempatKas tenant={activeCommunityId} />}
      <p className="hf-teks">Saldo awal hanya bisa dicatat sekali per kas.</p>
    </HalamanForm>
  );
}

// ── "Apakah ada simpan pinjam?" dijawab Ada: baru mulai atau sudah berjalan. Memilih langsung menyalakan fiturnya ──
function SpSheet({ onDone }) {
  const { setSettings, closeModal, setToast } = useAppStore(useShallow(s => ({ setSettings: s.setSettings, closeModal: s.closeModal, setToast: s.setToast })));
  const pilih = sp => {
    setSettings(prev => ({ ...prev, sp_aktif: true }));
    onDone({ sp });
    closeModal();
    setToast('Simpan Pinjam aktif');
  };
  return <DuaJalan judul="Simpan pinjamnya bagaimana?" daftar={[
    ['Baru mulai', 'Belum ada tabungan atau pinjaman warga', () => pilih('baru')],
    ['Sudah berjalan', 'Ada tabungan atau pinjaman di buku lama', () => pilih('lama')],
  ]} />;
}

// ── Memindahkan simpan pinjam yang sudah berjalan: warga, tabungan, pinjaman, lalu uangnya dicocokkan ──
// Daftar untuk dicocokkan dengan buku sebelum tabungan atau pinjaman dinyatakan sudah semua.
function PeriksaSp({ jenis, daftar, selesai, onKembali, onYakin }) {
  const { sudah, belum, total } = daftar;
  const punya = sudah.some(x => x.jumlah > 0);
  return (
    <div className="hf-bungkus">
      <KembaliTutup onTutup={onKembali} />
      <HalamanForm judul={`Periksa ${jenis}`} ket="Cocokkan dengan buku lama" kaki={!selesai && <>
        <button type="button" className="hd-garis" onClick={onKembali}>Belum semua</button>
        <button type="button" className="hd-buat" onClick={onYakin}>{punya ? 'Sudah semua' : `Tidak ada ${jenis}`}</button>
      </>}>
        {sudah.length > 0 ? (
          <ul className="hd-kartu hd-daftar">
            {sudah.map(x => <li key={x.id}><div className="hd-baris"><span className="hd-isi"><b>{x.nama}</b></span><span className="hd-uang sisa">{x.jumlah > 0 ? fmt(x.jumlah) : 'Tidak punya'}</span></div></li>)}
            <li><div className="hd-baris fm-total"><span className="hd-isi"><b>{jenis === 'tabungan' ? 'Total tabungan' : 'Total sisa pinjaman'}</b></span><span className="hd-uang sisa">{fmt(total)}</span></div></li>
          </ul>
        ) : <div className="hd-kartu hd-kosong">Belum ada {jenis} yang dicatat.</div>}
        {belum.length > 0 && (
          <p className="hf-ingat">{belum.length} warga belum dicatat: {belum.join(', ')}.{!selesai && ` Kalau dilanjutkan, mereka dianggap tidak punya ${jenis}.`}</p>
        )}
      </HalamanForm>
    </div>
  );
}

export function SpLamaSheet({ onDone }) {
  const { closeModal, setModal, navigateTo, tenant, settings, wargaList, txns, loans } = useAppStore(useShallow(s => ({
    closeModal: s.closeModal, setModal: s.setModal, navigateTo: s.modal?.data?.navigate, tenant: s.activeCommunityId,
    settings: s.settings, wargaList: s.wargaList, txns: s.txns, loans: s.loans, funds: s.funds,
  })));
  const user = useAuthStore(s => s.user);
  const [flags, setFlags] = useState(() => readOnboardingFlags(tenant));
  const [ada, setAda] = useState('');
  const [tempat, setTempat] = useState({ tunai: '', bank: '' });
  const [siap, setSiap] = useState(false); // tunai dan bank komunitas ini sudah pernah diisi
  const [id, setId] = useState(() => crypto.randomUUID());
  const [hitungLagi, setHitungLagi] = useState(false);
  const [menghitung, setMenghitung] = useState(false); // halaman langkah 4 terbuka
  const [yakin, setYakin] = useState(''); // penanda yang daftarnya sedang diperiksa
  const [error, setError] = useState('');
  const [sibuk, setSibuk] = useState(false);
  const kasBank = isKasTunaiAktif(settings);
  useEffect(() => {
    if (!kasBank) return undefined;
    let hidup = true;
    lihatKas(tenant).then(h => { if (hidup) setSiap(!!(h.ok && h.siap)); });
    return () => { hidup = false; };
  }, [kasBank, tenant]);

  const r = lihatSpLama();
  const status = statusSpLama(flags, r);
  const pernah = status === 'beres' || status === 'terlewat';
  const hitung = status === 'siap' || status === 'terlewat' || hitungLagi;
  const belumTabung = belumAdaTabungan(wargaList, txns, flags.spNol);
  const tandai = patch => { onDone(patch); setFlags(f => ({ ...f, ...patch })); setError(''); };
  const batas = batasBuku(flags.mulaiTanggal);
  const tanggal = batas && batas < todayStr() ? batas : todayStr();
  const warga = (wargaList || []).filter(w => w && w.aktif !== false && w.status !== 'pending_join').length;
  const selisih = selisihSpLama(r, ada);
  const perluTempat = siap && !pernah && Number(ada) > 0;
  const bisa = ada !== '' && (pernah || selisih >= 0) && (!perluTempat || tempatSah(Number(ada), tempat));
  const buka = type => setModal({ type, data: { tanggal, kembali: useAppStore.getState().modal } });

  const tutupHitung = () => { setMenghitung(false); setHitungLagi(false); setAda(''); setTempat({ tunai: '', bank: '' }); setError(''); };

  const simpan = async () => {
    if (!bisa || sibuk) return;
    setSibuk(true);
    setError('');
    const h = await cocokkanSpLama(tenant, {
      ada: Number(ada), menurut: r.menurut, tanggal: pernah ? todayStr() : tanggal, id, user, ulang: pernah,
      tempat: perluTempat ? { tunai: Number(tempat.tunai), bank: Number(tempat.bank) } : null,
    });
    setSibuk(false);
    if (!h.ok) return setError(h.pesan);
    tandai({ spCocok: true, spTabungan: true, spPinjaman: true, spLama: lihatSpLama().lama });
    tutupHitung();
    setId(crypto.randomUUID());
    setError(h.pesan || '');
  };

  if (batas > todayStr()) return (
    <HalamanForm judul="Pindahkan simpan pinjam" kaki={<button type="button" className="hd-buat" onClick={closeModal}>Paham</button>}>
      <p className="hf-ingat">Buku lamanya belum ditutup. Pindahkan setelah {fmtDateLong(batas)}, supaya tabungan dan pinjamannya tidak berubah lagi.</p>
    </HalamanForm>
  );

  if (yakin) {
    const jenis = yakin === 'spTabungan' ? 'tabungan' : 'pinjaman';
    return (
      <PeriksaSp key={yakin} jenis={jenis} daftar={daftarPeriksaSp(jenis, { wargaList, txns, loans, nol: flags.spNol })}
        selesai={pernah || !!flags[yakin]} onKembali={() => setYakin('')}
        onYakin={() => { setYakin(''); tandai({ [yakin]: true }); }} />
    );
  }

  if (hitung && menghitung) return (
    <div className="hf-bungkus" data-sibuk={sibuk}>
      <KembaliTutupForm onTutup={tutupHitung} terisi={ada !== ''} />
      <HalamanForm judul="Hitung uang yang dipegang" ket="Simpan pinjam" kaki={<>
        <div><small>Uang dipegang</small><b>{fmt(Number(ada) || 0)}</b></div>
        <button type="button" className="hd-buat" disabled={!bisa || sibuk} onClick={simpan}>{sibuk ? 'Menyimpan...' : bisa ? 'Simpan' : 'Lengkapi data'}</button>
      </>}>
        {status === 'terlewat' && <p className="hf-ingat">Ada catatan lama yang baru masuk. Hitung ulang uangnya.</p>}
        <section className="hf-kartu">
          <Angka baris={[
            !pernah && r.menurut === r.tabungan - r.dipinjam && ['Tabungan warga', fmt(r.tabungan)],
            !pernah && r.menurut === r.tabungan - r.dipinjam && ['Sedang dipinjam', fmt(r.dipinjam)],
            r.menurut >= 0 && [pernah ? 'Menurut catatan sekarang' : 'Seharusnya ada', fmt(r.menurut), 'jumlah'],
          ]} />
          {r.menurut < 0 && <p className="hf-teks">Pinjamannya lebih besar dari tabungannya. Itu wajar kalau sebagian uangnya dari kas atau jasa.</p>}
        </section>
        <section className="hf-kartu">
          <Kolom label="Uang yang benar-benar dipegang sekarang" ket="Tunai ditambah bank.">{kolom => <RupiahInput id={kolom} className="hf-besar" value={ada} placeholder="0" onChange={e => { setAda(e.target.value); setTempat({ tunai: '', bank: '' }); setError(''); }} />}</Kolom>
          {perluTempat && selisih >= 0 && <TempatUang total={Number(ada)} nilai={tempat} onChange={setTempat} />}
        </section>
        {ada !== '' && (selisih < 0 && !pernah
          ? <p className="hf-ingat hf-bahaya" role="alert">Uangnya kurang {fmt(-selisih)} dari catatan. Periksa lagi tabungan dan pinjamannya di buku lama.</p>
          : (
            <section className="hf-kartu">
              {selisih !== 0 && <Angka baris={[[selisih < 0 ? 'Kurang' : 'Selisih', fmt(Math.abs(selisih))]]} />}
              <p className="hf-teks">{pernah && selisih !== 0 ? `Catatan kas simpan pinjam ${selisih < 0 ? 'dikurangi' : 'ditambah'} ${fmt(Math.abs(selisih))} supaya sama dengan uangnya. Tercatat sebagai penyesuaian saldo.`
                : selisih > 0 ? 'Dicatat sebagai saldo awal kas simpan pinjam, misalnya dari jasa atau bunga yang terkumpul.'
                  : 'Sudah cocok. Tidak ada yang perlu ditambahkan.'}</p>
            </section>
          ))}
        <Salah>{error}</Salah>
        {!pernah && <button type="button" className="hf-taut hf-kiri" disabled={sibuk} onClick={() => { tandai({ spTabungan: false, spPinjaman: false }); tutupHitung(); }}>Masih ada yang belum dicatat</button>}
      </HalamanForm>
    </div>
  );

  // penanda = nama tanda "Sudah semua" langkah itu; langkah 4 terbuka setelah tabungan dan pinjaman sama-sama ditandai.
  const langkah = (no, judul, ket, onClick, { beres, lain, onLain } = {}) => {
    const isi = <><i className={beres ? 'ok' : undefined}>{beres ? '✓' : no}</i><span className="hd-isi"><b>{judul}</b><small>{ket}</small></span></>;
    return (
      <div className="fm-baris">
        {onClick ? <button type="button" className="fm-langkah" onClick={onClick}>{isi}<Panah /></button> : <div className={`fm-langkah ${beres ? '' : 'kunci'}`}>{isi}</div>}
        {lain && <button type="button" className="hd-garis" onClick={onLain}>{lain}</button>}
      </div>
    );
  };
  const tabunganBeres = pernah || !!flags.spTabungan;
  const pinjamanBeres = pernah || !!flags.spPinjaman;
  const adaTabungan = r.penabung || flags.spNol?.length;
  const bukaHitung = () => { setMenghitung(true); setError(''); };
  return (
    <HalamanForm judul="Pindahkan simpan pinjam" ket="Berurutan, boleh dicicil" kaki={
      hitung ? <button type="button" className="hd-buat" onClick={bukaHitung}>Hitung uangnya</button>
        : pernah ? <button type="button" className="hd-buat" onClick={closeModal}>Selesai</button>
          : <button type="button" className="hd-garis" onClick={closeModal}>Lanjutkan nanti</button>
    }>
      <section className="hd-kartu">
        {langkah(1, 'Masukkan semua warga', `${warga} orang sudah masuk`, () => { closeModal(); navigateTo?.('/warga'); }, { beres: warga > 1 })}
        {langkah(2, 'Catat tabungan tiap warga', <>
          {r.penabung ? `${r.penabung} warga, total ${fmt(r.tabungan)}` : 'Saldo terakhir di buku'}
          {!tabunganBeres && adaTabungan > 0 && belumTabung.length > 0 && `. Belum dicatat: ${belumTabung.slice(0, 5).join(', ')}${belumTabung.length > 5 ? `, dan ${belumTabung.length - 5} lainnya` : ''}`}
        </>, () => buka('tabungan_lama'), { beres: tabunganBeres, lain: tabunganBeres ? 'Lihat daftarnya' : adaTabungan ? 'Sudah semua' : 'Tidak ada tabungan', onLain: () => setYakin('spTabungan') })}
        {langkah(3, 'Catat pinjaman yang belum lunas', r.peminjam ? `${r.peminjam} warga, sisa ${fmt(r.dipinjam)}` : 'Yang masih punya sisa pinjaman', () => buka('pinjaman_awal'),
          { beres: pinjamanBeres, lain: pinjamanBeres ? 'Lihat daftarnya' : r.peminjam ? 'Sudah semua' : 'Tidak ada pinjaman', onLain: () => setYakin('spPinjaman') })}
        {langkah(4, 'Hitung uang yang dipegang', hitung ? (status === 'terlewat' ? 'Ada catatan lama yang baru masuk. Hitung ulang.' : 'Dicocokkan dengan catatan') : pernah ? `Sudah dihitung, ${fmt(r.menurut)}` : 'Terbuka setelah langkah 2 dan 3 selesai',
          hitung ? bukaHitung : null, { beres: pernah && !hitung, lain: pernah && !hitung ? 'Hitung ulang' : '', onLain: () => { setHitungLagi(true); bukaHitung(); } })}
      </section>
      {error && <p className="hf-ingat" role="status">{error}</p>}
      {!hitung && pernah && <TempatKas tenant={tenant} />}
    </HalamanForm>
  );
}

// ── "Apakah ada arisan?" dijawab Ada: baru mulai atau putarannya sudah berjalan. Memilih langsung menyalakan fiturnya ──
function ArisanSheet({ onDone }) {
  const { closeModal, navigateTo, setSettings, setToast } = useAppStore(useShallow(s => ({ closeModal: s.closeModal, navigateTo: s.modal?.data?.navigate, setSettings: s.setSettings, setToast: s.setToast })));
  const pilih = arisan => {
    setSettings(prev => ({ ...prev, arisan_aktif: true }));
    onDone({ arisan, arisanLama: false });
    closeModal();
    if (arisan === 'baru') navigateTo?.('/arisan'); else setToast('Arisan aktif');
  };
  return <DuaJalan judul="Arisannya bagaimana?" daftar={[
    ['Baru mulai', 'Belum ada yang pernah dapat', () => pilih('baru')],
    ['Sudah berjalan', 'Sebagian peserta sudah pernah dapat', () => pilih('lama')],
  ]} />;
}

const layarMulaiArisan = nama => {
  const Isi = lazy(() => import('./arisan/MulaiArisan').then(m => ({ default: m[nama] })));
  return function LayarMulaiArisan(props) { return <Suspense fallback={<HalamanForm judul="Memuat..." />}><Isi {...props} /></Suspense>; };
};
const ArisanBaruSheet = layarMulaiArisan('ArisanBaruSheet');
const PesertaSheet = layarMulaiArisan('PesertaSheet');
const SudahDapatSheet = layarMulaiArisan('SudahDapatSheet');

const ArisanLama = lazy(() => import('./arisan/ArisanLama'));
const ArisanLamaSheet = props => <Suspense fallback={<HalamanForm judul="Memuat..." />}><ArisanLama {...props} /></Suspense>;

// ── Pop-up 4: aturan pinjaman ─────────────────────────────────────────────
function PinjamanSheet({ onDone }) {
  const { settings, closeModal, navigateTo } = useAppStore(useShallow(s => ({
    settings: s.settings, closeModal: s.closeModal, navigateTo: s.modal?.data?.navigate,
  })));
  const maxCicilan = Number(settings?.pinjaman_max_cicilan) || 12;
  return (
    <HalamanForm judul="Aturan pinjaman" ket="Bisa diubah kapan saja" kaki={<button type="button" className="hd-buat" onClick={() => { onDone({ pinjaman: true }); closeModal(); }}>Pakai aturan ini</button>}>
      <section className="hf-kartu"><Angka baris={[['Cara mengajukan', 'Lewat aplikasi'], ['Dicairkan', 'Setelah disetujui admin'], ['Cicilan paling lama', `${maxCicilan} bulan`]]} /></section>
      <button type="button" className="hf-taut hf-kiri" onClick={() => { onDone({ pinjaman: true }); closeModal(); navigateTo?.('/settings?tab=pinjaman'); }}>Atur sendiri di Pengaturan</button>
    </HalamanForm>
  );
}

// ── Kartu utama ───────────────────────────────────────────────────────────
// Tempatnya disiapkan sejak awal memakai tinggi terakhir di HP ini, supaya isi Home
// tidak terdorong turun saat kartunya muncul sesudah data selesai dimuat.
export default function OnboardingCard() {
  const tenantId = useAppStore(s => s.activeCommunityId);
  const siap = useAppStore(s => s.communityLoadedId === s.activeCommunityId);
  const kartu = useRef(null);
  useEffect(() => {
    if (siap) simpanTinggiKartu(tenantId, kartu.current?.offsetHeight || 0);
  }, [siap, tenantId]);

  if (!siap) {
    const tinggi = tinggiKartu(tenantId);
    return tinggi > 0
      ? <div className="kartu-mulai" aria-hidden="true" style={{ height: tinggi, flexShrink: 0, background: '#fff', border: '1px solid #fecdd3', borderRadius: 16 }} />
      : null;
  }
  return <IsiKartuMulai kartuRef={kartu} />;
}

function IsiKartuMulai({ kartuRef }) {
  const navigate = useNavigate();
  const user = useAuthStore(s => s.user);
  const {
    settings, setSettings, funds, txns, loans, arisans, wargaList, activeCommunityId, setModal, setToast, communityLoadedId,
  } = useAppStore(useShallow(s => ({
    communityLoadedId: s.communityLoadedId,
    setToast: s.setToast,
    settings: s.settings, setSettings: s.setSettings, funds: s.funds, txns: s.txns, loans: s.loans, arisans: s.arisans, wargaList: s.wargaList,
    activeCommunityId: s.activeCommunityId, setModal: s.setModal,
  })));
  const [flags, setFlags] = useState(() => readOnboardingFlags(activeCommunityId));
  const [semua, setSemua] = useState(false);
  const [lihat, setLihat] = useState(''); // langkah yang dibuka lagi lewat Kembali
  const [flagTenant, setFlagTenant] = useState(activeCommunityId);
  if (flagTenant !== activeCommunityId) {
    setFlagTenant(activeCommunityId);
    setLihat('');
    setFlags(readOnboardingFlags(activeCommunityId));
  }

  if (!activeCommunityId || activeCommunityId === 'default') return null;
  // Tunggu muatan awal komunitas selesai: sebelum itu data masih kosong dan
  // komunitas lama sempat terlihat seperti komunitas baru.
  if (communityLoadedId !== activeCommunityId) return null;

  const mark = patch => setFlags(writeOnboardingFlags(activeCommunityId, patch));

  const tenantTxns = (txns || []).filter(t => !t?.tenant_id || t.tenant_id === activeCommunityId);
  const activeWarga = (wargaList || []).filter(w => w && w.aktif !== false && w.status !== 'pending_join');
  const pendingWarga = (wargaList || []).filter(w => w?.status === 'pending_join' && (w.roles || ['warga']).includes('warga')).length;
  const liveArisans = (arisans || []).filter(a => a && a.status !== 'DELETED');
  const iuranOn = isIuranAktif(settings);
  const jenisIuran = settings?.jenis_iuran || [];
  const iuranSet = jenisIuran.filter(j => Number(j?.nominal_default) > 0);
  const spOn = settings?.sp_aktif === true;
  const arOn = settings?.arisan_aktif === true;

  const iuranDone = iuranSet.length > 0;
  const tanpaIuran = !iuranOn; // dijawab "Tidak ada", atau komunitas kas saja sejak pendaftaran
  // Saldo awal simpan pinjam punya langkahnya sendiri, jadi tidak dihitung sebagai saldo akhir buku kas.
  const openingCount = tenantTxns.filter(t => t?.jenis_txn === OPENING && t.dana !== 'SP').length;
  const openingSp = tenantTxns.some(t => t?.jenis_txn === OPENING && t.dana === 'SP');
  const asal = openingCount > 0 ? 'lama' : flags.asal;
  const asalDone = !!asal || !!flags.kas || tenantTxns.length > 0;
  // Melanjutkan buku lama: transaksi baru saja belum berarti saldo akhirnya sudah diisi.
  const kasDulu = asal === 'nol' || !!flags.kas || (asal === 'lama' ? openingCount > 0 : tenantTxns.length > 0);
  // Yang sudah memilih tanggal atau menandai kas: selesai hanya bila semua kas jelas. Yang lain tetap aturan lama.
  const ketat = asal !== 'nol' && !flags.kas && !!(flags.mulaiTanggal || flags.kasStatus);
  const kasRinci = ringkasKas(daftarKas({ settings, funds, txns: tenantTxns }), saldoAwalPerKas(tenantTxns, activeCommunityId), flags.kasStatus);
  const bukuBelumTutup = asal === 'lama' && !!flags.mulaiTanggal && batasBuku(flags.mulaiTanggal) > todayStr();
  const kasDone = ketat ? kasRinci.lengkap : kasDulu;
  const kasDitunda = ketat && !kasDone && (bukuBelumTutup || kasRinci.ditunda);
  const pinjamanDone = !!flags.pinjaman || (loans || []).length > 0;
  const arisanDone = liveArisans.length > 0 || !!flags.arisanLama;
  const ajakDone = !!flags.ajak || activeWarga.length > 1;
  const catatDone = tenantTxns.some(t => t?.jenis_txn !== OPENING);

  // Komunitas lama yang sudah berjalan tidak perlu kartu ini.
  const established = !flags.touched && (
    (iuranDone && kasDulu && activeWarga.length > 1) || (tenantTxns.length >= 10 && ajakDone)
  );
  if (flags.hidden || established) return null;

  const copyInvite = async () => {
    const { whatsappText } = buildInvite({ user, settings, tenantId: activeCommunityId });
    const ok = await copyText(whatsappText);
    if (!ok) {
      mark({});
      navigate('/invite');
      return;
    }
    mark({ ajak: true });
    setToast(`Pesan undangan tersalin. Tempel di grup WhatsApp ${isMasjid(settings) ? 'jamaah' : 'warga'}.`);
  };

  // Admin cukup mengetik nama: warga tidak perlu memasang aplikasi dan tidak perlu diundang dulu.
  const isiNama = () => { mark({}); openSheet(TempelWargaSheet, 'tempel_warga', { tanyaLunas: asal === 'lama' }); };

  const modalData = { navigate };
  const openSheet = (Component, type, props) => setModal({
    type,
    data: modalData,
    content: <Component onDone={mark} {...props} />,
  });

  const iuranLabel = !iuranDone
    ? 'Iuran apa saja dan berapa?'
    : iuranSet.length === 1
      ? `${iuranSet[0].nama} · ${fmt(iuranSet[0].nominal_default)}/bln`
      : `${iuranSet.length} jenis iuran · total ${fmt(iuranSet.reduce((s, j) => s + Number(j.nominal_default || 0), 0))}/bln`;

  const steps = [
    {
      key: 'asal', title: 'Sudah punya catatan kas?', done: asalDone,
      desc: asal === 'nol' ? 'Mulai dari nol' : asal === 'lama' ? (flags.mulaiTanggal ? `Buku lama sampai ${fmtDateLong(batasBuku(flags.mulaiTanggal))}` : 'Lanjut dari catatan lama') : 'Mulai dari nol atau lanjut dari buku lama',
      action: asalDone ? 'Ubah' : 'Pilih',
      onClick: () => openSheet(AsalSheet, 'onboarding_asal', { awal: asal, adaSaldoAwal: openingCount > 0, mulaiAwal: flags.mulaiTanggal }),
    },
    {
      key: 'iuran', title: iuranDone && iuranOn ? 'Atur iuran bulanan' : iuranOn ? 'Berapa iuran bulanannya?' : 'Apakah ada iuran bulanan?', done: iuranDone || tanpaIuran,
      desc: tanpaIuran ? 'Tidak ada. Bisa dinyalakan kapan saja.' : iuranDone ? iuranLabel : 'Misalnya iuran sampah atau keamanan',
      action: tanpaIuran ? 'Nyalakan' : iuranDone ? 'Ubah' : 'Isi', labelAda: 'Isi iuran', labelTidak: 'Tidak ada iuran',
      onClick: () => { if (tanpaIuran) setSettings(prev => ({ ...prev, iuran_aktif: true })); openSheet(IuranSheet, 'onboarding_iuran'); },
      tidak: iuranOn && !iuranDone && !adaIuranDibayar(tenantTxns)
        ? () => { setSettings(prev => ({ ...prev, iuran_aktif: false, ll_aktif: true })); mark({}); } : null,
    },
    ...(asal === 'nol' ? [] : [{
      key: 'kas', title: asal === 'lama' ? 'Isi saldo akhir buku lama' : 'Catat uang kas saat ini', done: kasDone, tunda: kasDitunda,
      desc: bukuBelumTutup ? `Isi setelah buku ditutup ${fmtDateLong(batasBuku(flags.mulaiTanggal))}`
        : ketat && !kasDone && kasRinci.belum.length ? `Belum jelas: ${kasRinci.belum.map(k => k.nama).join(', ')}`
        : openingCount > 0 ? `Saldo awal dicatat di ${openingCount} kas${flags.kas ? '' : '. Kas lain masih bisa diisi.'}` : kasDone ? 'Mulai dari nol' : asal === 'lama' ? 'Cukup saldo akhirnya, per kas' : 'Isi uang yang ada sekarang',
      action: kasDone ? 'Lihat' : asal === 'lama' ? 'Isi' : 'Catat', onClick: () => openSheet(KasSheet, 'onboarding_kas', { lama: asal === 'lama' }),
    }]),
  ];
  const pindahIuran = asal === 'lama' && iuranOn && !!flags.mulaiTanggal;
  steps.push({
    key: 'ajak', title: 'Undang warga', done: ajakDone,
    desc: activeWarga.length > 1
      ? `${activeWarga.length - 1} warga sudah masuk`
      : ajakDone
        ? 'Pesan undangan sudah disalin. Tempel di grup WhatsApp warga.'
        : 'Kirim link undangan ke grup WhatsApp warga. Yang tidak memakai aplikasi cukup diisi namanya.',
    action: ajakDone ? 'Salin lagi' : 'Salin link', tombol: 'Salin link undangan', onClick: copyInvite,
    lain: [
      { label: 'Atau tempel daftar nama', onClick: isiNama },
      ...(asal === 'lama' ? [{ label: 'Atau impor daftar dari Excel', onClick: () => { mark({}); navigate('/warga?impor=1'); } }] : []),
    ],
  });
  // Ditanya sesudah nama warganya ada. Penandanya tetap 'dimuka', supaya yang dulu sudah menjawab tidak ditanya lagi.
  if (pindahIuran) {
    steps.push({
      key: 'dimuka', title: 'Iurannya sudah lunas sampai bulan apa?', done: !!flags.dimuka, tunda: activeWarga.length < 2 || !iuranDone,
      desc: flags.dimuka === 'ada' ? 'Sudah diisi per warga' : flags.dimuka ? 'Semua ikut bulan mulai iuran' : 'Lihat buku lama. Isi sekali untuk semua, lalu ubah yang menunggak atau bayar di muka.',
      action: flags.dimuka ? 'Ubah' : 'Isi', labelAda: 'Isi', labelTidak: 'Lewati',
      onClick: () => openSheet(LunasSampaiSheet, 'lunas_sampai'),
      tidak: flags.dimuka ? null : () => mark({ dimuka: 'tidak' }),
    });
  }
  steps.push({
    key: 'catat', title: 'Mulai catat kas', done: catatDone,
    desc: catatDone ? 'Transaksi pertama sudah tercatat' : 'Catat uang masuk pertama, misalnya iuran atau sumbangan',
    action: 'Catat', onClick: () => { mark({}); setModal({ type: 'masuk_pilih' }); },
  });
  // Ditanya paling belakang, setelah kas dan iurannya jalan. Jawaban "Ada" menyalakan fiturnya.
  const adaDataSp = (loans || []).length > 0 || tenantTxns.some(t => t?.dana === 'SP');
  const spJawab = flags.sp && flags.sp !== 'tidak' ? flags.sp : '';
  steps.push({
    key: 'sp', title: 'Apakah ada simpan pinjam?', done: spOn || flags.sp === 'tidak',
    desc: spOn ? `Ada${spJawab === 'lama' ? ', sudah berjalan' : ''}` : flags.sp === 'tidak' ? 'Tidak ada. Bisa dinyalakan kapan saja.' : 'Warga menabung atau meminjam dari kas',
    action: spOn ? 'Ubah' : 'Ada', onClick: () => openSheet(SpSheet, 'onboarding_sp'),
    // Salah menekan Ada masih bisa dibatalkan selama belum ada catatannya.
    tidak: spOn ? (adaDataSp ? null : () => { setSettings(prev => ({ ...prev, sp_aktif: false })); mark({ sp: 'tidak' }); }) : flags.sp ? null : () => mark({ sp: 'tidak' }),
  });
  if (spOn) steps.push({
    key: 'pinjaman', title: 'Atur aturan pinjaman', done: pinjamanDone,
    desc: pinjamanDone ? 'Aturan pinjaman siap' : 'Boleh pakai aturan bawaan',
    action: 'Atur', onClick: () => openSheet(PinjamanSheet, 'onboarding_pinjaman'),
  });
  if (spOn && spJawab === 'lama') {
    const spStatus = statusSpLama(flags, { saldoAwal: openingSp, lama: jumlahCatatanLama(tenantTxns, loans) });
    const spCocok = spStatus === 'beres';
    steps.push({
      key: 'spLama', title: 'Pindahkan simpan pinjam', done: spCocok, tunda: !spCocok && bukuBelumTutup,
      desc: spCocok ? 'Tabungan, pinjaman, dan uangnya sudah cocok'
        : spStatus === 'terlewat' ? 'Ada catatan lama yang baru masuk. Hitung ulang uangnya.'
          : spStatus === 'siap' ? 'Tinggal menghitung uang yang dipegang'
            : flags.spTabungan ? 'Pinjaman lama belum selesai dicatat' : flags.spPinjaman ? 'Tabungan lama belum selesai dicatat' : 'Catat tabungan dan pinjaman tiap warga, lalu hitung uangnya',
      action: spCocok ? 'Lihat' : spStatus === 'belum' && !flags.spTabungan && !flags.spPinjaman ? 'Mulai' : 'Lanjutkan', onClick: () => openSheet(SpLamaSheet, 'onboarding_sp_lama'),
    });
  }
  const arJawab = arOn || !!flags.arisanLama;
  const arPindah = arOn && flags.arisan === 'lama';
  if (arPindah) steps.push({
    key: 'arisan', title: 'Pindahkan arisan', done: !!flags.arisanCocok,
    desc: flags.arisanCocok ? 'Peserta dan yang sudah dapat tercatat' : 'Buat grup, centang peserta, dan tandai yang sudah dapat',
    action: flags.arisanCocok ? 'Lihat' : 'Mulai',
    onClick: () => (flags.arisanCocok ? navigate('/arisan') : openSheet(ArisanLamaSheet, 'onboarding_arisan_lama')),
  });
  else steps.push({
    key: 'arisan', title: arJawab ? 'Buat grup arisan pertama' : 'Apakah ada arisan?', done: arisanDone || (!arOn && flags.arisan === 'tidak'),
    desc: liveArisans.length ? `${liveArisans.length} grup arisan`
      : flags.arisanLama ? 'Putaran lama dituntaskan di buku. Buat grup saat putaran baru.'
        : arOn ? 'Kocok atau giliran' : flags.arisan === 'tidak' ? 'Tidak ada. Bisa dinyalakan kapan saja.' : 'Kocok atau giliran, setoran tercatat',
    action: liveArisans.length ? 'Lihat' : arJawab ? 'Buat' : 'Ada',
    onClick: () => (arOn && (liveArisans.length || flags.arisan === 'baru') ? (mark({}), navigate('/arisan')) : openSheet(ArisanSheet, 'onboarding_arisan')),
    tidak: arJawab || flags.arisan ? null : () => mark({ arisan: 'tidak' }),
  });

  // Komunitas jenis Arisan: uang masuk pertamanya adalah setoran arisan, jadi menunggu grupnya dibuat.
  if (settings?.jenis_komunitas === 'Arisan' && arOn && !steps.at(-1).done) steps.find(s => s.key === 'catat').tunda = !catatDone;

  // Masjid: dana, saldo awal, infaq pertama; mengajak jamaah boleh dilewati.
  const masjid = isMasjid(settings);
  const sebutan = (settings?.sebutan_anggota || 'Warga').toLowerCase();
  if (masjid) {
    const danaAda = danaMasjid({ funds, txns: tenantTxns, settings }).filter(f => !['LL', 'DONASI'].includes(f.id));
    const infaqAda = tenantTxns.some(t => t?.jenis_txn === 'LAIN_LAIN');
    const [langkahIuran, langkahKas] = [steps.find(s => s.key === 'iuran'), steps.find(s => s.key === 'kas')];
    const langkahAjak = steps.find(s => s.key === 'ajak');
    const langkahAsal = steps.find(s => s.key === 'asal');
    const pertanyaan = steps.filter(s => s.key === 'dimuka');
    steps.splice(0, steps.length,
      langkahAsal,
      {
        key: 'dana', title: 'Pilih dana masjid', done: danaAda.length > 0,
        desc: danaAda.length ? danaAda.map(f => f.nama).join(' · ') : 'Operasional, pembangunan, santunan',
        action: danaAda.length ? 'Tambah' : 'Pilih', onClick: () => openSheet(DanaMasjidSheet, 'dana_masjid'),
      },
      ...(iuranOn && langkahIuran ? [langkahIuran] : []),
      ...(langkahKas ? [{ ...langkahKas, title: 'Isi saldo awal', ...(danaAda.length ? {} : { onClick: () => openSheet(DanaMasjidSheet, 'dana_masjid') }), desc: ketat && !kasDone ? langkahKas.desc : openingCount > 0 ? `Saldo awal dicatat di ${openingCount} dana` : kasDone ? 'Mulai dari nol' : 'Sesuai buku kas terakhir' }] : []),
      ...pertanyaan,
      {
        key: 'infaq', title: 'Catat infaq pertama', done: infaqAda, desc: infaqAda ? 'Sudah ada pemasukan' : 'Infaq Jumat, kotak amal, atau donatur',
        action: 'Catat', onClick: () => setModal({ type: 'lainlain' }),
      },
      {
        ...langkahAjak, action: ajakDone ? 'Salin lagi' : 'Salin link', onClick: copyInvite, lain: [{ label: 'Atau tempel daftar nama', onClick: isiNama }], title: `Ajak ${sebutan} (opsional)`, done: ajakDone || !!flags.lewatiAjak, lewati: !ajakDone && !flags.lewatiAjak,
        desc: activeWarga.length > 1 ? `${activeWarga.length - 1} ${sebutan} sudah bergabung`
          : flags.ajak ? 'Pesan undangan sudah disalin. Tempel di grup WhatsApp.'
            : flags.lewatiAjak ? `Dilewati. ${settings?.sebutan_anggota || 'Jamaah'} bisa diajak kapan saja.`
              : `Boleh dilewati kalau hanya pengurus yang mencatat`,
      });
  }

  // Jenis Arisan tanpa iuran: hanya soal arisannya. Yang memakai iuran, atau memilih "juga punya iuran atau kas", memakai langkah biasa.
  const khususArisan = settings?.jenis_komunitas === 'Arisan' && arOn && !iuranOn && !flags.arisanLengkap;
  if (khususArisan) {
    const grup = liveArisans[0] || null;
    const ikut = (grup?.participants || []).filter(p => p.status === 'ACCEPTED');
    const cukup = ikut.length > 1;
    const dapat = (grup?.history || []).length;
    const sudahSetor = !!grup && tenantTxns.some(t => t?.jenis_txn === 'IURAN' && t.dana === fundIdArisan(grup));
    const undang = async () => {
      const { pesan } = undanganArisan({ user, tenantId: activeCommunityId, arisan: grup });
      mark({ arisanUndang: true });
      if (await bagikanWa(pesan)) setToast('Pilih grup WhatsApp-nya. Pesannya juga sudah disalin.');
    };
    const dikunci = !grup || arisanSudahDikocok(grup);
    // Baru mulai atau melanjutkan buku lama. Grup yang dibuat sebelum pertanyaan ini ada tidak ditanya lagi.
    const mulai = flags.arisanMulai;
    const lanjut = mulai === 'lama';
    // Arisan yang dilanjutkan sudah pasti jumlahnya, jadi tidak perlu ditanya "sudah semua?".
    const target = grup ? jumlahOrang(settings, grup) : 0;
    const pesertaBeres = target ? ikut.length >= target : cukup && (!mulai || !!flags.arisanPeserta || dapat > 0 || sudahSetor);
    const setorPertama = () => (cukup ? (mark({}), setModal({ type: ADMIN_MULTI_PAYMENT_ENABLED ? 'multi_admin' : 'masuk_pilih' })) : setToast('Isi dulu siapa saja yang ikut.', 'info'));
    const belumDaftar = 'Anggota tidak perlu daftar dulu. Ketik namanya saja, undangan bisa menyusul.';
    steps.splice(0, steps.length,
      ...(mulai || !grup ? [{
        key: 'mulai', title: 'Arisannya baru mulai atau sudah berjalan?', done: !!mulai,
        desc: lanjut ? 'Sudah berjalan, dilanjutkan di sini' : mulai ? 'Baru mulai dari awal' : 'Sudah berjalan artinya sebagian peserta sudah pernah dapat.',
        action: mulai ? 'Ubah' : 'Sudah berjalan', labelAda: 'Sudah berjalan', labelTidak: 'Baru mulai',
        onClick: () => mark({ arisanMulai: lanjut ? 'baru' : 'lama' }),
        tidak: mulai ? null : () => mark({ arisanMulai: 'baru' }),
      }] : []),
      {
        key: 'arisan', title: 'Arisannya apa?', done: !!grup,
        desc: grup ? `${grup.nama}, setor ${fmt(grup.nominal)}, dikocok tanggal ${grup.tgl_kocok}` : 'Namanya, setorannya berapa, dan dikocok tanggal berapa',
        action: grup ? 'Lihat' : 'Isi', tombol: 'Isi arisannya', onClick: () => (grup ? navigate('/arisan') : openSheet(ArisanBaruSheet, 'mulai_arisan', { berjalan: lanjut })),
      },
      {
        key: 'ikut', title: cukup && !pesertaBeres && !target ? 'Pesertanya sudah semua?' : 'Siapa saja yang ikut?', done: pesertaBeres,
        desc: pesertaBeres ? `${ikut.length} orang ikut`
          : target ? `${ikut.length} dari ${target} orang sudah diisi. ${belumDaftar}`
          : `${cukup ? `${ikut.length} orang ikut. ` : ''}${flags.arisanUndang ? 'Yang menekan Ikut Arisan akan muncul di sini untuk Anda setujui.' : belumDaftar}`,
        lain: cukup && !pesertaBeres && !sudahSetor ? [{ label: 'Catat setoran dulu', onClick: setorPertama }, ...(target ? [{ label: 'Jumlah orangnya beda? Ubah', onClick: () => navigate('/arisan') }] : [])] : [],
        action: cukup ? 'Tambah' : 'Isi', tombol: 'Ketik atau tempel nama', tunda: !grup, labelAda: 'Tambah lagi', labelTidak: 'Sudah semua',
        tidak: cukup && !pesertaBeres && !target ? () => mark({ arisanPeserta: true }) : null,
        onClick: () => (grup ? openSheet(PesertaSheet, 'mulai_arisan', { arisanId: grup.id }) : openSheet(ArisanBaruSheet, 'mulai_arisan', { berjalan: lanjut })),
        kedua: dikunci ? null : { label: 'Undang lewat WA', onClick: undang },
      },
      ...(mulai === 'baru' && !dapat ? [] : [{
        key: 'dapat', title: lanjut ? 'Siapa yang sudah pernah dapat?' : 'Sudah ada yang pernah dapat?', done: dapat > 0 || !!flags.arisanDapat, tunda: !cukup,
        desc: dapat > 0 ? `${dapat} sudah dapat` : flags.arisanDapat ? 'Belum ada' : lanjut ? `Tandai namanya supaya tidak ikut dikocok lagi.${pesertaBeres ? ' Semua dihitung 1 slot. Kalau ada yang ikut 2, atur dulu di Kelola peserta.' : ''}` : 'Kalau arisannya sudah jalan, tandai yang sudah dapat supaya tidak ikut dikocok lagi.',
        lain: lanjut && pesertaBeres && !dapat && !flags.arisanDapat ? [{ label: 'Ada yang ikut 2 slot? Atur di sini', onClick: () => setModal({ type: 'arisan_participants', arisan: grup }) }] : [],
        tombol: 'Tandai namanya', action: dapat > 0 || flags.arisanDapat ? 'Lihat' : 'Ada', labelTidak: 'Belum ada',
        onClick: () => (cukup ? openSheet(SudahDapatSheet, 'mulai_arisan', { arisanId: grup.id, berjalan: lanjut }) : setToast('Isi dulu siapa saja yang ikut.', 'info')),
        tidak: !lanjut && cukup && !dapat && !flags.arisanDapat ? () => mark({ arisanDapat: 'tidak' }) : null,
      }]),
      {
        key: 'setor', title: 'Catat setoran pertama', done: sudahSetor, tunda: !cukup,
        desc: sudahSetor ? 'Setoran pertama sudah tercatat' : lanjut ? 'Catat juga uang yang sudah terkumpul untuk kocokan berikutnya, atas nama pesertanya.' : 'Pilih namanya, lalu simpan setorannya.', action: 'Catat', tombol: 'Catat setoran',
        onClick: setorPertama,
      });
  }

  const doneCount = steps.filter(step => step.done).length;
  const allDone = doneCount === steps.length;
  const belumSelesai = steps.filter(step => !step.done);
  // Yang ditunda atau boleh dilewati tidak menahan langkah sesudahnya.
  const utama = belumSelesai.find(step => !step.lewati && !step.tunda) || belumSelesai[0];
  const { tampil, mundur, maju } = langkahTampil(steps, utama, lihat);
  const catatKas = steps.find(step => ['catat', 'infaq'].includes(step.key) && !step.done);
  // Saldo yang ditunda tetap terlihat, walau kartunya sudah menanyakan hal lain.
  const kasTertunda = kasDitunda && tampil?.key !== 'kas' ? steps.find(step => step.key === 'kas') : null;
  const bisaLangsung = asal === 'nol' && catatKas && catatKas !== utama && tampil === utama;

  if (allDone && khususArisan && !semua) {
    return (
      <div style={{ background: '#f0fdf4', border: '1px solid #bbf7d0', borderRadius: 16, padding: 16, textAlign: 'center', color: '#166534' }}>
        <div style={{ fontSize: 28 }} aria-hidden="true">🎉</div>
        <div style={{ fontSize: 16, fontWeight: 800, marginTop: 4 }}>Arisan siap dipakai</div>
        <div style={{ fontSize: 13, marginTop: 4 }}>Setoran, kocokan, dan yang sudah dapat ada di halaman Arisan.</div>
        <button type="button" className="btn-primary btn-block" style={{ marginTop: 12 }} onClick={() => navigate('/arisan')}>Buka Arisan</button>
        <button type="button" onClick={() => mark({ arisanLengkap: true })} style={{ ...tautanStyle, minHeight: 44 }}>Arisan ini juga punya iuran atau kas?</button>
        <button type="button" onClick={() => setSemua(true)} style={{ ...tautanStyle, minHeight: 44 }}>Ada yang salah? Ubah langkahnya</button>
        <button type="button" className="btn-sm btn-ghost" onClick={() => mark({ hidden: true })}>Tutup</button>
      </div>
    );
  }
  if (allDone && !semua) {
    return (
      <div style={{ background: '#f0fdf4', border: '1px solid #bbf7d0', borderRadius: 16, padding: 16, textAlign: 'center', color: '#166534' }}>
        <div style={{ fontSize: 28 }} aria-hidden="true">🎉</div>
        <div style={{ fontSize: 16, fontWeight: 800, marginTop: 4 }}>Komunitas siap dipakai</div>
        <div style={{ fontSize: 13, marginTop: 4 }}>Semua langkah awal sudah beres. Selamat mengelola kas{masjid ? ' masjid' : ' bersama warga'}.</div>
        <button type="button" onClick={() => setSemua(true)} style={{ ...tautanStyle, minHeight: 44 }}>Ada yang salah? Ubah langkahnya</button>
        <button type="button" className="btn-sm btn-ghost" onClick={() => mark({ hidden: true })}>Tutup</button>
      </div>
    );
  }

  return (
    <div ref={kartuRef} className="kartu-mulai" style={{ background: '#fff', border: '1px solid #fecdd3', borderRadius: 16, padding: '12px 14px', boxShadow: '0 6px 18px -12px rgba(225,29,72,0.35)' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
        <div style={{ fontSize: 15, fontWeight: 800, color: '#0f172a' }}>🚀 Mulai di sini</div>
        <span style={{ fontSize: 12, color: '#64748b', fontWeight: 700 }}>{doneCount} dari {steps.length} selesai</span>
      </div>
      <div style={{ height: 6, background: '#f1f5f9', borderRadius: 4, margin: '8px 0 4px' }}>
        <div style={{ height: 6, width: `${Math.round((doneCount / steps.length) * 100)}%`, background: RED, borderRadius: 4, transition: 'width .3s' }} />
      </div>
      {!semua && tampil && (
        <div style={{ paddingTop: 8 }}>
          {(mundur || maju !== null) && (
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
              {mundur ? <button type="button" onClick={() => setLihat(mundur)} style={{ ...tautanStyle, width: 'auto', minHeight: 44 }}>‹ Kembali</button> : <span />}
              {maju !== null && <button type="button" onClick={() => setLihat(maju)} style={{ ...tautanStyle, width: 'auto', minHeight: 44 }}>Lanjut ›</button>}
            </div>
          )}
          <div style={{ fontSize: 16, fontWeight: 800, color: '#0f172a' }}>{tampil.done && '✓ '}{tampil.title}</div>
          <div style={{ ...hintStyle, marginTop: 2 }}>{tampil.desc}</div>
          {tampil.tidak ? (
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginTop: 10 }}>
              <button type="button" className="btn-ghost" onClick={tampil.tidak}>{tampil.labelTidak || 'Tidak ada'}</button>
              <button type="button" className="btn-primary" onClick={tampil.onClick}>{tampil.labelAda || 'Ada'}</button>
            </div>
          ) : (
            <button type="button" className="btn-primary btn-block" style={{ marginTop: 10 }} onClick={tampil.onClick}>{tampil.tombol || tampil.action}</button>
          )}
          {tampil.kedua && <button type="button" className="btn-ghost btn-block" style={{ marginTop: 8 }} onClick={tampil.kedua.onClick}>{tampil.kedua.label}</button>}
          {[
            ...(tampil.lain || []),
            ...(tampil.lewati ? [{ label: 'Lewati langkah ini', onClick: () => mark({ lewatiAjak: true }) }] : []),
            ...(bisaLangsung ? [{ label: 'Langsung catat uang masuk', onClick: catatKas.onClick }] : []),
          ].map(item => (
            <button key={item.label} type="button" onClick={item.onClick} style={tautanStyle}>{item.label}</button>
          ))}
          {!tampil.done && <BingungLangkah key={`${activeCommunityId}-${tampil.key}`} tenantId={activeCommunityId} langkah={tampil.key} lama={asal === 'lama'} />}
          {kasTertunda && (
            <div style={{ background: '#fffbeb', border: '1px solid #fde68a', borderRadius: 14, padding: '10px 12px', marginTop: 10, fontSize: 13, lineHeight: 1.45, color: '#78350f', display: 'flex', alignItems: 'center', gap: 10 }}>
              <span style={{ flex: 1, minWidth: 0 }}>
                {bukuBelumTutup ? `Saldo buku lama diisi setelah ${fmtDateLong(batasBuku(flags.mulaiTanggal))}.`
                  : <><strong>Masih ada {kasRinci.belum.length} kas yang perlu diisi.</strong> {kasRinci.belum.map(k => k.nama).join(', ')}</>}
              </span>
              <button type="button" className="btn-sm btn-ghost" style={{ flexShrink: 0 }} onClick={kasTertunda.onClick}>{bukuBelumTutup ? 'Lihat' : 'Lanjutkan'}</button>
            </div>
          )}
          {khususArisan && <PermintaanArisan isAdmin gaya={{ marginTop: 10 }} />}
          {pendingWarga > 0 && !khususArisan && <button type="button" onClick={() => navigate('/warga')} style={tautanStyle}>{pendingWarga} orang menunggu persetujuan → Lihat</button>}
        </div>
      )}
      {semua && steps.map((step, index) => (
        <div key={step.key} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '10px 0', borderTop: '1px solid #f1f5f9' }}>
          <span style={{
            width: 26, height: 26, borderRadius: '50%', flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center',
            fontSize: 13, fontWeight: 800,
            background: step.done ? '#dcfce7' : '#f1f5f9', color: step.done ? '#16a34a' : '#64748b',
          }}>
            {step.done ? '✓' : index + 1}
          </span>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: 14, fontWeight: 700, color: step.done ? '#64748b' : '#0f172a' }}>{step.title}</div>
            <div style={{ fontSize: 12, color: '#64748b' }}>{step.desc}</div>
            {step.lewati && (
              <button
                type="button"
                onClick={() => mark({ lewatiAjak: true })}
                style={{ marginTop: 4, padding: '4px 0', border: 'none', background: 'none', color: RED, fontSize: 12, fontWeight: 800, cursor: 'pointer' }}
              >
                Lewati langkah ini
              </button>
            )}
            {step.tidak && <button type="button" onClick={step.tidak} style={{ minHeight: 32, padding: '4px 0', border: 'none', background: 'none', color: RED, fontSize: 12, fontWeight: 800, cursor: 'pointer' }}>{step.labelTidak || 'Tidak ada'}</button>}
            {[...(step.kedua ? [step.kedua] : []), ...(step.lain || [])].map(item => (
              <button
                key={item.label}
                type="button"
                onClick={item.onClick}
                style={{ display: 'block', textAlign: 'left', minHeight: 32, padding: '4px 0', border: 'none', background: 'none', color: RED, fontSize: 12, fontWeight: 800, cursor: 'pointer' }}
              >
                {item.label}
              </button>
            ))}
            {step.key === 'ajak' && pendingWarga > 0 && (
              <button
                type="button"
                onClick={() => navigate('/warga')}
                style={{ marginTop: 4, padding: 0, border: 'none', background: 'none', color: RED, fontSize: 12, fontWeight: 800, cursor: 'pointer' }}
              >
                {pendingWarga} orang menunggu persetujuan → Lihat
              </button>
            )}
          </div>
          <button type="button" className={`btn-sm ${step === utama ? 'btn-primary' : 'btn-ghost'}`} style={{ flexShrink: 0 }} onClick={step.onClick}>{step.action}</button>
        </div>
      ))}
      {khususArisan && <button type="button" onClick={() => mark({ arisanLengkap: true })} style={{ ...tautanStyle, marginTop: 4, color: '#64748b', fontWeight: 700 }}>Arisan ini juga punya iuran atau kas?</button>}
      <button type="button" className="btn-ghost btn-block" aria-expanded={semua} style={{ marginTop: 8, fontSize: 13 }} onClick={() => setSemua(v => !v)}>
        {semua ? 'Ringkas lagi' : `Lihat semua langkah (${steps.length})`}
      </button>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginTop: 4 }}>
        <a href={TUTORIAL_PLAYLIST_URL} target="_blank" rel="noopener noreferrer" style={{ padding: '10px 0', color: RED, fontSize: 13, fontWeight: 800, textDecoration: 'none' }}>▶ Tonton video tutorial</a>
        <button
          type="button"
          onClick={() => mark({ hidden: true })}
          style={{ border: 'none', background: 'none', color: '#64748b', fontSize: 12, cursor: 'pointer', padding: 4 }}
        >
          Sembunyikan dulu ✕
        </button>
      </div>
    </div>
  );
}
