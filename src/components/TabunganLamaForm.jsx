import { useMemo, useState } from 'react';
import { fmt, fmtDateLong } from '../utils';
import HalamanForm, { Kolom, OrangDipilih, Salah } from './HalamanForm';
import KembaliTutupForm from './KembaliTutupForm';
import PilihWarga from './PilihWarga';
import RupiahInput from './RupiahInput';

const JUDUL = 'Tabungan dari buku lama';

// Saldo tabungan terakhir di buku lama, satu warga satu kali. Selesai satu warga kembali ke daftarnya.
export default function TabunganLamaForm({ wargaList = [], txns = [], nolAwal = [], tanggal, onSubmit }) {
  const [wargaId, setWargaId] = useState('');
  const [nol, setNol] = useState(nolAwal); // tidak punya tabungan: tidak ada transaksi yang dicatat
  const sudah = useMemo(() => new Map((txns || []).filter(t => t?.metadata?.buku_lama && t.jenis_txn === 'SIMPANAN').map(t => [t.warga_id, Number(t.jumlah) || 0])), [txns]);
  const daftar = useMemo(() => (wargaList || [])
    .filter(w => w.aktif !== false && !['pending', 'pending_join'].includes(w.status))
    .map(w => {
      const tercatat = sudah.has(w.id);
      const beres = tercatat || nol.includes(w.id);
      return { id: w.id, nama: w.nama, alamat: w.alamat, beres, mati: tercatat, ket: tercatat ? `Sudah, ${fmt(sudah.get(w.id))}` : beres ? 'Tidak punya tabungan' : 'Belum dicatat' };
    })
    .sort((a, b) => a.beres - b.beres || String(a.nama || '').localeCompare(String(b.nama || ''))), [wargaList, sudah, nol]);
  const warga = daftar.find(w => w.id === wargaId && !w.mati);

  if (!warga) return <PilihWarga judul={JUDUL} ket={`Sudah dicatat ${daftar.filter(w => w.beres).length} dari ${daftar.length} warga`} daftar={daftar} onPilih={setWargaId} />;
  return (
    <IsiSaldo
      key={warga.id} warga={warga} tanggal={tanggal} onKembali={() => setWargaId('')}
      onSubmit={async jumlah => {
        const h = await onSubmit({ warga_id: warga.id, jumlah });
        if (h?.ok) {
          setNol(l => (jumlah === 0 ? [...new Set([...l, warga.id])] : l.filter(x => x !== warga.id)));
          setWargaId('');
        }
        return h;
      }}
    />
  );
}

function IsiSaldo({ warga, tanggal, onSubmit, onKembali }) {
  const [jumlah, setJumlah] = useState('');
  const [error, setError] = useState('');
  const [sibuk, setSibuk] = useState(false);

  const simpan = async nilai => {
    if (sibuk) return;
    setSibuk(true);
    setError('');
    const h = await onSubmit(nilai);
    if (h?.ok) return; // layar ini sudah berganti ke daftar warga
    setSibuk(false);
    setError(h?.pesan || 'Belum tersimpan. Periksa sinyal lalu tekan simpan lagi.');
  };

  return (
    <div className="hf-bungkus" data-sibuk={sibuk}>
      <KembaliTutupForm onTutup={onKembali} />
      <HalamanForm
        judul={JUDUL} ket={`Saldo per ${fmtDateLong(tanggal)}`}
        kaki={<>
          <button type="button" className="hd-garis" disabled={sibuk} onClick={() => simpan(0)}>Tidak punya</button>
          <button type="button" className="hd-buat" disabled={sibuk || !(Number(jumlah) > 0)} onClick={() => simpan(Number(jumlah))}>{sibuk ? 'Menyimpan...' : 'Simpan'}</button>
        </>}
      >
        <OrangDipilih nama={warga.nama} ket={warga.alamat} />
        <section className="hf-kartu">
          <Kolom label="Saldo tabungan di buku" ket="Isi saldo terakhirnya saja.">{id => (
            <RupiahInput id={id} className="hf-besar" value={jumlah} onChange={e => { setJumlah(e.target.value); setError(''); }} placeholder="0" />
          )}</Kolom>
        </section>
        <Salah>{error}</Salah>
      </HalamanForm>
    </div>
  );
}
