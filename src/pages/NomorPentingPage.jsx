import { useState } from 'react';
import useAppStore from '../store/appStore';
import { useShallow } from 'zustand/react/shallow';
import useAuthStore from '../store/authStore';
import useAdminMode from '../lib/useAdminMode';

export default function NomorPentingPage() {
  const { nomorPenting, addNomorPenting, deleteNomorPenting, updateNomorPenting } = useAppStore(useShallow(s => ({ nomorPenting: s.nomorPenting, addNomorPenting: s.addNomorPenting, deleteNomorPenting: s.deleteNomorPenting, updateNomorPenting: s.updateNomorPenting })));
  const { user, roles } = useAuthStore();
  
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [judul, setJudul] = useState('');
  const [nomor, setNomor] = useState('');
  const [keterangan, setKeterangan] = useState('');

  const isAdmin = useAdminMode(roles || [user?.role || 'warga']);
  const realWargaId = user?.warga_id || user?.id;

  const handleAdd = (e) => {
    e.preventDefault();
    if (!judul || !nomor) return alert('Judul dan Nomor Telepon wajib diisi');
    
    if (editingId) {
      updateNomorPenting(editingId, { judul, nomor, keterangan });
    } else {
      addNomorPenting(judul, nomor, keterangan, realWargaId);
    }
    resetForm();
  };

  const resetForm = () => {
    setShowForm(false);
    setEditingId(null);
    setJudul('');
    setNomor('');
    setKeterangan('');
  };

  const handleEdit = (item) => {
    setEditingId(item.id);
    setJudul(item.judul);
    setNomor(item.nomor);
    setKeterangan(item.keterangan || '');
    setShowForm(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDelete = (item) => {
    if (window.confirm(`Hapus nomor ${item.judul}?`)) {
      deleteNomorPenting(item.id);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
        <div>
          <h2 style={{ fontSize: 18, fontWeight: 800, margin: 0, color: '#1e293b' }}>☎️ Nomor Penting</h2>
          <div style={{ fontSize: 12, color: '#64748b', marginTop: 2 }}>Direktori nomor telepon darurat & berguna</div>
        </div>
        <button className="btn-primary btn-sm" onClick={() => { if (showForm) resetForm(); else setShowForm(true); }}>
          {showForm ? 'Batal' : '+ Tambah'}
        </button>
      </div>

      {showForm && (
        <div className="card" style={{ background: '#f8fafc', border: '2px dashed #cbd5e1', padding: 20 }}>
          <div style={{ fontWeight: 700, fontSize: 14, marginBottom: 16 }}>{editingId ? '✏️ Edit Nomor' : 'Form Tambah Nomor'}</div>
          <form onSubmit={handleAdd} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div>
              <label style={{ fontSize: 12, fontWeight: 600, color: '#475569', display: 'block', marginBottom: 4 }}>Judul / Nama Pihak</label>
              <input type="text" value={judul} onChange={e => setJudul(e.target.value)} placeholder="Contoh: Puskesmas Setempat" style={{ width: '100%', padding: '8px 12px', borderRadius: 8, border: '1px solid #cbd5e1', boxSizing: 'border-box' }} />
            </div>
            <div>
              <label style={{ fontSize: 12, fontWeight: 600, color: '#475569', display: 'block', marginBottom: 4 }}>Nomor Telepon</label>
              <input type="tel" value={nomor} onChange={e => setNomor(e.target.value)} placeholder="Contoh: 08123456789" style={{ width: '100%', padding: '8px 12px', borderRadius: 8, border: '1px solid #cbd5e1', boxSizing: 'border-box' }} />
            </div>
            <div>
              <label style={{ fontSize: 12, fontWeight: 600, color: '#475569', display: 'block', marginBottom: 4 }}>Keterangan (Opsional)</label>
              <textarea value={keterangan} onChange={e => setKeterangan(e.target.value)} placeholder="Contoh: Buka 24 Jam, hubungi untuk darurat medis" rows={2} style={{ width: '100%', padding: '8px 12px', borderRadius: 8, border: '1px solid #cbd5e1', boxSizing: 'border-box' }}></textarea>
            </div>
            <button 
              type="submit" 
              className="btn-primary" 
              style={{ 
                marginTop: 4,
                opacity: (!judul.trim() || !nomor.trim()) ? 0.5 : 1,
                cursor: (!judul.trim() || !nomor.trim()) ? 'not-allowed' : 'pointer'
              }}
              disabled={!judul.trim() || !nomor.trim()}
            >
              {editingId ? 'Simpan Perubahan' : 'Simpan Nomor'}
            </button>
          </form>
        </div>
      )}

      {nomorPenting.length === 0 ? (
        <div className="empty">Belum ada direktori nomor penting.<br/>Jadilah yang pertama menambahkan!</div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: 12 }}>
          {nomorPenting.map(item => {
            const canDelete = isAdmin || item.creatorId === realWargaId;
            return (
              <div key={item.id} className="card" style={{ padding: 16, position: 'relative' }}>
                <div style={{ fontSize: 15, fontWeight: 800, color: '#1e293b', paddingRight: 24 }}>{item.judul}</div>
                <div style={{ fontSize: 18, fontWeight: 700, color: '#1d4ed8', margin: '8px 0', letterSpacing: '0.5px' }}>
                  <a href={`tel:${item.nomor}`} style={{ color: 'inherit', textDecoration: 'none' }}>📞 {item.nomor}</a>
                </div>
                {item.keterangan && <div style={{ fontSize: 12, color: '#64748b', lineHeight: 1.5 }}>{item.keterangan}</div>}
                
                {item.keterangan && <div style={{ fontSize: 12, color: '#64748b', lineHeight: 1.5 }}>{item.keterangan}</div>}
                
                {canDelete && (
                  <div style={{ position: 'absolute', top: 12, right: 12, display: 'flex', gap: 4 }}>
                    <button onClick={() => handleEdit(item)} style={{ background: 'transparent', border: 'none', color: '#10b981', cursor: 'pointer', fontSize: 14, padding: 4 }} title="Edit Nomor">
                      ✏️
                    </button>
                    <button onClick={() => handleDelete(item)} style={{ background: 'transparent', border: 'none', color: '#ef4444', cursor: 'pointer', fontSize: 14, padding: 4 }} title="Hapus Nomor">
                      ✖
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
