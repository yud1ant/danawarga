import { useState } from 'react';
import { CONTACT_EMAIL } from '../../lib/kontak';

export default function SuperAdminLanding() {
  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState({
    headline: 'Sistem Pengelolaan Keuangan Komunitas Digital',
    subheadline: 'DANAWARGA membantu RT, RW, dan komunitas Anda mengelola iuran, simpan pinjam, dan kas secara transparan dan mudah.',
    whatsapp: '081234567890',
    email: CONTACT_EMAIL
  });

  const handleSave = () => {
    setLoading(true);
    setTimeout(() => {
      setLoading(false);
      alert('Perubahan berhasil disimpan! (Simulasi)');
    }, 800);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div>
        <h1 style={{ fontSize: 24, fontWeight: 800, color: '#f8fafc', margin: 0 }}>Pengaturan Landing Page</h1>
        <p style={{ fontSize: 13, color: '#94a3b8', marginTop: 4 }}>Atur konten yang muncul di halaman depan situs utama DANAWARGA.</p>
      </div>

      <div style={{ background: '#1e293b', border: '1px solid rgba(255,255,255,.1)', borderRadius: 12, padding: 20 }}>
        <h2 style={{ fontSize: 16, fontWeight: 700, color: '#f8fafc', marginBottom: 16 }}>Teks Header</h2>
        
        <div style={{ marginBottom: 16 }}>
          <label style={{ display: 'block', fontSize: 12, fontWeight: 600, color: '#94a3b8', marginBottom: 6 }}>Headline Utama</label>
          <input 
            value={form.headline} onChange={e => setForm({...form, headline: e.target.value})}
            style={{ width: '100%', padding: '10px 14px', borderRadius: 8, background: '#0f172a', border: '1px solid rgba(255,255,255,.1)', color: '#f8fafc', outline: 'none', fontSize: 14 }} 
          />
        </div>

        <div style={{ marginBottom: 16 }}>
          <label style={{ display: 'block', fontSize: 12, fontWeight: 600, color: '#94a3b8', marginBottom: 6 }}>Sub-Headline</label>
          <textarea 
            value={form.subheadline} onChange={e => setForm({...form, subheadline: e.target.value})} rows={3}
            style={{ width: '100%', padding: '10px 14px', borderRadius: 8, background: '#0f172a', border: '1px solid rgba(255,255,255,.1)', color: '#f8fafc', outline: 'none', fontSize: 14, resize: 'vertical' }} 
          />
        </div>
      </div>

      <div style={{ background: '#1e293b', border: '1px solid rgba(255,255,255,.1)', borderRadius: 12, padding: 20 }}>
        <h2 style={{ fontSize: 16, fontWeight: 700, color: '#f8fafc', marginBottom: 16 }}>Kontak Bantuan / Sales</h2>
        
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))', gap: 16 }}>
          <div>
            <label style={{ display: 'block', fontSize: 12, fontWeight: 600, color: '#94a3b8', marginBottom: 6 }}>Nomor WhatsApp</label>
            <input 
              value={form.whatsapp} onChange={e => setForm({...form, whatsapp: e.target.value})}
              style={{ width: '100%', padding: '10px 14px', borderRadius: 8, background: '#0f172a', border: '1px solid rgba(255,255,255,.1)', color: '#f8fafc', outline: 'none', fontSize: 14 }} 
            />
          </div>
          <div>
            <label style={{ display: 'block', fontSize: 12, fontWeight: 600, color: '#94a3b8', marginBottom: 6 }}>Email</label>
            <input 
              value={form.email} onChange={e => setForm({...form, email: e.target.value})}
              style={{ width: '100%', padding: '10px 14px', borderRadius: 8, background: '#0f172a', border: '1px solid rgba(255,255,255,.1)', color: '#f8fafc', outline: 'none', fontSize: 14 }} 
            />
          </div>
        </div>
      </div>

      <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 8 }}>
        <button onClick={handleSave} disabled={loading} style={{ background: '#dc2626', color: '#fff', padding: '12px 24px', borderRadius: 8, fontSize: 14, fontWeight: 700, border: 'none', cursor: 'pointer' }}>
          {loading ? 'Menyimpan...' : 'Simpan Perubahan'}
        </button>
      </div>
    </div>
  );
}
