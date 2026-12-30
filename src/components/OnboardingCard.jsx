// Kartu "Mulai di sini" untuk admin komunitas baru (onboarding).
// Semua langkah dicentang otomatis dari data. Tidak ada SQL baru dan tidak menyentuh saldo:
// - asal catatan -> penanda lokal; bulan mulai iuran -> settings.iuran_mulai
// - pilih fitur  -> settings.sp_aktif / arisan_aktif
// - iuran        -> settings.jenis_iuran (dompet baru dibuat saldo 0 lewat buildFundsFromSettings)
// - saldo awal   -> membuka form resmi 'saldo_awal_admin' (RPC ledger, sekali per kas)
// - pinjaman     -> pakai aturan bawaan (penanda lokal) atau buka Setting tab pinjaman
// - arisan       -> halaman Arisan
// - ajak warga   -> halaman Undang (paling akhir)
import { isIuranAktif } from '../lib/fiturKomunitas';
import { danaMasjid, isMasjid } from '../lib/masjid';
import DanaMasjidSheet from './masjid/DanaMasjidSheet';
import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import useAppStore from '../store/appStore';
import { useShallow } from 'zustand/react/shallow';
import { fmt, fmtDateLong, fmtMonth, localDateStr, todayStr } from '../utils';
import { batasBuku, cocokkanUang, kasBolehKosong, mulaiSah, pilihanMulai, ringkasKas } from '../lib/pindahBuku';
import { sync } from '../lib/supabaseSync';
import { FINANCIAL_BALANCE_ADMIN_ENABLED } from '../config/featureFlags';
import RupiahInput from './RupiahInput';
import { readOnboardingFlags, simpanTinggiKartu, tinggiKartu, writeOnboardingFlags } from '../lib/onboardingFlags';
import { simpanDompet } from '../lib/dompetBaru';
import { buatIdKas, kasIuranBaru, namaDompetAda } from '../lib/kasIuran';
import KasIuran from './KasIuran';
import { buildInvite, copyText } from '../lib/inviteLink';
import useAuthStore from '../store/authStore';
import { TUTORIAL_PLAYLIST_URL } from '../lib/tutorial';

const RED = '#e11d48';
const OPENING = 'SALDO_AWAL';

const isArchived = fund => String(fund?.nama || '').trim().toLowerCase().startsWith('arsip -');

// Dompet yang dipakai untuk saldo awal (mirip pilihan di form saldo awal).
const kasFunds = (funds, settings) => {
  const iuranFundIds = new Set((settings?.jenis_iuran || []).map(j => j?.fund_id).filter(Boolean));
  return (funds || []).filter(fund => {
    if (!fund?.id || isArchived(fund) || fund.arisan_id) return false;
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
  const [bulan, setBulan] = useState(settings?.iuran_mulai || bulanIni());
  const [error, setError] = useState('');
  const tanyaBulan = asal === 'lama' && isIuranAktif(settings) && !adaIuranDibayar(txns);

  const save = () => {
    if (!asal) return setError('Pilih salah satu dulu');
    if (asal === 'lama' && !mulaiSah(mulai)) return setError('Pilih tanggal mulai mencatat di sini');
    if (tanyaBulan && !bulanSah(bulan)) return setError('Pilih bulan mulai iuran');
    if (tanyaBulan && bulan !== settings?.iuran_mulai) setSettings(prev => ({ ...prev, iuran_mulai: bulan }));
    onDone(asal === 'lama' ? { asal, mulaiTanggal: mulai } : { asal });
    closeModal();
  };
  // Bulan iuran ikut tanggal mulai, tetap bisa diganti di bawahnya.
  const pilihMulai = value => {
    setMulai(value);
    if (mulaiSah(value) && bulanSah(value.slice(0, 7))) setBulan(value.slice(0, 7));
    setError('');
  };

  return (
    <div>
      <SheetHeader title="Sudah punya catatan kas?" onClose={closeModal} />
      <FiturOption on={asal === 'nol'} locked={adaSaldoAwal} onClick={() => { setAsal('nol'); setError(''); }} icon="🌱" title="Mulai dari nol" desc={adaSaldoAwal ? 'Tidak bisa dipilih lagi karena saldo awal sudah dicatat' : 'Belum ada uang kas dan belum ada catatan'} />
      <FiturOption on={asal === 'lama'} onClick={() => { setAsal('lama'); setError(''); }} icon="📒" title="Lanjut dari catatan lama" desc="Sudah ada uang kas, buku, Excel, atau aplikasi lain" />
      {asal === 'lama' && (
        <div style={{ background: '#fffbeb', border: '1px solid #fde68a', borderRadius: 16, padding: 12, marginBottom: 10, fontSize: 13, lineHeight: 1.5, color: '#78350f' }}>
          <strong>Catatan lama tidak perlu diketik ulang.</strong> Cukup isi saldo akhirnya di langkah berikutnya. Tunggakan lama tetap di buku lama. Kalau nanti dibayar, catat uangnya sebagai pemasukan Lain-lain.
        </div>
      )}
      {asal === 'lama' && (
        <div style={{ border: '1px solid #e2e8f0', borderRadius: 16, padding: 12, background: '#f8fafc', marginBottom: 10 }}>
          <label htmlFor="onb-tanggal-mulai" style={{ display: 'block', fontSize: 14, fontWeight: 800, color: '#0f172a' }}>Mulai mencatat di sini tanggal berapa?</label>
          <div style={{ display: 'flex', gap: 8, margin: '8px 0', flexWrap: 'wrap' }}>
            {pilihanMulai().map(tanggal => (
              <button key={tanggal} type="button" aria-pressed={mulai === tanggal} className={`btn-sm ${mulai === tanggal ? 'btn-primary' : 'btn-ghost'}`} onClick={() => pilihMulai(tanggal)}>
                {tanggal === todayStr() ? 'Hari ini' : fmtDateLong(tanggal)}
              </button>
            ))}
          </div>
          <input id="onb-tanggal-mulai" type="date" value={mulai} onChange={e => pilihMulai(e.target.value)} style={{ width: '100%' }} />
          {mulaiSah(mulai) && (
            <div style={{ fontSize: 13, color: '#334155', lineHeight: 1.5, marginTop: 8 }}>
              Buku lama sampai <strong>{fmtDateLong(batasBuku(mulai))}</strong>. DANAWARGA mulai <strong>{fmtDateLong(mulai)}</strong>.
            </div>
          )}
        </div>
      )}
      {tanyaBulan && <BulanMulai value={bulan} onChange={v => { setBulan(v); setError(''); }} />}
      <div style={errorStyle} role="alert">{error}</div>
      <button type="button" className="btn-primary btn-block" onClick={save}>Simpan</button>
    </div>
  );
}

// ── Pop-up 1: pilih fitur ─────────────────────────────────────────────────
function FiturSheet({ onDone }) {
  const { settings, setSettings, loans, arisans, closeModal, setToast } = useAppStore(useShallow(s => ({
    settings: s.settings, setSettings: s.setSettings, loans: s.loans, arisans: s.arisans,
    closeModal: s.closeModal, setToast: s.setToast,
  })));
  const [sp, setSp] = useState(settings?.sp_aktif === true);
  const [ar, setAr] = useState(settings?.arisan_aktif === true);
  const [iu, setIu] = useState(isIuranAktif(settings));

  const save = () => {
    const hasLoans = (loans || []).length > 0;
    const hasArisan = (arisans || []).some(a => a && a.status !== 'DELETED');
    if (settings?.sp_aktif === true && !sp && hasLoans) {
      setToast('Simpan Pinjam sudah dipakai. Untuk mematikannya, buka Setting.', 'error');
      return;
    }
    if (settings?.arisan_aktif === true && !ar && hasArisan) {
      setToast('Arisan sudah dipakai. Untuk mematikannya, buka Setting.', 'error');
      return;
    }
    setSettings(prev => ({ ...prev, iuran_aktif: iu, sp_aktif: sp, arisan_aktif: ar, ...(iu ? {} : { ll_aktif: true }) }));
    onDone({ fitur: true });
    closeModal();
    setToast('Pilihan fitur disimpan');
  };

  return (
    <div>
      <SheetHeader title="Apa saja yang mau dicatat?" onClose={closeModal} />
      <p style={{ ...hintStyle, margin: '0 0 12px' }}>Ketuk untuk memilih. Bisa diubah lagi nanti.</p>
      <FiturOption on={iu} onClick={() => setIu(v => !v)} icon="📅" title="Iuran bulanan" desc="Warga bayar iuran tiap bulan, tercatat rapi" />
      {!iu && !sp && !ar && (
        <p style={{ ...hintStyle, margin: '0 0 10px' }}>Tanpa ketiganya, aplikasi dipakai untuk kas saja: catat pemasukan, pengeluaran, dan laporan.</p>
      )}
      <FiturOption on={sp} onClick={() => setSp(v => !v)} icon="🐷" title="Simpan Pinjam" desc="Warga bisa menabung dan meminjam dari kas" />
      <FiturOption on={ar} onClick={() => setAr(v => !v)} icon="🔄" title="Arisan" desc="Kocok atau giliran, setoran tercatat" />
      <button type="button" className="btn-primary btn-block" style={{ marginTop: 6 }} onClick={save}>Simpan</button>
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
  const tanyaBulan = !adaIuranDibayar(txns);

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

const daftarKas = ({ settings, funds, txns }) => (isMasjid(settings) ? danaMasjid({ funds, txns, settings }) : kasFunds(funds, settings));
const saldoAwalPerKas = (txns, tenantId) => new Map(
  (txns || [])
    .filter(t => t?.jenis_txn === OPENING && (!t.tenant_id || t.tenant_id === tenantId))
    .map(t => [t.dana, Number(t.jumlah) || 0])
);

// Uang tunai + rekening dibanding saldo awal. Hanya menghitung, tidak ada yang disimpan ke catatan kas.
function HitungUang({ uang, onChange, ringkas, tanggal, spOn }) {
  const hasil = cocokkanUang(uang, ringkas);
  const belum = ringkas.belum.map(k => k.nama).join(', ');
  const warna = { cocok: ['#f0fdf4', '#bbf7d0', '#14532d'], beda: ['#fff1f2', '#fecdd3', '#9f1239'], lebih: ['#fff1f2', '#fecdd3', '#9f1239'], sisa: ['#fffbeb', '#fde68a', '#78350f'] }[hasil?.hasil];
  const isian = (key, label) => (
    <div style={{ flex: '1 1 120px', minWidth: 0 }}>
      <label htmlFor={`onb-uang-${key}`} style={{ display: 'block', fontSize: 12, color: '#475569', marginBottom: 4 }}>{label}</label>
      <RupiahInput id={`onb-uang-${key}`} value={uang[key] ?? ''} placeholder="0" onChange={e => onChange({ ...uang, [key]: e.target.value })} />
    </div>
  );
  return (
    <div style={{ border: '1px solid #e2e8f0', borderRadius: 16, padding: 12, background: '#f8fafc', marginTop: 12 }}>
      <div style={{ fontSize: 14, fontWeight: 800, color: '#0f172a' }}>Cocokkan uangnya</div>
      <div style={{ ...hintStyle, fontSize: 12, margin: '2px 0 8px' }}>
        Uang yang ada {tanggal ? `pada ${fmtDateLong(tanggal)}` : 'sekarang'}{spOn ? ', di luar uang simpan pinjam' : ''}. Hanya untuk menghitung, saldo tidak berubah.
      </div>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        {isian('tunai', 'Uang tunai (Rp)')}
        {isian('bank', 'Saldo rekening (Rp)')}
      </div>
      {hasil && (
        <div role="status" style={{ marginTop: 10, padding: '10px 12px', borderRadius: 12, background: warna[0], border: `1px solid ${warna[1]}`, color: warna[2], fontSize: 13, lineHeight: 1.5 }}>
          <strong>
            {hasil.hasil === 'cocok' ? `✓ Cocok, ${fmt(hasil.uang)}`
              : hasil.hasil === 'sisa' ? `Uang yang dihitung ${fmt(hasil.uang)}`
                : `Selisih ${fmt(Math.abs(hasil.selisih))}`}
          </strong>
          {hasil.hasil === 'sisa' && <div>Sudah diisi {fmt(ringkas.total)}, sisanya {fmt(hasil.selisih)}. Kas yang belum jelas: {belum || 'belum ada kas'}.</div>}
          {(hasil.hasil === 'beda' || hasil.hasil === 'lebih') && (
            <div>Uangnya {fmt(hasil.uang)}, saldo di kas {fmt(ringkas.total)}. Periksa lagi hitungan dan bukunya. Kalau saldo kasnya yang keliru, betulkan lewat Penyesuaian Saldo.</div>
          )}
        </div>
      )}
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
            ? 'Bukunya belum ditutup. Isi saldonya setelah tanggal itu, atau ubah tanggalnya di langkah "Sudah punya catatan kas?".'
            : `Transaksi mulai ${fmtDateLong(catatan.mulaiTanggal)} dicatat di sini, sekali saja.`}
        </div>
      ) : (
        <p style={{ ...hintStyle, margin: '0 0 8px' }}>{lama ? 'Isi saldo akhir di buku untuk tiap kas.' : 'Isi uang yang sudah ada di tiap kas.'}</p>
      )}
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
      {!belumTutup && <HitungUang uang={catatan.uang || {}} onChange={uang => ingat({ uang })} ringkas={ringkas} tanggal={batas} spOn={settings?.sp_aktif === true} />}
      <p style={{ ...hintStyle, fontSize: 12, margin: '10px 0 12px' }}>🔒 Saldo awal hanya bisa dicatat sekali per kas. Uang tunai dan rekening boleh tetap satu kas.</p>
      {ringkas.lengkap || !list.some(f => f.id !== 'SP') ? (
        <button type="button" className="btn-primary btn-block" onClick={() => { onDone({ kas: true }); closeModal(); }}>Selesai</button>
      ) : (
        <button type="button" className="btn-ghost btn-block" onClick={closeModal}>Lanjutkan nanti</button>
      )}
    </div>
  );
}

// ── Sebelum membuat grup arisan: putaran yang sedang berjalan tidak dipindah ke sini ──
function ArisanSheet({ onDone }) {
  const { closeModal, navigateTo } = useAppStore(useShallow(s => ({ closeModal: s.closeModal, navigateTo: s.modal?.data?.navigate })));
  const [jalan, setJalan] = useState(false);
  const buat = () => { onDone({ arisanLama: false }); closeModal(); navigateTo?.('/arisan'); };
  return (
    <div>
      <SheetHeader title="Putaran arisan sudah berjalan?" onClose={closeModal} />
      <FiturOption on={false} onClick={buat} icon="🌱" title="Belum, mulai putaran baru" desc="Buat grupnya sekarang" />
      <FiturOption on={jalan} onClick={() => setJalan(true)} icon="🔄" title="Sudah berjalan" desc="Sebagian anggota sudah pernah menang" />
      {jalan && (
        <>
          <div style={{ background: '#fffbeb', border: '1px solid #fde68a', borderRadius: 16, padding: 12, marginBottom: 10, fontSize: 13, lineHeight: 1.5, color: '#78350f' }}>
            <strong>Tuntaskan dulu putaran ini di catatan lama.</strong> Grup baru dimulai dari awal, jadi pemenang yang lama tidak ikut tercatat. Buat grupnya saat putaran berikutnya dimulai.
          </div>
          <button type="button" className="btn-primary btn-block" onClick={() => { onDone({ arisanLama: true }); closeModal(); }}>Mengerti</button>
        </>
      )}
    </div>
  );
}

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
    settings, funds, txns, loans, arisans, wargaList, activeCommunityId, setModal, setToast, communityLoadedId,
  } = useAppStore(useShallow(s => ({
    communityLoadedId: s.communityLoadedId,
    setToast: s.setToast,
    settings: s.settings, funds: s.funds, txns: s.txns, loans: s.loans, arisans: s.arisans, wargaList: s.wargaList,
    activeCommunityId: s.activeCommunityId, setModal: s.setModal,
  })));
  const [flags, setFlags] = useState(() => readOnboardingFlags(activeCommunityId));
  const [semua, setSemua] = useState(false);
  const [flagTenant, setFlagTenant] = useState(activeCommunityId);
  if (flagTenant !== activeCommunityId) {
    setFlagTenant(activeCommunityId);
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

  const fiturDone = !!flags.fitur || spOn || arOn;
  const iuranDone = iuranSet.length > 0;
  const openingCount = tenantTxns.filter(t => t?.jenis_txn === OPENING).length;
  const asal = openingCount > 0 ? 'lama' : flags.asal;
  const asalDone = !!asal || !!flags.kas || tenantTxns.length > 0;
  // Melanjutkan buku lama: transaksi baru saja belum berarti saldo akhirnya sudah diisi.
  const kasDulu = asal === 'nol' || !!flags.kas || (asal === 'lama' ? openingCount > 0 : tenantTxns.length > 0);
  // Yang sudah memilih tanggal atau menandai kas: selesai hanya bila semua kas jelas. Yang lain tetap aturan lama.
  const ketat = asal !== 'nol' && !flags.kas && !!(flags.mulaiTanggal || flags.kasStatus);
  const kasRinci = ringkasKas(daftarKas({ settings, funds, txns: tenantTxns }), saldoAwalPerKas(tenantTxns, activeCommunityId), flags.kasStatus);
  const bukuBelumTutup = ketat && asal === 'lama' && batasBuku(flags.mulaiTanggal) > todayStr();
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
  const isiNama = () => { mark({}); setModal({ type: 'warga_form', data: null, tanpaAplikasi: true }); };

  const modalData = { navigate };
  const openSheet = (Component, type, props) => setModal({
    type,
    data: modalData,
    content: <Component onDone={mark} {...props} />,
  });

  const fiturLabel = [iuranOn && 'Iuran', spOn && 'Simpan Pinjam', arOn && 'Arisan'].filter(Boolean).join(' · ');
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
      key: 'fitur', title: 'Pilih yang mau dicatat', done: fiturDone,
      desc: fiturDone ? (fiturLabel || 'Kas saja') : 'Iuran, simpan pinjam, arisan',
      action: fiturDone ? 'Ubah' : 'Pilih', onClick: () => openSheet(FiturSheet, 'onboarding_fitur'),
    },
    ...(iuranOn ? [{
      key: 'iuran', title: 'Atur iuran bulanan', done: iuranDone, desc: iuranLabel,
      action: iuranDone ? 'Ubah' : 'Atur', onClick: () => openSheet(IuranSheet, 'onboarding_iuran'),
    }] : []),
    ...(asal === 'nol' ? [] : [{
      key: 'kas', title: asal === 'lama' ? 'Isi saldo akhir buku lama' : 'Catat uang kas saat ini', done: kasDone, tunda: kasDitunda,
      desc: bukuBelumTutup ? `Isi setelah buku ditutup ${fmtDateLong(batasBuku(flags.mulaiTanggal))}`
        : ketat && !kasDone && kasRinci.belum.length ? `Belum jelas: ${kasRinci.belum.map(k => k.nama).join(', ')}`
        : openingCount > 0 ? `Saldo awal dicatat di ${openingCount} kas${flags.kas ? '' : '. Kas lain masih bisa diisi.'}` : kasDone ? 'Mulai dari nol' : asal === 'lama' ? 'Cukup saldo akhirnya, per kas' : 'Isi uang yang ada sekarang',
      action: kasDone ? 'Lihat' : asal === 'lama' ? 'Isi' : 'Catat', onClick: () => openSheet(KasSheet, 'onboarding_kas', { lama: asal === 'lama' }),
    }]),
  ];
  if (spOn) steps.push({
    key: 'pinjaman', title: 'Atur aturan pinjaman', done: pinjamanDone,
    desc: pinjamanDone ? 'Aturan pinjaman siap' : 'Boleh pakai aturan bawaan',
    action: 'Atur', onClick: () => openSheet(PinjamanSheet, 'onboarding_pinjaman'),
  });
  if (arOn) steps.push({
    key: 'arisan', title: 'Buat grup arisan pertama', done: arisanDone,
    desc: liveArisans.length ? `${liveArisans.length} grup arisan` : arisanDone ? 'Putaran lama dituntaskan di buku. Buat grup saat putaran baru.' : 'Kocok atau giliran',
    action: liveArisans.length ? 'Lihat' : 'Buat',
    onClick: () => (liveArisans.length || asal === 'nol' ? (mark({}), navigate('/arisan')) : openSheet(ArisanSheet, 'onboarding_arisan')),
  });
  steps.push({
    key: 'ajak', title: 'Undang warga', done: ajakDone,
    desc: activeWarga.length > 1
      ? `${activeWarga.length - 1} warga sudah masuk`
      : ajakDone
        ? 'Pesan undangan sudah disalin. Tempel di grup WhatsApp warga.'
        : 'Kirim link undangan ke grup WhatsApp warga. Yang tidak memakai aplikasi cukup diisi namanya.',
    action: ajakDone ? 'Salin lagi' : 'Salin link', tombol: 'Salin link undangan', onClick: copyInvite,
    lain: [
      { label: 'Atau isi namanya sendiri', onClick: isiNama },
      ...(asal === 'lama' ? [{ label: 'Atau impor daftar dari Excel', onClick: () => { mark({}); navigate('/warga?impor=1'); } }] : []),
    ],
  });
  steps.push({
    key: 'catat', title: 'Mulai catat kas', done: catatDone,
    desc: catatDone ? 'Transaksi pertama sudah tercatat' : 'Catat uang masuk pertama, misalnya iuran atau sumbangan',
    action: 'Catat', onClick: () => { mark({}); setModal({ type: 'masuk_pilih' }); },
  });

  // Masjid: dana, saldo awal, infaq pertama; mengajak jamaah boleh dilewati.
  const masjid = isMasjid(settings);
  const sebutan = (settings?.sebutan_anggota || 'Warga').toLowerCase();
  if (masjid) {
    const danaAda = danaMasjid({ funds, txns: tenantTxns, settings }).filter(f => !['LL', 'DONASI'].includes(f.id));
    const infaqAda = tenantTxns.some(t => t?.jenis_txn === 'LAIN_LAIN');
    const [langkahIuran, langkahKas] = [steps.find(s => s.key === 'iuran'), steps.find(s => s.key === 'kas')];
    const langkahAjak = steps.find(s => s.key === 'ajak');
    const langkahAsal = steps.find(s => s.key === 'asal');
    steps.splice(0, steps.length,
      langkahAsal,
      {
        key: 'dana', title: 'Pilih dana masjid', done: danaAda.length > 0,
        desc: danaAda.length ? danaAda.map(f => f.nama).join(' · ') : 'Operasional, pembangunan, santunan',
        action: danaAda.length ? 'Tambah' : 'Pilih', onClick: () => openSheet(DanaMasjidSheet, 'dana_masjid'),
      },
      ...(langkahIuran ? [langkahIuran] : []),
      ...(langkahKas ? [{ ...langkahKas, title: 'Isi saldo awal', ...(danaAda.length ? {} : { onClick: () => openSheet(DanaMasjidSheet, 'dana_masjid') }), desc: ketat && !kasDone ? langkahKas.desc : openingCount > 0 ? `Saldo awal dicatat di ${openingCount} dana` : kasDone ? 'Mulai dari nol' : 'Sesuai buku kas terakhir' }] : []),
      {
        key: 'infaq', title: 'Catat infaq pertama', done: infaqAda, desc: infaqAda ? 'Sudah ada pemasukan' : 'Infaq Jumat, kotak amal, atau donatur',
        action: 'Catat', onClick: () => setModal({ type: 'lainlain' }),
      },
      {
        ...langkahAjak, action: ajakDone ? 'Salin lagi' : 'Salin link', onClick: copyInvite, lain: [{ label: 'Atau isi namanya sendiri', onClick: isiNama }], title: `Ajak ${sebutan} (opsional)`, done: ajakDone || !!flags.lewatiAjak, lewati: !ajakDone && !flags.lewatiAjak,
        desc: activeWarga.length > 1 ? `${activeWarga.length - 1} ${sebutan} sudah bergabung`
          : flags.ajak ? 'Pesan undangan sudah disalin. Tempel di grup WhatsApp.'
            : flags.lewatiAjak ? `Dilewati. ${settings?.sebutan_anggota || 'Jamaah'} bisa diajak kapan saja.`
              : `Boleh dilewati kalau hanya pengurus yang mencatat`,
      });
  }

  const doneCount = steps.filter(step => step.done).length;
  const allDone = doneCount === steps.length;
  const belumSelesai = steps.filter(step => !step.done);
  // Yang ditunda atau boleh dilewati tidak menahan langkah sesudahnya.
  const utama = belumSelesai.find(step => !step.lewati && !step.tunda) || belumSelesai[0];
  const catatKas = steps.find(step => ['catat', 'infaq'].includes(step.key) && !step.done);
  const bisaLangsung = asal === 'nol' && catatKas && catatKas !== utama;

  if (allDone) {
    return (
      <div style={{ background: '#f0fdf4', border: '1px solid #bbf7d0', borderRadius: 16, padding: 16, textAlign: 'center', color: '#166534' }}>
        <div style={{ fontSize: 28 }} aria-hidden="true">🎉</div>
        <div style={{ fontSize: 16, fontWeight: 800, marginTop: 4 }}>Komunitas siap dipakai</div>
        <div style={{ fontSize: 13, marginTop: 4 }}>Semua langkah awal sudah beres. Selamat mengelola kas{masjid ? ' masjid' : ' bersama warga'}.</div>
        <button type="button" className="btn-sm btn-ghost" style={{ marginTop: 10 }} onClick={() => mark({ hidden: true })}>Tutup</button>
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
      {!semua && utama && (
        <div style={{ paddingTop: 8 }}>
          <div style={{ fontSize: 16, fontWeight: 800, color: '#0f172a' }}>{utama.title}</div>
          <div style={{ ...hintStyle, marginTop: 2 }}>{utama.desc}</div>
          <button type="button" className="btn-primary btn-block" style={{ marginTop: 10 }} onClick={utama.onClick}>{utama.tombol || utama.action}</button>
          {[
            ...(utama.lain || []),
            ...(utama.lewati ? [{ label: 'Lewati langkah ini', onClick: () => mark({ lewatiAjak: true }) }] : []),
            ...(bisaLangsung ? [{ label: 'Langsung catat uang masuk', onClick: catatKas.onClick }] : []),
          ].map(item => (
            <button key={item.label} type="button" onClick={item.onClick} style={tautanStyle}>{item.label}</button>
          ))}
          {pendingWarga > 0 && <button type="button" onClick={() => navigate('/warga')} style={tautanStyle}>{pendingWarga} orang menunggu persetujuan → Lihat</button>}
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
            {(step.lain || []).map(item => (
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
