import { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { isFamilySavingsEnabled } from '../lib/familySavings';
import useAppStore from '../store/appStore';
import { useShallow } from 'zustand/react/shallow';
import useAuthStore from '../store/authStore';
import { fmt, resolveImageUrl } from '../utils';
import RupiahInput from '../components/RupiahInput';

export default function FamilyPage() {
  const { user } = useAuthStore();
  const { familyGroups, setFamilyGroups, createFamily, acceptInvite, createSubAccount, wargaList, txns, settings, setModal } = useAppStore(useShallow(s => ({ familyGroups: s.familyGroups, setFamilyGroups: s.setFamilyGroups, createFamily: s.createFamily, acceptInvite: s.acceptInvite, createSubAccount: s.createSubAccount, wargaList: s.wargaList, txns: s.txns, settings: s.settings, setModal: s.setModal })));
  const realWargaId = user?.warga_id || user?.id;
  const spAktif = settings?.sp_aktif !== false;
  const navigate = useNavigate(); // ← HARUS di atas sebelum early returns (Rules of Hooks)

  const [showCreate, setShowCreate] = useState(false);
  const [famName, setFamName] = useState('');

  const [showSub, setShowSub] = useState(false);
  const [subName, setSubName] = useState('');

  const [showDeposit, setShowDeposit] = useState(false);
  const [depNominal, setDepNominal] = useState('');
  const [depKet, setDepKet] = useState('');
  const [toast, setToast] = useState(null);

  const showToast = (msg, type = 'success') => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3000);
  };

  // ── Find my family ──
  const myFamily = useMemo(() => {
    return familyGroups.find(f => f.anggota.some(a => a.id === realWargaId && a.status === 'active'));
  }, [familyGroups, realWargaId]);

  const pendingInvites = useMemo(() => {
    return familyGroups.filter(f => f.anggota.some(a => a.id === realWargaId && a.status === 'pending_invite'));
  }, [familyGroups, realWargaId]);

  const isAdmin = myFamily?.admin_id === realWargaId;
  const activeFamilyMembers = useMemo(() => (
    (myFamily?.anggota || []).filter(a => a.status === 'active')
  ), [myFamily]);
  const visibleFamilyMembers = useMemo(() => (
    activeFamilyMembers.filter(a => !a.hidden || a.id === realWargaId)
  ), [activeFamilyMembers, realWargaId]);
  const hiddenFamilyMembers = useMemo(() => (
    activeFamilyMembers.filter(a => a.hidden && a.id !== realWargaId)
  ), [activeFamilyMembers, realWargaId]);

  // ── Compute Balances ──
  const memberBalances = useMemo(() => {
    if (!myFamily) return {};
    const bals = {};
    myFamily.anggota.filter(a => a.status === 'active').forEach(a => {
      const masuk = txns.filter(t => t.dana === 'SP' && t.warga_id === a.id && t.jenis_txn === 'SIMPANAN' && t.jenis === 'MASUK' && t.jenis_simpanan === 'keluarga').reduce((s, t) => s + t.jumlah, 0);
      const keluar = txns.filter(t => t.dana === 'SP' && t.warga_id === a.id && t.jenis_txn === 'PENARIKAN' && t.jenis_simpanan === 'keluarga').reduce((s, t) => s + t.jumlah, 0);
      bals[a.id] = masuk - keluar;
    });
    return bals;
  }, [myFamily, txns]);

  const goalBalances = useMemo(() => {
    if (!myFamily || !myFamily.goals) return {};
    const gb = {};
    myFamily.goals.forEach(g => {
       const masuk = txns.filter(t => t.dana === 'SP' && myFamily.anggota.some(a => a.id === t.warga_id) && t.jenis_txn === 'SIMPANAN' && t.jenis === 'MASUK' && t.jenis_simpanan === g.id).reduce((s, t) => s + t.jumlah, 0);
       const keluar = txns.filter(t => t.dana === 'SP' && myFamily.anggota.some(a => a.id === t.warga_id) && t.jenis_txn === 'PENARIKAN' && t.jenis_simpanan === g.id).reduce((s, t) => s + t.jumlah, 0);
       gb[g.id] = masuk - keluar;
    });
    return gb;
  }, [myFamily, txns]);

  const totalFamilyBalance = useMemo(() => {
    const mainBal = Object.values(memberBalances).reduce((a, b) => a + b, 0);
    const goalsBal = Object.values(goalBalances).reduce((a, b) => a + b, 0);
    return mainBal + goalsBal;
  }, [memberBalances, goalBalances]);

  // ── Handlers ──
  const handleCreateFam = (e) => {
    e.preventDefault();
    if (!famName.trim()) return showToast('Nama keluarga wajib diisi', 'error');
    createFamily(famName, realWargaId);
    setShowCreate(false);
    setFamName('');
  };

  const handleCreateSub = (e) => {
    e.preventDefault();
    if (!subName.trim()) return;
    createSubAccount(myFamily.id, subName, realWargaId);
    showToast('Sub-Akun berhasil ditambahkan!');
    setShowSub(false);
    setSubName('');
  };

  const handleCreateGoal = (e) => {
    e.preventDefault();
    if (!spAktif) return showToast('Modul Simpan Pinjam sedang nonaktif.', 'error');
    if (!depKet.trim()) return showToast('Nama kantong harus diisi', 'error');
    if (!depNominal || isNaN(depNominal) || +depNominal <= 0) return showToast('Target tidak valid', 'error');
    
    useAppStore.getState().addFamilyGoal(myFamily.id, depKet, parseInt(depNominal.replace(/\D/g, ''), 10));
    showToast('Kantong Impian berhasil dibuat!');
    setShowDeposit(false);
    setDepKet('');
    setDepNominal('');
  };

  const toggleHideMember = (memberId, hidden) => {
    if (!myFamily || !isAdmin || memberId === realWargaId) return;
    if (hidden) {
      const w = wargaList.find(x => x.id === memberId);
      const ok = window.confirm(
        `${w?.nama || 'Anggota ini'} akan disembunyikan dari Papan Kontribusi dan pilihan setor tabungan keluarga. Data dan status keluarga tetap tersimpan. Lanjutkan?`
      );
      if (!ok) return;
    }
    setFamilyGroups(prev => prev.map(f => {
      if (f.id !== myFamily.id) return f;
      return {
        ...f,
        anggota: (f.anggota || []).map(a => a.id === memberId ? { ...a, hidden } : a),
      };
    }));
    showToast(hidden ? 'Anggota disembunyikan dari tampilan keluarga.' : 'Anggota ditampilkan kembali.');
  };

  if (!isFamilySavingsEnabled(settings)) {
    return (
      <div className="card" style={{ padding: 28, textAlign: 'center', maxWidth: 520, margin: '24px auto' }}>
        <div style={{ fontSize: 40, marginBottom: 12 }}>👨‍👩‍👧‍👦</div>
        <h2 style={{ fontSize: 18, fontWeight: 900, color: '#0f172a', margin: '0 0 8px' }}>Tabungan Keluarga belum aktif</h2>
        <p style={{ fontSize: 14, color: '#64748b', lineHeight: 1.6, margin: 0 }}>
          Fitur ini bisa dinyalakan admin di Setting → Pinjaman, bila Simpan Pinjam aktif.
        </p>
      </div>
    );
  }

  // ── Render Pending Invites ──
  if (!myFamily && pendingInvites.length > 0) {
    return (
      <div style={{ padding: 16 }}>
        <h2 style={{ fontSize: 18, fontWeight: 800, margin: '0 0 16px 0', color: '#1e293b' }}>📬 Undangan Keluarga</h2>
        {pendingInvites.map(f => (
          <div key={f.id} className="card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div>
              <div style={{ fontWeight: 800 }}>{f.nama}</div>
              <div style={{ fontSize: 12, color: '#64748b' }}>Anda diundang untuk bergabung</div>
            </div>
            <button className="btn-primary" onClick={() => acceptInvite(f.id, realWargaId)}>Terima</button>
          </div>
        ))}
      </div>
    );
  }

  if (!myFamily) {
    return (
      <div style={{ padding: '20px 16px', display: 'flex', flexDirection: 'column', gap: 20 }}>
        {/* Sales Hero Section */}
        <div className="card" style={{ padding: '60px 24px', textAlign: 'center', background: 'linear-gradient(135deg, #fff 0%, #eff6ff 100%)', position: 'relative', overflow: 'hidden' }}>
          <div style={{ position: 'absolute', top: -20, right: -20, fontSize: 120, opacity: 0.05 }}>👪</div>
          <div style={{ fontSize: 64, marginBottom: 24, filter: 'drop-shadow(0 10px 15px rgba(37,99,235,0.2))' }}>👪</div>
          <h2 style={{ fontSize: 24, fontWeight: 900, color: '#1e3a8a', marginBottom: 12 }}>Tabungan Keluarga</h2>
          <p style={{ fontSize: 14, color: '#64748b', lineHeight: 1.6, maxWidth: 320, margin: '0 auto 30px' }}>
            Wujudkan masa depan impian bersama orang tercinta. Kelola dana cadangan, pendidikan anak, dan kebutuhan rumah tangga dalam satu genggaman.
          </p>
          
          {!showCreate ? (
            <button 
              className="btn-primary" 
              style={{ padding: '16px 40px', borderRadius: 100, fontSize: 15, fontWeight: 800, background: '#2563eb', boxShadow: '0 10px 20px rgba(37,99,235,0.3)' }} 
              onClick={() => setShowCreate(true)}
            >
              🚀 Mulai Sekarang
            </button>
          ) : (
            <form className="card" onSubmit={handleCreateFam} style={{ textAlign: 'left', maxWidth: 400, margin: '0 auto', padding: 24, border: '2px solid #2563eb' }}>
              <div className="form-group">
                <label style={{ fontWeight: 800, color: '#1e3a8a' }}>Nama Keluarga (Misal: Keluarga Budi)</label>
                <input type="text" className="input" value={famName} onChange={e => setFamName(e.target.value)} autoFocus style={{ border: '2px solid #e2e8f0', padding: 12 }} />
              </div>
              <div style={{ display: 'flex', gap: 10, marginTop: 24 }}>
                <button type="button" className="btn-ghost" style={{ flex: 1 }} onClick={() => setShowCreate(false)}>Batal</button>
                <button 
                  type="submit" 
                  className="btn-primary" 
                  style={{ 
                    flex: 2,
                    opacity: !famName.trim() ? 0.5 : 1,
                    cursor: !famName.trim() ? 'not-allowed' : 'pointer'
                  }} 
                  disabled={!famName.trim()}
                >
                  Buat Keluarga
                </button>
              </div>
            </form>
          )}
        </div>

        {/* Value Propositions */}
        {!showCreate && (
          <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: 16 }}>
            {[
              { icon: '👶', title: 'Sub-Akun Anak', desc: 'Ajarkan anak menabung sejak dini dengan akun khusus yang Anda kelola.' },
              { icon: '💍', title: 'Join Akun Pasangan', desc: 'Undang istri/suami untuk pantau saldo bersama secara transparan.' },
              { icon: '💳', title: 'Bayar via Transfer', desc: 'Setor tabungan praktis lewat Transfer Bank atau QRIS otomatis.' },
              { icon: '📲', title: 'Penarikan Online', desc: 'Butuh dana mendesak? Ajukan penarikan dana tabungan langsung via HP.' }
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
    );
  }


  // ── Render Family Dashboard ──
  return (
    <div style={{ paddingBottom: 40 }}>
      {/* Header Card */}
      <div style={{ background: 'linear-gradient(135deg, #2563eb, #1e40af)', padding: '24px 20px', color: 'white', borderRadius: '0 0 24px 24px', marginBottom: 24, boxShadow: '0 4px 20px rgba(37,99,235,0.2)' }}>
        <div style={{ fontSize: 13, opacity: 0.9, marginBottom: 4 }}>Total Tabungan {myFamily.nama}</div>
        <div style={{ fontSize: 32, fontWeight: 800, letterSpacing: -1 }}>{fmt(totalFamilyBalance)}</div>
      </div>

      <div style={{ padding: '0 16px', display: 'flex', flexDirection: 'column', gap: 24 }}>

        {/* Kantong Impian / Goals Section */}
        <div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
            <h3 style={{ fontSize: 16, fontWeight: 800, color: '#1e293b', margin: 0 }}>🎯 Kantong Impian</h3>
            {isAdmin && spAktif && (
              <button className="btn-ghost" style={{ fontSize: 12, fontWeight: 700, color: '#2563eb', padding: '4px 8px' }} onClick={() => setShowDeposit(true)}>
                + Buat Kantong
              </button>
            )}
          </div>

          {!spAktif && (
            <div style={{ fontSize: 12, color: '#9a3412', background: '#fff7ed', border: '1px solid #fed7aa', padding: 12, borderRadius: 12, marginBottom: 12 }}>
              Kantong Impian ikut nonaktif sementara karena modul Simpan Pinjam sedang dimatikan.
            </div>
          )}

          <div style={{ display: 'grid', gap: 12 }}>
            {(!myFamily.goals || myFamily.goals.length === 0) ? (
              <div style={{ fontSize: 12, color: '#64748b', fontStyle: 'italic', background: '#f8fafc', padding: 16, borderRadius: 12, textAlign: 'center' }}>
                Belum ada Kantong Impian. Buat untuk menabung Liburan, Qurban, Pendidikan, dll.
              </div>
            ) : (
              myFamily.goals.map(g => {
                const curBal = goalBalances[g.id] || 0;
                const pct = Math.min(100, Math.round((curBal / g.target) * 100));
                return (
                  <div key={g.id} className="card" style={{ padding: 16, border: '1px solid #e2e8f0', borderRadius: 16 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                      <div style={{ fontWeight: 800, fontSize: 14, color: '#1e3a8a' }}>{g.nama}</div>
                      {isAdmin && spAktif && (
                        <button style={{ border: 'none', background: 'none', color: '#ef4444', fontSize: 14, cursor: 'pointer' }} onClick={() => {
                          if (confirm(`Hapus kantong "${g.nama}"? Saldo tidak akan hilang.`)) {
                            useAppStore.getState().deleteFamilyGoal(myFamily.id, g.id);
                          }
                        }}>🗑️</button>
                      )}
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, color: '#64748b', marginBottom: 8 }}>
                      <span>Terkumpul: <b>{fmt(curBal)}</b></span>
                      <span>Target: {fmt(g.target)}</span>
                    </div>
                    <div style={{ width: '100%', height: 12, background: '#f1f5f9', borderRadius: 6, overflow: 'hidden' }}>
                      <div style={{ width: `${pct}%`, height: '100%', background: pct >= 100 ? '#10b981' : 'linear-gradient(90deg, #3b82f6, #2563eb)', transition: 'width 0.5s' }} />
                    </div>
                    <div style={{ textAlign: 'right', fontSize: 10, fontWeight: 800, marginTop: 4, color: pct >= 100 ? '#10b981' : '#3b82f6' }}>
                      {pct}% Tercapai
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
        
        
        {/* Action Buttons */}
        <div style={{ display: 'flex', gap: 12 }}>
          <button
            className="btn-primary"
            style={{
              flex: 1,
              minHeight: 56,
              padding: '13px 12px',
              borderRadius: 16,
              border: '1px solid #16a34a',
              background: 'linear-gradient(135deg, #16a34a 0%, #15803d 100%)',
              color: '#fff',
              fontWeight: 900,
              boxShadow: '0 12px 24px rgba(22, 163, 74, 0.24)',
              opacity: spAktif ? 1 : 0.6,
              cursor: spAktif ? 'pointer' : 'not-allowed',
            }}
            onClick={() => {
            if (!spAktif) return showToast('Modul Simpan Pinjam sedang nonaktif.', 'error');
            navigate('/transaksi', { state: { mode: 'tabungan' } });
          }}>
            + Setor Tabungan
          </button>
          {isAdmin && (
            <button
              className="btn-secondary"
              style={{
                flex: 1,
                padding: '13px 12px',
                minHeight: 56,
                background: 'linear-gradient(135deg, #2563eb 0%, #1d4ed8 100%)',
                color: '#ffffff',
                border: '1px solid #2563eb',
                borderRadius: 16,
                fontWeight: 900,
                boxShadow: '0 12px 24px rgba(37, 99, 235, 0.22)',
              }}
              onClick={() => setShowSub(true)}
            >
              + Tambah Anggota
            </button>
          )}
        </div>

        {/* Create Goal Form */}
        {showDeposit && spAktif && (
          <div className="card" style={{ border: '2px solid #2563eb', padding: 24 }}>
            <h3 style={{ fontSize: 16, fontWeight: 800, margin: '0 0 16px 0' }}>Buat Kantong Impian</h3>
            <form onSubmit={handleCreateGoal}>
              <div className="form-group" style={{ marginBottom: 12 }}>
                <label>Nama Kantong (Misal: Liburan ke Bali)</label>
                <input type="text" className="input" value={depKet} onChange={e => setDepKet(e.target.value)} placeholder="Tujuan menabung" autoFocus />
              </div>
              <div className="form-group" style={{ marginBottom: 16 }}>
                <label>Target Nominal (Rp)</label>
                <RupiahInput inputMode="numeric" className="input" value={depNominal} onChange={e => setDepNominal(e.target.value)} placeholder="Contoh: 5000000" />
              </div>

              <div style={{ display: 'flex', gap: 10 }}>
                <button type="button" className="btn-secondary" style={{ flex: 1 }} onClick={() => setShowDeposit(false)}>Batal</button>
                <button 
                  type="submit" 
                  className="btn-primary" 
                  style={{ flex: 1 }}
                  disabled={!depKet || !depNominal}
                >
                  Buat Kantong
                </button>
              </div>
            </form>
          </div>
        )}

        {/* Add Sub-Account Modal/Form */}
        {showSub && isAdmin && (
          <div className="card" style={{ border: '2px dashed #94a3b8', padding: 24 }}>
            <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', padding: 16, borderRadius: 12, marginBottom: 12 }}>
              <div style={{ fontWeight: 800, fontSize: 14, marginBottom: 10, color: '#1e40af' }}>Sub-Akun</div>
              <div style={{ fontSize: 12, color: '#64748b', marginBottom: 12, lineHeight: 1.5 }}>Akun anak adalah profil tanpa akses login. Cocok untuk membuat tabungan anak kecil yang dikelola oleh kepala keluarga.</div>
              <form onSubmit={handleCreateSub} style={{ display: 'flex', gap: 8 }}>
                <input type="text" className="input" style={{ flex: 1 }} placeholder="Nama Anak" value={subName} onChange={e => setSubName(e.target.value)} />
                <button 
                  type="submit" 
                  className="btn-primary" 
                  disabled={!subName.trim()}
                  style={{ opacity: !subName.trim() ? 0.5 : 1, cursor: !subName.trim() ? 'not-allowed' : 'pointer' }}
                >
                  Buat
                </button>
              </form>
            </div>

            <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', padding: 16, borderRadius: 12 }}>
              <div style={{ fontWeight: 800, fontSize: 14, marginBottom: 10, color: '#1e40af' }}>Akun Mandiri</div>
              <div style={{ display: 'grid', gap: 10, fontSize: 12, color: '#64748b', lineHeight: 1.6 }}>
                <p style={{ margin: 0 }}>
                  Untuk anggota keluarga yang ingin memiliki akses login sendiri, gunakan akun warga mandiri.
                </p>
                <p style={{ margin: 0 }}>
                  Jika anggota keluarga Anda belum terdaftar di komunitas, silakan gunakan menu <b>Undang Warga</b> agar mereka bisa mendaftar melalui alur resmi komunitas.
                </p>
                <p style={{ margin: 0 }}>
                  Jika sudah terdaftar sebagai warga, hubungi admin/pengurus untuk menautkan akun tersebut ke keluarga Anda.
                </p>
              </div>
            </div>

            <button className="btn-secondary" style={{ width: '100%', marginTop: 16 }} onClick={() => setShowSub(false)}>Tutup</button>
          </div>
        )}

        {/* Kontribusi Anggota */}
        <div>
          <h3 style={{ fontSize: 16, fontWeight: 800, color: '#1e293b', marginBottom: 16 }}>Papan Kontribusi</h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {visibleFamilyMembers.map(a => {
              const w = wargaList.find(x => x.id === a.id);
              const bal = memberBalances[a.id] || 0;
              const isMe = w?.id === realWargaId;
              const canEdit = isAdmin && !isMe;
              const pct = totalFamilyBalance > 0 ? Math.round((bal / totalFamilyBalance) * 100) : 0;

              return (
                <div key={a.id} className="card" style={{ padding: 12, display: 'flex', flexDirection: 'column', gap: 8 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                      <div style={{ width: 44, height: 44, borderRadius: '50%', background: '#eff6ff', color: '#1d4ed8', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 18, fontWeight: 900, overflow: 'hidden', border: '2px solid #fff', boxShadow: '0 4px 10px rgba(0,0,0,0.05)' }}>
                        {w?.foto ? <img src={resolveImageUrl(w.foto, 'thumb')} style={{ width: '100%', height: '100%', objectFit: 'cover' }} alt={w?.nama || 'Foto warga'} /> : (w?.nama?.charAt(0) || '?')}
                      </div>
                      <div>
                        <div style={{ fontWeight: 700, fontSize: 14, display: 'flex', alignItems: 'center', gap: 6 }}>
                          {w?.nama || 'Unknown'}
                          {canEdit && <span style={{ fontSize: 10 }}>✏️</span>}
                        </div>
                        <div style={{ fontSize: 11, color: '#64748b' }}>
                          {a.role === 'admin' 
                            ? 'Kepala Keluarga' 
                            : a.role === 'sub_account' 
                              ? 'Sub-Akun' 
                              : (w?.source ? 'Anggota Terdaftar' : (settings?.sebutan_anggota || 'Warga'))}
                        </div>
                      </div>
                    </div>
                    <div style={{ textAlign: 'right' }}>
                      <div style={{ fontWeight: 800, color: '#1e293b' }}>{fmt(bal)}</div>
                      <div style={{ fontSize: 12, color: '#10b981', fontWeight: 700 }}>{pct}%</div>
                    </div>
                  </div>
                  {canEdit && (
                    <div style={{ display: 'flex', gap: 8 }}>
                      <button
                        type="button"
                        onClick={() => setModal({ type: 'warga_form', data: w, scope: 'family_admin' })}
                        style={{ flex: 1, border: '1px solid #dbeafe', background: '#eff6ff', color: '#1d4ed8', borderRadius: 10, padding: '7px 8px', fontSize: 11, fontWeight: 900, cursor: 'pointer' }}
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleHideMember(a.id, true)}
                        style={{ flex: 1, border: '1px solid #e2e8f0', background: '#f8fafc', color: '#64748b', borderRadius: 10, padding: '7px 8px', fontSize: 11, fontWeight: 900, cursor: 'pointer' }}
                      >
                        Hide
                      </button>
                    </div>
                  )}
                  <div style={{ height: 6, background: '#f1f5f9', borderRadius: 3, overflow: 'hidden' }}>
                    <div style={{ height: '100%', width: `${pct}%`, background: '#3b82f6', borderRadius: 3 }} />
                  </div>
                </div>
              );
            })}
            {isAdmin && hiddenFamilyMembers.length > 0 && (
              <div style={{ background: '#f8fafc', border: '1px dashed #cbd5e1', borderRadius: 16, padding: 12 }}>
                <div style={{ fontSize: 11, fontWeight: 900, color: '#64748b', textTransform: 'uppercase', letterSpacing: 0.6, marginBottom: 10 }}>
                  Disembunyikan ({hiddenFamilyMembers.length})
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {hiddenFamilyMembers.map(a => {
                    const w = wargaList.find(x => x.id === a.id);
                    return (
                      <div key={a.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
                        <div style={{ minWidth: 0 }}>
                          <div style={{ fontSize: 13, fontWeight: 800, color: '#334155', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{w?.nama || 'Unknown'}</div>
                          <div style={{ fontSize: 11, color: '#94a3b8' }}>Tidak muncul di papan kontribusi dan pilihan setor tabungan.</div>
                        </div>
                        <button
                          type="button"
                          onClick={() => toggleHideMember(a.id, false)}
                          style={{ flexShrink: 0, border: '1px solid #bbf7d0', background: '#ecfdf5', color: '#15803d', borderRadius: 999, padding: '7px 10px', fontSize: 11, fontWeight: 900, cursor: 'pointer' }}
                        >
                          Tampilkan
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>

      </div>

      {/* Modern Toast Notification */}
      {toast && (
        <div style={{
          position: 'fixed',
          bottom: 80,
          left: '50%',
          transform: 'translateX(-50%)',
          background: toast.type === 'error' ? '#ef4444' : '#0f172a',
          color: '#fff',
          padding: '12px 20px',
          borderRadius: 12,
          fontSize: 13,
          fontWeight: 700,
          boxShadow: '0 10px 25px rgba(0,0,0,0.2)',
          zIndex: 10000,
          display: 'flex',
          alignItems: 'center',
          gap: 10,
          animation: 'slideUp 0.3s ease-out'
        }}>
          <span>{toast.type === 'error' ? '❌' : '✅'}</span>
          {toast.msg}
          <style>{`
            @keyframes slideUp {
              from { transform: translate(-50%, 20px); opacity: 0; }
              to { transform: translate(-50%, 0); opacity: 1; }
            }
          `}</style>
        </div>
      )}
    </div>
  );
}
