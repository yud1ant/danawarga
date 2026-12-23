import { useMemo, useState } from 'react';
import { fmt, todayStr } from '../utils';
import CustomSelect from './CustomSelect';
import PinjamanForm from './PinjamanForm';
import TarikSimpananForm from './TarikSimpananForm';
import { calonPeminjam, calonPenarik, syaratPinjamanWarga } from '../lib/pengajuanPengurus';

// Pengurus memilih warga (pinjaman: admin; penarikan: admin/bendahara), lalu mengisi formulir pengajuan yang sama dengan milik warga.
export default function AjukanAtasNama({
  jenis, settings, fin, wargaList, loans, payments, loanUnlocks, txns, withdrawals, familyGroups, onSubmit, onClose,
}) {
  const [wargaId, setWargaId] = useState('');
  const pinjaman = jenis === 'pinjaman';
  const calon = useMemo(
    () => (pinjaman ? calonPeminjam(wargaList) : calonPenarik(wargaList, txns)),
    [pinjaman, wargaList, txns],
  );
  const warga = calon.find(w => w.id === wargaId) || null;
  const syarat = pinjaman && warga
    ? syaratPinjamanWarga({ warga, loans, payments, unlocks: loanUnlocks, settings, txns, familyGroups, today: todayStr(), fmt })
    : null;
  const formTampil = Boolean(warga) && (!pinjaman || syarat.boleh);

  // Tinggi minimal saat belum memilih supaya daftar nama tidak terpotong tepi jendela.
  return (
    <div style={{ minHeight: formTampil ? undefined : 460, display: 'flex', flexDirection: 'column' }}>
      <h2 style={{ fontSize: 16, fontWeight: 800, marginBottom: 6 }}>
        {pinjaman ? 'Pinjaman Atas Nama Warga' : 'Penarikan Atas Nama Warga'}
      </h2>
      <p style={{ fontSize: 12, color: '#64748b', lineHeight: 1.5, marginBottom: 14 }}>
        Untuk warga yang tidak memakai aplikasi. Saldo belum berubah sampai pengajuan disetujui dan dicairkan.
      </p>

      <CustomSelect
        label={pinjaman ? 'Warga Peminjam' : 'Warga Penarik'}
        placeholder="-- Pilih warga --"
        searchable
        searchPlaceholder="Cari nama warga..."
        options={calon.map(w => ({
          id: w.id,
          nama: pinjaman ? w.nama : `${w.nama}${w.aktif === false ? ' (nonaktif)' : ''} · ${fmt(w.saldo)}`,
        }))}
        value={wargaId}
        onChange={setWargaId}
      />

      {!pinjaman && calon.length === 0 && (
        <div className="alert-i" style={{ fontSize: 12, marginBottom: 12 }}>Belum ada warga yang punya saldo tabungan.</div>
      )}
      {syarat && !syarat.boleh && (
        <div className="alert-w" role="alert" style={{ fontSize: 12, lineHeight: 1.5, marginBottom: 12 }}>{syarat.alasan}</div>
      )}

      {!formTampil && <button type="button" className="btn-ghost btn-block" style={{ marginTop: 'auto' }} onClick={onClose}>Batal</button>}
      {formTampil && pinjaman && (
        <PinjamanForm
          key={warga.id} user={warga} atasNama={warga.nama} settings={settings} fin={fin}
          terapkanAturan saldoTabungan={syarat.saldoTabungan}
          onSubmit={data => onSubmit(data, warga)} onClose={onClose}
        />
      )}
      {formTampil && !pinjaman && (
        <TarikSimpananForm
          key={warga.id} user={warga} atasNama={warga.nama} fin={fin} txns={txns} withdrawals={withdrawals}
          familyGroups={familyGroups} wargaList={wargaList}
          onSubmit={data => onSubmit(data, warga)} onClose={onClose}
        />
      )}
    </div>
  );
}
