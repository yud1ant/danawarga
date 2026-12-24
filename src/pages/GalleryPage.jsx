import { useMemo, useState } from 'react';
import useAppStore from '../store/appStore';
import { useShallow } from 'zustand/react/shallow';
import useAuthStore from '../store/authStore';
import { compressImage, todayStr, uid, resolveImageUrl } from '../utils';
import { uploadImage } from '../lib/mediaUpload';
import KembaliTutup from '../components/KembaliTutup';

const CATEGORY_OPTS = ['Kegiatan', 'Rapat', 'Kerja Bakti', 'Arisan', 'Perayaan', 'Pembangunan', 'Pengumuman', 'Lainnya'];

const prettyDate = (value) => {
  if (!value) return '-';
  const d = new Date(`${value}T00:00:00`);
  return d.toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });
};

function AlbumForm({ data, onSubmit, onClose, submitLabel }) {
  const [f, setF] = useState({
    title: data?.title || '',
    category: data?.category || 'Kegiatan',
    event_date: data?.event_date || todayStr(),
    location: data?.location || '',
    description: data?.description || '',
    cover_photo_id: data?.cover_photo_id || data?.photos?.[0]?.id || '',
    photos: (data?.photos || []).map(photo => ({ ...photo }))
  });
  const [isUploading, setIsUploading] = useState(false);

  const setField = (key, value) => setF(prev => ({ ...prev, [key]: value }));

  const handleFiles = async (event) => {
    const files = Array.from(event.target.files || []);
    if (!files.length) return;
    setIsUploading(true);
    try {
      const newPhotos = [];
      for (const file of files) {
        // uploadImage handles local compression before sending to Cloudinary
        const media = await uploadImage(file, { 
          folder: 'danawarga/gallery',
          maxW: 900,
          maxH: 900,
          quality: 0.58
        });
        
        newPhotos.push({
          id: `photo_${uid()}`,
          url: media.url, // legacy field
          media: media,   // new metadata field
          caption: '',
          uploaded_at: new Date().toISOString()
        });
      }
      setF(prev => {
        const merged = [...prev.photos, ...newPhotos];
        return {
          ...prev,
          photos: merged,
          cover_photo_id: prev.cover_photo_id || newPhotos[0]?.id || ''
        };
      });
    } catch {
      alert('Gagal memproses foto.');
    } finally {
      setIsUploading(false);
      event.target.value = '';
    }
  };

  const updatePhoto = (photoId, updates) => {
    setF(prev => ({
      ...prev,
      photos: prev.photos.map(photo => (photo.id === photoId ? { ...photo, ...updates } : photo))
    }));
  };

  const removePhoto = (photoId) => {
    setF(prev => {
      const nextPhotos = prev.photos.filter(photo => photo.id !== photoId);
      return {
        ...prev,
        photos: nextPhotos,
        cover_photo_id: prev.cover_photo_id === photoId ? (nextPhotos[0]?.id || '') : prev.cover_photo_id
      };
    });
  };

  const handleSubmit = () => {
    if (!f.title.trim()) return alert('Judul album wajib diisi.');
    if (!f.photos.length) return alert('Minimal unggah 1 foto.');
    onSubmit({
      title: f.title.trim(),
      category: f.category,
      event_date: f.event_date,
      location: f.location.trim(),
      description: f.description.trim(),
      cover_photo_id: f.cover_photo_id || f.photos[0]?.id || '',
      photos: f.photos
    });
  };

  return (
    <div className="card" style={{ padding: 18, border: '1px solid #dbe4ea' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
        <div>
          <div style={{ fontSize: 16, fontWeight: 900, color: '#0f172a' }}>{data ? 'Edit Album' : 'Album Baru'}</div>
          <div style={{ fontSize: 12, color: '#64748b', marginTop: 2 }}>Susun dokumentasi kegiatan komunitas dalam satu album yang rapi.</div>
        </div>
        <button className="btn-ghost btn-sm" onClick={onClose}>Tutup</button>
      </div>

      <div style={{ display: 'grid', gap: 12 }}>
        <div>
          <label className="lbl">Judul Album</label>
          <input value={f.title} onChange={e => setField('title', e.target.value)} placeholder="Contoh: Kerja Bakti RT 08 Bulan Mei" />
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
          <div>
            <label className="lbl">Kategori</label>
            <select value={f.category} onChange={e => setField('category', e.target.value)}>
              {CATEGORY_OPTS.map(option => <option key={option} value={option}>{option}</option>)}
            </select>
          </div>
          <div>
            <label className="lbl">Tanggal Kegiatan</label>
            <input type="date" value={f.event_date} onChange={e => setField('event_date', e.target.value)} />
          </div>
        </div>

        <div>
          <label className="lbl">Lokasi</label>
          <input value={f.location} onChange={e => setField('location', e.target.value)} placeholder="Balai warga, lapangan RT, pos ronda..." />
        </div>

        <div>
          <label className="lbl">Deskripsi</label>
          <textarea
            rows={3}
            value={f.description}
            onChange={e => setField('description', e.target.value)}
            placeholder="Tulis ringkasan kegiatan, suasana, atau hasil kegiatan."
            style={{ width: '100%', padding: '10px 12px', borderRadius: 10, border: '1px solid #cbd5e1', boxSizing: 'border-box', fontSize: 13, fontFamily: 'inherit' }}
          />
        </div>

        <div>
          <label className="lbl">Foto Album</label>
          <label style={{ display: 'block', border: '2px dashed #cbd5e1', borderRadius: 12, padding: '14px', textAlign: 'center', cursor: 'pointer', background: '#f8fafc', color: '#475569', fontSize: 13, fontWeight: 700 }}>
            {isUploading ? 'Memproses foto...' : '+ Tambah Foto'}
            <input type="file" accept="image/*" multiple style={{ display: 'none' }} onChange={handleFiles} />
          </label>
        </div>

        {f.photos.length > 0 && (
          <div style={{ display: 'grid', gap: 10 }}>
            {f.photos.map(photo => {
              const isCover = f.cover_photo_id === photo.id;
              return (
                <div key={photo.id} style={{ display: 'grid', gridTemplateColumns: '92px 1fr', gap: 12, padding: 10, borderRadius: 14, border: `1px solid ${isCover ? '#bfdbfe' : '#e2e8f0'}`, background: isCover ? '#eff6ff' : '#fff' }}>
                  <img src={resolveImageUrl(photo.media || photo.url, 'thumb')} alt="Album" style={{ width: 92, height: 92, objectFit: 'cover', borderRadius: 10 }} />
                  <div style={{ display: 'grid', gap: 8 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                      <span style={{ fontSize: 11, fontWeight: 800, color: isCover ? '#1d4ed8' : '#64748b' }}>{isCover ? 'Cover Album' : 'Foto Album'}</span>
                      <div style={{ display: 'flex', gap: 8 }}>
                        {!isCover && (
                          <button type="button" onClick={() => setField('cover_photo_id', photo.id)} style={{ border: 'none', background: '#dbeafe', color: '#1d4ed8', borderRadius: 999, padding: '4px 8px', fontSize: 10, fontWeight: 800, cursor: 'pointer' }}>
                            Jadikan Cover
                          </button>
                        )}
                        <button type="button" onClick={() => removePhoto(photo.id)} style={{ border: 'none', background: '#fee2e2', color: '#b91c1c', borderRadius: 999, padding: '4px 8px', fontSize: 10, fontWeight: 800, cursor: 'pointer' }}>
                          Hapus
                        </button>
                      </div>
                    </div>
                    <input
                      value={photo.caption || ''}
                      onChange={e => updatePhoto(photo.id, { caption: e.target.value })}
                      placeholder="Caption foto (opsional)"
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginTop: 4 }}>
          <button className="btn-ghost" onClick={onClose}>Batal</button>
          <button className="btn-primary" onClick={handleSubmit}>{submitLabel}</button>
        </div>
      </div>
    </div>
  );
}

function AlbumCard({ album, onOpen }) {
  const coverPhoto = album.photos?.find(photo => photo.id === album.cover_photo_id) || album.photos?.[0] || null;

  return (
    <button
      onClick={() => onOpen(album.id)}
      style={{
        border: '1px solid #dbe4ea',
        borderRadius: 22,
        padding: 0,
        background: '#fff',
        overflow: 'hidden',
        textAlign: 'left',
        cursor: 'pointer',
        boxShadow: '0 16px 36px -28px rgba(15,23,42,0.26)'
      }}
    >
      <div style={{ width: '100%', aspectRatio: '16 / 10', background: '#e2e8f0', position: 'relative' }}>
        {coverPhoto ? (
          <img src={resolveImageUrl(coverPhoto.media || coverPhoto.url, 'thumb')} alt={album.title} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
        ) : (
          <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 40 }}>🖼️</div>
        )}
        <div style={{ position: 'absolute', inset: 'auto 12px 12px auto', fontSize: 11, fontWeight: 800, color: '#fff', background: 'rgba(15,23,42,0.7)', padding: '6px 10px', borderRadius: 999 }}>
          {album.photos?.length || 0} foto
        </div>
      </div>

      <div style={{ padding: 16, display: 'grid', gap: 8 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <span style={{ fontSize: 11, fontWeight: 800, color: '#2563eb', background: '#dbeafe', borderRadius: 999, padding: '4px 8px' }}>
            {album.category || 'Kegiatan'}
          </span>
          <span style={{ fontSize: 11, fontWeight: 700, color: '#64748b' }}>{prettyDate(album.event_date)}</span>
        </div>
        <div style={{ fontSize: 19, fontWeight: 900, color: '#0f172a', lineHeight: 1.25 }}>{album.title}</div>
        <div style={{ fontSize: 12, color: '#64748b', lineHeight: 1.55 }}>
          {album.location ? `${album.location} · ` : ''}Disusun oleh {album.created_by_name || 'Pengurus'}
        </div>
      </div>
    </button>
  );
}

function AlbumDetail({ album, canManage, onBack, onEdit, onDelete, onOpenPhoto }) {
  const coverPhoto = album.photos?.find(photo => photo.id === album.cover_photo_id) || album.photos?.[0] || null;

  return (
    <div className="card" style={{ padding: 0, overflow: 'hidden', border: '1px solid #e2e8f0' }}>
      <div style={{ position: 'relative', width: '100%', aspectRatio: '16 / 8.8', background: '#e2e8f0' }}>
        {coverPhoto ? (
          <img src={resolveImageUrl(coverPhoto.media || coverPhoto.url)} alt={album.title} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
        ) : (
          <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 42 }}>🖼️</div>
        )}
        <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(180deg, rgba(15,23,42,0.08) 0%, rgba(15,23,42,0.7) 100%)' }} />
        <button
          className="btn-ghost btn-sm"
          onClick={onBack}
          style={{ position: 'absolute', top: 14, left: 14, background: 'rgba(255,255,255,0.94)', borderColor: 'rgba(255,255,255,0.94)' }}
        >
          ← Kembali
        </button>
        <div style={{ position: 'absolute', left: 18, right: 18, bottom: 18, color: '#fff' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginBottom: 8 }}>
            <span style={{ fontSize: 11, fontWeight: 800, background: 'rgba(255,255,255,0.16)', border: '1px solid rgba(255,255,255,0.18)', padding: '5px 9px', borderRadius: 999 }}>
              {album.category || 'Kegiatan'}
            </span>
            <span style={{ fontSize: 12, fontWeight: 700, color: 'rgba(255,255,255,0.88)' }}>{prettyDate(album.event_date)}</span>
            {album.location && <span style={{ fontSize: 12, fontWeight: 700, color: 'rgba(255,255,255,0.88)' }}>• {album.location}</span>}
          </div>
          <div style={{ fontSize: 'clamp(24px, 4vw, 34px)', fontWeight: 900, lineHeight: 1.15 }}>{album.title}</div>
          <div style={{ fontSize: 13, color: 'rgba(255,255,255,0.84)', marginTop: 6 }}>
            Disusun oleh {album.created_by_name || 'Pengurus'} • {album.photos?.length || 0} foto
          </div>
        </div>
      </div>

      <div style={{ padding: 18, display: 'grid', gap: 16 }}>
        {canManage && (
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button className="btn-ghost btn-sm" onClick={() => onEdit(album)}>Edit Album</button>
            <button className="btn-ghost btn-sm" style={{ color: '#b91c1c', borderColor: '#fecaca', background: '#fff5f5' }} onClick={() => onDelete(album)}>
              Hapus
            </button>
          </div>
        )}

        {album.description && (
          <div style={{ fontSize: 13, color: '#475569', lineHeight: 1.7, padding: 14, borderRadius: 14, background: '#f8fafc', border: '1px solid #edf2f7' }}>
            {album.description}
          </div>
        )}

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(148px, 1fr))', gap: 12 }}>
          {(album.photos || []).map((photo, index) => (
            <button
              key={photo.id}
              onClick={() => onOpenPhoto(album, index)}
              style={{ border: '1px solid #e2e8f0', padding: 0, borderRadius: 16, overflow: 'hidden', background: '#fff', cursor: 'pointer', textAlign: 'left' }}
            >
              <div style={{ width: '100%', aspectRatio: '4 / 4.5', background: '#e2e8f0' }}>
                <img src={resolveImageUrl(photo.media || photo.url, 'thumb')} alt={photo.caption || album.title} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
              </div>
              {photo.caption && (
                <div style={{ padding: '10px 12px', fontSize: 12, color: '#334155', lineHeight: 1.5, minHeight: 52 }}>
                  {photo.caption}
                </div>
              )}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

function DeleteAlbumConfirm({ album, onClose, onConfirm }) {
  return (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(15,23,42,0.55)', backdropFilter: 'blur(4px)', zIndex: 1200, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
      <KembaliTutup onTutup={onClose} />
      <div className="card" style={{ width: '100%', maxWidth: 360, padding: 20, borderRadius: 20, boxShadow: '0 20px 40px rgba(15,23,42,0.18)' }}>
        <div style={{ fontSize: 18, fontWeight: 900, color: '#0f172a', marginBottom: 6 }}>Hapus Album</div>
        <div style={{ fontSize: 13, color: '#64748b', lineHeight: 1.55, marginBottom: 18 }}>
          Album <strong style={{ color: '#0f172a' }}>{album?.title}</strong> beserta semua fotonya akan dihapus dari galeri.
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
          <button className="btn-ghost btn-block" onClick={onClose} style={{ padding: 11 }}>
            Batal
          </button>
          <button className="btn-primary btn-block" onClick={onConfirm} style={{ padding: 11, background: '#dc2626', borderColor: '#dc2626' }}>
            Hapus
          </button>
        </div>
      </div>
    </div>
  );
}

export default function GalleryPage() {
  const { galleryAlbums, addGalleryAlbum, updateGalleryAlbum, deleteGalleryAlbum, setToast } = useAppStore(useShallow(s => ({ galleryAlbums: s.galleryAlbums, addGalleryAlbum: s.addGalleryAlbum, updateGalleryAlbum: s.updateGalleryAlbum, deleteGalleryAlbum: s.deleteGalleryAlbum, setToast: s.setToast })));
  const { user } = useAuthStore();
  const userRoles = user?.roles || [user?.role || 'warga'];
  const canManage = userRoles.some(role => ['admin', 'bendahara', 'koordinator', 'kolektor', 'fotografer'].includes(role));

  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('Semua');
  const [selectedAlbumId, setSelectedAlbumId] = useState('');
  const [editingAlbum, setEditingAlbum] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [lightbox, setLightbox] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const albums = useMemo(() => {
    return [...(galleryAlbums || [])].sort((a, b) => {
      return (b.created_at || '').localeCompare(a.created_at || '');
    });
  }, [galleryAlbums]);

  const categories = useMemo(() => ['Semua', ...Array.from(new Set(albums.map(album => album.category).filter(Boolean)))], [albums]);

  const filteredAlbums = useMemo(() => {
    const q = search.trim().toLowerCase();
    return albums.filter(album => {
      const matchCategory = category === 'Semua' || album.category === category;
      const haystack = [album.title, album.description, album.location, album.created_by_name].join(' ').toLowerCase();
      const matchSearch = !q || haystack.includes(q);
      return matchCategory && matchSearch;
    });
  }, [albums, category, search]);

  const selectedAlbum = filteredAlbums.find(album => album.id === selectedAlbumId) || null;
  const totalPhotos = albums.reduce((sum, album) => sum + (album.photos?.length || 0), 0);
  const latestAlbum = albums[0];

  const openCreate = () => {
    setEditingAlbum(null);
    setShowForm(true);
    window.setTimeout(() => window.scrollTo({ top: 0, behavior: 'smooth' }), 0);
  };

  const openEdit = (album) => {
    setEditingAlbum(album);
    setShowForm(true);
    window.setTimeout(() => window.scrollTo({ top: 0, behavior: 'smooth' }), 0);
  };

  const closeForm = () => {
    setEditingAlbum(null);
    setShowForm(false);
  };

  const handleSubmitAlbum = (payload) => {
    if (editingAlbum) {
      updateGalleryAlbum(editingAlbum.id, payload);
      setSelectedAlbumId(editingAlbum.id);
      setToast('Album galeri diperbarui.');
    } else {
      const created = addGalleryAlbum({
        ...payload,
        created_by: user?.id || user?.warga_id || '',
        created_by_name: user?.nama || 'Pengurus'
      });
      setSelectedAlbumId(created.id);
      setToast('Album galeri berhasil dibuat.');
    }
    closeForm();
  };

  const handleDeleteAlbum = (album) => {
    deleteGalleryAlbum(album.id);
    setToast('Album galeri dihapus.', 'info');
    if (selectedAlbumId === album.id) setSelectedAlbumId('');
    setDeleteTarget(null);
  };

  const openPhoto = (album, index) => {
    setLightbox({ albumId: album.id, index });
  };

  const lightboxAlbum = albums.find(album => album.id === lightbox?.albumId) || null;
  const lightboxPhotos = lightboxAlbum?.photos || [];
  const lightboxPhoto = typeof lightbox?.index === 'number' ? lightboxPhotos[lightbox.index] : null;

  const moveLightbox = (direction) => {
    if (!lightboxPhotos.length) return;
    const nextIndex = (lightbox.index + direction + lightboxPhotos.length) % lightboxPhotos.length;
    setLightbox(prev => ({ ...prev, index: nextIndex }));
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
        <div style={{ background: '#0f172a', color: '#fff', padding: '6px 14px', borderRadius: 999, display: 'flex', alignItems: 'center', gap: 12, boxShadow: '0 4px 10px rgba(15,23,42,0.15)', width: 'max-content' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <span style={{ fontSize: 14, opacity: 0.8 }}>📁</span>
            <span style={{ fontSize: 13, fontWeight: 800 }}>{albums.length} Album</span>
          </div>
          <div style={{ width: 1, height: 12, background: 'rgba(255,255,255,0.25)' }} />
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <span style={{ fontSize: 14, opacity: 0.8 }}>🖼️</span>
            <span style={{ fontSize: 13, fontWeight: 800 }}>{totalPhotos} Foto</span>
          </div>
        </div>
      </div>

      {showForm && (
        <AlbumForm
          data={editingAlbum}
          onSubmit={handleSubmitAlbum}
          onClose={closeForm}
          submitLabel={editingAlbum ? 'Simpan Album' : '+ Buat Album'}
        />
      )}

      {!showForm && <div className="card" style={{ padding: 16 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12, flexWrap: 'wrap', marginBottom: 14 }}>
          <div>
            <div style={{ fontSize: 18, fontWeight: 900, color: '#0f172a' }}>
              {selectedAlbum ? 'Album Kegiatan Komunitas' : 'Galeri Warga'}
            </div>
            <div style={{ fontSize: 12, color: '#64748b', marginTop: 4 }}>
              {selectedAlbum
                ? 'Klik foto untuk melihat lebih besar dan telusuri dokumentasi kegiatan dalam satu album.'
                : 'Pilih album untuk membuka dokumentasi rapat, kerja bakti, arisan, perayaan, dan momen penting warga.'}
            </div>
          </div>
          {canManage && !selectedAlbum && <button className="btn-primary" onClick={openCreate}>+ Album Baru</button>}
        </div>

        {canManage && !selectedAlbum && (
          <div style={{ display: 'flex', alignItems: 'flex-start', gap: 10, padding: '11px 12px', borderRadius: 14, background: '#fffbeb', border: '1px solid #fde68a', color: '#92400e', fontSize: 12, lineHeight: 1.55, fontWeight: 700, marginBottom: 14 }}>
            <span style={{ fontSize: 15, lineHeight: 1.2 }}>!</span>
            <span>
              Kapasitas penyimpanan foto terbatas. Harap bijak saat mengunggah, pilih foto yang penting, jelas, dan mewakili kegiatan.
            </span>
          </div>
        )}

        {!selectedAlbum && (
          <div style={{ display: 'grid', gap: 10, gridTemplateColumns: 'minmax(0, 1fr)', marginBottom: 14 }}>
            <input
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Cari judul album, lokasi, atau deskripsi..."
              style={{ width: '100%', padding: '11px 14px', borderRadius: 10, border: '1px solid #d8e1e8', boxSizing: 'border-box' }}
            />
            <div className="chips" style={{ marginTop: 0 }}>
              {categories.map(option => (
                <button key={option} className={`chip${category === option ? ' active' : ''}`} onClick={() => setCategory(option)}>
                  {option}
                </button>
              ))}
            </div>
          </div>
        )}

        {filteredAlbums.length === 0 ? (
          <div style={{ padding: '40px 20px', textAlign: 'center', color: '#64748b', border: '1px dashed #d8e1e8', borderRadius: 16, background: '#f8fafc' }}>
            <div style={{ fontSize: 36, marginBottom: 10 }}>🖼️</div>
            <div style={{ fontSize: 15, fontWeight: 800, color: '#0f172a', marginBottom: 6 }}>Belum ada album galeri</div>
            <div style={{ fontSize: 12, maxWidth: 340, margin: '0 auto' }}>
              Mulai kumpulkan dokumentasi kegiatan komunitas dalam album yang rapi supaya warga mudah menelusuri momen penting.
            </div>
          </div>
        ) : selectedAlbum ? (
          <AlbumDetail
            album={selectedAlbum}
            canManage={canManage}
            onBack={() => setSelectedAlbumId('')}
            onEdit={openEdit}
            onDelete={setDeleteTarget}
            onOpenPhoto={openPhoto}
          />
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 16 }}>
            {filteredAlbums.map(album => (
              <AlbumCard key={album.id} album={album} onOpen={setSelectedAlbumId} />
            ))}
          </div>
        )}
      </div>}

      {lightboxPhoto && (
        <div
          onClick={() => setLightbox(null)}
          style={{ position: 'fixed', inset: 0, background: 'rgba(2,6,23,0.86)', zIndex: 9999, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 18 }}
        >
          <KembaliTutup onTutup={() => setLightbox(null)} />
          <div onClick={e => e.stopPropagation()} style={{ width: 'min(100%, 1000px)', display: 'grid', gap: 14 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', color: '#fff', gap: 12 }}>
              <div>
                <div style={{ fontSize: 18, fontWeight: 900 }}>{lightboxAlbum?.title}</div>
                <div style={{ fontSize: 12, color: 'rgba(255,255,255,0.74)', marginTop: 4 }}>
                  Foto {lightbox.index + 1} dari {lightboxPhotos.length}
                </div>
              </div>
              <button onClick={() => setLightbox(null)} style={{ border: 'none', background: 'rgba(255,255,255,0.12)', color: '#fff', borderRadius: 999, width: 40, height: 40, cursor: 'pointer', fontSize: 18 }}>
                ×
              </button>
            </div>
            <div style={{ position: 'relative', borderRadius: 20, overflow: 'hidden', background: '#0f172a' }}>
              <img src={resolveImageUrl(lightboxPhoto.media || lightboxPhoto.url)} alt={lightboxPhoto.caption || lightboxAlbum?.title} style={{ width: '100%', maxHeight: '72vh', objectFit: 'contain', display: 'block', margin: '0 auto' }} />
              {lightboxPhotos.length > 1 && (
                <>
                  <button onClick={() => moveLightbox(-1)} style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', border: 'none', background: 'rgba(15,23,42,0.55)', color: '#fff', width: 40, height: 40, borderRadius: 999, cursor: 'pointer', fontSize: 20 }}>
                    ‹
                  </button>
                  <button onClick={() => moveLightbox(1)} style={{ position: 'absolute', right: 12, top: '50%', transform: 'translateY(-50%)', border: 'none', background: 'rgba(15,23,42,0.55)', color: '#fff', width: 40, height: 40, borderRadius: 999, cursor: 'pointer', fontSize: 20 }}>
                    ›
                  </button>
                </>
              )}
            </div>
            {lightboxPhoto.caption && (
              <div style={{ background: 'rgba(255,255,255,0.08)', border: '1px solid rgba(255,255,255,0.12)', color: '#fff', borderRadius: 16, padding: '12px 14px', fontSize: 13, lineHeight: 1.6 }}>
                {lightboxPhoto.caption}
              </div>
            )}
          </div>
        </div>
      )}

      {deleteTarget && (
        <DeleteAlbumConfirm
          album={deleteTarget}
          onClose={() => setDeleteTarget(null)}
          onConfirm={() => handleDeleteAlbum(deleteTarget)}
        />
      )}
    </div>
  );
}
