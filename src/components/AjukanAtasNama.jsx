import { useMemo, useState } from 'react';
import { fmt, todayStr } from '../utils';
import '../pages/DaftarWarga.css';
import HalamanForm, { OrangDipilih } from './HalamanForm';
import { Panah } from './HalamanDaftar';
import KembaliTutupForm from './KembaliTutupForm';
import PinjamanForm from './PinjamanForm';
import TarikSimpananForm from './TarikSimpananForm';
import { KotakCari } from './DaftarWargaParts';
import { calonPeminjam, calonPenarik, syaratPinjamanWarga } from '../lib/pengajuanPengurus';

// Pengurus memilih warga (pinjaman: admin; penarikan: admin/bendahara), lalu mengisi formulir pengajuan yang sama dengan milik warga.
export default function AjukanAtasNama({
  jenis, settings, fin, wargaList, loans, payments, loanUnlocks, txns, withdrawals, familyGroups, onSubmit, onClose,
}) {
  const [wargaId, setWargaId] = useState('');
  const [cari, setCari] = useState('');
  const pinjaman = jenis === 'pinjaman';
  const judul = pinjaman ? 'Pinjaman atas nama warga' : 'Penarikan atas nama warga';
  const calon = useMemo(
    () => (pinjaman ? calonPeminjam(wargaList) : calonPenarik(wargaList, txns)),
    [pinjaman, wargaList, txns],
  );
  const warga = calon.find(w => w.id === wargaId) || null;

  if (!warga) {
    const kata = cari.trim().toLowerCase();
    const cocok = calon.filter(w => `${w.nama || ''} ${w.alamat || ''}`.toLowerCase().includes(kata));
    return (
      <HalamanForm judul={judul} ket={pinjaman ? 'Pilih warga' : 'Pilih warga yang punya tabungan'}>
        {calon.length > 0 && <KotakCari value={cari} onChange={setCari} placeholder="Cari nama warga" />}
        {cocok.length > 0
          ? <ul className="hd-kartu hd-daftar">{cocok.map(w => {
            const ket = [w.alamat, w.aktif === false && 'nonaktif'].filter(Boolean).join(', ');
            return (
              <li key={w.id}><button type="button" className="hd-baris" onClick={() => setWargaId(w.id)}>
                <span className="hd-isi"><b>{w.nama}</b>{ket && <small>{ket}</small>}</span>
                {!pinjaman && <span className="hd-uang">{fmt(w.saldo)}</span>}
                <Panah />
              </button></li>
            );
          })}</ul>
          : <div className="hd-kartu hd-kosong">{calon.length > 0 ? 'Nama itu tidak ditemukan.' : pinjaman ? 'Belum ada warga yang bisa dipilih.' : 'Belum ada warga yang punya tabungan.'}</div>}
      </HalamanForm>
    );
  }

  const syarat = pinjaman
    ? syaratPinjamanWarga({ warga, loans, payments, unlocks: loanUnlocks, settings, txns, familyGroups, today: todayStr(), fmt })
    : null;
  const form = { user: warga, atasNama: warga.nama, judul, fin, onClose, onSubmit: data => onSubmit(data, warga) };
  const pembuka = <OrangDipilih nama={warga.nama} ket={warga.alamat} />;
  return (
    <div className="hf-bungkus">
      <KembaliTutupForm key={warga.id} hitungKlik onTutup={() => setWargaId('')} />
      {pinjaman && !syarat.boleh && <HalamanForm judul={judul}>{pembuka}<p className="hf-ingat" role="alert">{syarat.alasan}</p></HalamanForm>}
      {pinjaman && syarat.boleh && <PinjamanForm {...form} pembuka={pembuka} settings={settings} terapkanAturan saldoTabungan={syarat.saldoTabungan} />}
      {!pinjaman && <TarikSimpananForm {...form} pembuka={pembuka} txns={txns} withdrawals={withdrawals} familyGroups={familyGroups} wargaList={wargaList} />}
    </div>
  );
}
