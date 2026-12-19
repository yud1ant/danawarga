import { useMemo, useState } from 'react';
import useAppStore from '../store/appStore';
import { useShallow } from 'zustand/react/shallow';
import useAuthStore from '../store/authStore';
import { todayStr, resolveImageUrl } from '../utils';
import { uploadImage } from '../lib/mediaUpload';
import RupiahInput from '../components/RupiahInput';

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
        <input value={f.nama} onChange={e => setField('nama', e.target.value)} placeholder="Contoh: Tenda Lipat 3x3m" style={inputStyle} />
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
        <input value={f.lokasi_penyimpanan} onChange={e => setField('lokasi_penyimpanan', e.target.value)} placeholder="Contoh: Posko RT, gudang..." style={inputStyle} />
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

function TabButton({ active, children, onClick }) {
  return (
    <button
      onClick={onClick}
      style={{
        flex: 1,
        padding: '10px 12px',
        borderRadius: 8,
        border: `1px solid ${active ? '#bfdbfe' : '#e2e8f0'}`,
        background: active ? '#eff6ff' : '#fff',
        color: active ? '#1d4ed8' : '#64748b',
        fontWeight: 800,
        cursor: 'pointer',
        fontSize: 13,
      }}
    >
      {children}
    </button>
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
  const isAdmin = userRoles.includes('admin');
  const userId = user?.id || user?.warga_id || '';

  const [activeTab, setActiveTab] = useState('inventaris');
  const [showForm, setShowForm] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [pendingDelete, setPendingDelete] = useState(null);
  const [showBorrowRules, setShowBorrowRules] = useState(false);
  const [search, setSearch] = useState('');

  const closeForm = () => {
    setShowForm(false);
    setEditingItem(null);
  };

  const switchTab = (tab) => {
    setActiveTab(tab);
    closeForm();
    setSearch('');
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

  const pageInfo = activeTab === 'inventaris'
    ? { title: 'Inventaris', subtitle: 'Daftar aset dan barang milik komunitas', addText: '+ Tambah', empty: 'Inventaris masih kosong' }
    : { title: 'Barang Warga', subtitle: 'Barang pribadi warga yang bisa dipinjam warga lain', addText: '+ Listing', empty: 'Belum ada barang warga yang dilisting' };

  const canShowAdd = activeTab === 'inventaris' ? isAdmin : !!userId;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
        <div>
          <h2 style={{ fontSize: 18, fontWeight: 800, margin: 0, color: '#1e293b' }}>{pageInfo.title}</h2>
          <div style={{ fontSize: 12, color: '#64748b', marginTop: 2 }}>{pageInfo.subtitle}</div>
        </div>
        {canShowAdd && (
          <button
            onClick={() => { if (showForm) closeForm(); else setShowForm(true); }}
            style={{ padding: '8px 14px', borderRadius: 8, border: 'none', background: showForm ? '#f1f5f9' : '#1d4ed8', color: showForm ? '#64748b' : '#fff', fontWeight: 700, fontSize: 13, cursor: 'pointer', whiteSpace: 'nowrap' }}
          >
            {showForm ? 'Batal' : pageInfo.addText}
          </button>
        )}
      </div>

      <div style={{ display: 'flex', gap: 8 }}>
        <TabButton active={activeTab === 'inventaris'} onClick={() => switchTab('inventaris')}>Inventaris</TabButton>
        <TabButton active={activeTab === 'barangWarga'} onClick={() => switchTab('barangWarga')}>Barang Warga</TabButton>
      </div>

      {activeTab === 'inventaris' ? (
        <div style={{ background: '#eff6ff', border: '1px solid #bfdbfe', borderRadius: 10, padding: '12px 16px' }}>
          <div style={{ fontWeight: 800, fontSize: 13, color: '#1e3a8a', marginBottom: 4 }}>Milik Bersama Komunitas</div>
          <div style={{ fontSize: 12, color: '#1e40af', lineHeight: 1.5 }}>
            Barang inventaris adalah aset komunitas. Hanya admin yang bisa menambah, mengubah, dan menghapus data.
          </div>
        </div>
      ) : (
        <>
          <div style={{ background: '#f0fdf4', border: '1px solid #bbf7d0', borderRadius: 10, padding: '16px 18px', textAlign: 'center' }}>
            <div style={{ maxWidth: 520, margin: '0 auto', fontSize: 12, color: '#15803d', lineHeight: 1.65 }}>
              Dalam hidup, kadang butuh barang mendadak hanya sekali dua kali, sayang jika harus membeli. Disini, warga bisa saling membantu dengan meminjamkan barang yang sedang tidak dipakai, supaya yang ada di sekitar bisa jadi manfaat untuk bersama.
            </div>
          </div>
          <button
            onClick={() => setShowBorrowRules(true)}
            style={{ alignSelf: 'center', padding: '8px 12px', borderRadius: 8, border: '1px solid #bbf7d0', background: '#fff', color: '#15803d', fontSize: 12, fontWeight: 800, cursor: 'pointer' }}
          >
            Aturan Pinjam Antar Warga
          </button>
        </>
      )}

      {showForm && (
        <div style={{ background: '#f8fafc', border: '2px dashed #cbd5e1', borderRadius: 12, padding: 20 }}>
          <div style={{ fontWeight: 700, fontSize: 14, marginBottom: 16, color: '#1e293b' }}>
            {editingItem ? 'Edit Barang' : activeTab === 'inventaris' ? 'Tambah Barang Inventaris' : 'Tambah Listing Barang Warga'}
          </div>
          {activeTab === 'inventaris' ? (
            <InventarisForm data={editingItem} wargaList={wargaList} onSubmit={editingItem ? handleUpdateInventaris : handleAddInventaris} onClose={closeForm} />
          ) : (
            <BarangWargaForm data={editingItem} onSubmit={editingItem ? handleUpdateBarangWarga : handleAddBarangWarga} onClose={closeForm} />
          )}
        </div>
      )}

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 8 }}>
        {activeTab === 'inventaris' ? [
          { label: 'Total Item', val: stats.totalInv, color: '#1d4ed8', bg: '#eff6ff' },
          { label: 'Kondisi Bagus', val: stats.bagus, color: '#16a34a', bg: '#f0fdf4' },
          { label: 'Dari Donasi', val: stats.donasi, color: '#7c3aed', bg: '#f5f3ff' },
          { label: 'Admin Kelola', val: isAdmin ? 'Ya' : 'Tidak', color: '#64748b', bg: '#f8fafc' },
        ].map(s => (
          <div key={s.label} style={{ background: s.bg, borderRadius: 10, padding: '10px 8px', textAlign: 'center' }}>
            <div style={{ fontSize: 20, fontWeight: 900, color: s.color }}>{s.val}</div>
            <div style={{ fontSize: 9, fontWeight: 700, color: s.color, textTransform: 'uppercase', opacity: 0.8, lineHeight: 1.3 }}>{s.label}</div>
          </div>
        )) : [
          { label: 'Total Listing', val: stats.totalBarangWarga, color: '#1d4ed8', bg: '#eff6ff' },
          { label: 'Tersedia', val: stats.tersedia, color: '#16a34a', bg: '#f0fdf4' },
          { label: 'Listing Saya', val: (barangWarga || []).filter(i => i.owner_id === userId).length, color: '#7c3aed', bg: '#f5f3ff' },
          { label: 'Bisa Listing', val: userId ? 'Ya' : 'Tidak', color: '#64748b', bg: '#f8fafc' },
        ].map(s => (
          <div key={s.label} style={{ background: s.bg, borderRadius: 10, padding: '10px 8px', textAlign: 'center' }}>
            <div style={{ fontSize: 20, fontWeight: 900, color: s.color }}>{s.val}</div>
            <div style={{ fontSize: 9, fontWeight: 700, color: s.color, textTransform: 'uppercase', opacity: 0.8, lineHeight: 1.3 }}>{s.label}</div>
          </div>
        ))}
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        <input
          value={search}
          onChange={e => setSearch(e.target.value)}
          placeholder={activeTab === 'inventaris' ? 'Cari nama barang, penyumbang, lokasi...' : 'Cari nama barang, pemilik, lokasi...'}
          style={{ width: '100%', padding: '10px 14px', borderRadius: 10, border: '1px solid #e2e8f0', fontSize: 13, boxSizing: 'border-box', background: '#f8fafc' }}
        />
      </div>

      {activeTab === 'inventaris' ? (
        filteredInventaris.length === 0 ? (
          <EmptyState text={(inventaris || []).length === 0 ? pageInfo.empty : 'Tidak ada barang yang cocok'} hint={(inventaris || []).length === 0 && isAdmin ? 'Klik "+ Tambah" untuk mencatat barang pertama' : ''} />
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {filteredInventaris.map(item => {
              const k = KONDISI_STYLE[item.kondisi] || KONDISI_STYLE.Bagus;
              const warga = item.penyumbang_warga_id ? wargaList.find(w => w.id === item.penyumbang_warga_id) : null;
              const penyumbang = warga?.nama || item.nama_penyumbang;
              return (
                <ItemCard key={item.id} item={item} photoFallback="BOX">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
                    <div style={{ fontWeight: 800, fontSize: 14, color: '#1e293b', lineHeight: 1.3 }}>{item.nama}</div>
                    <Badge style={k}>{item.kondisi}</Badge>
                  </div>
                  <div style={{ fontSize: 11, color: '#64748b', marginTop: 4, display: 'flex', flexWrap: 'wrap', gap: '3px 10px' }}>
                    <span>{item.kategori}</span>
                    <span>{item.jumlah} {item.satuan}</span>
                    {item.lokasi_penyimpanan && <span>{item.lokasi_penyimpanan}</span>}
                  </div>
                  {item.asal === 'Donasi' && penyumbang && <Pill>Donasi dari {penyumbang}</Pill>}
                  {item.catatan && <div style={{ marginTop: 6, fontSize: 11, color: '#64748b', fontStyle: 'italic' }}>"{item.catatan}"</div>}
                  {isAdmin && <ActionRow onEdit={() => handleEdit(item)} onDelete={() => handleDeleteInventaris(item)} />}
                </ItemCard>
              );
            })}
          </div>
        )
      ) : (
        filteredBarangWarga.length === 0 ? (
          <EmptyState text={(barangWarga || []).length === 0 ? pageInfo.empty : 'Tidak ada barang yang cocok'} hint={(barangWarga || []).length === 0 && userId ? 'Klik "+ Listing" untuk menambahkan barang pertama' : ''} />
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {filteredBarangWarga.map(item => {
              const status = STATUS_STYLE[item.status] || STATUS_STYLE.tersedia;
              const ownerName = item.owner_name || wargaList.find(w => w.id === item.owner_id)?.nama || 'Warga';
              const canEdit = canManageBarangWarga(item, user, isAdmin);
              return (
                <ItemCard key={item.id} item={item} photoFallback="ITEM">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
                    <div style={{ fontWeight: 800, fontSize: 14, color: '#1e293b', lineHeight: 1.3 }}>{item.nama}</div>
                    <Badge style={status}>{status.label}</Badge>
                  </div>
                  <Pill>Owner: {ownerName}</Pill>
                  {item.deskripsi && <div style={{ marginTop: 6, fontSize: 12, color: '#475569', lineHeight: 1.45 }}>{item.deskripsi}</div>}
                  {canEdit && <ActionRow onEdit={() => handleEdit(item)} onDelete={() => handleDeleteBarangWarga(item)} />}
                </ItemCard>
              );
            })}
          </div>
        )
      )}

      {pendingDelete && (
        <ConfirmDialog
          title={pendingDelete.type === 'inventaris' ? 'Hapus Inventaris?' : 'Hapus Listing?'}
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
    <div style={{ textAlign: 'center', padding: '40px 20px', color: '#94a3b8' }}>
      <div style={{ fontSize: 32, fontWeight: 900, marginBottom: 8 }}>BOX</div>
      <div style={{ fontWeight: 700, fontSize: 14 }}>{text}</div>
      {hint && <div style={{ fontSize: 12, marginTop: 4 }}>{hint}</div>}
    </div>
  );
}

function ItemCard({ item, children, photoFallback }) {
  return (
    <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
      <div style={{ display: 'flex', gap: 0 }}>
        <div style={{ width: 90, minHeight: 90, flexShrink: 0, background: '#f1f5f9', display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden', color: '#94a3b8', fontSize: 12, fontWeight: 900 }}>
          {item.foto ? <img src={resolveImageUrl(item.foto, 'thumb')} alt={item.nama} style={{ width: '100%', height: '100%', minHeight: 90, objectFit: 'cover' }} /> : photoFallback}
        </div>
        <div style={{ flex: 1, padding: '12px 14px', minWidth: 0 }}>
          {children}
        </div>
      </div>
    </div>
  );
}

function Pill({ children }) {
  return (
    <div style={{ marginTop: 6, display: 'inline-flex', alignItems: 'center', gap: 4, background: '#f5f3ff', border: '1px solid #ede9fe', borderRadius: 6, padding: '3px 8px' }}>
      <span style={{ fontSize: 11, fontWeight: 700, color: '#7c3aed' }}>{children}</span>
    </div>
  );
}

function ActionRow({ onEdit, onDelete }) {
  return (
    <div style={{ display: 'flex', gap: 6, marginTop: 10 }}>
      <button onClick={onEdit} style={{ padding: '5px 10px', borderRadius: 6, border: '1px solid #e2e8f0', background: '#f8fafc', fontSize: 11, fontWeight: 600, cursor: 'pointer', color: '#475569' }}>
        Edit
      </button>
      <button onClick={onDelete} style={{ padding: '5px 10px', borderRadius: 6, border: '1px solid #fee2e2', background: '#fff1f2', fontSize: 11, fontWeight: 600, cursor: 'pointer', color: '#be123c' }}>
        Hapus
      </button>
    </div>
  );
}

function ConfirmDialog({ title, message, confirmText, onCancel, onConfirm }) {
  return (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(15, 23, 42, 0.35)', zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 18 }}>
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
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(15, 23, 42, 0.35)', zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 18 }}>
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
