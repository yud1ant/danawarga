import { useRef, useState } from 'react';
import useAppStore from '../store/appStore';

const parseCsvLine = (line, sep) => {
  const cols = [];
  let cur = '';
  let inQ = false;
  for (const char of line) {
    if (char === '"') inQ = !inQ;
    else if (char === sep && !inQ) {
      cols.push(cur.trim());
      cur = '';
    } else {
      cur += char;
    }
  }
  cols.push(cur.trim());
  return cols;
};

const cleanCsvValue = (value) => (value || '').replace(/^\uFEFF/, '').replace(/^['"]|['"]$/g, '').trim();
const normalizeHeader = (value) => cleanCsvValue(value).toLowerCase().replace(/\s+/g, '_');
const escapeCsvValue = (value) => `"${(value || '').toString().replace(/"/g, '""')}"`;
const preserveCsvText = (value) => {
  const clean = (value || '').toString().trim();
  return clean ? `'${clean.replace(/"/g, '""')}` : '';
};
const downloadCsv = (fileName, content) => {
  const blob = new Blob([content], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 0);
};

// Unduh data warga; urutan kolom = template import.
function exportWarga(wargaList) {
  const headers = ['nama', 'username', 'no_hp', 'alamat', 'tanggal_lahir', 'koordinator', 'password_default'];
  const rows = wargaList
    .filter(w => (w.roles || ['warga']).includes('warga') && !w.is_sub_account)
    .map(w => [
      escapeCsvValue(w.nama),
      preserveCsvText(w.hp),
      preserveCsvText(w.hp2),
      escapeCsvValue(w.alamat),
      escapeCsvValue(w.custom_values?.tanggal_lahir || ''),
      escapeCsvValue(w.dawis || ''),
      '',
    ].join(','));
  downloadCsv(`backup_warga_${new Date().getTime()}.csv`, '\uFEFF' + [headers.join(','), ...rows].join('\n'));
}

export default function ImportExportWarga({ onClose }) {
  const wargaList = useAppStore(s => s.wargaList);
  const importWarga = useAppStore(s => s.importWarga);
  const [wargaPreview, setWargaPreview] = useState(null);
  const [proses, setProses] = useState(null); // { selesai, total } saat menyimpan
  const [gagalSimpan, setGagalSimpan] = useState(false);
  const fileRef = useRef(null);

  const bacaFile = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (evt) => {
      const text = evt.target.result;
      const lines = text.split(/\r?\n/).filter(l => l.trim());
      if (lines.length <= 1) return alert('File kosong');
      const sep = lines[0].includes(';') ? ';' : ',';
      const headers = parseCsvLine(lines[0], sep).map(normalizeHeader);
      const headerMap = Object.fromEntries(headers.map((h, idx) => [h, idx]));
      const parsed = [];

      for (let i = 1; i < lines.length; i++) {
        const cols = parseCsvLine(lines[i], sep);
        const getVal = (name) => cleanCsvValue(cols[headerMap[name]] || '');
        const nama = getVal('nama');
        const username = getVal('username') || getVal('nik') || getVal('hp');
        const noHp = getVal('no_hp') || getVal('hp2') || getVal('nomor_hp');

        if (!nama || !username || !noHp) continue;

        parsed.push({
          nama,
          username,
          no_hp: noHp,
          alamat: getVal('alamat'),
          tanggal_lahir: getVal('tanggal_lahir'),
          dawis: getVal('koordinator') || getVal('dawis'),
          password_default: getVal('password_default')
        });
      }
      if (parsed.length === 0) {
        alert('Tidak ada baris valid. Pastikan kolom wajib nama, username, dan no_hp sudah terisi.');
        e.target.value = '';
        return;
      }
      setGagalSimpan(false);
      setWargaPreview(parsed);
      e.target.value = '';
    };
    reader.readAsText(file);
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
          <div className="dw-table">
            <table>
              <thead><tr><th>Nama</th><th>Username</th><th>No HP</th><th>Alamat</th><th>Tanggal lahir</th></tr></thead>
              <tbody>
                {wargaPreview.map((r, i) => (
                  <tr key={i}><td>{r.nama}</td><td>{r.username}</td><td>{r.no_hp}</td><td>{r.alamat || '-'}</td><td>{r.tanggal_lahir || '-'}</td></tr>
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
          <p>Isi template, lalu unggah filenya. Kolom wajib: <b>nama</b>, <b>username</b>, dan <b>no_hp</b>.</p>
          <div className="dw-actions">
            <button type="button" className="dw-btn ghost" onClick={() => window.open('/template_import_warga.csv', '_blank', 'noopener,noreferrer')}>Unduh template</button>
            <button type="button" className="dw-btn" onClick={() => fileRef.current.click()}>Unggah file terisi</button>
          </div>
          <div className="dw-actions">
            <button type="button" className="dw-btn ghost" onClick={() => exportWarga(wargaList)}>Export semua data warga</button>
          </div>
          <input type="file" ref={fileRef} accept=".csv" onChange={bacaFile} hidden />
        </>
      )}
    </section>
  );
}
