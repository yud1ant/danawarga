import { useCallback, useEffect, useState } from 'react';
import useAppStore from '../store/appStore';
import { useShallow } from 'zustand/react/shallow';
import useAuthStore from '../store/authStore';
import { fmtDate } from '../utils';
import useAdminMode from '../lib/useAdminMode';
import { fetchPollingResults, sendPollingVote, legacyResults, isPollingClosed } from '../lib/pollingRpc';
import { sendPushBroadcast } from '../lib/pushNotifications';

const fmtDeadline = (iso) => {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleString('id-ID', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
};

export default function PollingPage() {
  const { pollingList, addPolling, votePolling, closePolling, deletePolling, activeCommunityId, settings, setSettings, setToast } = useAppStore(useShallow(s => ({
    pollingList: s.pollingList, addPolling: s.addPolling, votePolling: s.votePolling, closePolling: s.closePolling, deletePolling: s.deletePolling,
    activeCommunityId: s.activeCommunityId, settings: s.settings, setSettings: s.setSettings, setToast: s.setToast,
  })));
  const { user, roles } = useAuthStore();
  
  const [showForm, setShowForm] = useState(false);
  const [pertanyaan, setPertanyaan] = useState('');
  const [opsi, setOpsi] = useState(['', '']);
  const [berakhir, setBerakhir] = useState('');
  const [kirimNotif, setKirimNotif] = useState(true);
  // null = belum dicek, true = SQL 36 terpasang (suara di server), false = cara lama
  const [serverSiap, setServerSiap] = useState(null);
  const [hasil, setHasil] = useState({});
  const [gantiPilihan, setGantiPilihan] = useState(null);
  const [busyPoll, setBusyPoll] = useState(null);

  const realWargaId = user?.warga_id || user?.id;
  const isAdmin = useAdminMode(roles || [user?.role || 'warga']);
  const hanyaAdmin = settings?.polling_hanya_admin === true;
  const bolehBuat = isAdmin || !hanyaAdmin;

  const muatHasil = useCallback(async () => {
    if (!activeCommunityId) return;
    const r = await fetchPollingResults(activeCommunityId, realWargaId);
    if (r?.missingRpc) { setServerSiap(false); return; }
    if (r?.ok) { setServerSiap(true); setHasil(r.results || {}); }
  }, [activeCommunityId, realWargaId]);

  useEffect(() => {
    let alive = true;
    const run = () => { if (alive) muatHasil(); };
    run();
    const t = setInterval(run, 20000);
    return () => { alive = false; clearInterval(t); };
  }, [muatHasil, pollingList.length]);

  const hasilPoll = (poll) => (serverSiap ? (hasil[poll.id] || { opsi: {}, total: 0, pilihan_saya: null }) : legacyResults(poll, realWargaId));

  const pilih = async (poll, opsiId) => {
    if (busyPoll) return;
    if (!serverSiap) {
      votePolling(poll.id, opsiId, realWargaId);
      setGantiPilihan(null);
      return;
    }
    setBusyPoll(poll.id);
    const r = await sendPollingVote(activeCommunityId, poll.id, opsiId, realWargaId);
    setBusyPoll(null);
    if (r?.ok) {
      setGantiPilihan(null);
      await muatHasil();
    } else {
      setToast?.(r?.error || 'Gagal mengirim pilihan.', 'error');
    }
  };

  const handleAddOpsi = () => setOpsi([...opsi, '']);
  const handleRemoveOpsi = (index) => setOpsi(opsi.filter((_, i) => i !== index));
  const handleChangeOpsi = (index, val) => {
    const newOpsi = [...opsi];
    newOpsi[index] = val;
    setOpsi(newOpsi);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!pertanyaan.trim()) return alert('Pertanyaan wajib diisi');
    const validOpsi = opsi.map(o => o.trim()).filter(Boolean);
    if (validOpsi.length < 2) return alert('Minimal harus ada 2 opsi jawaban yang diisi');
    
    let berakhirIso = null;
    if (berakhir) {
      const d = new Date(berakhir);
      if (Number.isNaN(d.getTime()) || d.getTime() <= Date.now()) return alert('Batas waktu harus setelah sekarang.');
      berakhirIso = d.toISOString();
    }

    const judul = pertanyaan.trim();
    addPolling(judul, validOpsi, realWargaId, serverSiap ? berakhirIso : null);
    if (isAdmin && kirimNotif && activeCommunityId) {
      sendPushBroadcast({
        tenant_id: activeCommunityId,
        sender_id: user?.id,
        sender_role: 'admin',
        type: 'polling',
        target_mode: 'all_warga',
        title: '📊 Polling baru',
        body: judul.length > 120 ? `${judul.slice(0, 117)}...` : judul,
        url: '/polling',
      }).catch(err => console.warn('[Polling] Notifikasi tidak terkirim:', err?.message || err));
    }
    setPertanyaan('');
    setOpsi(['', '']);
    setBerakhir('');
    setShowForm(false);
  };

  const ubahHanyaAdmin = (val) => {
    setSettings(s => ({ ...s, polling_hanya_admin: val }));
    setToast?.(val ? 'Sekarang hanya admin yang bisa membuat polling.' : 'Semua warga bisa membuat polling.', 'success');
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div>
          <h2 style={{ fontSize: 18, fontWeight: 800, margin: 0, color: '#1e293b' }}>📊 Jajak Pendapat</h2>
          <div style={{ fontSize: 12, color: '#64748b', marginTop: 2 }}>Ikuti polling untuk mengambil keputusan bersama</div>
        </div>
        {bolehBuat && (
          <button className="btn-primary btn-sm" onClick={() => setShowForm(!showForm)}>
            {showForm ? 'Batal' : '+ Buat Polling'}
          </button>
        )}
      </div>

      {isAdmin && serverSiap && (
        <label style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 12, color: '#334155', background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: 10, padding: '10px 12px', cursor: 'pointer' }}>
          <input type="checkbox" checked={hanyaAdmin} onChange={e => ubahHanyaAdmin(e.target.checked)} />
          <span><b>Hanya admin yang boleh membuat polling</b><br /><span style={{ color: '#64748b' }}>Warga tetap bisa memilih.</span></span>
        </label>
      )}

      {/* Form Buat Polling */}
      {showForm && (
        <div className="card" style={{ background: '#f8fafc', border: '2px dashed #cbd5e1', padding: 20 }}>
          <div style={{ fontWeight: 800, fontSize: 16, marginBottom: 16, color: '#1e293b' }}>Buat Polling Baru</div>
          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div>
              <label style={{ fontSize: 12, fontWeight: 600, color: '#475569', display: 'block', marginBottom: 4 }}>Pertanyaan</label>
              <input type="text" value={pertanyaan} onChange={e => setPertanyaan(e.target.value)} placeholder="Contoh: Kapan kerja bakti RT diadakan?" style={{ width: '100%', padding: '10px 14px', borderRadius: 8, border: '1px solid #cbd5e1', boxSizing: 'border-box' }} autoFocus />
            </div>
            <div>
              <label style={{ fontSize: 12, fontWeight: 600, color: '#475569', display: 'block', marginBottom: 4 }}>Pilihan Jawaban</label>
              {opsi.map((op, i) => (
                <div key={i} style={{ display: 'flex', gap: 8, marginBottom: 8 }}>
                  <input type="text" value={op} onChange={e => handleChangeOpsi(i, e.target.value)} placeholder={`Opsi ${i + 1}`} style={{ flex: 1, padding: '8px 12px', borderRadius: 8, border: '1px solid #cbd5e1' }} />
                  {opsi.length > 2 && (
                    <button type="button" onClick={() => handleRemoveOpsi(i)} style={{ background: '#fee2e2', color: '#ef4444', border: 'none', borderRadius: 8, padding: '0 12px', cursor: 'pointer', fontWeight: 800 }}>✖</button>
                  )}
                </div>
              ))}
              <button type="button" onClick={handleAddOpsi} style={{ background: 'transparent', border: '1px solid #1d4ed8', color: '#1d4ed8', padding: '6px 12px', borderRadius: 6, fontSize: 12, fontWeight: 600, cursor: 'pointer', marginTop: 4 }}>+ Tambah Pilihan</button>
            </div>
            {serverSiap && (
              <div>
                <label style={{ fontSize: 12, fontWeight: 600, color: '#475569', display: 'block', marginBottom: 4 }}>Batas waktu (opsional)</label>
                <input type="datetime-local" value={berakhir} onChange={e => setBerakhir(e.target.value)} style={{ width: '100%', padding: '8px 12px', borderRadius: 8, border: '1px solid #cbd5e1', boxSizing: 'border-box' }} />
                <div style={{ fontSize: 11, color: '#64748b', marginTop: 4 }}>Kosongkan bila polling ditutup manual. Setelah lewat batas waktu, polling otomatis ditutup.</div>
              </div>
            )}
            {isAdmin && (
              <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12, color: '#334155' }}>
                <input type="checkbox" checked={kirimNotif} onChange={e => setKirimNotif(e.target.checked)} />
                Kirim notifikasi ke HP warga
              </label>
            )}
            {(() => {
              const hasPertanyaan = pertanyaan.trim() !== '';
              const validOpsiCount = opsi.map(o => o.trim()).filter(Boolean).length;
              const canSubmit = hasPertanyaan && validOpsiCount >= 2;
              return (
                <button 
                  type="submit" 
                  className="btn-primary" 
                  disabled={!canSubmit}
                  style={{ 
                    marginTop: 8,
                    opacity: canSubmit ? 1 : 0.5,
                    cursor: canSubmit ? 'pointer' : 'not-allowed',
                    filter: canSubmit ? 'none' : 'grayscale(0.5)'
                  }}
                >
                  Terbitkan Polling
                </button>
              );
            })()}
          </form>
        </div>
      )}

      {/* List Polling / Sales Page */}
      {pollingList.length === 0 ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          {/* Hero Section */}
          <div className="card" style={{ padding: '60px 24px', textAlign: 'center', background: 'linear-gradient(135deg, #fff 0%, #f0fdf4 100%)', position: 'relative', overflow: 'hidden' }}>
            <div style={{ position: 'absolute', top: -20, right: -20, fontSize: 120, opacity: 0.05 }}>📊</div>
            <div style={{ fontSize: 64, marginBottom: 24, filter: 'drop-shadow(0 10px 15px rgba(22,163,74,0.1))' }}>📊</div>
            <h2 style={{ fontSize: 24, fontWeight: 900, color: '#166534', marginBottom: 12 }}>Suara Anda Berharga</h2>
            <p style={{ fontSize: 14, color: '#64748b', lineHeight: 1.6, maxWidth: 320, margin: '0 auto 30px' }}>
              Wujudkan keputusan yang adil dan transparan di komunitas Anda melalui Jajak Pendapat digital. Dari warga, untuk warga.
            </p>
            {!showForm && bolehBuat && (
              <button 
                className="btn-primary" 
                style={{ padding: '16px 40px', borderRadius: 100, fontSize: 15, fontWeight: 800, background: '#16a34a', boxShadow: '0 10px 20px rgba(22,163,74,0.2)' }} 
                onClick={() => setShowForm(true)}
              >
                🚀 Buat Polling Pertama
              </button>
            )}
          </div>

          {/* Benefits */}
          {!showForm && (
            <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: 16 }}>
              {[
                { icon: '⚖️', title: 'Keputusan Adil', desc: 'Setiap warga memiliki hak suara yang sama dalam setiap kebijakan komunitas.' },
                { icon: '🔍', title: 'Transparansi Hasil', desc: 'Grafik hasil polling dapat dipantau langsung secara real-time oleh semua warga.' },
                { icon: '📱', title: 'Praktis & Cepat', desc: 'Sampaikan aspirasi Anda kapan saja dan di mana saja langsung dari aplikasi.' },
                { icon: '🤝', title: 'Musyawarah Digital', desc: 'Mufakat lebih mudah dicapai tanpa harus mengadakan rapat tatap muka.' }
              ].map((v, i) => (
                <div key={i} className="card" style={{ display: 'flex', gap: 16, alignItems: 'center', padding: 16 }}>
                  <div style={{ fontSize: 32 }}>{v.icon}</div>
                  <div>
                    <div style={{ fontSize: 14, fontWeight: 900, color: '#0f172a', marginBottom: 2 }}>{v.title}</div>
                    <div style={{ fontSize: 12, color: '#64748b', lineHeight: 1.4 }}>{v.desc}</div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {pollingList.map(poll => {
            const r = hasilPoll(poll);
            const totalVotes = Number(r.total) || 0;
            const myChoice = r.pilihan_saya || null;
            const userVoted = !!myChoice;
            const isClosed = isPollingClosed(poll);
            const showResults = (userVoted || isClosed) && gantiPilihan !== poll.id;
            const canManage = isAdmin || poll.creatorId === realWargaId;

            return (
              <div key={poll.id} className="card" style={{ position: 'relative', overflow: 'hidden', padding: 20 }}>
                {isClosed && <div style={{ position: 'absolute', top: 12, right: 12, background: '#f1f5f9', color: '#64748b', fontSize: 10, fontWeight: 800, padding: '4px 8px', borderRadius: 100 }}>DITUTUP</div>}
                
                <h3 style={{ fontSize: 16, fontWeight: 800, color: '#1e293b', margin: '0 0 4px 0', paddingRight: isClosed ? 60 : 0 }}>{poll.pertanyaan}</h3>
                <div style={{ fontSize: 11, color: '#64748b', marginBottom: 16 }}>
                  {fmtDate(poll.created_at)} • {totalVotes} suara
                  {poll.berakhir_pada && <> • {isClosed ? 'Berakhir' : 'Ditutup otomatis'} {fmtDeadline(poll.berakhir_pada)}</>}
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  {poll.opsi.map(o => {
                    const myVote = myChoice === o.id;
                    const jumlah = Number(r.opsi?.[o.id]) || 0;
                    const percentage = totalVotes === 0 ? 0 : Math.round((jumlah / totalVotes) * 100);
                    
                    if (showResults) {
                      return (
                        <div key={o.id} style={{ position: 'relative', borderRadius: 8, overflow: 'hidden', background: '#f8fafc', border: `1px solid ${myVote ? '#bfdbfe' : '#e2e8f0'}` }}>
                          {/* Progress bar background */}
                          <div style={{ position: 'absolute', top: 0, left: 0, bottom: 0, width: `${percentage}%`, background: myVote ? '#dbeafe' : '#f1f5f9', transition: 'width 0.5s ease', zIndex: 0 }} />
                          {/* Content */}
                          <div style={{ position: 'relative', zIndex: 1, padding: '10px 14px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                              {myVote && <span style={{ fontSize: 14 }}>✅</span>}
                              <span style={{ fontSize: 13, fontWeight: myVote ? 800 : 600, color: myVote ? '#1e40af' : '#334155' }}>{o.teks}</span>
                            </div>
                            <div style={{ fontSize: 12, fontWeight: 700, color: '#64748b' }}>
                              {percentage}% <span style={{ fontSize: 10, fontWeight: 400 }}>({jumlah})</span>
                            </div>
                          </div>
                        </div>
                      );
                    }

                    // Not voted yet & active
                    return (
                      <button key={o.id} disabled={busyPoll === poll.id} onClick={() => pilih(poll, o.id)} style={{ padding: '10px 14px', borderRadius: 8, background: myVote ? '#eff6ff' : '#fff', border: `1px solid ${myVote ? '#93c5fd' : '#cbd5e1'}`, textAlign: 'left', fontSize: 14, fontWeight: 600, color: '#334155', cursor: busyPoll === poll.id ? 'wait' : 'pointer', transition: 'all 0.2s' }}>
                        {o.teks}{myVote ? ' (pilihan Anda)' : ''}
                      </button>
                    );
                  })}
                </div>

                {serverSiap && userVoted && !isClosed && (
                  <button
                    onClick={() => setGantiPilihan(gantiPilihan === poll.id ? null : poll.id)}
                    style={{ marginTop: 10, background: 'transparent', border: 'none', color: '#2563eb', fontSize: 12, fontWeight: 700, cursor: 'pointer', padding: 0 }}
                  >
                    {gantiPilihan === poll.id ? 'Batal ganti pilihan' : 'Ganti pilihan'}
                  </button>
                )}

                {canManage && (
                  <div style={{ display: 'flex', gap: 12, marginTop: 16, paddingTop: 12, borderTop: '1px dashed #e2e8f0' }}>
                    {!isClosed && (
                      <button onClick={() => { if (window.confirm('Tutup polling ini?')) closePolling(poll.id); }} style={{ background: 'transparent', border: 'none', color: '#f59e0b', fontSize: 12, fontWeight: 700, cursor: 'pointer', padding: 0 }}>Tutup Polling</button>
                    )}
                    <button onClick={() => { if (window.confirm('Hapus polling ini?')) deletePolling(poll.id); }} style={{ background: 'transparent', border: 'none', color: '#ef4444', fontSize: 12, fontWeight: 700, cursor: 'pointer', padding: 0 }}>Hapus</button>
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
