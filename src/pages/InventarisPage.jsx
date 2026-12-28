import { isMasjid } from '../lib/masjid';
import { useMemo, useState } from 'react';
import useAppStore from '../store/appStore';
import { useShallow } from 'zustand/react/shallow';
import useAuthStore from '../store/authStore';
import { todayStr, resolveImageUrl } from '../utils';
import { uploadImage } from '../lib/mediaUpload';
import RupiahInput from '../components/RupiahInput';
import useAdminMode from '../lib/useAdminMode';
import KembaliTutup from '../components/KembaliTutup';

const KONDISI_OPTS = ['Bagus', 'Perlu Perbaikan', 'Rusak', 'Hilang'];
const KATEGORI_OPTS = ['Umum', 'Elektronik', 'Perabot', 'Kebersihan', 'Keamanan', 'Olahraga', 'Dapur', 'Lainnya'];
const ASAL_OPTS = ['Beli', 'Donasi'];
const SATUAN_OPTS = ['Unit', 'Buah', 'Set', 'Lembar', 'Kg', 'Liter', 'Meter', 'Pasang', 'Lusin'];
const STATUS_BARANG_WARGA = ['tersedia', 'dipinjam', 'nonaktif'];

const KONDISI_STYLE = {
  Bagus: { bg: '#f0fdf4', color: '#16a34a', border: '#bbf7d0' },
  'Perlu Perbaikan': { bg: '#fffbeb', color: '#d97706', border: '#fde68a' },
  Rusak: { bg: '#fff1f2', color: '#be123c', border: '#fecdd3' },
  Hilang: { bg: '#f8fafc', color: '#64748b', border: '#e2e8f0' },
};

const STATUS_STYLE = {
  tersedia: { bg: '#f0fdf4', color: '#16a34a', border: '#bbf7d0', label: 'Tersedia' },
  dipinjam: { bg: '#eff6ff', color: '#1d4ed8', border: '#bfdbfe', label: 'Dipinjam' },
  nonaktif: { bg: '#f8fafc', color: '#64748b', border: '#e2e8f0', label: 'Nonaktif' },
};

const inputStyle = {
  width: '100%',
  padding: '8px 12px',
  borderRadius: 8,
  border: '1px solid #cbd5e1',
  boxSizing: 'border-box',
  fontSize: 13,
  background: '#fff',
};

const labelStyle = {
  fontSize: 11,
  fontWeight: 700,
  color: '#64748b',
  textTransform: 'uppercase',
  display: 'block',
  marginBottom: 4,
};

function FieldLabel({ children }) {
  return <label style={labelStyle}>{children}</label>;
}

function PhotoInput({ value, onChange, folder }) {
  const [uploading, setUploading] = useState(false);

  const handleFoto = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const media = await uploadImage(file, { folder, maxW: 1000, maxH: 1000 });
      onChange(media);
    } catch {
      alert('Gagal mengupload gambar');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  return (
    <div>
      <FieldLabel>Foto Barang - Opsional</FieldLabel>
      {value && (
        <div style={{ marginBottom: 8, borderRadius: 8, overflow: 'hidden', border: '1px solid #e2e8f0', maxHeight: 160 }}>
          <img src={resolveImageUrl(value, 'thumb')} alt="Preview" style={{ width: '100%', height: 160, objectFit: 'cover', display: 'block' }} />
        </div>
      )}
      <label style={{ display: 'block', border: '2px dashed #cbd5e1', borderRadius: 8, padding: 12, textAlign: 'center', cursor: 'pointer', fontSize: 13, color: '#64748b' }}>
        {uploading ? 'Mengupload...' : value ? 'Ganti Foto' : 'Upload Foto Barang'}
        <input type="file" accept="image/*" style={{ display: 'none' }} onChange={handleFoto} disabled={uploading} />
      </label>
      {value && (
        <button type="button" onClick={() => onChange('')} style={{ fontSize: 11, color: '#94a3b8', background: 'none', border: 'none', cursor: 'pointer', marginTop: 4 }}>
          Hapus foto
        </button>
      )}
    </div>
  );
}

function FormActions({ data, onClose }) {
  return (
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginTop: 4 }}>
      <button type="button" onClick={onClose} style={{ padding: 10, borderRadius: 8, border: '1px solid #e2e8f0', background: '#f8fafc', cursor: 'pointer', fontWeight: 600, fontSize: 13 }}>
        Batal
      </button>
      <button type="submit" style={{ padding: 10, borderRadius: 8, border: 'none', background: '#1d4ed8', color: '#fff', cursor: 'pointer', fontWeight: 700, fontSize: 13 }}>
        {data ? 'Simpan Perubahan' : 'Simpan Barang'}
      </button>
    </div>
  );
}

function InventarisForm({ data, wargaList, onSubmit, onClose }) {
  const masjid = useAppStore(s => isMasjid(s.settings));
  const [f, setF] = useState({
    nama: data?.nama || '',
    kategori: data?.kategori || 'Umum',
    jumlah: data?.jumlah || 1,
    satuan: data?.satuan || 'Unit',
    kondisi: data?.kondisi || 'Bagus',
    asal: data?.asal || 'Beli',
    penyumbang_warga_id: data?.penyumbang_warga_id || '',
    nama_penyumbang: data?.nama_penyumbang || '',
    tanggal_perolehan: data?.tanggal_perolehan || todayStr(),
    harga_perolehan: data?.harga_perolehan || '',
    lokasi_penyimpanan: data?.lokasi_penyimpanan || '',
    foto: data?.foto || '',
    catatan: data?.catatan || '',
  });

  const setField = (key, value) => setF(prev => ({ ...prev, [key]: value }));

  const handleWargaChange = (wid) => {
    const w = wargaList.find(x => x.id === wid);
    setF(prev => ({ ...prev, penyumbang_warga_id: wid, nama_penyumbang: w ? w.nama : prev.nama_penyumbang }));
  };

  const submit = (e) => {
    e.preventDefault();
    if (!f.nama.trim()) return alert('Nama barang wajib diisi');
    if (+f.jumlah <= 0) return alert('Jumlah harus lebih dari 0');
    onSubmit(f);
  };

  return (
    <form onSubmit={submit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <div>
        <FieldLabel>Nama Barang *</FieldLabel>
        <input value={f.nama} onChange={e => setField('nama', e.target.value)} placeholder={masjid ? 'Contoh: Karpet sajadah 1x6 m' : 'Contoh: Tenda Lipat 3x3m'} style={inputStyle} />
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
        <div>
          <FieldLabel>Kategori</FieldLabel>
          <select value={f.kategori} onChange={e => setField('kategori', e.target.value)} style={inputStyle}>
            {KATEGORI_OPTS.map(k => <option key={k}>{k}</option>)}
          </select>
        </div>
        <div>
          <FieldLabel>Kondisi</FieldLabel>
          <select value={f.kondisi} onChange={e => setField('kondisi', e.target.value)} style={inputStyle}>
            {KONDISI_OPTS.map(k => <option key={k}>{k}</option>)}
          </select>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
        <div>
          <FieldLabel>Jumlah *</FieldLabel>
          <input type="number" inputMode="numeric" min="1" value={f.jumlah} onChange={e => setField('jumlah', e.target.value)} style={inputStyle} />
        </div>
        <div>
          <FieldLabel>Satuan</FieldLabel>
          <select value={f.satuan} onChange={e => setField('satuan', e.target.value)} style={inputStyle}>
            {SATUAN_OPTS.map(s => <option key={s}>{s}</option>)}
          </select>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
        <div>
          <FieldLabel>Asal Barang</FieldLabel>
          <select value={f.asal} onChange={e => setField('asal', e.target.value)} style={inputStyle}>
            {ASAL_OPTS.map(a => <option key={a}>{a}</option>)}
          </select>
        </div>
        <div>
          <FieldLabel>Tanggal Diterima</FieldLabel>
          <input type="date" value={f.tanggal_perolehan} onChange={e => setField('tanggal_perolehan', e.target.value)} style={inputStyle} />
        </div>
      </div>

      {f.asal === 'Donasi' && (
        <div style={{ background: '#eff6ff', borderRadius: 10, padding: 12, border: '1px solid #dbeafe' }}>
          <FieldLabel>Nama Penyumbang</FieldLabel>
          <select value={f.penyumbang_warga_id} onChange={e => handleWargaChange(e.target.value)} style={{ ...inputStyle, borderColor: '#bfdbfe', marginBottom: 8 }}>
            <option value="">-- Pilih dari daftar warga --</option>
            {(wargaList || []).filter(w => w.aktif !== false).map(w => <option key={w.id} value={w.id}>{w.nama}</option>)}
          </select>
          <input value={f.nama_penyumbang} onChange={e => setF(prev => ({ ...prev, nama_penyumbang: e.target.value, penyumbang_warga_id: '' }))} placeholder="Atau ketik nama penyumbang..." style={{ ...inputStyle, borderColor: '#bfdbfe' }} />
        </div>
      )}

      <div>
        <FieldLabel>Lokasi Penyimpanan</FieldLabel>
        <input value={f.lokasi_penyimpanan} onChange={e => setField('lokasi_penyimpanan', e.target.value)} placeholder={masjid ? 'Contoh: ruang utama, gudang...' : 'Contoh: Posko RT, gudang...'} style={inputStyle} />
      </div>

      <div>
        <FieldLabel>Estimasi Nilai (Rp) - Opsional</FieldLabel>
        <RupiahInput inputMode="numeric" min="0" value={f.harga_perolehan} onChange={e => setField('harga_perolehan', e.target.value)} placeholder="0" style={inputStyle} />
      </div>

      <PhotoInput value={f.foto} onChange={value => setField('foto', value)} folder="danawarga/inventaris" />

      <div>
        <FieldLabel>Catatan - Opsional</FieldLabel>
        <textarea value={f.catatan} onChange={e => setField('catatan', e.target.value)} placeholder="Catatan tambahan..." rows={2} style={{ ...inputStyle, fontFamily: 'inherit' }} />
      </div>

      <FormActions data={data} onClose={onClose} />
    </form>
  );
}

function BarangWargaForm({ data, onSubmit, onClose }) {
  const [f, setF] = useState({
    nama: data?.nama || '',
    deskripsi: data?.deskripsi || '',
    foto: data?.foto || '',
  });

  const setField = (key, value) => setF(prev => ({ ...prev, [key]: value }));

  const submit = (e) => {
    e.preventDefault();
    if (!f.nama.trim()) return alert('Nama barang wajib diisi');
    onSubmit(f);
  };

  return (
    <form onSubmit={submit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <div>
        <FieldLabel>Nama Barang *</FieldLabel>
        <input value={f.nama} onChange={e => setField('nama', e.target.value)} placeholder="Contoh: Bor listrik, tangga lipat..." style={inputStyle} />
      </div>

      <div>
        <FieldLabel>Deskripsi</FieldLabel>
        <textarea value={f.deskripsi} onChange={e => setField('deskripsi', e.target.value)} placeholder="Ceritakan barangnya singkat saja..." rows={2} style={{ ...inputStyle, fontFamily: 'inherit' }} />
      </div>

      <PhotoInput value={f.foto} onChange={value => setField('foto', value)} folder="danawarga/barang-warga" />

      <FormActions data={data} onClose={onClose} />
    </form>
  );
}

function Badge({ children, style }) {
  return (
    <span style={{ fontSize: 10, padding: '3px 8px', borderRadius: 20, border: `1px solid ${style.border}`, background: style.bg, color: style.color, fontWeight: 700, whiteSpace: 'nowrap' }}>
      {children}
    </span>
  );
}

export default function InventarisPage() {
  const {
    inventaris,
    barangWarga,
    addInventaris,
    updateInventaris,
    deleteInventaris,
    addBarangWarga,
    updateBarangWarga,
    deleteBarangWarga,
    wargaList,
  } = useAppStore(useShallow(s => ({ inventaris: s.inventaris, barangWarga: s.barangWarga, addInventaris: s.addInventaris, updateInventaris: s.updateInventaris, deleteInventaris: s.deleteInventaris, addBarangWarga: s.addBarangWarga, updateBarangWarga: s.updateBarangWarga, deleteBarangWarga: s.deleteBarangWarga, wargaList: s.wargaList })));
  const { user } = useAuthStore();

  const userRoles = user?.roles || [user?.role || 'warga'];
  const isAdmin = useAdminMode(userRoles);
  const userId = user?.id || user?.warga_id || '';

  const [activeTab, setActiveTab] = useState('inventaris');
  const [showForm, setShowForm] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [pendingDelete, setPendingDelete] = useState(null);
  const [showBorrowRules, setShowBorrowRules] = useState(false);
  const [search, setSearch] = useState('');
  const [kategori, setKategori] = useState('Semua');

  const closeForm = () => {
    setShowForm(false);
    setEditingItem(null);
  };

  const switchTab = (tab) => {
    setActiveTab(tab);
    closeForm();
    setSearch('');
    setKategori('Semua');
  };

  const filteredInventaris = useMemo(() => {
    return (inventaris || []).filter(item => {
      const q = search.toLowerCase();
      const matchSearch = !q || (item.nama || '').toLowerCase().includes(q) || (item.nama_penyumbang || '').toLowerCase().includes(q) || (item.lokasi_penyimpanan || '').toLowerCase().includes(q);
      return matchSearch;
    });
  }, [inventaris, search]);

  const filteredBarangWarga = useMemo(() => {
    return (barangWarga || []).filter(item => {
      const q = search.toLowerCase();
      const ownerName = item.owner_name || wargaList.find(w => w.id === item.owner_id)?.nama || '';
      const matchSearch = !q || (item.nama || '').toLowerCase().includes(q) || ownerName.toLowerCase().includes(q) || (item.lokasi || '').toLowerCase().includes(q);
      return matchSearch;
    });
  }, [barangWarga, wargaList, search]);

  const stats = useMemo(() => ({
    totalInv: (inventaris || []).length,
    bagus: (inventaris || []).filter(i => i.kondisi === 'Bagus').length,
    donasi: (inventaris || []).filter(i => i.asal === 'Donasi').length,
    totalBarangWarga: (barangWarga || []).length,
    tersedia: (barangWarga || []).filter(i => i.status === 'tersedia').length,
  }), [inventaris, barangWarga]);

  const handleAddInventaris = (form) => {
    if (!isAdmin) return;
    addInventaris({ ...form, jumlah: +form.jumlah, harga_perolehan: +form.harga_perolehan || 0 });
    closeForm();
  };

  const handleUpdateInventaris = (form) => {
    if (!isAdmin || !editingItem) return;
    updateInventaris(editingItem.id, { ...form, jumlah: +form.jumlah, harga_perolehan: +form.harga_perolehan || 0 });
    closeForm();
  };

  const handleAddBarangWarga = (form) => {
    if (!userId) return alert('Data pengguna belum terbaca. Silakan login ulang.');
    addBarangWarga({
      ...form,
      kategori: 'Umum',
      kondisi: 'Bagus',
      status: 'tersedia',
      aturan_pinjam: '',
      kontak: '',
      lokasi: '',
      owner_id: userId,
      owner_name: user?.nama || 'Warga',
    });
    closeForm();
  };

  const handleUpdateBarangWarga = (form) => {
    if (!editingItem) return;
    const canEdit = canManageBarangWarga(editingItem, user, isAdmin);
    if (!canEdit) return;
    updateBarangWarga(editingItem.id, {
      ...form,
      kategori: editingItem.kategori || 'Umum',
      kondisi: editingItem.kondisi || 'Bagus',
      status: editingItem.status || 'tersedia',
      aturan_pinjam: editingItem.aturan_pinjam || '',
      kontak: editingItem.kontak || '',
      lokasi: editingItem.lokasi || '',
    });
    closeForm();
  };

  const handleEdit = (item) => {
    setEditingItem(item);
    setShowForm(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDeleteInventaris = (item) => {
    if (!isAdmin) return;
    setPendingDelete({ type: 'inventaris', item });
  };

  const handleDeleteBarangWarga = (item) => {
    const canDelete = canManageBarangWarga(item, user, isAdmin);
    if (!canDelete) return;
    setPendingDelete({ type: 'barangWarga', item });
  };

  const confirmDelete = () => {
    if (!pendingDelete?.item) return;
    if (pendingDelete.type === 'inventaris') {
      deleteInventaris(pendingDelete.item.id);
    } else {
      deleteBarangWarga(pendingDelete.item.id);
    }
    setPendingDelete(null);
  };

  const isInv = activeTab === 'inventaris';
  const sourceItems = isInv ? (inventaris || []) : (barangWarga || []);
  const categories = isInv
    ? [...new Set((inventaris || []).map(i => i.kategori || 'Umum'))].sort((a, b) => a.localeCompare(b, 'id'))
    : [];
  const visibleInventaris = kategori === 'Semua' ? filteredInventaris : filteredInventaris.filter(i => (i.kategori || 'Umum') === kategori);
  const perluServis = (inventaris || []).filter(i => i.kondisi && i.kondisi !== 'Bagus').length;
  const myListingCount = (barangWarga || []).filter(i => canManageBarangWarga(i, user, false)).length;

  const subtitle = isInv
    ? (isAdmin
      ? `${stats.totalInv} barang${perluServis ? ` · ${perluServis} perlu perhatian` : ''}`
      : 'Barang milik bersama komunitas')
    : 'Barang pribadi warga yang boleh dipinjam';
  const canShowAdd = isInv ? isAdmin : !!userId;
  const addText = isInv ? 'Tambah' : 'Listing';

  const setKondisi = (item, kondisi) => { if (isAdmin) updateInventaris(item.id, { kondisi }); };
  const setStatus = (item, status) => { if (canManageBarangWarga(item, user, isAdmin)) updateBarangWarga(item.id, { status }); };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
        <div style={{ minWidth: 0 }}>
          <h2 style={{ fontSize: 20, fontWeight: 900, margin: 0, color: '#0f172a' }}>Inventaris</h2>
          <div style={{ fontSize: 12, color: '#64748b', marginTop: 2 }}>{subtitle}</div>
        </div>
        {canShowAdd && !showForm && (
          <button
            onClick={() => setShowForm(true)}
            style={{ padding: '9px 14px', borderRadius: 12, border: 'none', background: '#e11d48', color: '#fff', fontWeight: 800, fontSize: 13, cursor: 'pointer', whiteSpace: 'nowrap' }}
          >
            + {addText}
          </button>
        )}
      </div>

      <div role="tablist" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', background: '#f1f5f9', borderRadius: 12, padding: 3 }}>
        {[
          { id: 'inventaris', label: 'Inventaris', count: stats.totalInv },
          { id: 'barangWarga', label: 'Pinjam warga', count: stats.totalBarangWarga },
        ].map(t => (
          <button
            key={t.id}
            role="tab"
            aria-selected={activeTab === t.id}
            onClick={() => switchTab(t.id)}
            style={{ padding: '9px 8px', borderRadius: 10, border: 'none', cursor: 'pointer', fontSize: 13, fontWeight: 800, background: activeTab === t.id ? '#fff' : 'transparent', color: activeTab === t.id ? '#0f172a' : '#64748b', boxShadow: activeTab === t.id ? '0 1px 3px rgba(15,23,42,.12)' : 'none' }}
          >
            {t.label} · {t.count}
          </button>
        ))}
      </div>

      {showForm && (
        <div style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: 16, padding: 18 }}>
          <div style={{ fontWeight: 900, fontSize: 15, marginBottom: 14, color: '#0f172a' }}>
            {editingItem ? 'Ubah barang' : isInv ? 'Tambah inventaris' : 'Listing barang pinjaman'}
          </div>
          {isInv ? (
            <InventarisForm data={editingItem} wargaList={wargaList} onSubmit={editingItem ? handleUpdateInventaris : handleAddInventaris} onClose={closeForm} />
          ) : (
            <BarangWargaForm data={editingItem} onSubmit={editingItem ? handleUpdateBarangWarga : handleAddBarangWarga} onClose={closeForm} />
          )}
        </div>
      )}

      {isInv && isAdmin && stats.totalInv > 0 && (
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
          <StatTile label="Kondisi bagus" value={`${stats.bagus} / ${stats.totalInv}`} />
          <StatTile label="Dari donasi" value={stats.donasi} />
        </div>
      )}
      {!isInv && (
        <div style={{ background: '#f0fdf4', border: '1px solid #bbf7d0', borderRadius: 14, padding: '12px 14px', display: 'flex', gap: 10, alignItems: 'center' }}>
          <div style={{ flex: 1, fontSize: 12, color: '#166534', lineHeight: 1.5 }}>
            Barang tetangga yang jarang dipakai bisa dipinjam, daripada beli sendiri. {stats.tersedia} tersedia{myListingCount ? ` · ${myListingCount} milik Anda` : ''}.
          </div>
          <button onClick={() => setShowBorrowRules(true)} style={{ padding: '7px 10px', borderRadius: 10, border: '1px solid #bbf7d0', background: '#fff', color: '#15803d', fontSize: 12, fontWeight: 800, cursor: 'pointer', whiteSpace: 'nowrap' }}>
            Aturan
          </button>
        </div>
      )}

      {isInv && categories.length > 1 && (
        <div style={{ display: 'flex', gap: 6, overflowX: 'auto', paddingBottom: 2 }}>
          {['Semua', ...categories].map(c => (
            <button
              key={c}
              onClick={() => setKategori(c)}
              style={{ flexShrink: 0, padding: '6px 12px', borderRadius: 999, fontSize: 12, fontWeight: 700, cursor: 'pointer', border: kategori === c ? '1px solid #0f172a' : '1px solid #e2e8f0', background: kategori === c ? '#0f172a' : '#fff', color: kategori === c ? '#fff' : '#475569' }}
            >
              {c}
            </button>
          ))}
        </div>
      )}

      {sourceItems.length > 3 && (
        <input
          value={search}
          onChange={e => setSearch(e.target.value)}
          placeholder={isInv ? 'Cari barang, lokasi, penyumbang' : 'Cari barang atau pemilik'}
          style={{ width: '100%', padding: '10px 14px', borderRadius: 12, border: '1px solid #e2e8f0', fontSize: 13, boxSizing: 'border-box', background: '#f8fafc' }}
        />
      )}

      {isInv ? (
        visibleInventaris.length === 0 ? (
          <EmptyState
            text={(inventaris || []).length === 0 ? 'Belum ada inventaris yang dicatat' : 'Tidak ada barang yang cocok'}
            hint={(inventaris || []).length === 0 && isAdmin ? 'Tekan "+ Tambah" untuk mencatat barang pertama.' : ''}
          />
        ) : (
          <ItemList>
            {visibleInventaris.map(item => {
              const k = KONDISI_STYLE[item.kondisi] || KONDISI_STYLE.Bagus;
              const warga = item.penyumbang_warga_id ? wargaList.find(w => w.id === item.penyumbang_warga_id) : null;
              const penyumbang = warga?.nama || item.nama_penyumbang;
              const meta = [
                `${item.jumlah || 0} ${String(item.satuan || 'unit').toLowerCase()}`,
                item.lokasi_penyimpanan,
                item.asal === 'Donasi' && penyumbang ? `Donasi ${penyumbang}` : null,
              ].filter(Boolean).join(' · ');
              return (
                <ItemRow
                  key={item.id}
                  item={item}
                  meta={meta}
                  note={item.catatan}
                  badge={<Badge style={k}>{item.kondisi || 'Bagus'}</Badge>}
                  menu={isAdmin ? [
                    { label: 'Ubah data', onClick: () => handleEdit(item) },
                    ...KONDISI_OPTS.filter(o => o !== (item.kondisi || 'Bagus')).map(o => ({ label: `Tandai: ${o}`, onClick: () => setKondisi(item, o) })),
                    { label: 'Hapus', danger: true, onClick: () => handleDeleteInventaris(item) },
                  ] : null}
                />
              );
            })}
          </ItemList>
        )
      ) : (
        filteredBarangWarga.length === 0 ? (
          <EmptyState
            text={(barangWarga || []).length === 0 ? 'Belum ada barang yang bisa dipinjam' : 'Tidak ada barang yang cocok'}
            hint={(barangWarga || []).length === 0 && userId ? 'Punya barang yang jarang dipakai? Tekan "+ Listing".' : ''}
          />
        ) : (
          <ItemList>
            {filteredBarangWarga.map(item => {
              const status = STATUS_STYLE[item.status] || STATUS_STYLE.tersedia;
              const ownerName = item.owner_name || wargaList.find(w => w.id === item.owner_id)?.nama || 'Warga';
              const canEdit = canManageBarangWarga(item, user, isAdmin);
              const next = item.status === 'dipinjam' ? 'tersedia' : 'dipinjam';
              return (
                <ItemRow
                  key={item.id}
                  item={item}
                  meta={`Milik ${ownerName}`}
                  note={item.deskripsi}
                  badge={<Badge style={status}>{status.label}</Badge>}
                  menu={canEdit ? [
                    { label: next === 'dipinjam' ? 'Tandai sedang dipinjam' : 'Tandai sudah kembali', onClick: () => setStatus(item, next) },
                    { label: 'Ubah data', onClick: () => handleEdit(item) },
                    { label: 'Hapus', danger: true, onClick: () => handleDeleteBarangWarga(item) },
                  ] : null}
                />
              );
            })}
          </ItemList>
        )
      )}

      {pendingDelete && (
        <ConfirmDialog
          title={pendingDelete.type === 'inventaris' ? 'Hapus inventaris?' : 'Hapus listing?'}
          message={`Barang "${pendingDelete.item.nama}" akan dihapus dari daftar.`}
          confirmText="Hapus"
          onCancel={() => setPendingDelete(null)}
          onConfirm={confirmDelete}
        />
      )}

      {showBorrowRules && <BorrowRulesDialog onClose={() => setShowBorrowRules(false)} />}
    </div>
  );
}

function canManageBarangWarga(item, user, isAdmin) {
  if (isAdmin) return true;
  if (!item || !user) return false;
  const userKeys = [user.id, user.warga_id, user.hp].filter(Boolean).map(String);
  const ownerKeys = [item.owner_id, item.owner_hp].filter(Boolean).map(String);
  if (ownerKeys.some(owner => userKeys.includes(owner))) return true;
  return !!item.owner_name && !!user.nama && item.owner_name.trim().toLowerCase() === user.nama.trim().toLowerCase();
}

function EmptyState({ text, hint }) {
  return (
    <div style={{ textAlign: 'center', padding: '36px 20px', color: '#94a3b8', background: '#fff', border: '1px dashed #e2e8f0', borderRadius: 16 }}>
      <div style={{ fontSize: 30, marginBottom: 6 }} aria-hidden="true">📦</div>
      <div style={{ fontWeight: 800, fontSize: 14, color: '#475569' }}>{text}</div>
      {hint && <div style={{ fontSize: 12, marginTop: 4 }}>{hint}</div>}
    </div>
  );
}

function StatTile({ label, value }) {
  return (
    <div style={{ background: '#f8fafc', border: '1px solid #f1f5f9', borderRadius: 12, padding: '10px 12px' }}>
      <div style={{ fontSize: 11, fontWeight: 700, color: '#64748b' }}>{label}</div>
      <div style={{ fontSize: 20, fontWeight: 900, color: '#0f172a', marginTop: 2 }}>{value}</div>
    </div>
  );
}

function ItemList({ children }) {
  return (
    <div style={{ background: '#fff', border: '1px solid #f1f5f9', borderRadius: 16, padding: '2px 14px', boxShadow: '0 1px 2px rgba(15,23,42,.04)' }}>
      {children}
    </div>
  );
}

function ItemRow({ item, meta, note, badge, menu }) {
  const [open, setOpen] = useState(false);
  const [zoom, setZoom] = useState(false);
  return (
    <div style={{ borderBottom: '1px solid #f1f5f9', padding: '12px 0', position: 'relative' }}>
      <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
        <button
          type="button"
          onClick={() => item.foto && setZoom(true)}
          aria-label={item.foto ? `Lihat foto ${item.nama}` : undefined}
          style={{ width: 56, height: 56, borderRadius: 12, flexShrink: 0, overflow: 'hidden', border: 'none', padding: 0, background: '#f1f5f9', cursor: item.foto ? 'zoom-in' : 'default', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 22 }}
        >
          {item.foto
            ? <img src={resolveImageUrl(item.foto, 'thumb')} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
            : <span aria-hidden="true">📦</span>}
        </button>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
            <span style={{ fontWeight: 800, fontSize: 15, color: '#0f172a', lineHeight: 1.3 }}>{item.nama}</span>
            {badge}
          </div>
          {meta && <div style={{ fontSize: 12, color: '#64748b', marginTop: 3, lineHeight: 1.4 }}>{meta}</div>}
        </div>
        {menu && (
          <button
            type="button"
            onClick={() => setOpen(o => !o)}
            aria-label={`Kelola ${item.nama}`}
            aria-expanded={open}
            style={{ width: 36, height: 36, borderRadius: 10, border: '1px solid #e2e8f0', background: open ? '#f1f5f9' : '#fff', color: '#475569', fontSize: 18, fontWeight: 900, cursor: 'pointer', flexShrink: 0, lineHeight: 1 }}
          >
            ⋯
          </button>
        )}
      </div>
      {note && <div style={{ fontSize: 12, color: '#64748b', marginTop: 8, lineHeight: 1.5, paddingLeft: 68 }}>{note}</div>}
      {open && menu && (
        <div style={{ marginTop: 8, marginLeft: 68, border: '1px solid #e2e8f0', borderRadius: 12, overflow: 'hidden', background: '#fff' }}>
          {menu.map(m => (
            <button
              key={m.label}
              type="button"
              onClick={() => { setOpen(false); m.onClick(); }}
              style={{ display: 'block', width: '100%', textAlign: 'left', padding: '10px 12px', border: 'none', borderBottom: '1px solid #f8fafc', background: '#fff', fontSize: 13, fontWeight: 700, color: m.danger ? '#be123c' : '#334155', cursor: 'pointer' }}
            >
              {m.label}
            </button>
          ))}
        </div>
      )}
      {zoom && (
        <div onClick={() => setZoom(false)} style={{ position: 'fixed', inset: 0, background: 'rgba(15,23,42,.8)', zIndex: 1050, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20 }}>
          <KembaliTutup onTutup={() => setZoom(false)} />
          <img src={resolveImageUrl(item.foto)} alt={item.nama} style={{ maxWidth: '100%', maxHeight: '85vh', borderRadius: 12 }} />
        </div>
      )}
    </div>
  );
}

function ConfirmDialog({ title, message, confirmText, onCancel, onConfirm }) {
  return (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(15, 23, 42, 0.35)', zIndex: 1050, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 18 }}>
      <KembaliTutup onTutup={onCancel} />
      <div style={{ width: '100%', maxWidth: 340, background: '#fff', borderRadius: 12, boxShadow: '0 24px 60px rgba(15, 23, 42, 0.22)', overflow: 'hidden' }}>
        <div style={{ padding: '16px 18px 10px' }}>
          <div style={{ fontSize: 16, fontWeight: 900, color: '#0f172a' }}>{title}</div>
          <div style={{ fontSize: 13, color: '#64748b', lineHeight: 1.5, marginTop: 6 }}>{message}</div>
        </div>
        <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end', padding: 14, background: '#f8fafc', borderTop: '1px solid #e2e8f0' }}>
          <button onClick={onCancel} style={{ padding: '8px 12px', borderRadius: 8, border: '1px solid #cbd5e1', background: '#fff', color: '#475569', fontSize: 13, fontWeight: 700, cursor: 'pointer' }}>
            Batal
          </button>
          <button onClick={onConfirm} style={{ padding: '8px 12px', borderRadius: 8, border: 'none', background: '#dc2626', color: '#fff', fontSize: 13, fontWeight: 800, cursor: 'pointer' }}>
            {confirmText}
          </button>
        </div>
      </div>
    </div>
  );
}

function BorrowRulesDialog({ onClose }) {
  const rules = [
    'Gunakan barang dengan baik dan seperlunya.',
    'Setelah selesai dipakai, segera kembalikan tepat waktu.',
    'Jaga kebersihan dan kondisi barang seperti saat dipinjam.',
    'Jika terjadi kerusakan atau kehilangan, peminjam bersedia bertanggung jawab.',
    'Pinjam seperlunya, bantu seperlunya, agar manfaatnya bisa dirasakan bersama.',
    'Pertimbangkan untuk membeli sendiri jika barang memang sering dibutuhkan.',
  ];

  return (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(15, 23, 42, 0.35)', zIndex: 1050, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 18 }}>
      <KembaliTutup onTutup={onClose} />
      <div style={{ width: '100%', maxWidth: 380, background: '#fff', borderRadius: 12, boxShadow: '0 24px 60px rgba(15, 23, 42, 0.22)', overflow: 'hidden' }}>
        <div style={{ padding: '18px 18px 10px' }}>
          <div style={{ fontSize: 16, fontWeight: 900, color: '#0f172a' }}>Aturan Pinjam Antar Warga</div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 12 }}>
            {rules.map((rule, index) => (
              <div key={rule} style={{ display: 'flex', gap: 8, fontSize: 13, color: '#475569', lineHeight: 1.45, fontWeight: index === 5 ? 800 : 400 }}>
                <span style={{ color: '#16a34a', fontWeight: 900, flexShrink: 0 }}>{index + 1}.</span>
                <span>{rule}</span>
              </div>
            ))}
          </div>
        </div>
        <div style={{ display: 'flex', justifyContent: 'flex-end', padding: 14, background: '#f8fafc', borderTop: '1px solid #e2e8f0' }}>
          <button onClick={onClose} style={{ padding: '8px 12px', borderRadius: 8, border: 'none', background: '#16a34a', color: '#fff', fontSize: 13, fontWeight: 800, cursor: 'pointer' }}>
            Mengerti
          </button>
        </div>
      </div>
    </div>
  );
}
