import { useMemo, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import useAppStore from '../store/appStore';
import { useShallow } from 'zustand/react/shallow';
import useAuthStore from '../store/authStore';
import { todayStr } from '../utils';
import { uploadArchiveFile } from '../lib/mediaUpload';
import useAdminMode from '../lib/useAdminMode';
import KembaliTutup from '../components/KembaliTutup';

const CATEGORIES = ['Surat', 'Keuangan', 'Rapat', 'Legalitas', 'Kegiatan', 'Laporan', 'Proposal', 'Lainnya'];
const ALLOWED_TYPES = ['application/pdf', 'image/jpeg', 'image/png', 'image/webp'];
const MAX_FILE_SIZE = 5 * 1024 * 1024;

function fmtBytes(bytes = 0) {
  if (!bytes) return '-';
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

function fmtDate(value) {
  if (!value) return '-';
  return new Date(`${value}T00:00:00`).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });
}

function fileKind(file) {
  const type = file?.content_type || '';
  const format = file?.format || '';
  if (type.includes('pdf') || format === 'pdf') return 'PDF';
  return 'IMG';
}

function isOfficialReport(item) {
  return item?.metadata?.generatedFrom === 'laporan';
}

function ArchiveForm({ data, onSubmit, onClose, user }) {
  const [form, setForm] = useState({
    title: data?.title || '',
    category: data?.category || 'Surat',
    document_date: data?.document_date || todayStr(),
    visibility: data?.visibility || 'public',
    description: data?.description || '',
    file: data?.file || null,
  });
  const [busy, setBusy] = useState(false);

  const setField = (key, value) => setForm(prev => ({ ...prev, [key]: value }));

  const handleFile = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!ALLOWED_TYPES.includes(file.type)) {
      alert('File harus PDF, JPG, PNG, atau WEBP.');
      event.target.value = '';
      return;
    }
    if (file.size > MAX_FILE_SIZE) {
      alert('Ukuran file maksimal 5 MB.');
      event.target.value = '';
      return;
    }

    setBusy(true);
    try {
      const uploaded = await uploadArchiveFile(file, { folder: 'danawarga/archives' });
      setField('file', uploaded);
    } catch (err) {
      alert(err.message || 'Gagal upload file arsip.');
    } finally {
      setBusy(false);
      event.target.value = '';
    }
  };

  const submit = () => {
    if (!form.title.trim()) return alert('Judul dokumen wajib diisi.');
    if (!form.file?.url) return alert('File arsip wajib diupload.');
    onSubmit({
      ...form,
      title: form.title.trim(),
      description: form.description.trim(),
      created_by: user?.id || user?.warga_id || '',
      created_by_name: user?.nama || 'Admin',
    });
  };

  return (
    <div className="card" style={{ padding: 18, border: '1px solid #dbe4ea' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, marginBottom: 14 }}>
        <div>
          <div style={{ fontSize: 18, fontWeight: 900, color: '#0f172a' }}>{data ? 'Edit Arsip' : 'Upload Arsip'}</div>
          <div style={{ fontSize: 12, color: '#64748b', marginTop: 3 }}>Simpan dokumen PDF atau gambar untuk arsip komunitas.</div>
        </div>
        <button className="btn-ghost btn-sm" onClick={onClose} disabled={busy}>Tutup</button>
      </div>

      <div style={{ display: 'grid', gap: 12 }}>
        <div>
          <label className="lbl">Judul Dokumen</label>
          <input value={form.title} onChange={e => setField('title', e.target.value)} placeholder="Contoh: Notulen Rapat Bulanan" />
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
          <div>
            <label className="lbl">Kategori</label>
            <select value={form.category} onChange={e => setField('category', e.target.value)}>
              {CATEGORIES.map(cat => <option key={cat} value={cat}>{cat}</option>)}
            </select>
          </div>
          <div>
            <label className="lbl">Tanggal Dokumen</label>
            <input type="date" value={form.document_date} onChange={e => setField('document_date', e.target.value)} />
          </div>
        </div>

        <div>
          <label className="lbl">Visibilitas</label>
          <select value={form.visibility} onChange={e => setField('visibility', e.target.value)}>
            <option value="public">Publik - warga bisa download</option>
            <option value="private">Privat - hanya pengurus</option>
          </select>
        </div>

        <div>
          <label className="lbl">Deskripsi</label>
          <textarea value={form.description} onChange={e => setField('description', e.target.value)} rows={3} placeholder="Keterangan singkat dokumen..." style={{ width: '100%', boxSizing: 'border-box', resize: 'vertical' }} />
        </div>

        <div>
          <label className="lbl">File Arsip</label>
          <label style={{ display: 'block', border: '2px dashed #cbd5e1', borderRadius: 12, padding: '14px', textAlign: 'center', cursor: 'pointer', background: '#f8fafc', color: '#475569', fontSize: 13, fontWeight: 800 }}>
            {busy ? 'Mengupload...' : form.file?.url ? 'Ganti File' : '+ Pilih PDF/Gambar'}
            <input type="file" accept=".pdf,image/jpeg,image/png,image/webp" style={{ display: 'none' }} onChange={handleFile} />
          </label>
          {form.file?.url && (
            <div style={{ marginTop: 8, padding: '9px 10px', background: '#eff6ff', border: '1px solid #bfdbfe', borderRadius: 10, fontSize: 12, color: '#1e40af', fontWeight: 800 }}>
              {fileKind(form.file)} · {form.file.filename || 'File arsip'} · {fmtBytes(form.file.bytes)}
            </div>
          )}
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
          <button className="btn-ghost" onClick={onClose} disabled={busy}>Batal</button>
          <button className="btn-primary" onClick={submit} disabled={busy}>{data ? 'Simpan' : 'Upload'}</button>
        </div>
      </div>
    </div>
  );
}

function DeleteConfirm({ item, onClose, onConfirm }) {
  return (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(15,23,42,0.55)', backdropFilter: 'blur(4px)', zIndex: 1200, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
      <KembaliTutup onTutup={onClose} />
      <div className="card" style={{ width: '100%', maxWidth: 360, padding: 20, borderRadius: 20 }}>
        <div style={{ fontSize: 18, fontWeight: 900, color: '#0f172a', marginBottom: 6 }}>Hapus Arsip</div>
        <div style={{ fontSize: 13, color: '#64748b', lineHeight: 1.55, marginBottom: 18 }}>
          Arsip <strong style={{ color: '#0f172a' }}>{item?.title}</strong> akan dihapus dari daftar Kearsipan.
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
          <button className="btn-ghost btn-block" onClick={onClose}>Batal</button>
          <button className="btn-primary btn-block" onClick={onConfirm} style={{ background: '#dc2626', borderColor: '#dc2626' }}>Hapus</button>
        </div>
      </div>
    </div>
  );
}

export default function KearsipanPage() {
  const { archives, addArchive, updateArchive, deleteArchive, setToast } = useAppStore(useShallow(s => ({ archives: s.archives, addArchive: s.addArchive, updateArchive: s.updateArchive, deleteArchive: s.deleteArchive, setToast: s.setToast })));
  const { user, roles } = useAuthStore();
  const ctx = useOutletContext() || {};
  const userRoles = roles || user?.roles || [user?.role || 'warga'];
  const isAdmin = useAdminMode(userRoles);
  const isPengurus = isAdmin || ctx.isBendahara || ctx.isKoordinator || userRoles.some(role => ['bendahara', 'koordinator', 'kolektor'].includes(role));

  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('Semua');
  const [visibility, setVisibility] = useState('Semua');
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const visibleArchives = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...(archives || [])]
      .filter(item => isPengurus || item.visibility !== 'private')
      .filter(item => category === 'Semua' || item.category === category)
      .filter(item => visibility === 'Semua' || item.visibility === visibility)
      .filter(item => {
        const haystack = [item.title, item.description, item.category, item.file?.filename].join(' ').toLowerCase();
        return !q || haystack.includes(q);
      })
      .sort((a, b) => (b.document_date || b.created_at || '').localeCompare(a.document_date || a.created_at || ''));
  }, [archives, category, isPengurus, search, visibility]);

  const closeForm = () => {
    setShowForm(false);
    setEditing(null);
  };

  const submitArchive = (payload) => {
    if (editing) {
      updateArchive(editing.id, payload);
      setToast('Arsip diperbarui.');
    } else {
      addArchive(payload);
      setToast('Arsip berhasil ditambahkan.');
    }
    closeForm();
  };

  const removeArchive = () => {
    if (isOfficialReport(deleteTarget)) {
      setToast('Laporan resmi tidak dapat dihapus. Buat revisi dari menu Laporan.');
      setDeleteTarget(null);
      return;
    }
    deleteArchive(deleteTarget.id);
    setToast('Arsip dihapus.', 'info');
    setDeleteTarget(null);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 }}>
        <div>
          <div className="sec-title" style={{ padding: 0, background: 'none', border: 'none' }}>Kearsipan</div>
          <div style={{ fontSize: 12, color: '#64748b', marginTop: 4 }}>Daftar dokumen komunitas untuk dibuka atau didownload.</div>
        </div>
        {isAdmin && !showForm && <button className="btn-primary" onClick={() => setShowForm(true)}>+ Upload</button>}
      </div>

      {showForm && (
        <ArchiveForm
          data={editing}
          user={user}
          onSubmit={submitArchive}
          onClose={closeForm}
        />
      )}

      {!showForm && (
        <div className="card" style={{ padding: 16 }}>
          {isAdmin && (
            <div style={{ display: 'flex', alignItems: 'flex-start', gap: 10, padding: '11px 12px', borderRadius: 14, background: '#fffbeb', border: '1px solid #fde68a', color: '#92400e', fontSize: 12, lineHeight: 1.55, fontWeight: 700, marginBottom: 14 }}>
              <span style={{ fontSize: 15, lineHeight: 1.2 }}>!</span>
              <span>
                Kapasitas penyimpanan arsip terbatas. Harap bijak saat mengunggah, simpan dokumen yang penting, jelas, dan benar-benar diperlukan komunitas.
              </span>
            </div>
          )}
          <div style={{ display: 'grid', gap: 10, marginBottom: 14 }}>
            <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Cari arsip..." />
            <div style={{ display: 'grid', gridTemplateColumns: isPengurus ? '1fr 1fr' : '1fr', gap: 8 }}>
              <select value={category} onChange={e => setCategory(e.target.value)}>
                {['Semua', ...CATEGORIES].map(cat => <option key={cat} value={cat}>{cat}</option>)}
              </select>
              {isPengurus && (
                <select value={visibility} onChange={e => setVisibility(e.target.value)}>
                  <option value="Semua">Semua akses</option>
                  <option value="public">Publik</option>
                  <option value="private">Privat</option>
                </select>
              )}
            </div>
          </div>

          {visibleArchives.length === 0 ? (
            <div className="empty">Belum ada arsip yang bisa ditampilkan.</div>
          ) : (
            <div style={{ display: 'grid', gap: 10 }}>
              {visibleArchives.map(item => (
                <div key={item.id} className="list-item" style={{ display: 'grid', gap: 10 }}>
                  <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start' }}>
                    <div style={{ width: 42, height: 42, borderRadius: 12, background: fileKind(item.file) === 'PDF' ? '#fee2e2' : '#dbeafe', color: fileKind(item.file) === 'PDF' ? '#b91c1c' : '#1d4ed8', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 11, fontWeight: 900, flexShrink: 0 }}>
                      {fileKind(item.file)}
                    </div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      {isOfficialReport(item) && (
                        <div style={{ display: 'inline-flex', marginBottom: 5, fontSize: 10, fontWeight: 900, color: '#047857', background: '#ecfdf5', border: '1px solid #a7f3d0', borderRadius: 999, padding: '4px 8px', textTransform: 'uppercase' }}>
                          Laporan Resmi
                        </div>
                      )}
                      <div style={{ fontSize: 14, fontWeight: 900, color: '#0f172a', lineHeight: 1.35, wordBreak: 'break-word' }}>{item.title}</div>
                      <div style={{ fontSize: 11, color: '#64748b', marginTop: 4, lineHeight: 1.5 }}>
                        {item.category} · {fmtDate(item.document_date)} · {fmtBytes(item.file?.bytes)}
                      </div>
                      {item.description && <div style={{ fontSize: 12, color: '#475569', marginTop: 7, lineHeight: 1.55 }}>{item.description}</div>}
                    </div>
                    <span style={{ fontSize: 10, fontWeight: 900, color: item.visibility === 'private' ? '#92400e' : '#15803d', background: item.visibility === 'private' ? '#fef3c7' : '#dcfce7', borderRadius: 999, padding: '4px 8px', whiteSpace: 'nowrap' }}>
                      {item.visibility === 'private' ? 'Privat' : 'Publik'}
                    </span>
                  </div>

                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    <a className="btn-sm btn-ghost" href={item.file?.url} download={item.file?.filename || item.title} style={{ textDecoration: 'none' }}>Download</a>
                    {isAdmin && !isOfficialReport(item) && (
                      <>
                        <button className="btn-sm btn-ghost" onClick={() => { setEditing(item); setShowForm(true); }}>Edit</button>
                        <button className="btn-sm" style={{ background: '#fee2e2', color: '#b91c1c' }} onClick={() => setDeleteTarget(item)}>Hapus</button>
                      </>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {deleteTarget && (
        <DeleteConfirm
          item={deleteTarget}
          onClose={() => setDeleteTarget(null)}
          onConfirm={removeArchive}
        />
      )}
    </div>
  );
}
