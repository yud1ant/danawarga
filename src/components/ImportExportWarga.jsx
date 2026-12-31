import { useRef, useState } from 'react';
import useAppStore from '../store/appStore';
import { unduhExcel } from '../lib/excelSederhana';
import { TempelWargaSheet } from './PindahWarga';
import { BARIS_CONTOH, JUDUL_KOLOM, bacaBerkasWarga, barisUnduhWarga } from '../lib/imporWarga';

const JENIS_BERKAS = '.xlsx,.xls,.csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel,text/csv';
const tanggalHariIni = () => new Date().toLocaleDateString('sv-SE');

export default function ImportExportWarga({ onClose }) {
  const wargaList = useAppStore(s => s.wargaList);
  const importWarga = useAppStore(s => s.importWarga);
  const setModal = useAppStore(s => s.setModal);
  const [wargaPreview, setWargaPreview] = useState(null);
  const [proses, setProses] = useState(null); // { selesai, total } saat menyimpan
  const [dilewati, setDilewati] = useState(0); // baris tanpa nama atau username
  const [gagalSimpan, setGagalSimpan] = useState(false);
  const fileRef = useRef(null);

  const bacaFile = async (e) => {
    const input = e.target;
    const file = input.files[0];
    if (!file) return;
    try {
      if (file.size > 10 * 1024 * 1024) { alert('File terlalu besar, paling banyak 10 MB. Sisakan daftar warganya saja, lalu unggah lagi.'); return; }
      const hasil = bacaBerkasWarga(await file.arrayBuffer());
      if (hasil.galat) { alert(hasil.galat); return; }
      // File tanpa Username: nama yang mirip ditanya dulu di layar tempel nama, akunnya menyusul lewat undangan.
      if (hasil.tanpaUsername) {
        setModal({ type: 'tempel_warga', content: <TempelWargaSheet data={hasil.warga} tanyaLunas hanyaBaru /> });
        onClose();
        return;
      }
      setGagalSimpan(false);
      setDilewati(hasil.dilewati);
      setWargaPreview(hasil.warga);
    } catch (error) {
      console.error('[Impor warga] file tidak terbuka:', error);
      alert('File tidak bisa dibuka. Pilih lagi filenya.');
    } finally {
      input.value = '';
    }
  };

  const simpan = async () => {
    if (proses) return;
    setProses({ selesai: 0, total: wargaPreview.length });
    try {
      const res = await importWarga(wargaPreview, (selesai, total) => setProses({ selesai, total }));
      if (res?.success === false) {
        alert(res.msg || 'Import belum berhasil. Coba lagi.');
        return;
      }
      const ringkas = `- ${res.added} warga baru ditambahkan.\n- ${res.updated} data warga diperbarui.\n- ${res.skipped} baris dilewati (kolom wajib kosong / username atau no HP duplikat).`;
      if (res.gagal.length) {
        const nama = res.gagal.slice(0, 10).map(r => r.nama).join(', ');
        const sisa = res.gagal.length > 10 ? `, dan ${res.gagal.length - 10} lainnya` : '';
        alert(`${res.gagal.length} orang BELUM tersimpan: ${nama}${sisa}.\n\nYang sudah tersimpan:\n${ringkas}\n\nPeriksa koneksi, lalu tekan "Coba lagi".`);
        setWargaPreview(res.gagal);
        setGagalSimpan(true);
        return;
      }
      alert(`Import selesai, semua tersimpan di server.\n${ringkas}\n\nTotal warga: ${res.total}`);
      onClose();
    } catch (error) {
      console.error('[Import warga]', error);
      alert('Import terhenti. Periksa daftar warga, lalu coba lagi.');
    } finally {
      setProses(null);
    }
  };

  return (
    <section className="dw-panel">
      <div className="dw-panel-head">
        <h2>Import / Export warga</h2>
        <button type="button" className="dw-link" onClick={onClose} disabled={!!proses}>Tutup</button>
      </div>
      {wargaPreview ? (
        <>
          <p>{gagalSimpan
            ? `${wargaPreview.length} orang ini belum tersimpan. Yang lain sudah aman.`
            : `Periksa dulu ${wargaPreview.length} orang ini. Username yang sudah ada akan diperbarui datanya.`}</p>
          {dilewati > 0 && !gagalSimpan && <p><b>{dilewati} baris tidak ikut</b> karena nama atau username-nya kosong.</p>}
          <div className="dw-table">
            <table>
              <thead><tr><th>Nama</th><th>Username</th><th>No HP</th><th>Alamat</th><th>Tanggal lahir</th></tr></thead>
              <tbody>
                {wargaPreview.map((r, i) => (
                  <tr key={i}><td>{r.nama}</td><td>{r.username}</td><td>{r.no_hp || '-'}</td><td>{r.alamat || '-'}</td><td>{r.tanggal_lahir || '-'}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="dw-actions">
            <button type="button" className="dw-btn ghost" onClick={() => setWargaPreview(null)} disabled={!!proses}>Batal</button>
            <button type="button" className="dw-btn ok" onClick={simpan} disabled={!!proses}>
              {proses ? `Menyimpan ${proses.selesai} dari ${proses.total}...` : (gagalSimpan ? 'Coba lagi' : 'Simpan warga')}
            </button>
          </div>
        </>
      ) : (
        <>
          <p>Isi template Excel, hapus baris contohnya, lalu unggah. Kolom wajib: <b>Nama</b>. No HP boleh dikosongkan.</p>
          <p><b>Belum punya Username?</b> Hapus kolom Username-nya. Namanya tetap masuk, dan orangnya bisa diundang belakangan.</p>
          <div className="dw-actions">
            <button type="button" className="dw-btn ghost" onClick={() => unduhExcel([JUDUL_KOLOM, ...BARIS_CONTOH], 'template-warga.xlsx', 'Warga')}>Unduh template Excel</button>
            <button type="button" className="dw-btn" onClick={() => fileRef.current.click()}>Unggah file Excel</button>
          </div>
          <div className="dw-actions">
            <button type="button" className="dw-btn ghost" onClick={() => unduhExcel(barisUnduhWarga(wargaList), `data-warga-${tanggalHariIni()}.xlsx`, 'Warga')}>Unduh semua data warga (Excel)</button>
          </div>
          <input type="file" ref={fileRef} accept={JENIS_BERKAS} onChange={bacaFile} hidden />
        </>
      )}
    </section>
  );
}
