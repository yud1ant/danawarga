import { PESAN_METODE, metodeAwal, metodeSah } from '../lib/kasTunai';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate, useOutletContext, useSearchParams } from 'react-router-dom';
import { useShallow } from 'zustand/react/shallow';
import useAppStore from '../store/appStore';
import useAuthStore from '../store/authStore';
import { fmt, fmtDate, todayStr } from '../utils';
import PilihBarang, { BatangLelang } from '../components/masjid/PilihBarang';
import FormLelang from '../components/masjid/FormLelang';
import CatatPeserta from '../components/masjid/CatatPeserta';
import RupiahInput from '../components/RupiahInput';
import { nomorWa } from '../lib/daftarWarga';
import { postFinancialTransaction } from '../lib/financialTransactionRpc';
import { copyText } from '../lib/inviteLink';
import { bacaPilihan, banyak, idBaru, itemLelang, kurangBayar, nilaiIkut, ringkasLelang, statusIkut, susunPilihan, teksBagikan, teksIngatkan, urlLelang } from '../lib/lelang';
import { aturLelang, daftarLelang, ikutLelang, lupakanLelang, simpanLelang } from '../lib/lelangRpc';
import { isMasjid } from '../lib/masjid';
import BelumAdaRekening from '../components/BelumAdaRekening';
import { adaTujuanBayar } from '../lib/tujuanBayar';

const kecil = { margin: 0, fontSize: 13, lineHeight: 1.55, color: '#475569' };
const kirimWa = (teks, nomor = '') => `https://wa.me/${nomor}?text=${encodeURIComponent(teks)}`;

// Uang diterima pengurus. Nominalnya boleh dicicil; saldo baru naik setelah tombol ini dikonfirmasi.
function TerimaUang({ ikut, sibuk, onSimpan, onBatal }) {
  const [jumlah, setJumlah] = useState(String(kurangBayar(ikut)));
  const [metode, setMetode] = useState(() => metodeAwal(useAppStore.getState().settings));
  return (
    <div style={{ marginTop: 10, padding: 12, borderRadius: 12, background: '#f8fafc' }}>
      <label className="lbl" htmlFor={`uang-${ikut.id}`}>Uang yang diterima (Rp)</label>
      <RupiahInput id={`uang-${ikut.id}`} onFocus={e => e.target.select()} value={jumlah} onChange={e => setJumlah(e.target.value)} />
      <div role="group" aria-label="Cara bayar" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, margin: '8px 0' }}>
        {[['cash', 'Tunai'], ['transfer', 'Transfer']].map(([id, nama]) => <button key={id} type="button" aria-pressed={metode === id} className={metode === id ? 'btn-primary' : 'btn-ghost'} style={{ minHeight: 44 }} onClick={() => setMetode(id)}>{nama}</button>)}
      </div>
      <button type="button" className="lel-tombol" disabled={sibuk} onClick={() => (metodeSah(metode) ? onSimpan(Number(jumlah) || 0, metode) : alert(PESAN_METODE))}>{sibuk ? 'Menyimpan…' : 'Catat ke kas'}</button>
      <button type="button" className="lel-tombol kedua" style={{ marginBottom: 0 }} disabled={sibuk} onClick={onBatal}>Batal</button>
    </div>
  );
}

export default function LelangPage() {
  const { effectiveMode } = useOutletContext() || {};
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const user = useAuthStore(s => s.user);
  const { settings, funds, txns, wargaList, tenant, setToast } = useAppStore(useShallow(s => ({ settings: s.settings, funds: s.funds, txns: s.txns, wargaList: s.wargaList, tenant: s.activeCommunityId, setToast: s.setToast })));
  const admin = effectiveMode === 'admin';
  const pengurus = admin || effectiveMode === 'bendahara';
  const masjid = isMasjid(settings);
  const namaMasjid = settings?.nama_komunitas || 'Masjid';
  const [data, setData] = useState({ status: 'muat', lelang: [] });
  const [form, setForm] = useState(null); // 'baru' | 'ubah' | 'catat' | { uang: id }
  const [pilih, setPilih] = useState(() => bacaPilihan(params.get('pilih')));
  const [sibuk, setSibuk] = useState(false);
  const nomorKirim = useRef({}); // id kiriman tetap sama saat dicoba ulang, supaya tidak tercatat dua kali

  const muat = useCallback(async (segar = true) => {
    const h = await daftarLelang(tenant, { segar });
    if (useAppStore.getState().activeCommunityId !== tenant) return null;
    if (!h.ok) { setData(d => ({ ...d, status: d.status === 'ada' ? 'ada' : 'gagal', pesan: h.pesan })); return null; }
    setData({ status: 'ada', lelang: h.lelang || [] });
    return h.lelang || [];
  }, [tenant]);
  useEffect(() => { if (masjid) Promise.resolve().then(() => muat()); }, [masjid, muat]);

  if (!masjid) return <div className="card" style={{ padding: 16 }}>Menu ini hanya untuk komunitas jenis Masjid.</div>;

  const semua = data.lelang;
  const berjalan = semua.filter(l => !l.tutup);
  const kodeBuka = params.get('buka');
  const buka = semua.find(l => l.kode === kodeBuka) || (!kodeBuka && semua.length === 1 ? semua[0] : null);
  const bukaKode = kode => { setForm(null); setPilih({}); setParams(kode ? { buka: kode } : {}, { replace: !kode }); };
  const namaDana = id => funds.find(f => f.id === id)?.nama || 'Dana masjid';
  const barangDari = (l, i) => l.barang.find(b => b.id === i.barang_id) || { nama: 'Kebutuhan', satuan: '' };

  const kerjakan = async tugas => {
    if (sibuk) return undefined;
    setSibuk(true);
    try { return await tugas(); } catch (error) { setToast(error?.message || 'Belum tersimpan. Coba lagi.', 'error'); return undefined; } finally { setSibuk(false); }
  };
  const atur = (aksi, id, tanya, pesan) => {
    if (tanya && !window.confirm(tanya)) return undefined;
    return kerjakan(async () => {
      const h = await aturLelang(tenant, aksi, id);
      if (h.ok && aksi === 'hapus') bukaKode('');
      await muat();
      setToast(h.ok ? pesan : h.pesan, h.ok ? 'success' : 'error');
    });
  };
  const simpan = (id, isi) => kerjakan(async () => {
    const h = await simpanLelang(tenant, id, isi);
    if (!h.ok) return setToast(h.pesan, 'error');
    await muat();
    bukaKode(h.kode);
    return setToast('Lelang tersimpan', 'success');
  });

  // Satu-satunya tempat di halaman ini yang menambah saldo: transaksi pemasukan biasa, diberi tanda lelang_ikut_id.
  // Kunci kiriman memuat jumlah yang sudah dibayar, jadi menekan ulang setelah sinyal putus tidak mencatat dua kali.
  const catatUang = async (l, i, jumlah, metode) => {
    const barang = barangDari(l, i);
    return postFinancialTransaction({
      tenantId: tenant,
      requestId: `LELANG-${i.id}-${Number(i.dibayar) || 0}`,
      transactionType: 'LAIN_LAIN',
      direction: 'MASUK',
      fundId: l.fund_id,
      amount: jumlah,
      date: todayStr(),
      description: `Lelang Amal: ${barang.nama} ${banyak(i.jumlah, barang.satuan)} - dari: ${i.nama}`,
      wargaId: i.warga_id || null,
      actor: { id: user?.account_id || user?.warga_id || user?.id || '', nama: user?.nama || '', roles: user?.roles || [] },
      metadata: {
        source: 'admin_other_income', entry_source: 'ADMIN_MANUAL', payment_method: metode,
        kontribusi: { jenis: 'DONASI', status: 'TERVERIFIKASI' }, income_category: { id: 'DONASI', name: 'Donasi' },
        lelang_id: l.id, lelang_ikut_id: i.id,
      },
    });
  };
  const segarkanKas = () => useAppStore.getState().refreshCommunityFromCloud(tenant).catch(() => {});
  const terimaUang = (l, i, jumlah, metode) => {
    const kurang = kurangBayar(i);
    if (!(jumlah > 0)) return alert('Isi uang yang diterima');
    if (jumlah > kurang) return alert(`Yang belum dibayar tinggal ${fmt(kurang)}. Kelebihannya catat lewat + Infaq / Donasi.`);
    if (!window.confirm(`Catat ${fmt(jumlah)} dari ${i.nama} ke dana ${namaDana(l.fund_id)}?`)) return undefined;
    return kerjakan(async () => {
      const h = await catatUang(l, i, jumlah, metode);
      setForm(null);
      await Promise.all([muat(), segarkanKas()]);
      setToast(h.duplicate ? 'Pembayaran ini sudah pernah tercatat, jadi tidak ditambahkan lagi.' : 'Uang tercatat di kas', h.duplicate ? 'info' : 'success');
    });
  };

  // Mengirim tiap barang; yang sudah masuk tidak tercatat ulang bila salah satunya gagal lalu dicoba lagi.
  const sanggupi = async (l, baris, orang = {}) => {
    const kunci = JSON.stringify([l.id, orang.nama || '', orang.hp || '', baris.map(b => [b.id, b.ambil])]);
    const nomor = nomorKirim.current[kunci] || (nomorKirim.current[kunci] = baris.map(() => idBaru()));
    for (const [n, b] of baris.entries()) {
      const h = await ikutLelang(tenant, { id: nomor[n], barang: b.id, jumlah: b.ambil, ...orang });
      if (!h.ok) { await muat(); setToast(`${b.nama}: ${h.pesan}`, 'error'); return null; }
    }
    const baru = await muat();
    const punya = baru?.find(x => x.id === l.id);
    if (!punya) { setToast('Tersimpan, tetapi daftarnya belum terbaca. Muat ulang halaman ini.', 'info'); return null; }
    delete nomorKirim.current[kunci];
    return { l: punya, ikut: punya.ikut.filter(i => nomor.includes(i.id)) };
  };
  const bayarTransfer = (l, daftar) => navigate('/donasi-warga', { state: { lelang: { judul: l.judul, items: daftar.map(i => itemLelang({ l, i, barang: barangDari(l, i), dana: { nama: namaDana(l.fund_id) } })) } } });
  const ikutSendiri = (l, sekarang) => kerjakan(async () => {
    const h = await sanggupi(l, susunPilihan(l, pilih).baris);
    if (!h) return;
    setPilih({});
    if (params.get('pilih')) setParams({ buka: l.kode }, { replace: true });
    if (sekarang && h.ikut.length) return bayarTransfer(h.l, h.ikut);
    setToast('Kesanggupan tercatat. Terima kasih!', 'success');
  });
  const catat = (l, { baris, tunai, ...orang }) => {
    const total = baris.reduce((s, b) => s + b.ambil * b.harga, 0);
    if (tunai && !window.confirm(`Catat ${fmt(total)} dari ${orang.nama} ke dana ${namaDana(l.fund_id)}?`)) return false;
    return kerjakan(async () => {
      const h = await sanggupi(l, baris, { ...orang, orangLain: true });
      if (!h) return false;
      if (tunai) {
        try {
          for (const i of h.ikut) await catatUang(h.l, i, kurangBayar(i), 'cash');
        } catch (error) {
          await Promise.all([muat(), segarkanKas()]);
          alert(`Kesanggupan ${orang.nama} sudah tercatat, tetapi uangnya belum semua masuk kas (${error?.message || 'sinyal terputus'}). Buka namanya di daftar peserta lalu tekan "Terima uang".`);
          return true;
        }
        await Promise.all([muat(), segarkanKas()]);
      }
      setToast(tunai ? 'Peserta dan uangnya tercatat' : 'Peserta tercatat', 'success');
      return true;
    });
  };

  const waSaya = nomorWa(wargaList.find(w => w.id === user?.warga_id) || {});
  if (data.status !== 'ada') {
    return (
      <div className="card" style={{ padding: 24, textAlign: 'center', fontSize: 14, color: '#475569' }} aria-live="polite">
        {data.status === 'muat' ? 'Membuka lelang…' : <>{data.pesan}<button type="button" className="lel-tombol kedua" style={{ margin: '14px 0 0' }} onClick={() => { lupakanLelang(); setData({ status: 'muat', lelang: [] }); muat(); }}>Coba lagi</button></>}
      </div>
    );
  }

  if (form === 'baru' || (form === 'ubah' && buka)) {
    return <FormLelang key={form} awal={form === 'ubah' ? buka : null} settings={settings} funds={funds} txns={txns} waSaya={waSaya} sibuk={sibuk} onSimpan={simpan} onBatal={() => setForm(null)} />;
  }
  if (form === 'catat' && buka) {
    return <CatatPeserta lelang={buka} wargaList={wargaList.filter(w => w.nama && w.aktif !== false && w.status !== 'pending_join')} sibuk={sibuk} onSimpan={isi => catat(buka, isi)} onBatal={() => setForm(null)} />;
  }

  if (!buka) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <div className="card" style={{ padding: 16 }}>
          <h2 style={{ margin: '0 0 4px', fontSize: 17, fontWeight: 900, color: '#0f172a' }}>Lelang Amal</h2>
          <p style={kecil}>Galang dana bersama. Kebutuhan masjid dibagi per satuan, jamaah menyanggupi sesuai kemampuan.</p>
          {admin && <button type="button" className="lel-tombol" style={{ margin: '12px 0 0' }} onClick={() => setForm('baru')}>+ Buat lelang</button>}
        </div>
        {kodeBuka && <div className="card" role="alert" style={{ padding: 14, ...kecil }}>Lelang dari link itu tidak ada di {namaMasjid}. Mungkin sudah dihapus, atau milik masjid lain.</div>}
        {semua.length === 0 && <div className="card" style={{ padding: 16, ...kecil }}>{admin ? 'Belum ada lelang. Contohnya semen 200 sak, keramik 80 dus, atau wakaf tanah 50 meter.' : 'Belum ada lelang saat ini.'}</div>}
        {[...berjalan, ...semua.filter(l => l.tutup)].map(l => {
          const r = ringkasLelang(l);
          return (
            <button key={l.id} type="button" className="card" style={{ padding: 16, textAlign: 'left', font: 'inherit', cursor: 'pointer', width: '100%' }} onClick={() => bukaKode(l.kode)}>
              <span className="lel-baris"><strong>{l.judul}</strong><span>{l.tutup ? 'Selesai' : `${r.persenSanggup}%`}</span></span>
              <BatangLelang target={r.target} sanggup={r.sanggup} terima={r.terima} />
              <span style={kecil}>{fmt(r.sanggup)} disanggupi dari {fmt(r.target)}</span>
            </button>
          );
        })}
      </div>
    );
  }

  const r = ringkasLelang(buka);
  const peserta = pengurus ? buka.ikut : buka.ikut.filter(i => i.milikku);
  const belum = peserta.filter(i => i.sah && kurangBayar(i) > 0);
  const { baris, total } = susunPilihan(buka, pilih);
  const adaRekening = adaTujuanBayar(settings);
  const teks = teksBagikan(buka, namaMasjid);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      {(semua.length > 1 || admin || kodeBuka) && (
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
          {semua.length > 1 ? <button type="button" className="btn-sm btn-ghost" style={{ minHeight: 40 }} onClick={() => bukaKode('')}>‹ Semua lelang</button> : <span />}
          {admin && <button type="button" className="btn-sm btn-ghost" style={{ minHeight: 40 }} onClick={() => setForm('baru')}>+ Lelang baru</button>}
        </div>
      )}
      <div className="card" style={{ padding: 16 }}>
        <h2 style={{ margin: 0, fontSize: 18, fontWeight: 900, color: '#0f172a', overflowWrap: 'anywhere' }}>{buka.judul}</h2>
        {buka.keterangan && <p style={{ ...kecil, marginTop: 4, whiteSpace: 'pre-line', overflowWrap: 'anywhere' }}>{buka.keterangan}</p>}
        <div style={{ marginTop: 12, fontSize: 22, fontWeight: 900, color: '#15803d' }}>{fmt(r.sanggup)}</div>
        <p style={kecil}>disanggupi dari {fmt(r.target)} ({r.persenSanggup}%)</p>
        <BatangLelang target={r.target} sanggup={r.sanggup} terima={r.terima} />
        <div className="lel-kunci"><span>Disanggupi</span><span>Sudah diterima {fmt(r.terima)}</span></div>
        <p style={{ ...kecil, marginTop: 8 }}>Dana: <b>{namaDana(buka.fund_id)}</b>{buka.batas && <>. Sampai {fmtDate(buka.batas)}</>}{buka.tutup && <b style={{ color: '#b45309' }}>. Lelang sudah selesai</b>}</p>
        <div className="lel-aksi">
          <a className="btn-sm btn-ghost" href={kirimWa(teks)} target="_blank" rel="noopener noreferrer">Bagikan ke WA</a>
          <button type="button" className="btn-sm btn-ghost" onClick={async () => setToast(await copyText(urlLelang(buka.kode)) ? 'Link tersalin' : 'Link gagal disalin', 'info')}>Salin link</button>
          {admin && <button type="button" className="btn-sm btn-ghost" onClick={() => setForm('ubah')}>Ubah</button>}
          {admin && <button type="button" className="btn-sm btn-ghost" disabled={sibuk} onClick={() => (buka.ditutup
            ? atur('buka', buka.id, '', 'Lelang dibuka lagi') : atur('tutup', buka.id, 'Tutup lelang ini? Kesanggupan baru tidak diterima lagi, tetapi pembayaran tetap bisa.', 'Lelang ditutup'))}>{buka.ditutup ? 'Buka lagi' : 'Tutup'}</button>}
          {admin && buka.ikut.length === 0 && <button type="button" className="btn-sm btn-ghost" style={{ color: '#dc2626' }} disabled={sibuk} onClick={() => atur('hapus', buka.id, `Hapus lelang "${buka.judul}"?`, 'Lelang dihapus')}>Hapus</button>}
        </div>
      </div>

      {pengurus && !buka.ditutup && <button type="button" className="lel-tombol" style={{ margin: 0 }} onClick={() => setForm('catat')}>+ Catat peserta</button>}

      <div className="card" style={{ padding: '16px 16px 8px' }}>
        <h3 style={{ margin: '0 0 10px', fontSize: 15, fontWeight: 900, color: '#0f172a' }}>{pengurus ? 'Kebutuhan' : 'Saya mau ikut'}</h3>
        <PilihBarang barang={buka.barang} pilih={pilih} onUbah={pengurus || buka.tutup ? undefined : (id, n) => setPilih(p => ({ ...p, [id]: n }))} />
        {!pengurus && !buka.tutup && !r.lengkap && (
          <>
            <div className="lel-total" aria-live="polite"><span>Total</span><b>{fmt(total)}</b></div>
            {adaRekening && <button type="button" className="lel-tombol" disabled={!baris.length || sibuk} onClick={() => ikutSendiri(buka, true)}>{sibuk ? 'Mengirim…' : 'Ikut dan bayar sekarang'}</button>}
            <button type="button" className="lel-tombol kedua" disabled={!baris.length || sibuk} onClick={() => ikutSendiri(buka, false)}>Ikut, bayar nanti</button>
          </>
        )}
      </div>

      {(pengurus || peserta.length > 0) && (
        <div className="card" style={{ padding: 16 }}>
          <h3 style={{ margin: '0 0 4px', fontSize: 15, fontWeight: 900, color: '#0f172a' }}>{pengurus ? `Peserta (${peserta.length})` : 'Kesanggupan saya'}</h3>
          <p style={{ ...kecil, marginBottom: 10 }}>{belum.length ? `Belum dibayar ${fmt(belum.reduce((s, i) => s + kurangBayar(i), 0))}${pengurus ? ` dari ${belum.length} kesanggupan` : ''}. Belum masuk saldo kas.` : peserta.length ? 'Tidak ada yang menunggu dibayar.' : 'Belum ada peserta.'}</p>
          {!pengurus && !adaRekening && belum.length > 0 && <BelumAdaRekening />}
          {!pengurus && adaRekening && belum.length > 1 && <button type="button" className="lel-tombol" onClick={() => bayarTransfer(buka, belum)}>Bayar semuanya</button>}
          {peserta.map(i => {
            const barang = barangDari(buka, i);
            const st = statusIkut(i);
            const wa = nomorWa({ hp: i.hp });
            const kurang = kurangBayar(i);
            const bersih = !i.barang && !Number(i.dibayar) && !Number(i.menunggu);
            return (
              <div key={i.id} className="lel-ikut">
                <div className="lel-baris"><b>{pengurus ? i.nama : barang.nama}</b><span style={{ fontWeight: 700, color: '#0f172a' }}>{fmt(nilaiIkut(i))}</span></div>
                {pengurus && `${barang.nama} `}{banyak(i.jumlah, barang.satuan)} · <span className={`lel-${st.id}`}>{st.teks}</span>
                {i.sah && form?.uang !== i.id && (
                  <div className="lel-aksi">
                    {pengurus && kurang > 0 && <button type="button" className="btn-sm btn-primary" onClick={() => setForm({ uang: i.id })}>Terima uang</button>}
                    {pengurus && bersih && <button type="button" className="btn-sm btn-ghost" disabled={sibuk} onClick={() => atur('barang', i.id, `${i.nama} menyerahkan ${barang.nama} ${banyak(i.jumlah, barang.satuan)} berupa barang? Saldo kas tidak bertambah.`, 'Dicatat berupa barang')}>Terima barang</button>}
                    {pengurus && i.barang && <button type="button" className="btn-sm btn-ghost" disabled={sibuk} onClick={() => atur('barang_urung', i.id, 'Batalkan penerimaan barang ini?', 'Kembali belum diterima')}>Batal terima</button>}
                    {pengurus && kurang > 0 && wa && <a className="btn-sm btn-ghost" href={kirimWa(teksIngatkan({ i, l: buka, barang, masjid: namaMasjid }), wa)} target="_blank" rel="noopener noreferrer">Ingatkan</a>}
                    {!pengurus && adaRekening && kurang > 0 && <button type="button" className="btn-sm btn-primary" onClick={() => bayarTransfer(buka, [i])}>Bayar</button>}
                    {bersih && <button type="button" className="btn-sm btn-ghost" style={{ color: '#dc2626' }} disabled={sibuk} onClick={() => atur('batal', i.id, `Batalkan kesanggupan ${barang.nama} ${banyak(i.jumlah, barang.satuan)}${pengurus ? ` dari ${i.nama}` : ''}?`, 'Kesanggupan dibatalkan')}>Batalkan</button>}
                  </div>
                )}
                {form?.uang === i.id && <TerimaUang ikut={i} sibuk={sibuk} onSimpan={(jumlah, metode) => terimaUang(buka, i, jumlah, metode)} onBatal={() => setForm(null)} />}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
