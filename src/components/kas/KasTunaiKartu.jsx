import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import useAppStore from '../../store/appStore';
import { fmt, fmtDate } from '../../utils';
import { batalPindah, isKasTunaiAktif, lihatKas, ringkasKas, tandaiKas } from '../../lib/kasTunai';
import { LembarBelum, LembarHitung, LembarPindah, LembarRiwayat, LembarSelisih } from './KasTunaiLembar';
import './KasTunai.css';

// Kartu "Kas & Bank" di Dashboard admin dan bendahara. Semua angka tunai/bank dari server.
export default function KasTunaiKartu({ fin }) {
  const aktif = useAppStore(s => isKasTunaiAktif(s.settings));
  const tenant = useAppStore(s => s.activeCommunityId);
  return aktif && tenant ? <Isi key={tenant} fin={fin} tenant={tenant} /> : null;
}

function Isi({ fin, tenant }) {
  const txns = useAppStore(s => s.txns);
  const loans = useAppStore(s => s.loans);
  const setToast = useAppStore(s => s.setToast);
  const [data, setData] = useState({ status: 'muat' });
  const [segar, setSegar] = useState(false);
  const [lembar, setLembar] = useState('');
  const [kelola, setKelola] = useState(false); // tombol yang jarang dipakai disembunyikan supaya kartunya ringkas
  const [sibuk, setSibuk] = useState(false);
  const urutan = useRef(0);

  const muat = useCallback(async () => {
    const giliran = ++urutan.current;
    const h = await lihatKas(tenant);
    if (giliran !== urutan.current) return null;
    setData(lama => (h.ok ? { ...h, status: 'ada' } : lama.status === 'ada' ? lama : { status: 'gagal', pesan: h.pesan }));
    setSegar(h.ok);
    return h.ok ? h : null;
  }, [tenant]);

  // Transaksi baru dikirim ke server sesaat setelah tampil di HP, jadi dibaca sedikit belakangan,
  // lalu sekali lagi supaya kiriman yang lambat tidak tampil sebagai selisih.
  useEffect(() => {
    const jam = [setTimeout(muat, 900), setTimeout(muat, 6000)];
    return () => { jam.forEach(clearTimeout); urutan.current += 1; setSegar(false); };
  }, [muat, txns, loans]);

  const r = useMemo(() => ringkasKas(fin, data), [fin, data]);
  const tutup = () => setLembar('');
  const selesai = async pesan => { await muat(); setToast(pesan, 'success'); };
  const jalankan = async (kerja, pesan) => {
    if (sibuk) return;
    setSibuk(true);
    try {
      const h = await kerja();
      if (!h.ok) alert(h.pesan);
      await muat();
      if (h.ok) setToast(pesan, 'success');
    } finally { setSibuk(false); }
  };
  const tandai = (id, tempat) => jalankan(() => tandaiKas(tenant, id, tempat), `Dicatat sebagai uang ${tempat}`);
  const batal = id => window.confirm('Batalkan pindah uang ini?') && jalankan(() => batalPindah(tenant, id), 'Pindah uang dibatalkan');

  if (data.status === 'muat') return <section className="kb-kartu" aria-busy="true"><h2>Kas &amp; Bank</h2><p className="kb-ket">Memuat…</p></section>;
  if (data.status === 'gagal') {
    return (
      <section className="kb-kartu">
        <h2>Kas &amp; Bank</h2>
        <p className="kb-ket">{data.pesan}</p>
        <button type="button" className="kb-btn garis penuh" style={{ marginTop: 12 }} onClick={muat}>Coba lagi</button>
      </section>
    );
  }

  const persenBank = r.ada > 0 ? Math.min(100, Math.max(0, (r.bank / r.ada) * 100)) : 0;
  const belum = data.belum || [];
  return (
    <section className="kb-kartu" aria-label="Kas &amp; Bank">
      <div className="kb-kepala">
        <h2>Kas &amp; Bank</h2>
        {data.siap && <button type="button" className="kb-kelola" aria-expanded={kelola} aria-controls="kb-kelola" onClick={() => setKelola(x => !x)}>Kelola <span aria-hidden="true">{kelola ? '▴' : '▾'}</span></button>}
      </div>
      {!data.siap ? (
        <>
          <p className="kb-ket">Mulai dengan mengisi uang tunai di tangan dan saldo rekening sekarang. Setelah itu angkanya mengikuti setiap transaksi.</p>
          <button type="button" className="kb-btn penuh" style={{ marginTop: 14 }} onClick={() => setLembar('hitung')}>Isi tunai dan bank</button>
        </>
      ) : (
        <>
          {kelola && (
            <div id="kb-kelola" className="kb-panel">
              <div className="kb-dua">
                <button type="button" className="kb-btn garis" onClick={() => setLembar('pindah')}>Pindah uang</button>
                <button type="button" className="kb-btn garis" onClick={() => setLembar('hitung')}>Cocokkan</button>
              </div>
              {belum.length === 0 && segar && r.selisih === 0 && <p className="kb-pesan ok">Cocok dengan catatan. Terakhir dihitung {fmtDate(String(data.hitung?.at || '').slice(0, 10))}.</p>}
            </div>
          )}
          <p className="kb-besar">{fmt(r.ada)}</p>
          <p className="kb-ket" style={{ marginTop: 0 }}>Uang yang ada sekarang</p>
          <div className="kb-bar" aria-hidden="true"><i style={{ width: `${persenBank}%`, background: '#2563eb' }} /><i style={{ flex: r.ada > 0 ? 1 : 0, background: '#16a34a' }} /></div>
          <div className="kb-dua">
            <button type="button" className="kb-tempat bank" onClick={() => setLembar('bank')}><small>🏦 Di bank</small><b>{fmt(r.bank)}</b><em>Riwayat</em></button>
            <button type="button" className="kb-tempat tunai" onClick={() => setLembar('tunai')}><small>💵 Tunai</small><b>{fmt(r.tunai)}</b><em>Riwayat</em></button>
          </div>
          {r.dipinjam > 0 && <div className="kb-baris"><span>Sedang dipinjam</span><b>{fmt(r.dipinjam)}</b></div>}
          <div className="kb-baris"><span>Total kas tercatat</span><b>{fmt(r.tercatat)}</b></div>
          {belum.length > 0 && (
            <button type="button" className="kb-pesan" onClick={() => setLembar('belum')}><b>{belum.length} transaksi belum jelas tunai atau bank</b>Ketuk untuk memilih.</button>
          )}
          {belum.length === 0 && segar && r.selisih !== 0 && (
            <button type="button" className="kb-pesan" onClick={() => setLembar('selisih')}>
              <b>Uangnya {r.selisih < 0 ? 'kurang' : 'lebih'} {fmt(Math.abs(r.selisih))} dari catatan</b>
              Menurut catatan seharusnya {fmt(r.seharusnya)}. Ketuk untuk mencatat penyebabnya.
            </button>
          )}
        </>
      )}

      {lembar === 'hitung' && <LembarHitung tenant={tenant} data={data} r={r} muat={muat} onClose={tutup} onSelesai={async beda => { await selesai('Hitungan tersimpan'); setLembar(beda ? 'selisih' : ''); }} />}
      {lembar === 'pindah' && <LembarPindah tenant={tenant} r={r} onClose={tutup} onSelesai={async () => { tutup(); await selesai('Pindah uang tersimpan'); }} />}
      {lembar === 'selisih' && r.selisih !== 0 && <LembarSelisih tenant={tenant} fin={fin} selisih={r.selisih} onClose={tutup} onSelesai={async () => { tutup(); await selesai('Selisih sudah dicatat'); }} />}
      {lembar === 'belum' && <LembarBelum daftar={belum} sibuk={sibuk} onPilih={tandai} onClose={tutup} />}
      {['tunai', 'bank'].includes(lembar) && <LembarRiwayat tempat={lembar} jumlah={r[lembar]} data={data} sibuk={sibuk} onTandai={tandai} onBatal={batal} onClose={tutup} />}
    </section>
  );
}
