import { PESAN_METODE, metodeAwal, metodeSah } from '../lib/kasTunai';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate, useOutletContext, useSearchParams } from 'react-router-dom';
import { useShallow } from 'zustand/react/shallow';
import useAppStore from '../store/appStore';
import useAuthStore from '../store/authStore';
import { fmt, fmtDate, todayStr } from '../utils';
import CatatKurban from '../components/masjid/CatatKurban';
import FormKurban from '../components/masjid/FormKurban';
import PilihSlot, { KotakSlot } from '../components/masjid/PilihSlot';
import RupiahInput from '../components/RupiahInput';
import { nomorWa } from '../lib/daftarWarga';
import { postFinancialTransaction } from '../lib/financialTransactionRpc';
import { copyText } from '../lib/inviteLink';
import { daftarNama, itemKurban, ringkasKurban, sisaSlot, statusPeserta, susunSlot, teksBagikanKurban, teksDaftarNama, teksIngatkanKurban, uangPeserta, urlKurban } from '../lib/kurban';
import { aturKurban, daftarKurban, ikutKurban, lupakanKurban, simpanKurban } from '../lib/kurbanRpc';
import { bacaPilihan, idBaru } from '../lib/lelang';
import { isMasjid } from '../lib/masjid';
import BelumAdaRekening from '../components/BelumAdaRekening';
import { adaTujuanBayar } from '../lib/tujuanBayar';

const kecil = { margin: 0, fontSize: 13, lineHeight: 1.55, color: '#475569' };
const judulKartu = { margin: '0 0 4px', fontSize: 15, fontWeight: 900, color: '#0f172a' };
const kirimWa = (teks, nomor = '') => `https://wa.me/${nomor}?text=${encodeURIComponent(teks)}`;

// Isian uang untuk satu slot: jamaah membayar, pengurus menerima, atau pengurus mengembalikan.
function IsianUang({ id, label, awal, maks, keterangan, tombol, metode: pakaiMetode, sibuk, onSimpan, onBatal }) {
  const [jumlah, setJumlah] = useState(String(awal || ''));
  const [metode, setMetode] = useState(() => metodeAwal(useAppStore.getState().settings));
  const simpan = () => {
    const n = Number(jumlah) || 0;
    if (!(n > 0)) return alert('Isi jumlah uangnya');
    if (n > maks) return alert(`Paling banyak ${fmt(maks)}.`);
    if (pakaiMetode && !metodeSah(metode)) return alert(PESAN_METODE);
    return onSimpan(n, metode);
  };
  return (
    <div className="kur-isian">
      <label className="lbl" htmlFor={`uang-${id}`}>{label}</label>
      <RupiahInput id={`uang-${id}`} onFocus={e => e.target.select()} value={jumlah} onChange={e => setJumlah(e.target.value)} />
      <p>{keterangan}</p>
      {pakaiMetode && (
        <div role="group" aria-label="Cara bayar" className="kur-dua" style={{ marginBottom: 8 }}>
          {[['cash', 'Tunai'], ['transfer', 'Transfer']].map(([k, nama]) => <button key={k} type="button" aria-pressed={metode === k} className={metode === k ? 'btn-primary' : 'btn-ghost'} style={{ minHeight: 44 }} onClick={() => setMetode(k)}>{nama}</button>)}
        </div>
      )}
      <button type="button" className="lel-tombol" disabled={sibuk} onClick={simpan}>{sibuk ? 'Menyimpan…' : tombol}</button>
      <button type="button" className="lel-tombol kedua" style={{ marginBottom: 0 }} disabled={sibuk} onClick={onBatal}>Batal</button>
    </div>
  );
}

function IsianPindah({ hewan, sibuk, onSimpan, onBatal }) {
  const [ke, setKe] = useState(hewan[0]?.id || '');
  return (
    <div className="kur-isian">
      <label className="lbl" htmlFor="pindah-ke">Pindahkan ke</label>
      <select id="pindah-ke" value={ke} onChange={e => setKe(e.target.value)}>{hewan.map(h => <option key={h.id} value={h.id}>{h.nama}, sisa {sisaSlot(h)} slot, {fmt(h.per_slot)}</option>)}</select>
      <p>Tagihannya mengikuti biaya hewan yang baru. Uang yang sudah dibayar tetap terhitung.</p>
      <button type="button" className="lel-tombol" disabled={sibuk || !ke} onClick={() => onSimpan(ke)}>Pindahkan</button>
      <button type="button" className="lel-tombol kedua" style={{ marginBottom: 0 }} disabled={sibuk} onClick={onBatal}>Batal</button>
    </div>
  );
}

export default function KurbanPage() {
  const { effectiveMode } = useOutletContext() || {};
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const user = useAuthStore(s => s.user);
  const { settings, funds, txns, wargaList, tenant, setToast } = useAppStore(useShallow(s => ({ settings: s.settings, funds: s.funds, txns: s.txns, wargaList: s.wargaList, tenant: s.activeCommunityId, setToast: s.setToast })));
  const admin = effectiveMode === 'admin';
  const pengurus = admin || effectiveMode === 'bendahara';
  const masjid = isMasjid(settings);
  const namaMasjid = settings?.nama_komunitas || 'Masjid';
  const [data, setData] = useState({ status: 'muat', kurban: [] });
  const [form, setForm] = useState(null); // 'baru' | 'ubah' | 'catat' | { id, isi: 'uang' | 'kembali' | 'pindah' | 'lain' }
  const [pilih, setPilih] = useState(() => bacaPilihan(params.get('pilih')));
  const [nama, setNama] = useState({}); // { '<hewan>-<urutan>': atas nama }
  const [sibuk, setSibuk] = useState(false);
  const nomorKirim = useRef({}); // id kiriman tetap sama saat dicoba ulang, supaya tidak mengambil dua slot

  const muat = useCallback(async () => {
    const h = await daftarKurban(tenant, { segar: true });
    if (useAppStore.getState().activeCommunityId !== tenant) return null;
    if (!h.ok) { setData(d => ({ ...d, status: d.status === 'ada' ? 'ada' : 'gagal', pesan: h.pesan })); return null; }
    setData({ status: 'ada', kurban: h.kurban || [] });
    return h.kurban || [];
  }, [tenant]);
  useEffect(() => { if (masjid) Promise.resolve().then(() => muat()); }, [masjid, muat]);

  if (!masjid) return <div className="card" style={{ padding: 16 }}>Menu ini hanya untuk komunitas jenis Masjid.</div>;

  const semua = data.kurban;
  const kodeBuka = params.get('buka');
  const buka = semua.find(k => k.kode === kodeBuka) || (!kodeBuka && semua.length === 1 ? semua[0] : null);
  const bukaKode = kode => { setForm(null); setPilih({}); setNama({}); setParams(kode ? { buka: kode } : {}, { replace: !kode }); };
  const namaDana = id => funds.find(f => f.id === id)?.nama || 'Dana masjid';
  const hewanDari = (k, p) => k.hewan.find(h => h.id === p.hewan_id) || { nama: 'Hewan', slot: 1, per_slot: 0 };

  const kerjakan = async tugas => {
    if (sibuk) return undefined;
    setSibuk(true);
    try { return await tugas(); } catch (error) { setToast(error?.message || 'Belum tersimpan. Coba lagi.', 'error'); return undefined; } finally { setSibuk(false); }
  };
  const atur = (aksi, id, tanya, pesan, isi) => {
    if (tanya && !window.confirm(tanya)) return undefined;
    return kerjakan(async () => {
      const h = await aturKurban(tenant, aksi, id, isi);
      if (h.ok && aksi === 'hapus') bukaKode('');
      if (h.ok) setForm(null);
      await muat();
      setToast(h.ok ? pesan : h.pesan, h.ok ? 'success' : 'error');
    });
  };
  const simpan = (id, isi) => kerjakan(async () => {
    const h = await simpanKurban(tenant, id, isi);
    if (!h.ok) return setToast(h.pesan, 'error');
    await muat();
    bukaKode(h.kode);
    return setToast('Kurban tersimpan', 'success');
  });

  // Satu-satunya tempat di halaman ini yang mengubah saldo: transaksi kas biasa, diberi tanda kurban_peserta_id.
  // Nomor kirimannya memuat jejak transaksi peserta itu, jadi menekan ulang setelah sinyal putus tidak mencatat dua kali.
  const catatKas = (k, p, jumlah, metode, kembali = false) => {
    const h = hewanDari(k, p);
    return postFinancialTransaction({
      tenantId: tenant,
      requestId: `KURBAN-${kembali ? 'KEMBALI-' : ''}${p.id}-${p.jejak}`,
      transactionType: kembali ? 'PENGELUARAN' : 'LAIN_LAIN',
      direction: kembali ? 'KELUAR' : 'MASUK',
      fundId: k.fund_id,
      amount: jumlah,
      date: todayStr(),
      description: `${kembali ? 'Pengembalian kurban' : 'Kurban'} ${h.nama}: ${p.atas_nama} - ${kembali ? 'kepada' : 'dari'}: ${p.pemesan}`,
      wargaId: p.warga_id || null,
      actor: { id: user?.account_id || user?.warga_id || user?.id || '', nama: user?.nama || '', roles: user?.roles || [] },
      metadata: {
        entry_source: 'ADMIN_MANUAL', payment_method: metode, kurban_id: k.id, kurban_peserta_id: p.id,
        ...(kembali
          ? { source: 'admin_expense', expense_category: { id: 'PENGEMBALIAN_KURBAN', name: 'Pengembalian Kurban' } }
          : { source: 'admin_other_income', kontribusi: { jenis: 'DONASI', status: 'TERVERIFIKASI' }, income_category: { id: 'KURBAN', name: 'Kurban' } }),
      },
    });
  };
  const segarkan = () => Promise.all([muat(), useAppStore.getState().refreshCommunityFromCloud(tenant).catch(() => {})]);
  const uangKas = (k, p, jumlah, metode, kembali) => {
    const dana = funds.find(f => f.id === k.fund_id);
    if (kembali && jumlah > Number(dana?.saldo || 0)) return alert(`Saldo dana ${namaDana(k.fund_id)} tinggal ${fmt(dana?.saldo || 0)}, belum cukup untuk dikembalikan.`);
    if (!window.confirm(kembali ? `Kembalikan ${fmt(jumlah)} kepada ${p.pemesan}? Saldo dana ${namaDana(k.fund_id)} berkurang.` : `Catat ${fmt(jumlah)} dari ${p.pemesan} ke dana ${namaDana(k.fund_id)}?`)) return undefined;
    return kerjakan(async () => {
      const h = await catatKas(k, p, jumlah, metode, kembali);
      setForm(null);
      await segarkan();
      setToast(h.duplicate ? 'Ini sudah pernah tercatat, jadi tidak ditambahkan lagi.' : kembali ? 'Pengembalian tercatat di kas' : 'Uang tercatat di kas', h.duplicate ? 'info' : 'success');
    });
  };

  const isianAmbil = buka ? susunSlot(buka, pilih) : { baris: [], slot: 0, total: 0 };
  const slotDipilih = isianAmbil.baris.flatMap(h => Array.from({ length: h.ambil }, (_, i) => ({ kunci: `${h.id}-${i}`, hewan: h })));
  const namaSlot = s => nama[s.kunci] ?? (s.kunci === slotDipilih[0]?.kunci ? user?.nama || '' : '');
  const ambilSlot = k => {
    if (slotDipilih.some(s => !namaSlot(s).trim())) return alert('Isi nama untuk tiap slot');
    return kerjakan(async () => {
      const kunci = JSON.stringify([k.id, slotDipilih.map(s => [s.kunci, namaSlot(s).trim()])]);
      const nomor = nomorKirim.current[kunci] || (nomorKirim.current[kunci] = slotDipilih.map(() => idBaru()));
      for (const [n, s] of slotDipilih.entries()) {
        const h = await ikutKurban(tenant, { id: nomor[n], hewan: s.hewan.id, atasNama: namaSlot(s).trim() });
        if (!h.ok) { await muat(); setToast(`${s.hewan.nama}: ${h.pesan}`, 'error'); return; }
      }
      delete nomorKirim.current[kunci];
      setPilih({});
      setNama({});
      if (params.get('pilih')) setParams({ buka: k.kode }, { replace: true });
      await muat();
      if (nomor.length === 1 && adaRekening) setForm({ id: nomor[0], isi: 'uang' });
      setToast('Slot sudah menjadi milik Anda', 'success');
    });
  };
  const bayarTransfer = (k, daftar) => navigate('/donasi-warga', { state: { lelang: {
    judul: k.judul, nama: 'Patungan Kurban', kembali: `/kurban?buka=${k.kode}`,
    items: daftar.map(({ p, nominal }) => itemKurban({ k, p, h: hewanDari(k, p), dana: { nama: namaDana(k.fund_id) }, nominal })),
  } } });

  const catat = (k, { hewan, uang, ...orang }) => {
    if (uang > 0 && !window.confirm(`Catat ${fmt(uang)} dari ${orang.pemesan} ke dana ${namaDana(k.fund_id)}?`)) return false;
    return kerjakan(async () => {
      const kunci = JSON.stringify([k.id, hewan.id, orang]);
      const nomor = nomorKirim.current[kunci] || (nomorKirim.current[kunci] = idBaru());
      const h = await ikutKurban(tenant, { id: nomor, hewan: hewan.id, orangLain: true, ...orang });
      if (!h.ok) { await muat(); setToast(h.pesan, 'error'); return false; }
      delete nomorKirim.current[kunci];
      const baru = (await muat())?.find(x => x.id === k.id);
      if (uang > 0) {
        const p = baru?.peserta.find(x => x.id === nomor);
        try {
          if (!p) throw new Error('sinyal terputus');
          await catatKas(baru, p, uang, 'cash');
        } catch (error) {
          await segarkan();
          alert(`Slot ${orang.pemesan} sudah tercatat, tetapi uangnya belum masuk kas (${error?.message || 'sinyal terputus'}). Buka namanya di daftar peserta lalu tekan "Terima uang".`);
          return true;
        }
        await segarkan();
      }
      setToast(uang > 0 ? 'Peserta dan uangnya tercatat' : 'Peserta tercatat', 'success');
      return true;
    });
  };
  const unduhDaftar = k => kerjakan(async () => {
    const { buildKurbanPdf, downloadBlob, pdfContext } = await import('../lib/laporan/pdfLaporan');
    const { blob } = buildKurbanPdf({ kurban: k, daftar: daftarNama(k), ctx: pdfContext({ settings, user }) });
    downloadBlob(blob, `daftar-kurban-${todayStr()}.pdf`);
  });

  const adaRekening = adaTujuanBayar(settings);
  const waSaya = nomorWa(wargaList.find(w => w.id === user?.warga_id) || {});
  if (data.status !== 'ada') {
    return (
      <div className="card" style={{ padding: 24, textAlign: 'center', fontSize: 14, color: '#475569' }} aria-live="polite">
        {data.status === 'muat' ? 'Membuka patungan kurban…' : <>{data.pesan}<button type="button" className="lel-tombol kedua" style={{ margin: '14px 0 0' }} onClick={() => { lupakanKurban(); setData({ status: 'muat', kurban: [] }); muat(); }}>Coba lagi</button></>}
      </div>
    );
  }
  if (form === 'baru' || (form === 'ubah' && buka)) {
    return <FormKurban key={form} awal={form === 'ubah' ? buka : null} settings={settings} funds={funds} txns={txns} waSaya={waSaya} sibuk={sibuk} onSimpan={simpan} onBatal={() => setForm(null)} />;
  }
  if (form === 'catat' && buka) {
    return <CatatKurban kurban={buka} wargaList={wargaList.filter(w => w.nama && w.aktif !== false && w.status !== 'pending_join')} sibuk={sibuk} onSimpan={isi => catat(buka, isi)} onBatal={() => setForm(null)} />;
  }

  if (!buka) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <div className="card" style={{ padding: 16 }}>
          <h2 style={{ margin: '0 0 4px', fontSize: 17, fontWeight: 900, color: '#0f172a' }}>Patungan Kurban</h2>
          <p style={kecil}>Satu sapi untuk paling banyak 7 orang. Jamaah mengambil slot, lalu membayar lunas atau mencicil.</p>
          {admin && <button type="button" className="lel-tombol" style={{ margin: '12px 0 0' }} onClick={() => setForm('baru')}>+ Buat patungan kurban</button>}
        </div>
        {kodeBuka && <div className="card" role="alert" style={{ padding: 14, ...kecil }}>Kurban dari link itu tidak ada di {namaMasjid}. Mungkin sudah dihapus, atau milik masjid lain.</div>}
        {semua.length === 0 && !admin && <div className="card" style={{ padding: 16, ...kecil }}>Belum ada patungan kurban saat ini.</div>}
        {semua.map(k => {
          const r = ringkasKurban(k);
          return (
            <button key={k.id} type="button" className="card" style={{ padding: 16, textAlign: 'left', font: 'inherit', cursor: 'pointer', width: '100%' }} onClick={() => bukaKode(k.kode)}>
              <span className="lel-baris"><strong>{k.judul}</strong><span>{k.tutup ? 'Ditutup' : r.penuh ? 'Penuh' : `Sisa ${r.sisa} slot`}</span></span>
              <span style={kecil}>{r.ekor} hewan, terisi {r.terisi} dari {r.slot} slot</span>
            </button>
          );
        })}
      </div>
    );
  }

  const r = ringkasKurban(buka);
  const milik = buka.peserta.filter(p => pengurus || p.milikku);
  const uang = p => uangPeserta(p, hewanDari(buka, p));
  const jumlahkan = f => milik.filter(p => p.masuk).reduce((s, p) => s + f(uang(p)), 0);
  const belum = milik.filter(p => p.masuk && uang(p).kurang > 0);
  const berubah = (p, isi) => setForm(form?.id === p.id && form.isi === isi ? null : { id: p.id, isi });

  const barisPeserta = p => {
    const h = hewanDari(buka, p);
    const u = uang(p);
    const st = statusPeserta(p, h);
    const wa = nomorWa({ hp: p.hp });
    const isi = form?.id === p.id ? form.isi : '';
    const tujuan = buka.hewan.filter(x => sisaSlot(x) > 0 && (x.id !== h.id || !p.masuk));
    const lain = (
      <>
        <button type="button" className="btn-sm btn-ghost" disabled={sibuk} onClick={() => { const teks = window.prompt('Kurban atas nama:', p.atas_nama)?.trim(); if (teks && teks !== p.atas_nama) atur('nama', p.id, '', 'Nama diganti', { teks }); }}>Ganti nama</button>
        {pengurus && p.anggota && tujuan.length > 0 && <button type="button" className="btn-sm btn-ghost" onClick={() => berubah(p, 'pindah')}>Pindah hewan</button>}
        {pengurus && u.dibayar > 0 && <button type="button" className="btn-sm btn-ghost" onClick={() => berubah(p, 'kembali')}>Kembalikan uang</button>}
        {u.lebih > 0 && (p.ikhlas
          ? <button type="button" className="btn-sm btn-ghost" disabled={sibuk} onClick={() => atur('ikhlas_urung', p.id, '', 'Sisa uang kembali menjadi hak peserta')}>Batal ikhlaskan</button>
          : <button type="button" className="btn-sm btn-ghost" disabled={sibuk} onClick={() => atur('ikhlas', p.id, pengurus ? `${p.pemesan} sudah mengizinkan sisa ${fmt(u.lebih)} dipakai masjid?` : `Ikhlaskan sisa ${fmt(u.lebih)} untuk masjid?`, 'Sisa uang diikhlaskan')}>Ikhlaskan sisa</button>)}
        {!u.dibayar && !u.menunggu && <button type="button" className="btn-sm btn-ghost" style={{ color: '#dc2626' }} disabled={sibuk} onClick={() => atur('batal', p.id, `Batalkan slot ${h.nama} atas nama ${p.atas_nama}? Slotnya bisa diambil orang lain.`, 'Slot dibatalkan')}>Batalkan</button>}
      </>
    );
    return (
      <div key={p.id} className="lel-ikut">
        <div className="lel-baris"><b>{p.atas_nama}</b><span style={{ fontWeight: 700, color: '#0f172a' }}>{fmt(u.tagihan)}</span></div>
        {pengurus ? p.pemesan !== p.atas_nama && `Pemesan ${p.pemesan} · ` : `${h.nama} · `}<span className={`lel-${st.id}`}>{st.teks}</span>
        {p.masuk && u.dibayar > 0 && u.kurang > 0 && <> · kurang {fmt(u.kurang)}</>}
        {!pengurus && p.masuk && u.dibayar > 0 && !u.kurang && u.lebih > 0 && !p.ikhlas && <div>Sisa ini hak Anda. Minta kembali ke bendahara, atau ikhlaskan untuk masjid.</div>}
        {['', 'lain'].includes(isi) && (
          <div className="lel-aksi">
            {p.masuk && u.kurang > 0 && (pengurus || adaRekening) && <button type="button" className="btn-sm btn-primary" onClick={() => berubah(p, 'uang')}>{pengurus ? 'Terima uang' : 'Bayar'}</button>}
            {pengurus && p.masuk && u.kurang > 0 && wa && <a className="btn-sm btn-ghost" href={kirimWa(teksIngatkanKurban({ p, h, k: buka, masjid: namaMasjid, tanggal: buka.batas_lunas ? fmtDate(buka.batas_lunas) : '' }), wa)} target="_blank" rel="noopener noreferrer">Ingatkan</a>}
            {isi === 'lain' ? lain : <button type="button" className="btn-sm btn-ghost" aria-label={`Pilihan lain untuk ${p.atas_nama}`} onClick={() => berubah(p, 'lain')}>Lainnya</button>}
          </div>
        )}
        {isi === 'uang' && (pengurus
          ? <IsianUang id={p.id} label="Uang yang diterima (Rp)" awal={u.kurang} maks={u.kurang} keterangan={`Kurang ${fmt(u.kurang)}. Boleh dicicil.`} tombol="Catat ke kas" metode sibuk={sibuk} onSimpan={(n, m) => uangKas(buka, p, n, m, false)} onBatal={() => setForm(null)} />
          : <IsianUang id={p.id} label="Bayar sekarang (Rp)" awal={u.kurang} maks={u.kurang} keterangan={`Boleh dicicil.${buka.batas_lunas ? ` Lunas paling lambat ${fmtDate(buka.batas_lunas)}.` : ''}`} tombol="Lanjut transfer" sibuk={sibuk} onSimpan={n => bayarTransfer(buka, [{ p, nominal: n }])} onBatal={() => setForm(null)} />)}
        {isi === 'kembali' && <IsianUang id={p.id} label="Uang yang dikembalikan (Rp)" awal={u.lebih || u.dibayar} maks={u.dibayar} keterangan={`Sudah dibayar ${fmt(u.dibayar)}${u.lebih ? `, sisa haknya ${fmt(u.lebih)}` : ''}. Dicatat sebagai pengeluaran dana ${namaDana(buka.fund_id)}.`} tombol="Catat pengembalian" metode sibuk={sibuk} onSimpan={(n, m) => uangKas(buka, p, n, m, true)} onBatal={() => setForm(null)} />}
        {isi === 'pindah' && <IsianPindah hewan={tujuan} sibuk={sibuk} onSimpan={ke => atur('pindah', p.id, '', 'Peserta dipindah', { hewan: ke })} onBatal={() => setForm(null)} />}
      </div>
    );
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      {(semua.length > 1 || admin) && (
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
          {semua.length > 1 ? <button type="button" className="btn-sm btn-ghost" style={{ minHeight: 40 }} onClick={() => bukaKode('')}>‹ Semua kurban</button> : <span />}
          {admin && <button type="button" className="btn-sm btn-ghost" style={{ minHeight: 40 }} onClick={() => setForm('baru')}>+ Kurban baru</button>}
        </div>
      )}
      <div className="card" style={{ padding: 16 }}>
        <h2 style={{ margin: 0, fontSize: 18, fontWeight: 900, color: '#0f172a', overflowWrap: 'anywhere' }}>{buka.judul}</h2>
        {buka.keterangan && <p style={{ ...kecil, marginTop: 4, whiteSpace: 'pre-line', overflowWrap: 'anywhere' }}>{buka.keterangan}</p>}
        <p style={{ margin: '10px 0 2px', fontSize: 16, fontWeight: 800, color: '#15803d' }}>Terisi {r.terisi} dari {r.slot} slot</p>
        <p style={kecil}>{r.ekor} hewan. Dana: <b>{namaDana(buka.fund_id)}</b></p>
        {(buka.batas || buka.batas_lunas) && <p style={kecil}>{[buka.batas && `Mendaftar sampai ${fmtDate(buka.batas)}`, buka.batas_lunas && `lunas sampai ${fmtDate(buka.batas_lunas)}`].filter(Boolean).join(', ').replace(/^l/, 'L')}</p>}
        {buka.tutup && <p style={{ ...kecil, fontWeight: 700, color: '#b45309' }}>Pendaftaran sudah ditutup. Pembayaran masih bisa.</p>}
        <div className="lel-aksi">
          <a className="btn-sm btn-ghost" href={kirimWa(teksBagikanKurban(buka, namaMasjid))} target="_blank" rel="noopener noreferrer">Bagikan ke WA</a>
          <button type="button" className="btn-sm btn-ghost" onClick={async () => setToast(await copyText(urlKurban(buka.kode)) ? 'Link tersalin' : 'Link gagal disalin', 'info')}>Salin link</button>
          {admin && <button type="button" className="btn-sm btn-ghost" onClick={() => setForm('ubah')}>Ubah</button>}
          {admin && <button type="button" className="btn-sm btn-ghost" disabled={sibuk} onClick={() => (buka.ditutup
            ? atur('buka', buka.id, '', 'Pendaftaran dibuka lagi') : atur('tutup', buka.id, 'Tutup pendaftaran kurban ini? Slot baru tidak bisa diambil, tetapi pembayaran tetap bisa.', 'Pendaftaran ditutup'))}>{buka.ditutup ? 'Buka lagi' : 'Tutup'}</button>}
          {admin && buka.peserta.length === 0 && <button type="button" className="btn-sm btn-ghost" style={{ color: '#dc2626' }} disabled={sibuk} onClick={() => atur('hapus', buka.id, `Hapus "${buka.judul}"?`, 'Kurban dihapus')}>Hapus</button>}
        </div>
      </div>

      {pengurus && !buka.ditutup && <button type="button" className="lel-tombol" style={{ margin: 0 }} onClick={() => setForm('catat')}>+ Catat peserta</button>}

      {pengurus ? (
        <div className="card" style={{ padding: 16 }}>
          <h3 style={judulKartu}>Peserta</h3>
          <p style={kecil}>Sudah dibayar <b style={{ whiteSpace: 'nowrap' }}>{fmt(jumlahkan(u => u.dibayar))}</b>, kurang <b style={{ whiteSpace: 'nowrap' }}>{fmt(jumlahkan(u => u.kurang))}</b>. Yang belum dibayar belum masuk saldo kas.</p>
          {r.terisi > 0 && <div className="lel-aksi" style={{ marginBottom: 12 }}>
            <button type="button" className="btn-sm btn-ghost" disabled={sibuk} onClick={() => unduhDaftar(buka)}>Cetak daftar nama</button>
            <a className="btn-sm btn-ghost" href={kirimWa(teksDaftarNama(buka, namaMasjid))} target="_blank" rel="noopener noreferrer">Kirim daftar ke WA</a>
          </div>}
          {buka.hewan.map(h => (
            <section key={h.id} aria-label={h.nama} style={{ marginTop: 8 }}>
              <h4 className="kur-kelompok">{h.nama} <small>terisi {h.terisi} dari {h.slot}, {fmt(h.per_slot)} per slot{h.harga_asli ? ' (harga asli)' : ''}</small><KotakSlot hewan={h} /></h4>
              {milik.filter(p => p.hewan_id === h.id).map(barisPeserta)}
            </section>
          ))}
        </div>
      ) : (
        <>
          {milik.length > 0 && (
            <div className="card" style={{ padding: 16 }}>
              <h3 style={{ ...judulKartu, marginBottom: 10 }}>Slot saya</h3>
              {!pengurus && !adaRekening && belum.length > 0 && <BelumAdaRekening />}
              {adaRekening && belum.length > 1 && !form && <button type="button" className="lel-tombol" onClick={() => bayarTransfer(buka, belum.map(p => ({ p, nominal: uang(p).kurang })))}>Bayar semuanya {fmt(jumlahkan(u => u.kurang))}</button>}
              {milik.map(barisPeserta)}
            </div>
          )}
          <div className="card" style={{ padding: '16px 16px 8px' }}>
            <h3 style={{ ...judulKartu, marginBottom: 10 }}>{buka.tutup || r.penuh ? 'Hewan kurban' : 'Ambil slot'}</h3>
            <PilihSlot hewan={buka.hewan} pilih={pilih} onUbah={buka.tutup ? undefined : (id, n) => setPilih(x => ({ ...x, [id]: n }))} />
            {slotDipilih.map((s, i) => (
              <div key={s.kunci} className="field"><label className="lbl" htmlFor={`atas-${i}`}>{s.hewan.nama}, kurban atas nama</label>
                <input id={`atas-${i}`} type="text" maxLength={100} value={namaSlot(s)} onChange={e => setNama(x => ({ ...x, [s.kunci]: e.target.value }))} placeholder="Contoh: Fulan bin Fulan" /></div>
            ))}
            {!buka.tutup && !r.penuh && (
              <>
                <div className="lel-total" aria-live="polite"><span>Total</span><b>{fmt(isianAmbil.total)}</b></div>
                <button type="button" className="lel-tombol" disabled={!slotDipilih.length || sibuk} onClick={() => ambilSlot(buka)}>{sibuk ? 'Mengirim…' : 'Ambil slot'}</button>
                <p style={{ ...kecil, textAlign: 'center', marginBottom: 8 }}>Setelah mengambil slot, bayarnya boleh lunas atau dicicil.</p>
              </>
            )}
          </div>
        </>
      )}
    </div>
  );
}
