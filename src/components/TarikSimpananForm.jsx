import { useState, useMemo } from 'react';
import { fmt } from '../utils';
import CustomSelect from './CustomSelect';
import { getWithdrawalCapacity } from '../lib/withdrawalLiquidity';
import RupiahInput from './RupiahInput';
import { bagianPenarikan, penarikanMenyangkut } from '../lib/bukuTabungan';

export default function TarikSimpananForm({ user, fin, txns, withdrawals, familyGroups, wargaList, onSubmit, onClose, atasNama = '' }) {
  // Find family members
  const myFamily = useMemo(() => familyGroups.find(f => f.anggota.some(a => a.id === (user?.id || user?.warga_id))), [familyGroups, user]);
  const isKK = myFamily && myFamily.admin_id === (user?.id || user?.warga_id);
  const familyMembers = useMemo(() => {
    if (!myFamily) {
      const me = wargaList.find(w => w.id === (user?.id || user?.warga_id));
      return me ? [me] : [];
    }
    return myFamily.anggota.map(a => wargaList.find(w => w.id === a.id)).filter(Boolean);
  }, [myFamily, wargaList, user]);

  // Use array for multi-selection
  const [selectedIds, setSelectedIds] = useState([user?.id || user?.warga_id]);
  const [sumberDana, setSumberDana] = useState('reguler');
  const [f, setF] = useState({ jumlah: '', ket: '', metode: 'cash', nama_rek: '', no_rek: '', bank: '' });

  // Calculate info for each member and combined balance
  const memberData = useMemo(() => {
    return familyMembers.map(m => {
       const mTxns = txns.filter(t => t.jenis_txn === 'SIMPANAN' && t.warga_id === m.id && t.jenis === 'MASUK' && (t.jenis_simpanan || 'reguler') === sumberDana);
       const totalM = mTxns.reduce((s, t) => s + t.jumlah, 0);
       const totalT = withdrawals.filter(w => w.status === 'APPROVED' && (w.jenis_simpanan || 'reguler') === sumberDana).reduce((s, w) => s + bagianPenarikan(w, m.id), 0);
       const activeWithdrawal = withdrawals.find(w => (
         penarikanMenyangkut(w, m.id)
         && ['PENDING', 'DISETUJUI'].includes(w.status)
         && (w.jenis_simpanan || 'reguler') === sumberDana
       ));
       return { id: m.id, nama: m.nama, saldo: Math.max(0, totalM - totalT), activeWithdrawal };
    });
  }, [familyMembers, txns, withdrawals, sumberDana]);

  const activeSaldo = useMemo(() => {
    return memberData.filter(d => selectedIds.includes(d.id)).reduce((s, d) => s + d.saldo, 0);
  }, [memberData, selectedIds]);

  const toggleMember = (id) => {
    if (!isKK && id !== (user?.id || user?.warga_id)) return;
    const data = memberData.find(d => d.id === id);
    if (data?.activeWithdrawal) return;
    
    setSelectedIds(prev => prev.includes(id) 
      ? prev.filter(x => x !== id) 
      : [...prev, id]
    );
  };

  // Kas SP + talangan yang masih mungkin dari dompet lain. Warga cukup melihat
  // totalnya; rincian talangan hanya untuk pengurus.
  const withdrawalCapacity = useMemo(
    () => getWithdrawalCapacity(fin, withdrawals),
    [fin, withdrawals],
  );
  const cashSpTersedia = withdrawalCapacity.maxWithdrawal;
  const maxBisaTarik = Math.min(activeSaldo, cashSpTersedia);
  const isLimitedByCash = cashSpTersedia < activeSaldo;

  const submit = () => {
    if (selectedIds.length === 0) return alert('Pilih minimal satu rekening penarik');
    const locked = memberData.find(d => selectedIds.includes(d.id) && d.activeWithdrawal);
    if (locked) return alert(`${locked.nama} masih punya penarikan yang sedang diproses. Tunggu selesai dulu sebelum mengajukan penarikan baru.`);
    if (!f.jumlah || +f.jumlah <= 0) return alert('Masukkan jumlah penarikan');
    if (+f.jumlah > activeSaldo) return alert('Jumlah melebihi total saldo terpilih (' + fmt(activeSaldo) + ')');
    if (+f.jumlah > cashSpTersedia) {
      return alert(`Kas Simpan Pinjam saat ini belum mencukupi untuk penarikan tersebut. Silakan ajukan nominal maksimal ${fmt(cashSpTersedia)}, atau hubungi Admin/Bendahara.`);
    }
    
    if (f.metode === 'transfer') {
      if (!f.nama_rek.trim()) return alert('Masukkan nama pemilik rekening');
      if (!f.no_rek.trim()) return alert('Masukkan nomor rekening');
      if (!f.bank.trim()) return alert('Masukkan nama bank');
    }

    // Logic: Split allocation with Fixed Priority (User/Parent always first)
    let remaining = +f.jumlah;
    const allocation = [];
    
    // Sort selected IDs so that Parent (user.id) is always first
    const userId = user?.id || user?.warga_id;
    const sortedSelection = [...selectedIds].sort((a, b) => (a === userId ? -1 : b === userId ? 1 : 0));

    sortedSelection.forEach(sid => {
      if (remaining <= 0) return;
      const data = memberData.find(d => d.id === sid);
      if (!data || data.saldo <= 0) return;
      
      const take = Math.min(remaining, data.saldo);
      allocation.push({ warga_id: sid, nama: data.nama, jumlah: take });
      remaining -= take;
    });

    onSubmit({ ...f, target_id: userId, target_nama: user?.nama, allocation, jenis_simpanan: sumberDana });
  };

  // Live Breakdown for UI
  const breakdown = useMemo(() => {
    const num = +f.jumlah;
    if (!num || num <= 0 || selectedIds.length === 0) return null;
    
    let rem = num;
    const items = [];
    const userId = user?.id || user?.warga_id;
    const sorted = [...selectedIds].sort((a, b) => (a === userId ? -1 : b === userId ? 1 : 0));

    sorted.forEach(sid => {
      if (rem <= 0) return;
      const data = memberData.find(d => d.id === sid);
      if (!data || data.saldo <= 0) return;
      const take = Math.min(rem, data.saldo);
      items.push({ nama: data.nama, jumlah: take });
      rem -= take;
    });
    return items;
  }, [f.jumlah, selectedIds, memberData, user]);

  return (
    <div>
      {!atasNama && <h2 style={{ fontSize: 16, fontWeight: 700, marginBottom: 12 }}>Ajukan Penarikan Simpanan</h2>}
      
      <div style={{ marginBottom: 16 }}>
        <CustomSelect 
          label="Pilih Sumber Dana"
          options={[
            { id: 'reguler', nama: '🔒 Tabungan Pribadi (Reguler)' },
            ...(myFamily ? [{ id: 'keluarga', nama: '🏠 Kas Keluarga (Publik)' }] : []),
            ...(myFamily?.goals || []).map(g => ({ id: g.id, nama: `🎯 Kantong: ${g.nama}` }))
          ]}
          value={sumberDana}
          onChange={val => setSumberDana(val)}
        />
      </div>

      {familyMembers.length > 1 && (
        <div className="field" style={{ marginBottom: 16 }}>
          <label className="lbl" style={{ marginBottom: 8 }}>Pilih Rekening Penarik:</label>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6, maxHeight: 180, overflowY: 'auto', padding: '2px', border: '1px solid #f1f5f9', borderRadius: 12 }}>
            {memberData.map(d => {
               const isMe = d.id === (user?.id || user?.warga_id);
               const isSelected = selectedIds.includes(d.id);
               const isLocked = Boolean(d.activeWithdrawal);
               const canPick = (isKK || isMe) && !isLocked;

               return (
                 <div 
                   key={d.id} 
                   onClick={() => toggleMember(d.id)}
                   style={{ 
                     display: 'flex', 
                     alignItems: 'center', 
                     gap: 10, 
                     padding: '10px 12px', 
                     borderRadius: 10, 
                     cursor: canPick ? 'pointer' : 'not-allowed',
                     border: '2px solid',
                     borderColor: isSelected ? '#3b82f6' : 'transparent',
                     background: isLocked ? '#f8fafc' : isSelected ? '#eff6ff' : '#fff',
                     transition: 'all 0.2s',
                     opacity: !canPick ? 0.55 : (d.saldo === 0 && !isSelected ? 0.5 : 1)
                   }}
                 >
                    <div style={{ width: 32, height: 32, borderRadius: '50%', background: isSelected ? '#3b82f6' : '#f1f5f9', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 14 }}>
                      {isMe ? '👤' : '👶'}
                    </div>
                    <div style={{ flex: 1 }}>
                      <div style={{ fontSize: 13, fontWeight: 700, color: isSelected ? '#1e40af' : '#1e293b' }}>{d.nama} {isMe && !atasNama ? '(Saya)' : ''}</div>
                      <div style={{ fontSize: 10, color: isSelected ? '#3b82f6' : '#64748b' }}>Saldo: {fmt(d.saldo)}</div>
                      {isLocked && (
                        <div style={{ fontSize: 10, color: '#b45309', fontWeight: 800, marginTop: 2 }}>
                          Sedang proses penarikan {fmt(d.activeWithdrawal.jumlah)}
                        </div>
                      )}
                    </div>
                    <div style={{ width: 20, height: 20, borderRadius: 4, border: '2px solid #3b82f6', display: 'flex', alignItems: 'center', justifyContent: 'center', background: isSelected ? '#3b82f6' : 'transparent' }}>
                      {isSelected && <span style={{ color: '#fff', fontSize: 12 }}>✓</span>}
                    </div>
                 </div>
               );
            })}
          </div>
        </div>
      )}

      <div style={{ display: 'flex', flexDirection: 'column', gap: 4, marginBottom: 16, background: 'linear-gradient(135deg, #f8fafc 0%, #f1f5f9 100%)', padding: '14px', borderRadius: 14, border: '1px solid #e2e8f0' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, color: '#64748b' }}>
          <span>Total Saldo Terpilih:</span>
          <span style={{ fontWeight: 800, color: '#0f172a' }}>{fmt(activeSaldo)}</span>
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, color: '#64748b' }}>
          <span>Dana Siap Ditarik:</span>
          <span style={{ fontWeight: 700, color: cashSpTersedia < 100000 ? '#dc2626' : '#16a34a' }}>{fmt(cashSpTersedia)}</span>
        </div>
        
        {isLimitedByCash && activeSaldo > 0 && (
          <div style={{ fontSize: 10, background: '#fffbeb', color: '#92400e', padding: '6px 10px', borderRadius: 8, border: '1px solid #fef3c7', marginTop: 4 }}>
             Kas Simpan Pinjam saat ini belum mencukupi untuk menarik seluruh saldo. Silakan ajukan nominal maksimal {fmt(cashSpTersedia)}, atau hubungi Admin/Bendahara.
          </div>
        )}
      </div>

      <div className="field">
        <label className="lbl">Jumlah Penarikan (Rp)</label>
        <div style={{ position: 'relative' }}>
          <RupiahInput 
            inputMode="numeric"
            value={f.jumlah} 
            onChange={e => setF(p => ({ ...p, jumlah: e.target.value }))} 
            placeholder={'Maks ' + fmt(maxBisaTarik)} 
            style={{ paddingRight: 60 }}
          />
          <button 
            type="button"
            onClick={() => setF(p => ({ ...p, jumlah: maxBisaTarik }))}
            style={{ position: 'absolute', right: 8, top: '50%', transform: 'translateY(-50%)', background: '#f1f5f9', border: 'none', padding: '4px 8px', borderRadius: 6, fontSize: 10, fontWeight: 800, color: '#475569', cursor: 'pointer' }}
          >
            MAKS
          </button>
        </div>
        
        {/* Live Breakdown Preview */}
        {breakdown && breakdown.length > 0 && (
          <div style={{ marginTop: 8, padding: '8px 12px', background: '#f0fdf4', borderRadius: 10, border: '1px solid #dcfce7' }}>
            <div style={{ fontSize: 10, fontWeight: 800, color: '#166534', marginBottom: 4, textTransform: 'uppercase' }}>Rincian Sumber Dana:</div>
            {breakdown.map((b, i) => (
              <div key={i} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, color: '#15803d' }}>
                <span>• {b.nama}</span>
                <span style={{ fontWeight: 700 }}>{fmt(b.jumlah)}</span>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="field">
        <label className="lbl">Metode Pencairan</label>
        <div style={{ display: 'flex', gap: 8 }}>
          {['cash', 'transfer'].map(m => (
            <button key={m} type="button" onClick={() => setF(p => ({ ...p, metode: m }))}
              style={{ flex: 1, padding: '8px', borderRadius: 8, border: '2px solid', cursor: 'pointer', fontWeight: 600, fontSize: 13, borderColor: f.metode === m ? '#dc2626' : '#e2e8f0', background: f.metode === m ? '#fef2f2' : '#fff', color: f.metode === m ? '#dc2626' : '#64748b' }}>
              {m === 'cash' ? '💵 Cash' : '🏦 Transfer'}
            </button>
          ))}
        </div>
      </div>

      {f.metode === 'transfer' && (
        <div>
          <div className="alert-i" style={{ fontSize: 11, marginBottom: 10 }}>Isi data rekening tujuan transfer. Admin akan mentransfer dan upload bukti.</div>
          <div className="field"><label className="lbl">Nama Bank</label><input type="text" value={f.bank} onChange={e => setF(p => ({ ...p, bank: e.target.value }))} placeholder="BCA, Mandiri, BRI..." /></div>
          <div className="field"><label className="lbl">Nomor Rekening</label><input type="text" inputMode="numeric" value={f.no_rek} onChange={e => setF(p => ({ ...p, no_rek: e.target.value }))} placeholder="1234567890" /></div>
          <div className="field"><label className="lbl">Nama Pemilik Rekening</label><input type="text" value={f.nama_rek} onChange={e => setF(p => ({ ...p, nama_rek: e.target.value }))} placeholder="Sesuai buku tabungan" /></div>
        </div>
      )}

      <div className="field">
        <label className="lbl">Keterangan (opsional)</label>
        <input type="text" value={f.ket} onChange={e => setF(p => ({ ...p, ket: e.target.value }))} placeholder="Keperluan..." />
      </div>

      <div className="alert-i" style={{ fontSize: 11, marginBottom: 12 }}>Pengajuan diproses admin. Dana cair setelah disetujui.</div>

      <div className="g2">
        <button className="btn-ghost" onClick={onClose}>Batal</button>
        {(() => {
          const hasNominal = f.jumlah && +f.jumlah > 0;
          const enoughBalance = +f.jumlah <= activeSaldo && +f.jumlah <= cashSpTersedia;
          const bankOk = f.metode === 'cash' || (f.bank.trim() && f.no_rek.trim() && f.nama_rek.trim());
          const canSubmit = hasNominal && enoughBalance && bankOk;

          let btnLabel = 'Ajukan';
          if (hasNominal && +f.jumlah > activeSaldo) btnLabel = 'Saldo Tidak Cukup';
          else if (hasNominal && +f.jumlah > cashSpTersedia) btnLabel = 'Kas SP Kurang';

          return (
            <button 
              className="btn-danger" 
              disabled={!canSubmit}
              style={{ 
                opacity: canSubmit ? 1 : 0.5, 
                cursor: canSubmit ? 'pointer' : 'not-allowed',
                filter: canSubmit ? 'none' : 'grayscale(0.5)'
              }}
              onClick={submit}
            >
              {btnLabel}
            </button>
          );
        })()}
      </div>
    </div>
  );
}
