import { useState } from 'react';
import { uploadImage } from '../lib/mediaUpload';

export default function TransactionProofUpload({ value = '', onChange, onUploadingChange, folder = 'danawarga/bukti' }) {
  const [uploading, setUploading] = useState(false);

  const handleFile = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setUploading(true);
    onUploadingChange?.(true);
    try {
      const media = await uploadImage(file, { folder, maxW: 1000, maxH: 1000 });
      onChange(media.url);
    } catch {
      alert('Gagal mengupload bukti');
    } finally {
      setUploading(false);
      onUploadingChange?.(false);
      event.target.value = '';
    }
  };

  return (
    <div className="field">
      <label className="lbl">Bukti / Dokumentasi (opsional)</label>
      {value && <img src={value} alt="Bukti transaksi" style={{ width: '100%', maxHeight: 160, objectFit: 'contain', borderRadius: 8, marginBottom: 8 }} />}
      <label style={{ display: 'block', border: '2px dashed #e2e8f0', borderRadius: 8, padding: 12, textAlign: 'center', cursor: uploading ? 'wait' : 'pointer', fontSize: 13, color: '#64748b' }}>
        {uploading ? 'Mengupload foto...' : value ? 'Ganti foto bukti' : 'Upload foto bukti / transfer'}
        <input type="file" accept="image/*" disabled={uploading} style={{ display: 'none' }} onChange={handleFile} />
      </label>
      {value && <button type="button" onClick={() => onChange('')} style={{ fontSize: 11, color: '#64748b', background: 'none', border: 'none', cursor: 'pointer', marginTop: 4 }}>Hapus foto</button>}
    </div>
  );
}
