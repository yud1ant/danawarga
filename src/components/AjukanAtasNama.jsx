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
  const [review, setReview] = useState(false); // halaman periksa rincian: judul & pilihan warga disembunyikan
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

  // Tinggi minimal saat belum memilih supaya daftar nama muat tanpa menggulir jendela.
  return (
    <div style={{ minHeight: formTampil ? undefined : 420, display: 'flex', flexDirection: 'column' }}>
      {!review && (
        <>
          <h2 style={{ fontSize: 16, fontWeight: 700, marginBottom: 4 }}>
            {pinjaman ? 'Pinjaman Atas Nama Warga' : 'Penarikan Atas Nama Warga'}
          </h2>
          <p style={{ fontSize: 12, color: '#64748b', lineHeight: 1.5, marginBottom: 16 }}>
            Untuk warga yang tidak memakai aplikasi. Saldo belum berubah sampai pengajuan disetujui dan dicairkan.
          </p>

          <CustomSelect
            label={pinjaman ? 'Warga Peminjam' : 'Warga Penarik'}
            placeholder="-- Pilih warga --"
            searchable
            searchPlaceholder="Cari nama warga..."
            options={calon.map(w => ({
              id: w.id,
              nama: w.nama,
              sub: pinjaman ? w.alamat : `Saldo ${fmt(w.saldo)}${w.aktif === false ? ' · Nonaktif' : ''}`,
            }))}
            dropdownMaxHeight={270}
            value={wargaId}
            onChange={setWargaId}
          />
        </>
      )}

      {!pinjaman && calon.length === 0 && (
        <div className="alert-i" style={{ fontSize: 12, marginBottom: 12 }}>Belum ada warga yang punya saldo tabungan.</div>
      )}
      {syarat && !syarat.boleh && (
        <div className="alert-w" role="alert" style={{ fontSize: 12, lineHeight: 1.5, marginBottom: 12 }}>{syarat.alasan}</div>
      )}

      {!formTampil && (
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginTop: 'auto', paddingTop: 20 }}>
          <button type="button" className="btn-ghost" onClick={onClose}>Batal</button>
          <button type="button" className={pinjaman ? 'btn-primary' : 'btn-danger'} disabled style={{ opacity: 0.5, cursor: 'not-allowed', filter: 'grayscale(0.5)' }}>{pinjaman ? 'Ajukan Sekarang' : 'Ajukan'}</button>
        </div>
      )}
      {formTampil && pinjaman && (
        <PinjamanForm
          key={warga.id} user={warga} atasNama={warga.nama} settings={settings} fin={fin}
          terapkanAturan saldoTabungan={syarat.saldoTabungan} onReview={setReview}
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
