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
import HalamanForm from './HalamanForm';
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

function SheetHeader({ title, onClose }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginBottom: 12 }}>
      <div style={{ fontSize: 17, fontWeight: 800, color: '#0f172a' }}>{title}</div>
      <button type="button" className="btn-sm btn-ghost" onClick={onClose} aria-label="Tutup" style={{ minWidth: 36 }}>✕</button>
    </div>
  );
}

const hintStyle = { fontSize: 13, color: '#64748b', lineHeight: 1.5 };
const tautanStyle = { display: 'block', width: '100%', textAlign: 'center', minHeight: 40, padding: '8px 0', border: 'none', background: 'none', color: RED, fontSize: 13, fontWeight: 800, cursor: 'pointer' };
const errorStyle = { fontSize: 13, color: '#dc2626', minHeight: 18, marginTop: 6 };

function FiturOption({ on, onClick, icon, title, desc, locked }) {
  return (
  <button
    type="button"
    onClick={onClick}
    disabled={locked}
    style={{
      display: 'flex', alignItems: 'center', gap: 12, width: '100%', textAlign: 'left',
      padding: '12px 14px', marginBottom: 10, borderRadius: 16, background: on ? '#fff1f2' : '#fff',
      border: on ? `2px solid ${RED}` : '1px solid #e2e8f0', cursor: locked ? 'default' : 'pointer',
    }}
  >
    <span style={{ fontSize: 26 }} aria-hidden="true">{icon}</span>
    <span style={{ flex: 1 }}>
      <span style={{ display: 'block', fontSize: 15, fontWeight: 800, color: '#0f172a' }}>
        {title}
      </span>
      <span style={{ display: 'block', ...hintStyle }}>{desc}</span>
    </span>
    <span style={{
      width: 26, height: 26, borderRadius: 8, flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center',
      background: on ? RED : '#fff', border: on ? 'none' : '2px solid #cbd5e1', color: '#fff', fontWeight: 900,
    }}>{on ? '✓' : ''}</span>
  </button>
);
}

// Bulan mulai penagihan (settings.iuran_mulai). Tidak ditawarkan lagi bila iuran sudah pernah dibayar.
const bulanIni = () => localDateStr(new Date()).slice(0, 7);
const bulanDepan = () => {
  const now = new Date();
  return localDateStr(new Date(now.getFullYear(), now.getMonth() + 1, 1)).slice(0, 7);
};
const batasBulan = () => `${new Date().getFullYear() + 1}-12`;
const bulanSah = value => /^\d{4}-(0[1-9]|1[0-2])$/.test(String(value || '')) && value <= batasBulan();
const adaIuranDibayar = txns => (txns || []).some(t => t?.jenis_txn === 'IURAN');

function BulanMulai({ value, onChange }) {
  return (
    <div style={{ border: '1px solid #e2e8f0', borderRadius: 16, padding: 12, background: '#f8fafc' }}>
      <label htmlFor="onb-bulan-mulai" style={{ display: 'block', fontSize: 14, fontWeight: 800, color: '#0f172a' }}>Iuran ditagih mulai bulan apa?</label>
      <div style={{ display: 'flex', gap: 8, margin: '8px 0', flexWrap: 'wrap' }}>
        {[bulanIni(), bulanDepan()].map(bulan => (
          <button
            key={bulan} type="button" aria-pressed={value === bulan}
            className={`btn-sm ${value === bulan ? 'btn-primary' : 'btn-ghost'}`}
            onClick={() => onChange(bulan)}
          >
            {fmtMonth(bulan)}
          </button>
        ))}
      </div>
      <input id="onb-bulan-mulai" type="month" value={value} max={batasBulan()} onChange={e => onChange(e.target.value)} style={{ width: '100%' }} />
      <div style={{ fontSize: 12, color: '#64748b', marginTop: 6 }}>Bulan sebelumnya tidak dihitung sebagai tunggakan.</div>
    </div>
  );
}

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
    <div>
      <SheetHeader title="Sudah punya catatan kas?" onClose={closeModal} />
      <FiturOption on={asal === 'nol'} locked={adaSaldoAwal} onClick={() => { setAsal('nol'); setError(''); }} icon="🌱" title="Mulai dari nol" desc={adaSaldoAwal ? 'Tidak bisa dipilih lagi karena saldo awal sudah dicatat' : 'Belum ada uang kas dan belum ada catatan'} />
      <FiturOption on={asal === 'lama'} onClick={() => { setAsal('lama'); setError(''); }} icon="📒" title="Lanjut dari catatan lama" desc="Sudah ada uang kas, buku, Excel, atau aplikasi lain" />
      {asal === 'lama' && (
        <div style={{ background: '#fffbeb', border: '1px solid #fde68a', borderRadius: 16, padding: 12, marginBottom: 10, fontSize: 13, lineHeight: 1.5, color: '#78350f' }}>
          <strong>Catatan lama tidak perlu diketik ulang.</strong> Cukup isi saldo akhirnya di langkah berikutnya. Warga yang masih menunggak iuran ditandai belakangan, setelah namanya masuk.
        </div>
      )}
      {asal === 'lama' && (
        <div style={{ border: '1px solid #e2e8f0', borderRadius: 16, padding: 12, background: '#f8fafc', marginBottom: 10 }}>
          <label htmlFor="onb-bulan-pindah" style={{ display: 'block', fontSize: 14, fontWeight: 800, color: '#0f172a' }}>Mau beralih dicatat di DANAWARGA mulai bulan apa?</label>
          <div style={{ display: 'flex', gap: 8, margin: '8px 0', flexWrap: 'wrap' }}>
            {[['Bulan ini', bulanPindah[12]], ['Bulan depan', bulanPindah[13]]].map(([label, b]) => (
              <button key={b} type="button" aria-pressed={mulai.slice(0, 7) === b} className={`btn-sm ${mulai.slice(0, 7) === b ? 'btn-primary' : 'btn-ghost'}`} style={{ minHeight: 44 }} onClick={() => pilihMulai(tanggalPindah(b))}>{label}, {fmtMonth(b)}</button>
            ))}
          </div>
          <select id="onb-bulan-pindah" value={mulai.slice(0, 7)} onChange={e => pilihMulai(tanggalPindah(e.target.value))} style={{ width: '100%', minHeight: 46, fontSize: 16 }}>
            <option value="">Pilih bulan</option>
            {mulai && !bulanPindah.includes(mulai.slice(0, 7)) && <option value={mulai.slice(0, 7)}>{fmtMonth(mulai.slice(0, 7))}</option>}
            {bulanPindah.map(b => <option key={b} value={b}>{fmtMonth(b)}</option>)}
          </select>
          {mulaiSah(mulai) && (
            <div style={{ fontSize: 13, color: '#334155', lineHeight: 1.5, marginTop: 8 }}>
              Buku lama ditutup <strong>{fmtDateLong(batasBuku(mulai))}</strong>. Uang masuk dan keluar sejak <strong>{fmtDateLong(mulai)}</strong> dicatat di sini.
              {!mulai.endsWith('-01') && <> Yang sebelumnya tidak perlu dicatat ulang. Warga yang sudah bayar iuran {fmtMonth(mulai.slice(0, 7))} di buku lama ditandai lunas setelah namanya masuk.</>}
              {adaSaldoAwal && mulaiAwal && mulai !== mulaiAwal && <div role="alert" style={{ marginTop: 6, color: '#92400e', fontWeight: 700 }}>Saldo awal sudah dicatat memakai buku sampai {fmtDateLong(batasBuku(mulaiAwal))} dan tidak ikut berubah.</div>}
            </div>
          )}
        </div>
      )}
      <div style={errorStyle} role="alert">{error}</div>
      <button type="button" className="btn-primary btn-block" onClick={save}>Simpan</button>
    </div>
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
    <div>
      <SheetHeader title="Atur iuran bulanan" onClose={closeModal} />
      <p style={{ ...hintStyle, margin: '0 0 12px' }}>
        Tulis semua iuran yang ditarik tiap bulan. Nominal masih bisa dibedakan per warga nanti.
      </p>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        {rows.map((row, index) => {
          const isSaved = savedIds.has(row.id) && !row._new;
          return (
            <div key={row.id} style={{ border: '1px solid #e2e8f0', borderRadius: 16, padding: 12, background: '#f8fafc' }}>
              <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                <input
                  type="text"
                  value={row.nama}
                  placeholder="Iuran Sampah"
                  aria-label="Nama iuran"
                  onChange={e => update(index, 'nama', e.target.value)}
                  style={{ flex: 1 }}
                />
                {!isSaved && rows.length > 1 && (
                  <button type="button" className="btn-sm btn-ghost" aria-label="Hapus iuran" onClick={() => removeRow(index)}>🗑️</button>
                )}
              </div>
              <div style={{ display: 'flex', gap: 8, marginTop: 8, flexWrap: 'wrap' }}>
                <div style={{ flex: '1 1 120px' }}>
                  <div style={{ fontSize: 12, color: '#64748b', marginBottom: 4 }}>Per bulan (Rp)</div>
                  <RupiahInput
                    value={row.nominal_default || ''}
                    placeholder="20.000"
                    aria-label="Nominal per bulan"
                    onChange={e => update(index, 'nominal_default', Number(e.target.value) || 0)}
                  />
                </div>
                <div style={{ flex: '1.3 1 150px', alignSelf: 'center' }}>
                  <KasIuran iuran={row} jenisIuran={rows} funds={funds} txns={txns} onChange={id => update(index, 'fund_id', id)} />
                </div>
              </div>
            </div>
          );
        })}
      </div>
      <button type="button" className="btn-ghost btn-block" style={{ marginTop: 10 }} onClick={addRow}>+ Tambah jenis iuran</button>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 10, fontSize: 14 }}>
        <span style={{ color: '#64748b' }}>Total per warga per bulan</span>
        <strong>{fmt(total)}</strong>
      </div>
      {tanyaBulan && <div style={{ marginTop: 12 }}><BulanMulai value={bulan} onChange={v => { setBulan(v); setError(''); }} /></div>}
      {saranBulan && !adaIuranDibayar(txns) && <p style={{ ...hintStyle, margin: '12px 0 0' }}>Ditagih mulai {fmtMonth(settings?.iuran_mulai || saranBulan)}. Yang menunggak atau bayar di muka diatur setelah nama warganya masuk.</p>}
      <div style={errorStyle}>{error}</div>
      <button type="button" className="btn-primary btn-block" onClick={save}>Simpan</button>
      <button
        type="button"
        className="btn-ghost btn-block"
        style={{ marginTop: 8, fontSize: 13 }}
        onClick={() => { closeModal(); navigateTo?.('/settings?tab=finansial'); }}
      >
        Pengaturan lengkap →
      </button>
    </div>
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
    return <button type="button" className="btn-ghost btn-block" style={{ marginTop: 4 }} onClick={() => setBuka(true)}>+ Tambah kas lain</button>;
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
    <div data-sibuk={menyimpan} style={{ border: '1px solid #e2e8f0', borderRadius: 16, padding: 12, background: '#f8fafc', marginTop: 4 }}>
      <label htmlFor="onb-nama-dompet" style={{ display: 'block', fontSize: 14, fontWeight: 800, color: '#0f172a', marginBottom: 6 }}>Nama kas baru</label>
      <input id="onb-nama-dompet" type="text" value={nama} maxLength={40} placeholder="Kas Sosial" onChange={e => { setNama(e.target.value); setError(''); }} style={{ width: '100%' }} />
      <div style={{ ...hintStyle, fontSize: 12, marginTop: 6 }}>Untuk uang di luar iuran bulanan, misalnya Kas Sosial atau dana 17-an.</div>
      <div style={errorStyle} role="alert">{error}</div>
      <button type="button" className="btn-primary btn-block" disabled={menyimpan} style={{ opacity: menyimpan ? 0.6 : 1 }} onClick={simpan}>
        {menyimpan ? 'Menyimpan…' : 'Buat dan isi saldonya'}
      </button>
    </div>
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
      <div style={{ marginTop: 12, padding: '10px 12px', borderRadius: 14, background: '#f0fdf4', border: '1px solid #bbf7d0', fontSize: 13, lineHeight: 1.6, color: '#14532d' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10 }}><span>💵 Tunai di tangan</span><strong>{fmt(data.tunai)}</strong></div>
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10 }}><span>🏦 Di bank</span><strong>{fmt(data.bank)}</strong></div>
        <div style={{ fontSize: 12 }}>
          {beda > 0 ? `${fmt(beda)} belum disebut tempatnya. Lengkapi di Dashboard, Kas & Bank, Kelola, lalu Cocokkan.` : 'Samakan dengan uang dan rekening Anda. Rinciannya di Dashboard, Kas & Bank.'}
        </div>
      </div>
    );
  }
  if (total <= 0 || (aktif && (!data || data.gagal))) return null;

  if (!buka) {
    return (
      <button type="button" aria-expanded="false" onClick={() => setBuka(true)} style={{ display: 'block', width: '100%', textAlign: 'left', minHeight: 48, marginTop: 12, padding: '10px 12px', borderRadius: 14, border: '1px dashed #cbd5e1', background: '#fff', cursor: 'pointer' }}>
        <span style={{ display: 'block', fontSize: 14, fontWeight: 700, color: '#334155' }}>Pisahkan uang tunai dan bank ›</span>
        <span style={{ display: 'block', fontSize: 12, color: '#64748b', marginTop: 2 }}>Tidak wajib, boleh nanti.</span>
      </button>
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
    <div data-sibuk={sibuk} style={{ border: '1px solid #e2e8f0', borderRadius: 16, padding: 12, background: '#f8fafc', marginTop: 12 }}>
      <div style={{ fontSize: 15, fontWeight: 800, color: '#0f172a' }}>Uangnya sekarang di mana?</div>
      <div style={{ ...hintStyle, margin: '2px 0 10px' }}>Total semua kas {fmt(total)}. Setelah diisi, setiap uang masuk dan keluar perlu dipilih tunai atau transfer.</div>
      <TempatUang total={total} nilai={nilai} onChange={v => { setNilai(v); setError(''); }} idAwalan="onb-uang" />
      {error && <div style={errorStyle} role="alert">{error}</div>}
      <button type="button" className="btn-primary btn-block" style={{ marginTop: 10, opacity: sah && !sibuk ? 1 : 0.5 }} disabled={!sah || sibuk} onClick={simpan}>{sibuk ? 'Menyimpan…' : 'Simpan tunai dan bank'}</button>
      <button type="button" className="btn-ghost btn-block" style={{ marginTop: 8 }} disabled={sibuk} onClick={() => setBuka(false)}>Nanti saja</button>
    </div>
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

  return (
    <div>
      <SheetHeader title={lama ? 'Isi saldo akhir buku lama' : 'Catat uang kas saat ini'} onClose={closeModal} />
      {batas ? (
        <div style={{ background: '#fffbeb', border: '1px solid #fde68a', borderRadius: 14, padding: '10px 12px', marginBottom: 6, fontSize: 13, lineHeight: 1.5, color: '#78350f' }}>
          <strong>Pakai saldo buku sampai {fmtDateLong(batas)}.</strong>{' '}
          {belumTutup
            ? 'Bukunya belum ditutup. Isi saldonya setelah tanggal itu, atau ubah bulannya di langkah "Sudah punya catatan kas?".'
            : `Transaksi mulai ${fmtDateLong(catatan.mulaiTanggal)} dicatat di sini, sekali saja.`}
        </div>
      ) : (
        <p style={{ ...hintStyle, margin: '0 0 8px' }}>{lama ? 'Isi saldo akhir di buku untuk tiap kas.' : 'Isi uang yang sudah ada di tiap kas.'}</p>
      )}
      {list.filter(f => f.id !== 'SP').length > 1 && <p style={{ ...hintStyle, margin: '0 0 8px' }}>Kalau di buku cuma ada satu saldo, isi di satu kas saja.</p>}
      <div>
        {list.map(fund => {
          const opening = openingByFund.get(fund.id);
          const sp = fund.id === 'SP';
          const jawaban = status[fund.id];
          const bolehKosong = kasBolehKosong(fund.id, list);
          const teks = opening !== undefined ? `✓ Saldo awal ${fmt(opening)}`
            : sp ? 'Tidak diisi totalnya di sini. Tabungan dan pinjaman dicatat per nama warga.'
              : jawaban === 'nol' ? '✓ Memang nol' : jawaban === 'tunggu' ? 'Belum tahu, diisi nanti' : bolehKosong ? 'Boleh dikosongkan' : 'Belum diisi';
          const beres = opening !== undefined || jawaban === 'nol';
          return (
            <div key={fund.id} style={{ padding: '12px 0', borderTop: '1px solid #f1f5f9' }}>
              <div style={{ fontSize: 14, fontWeight: 700, color: '#0f172a' }}>{fund.nama || fund.id}</div>
              {fund.utama && <div style={{ ...hintStyle, fontSize: 12 }}>Kas utama. Uang masuk biasa tercatat di sini.</div>}
              <div style={{ fontSize: 12, lineHeight: 1.45, color: beres ? '#15803d' : sp || jawaban === 'tunggu' ? '#92400e' : '#64748b', fontWeight: beres ? 700 : 400 }}>{teks}</div>
              {opening === undefined && !sp && !belumTutup && (
                <div role="group" aria-label={`Saldo ${fund.nama || fund.id}`} style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 8 }}>
                  {FINANCIAL_BALANCE_ADMIN_ENABLED && <button type="button" className={`btn-sm ${jawaban || bolehKosong ? 'btn-ghost' : 'btn-primary'}`} onClick={() => isi(fund.id)}>Isi jumlah</button>}
                  {[['nol', 'Memang nol'], ['tunggu', 'Belum tahu']].map(([nilai, label]) => (
                    <button key={nilai} type="button" aria-pressed={jawaban === nilai} className={`btn-sm ${jawaban === nilai ? 'btn-primary' : 'btn-ghost'}`} onClick={() => jawab(fund.id, jawaban === nilai ? '' : nilai)}>{label}</button>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>
      {FINANCIAL_BALANCE_ADMIN_ENABLED && !isMasjid(settings) && !belumTutup && <TambahDompet tanggal={batas} />}
      {!belumTutup && <TempatKas tenant={activeCommunityId} />}
      <p style={{ ...hintStyle, fontSize: 12, margin: '10px 0 12px' }}>🔒 Saldo awal hanya bisa dicatat sekali per kas.</p>
      {ringkas.lengkap || !list.some(f => f.id !== 'SP') ? (
        <button type="button" className="btn-primary btn-block" onClick={() => { onDone({ kas: true }); closeModal(); }}>Selesai</button>
      ) : (
        <button type="button" className="btn-ghost btn-block" onClick={closeModal}>Lanjutkan nanti</button>
      )}
    </div>
  );
}

// ── "Apakah ada simpan pinjam?" dijawab Ada: baru mulai atau sudah berjalan. Memilih langsung menyalakan fiturnya ──
function SpSheet({ onDone, asal }) {
  const { setSettings, closeModal, setToast } = useAppStore(useShallow(s => ({ setSettings: s.setSettings, closeModal: s.closeModal, setToast: s.setToast })));
  const pilih = sp => {
    setSettings(prev => ({ ...prev, sp_aktif: true }));
    onDone({ sp });
    closeModal();
    setToast('Simpan Pinjam aktif');
  };
  return (
    <div>
      <SheetHeader title="Simpan pinjamnya bagaimana?" onClose={closeModal} />
      <FiturOption on={asal === 'baru'} onClick={() => pilih('baru')} icon="🌱" title="Baru mulai" desc="Belum ada tabungan atau pinjaman warga" />
      <FiturOption on={asal === 'lama'} onClick={() => pilih('lama')} icon="📒" title="Sudah berjalan" desc="Ada tabungan atau pinjaman di buku lama" />
    </div>
  );
}

// ── Memindahkan simpan pinjam yang sudah berjalan: warga, tabungan, pinjaman, lalu uangnya dicocokkan ──
// Daftar untuk dicocokkan dengan buku sebelum tabungan atau pinjaman dinyatakan sudah semua.
function PeriksaSp({ jenis, daftar, selesai, onClose, onKembali, onYakin }) {
  const atas = useRef(null);
  useEffect(() => { atas.current?.scrollIntoView({ block: 'start' }); }, []);
  const { sudah, belum, total } = daftar;
  const punya = sudah.filter(x => x.jumlah > 0).length;
  const baris = { display: 'flex', justifyContent: 'space-between', gap: 10, padding: '8px 0', borderTop: '1px solid #f1f5f9', fontSize: 14, color: '#0f172a' };
  return (
    <div ref={atas}>
      <SheetHeader title={`Periksa ${jenis}`} onClose={onClose} />
      <p style={{ ...hintStyle, margin: '0 0 12px' }}>Cocokkan nama dan jumlahnya dengan buku lama.</p>
      <div style={{ fontSize: 14, fontWeight: 800, color: '#0f172a', marginBottom: 6 }}>Sudah dicatat: {sudah.length} warga</div>
      {sudah.map(x => (
        <div key={x.id} style={baris}>
          <span style={{ minWidth: 0, overflowWrap: 'anywhere' }}>{x.nama}</span>
          <span style={{ fontWeight: 700, whiteSpace: 'nowrap', color: x.jumlah > 0 ? '#0f172a' : '#64748b' }}>{x.jumlah > 0 ? fmt(x.jumlah) : 'Tidak punya'}</span>
        </div>
      ))}
      {sudah.length > 0 && <div style={{ ...baris, fontWeight: 800 }}><span>{jenis === 'tabungan' ? 'Total tabungan' : 'Total sisa pinjaman'}</span><span style={{ whiteSpace: 'nowrap' }}>{fmt(total)}</span></div>}
      {belum.length > 0 && (
        <div style={{ marginTop: 14 }}>
          <div style={{ fontSize: 14, fontWeight: 800, color: '#92400e' }}>Belum dicatat: {belum.length} warga</div>
          <div style={{ fontSize: 13, color: '#475569', lineHeight: 1.6, marginTop: 4, overflowWrap: 'anywhere' }}>{belum.join(', ')}</div>
        </div>
      )}
      {selesai ? <button type="button" className="btn-ghost btn-block" style={{ marginTop: 16 }} onClick={onKembali}>Kembali</button> : (
        <div style={{ marginTop: 16, padding: 12, borderRadius: 14, background: '#fffbeb', border: '1px solid #fde68a' }}>
          <div style={{ fontSize: 15, fontWeight: 800, color: '#92400e' }}>{punya ? 'Yakin sudah semua?' : `Yakin tidak ada ${jenis}?`}</div>
          {belum.length > 0 && <div style={{ fontSize: 13, color: '#78350f', lineHeight: 1.5, marginTop: 2 }}>{belum.length} warga yang belum dicatat dianggap tidak punya {jenis}.</div>}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginTop: 10 }}>
            <button type="button" className="btn-ghost" onClick={onKembali}>Belum</button>
            <button type="button" className="btn-primary" onClick={onYakin}>Ya, yakin</button>
          </div>
        </div>
      )}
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
    setHitungLagi(false);
    setAda('');
    setId(crypto.randomUUID());
    setError(h.pesan || '');
  };

  if (batas > todayStr()) return (
    <div>
      <SheetHeader title="Pindahkan simpan pinjam" onClose={closeModal} />
      <p style={{ ...hintStyle, margin: '0 0 14px' }}>Buku lamanya belum ditutup. Pindahkan setelah {fmtDateLong(batas)}, supaya tabungan dan pinjamannya tidak berubah lagi.</p>
      <button type="button" className="btn-primary btn-block" onClick={closeModal}>Paham</button>
    </div>
  );

  // penanda = nama tanda "Sudah semua" langkah itu; langkah 4 terbuka setelah tabungan dan pinjaman sama-sama ditandai.
  const langkah = (no, judul, ket, tombol, onClick, penanda, label) => {
    const beres = penanda && (pernah || flags[penanda]);
    return (
      <div style={{ padding: '12px 0', borderTop: '1px solid #f1f5f9' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <span style={{ width: 26, height: 26, borderRadius: '50%', flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 13, fontWeight: 800, background: beres ? '#dcfce7' : '#f1f5f9', color: beres ? '#15803d' : '#334155' }}>{beres ? '✓' : no}</span>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: 14, fontWeight: 700, color: '#0f172a' }}>{judul}</div>
            <div style={{ fontSize: 12, color: '#64748b', lineHeight: 1.45 }}>{ket}</div>
          </div>
          <button type="button" className="btn-sm btn-ghost" style={{ flexShrink: 0 }} onClick={onClick}>{tombol}</button>
        </div>
        {penanda && (
          <button type="button" className="btn-sm btn-ghost btn-block" style={{ marginTop: 10, minHeight: 44 }} onClick={() => setYakin(penanda)}>{beres ? 'Lihat daftarnya' : label}</button>
        )}
      </div>
    );
  };
  const hitungan = (label, nilai, tebal) => (
    <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, fontSize: 13, padding: '2px 0', color: '#334155' }}>
      <span>{label}</span><span style={{ fontWeight: tebal ? 800 : 600, whiteSpace: 'nowrap' }}>{fmt(nilai)}</span>
    </div>
  );

  if (yakin) {
    const jenis = yakin === 'spTabungan' ? 'tabungan' : 'pinjaman';
    return (
      <PeriksaSp key={yakin} jenis={jenis} daftar={daftarPeriksaSp(jenis, { wargaList, txns, loans, nol: flags.spNol })}
        selesai={pernah || !!flags[yakin]} onClose={closeModal} onKembali={() => setYakin('')}
        onYakin={() => { setYakin(''); tandai({ [yakin]: true }); }} />
    );
  }

  return (
    <div data-sibuk={sibuk}>
      <SheetHeader title="Pindahkan simpan pinjam" onClose={closeModal} />
      <p style={{ ...hintStyle, margin: '0 0 8px' }}>Kerjakan berurutan. Boleh dicicil, yang sudah dicatat tidak hilang.</p>
      {langkah(1, 'Masukkan semua warga', `${warga} orang sudah masuk`, 'Buka', () => { closeModal(); navigateTo?.('/warga'); })}
      {langkah(2, 'Catat tabungan tiap warga', <>
        {r.penabung ? `${r.penabung} warga, total ${fmt(r.tabungan)}` : 'Saldo terakhir di buku'}
        {!pernah && !flags.spTabungan && (r.penabung > 0 || flags.spNol?.length > 0) && belumTabung.length > 0 && (
          <span style={{ display: 'block', color: '#92400e' }}>Belum dicatat: {belumTabung.slice(0, 5).join(', ')}{belumTabung.length > 5 ? `, dan ${belumTabung.length - 5} lainnya` : ''}</span>
        )}
      </>, 'Catat', () => buka('tabungan_lama'), 'spTabungan', r.penabung || flags.spNol?.length ? (belumTabung.length ? 'Sudah semua, yang lain tidak punya tabungan' : 'Sudah semua') : 'Tidak ada tabungan')}
      {langkah(3, 'Catat pinjaman yang belum lunas', r.peminjam ? `${r.peminjam} warga, sisa ${fmt(r.dipinjam)}` : 'Yang masih punya sisa pinjaman', 'Catat', () => buka('pinjaman_awal'), 'spPinjaman', r.peminjam ? 'Sudah semua' : 'Tidak ada pinjaman')}
      <div style={{ borderTop: '1px solid #f1f5f9', padding: '12px 0' }}>
        <div style={{ fontSize: 14, fontWeight: 700, color: '#0f172a' }}>4. Hitung uang yang dipegang</div>
        {!hitung && !pernah && (
          <>
            <div style={{ ...hintStyle, marginTop: 4 }}>🔒 Terbuka setelah semua tabungan dan pinjaman selesai dicatat.</div>
            <button type="button" className="btn-ghost btn-block" style={{ marginTop: 12 }} onClick={closeModal}>Lanjutkan nanti</button>
          </>
        )}
        {!hitung && pernah && (
          <>
            <div style={{ fontSize: 13, color: '#15803d', fontWeight: 700, marginTop: 4 }}>✓ Sudah dihitung. Uang simpan pinjam {fmt(r.menurut)}</div>
            {error && <div style={{ ...errorStyle, color: '#92400e' }} role="status">{error}</div>}
            {!sibuk && <TempatKas tenant={tenant} />}
            <button type="button" className="btn-primary btn-block" style={{ marginTop: 12 }} onClick={closeModal}>Selesai</button>
            <button type="button" className="btn-ghost btn-block" style={{ marginTop: 8 }} onClick={() => { setHitungLagi(true); setError(''); }}>Hitung ulang</button>
          </>
        )}
        {hitung && (
          <>
            {status === 'terlewat' && <div style={{ fontSize: 13, color: '#92400e', fontWeight: 700, marginTop: 4 }}>Ada catatan lama yang baru masuk. Hitung ulang uangnya.</div>}
            <div style={{ ...hintStyle, marginTop: 4 }}>
              {!pernah && r.menurut === r.tabungan - r.dipinjam ? `Tabungan ${fmt(r.tabungan)}, dipinjam ${fmt(r.dipinjam)}. ` : ''}
              {r.menurut >= 0 ? <>{pernah ? 'Menurut catatan sekarang' : 'Seharusnya'} ada <b style={{ color: '#0f172a' }}>{fmt(r.menurut)}</b>.</> : 'Pinjamannya lebih besar dari tabungannya. Itu wajar kalau sebagian uangnya dari kas atau jasa.'}
            </div>
            <label htmlFor="onb-sp-ada" style={{ display: 'block', fontSize: 14, fontWeight: 700, color: '#0f172a', lineHeight: 1.45, margin: '10px 0 8px' }}>Berapa uang simpan pinjam yang benar-benar dipegang sekarang? Tunai ditambah bank.</label>
            <RupiahInput id="onb-sp-ada" value={ada} placeholder="0" onChange={e => { setAda(e.target.value); setTempat({ tunai: '', bank: '' }); setError(''); }} />
            {ada !== '' && (
              <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: 14, padding: 12, marginTop: 10 }}>
                {hitungan('Uang yang dipegang', Number(ada))}
                {hitungan('Menurut catatan', r.menurut)}
                {hitungan(selisih < 0 ? 'Kurang' : 'Selisih', Math.abs(selisih), true)}
                <div style={{ fontSize: 12, lineHeight: 1.5, marginTop: 6, color: selisih < 0 && !pernah ? '#b91c1c' : '#475569' }}>
                  {pernah && selisih !== 0 ? `Catatan kas simpan pinjam ${selisih < 0 ? 'dikurangi' : 'ditambah'} ${fmt(Math.abs(selisih))} supaya sama dengan uangnya. Tercatat sebagai penyesuaian saldo.`
                    : selisih < 0 ? 'Uangnya kurang dari catatan. Periksa lagi tabungan dan pinjamannya di buku lama.'
                    : selisih > 0 ? 'Selisih ini dicatat sebagai saldo awal kas simpan pinjam, misalnya dari jasa atau bunga yang terkumpul.'
                      : 'Sudah cocok. Tidak ada yang perlu ditambahkan.'}
                </div>
              </div>
            )}
            {perluTempat && selisih >= 0 && (
              <div style={{ marginTop: 12 }}>
                <div style={{ fontSize: 14, fontWeight: 700, color: '#0f172a', marginBottom: 6 }}>Uangnya sekarang di mana?</div>
                <TempatUang total={Number(ada)} nilai={tempat} onChange={setTempat} idAwalan="onb-sp" />
              </div>
            )}
            <div style={errorStyle} role="alert">{error}</div>
            <button type="button" className="btn-primary btn-block" style={{ opacity: bisa && !sibuk ? 1 : 0.5 }} disabled={!bisa || sibuk} onClick={simpan}>{sibuk ? 'Menyimpan…' : 'Simpan'}</button>
            {!pernah && <button type="button" className="btn-ghost btn-block" style={{ marginTop: 8 }} disabled={sibuk} onClick={() => { tandai({ spTabungan: false, spPinjaman: false }); setAda(''); }}>Masih ada yang belum dicatat</button>}
            <button type="button" className="btn-ghost btn-block" style={{ marginTop: 8 }} disabled={sibuk} onClick={closeModal}>Lanjutkan nanti</button>
          </>
        )}
      </div>
    </div>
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
  return (
    <div>
      <SheetHeader title="Arisannya bagaimana?" onClose={closeModal} />
      <FiturOption on={false} onClick={() => pilih('baru')} icon="🌱" title="Baru mulai" desc="Belum ada yang pernah dapat" />
      <FiturOption on={false} onClick={() => pilih('lama')} icon="🔄" title="Sudah berjalan" desc="Sebagian peserta sudah pernah dapat" />
    </div>
  );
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
    <div>
      <SheetHeader title="Atur aturan pinjaman" onClose={closeModal} />
      <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: 16, padding: 14, marginBottom: 14 }}>
        <div style={{ fontSize: 13, fontWeight: 800, color: '#334155', marginBottom: 6 }}>Aturan bawaan</div>
        <ul style={{ margin: 0, paddingLeft: 18, ...hintStyle }}>
          <li>Warga mengajukan pinjaman lewat aplikasi</li>
          <li>Pinjaman baru cair setelah disetujui admin</li>
          <li>Cicilan paling lama {maxCicilan} bulan</li>
        </ul>
      </div>
      <button type="button" className="btn-primary btn-block" onClick={() => { onDone({ pinjaman: true }); closeModal(); }}>
        Pakai aturan bawaan
      </button>
      <button
        type="button"
        className="btn-ghost btn-block"
        style={{ marginTop: 8 }}
        onClick={() => { onDone({ pinjaman: true }); closeModal(); navigateTo?.('/settings?tab=pinjaman'); }}
      >
        Atur sendiri di Setting
      </button>
    </div>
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
    action: spOn ? 'Ubah' : 'Ada', onClick: () => openSheet(SpSheet, 'onboarding_sp', { asal: spJawab }),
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
