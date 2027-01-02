import { useMemo, useState } from 'react';
import { fmt, todayStr } from '../utils';
import HalamanForm, { OrangDipilih } from './HalamanForm';
import KembaliTutupForm from './KembaliTutupForm';
import PinjamanForm from './PinjamanForm';
import TarikSimpananForm from './TarikSimpananForm';
import PilihWarga from './PilihWarga';
import { calonPeminjam, calonPenarik, syaratPinjamanWarga } from '../lib/pengajuanPengurus';

// Pengurus memilih warga (pinjaman: admin; penarikan: admin/bendahara), lalu mengisi formulir pengajuan yang sama dengan milik warga.
export default function AjukanAtasNama({
  jenis, settings, fin, wargaList, loans, payments, loanUnlocks, txns, withdrawals, familyGroups, onSubmit, onClose,
}) {
  const [wargaId, setWargaId] = useState('');
  const pinjaman = jenis === 'pinjaman';
  const judul = pinjaman ? 'Pinjaman atas nama warga' : 'Penarikan atas nama warga';
  const calon = useMemo(
    () => (pinjaman ? calonPeminjam(wargaList) : calonPenarik(wargaList, txns)),
    [pinjaman, wargaList, txns],
  );
  const warga = calon.find(w => w.id === wargaId) || null;

  if (!warga) {
    return (
      <PilihWarga
        judul={judul} ket={pinjaman ? 'Pilih warga' : 'Pilih warga yang punya tabungan'} onPilih={setWargaId}
        kosong={pinjaman ? 'Belum ada warga yang bisa dipilih.' : 'Belum ada warga yang punya tabungan.'}
        daftar={calon.map(w => ({ id: w.id, nama: w.nama, alamat: w.alamat, ket: [w.alamat, w.aktif === false && 'nonaktif'].filter(Boolean).join(', '), kanan: pinjaman ? '' : fmt(w.saldo) }))}
      />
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
