import { useState, useEffect } from 'react';
import { useOutletContext, useNavigate } from 'react-router-dom';
import useAppStore from '../store/appStore';
import { useShallow } from 'zustand/react/shallow';
import useAuthStore from '../store/authStore';
import {
  fmt,
  fmtDate,
  fmtMonth,
  todayStr,
  getArisanParticipantSlots,
  getArisanTotalSlots,
  getArisanWinCount,
  getArisanWinnersPerDraw,
  getArisanTargetPot,
  getArisanPayoutDue,
  getArisanHistoryMonth,
  getArisanMonthlyDrawHistory,
  getArisanParticipantSlotTickets,
  getArisanDrawTickets,
} from '../utils';
import ArisanBottle from '../components/ArisanBottle';
import RupiahInput from '../components/RupiahInput';

const currentMonth = () => new Date().toISOString().slice(0, 7);
const pickRandomItem = (items = []) => {
  if (items.length === 0) return null;
  if (globalThis.crypto?.getRandomValues) {
    const value = new Uint32Array(1);
    globalThis.crypto.getRandomValues(value);
    return items[value[0] % items.length];
  }
  return items[Math.floor(Math.random() * items.length)];
};
const txnMonth = (txn = {}) => txn.bulan || txn.tanggal?.slice(0, 7) || txn.tgl?.slice(0, 7) || txn.created_at?.slice(0, 7) || '';
const reportItemMonth = (report = {}, item = {}) => item.meta?.bulan || item.bulan || report.submitted_at?.slice(0, 7) || report.created_at?.slice(0, 7) || '';
const getArisanFundId = (arisan = {}) => arisan?.fund_id || (arisan?.id ? `FUND-${arisan.id}` : '');
const getArisanRound = (arisan = {}) => Math.max(1, Number(arisan?.current_round || 1) || 1);
const getRoundHistory = (arisan = {}) => {
  const roundNo = getArisanRound(arisan);
  return (arisan.history || []).filter(h => h && Number(h.round_no || 1) === roundNo);
};
const winnerOrderLabel = (order = 1, total = 1) => (
  Number(total || 1) > 1 ? `Pemenang ke-${order}` : 'Pemenang'
);
const reportItemMatchesArisan = (report = {}, item = {}, arisan = {}, month = '') => {
  const fundId = getArisanFundId(arisan);
  const roundNo = getArisanRound(arisan);
  const meta = item.meta || {};
  const isArisanItem = (
    (item.jenis === 'arisan' && meta.arisan_id === arisan.id) ||
    (item.jenis === 'iuran' && (meta.arisan_id === arisan.id || meta.dana === fundId)) ||
    item.arisan_id === arisan.id ||
    item.dana === fundId
  );
  if (!isArisanItem) return false;
  if (month) {
    const months = Array.isArray(meta.bulan) ? meta.bulan : [reportItemMonth(report, item)];
    if (!months.includes(month)) return false;
  }
  return !meta.round_no || Number(meta.round_no) === roundNo;
};
const arisanActionButtonStyle = {
  width: '100%',
  minHeight: 40,
  borderRadius: 12,
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  textAlign: 'center',
  fontSize: 12,
  fontWeight: 900,
  padding: '8px 10px',
};
const arisanPrimaryActionStyle = {
  ...arisanActionButtonStyle,
  background: '#059669',
  color: '#fff',
};
const arisanToolbarStyle = {
  display: 'flex',
  flexWrap: 'wrap',
  gap: 8,
  alignItems: 'center',
  marginBottom: 12,
};
const arisanToolbarButtonStyle = {
  minHeight: 34,
  borderRadius: 10,
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  textAlign: 'center',
  fontSize: 11,
  fontWeight: 900,
  padding: '7px 12px',
  flex: '1 1 92px',
};

const CreateModal = ({ newGroup, setNewGroup, handleCreateSubmit, setShowCreateModal }) => (
  <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', backdropFilter: 'blur(4px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 100, padding: 20 }}>
    <form onSubmit={handleCreateSubmit} className="card" style={{ width: '100%', maxWidth: 400, padding: 24 }}>
      <h3 style={{ fontSize: 18, fontWeight: 900, marginBottom: 20 }}>{newGroup.id ? 'Edit Grup Arisan' : 'Buat Grup Arisan'}</h3>
      
      <div className="field">
        <label className="lbl">Nama Grup Arisan</label>
        <input 
          autoFocus
          className="in"
          placeholder="Misal: Arisan Ibu-Ibu RT 01"
          value={newGroup.nama}
          onChange={e => setNewGroup({...newGroup, nama: e.target.value})}
          required
        />
      </div>

      <div className="field">
        <label className="lbl">Nominal per Bulan (Rp)</label>
        <RupiahInput 
          inputMode="numeric"
          className="in"
          placeholder="Contoh: 50000"
          value={newGroup.nominal}
          onChange={e => setNewGroup({...newGroup, nominal: e.target.value})}
          required
        />
      </div>

      <div className="field">
        <label className="lbl">Kocokan Setiap Tanggal (1-31)</label>
        <input 
          type="number"
          inputMode="numeric"
          min="1"
          max="31"
          className="in"
          placeholder="Misal: 15"
          value={newGroup.tgl_kocok}
          onChange={e => setNewGroup({...newGroup, tgl_kocok: e.target.value})}
          required
        />
      </div>

      <div className="field">
        <label className="lbl">Jumlah Pemenang per Kocokan</label>
        <input
          type="number"
          inputMode="numeric"
          min="1"
          className="in"
          placeholder="Misal: 2"
          value={newGroup.winners_per_draw || 1}
          onChange={e => setNewGroup({...newGroup, winners_per_draw: e.target.value})}
          required
        />
        <div style={{ fontSize: 11, color: '#64748b', marginTop: 5 }}>Contoh: isi 2 jika setiap bulan dikocok dua pemenang berurutan.</div>
      </div>

      <div style={{ display: 'flex', gap: 10, marginTop: 24 }}>
        <button type="button" className="btn-ghost" style={{ flex: 1 }} onClick={() => setShowCreateModal(false)}>Batal</button>
        <button type="submit" className="btn-primary" style={{ flex: 2 }}>{newGroup.id ? 'Simpan Perubahan' : 'Buat Grup'}</button>
      </div>
    </form>
  </div>
);

const PayoutModal = ({ arisan, fund, wargaList, txns = [], onSubmit, onClose }) => {
  const roundNo = getArisanRound(arisan);
  const fundId = getArisanFundId(arisan);
  const roundHistory = getRoundHistory(arisan).filter(h => h?.winner_id);
  const saldo = Math.max(0, Number(fund?.saldo || 0));
  const defaultDue = getArisanPayoutDue(arisan);
  const payoutTxns = (txns || []).filter(t => (
    t.jenis_txn === 'PENGELUARAN' &&
    t.dana === fundId &&
    (t.arisan_id === arisan?.id || t.metadata?.arisan?.arisan_id === arisan?.id) &&
    (!t.round_no || Number(t.round_no) === roundNo)
  ));
  const payoutRows = roundHistory.map((h, idx) => {
    const key = h.id || `${h.round_no || roundNo}-${h.period_no || idx + 1}-${h.winner_id}`;
    const warga = wargaList.find(w => w.id === h.winner_id);
    const due = Math.max(0, Number(h.payout_due || defaultDue || h.amount || 0));
    const paidFromTxns = payoutTxns
      .filter(t => (
        (h.id && t.metadata?.arisan?.history_id === h.id) ||
        (!h.id && t.warga_id === h.winner_id && !t.metadata?.arisan?.history_id)
      ))
      .reduce((sum, t) => sum + (Number(t.jumlah) || 0), 0);
    const paid = Math.max(Number(h.payout_paid || 0), paidFromTxns);
    const remaining = Math.max(0, due - paid);
    return {
      key,
      history_id: h.id || '',
      winner_id: h.winner_id,
      winner_name: warga?.nama || 'Pemenang',
      winner_order: Number(h.winner_order || idx + 1),
      bulan: getArisanHistoryMonth(h),
      due,
      paid,
      remaining,
    };
  });
  const payableRows = payoutRows.filter(row => row.remaining > 0);
  const defaultRow = payableRows[0] || payoutRows.at(-1) || null;
  const [form, setForm] = useState({
    row_key: defaultRow?.key || '',
    jumlah: String(Math.min(saldo, defaultRow?.remaining || 0) || ''),
    tanggal: todayStr(),
    ket: '',
  });
  const selectedRow = payoutRows.find(row => row.key === form.row_key) || defaultRow;
  const jumlah = Number(form.jumlah || 0);
  const maxAllowed = Math.min(saldo, Number(selectedRow?.remaining || 0));
  const canSubmit = selectedRow && jumlah > 0 && jumlah <= maxAllowed && form.tanggal;

  return (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(15,23,42,0.6)', backdropFilter: 'blur(4px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1200, padding: 16, overflow: 'hidden' }}>
      <form
        className="card"
        style={{
          width: '100%',
          maxWidth: 460,
          maxHeight: 'calc(100dvh - 32px)',
          padding: 22,
          overflowY: 'auto',
          overscrollBehavior: 'contain',
          WebkitOverflowScrolling: 'touch',
          scrollbarGutter: 'stable',
        }}
        onSubmit={e => {
          e.preventDefault();
          if (!canSubmit) return;
          onSubmit({
            ...form,
            jumlah,
            warga_id: selectedRow.winner_id,
            nama: selectedRow.winner_name,
            history_id: selectedRow.history_id,
            payout_due: selectedRow.due,
            payout_paid_before: selectedRow.paid,
            payout_remaining_before: selectedRow.remaining,
          });
        }}
      >
        <h3 style={{ fontSize: 18, fontWeight: 900, marginBottom: 6 }}>Cairkan Dana Arisan</h3>
        <div style={{ fontSize: 12, color: '#64748b', marginBottom: 14 }}>{arisan?.nama} - Saldo tersedia {fmt(saldo)}</div>

        {payoutRows.length === 0 ? (
          <div style={{ padding: 14, borderRadius: 14, background: '#fff7ed', border: '1px solid #fed7aa', color: '#9a3412', fontSize: 12, fontWeight: 800, lineHeight: 1.5, marginBottom: 16 }}>
            Belum ada pemenang pada putaran aktif. Kocok pemenang dulu sebelum pencairan.
          </div>
        ) : (
          <div style={{ display: 'grid', gap: 8, marginBottom: 14 }}>
            {payoutRows.map(row => (
              <div key={row.key} style={{ display: 'grid', gridTemplateColumns: '1fr auto', gap: 10, padding: 10, borderRadius: 12, border: '1px solid #e2e8f0', background: row.remaining > 0 ? '#f8fafc' : '#f0fdf4' }}>
                <div>
                  <div style={{ fontSize: 12, fontWeight: 900, color: '#0f172a' }}>{row.winner_order}. {row.winner_name}</div>
                  <div style={{ fontSize: 10, color: '#64748b', marginTop: 2 }}>Jatah {fmt(row.due)} • sudah cair {fmt(row.paid)}</div>
                </div>
                <div style={{ fontSize: 12, fontWeight: 900, color: row.remaining > 0 ? '#be123c' : '#16a34a', textAlign: 'right' }}>
                  Sisa {fmt(row.remaining)}
                </div>
              </div>
            ))}
          </div>
        )}

        <div className="field">
          <label className="lbl">Pemenang / Penerima</label>
          <select
            className="inp"
            value={form.row_key}
            onChange={e => {
              const nextRow = payoutRows.find(row => row.key === e.target.value);
              setForm(p => ({ ...p, row_key: e.target.value, jumlah: String(Math.min(saldo, nextRow?.remaining || 0) || '') }));
            }}
            style={{ width: '100%' }}
            disabled={payoutRows.length === 0}
          >
            {payoutRows.map(row => (
              <option key={row.key} value={row.key} disabled={row.remaining <= 0}>
                {row.winner_order}. {row.winner_name} - sisa {fmt(row.remaining)}
              </option>
            ))}
          </select>
        </div>

        <div className="field">
          <label className="lbl">Nominal Pencairan</label>
          <RupiahInput
            inputMode="numeric"
            min="1"
            max={maxAllowed}
            value={form.jumlah}
            onChange={e => setForm(p => ({ ...p, jumlah: e.target.value }))}
            placeholder="0"
            disabled={!selectedRow}
          />
          {jumlah > saldo && <div style={{ fontSize: 11, color: '#dc2626', fontWeight: 800, marginTop: 5 }}>Nominal melebihi saldo arisan.</div>}
          {selectedRow && jumlah > selectedRow.remaining && <div style={{ fontSize: 11, color: '#dc2626', fontWeight: 800, marginTop: 5 }}>Nominal melebihi sisa jatah pemenang.</div>}
          {selectedRow && <div style={{ fontSize: 11, color: '#64748b', marginTop: 5 }}>Maksimal cair untuk pilihan ini {fmt(maxAllowed)}.</div>}
        </div>

        <div className="field">
          <label className="lbl">Tanggal Cair</label>
          <input type="date" value={form.tanggal} onChange={e => setForm(p => ({ ...p, tanggal: e.target.value }))} />
        </div>

        <div className="field">
          <label className="lbl">Keterangan</label>
          <input
            value={form.ket}
            onChange={e => setForm(p => ({ ...p, ket: e.target.value }))}
            placeholder="Pencairan arisan..."
          />
        </div>

        <div style={{ display: 'flex', gap: 10, marginTop: 18 }}>
          <button type="button" className="btn-ghost" style={{ flex: 1 }} onClick={onClose}>Batal</button>
          <button type="submit" className="btn-primary" style={{ flex: 2, opacity: canSubmit ? 1 : 0.55 }} disabled={!canSubmit}>Cairkan</button>
        </div>
      </form>
    </div>
  );
};

export default function ArisanPage() {
  const navigate = useNavigate();
  const { user } = useAuthStore();
  const store = useAppStore(useShallow(s => ({ setArisans: s.setArisans, settings: s.settings, arisans: s.arisans, createArisan: s.createArisan, inviteToArisan: s.inviteToArisan, respondToArisan: s.respondToArisan, drawWinner: s.drawWinner, checkArisanExpiries: s.checkArisanExpiries, wargaList: s.wargaList, setModal: s.setModal, txns: s.txns, updateArisan: s.updateArisan, deleteArisan: s.deleteArisan, transferReports: s.transferReports, funds: s.funds, addTxn: s.addTxn })));
  const { 
    arisans, createArisan, inviteToArisan, respondToArisan, drawWinner, 
    checkArisanExpiries, wargaList, setModal, txns, updateArisan, deleteArisan,
    transferReports, funds, addTxn
  } = store;
  const realWargaId = user?.warga_id || user?.id;
  
  const { isAdmin, isBendahara } = useOutletContext() || {};
  const canManageArisan = isAdmin || isBendahara;

  const [activeArisanId, setActiveArisanId] = useState(null);
  const [showDraw, setShowDraw] = useState(false);
  const [drawSimulation, setDrawSimulation] = useState(false);
  const [drawAttempt, setDrawAttempt] = useState(0);
  const [drawAnimationFinished, setDrawAnimationFinished] = useState(false);
  const [selectedWinner, setSelectedWinner] = useState(null);
  const [redrawSkipIds, setRedrawSkipIds] = useState([]);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [riwayatLengkap, setRiwayatLengkap] = useState(false);
  const [payoutArisan, setPayoutArisan] = useState(null);
  const [newGroup, setNewGroup] = useState({ nama: '', nominal: '', tgl_kocok: '1', winners_per_draw: 1 });
  const [paymentMonth, setPaymentMonth] = useState(currentMonth());

  // Auto check for expiries
  useEffect(() => {
    checkArisanExpiries();
  }, [checkArisanExpiries]);

  const activeArisan = arisans?.find(a => a.id === activeArisanId);
  const myArisans = (arisans || []).filter(a => (a.participants || []).some(p => p.warga_id === (user?.id || user?.warga_id)));
  const myInvites = (arisans || []).filter(a => (a.participants || []).some(p => p.warga_id === (user?.id || user?.warga_id) && p.status === 'INVITED'));
  const joinedArisans = myArisans.filter(a => !myInvites.some(i => i.id === a.id));
  const activeMyArisan = joinedArisans.find(a => a.id === activeArisanId);
  const getArisanFund = (arisan = {}) => (funds || []).find(f => f.id === getArisanFundId(arisan));
  const submitArisanPayout = (arisan, data) => {
    const fundId = getArisanFundId(arisan);
    const fund = getArisanFund(arisan);
    const saldo = Math.max(0, Number(fund?.saldo || 0));
    const jumlah = Number(data.jumlah || 0);
    if (!fundId || !fund) return alert('Dompet arisan belum ditemukan.');
    if (!data.warga_id) return alert('Pilih pemenang/penerima dana.');
    if (jumlah <= 0) return alert('Nominal pencairan belum diisi.');
    if (jumlah > saldo) return alert(`Saldo arisan tidak cukup. Saldo tersedia ${fmt(saldo)}.`);
    if (data.payout_remaining_before && jumlah > Number(data.payout_remaining_before)) return alert(`Nominal melebihi sisa jatah pemenang. Sisa jatah ${fmt(data.payout_remaining_before)}.`);
    const roundNo = getArisanRound(arisan);
    const ket = data.ket || `Pencairan Arisan ${arisan.nama} - Pemenang: ${data.nama}`;
    const txn = addTxn('PENGELUARAN', fundId, jumlah, ket, data.tanggal || todayStr(), data.warga_id, 'reguler', null, '', {
      arisan_id: arisan.id,
      round_no: roundNo,
      metadata: {
        arisan: {
          arisan_id: arisan.id,
          arisan_nama: arisan.nama || '',
          round_no: roundNo,
          fund_id: fundId,
          payout_to: data.warga_id,
          payout_to_name: data.nama || '',
          history_id: data.history_id || '',
          payout_due: data.payout_due || null,
        },
      },
    });
    if (txn?.id) {
      if (data.history_id) {
        store.setArisans(list => list.map(item => {
          if (item.id !== arisan.id) return item;
          return {
            ...item,
            history: (item.history || []).map(h => {
              if (h.id !== data.history_id) return h;
              const nextPaid = Number(h.payout_paid || 0) + jumlah;
              const due = Number(h.payout_due || data.payout_due || h.amount || 0);
              const remaining = Math.max(0, due - nextPaid);
              return {
                ...h,
                payout_paid: nextPaid,
                payout_remaining: remaining,
                payout_status: remaining <= 0 ? 'PAID' : 'PARTIAL',
                payout_txn_ids: [...(h.payout_txn_ids || []), txn.id],
              };
            }),
            updated_at: new Date().toISOString(),
          };
        }));
      }
      setPayoutArisan(null);
      setModal({ type: 'success_msg', msg: `Dana arisan dicairkan ${fmt(jumlah)}.` });
    }
  };

  if (useAppStore.getState().settings?.arisan_aktif !== true) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 20, padding: '20px 0' }}>
        <div className="card" style={{ padding: '60px 24px', textAlign: 'center', background: 'linear-gradient(135deg, #fff 0%, #fef2f2 100%)', position: 'relative', overflow: 'hidden' }}>
          <h2 style={{ fontSize: 22, fontWeight: 900, color: '#0f172a', marginBottom: 12 }}>Modul Arisan Online</h2>
          
          {isAdmin ? (
            <>
              <p style={{ fontSize: 14, color: '#64748b', lineHeight: 1.6, maxWidth: 320, margin: '0 auto 24px' }}>
                Hidupkan suasana komunitas dengan Arisan Online! Kelola grup, undian otomatis, dan nikmati sensasi **Kocokan Botol Interaktif** yang seru.
              </p>
              <div className="alert-i" style={{ fontSize: 12, marginBottom: 24, textAlign: 'left', background: '#fff1f2', border: '1px solid #fecaca', color: '#9f1239' }}>
                <strong>Tip Admin:</strong> Ingin mencoba kocokan botol? Aktifkan fitur Arisan melalui menu Pengaturan sekarang juga.
              </div>
              <button 
                onClick={() => navigate('/settings')}
                className="btn-primary" 
                style={{ padding: '12px 32px', borderRadius: 100, fontSize: 14, fontWeight: 800, background: '#e11d48' }}
              >
                Aktifkan di Pengaturan
              </button>
            </>
          ) : (
            <p style={{ fontSize: 14, color: '#64748b', lineHeight: 1.6, maxWidth: 300, margin: '0 auto' }}>
              Fitur ini belum aktif di komunitas anda, silahkan hubungi admin untuk mengaktifkan.
            </p>
          )}
        </div>

        {/* Admin Teaser Highlights */}
        {isAdmin && (
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <div className="card" style={{ padding: 16 }}>
               <div style={{ fontSize: 13, fontWeight: 800, marginBottom: 4 }}>Kocokan Botol</div>
               <div style={{ fontSize: 11, color: '#64748b' }}>Animasi putar botol yang seru untuk menentukan pemenang.</div>
            </div>
            <div className="card" style={{ padding: 16 }}>
               <div style={{ fontSize: 13, fontWeight: 800, marginBottom: 4 }}>Undangan Otomatis</div>
               <div style={{ fontSize: 11, color: '#64748b' }}>Undang semua warga masuk grup arisan hanya dengan satu klik.</div>
            </div>
          </div>
        )}
      </div>
    );
  }

  const handleCreateSubmit = (e) => {
    e.preventDefault();
    if (!newGroup.nama || !newGroup.nominal) return;
    const payload = {
      ...newGroup,
      nominal: Number(newGroup.nominal),
      winners_per_draw: Math.max(1, Math.floor(Number(newGroup.winners_per_draw || 1)) || 1),
    };
    if (newGroup.id) {
      updateArisan(newGroup.id, payload);
    } else {
      createArisan(payload);
    }
    setShowCreateModal(false);
    setNewGroup({ nama: '', nominal: '', tgl_kocok: '1', winners_per_draw: 1 });
  };

  const handleInviteAll = (id) => {
    const activeWargaIds = (wargaList || []).filter(w => w.aktif !== false).map(w => w.id);
    if (activeWargaIds.length === 0) {
      alert('Tidak ada warga aktif untuk diundang.');
      return;
    }
    inviteToArisan(id, activeWargaIds);
    setModal({ type: 'success_msg', msg: 'Undangan berhasil dikirim ke ' + activeWargaIds.length + ' warga!' });
  };

  const handleFinishDraw = () => {
    setDrawAnimationFinished(true);
  };

  const closeDrawView = () => {
    setShowDraw(false);
    setDrawSimulation(false);
    setSelectedWinner(null);
    setRedrawSkipIds([]);
    setDrawAnimationFinished(false);
  };

  const openDrawSimulation = (arisan) => {
    const participantCount = (arisan?.participants || []).filter(pt => pt.status === 'ACCEPTED').length;
    if (participantCount === 0) return alert('Belum ada peserta aktif untuk simulasi kocokan.');
    setActiveArisanId(arisan.id);
    setDrawSimulation(true);
    setSelectedWinner(null);
    setRedrawSkipIds([]);
    setDrawAnimationFinished(false);
    setShowDraw(true);
  };

  const getPaymentRows = (arisan) => {
    const fundId = getArisanFundId(arisan);
    const roundNo = getArisanRound(arisan);
    const accepted = (arisan.participants || []).filter(p => p.status === 'ACCEPTED');
    return accepted.map(p => {
      const requiredAmount = Number(arisan.nominal || 0) * getArisanParticipantSlots(p);
      // Hanya setoran (IURAN); pencairan ke pemenang di dompet yang sama bukan setoran.
      const paidTxns = (txns || []).filter(t =>
        t.jenis_txn === 'IURAN' &&
        t.dana === fundId &&
        t.warga_id === p.warga_id &&
        txnMonth(t) === paymentMonth &&
        (!t.arisan_id || t.arisan_id === arisan.id) &&
        (!t.round_no || Number(t.round_no) === roundNo)
      );
      const pendingReports = (transferReports || []).filter(r =>
        r.status === 'MENUNGGU_KONFIRMASI' &&
        r.warga_id === p.warga_id &&
        (r.items || []).some(it => reportItemMatchesArisan(r, it, arisan, paymentMonth))
      );
      const lastPaid = [...paidTxns].sort((a, b) => String(b.tanggal || b.tgl || '').localeCompare(String(a.tanggal || a.tgl || '')))[0];
      const warga = wargaList.find(w => w.id === p.warga_id);
      return {
        id: p.warga_id,
        nama: warga?.nama || 'Warga',
        hp: warga?.hp || '',
        slots: getArisanParticipantSlots(p),
        requiredAmount,
        paidCount: paidTxns.length,
        paidTotal: paidTxns.reduce((sum, item) => sum + (Number(item.jumlah) || 0), 0),
        paidDate: lastPaid?.tanggal || lastPaid?.tgl || '',
        pendingTotal: pendingReports.reduce((sum, report) => {
          const arisanItems = (report.items || []).filter(it =>
            reportItemMatchesArisan(report, it, arisan, paymentMonth)
          );
          return sum + arisanItems.reduce((inner, item) => inner + (Number(item.nominal) || 0), 0);
        }, 0),
      };
    }).map(row => {
      const covered = row.paidTotal + row.pendingTotal;
      return {
        ...row,
        status: row.paidTotal >= row.requiredAmount ? 'paid' : covered >= row.requiredAmount ? 'pending' : 'unpaid',
      };
    }).sort((a, b) => {
      const rank = { unpaid: 0, pending: 1, paid: 2 };
      return rank[a.status] - rank[b.status] || a.nama.localeCompare(b.nama);
    });
  };

  // â”€â”€ ADMIN VIEW â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  if (canManageArisan && !showDraw) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
            {activeArisanId && (
              <button className="btn-ghost" style={{ minHeight: 34, padding: '7px 12px', borderRadius: 10 }} onClick={() => setActiveArisanId(null)}>
                Kembali
              </button>
            )}
            <h2 style={{ fontSize: 20, fontWeight: 900 }}>{activeArisanId ? activeArisan?.nama || 'Detail Arisan' : 'Manajemen Arisan'}</h2>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <input
              type="month"
              value={paymentMonth}
              onChange={e => setPaymentMonth(e.target.value)}
              style={{ width: 140, padding: '10px 12px', borderRadius: 12, border: '1px solid #e2e8f0', fontSize: 12, fontWeight: 800 }}
              title="Bulan setoran arisan"
            />
            {!activeArisanId && <button className="btn-primary" onClick={() => setShowCreateModal(true)}>+ Grup Baru</button>}
          </div>
        </div>

        {(arisans || []).length === 0 ? (
          <div className="card" style={{ padding: '60px 24px', textAlign: 'center', background: '#fff', borderRadius: 24, border: '2px dashed #e2e8f0' }}>
            <h3 style={{ fontSize: 18, fontWeight: 900, color: '#0f172a', marginBottom: 12 }}>Belum Ada Grup Arisan</h3>
            <p style={{ fontSize: 14, color: '#64748b', lineHeight: 1.6, maxWidth: 320, margin: '0 auto 24px' }}>
              Mulai hidupkan suasana komunitas Anda! Buat grup arisan pertama dan ajak semua warga untuk ikut bergabung.
            </p>
            <button className="btn-primary" onClick={() => setShowCreateModal(true)} style={{ padding: '12px 32px', borderRadius: 100 }}>
              Buat Grup Pertama
            </button>
          </div>
        ) : !activeArisanId ? (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 12 }}>
            {(arisans || []).map(a => {
              const roundHistory = getRoundHistory(a);
              const acceptedParticipants = (a.participants || []).filter(p => p.status === 'ACCEPTED');
              const totalSlots = getArisanTotalSlots(a);
              const wonSlots = roundHistory.length;
              const paymentRows = getPaymentRows(a);
              const paidRows = paymentRows.filter(row => row.status === 'paid');
              const pendingRows = paymentRows.filter(row => row.status === 'pending');
              const unpaidRows = paymentRows.filter(row => row.status === 'unpaid');
              return (
                <button
                  key={a.id}
                  type="button"
                  className="card"
                  onClick={() => setActiveArisanId(a.id)}
                  style={{ padding: 16, textAlign: 'left', border: '1px solid #e2e8f0', cursor: 'pointer', background: '#fff' }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, alignItems: 'flex-start', marginBottom: 14 }}>
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontSize: 15, fontWeight: 900, color: '#0f172a', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{a.nama}</div>
                      <div style={{ fontSize: 12, color: '#16a34a', fontWeight: 800, marginTop: 3 }}>{fmt(a.nominal)} / bulan</div>
                    </div>
                    <span className={`pill pill-${a.status === 'ACTIVE' ? 'green' : 'gray'}`}>{a.status}</span>
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginBottom: 12 }}>
                    <div style={{ background: '#f8fafc', borderRadius: 10, padding: 10 }}>
                      <div style={{ fontSize: 10, color: '#94a3b8', fontWeight: 900 }}>PESERTA</div>
                      <div style={{ fontSize: 16, color: '#0f172a', fontWeight: 900 }}>{acceptedParticipants.length} / {totalSlots} slot</div>
                    </div>
                    <div style={{ background: '#f8fafc', borderRadius: 10, padding: 10 }}>
                      <div style={{ fontSize: 10, color: '#94a3b8', fontWeight: 900 }}>TOTAL POT</div>
                      <div style={{ fontSize: 16, color: '#16a34a', fontWeight: 900 }}>{fmt(totalSlots * a.nominal)}</div>
                    </div>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, alignItems: 'center', color: '#64748b', fontSize: 11, fontWeight: 800 }}>
                    <span>{paidRows.length} lunas - {pendingRows.length} menunggu - {unpaidRows.length} belum</span>
                    <span>{wonSlots}/{totalSlots} slot dapat</span>
                  </div>
                  <div style={{ marginTop: 12, paddingTop: 10, borderTop: '1px solid #f1f5f9', display: 'flex', justifyContent: 'flex-end' }}>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '7px 11px', borderRadius: 999, background: '#fff1f2', color: '#be123c', fontSize: 11, fontWeight: 900 }}>
                      Kelola Arisan <span aria-hidden="true">›</span>
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        ) : (
          (activeArisan ? [activeArisan] : []).map(a => {
            const fundId = getArisanFundId(a);
            const roundNo = getArisanRound(a);
            const roundHistory = getRoundHistory(a);
            const acceptedParticipants = a.participants.filter(p => p.status === 'ACCEPTED');
            const totalSlots = getArisanTotalSlots(a);
            const winnersPerDraw = getArisanWinnersPerDraw(a);
            const targetPot = getArisanTargetPot(a);
            const payoutDue = getArisanPayoutDue(a);
            const monthlyDrawHistory = getArisanMonthlyDrawHistory(a, paymentMonth, roundNo);
            const wonSlots = roundHistory.length;
            const arisanTxnCount = (txns || []).filter(t => t.arisan_id === a.id || t.dana === fundId || t.metadata?.arisan_id === a.id).length;
            const canDeleteGroup = a.status === 'RECRUITING' && acceptedParticipants.length === 0 && arisanTxnCount === 0;
            const arisanFund = getArisanFund(a);
            const arisanSaldo = Math.max(0, Number(arisanFund?.saldo || 0));
            const paymentRows = getPaymentRows(a);
            const paidRows = paymentRows.filter(row => row.status === 'paid');
            const pendingRows = paymentRows.filter(row => row.status === 'pending');
            const unpaidRows = paymentRows.filter(row => row.status === 'unpaid');
            const paidTotalThisMonth = paidRows.reduce((sum, row) => sum + row.paidTotal, 0);
            const unpaidTotalThisMonth = Math.max(0, targetPot - paidTotalThisMonth);
            const drawControl = (() => {
              const hasAccepted = totalSlots > 1;
              const candidates = getArisanDrawTickets(a, paymentMonth, roundNo);
              const drawCompleteThisMonth = monthlyDrawHistory.length >= winnersPerDraw;
              const nextWinnerOrder = monthlyDrawHistory.length + 1;
              const paidParticipantCount = paidRows.length;
              const unpaidParticipantCount = Math.max(0, acceptedParticipants.length - paidParticipantCount);
              const confirmDraw = () => {
                const warnings = [];
                if (unpaidParticipantCount > 0) {
                  warnings.push(`Masih ada ${unpaidParticipantCount} peserta belum setor untuk ${fmtMonth(paymentMonth)}.`);
                }
                const nextWinnerLabel = winnerOrderLabel(nextWinnerOrder, winnersPerDraw).toLowerCase();
                const info = [
                  `Target pot ${fmt(targetPot)}.`,
                  `Setoran masuk ${fmt(paidTotalThisMonth)}.`,
                  `Belum setor ${fmt(unpaidTotalThisMonth)}.`,
                  `Jatah per pemenang ${fmt(payoutDue)}.`,
                  winnersPerDraw > 1 ? `Pemenang ${nextWinnerOrder}/${winnersPerDraw}.` : 'Pemenang 1 orang.',
                ].join('\n');
                const message = warnings.length
                  ? `${info}\n\n${warnings.join('\n')}\n\nTetap lanjut kocok ${nextWinnerLabel}?`
                  : `${info}\n\nSetoran ${fmtMonth(paymentMonth)} sudah lengkap (${paidParticipantCount}/${acceptedParticipants.length}).\n\nLanjut kocok ${nextWinnerLabel}?`;
                if (!confirm(message)) return;
                setActiveArisanId(a.id);
                setDrawSimulation(false);
                setSelectedWinner(null);
                setRedrawSkipIds([]);
                setDrawAnimationFinished(false);
                setShowDraw(true);
              };

              if (!hasAccepted || a.status === 'CLOSED') return null;
              if (drawCompleteThisMonth) {
                return (
                  <div style={{ minHeight: 34, display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#f0fdf4', borderRadius: 10, color: '#15803d', fontSize: 11, fontWeight: 900 }}>
                    Kocokan {fmtMonth(paymentMonth)} selesai ({monthlyDrawHistory.length}/{winnersPerDraw} pemenang)
                  </div>
                );
              }
              if (candidates.length === 0) return null;

              return (
                <>
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, alignItems: 'center', padding: '2px 2px 0' }}>
                    <span style={{ fontSize: 10, color: '#64748b', fontWeight: 900 }}>Setoran masuk</span>
                    <span style={{ fontSize: 10, color: unpaidParticipantCount > 0 ? '#b45309' : '#16a34a', fontWeight: 900 }}>
                      {paidParticipantCount}/{acceptedParticipants.length}
                    </span>
                  </div>
                  {monthlyDrawHistory.length > 0 && (
                    <div style={{ minHeight: 30, display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#fffbeb', borderRadius: 10, color: '#b45309', fontSize: 10, fontWeight: 900 }}>
                      Sudah {monthlyDrawHistory.length}/{winnersPerDraw} pemenang bulan ini
                    </div>
                  )}
                  <button className="btn-primary btn-sm" style={{ ...arisanPrimaryActionStyle, minHeight: 48, touchAction: 'manipulation' }} onClick={confirmDraw}>Kocok {winnerOrderLabel(nextWinnerOrder, winnersPerDraw)}</button>
                </>
              );
            })();
            return (
            <div key={a.id} className="card" style={{ padding: '16px 18px', boxSizing: 'border-box' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 12 }}>
                <div>
                  <div style={{ fontSize: 16, fontWeight: 800 }}>{a.nama}</div>
                  <div style={{ fontSize: 13, color: '#16a34a', fontWeight: 700 }}>{fmt(a.nominal)} / bulan - <span style={{ color: '#e11d48' }}>Tgl {a.tgl_kocok || '?'}</span></div>
                </div>
                <span className={`pill pill-${a.status === 'ACTIVE' ? 'green' : 'gray'}`}>{a.status}</span>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginBottom: 12 }}>
                <div style={{ background: '#f8fafc', padding: '8px 12px', borderRadius: 10 }}>
                  <div style={{ fontSize: 10, color: '#94a3b8', fontWeight: 800 }}>PESERTA FIX</div>
                  <div style={{ fontSize: 14, fontWeight: 700 }}>{acceptedParticipants.length} Orang / {totalSlots} Slot</div>
                </div>
                <div style={{ background: '#f8fafc', padding: '8px 12px', borderRadius: 10 }}>
                  <div style={{ fontSize: 10, color: '#94a3b8', fontWeight: 800 }}>TOTAL POT</div>
                  <div style={{ fontSize: 14, fontWeight: 700, color: '#16a34a' }}>{fmt(targetPot)}</div>
                </div>
                <div style={{ background: '#f8fafc', padding: '8px 12px', borderRadius: 10 }}>
                  <div style={{ fontSize: 10, color: '#94a3b8', fontWeight: 800 }}>PEMENANG / BULAN</div>
                  <div style={{ fontSize: 14, fontWeight: 700 }}>{monthlyDrawHistory.length}/{winnersPerDraw} Orang</div>
                </div>
                <div style={{ background: '#f8fafc', padding: '8px 12px', borderRadius: 10 }}>
                  <div style={{ fontSize: 10, color: '#94a3b8', fontWeight: 800 }}>SALDO ARISAN</div>
                  <div style={{ fontSize: 14, fontWeight: 700, color: '#1d4ed8' }}>{fmt(arisanSaldo)}</div>
                </div>
                <div style={{ background: '#f8fafc', padding: '8px 12px', borderRadius: 10 }}>
                  <div style={{ fontSize: 10, color: '#94a3b8', fontWeight: 800 }}>JATAH / PEMENANG</div>
                  <div style={{ fontSize: 14, fontWeight: 700, color: '#be123c' }}>{fmt(payoutDue)}</div>
                </div>
                <div style={{ background: '#f8fafc', padding: '8px 12px', borderRadius: 10 }}>
                  <div style={{ fontSize: 10, color: '#94a3b8', fontWeight: 800 }}>SUDAH DAPAT</div>
                  <div style={{ fontSize: 14, fontWeight: 700 }}>{wonSlots} Slot</div>
                </div>
                <div style={{ background: '#f8fafc', padding: '8px 12px', borderRadius: 10 }}>
                  <div style={{ fontSize: 10, color: '#94a3b8', fontWeight: 800 }}>BELUM DAPAT</div>
                  <div style={{ fontSize: 14, fontWeight: 700 }}>{Math.max(0, totalSlots - wonSlots)} Slot</div>
                </div>
              </div>

              <div style={arisanToolbarStyle}>
                {a.status === 'RECRUITING' && (
                  <button className="btn-sm btn-success" style={{ ...arisanToolbarButtonStyle, flex: '1.4 1 130px', background: '#059669', color: '#fff' }} onClick={() => handleInviteAll(a.id)}>Undang Semua</button>
                )}
                <button className="btn-sm btn-ghost" style={arisanToolbarButtonStyle} onClick={() => { setActiveArisanId(a.id); setShowDraw(false); setModal({ type: 'arisan_participants', arisan: a }); }}>Peserta</button>
                <button className="btn-sm btn-ghost" style={arisanToolbarButtonStyle} onClick={() => { setNewGroup(a); setShowCreateModal(true); }}>Edit</button>
                <button
                  className="btn-sm btn-ghost"
                  style={{ ...arisanToolbarButtonStyle, color: arisanSaldo > 0 ? '#be123c' : '#94a3b8', background: arisanSaldo > 0 ? '#fff1f2' : '#f8fafc', border: '1px solid #fecdd3', cursor: arisanSaldo > 0 ? 'pointer' : 'not-allowed' }}
                  disabled={arisanSaldo <= 0}
                  onClick={() => setPayoutArisan(a)}
                >
                  Cairkan
                </button>
                {isAdmin && canDeleteGroup && (
                  <button className="btn-sm btn-ghost" style={{ ...arisanToolbarButtonStyle, flex: '0 1 110px', color: '#ef4444', background: '#fff7f7', border: '1px solid #fecdd3' }} onClick={() => { if(confirm('Hapus grup ini?')) deleteArisan(a.id); }}>Hapus Grup</button>
                )}
              </div>

              <div style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: 12, overflow: 'hidden', marginBottom: 12 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, alignItems: 'center', padding: '10px 16px 10px 12px', background: '#f8fafc', borderBottom: '1px solid #e2e8f0' }}>
                  <div>
                    <div style={{ fontSize: 11, fontWeight: 900, color: '#64748b', textTransform: 'uppercase' }}>Status Setoran {fmtMonth(paymentMonth)}</div>
                    <div style={{ fontSize: 11, color: '#94a3b8', marginTop: 2 }}>
                      {paidRows.length} lunas - {pendingRows.length} menunggu - {unpaidRows.length} belum bayar
                    </div>
                  </div>
                  <div style={{ fontSize: 12, fontWeight: 900, color: '#16a34a' }}>{fmt(paidRows.reduce((sum, row) => sum + row.paidTotal, 0))}</div>
                </div>
                <div style={{ maxHeight: 300, overflowY: 'auto', scrollbarGutter: 'stable', paddingRight: 4 }}>
                  {paymentRows.length === 0 ? (
                    <div style={{ padding: 14, fontSize: 12, color: '#94a3b8', textAlign: 'center' }}>Belum ada peserta fix.</div>
                  ) : paymentRows.map(row => {
                    const participant = acceptedParticipants.find(pt => pt.warga_id === row.id);
                    const slots = getArisanParticipantSlots(participant);
                    const winCount = getArisanWinCount(a, row.id, roundNo);
                    const hasWonThisRound = winCount > 0;
                    const meta = row.status === 'paid'
                      ? `${fmt(row.paidTotal || a.nominal)}${row.paidDate ? ' - ' + fmtDate(row.paidDate) : ''}`
                      : row.status === 'pending'
                        ? `${fmt(row.pendingTotal || row.requiredAmount)} - menunggu approval`
                        : `${fmt(row.requiredAmount)} wajib setor`;
                    return (
                      <div key={row.id} style={{ display: 'grid', gridTemplateColumns: '1fr auto', gap: 12, alignItems: 'center', padding: '10px 12px', borderBottom: '1px solid #f1f5f9', background: hasWonThisRound ? '#f8fafc' : '#fff' }}>
                        <div style={{ minWidth: 0 }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 0 }}>
                            <div style={{ fontSize: 12, fontWeight: 900, color: hasWonThisRound ? '#64748b' : '#0f172a', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{row.nama}</div>
                            {slots > 1 && (
                              <span style={{ flexShrink: 0, fontSize: 9, fontWeight: 900, color: '#be123c', background: '#fff1f2', border: '1px solid #fecdd3', borderRadius: 999, padding: '2px 7px' }}>{slots} slot</span>
                            )}
                            {hasWonThisRound && (
                              <span style={{ flexShrink: 0, fontSize: 9, fontWeight: 900, color: '#2563eb', background: '#eff6ff', border: '1px solid #bfdbfe', borderRadius: 999, padding: '2px 7px' }}>{winCount}/{slots} dapat</span>
                            )}
                          </div>
                          <div style={{ fontSize: 10, color: '#64748b', marginTop: 2 }}>{meta}</div>
                        </div>
                        <span className={`pill pill-${row.status === 'paid' ? 'green' : row.status === 'pending' ? 'yellow' : 'gray'}`}>
                          {row.status === 'paid' ? 'Sudah Bayar' : row.status === 'pending' ? 'Menunggu' : 'Belum'}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>

              {(acceptedParticipants.length > 0 || drawControl || a.status === 'CLOSED') && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {drawControl}
                  {acceptedParticipants.length > 0 && (
                    <button
                      className="btn-sm btn-ghost"
                      style={{ ...arisanPrimaryActionStyle, minHeight: 48, background: '#fff', color: '#1d4ed8', border: '1px solid #bfdbfe', touchAction: 'manipulation' }}
                      onClick={() => openDrawSimulation(a)}
                    >
                      Coba Animasi Kocokan
                    </button>
                  )}
                  {a.status === 'CLOSED' && (
                    <button className="btn-sm btn-success" style={arisanPrimaryActionStyle} onClick={() => setModal({ type: 'arisan_round_confirm', arisanId: a.id })}>Mulai Putaran Baru</button>
                  )}
                </div>
              )}
              
              {roundHistory.length > 0 && (
                <div style={{ marginTop: 12, borderTop: '1px solid #f1f5f9', paddingTop: 10 }}>
                  <div style={{ fontSize: 11, fontWeight: 800, color: '#64748b', marginBottom: 4 }}>PEMENANG TERAKHIR:</div>
                  <div style={{ fontSize: 13, fontWeight: 600 }}>{wargaList.find(w => w.id === a.history[a.history.length-1].winner_id)?.nama} ({fmtDate(a.history[a.history.length-1].date)})</div>
                </div>
              )}
            </div>
          );
        })
        )}
        {showCreateModal && (
          <CreateModal 
            newGroup={newGroup} 
            setNewGroup={setNewGroup} 
            handleCreateSubmit={handleCreateSubmit} 
            setShowCreateModal={setShowCreateModal} 
          />
        )}
        {payoutArisan && (
          <PayoutModal
            arisan={payoutArisan}
            fund={getArisanFund(payoutArisan)}
            wargaList={wargaList}
            txns={txns}
            onSubmit={data => submitArisanPayout(payoutArisan, data)}
            onClose={() => setPayoutArisan(null)}
          />
        )}
      </div>
    );
  }

  // â”€â”€ DRAWING VIEW (ADMIN) â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  if (canManageArisan && showDraw && activeArisan) {
    const roundNo = getArisanRound(activeArisan);
    const winnersPerDraw = getArisanWinnersPerDraw(activeArisan);
    const monthlyDrawHistory = getArisanMonthlyDrawHistory(activeArisan, paymentMonth, roundNo);
    const nextWinnerOrder = monthlyDrawHistory.length + 1;
    const acceptedParticipants = (activeArisan.participants || []).filter(pt => pt.status === 'ACCEPTED');
    const eligibleCandidateRows = getArisanDrawTickets(activeArisan, paymentMonth, roundNo, redrawSkipIds)
      .map(ticket => ({
        ...ticket,
        nama: wargaList.find(w => w.id === ticket.warga_id)?.nama || 'Warga',
      }));
    const simulationCandidateRows = (activeArisan.participants || [])
      .filter(pt => pt.status === 'ACCEPTED')
      .flatMap(pt => getArisanParticipantSlotTickets(pt, 0, roundNo))
      .map(ticket => ({
        ...ticket,
        nama: wargaList.find(w => w.id === ticket.warga_id)?.nama || 'Warga',
      }));
    const candidateRows = drawSimulation ? simulationCandidateRows : eligibleCandidateRows;
    const candidateParticipantCount = new Set(candidateRows.map(ticket => ticket.warga_id)).size;
    const bottleParticipants = candidateRows.map(ticket => ({
      id: ticket.ticket_id,
      name: ticket.nama,
      slotNo: ticket.slot_no,
      totalSlots: ticket.total_slots,
    }));
    const selectedWinnerTicketId = selectedWinner?.winner?.ticket_id;
    if (selectedWinnerTicketId && !bottleParticipants.some(ticket => ticket.id === selectedWinnerTicketId)) {
      bottleParticipants.unshift({
        id: selectedWinnerTicketId,
        name: selectedWinner.winName || 'Warga',
        slotNo: selectedWinner.winner?.slot_no,
        totalSlots: selectedWinner.winner?.total_slots,
      });
    }
    const canDrawNext = monthlyDrawHistory.length < winnersPerDraw && candidateRows.length > 0;
    const eventComplete = monthlyDrawHistory.length >= winnersPerDraw;

    const triggerDraw = () => {
      if (candidateRows.length === 0) {
        alert('Tidak ada kandidat pemenang yang tersedia.');
        return;
      }
      const winner = pickRandomItem(candidateRows);
      setDrawAnimationFinished(false);
      setDrawAttempt(attempt => attempt + 1);
      setSelectedWinner({
        winner,
        winName: winner.nama,
        winner_order: nextWinnerOrder,
        winners_per_draw: winnersPerDraw,
        payout_due: getArisanPayoutDue(activeArisan),
        month: paymentMonth,
        is_draft: true,
        is_simulation: drawSimulation,
      });
    };

    const confirmWinner = () => {
      if (drawSimulation) return;
      if (!selectedWinner?.winner?.warga_id) return;
      const result = drawWinner(activeArisanId, {
        month: paymentMonth,
        winner_id: selectedWinner.winner.warga_id,
        winner_slot_no: selectedWinner.winner.slot_no,
        winner_ticket_id: selectedWinner.winner.ticket_id,
      });
      if (!result) {
        alert('Pemenang tidak bisa disimpan. Data mungkin sudah berubah, silakan kocok ulang.');
        setSelectedWinner(null);
        return;
      }
      const winName = wargaList.find(w => w.id === result.winner.warga_id)?.nama || selectedWinner.winName || 'Warga';
      setSelectedWinner({ ...result, winName, is_draft: false });
    };

    const redrawWinner = () => {
      if (selectedWinner?.winner?.warga_id) setRedrawSkipIds(prev => [...new Set([...prev, selectedWinner.winner.warga_id])]);
      setSelectedWinner(null);
      setDrawAnimationFinished(false);
    };

    const repeatSimulation = () => {
      setSelectedWinner(null);
      setDrawAnimationFinished(false);
      setTimeout(triggerDraw, 0);
    };

    return (
      <div style={{ display: 'flex', flexDirection: 'column', minHeight: '80vh' }}>
        <div style={{ padding: '10px 16px' }}>
          <button className="btn-ghost" onClick={closeDrawView}>Kembali</button>
        </div>
        
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center', paddingBottom: 60 }}>
          <h2 style={{ textAlign: 'center', fontWeight: 900, fontSize: 22, color: '#1e3a8a', marginBottom: 8 }}>Kocokan {activeArisan.nama}</h2>
          {drawSimulation && (
            <div style={{ alignSelf: 'center', marginBottom: 8, padding: '6px 10px', borderRadius: 8, background: '#fffbeb', border: '1px solid #fde68a', color: '#92400e', fontSize: 10, fontWeight: 900 }}>
              MODE SIMULASI - HASIL TIDAK DISIMPAN
            </div>
          )}
          <div style={{ textAlign: 'center', fontSize: 12, color: '#64748b', fontWeight: 800, marginBottom: 12 }}>
            {drawSimulation
              ? `${acceptedParticipants.length} peserta • ${candidateRows.length} tiket aktif`
              : `${fmtMonth(paymentMonth)} • ${Math.min(monthlyDrawHistory.length + (selectedWinner ? 0 : 1), winnersPerDraw)}/${winnersPerDraw} pemenang`}
          </div>
          
          <ArisanBottle 
            key={`draw-${activeArisanId}-${paymentMonth}-${drawAttempt}`}
            participants={bottleParticipants}
            targetWinnerId={selectedWinnerTicketId}
            onFinish={handleFinishDraw} 
          />
          
          {!selectedWinner && (
            <div style={{ padding: '0 24px', marginTop: 8, position: 'relative', zIndex: 2 }}>
               <button className="btn-primary btn-block" onClick={triggerDraw} style={{ minHeight: 52, padding: '14px 16px', borderRadius: 100, fontSize: 16, fontWeight: 800, background: 'linear-gradient(to right, #2563eb, #1e40af)', boxShadow: '0 10px 20px rgba(37,99,235,0.2)', touchAction: 'manipulation' }}>
                 {drawSimulation ? 'Putar Botol Simulasi' : `Putar Botol ${winnerOrderLabel(nextWinnerOrder, winnersPerDraw)}`}
               </button>
               <p style={{ textAlign: 'center', fontSize: 12, color: '#64748b', marginTop: 16 }}>
                 {drawSimulation
                   ? `Simulasi memakai ${candidateRows.length} tiket milik ${acceptedParticipants.length} peserta dan tidak mengubah data arisan.`
                   : `Sistem mengacak ${candidateRows.length} tiket milik ${candidateParticipantCount} peserta yang masih berhak pada episode ini.`}
               </p>
            </div>
          )}

          {selectedWinner && (
            <div style={{ textAlign: 'center', marginTop: 20, display: 'grid', gap: 10, padding: '0 24px' }}>
               <div style={{ fontSize: 13, color: '#0f172a', fontWeight: 900 }}>
                 {!drawAnimationFinished
                   ? 'Animasi kocokan sedang berjalan...'
                   : drawSimulation
                     ? `Hasil simulasi: ${selectedWinner.winName}. Hasil ini tidak disimpan.`
                     : selectedWinner.is_draft
                   ? `Apakah ${winnerOrderLabel(selectedWinner.winner_order, winnersPerDraw).toLowerCase()} sah menerima hasil kocokan?`
                   : `${winnerOrderLabel(selectedWinner.winner_order, winnersPerDraw)} tersimpan. Jatah maksimal ${fmt(selectedWinner.payout_due || selectedWinner.amount || 0)}.`}
               </div>
               {!drawAnimationFinished ? null : drawSimulation ? (
                 <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                   <button className="btn-primary" onClick={repeatSimulation} style={{ minHeight: 46, background: '#2563eb', touchAction: 'manipulation' }}>Putar Lagi</button>
                   <button className="btn-ghost" onClick={closeDrawView} style={{ minHeight: 46, touchAction: 'manipulation' }}>Tutup Simulasi</button>
                 </div>
               ) : selectedWinner.is_draft ? (
                 <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                   <button className="btn-ghost" onClick={redrawWinner}>Tidak Hadir, Kocok Ulang</button>
                   <button className="btn-primary" onClick={confirmWinner} style={{ background: '#059669' }}>Sah, Simpan Pemenang</button>
                 </div>
               ) : (
                 <>
                   {canDrawNext && !eventComplete && (
                     <button
                       className="btn-primary btn-block"
                       onClick={() => { setSelectedWinner(null); setTimeout(triggerDraw, 0); }}
                       style={{ padding: '14px 0', borderRadius: 100, fontSize: 14, fontWeight: 900, background: '#059669' }}
                     >
                       Kocok {winnerOrderLabel(monthlyDrawHistory.length + 1, winnersPerDraw)}
                     </button>
                   )}
                   <button className="btn-ghost" onClick={closeDrawView}>
                     {eventComplete ? 'Selesai Kocokan' : 'Tutup Halaman Kocokan'}
                   </button>
                 </>
               )}
            </div>
          )}
        </div>
      </div>
    );
  }

  // â”€â”€ WARGA VIEW â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      <div style={{ background: '#fef2f2', padding: 8, fontSize: 10, textAlign: 'center', color: '#e11d48', fontWeight: 900, borderRadius: 8 }}>
        SISTEM ARISAN AKTIF
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        {activeMyArisan && (
          <button className="btn-ghost" style={{ minHeight: 34, padding: '7px 12px', borderRadius: 10 }} onClick={() => setActiveArisanId(null)}>
            Kembali
          </button>
        )}
        <h2 style={{ fontSize: 20, fontWeight: 900 }}>{activeMyArisan ? activeMyArisan.nama : 'Arisan Saya'}</h2>
      </div>
      
      {/* Undangan */}
      {myInvites.length > 0 && (
        <div className="card" style={{ background: 'linear-gradient(135deg, #fffbeb 0%, #fef3c7 100%)', border: '1px solid #fde68a' }}>
          <div style={{ fontSize: 11, fontWeight: 800, color: '#92400e', textTransform: 'uppercase', marginBottom: 8 }}>Undangan Baru ({myInvites.length})</div>
          {myInvites.map(a => (
            <div key={a.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '10px 0', borderBottom: '1px solid rgba(251,191,36,0.2)' }}>
              <div>
                <div style={{ fontSize: 14, fontWeight: 700 }}>{a.nama}</div>
                <div style={{ fontSize: 12, color: '#b45309' }}>{fmt(a.nominal)} / bulan</div>
              </div>
              <div style={{ display: 'flex', gap: 6 }}>
                <button className="btn-sm btn-success" onClick={() => respondToArisan(a.id, user?.id || user?.warga_id, 'ACCEPTED')}>Terima</button>
                <button className="btn-sm" style={{ background: '#fef2f2', color: '#b91c1c' }} onClick={() => respondToArisan(a.id, user?.id || user?.warga_id, 'REJECTED')}>Tolak</button>
              </div>
            </div>
          ))}
          <div style={{ fontSize: 10, color: '#b45309', marginTop: 8, fontStyle: 'italic' }}>* Undangan berlaku selama 3 hari.</div>
        </div>
      )}

      {joinedArisans.length === 0 && myInvites.length === 0 ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          {/* Hero Section */}
          <div className="card" style={{ padding: '60px 24px', textAlign: 'center', background: 'linear-gradient(135deg, #fff 0%, #fff1f2 100%)', position: 'relative', overflow: 'hidden' }}>
            <h2 style={{ fontSize: 24, fontWeight: 900, color: '#9f1239', marginBottom: 12 }}>Serunya Arisan Online</h2>
            <p style={{ fontSize: 14, color: '#64748b', lineHeight: 1.6, maxWidth: 320, margin: '0 auto 30px' }}>
              Rasakan sensasi kocok arisan digital yang seru dan transparan langsung dari genggaman Anda. Gabung sekarang dan jadilah pemenang berikutnya!
            </p>
            <div style={{ background: '#fff', padding: '12px 20px', borderRadius: 100, display: 'inline-flex', alignItems: 'center', gap: 8, border: '1px solid #fecdd3', color: '#e11d48', fontSize: 13, fontWeight: 700 }}>
              Hubungi Admin untuk Bergabung
            </div>
          </div>

          {/* Value Propositions */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: 16 }}>
            {[
              { icon: '1', title: 'Kocokan Botol Interaktif', desc: 'Saksikan botol berputar secara digital yang adil dan tidak bisa dimanipulasi.' },
              { icon: '2', title: 'Notifikasi Pemenang', desc: 'Pemenang akan diumumkan secara otomatis ke seluruh grup arisan.' },
              { icon: '3', title: 'Setoran Transparan', desc: 'Pantau siapa saja yang sudah setor dan siapa yang belum secara real-time.' },
              { icon: '4', title: 'Eratkan Silaturahmi', desc: 'Tetap terhubung dengan tetangga melalui kegiatan arisan yang menyenangkan.' }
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
        </div>
      ) : !activeMyArisan ? (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 12 }}>
          {joinedArisans.map(a => {
            const myParticipant = a.participants.find(p => p.warga_id === (user?.id || user?.warga_id));
            const myStatus = myParticipant?.status;
            const roundHistory = getRoundHistory(a);
            const acceptedParticipants = (a.participants || []).filter(p => p.status === 'ACCEPTED');
            const totalSlots = getArisanTotalSlots(a);
            const wins = roundHistory.filter(h => h.winner_id === (user?.id || user?.warga_id));
            const mySlots = getArisanParticipantSlots(myParticipant);
            return (
              <button
                key={a.id}
                type="button"
                className="card"
                onClick={() => setActiveArisanId(a.id)}
                style={{ padding: 16, textAlign: 'left', border: '1px solid #dbeafe', cursor: 'pointer', background: '#fff', boxShadow: '0 12px 24px rgba(15,23,42,0.06)' }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, alignItems: 'flex-start', marginBottom: 12 }}>
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontSize: 15, fontWeight: 900, color: '#0f172a', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{a.nama}</div>
                    <div style={{ fontSize: 12, color: '#16a34a', fontWeight: 800, marginTop: 3 }}>{fmt(a.nominal)} / bulan</div>
                    <div style={{ fontSize: 11, color: '#64748b', marginTop: 3 }}>Kocok tanggal {a.tgl_kocok || '?'}</div>
                  </div>
                  <span className={`pill pill-${myStatus === 'ACCEPTED' ? 'blue' : 'gray'}`}>{myStatus}</span>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                  <div style={{ background: '#f8fafc', borderRadius: 10, padding: 10 }}>
                    <div style={{ fontSize: 10, color: '#94a3b8', fontWeight: 900 }}>PESERTA</div>
                    <div style={{ fontSize: 15, color: '#0f172a', fontWeight: 900 }}>{acceptedParticipants.length} / {totalSlots} slot</div>
                  </div>
                  <div style={{ background: '#f8fafc', borderRadius: 10, padding: 10 }}>
                    <div style={{ fontSize: 10, color: '#94a3b8', fontWeight: 900 }}>SLOT SAYA</div>
                    <div style={{ fontSize: 15, color: '#16a34a', fontWeight: 900 }}>{mySlots}</div>
                  </div>
                  <div style={{ background: '#f8fafc', borderRadius: 10, padding: 10 }}>
                    <div style={{ fontSize: 10, color: '#94a3b8', fontWeight: 900 }}>SAYA DAPAT</div>
                    <div style={{ fontSize: 15, color: '#0f172a', fontWeight: 900 }}>{wins.length}/{mySlots}</div>
                  </div>
                  <div style={{ background: '#f8fafc', borderRadius: 10, padding: 10 }}>
                    <div style={{ fontSize: 10, color: '#94a3b8', fontWeight: 900 }}>SISA SLOT</div>
                    <div style={{ fontSize: 15, color: '#0f172a', fontWeight: 900 }}>{Math.max(0, mySlots - wins.length)}</div>
                  </div>
                </div>
                <div style={{ marginTop: 12, minHeight: 36, borderRadius: 10, background: '#eff6ff', color: '#2563eb', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 12, fontWeight: 900 }}>
                  Lihat Detail
                </div>
              </button>
            );
          })}
        </div>
      ) : (
        [activeMyArisan].map(a => {
          const myParticipant = a.participants.find(p => p.warga_id === (user?.id || user?.warga_id));
          const myStatus = myParticipant?.status;
          const roundNo = getArisanRound(a);
          const roundHistory = getRoundHistory(a);
          const wins = roundHistory.filter(h => h.winner_id === (user?.id || user?.warga_id));
          const mySlots = getArisanParticipantSlots(myParticipant);
          const totalSlots = getArisanTotalSlots(a);
          const nominalPerSlot = Number(a.nominal || 0);
          const setoranSayaBulanan = nominalPerSlot * mySlots;
          const roundDrawGroups = roundHistory.reduce((acc, item) => {
            const key = item.event_id || getArisanHistoryMonth(item) || item.period_no || item.id;
            if (!acc[key]) acc[key] = [];
            acc[key].push(item);
            return acc;
          }, {});
          const totalKocokanAktif = Object.keys(roundDrawGroups).length;
          const latestHistoryItem = roundHistory[roundHistory.length - 1];
          const latestHistoryMonth = getArisanHistoryMonth(latestHistoryItem);
          const latestDrawGroup = latestHistoryItem
            ? (latestHistoryItem.event_id
                ? roundHistory.filter(item => item.event_id === latestHistoryItem.event_id)
                : roundHistory.filter(item => getArisanHistoryMonth(item) === latestHistoryMonth))
            : [];
          const drawTitle = (item) => item
            ? (getArisanHistoryMonth(item) ? fmtMonth(getArisanHistoryMonth(item)) : `Periode ${item.period_no || '-'}`)
            : '';
          // Semua kocokan putaran ini, dikelompokkan per kocokan, terbaru di atas.
          const drawGroupsList = roundHistory.reduce((acc, item) => {
            const key = item.event_id || getArisanHistoryMonth(item) || item.period_no || item.id;
            const found = acc.find(g => g.key === key);
            if (found) found.items.push(item); else acc.push({ key, items: [item] });
            return acc;
          }, []).reverse();
          const shownDrawGroups = latestDrawGroup.length === 0
            ? []
            : (riwayatLengkap ? drawGroupsList : [{ key: 'latest', items: latestDrawGroup }]);
          const acceptedParticipants = (a.participants || [])
            .filter(p => p.status === 'ACCEPTED')
            .map(p => ({ ...p, warga: wargaList.find(w => w.id === p.warga_id), winCount: getArisanWinCount(a, p.warga_id, roundNo) }))
            .sort((x, y) => (x.warga?.nama || '').localeCompare(y.warga?.nama || '', 'id-ID'));
          
          return (
            <div key={a.id} className="card" style={{ padding: '16px 20px 24px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                <div>
                  <div style={{ fontSize: 15, fontWeight: 800 }}>{a.nama.toUpperCase()}</div>
                  <div style={{ fontSize: 12, color: '#e11d48', fontWeight: 700 }}>Jadwal: Setiap Tanggal {a.tgl_kocok || '?'}</div>
                  <div style={{ fontSize: 11, color: '#64748b' }}>Status: {a.status}</div>
                </div>
                <span className={`pill pill-${myStatus === 'ACCEPTED' ? 'blue' : 'gray'}`}>{myStatus}</span>
              </div>

              {store.settings?.show_legacy_arisan_status === true && (
              <>
              {/* Status Setoran Pending */}
              {(() => {
                const pending = (transferReports || []).filter(r =>
                  r.warga_id === realWargaId &&
                  r.status === 'MENUNGGU_KONFIRMASI' &&
                  (r.items || []).some(it => it.jenis === 'arisan' && it.meta?.arisan_id === a.id)
                );
                const paidTxns = (txns || []).filter(t =>
                  t.dana === `FUND-${a.id}` &&
                  t.warga_id === realWargaId
                );
                if (pending.length > 0) return (
                  <div style={{ background: '#fffbeb', border: '1px solid #fde68a', borderRadius: 10, padding: '10px 12px', marginBottom: 12, display: 'flex', alignItems: 'center', gap: 10 }}>
                    <div>
                      <div style={{ fontSize: 12, fontWeight: 800, color: '#92400e' }}>Menunggu Konfirmasi Admin</div>
                      <div style={{ fontSize: 11, color: '#b45309' }}>Bukti transfer Anda sedang diverifikasi - {fmt(pending[0].total)}</div>
                    </div>
                  </div>
                );
                if (paidTxns.length > 0) return (
                  <div style={{ background: '#f0fdf4', border: '1px solid #bbf7d0', borderRadius: 10, padding: '10px 12px', marginBottom: 12, display: 'flex', alignItems: 'center', gap: 10 }}>
                    <div>
                      <div style={{ fontSize: 12, fontWeight: 800, color: '#166534' }}>Setoran Tercatat</div>
                      <div style={{ fontSize: 11, color: '#15803d' }}>Pembayaran arisan sudah tercatat di transaksi</div>
                    </div>
                  </div>
                );
                return null;
              })()}

              </>
              )}

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                <div style={{ background: '#f8fafc', padding: 10, borderRadius: 10 }}>
                  <div style={{ fontSize: 10, color: '#94a3b8', fontWeight: 800 }}>NOMINAL</div>
                  <div style={{ fontSize: 14, fontWeight: 700 }}>{fmt(nominalPerSlot)}</div>
                  <div style={{ fontSize: 10, color: '#64748b', fontWeight: 700, marginTop: 2 }}>/ slot</div>
                </div>
                <div style={{ background: '#f8fafc', padding: 10, borderRadius: 10 }}>
                  <div style={{ fontSize: 10, color: '#94a3b8', fontWeight: 800 }}>TOTAL KOCOKAN</div>
                  <div style={{ fontSize: 14, fontWeight: 700 }}>{totalKocokanAktif} x</div>
                  <div style={{ fontSize: 10, color: '#64748b', fontWeight: 700, marginTop: 2 }}>putaran aktif</div>
                </div>
                <div style={{ background: '#f8fafc', padding: 10, borderRadius: 10 }}>
                  <div style={{ fontSize: 10, color: '#94a3b8', fontWeight: 800 }}>SETORAN SAYA</div>
                  <div style={{ fontSize: 14, fontWeight: 700, color: '#2563eb' }}>
                    {fmt(setoranSayaBulanan)}
                  </div>
                  <div style={{ fontSize: 10, color: '#64748b', fontWeight: 700, marginTop: 2 }}>{mySlots} slot / bulan</div>
                </div>
                <div style={{ background: '#f8fafc', padding: 10, borderRadius: 10 }}>
                  <div style={{ fontSize: 10, color: '#94a3b8', fontWeight: 800 }}>SAYA DAPAT</div>
                  <div style={{ fontSize: 14, fontWeight: 700, color: '#16a34a' }}>{wins.length}/{mySlots}</div>
                </div>
                <div style={{ background: '#f8fafc', padding: 10, borderRadius: 10 }}>
                  <div style={{ fontSize: 10, color: '#94a3b8', fontWeight: 800 }}>PESERTA</div>
                  <div style={{ fontSize: 14, fontWeight: 700 }}>{a.participants.filter(p => p.status === 'ACCEPTED').length} orang / {totalSlots} slot</div>
                </div>
                <div style={{ background: '#f8fafc', padding: 10, borderRadius: 10 }}>
                  <div style={{ fontSize: 10, color: '#94a3b8', fontWeight: 800 }}>TOTAL POT</div>
                  <div style={{ fontSize: 14, fontWeight: 700, color: '#16a34a' }}>
                    {fmt(totalSlots * Number(a.nominal || 0))}
                  </div>
                </div>
              </div>

              <div style={{ marginTop: 12, border: '1px solid #e2e8f0', borderRadius: 12, overflow: 'hidden' }}>
                <div style={{ padding: '10px 12px', background: '#f8fafc', fontSize: 11, fontWeight: 900, color: '#64748b', textTransform: 'uppercase' }}>Daftar Peserta Putaran {roundNo}</div>
                <div style={{ maxHeight: 260, overflowY: 'auto' }}>
                  {acceptedParticipants.length === 0 ? (
                    <div style={{ padding: 12, fontSize: 12, color: '#94a3b8', textAlign: 'center' }}>Belum ada peserta fix.</div>
                  ) : acceptedParticipants.map(p => (
                    <div key={p.warga_id} style={{ display: 'grid', gridTemplateColumns: '1fr auto', gap: 10, alignItems: 'center', padding: '10px 12px', borderTop: '1px solid #f1f5f9' }}>
                      <div style={{ minWidth: 0 }}>
                        <div style={{ fontSize: 12, fontWeight: 900, color: '#0f172a', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{p.warga?.nama || 'Warga'}</div>
                        <div style={{ fontSize: 10, color: '#64748b', marginTop: 2 }}>
                          {p.winCount > 0 ? `Sudah dapat ${p.winCount}/${getArisanParticipantSlots(p)}` : 'Belum dapat'}
                        </div>
                      </div>
                      <span className={`pill pill-${p.winCount >= getArisanParticipantSlots(p) ? 'green' : p.winCount > 0 ? 'blue' : 'gray'}`}>
                        {p.winCount > 0 ? `${p.winCount}/${getArisanParticipantSlots(p)}` : 'Belum'}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {store.settings?.show_legacy_arisan_status === true && (
              <div style={{ marginTop: 8, fontSize: 11, color: '#64748b', display: 'flex', alignItems: 'center', gap: 5 }}>
                <span>Setoran Terakhir: </span>
                <span style={{ fontWeight: 700, color: '#0f172a' }}>
                  {(() => {
                    const myTxns = (txns || []).filter(t => t.dana === `FUND-${a.id}` && t.warga_id === (user?.id || user?.warga_id));
                    if (myTxns.length === 0) return 'Belum pernah setor';
                    const last = [...myTxns].sort((x, y) => (y.tanggal || y.tgl || '').localeCompare(x.tanggal || x.tgl || ''))[0];
                    return last ? fmtDate(last.tanggal || last.tgl) : 'Belum pernah setor';
                  })()}
                </span>
              </div>
              )}

              <div style={{ marginTop: 12, display: 'flex', gap: 8 }}>
                <button 
                  className="btn-primary" 
                  style={{ flex: 1, padding: '10px 0', fontSize: 13, fontWeight: 800, background: 'linear-gradient(to right, #16a34a, #15803d)' }}
                  onClick={() => navigate('/iuran')}
                >
                  Bayar di Iuran
                </button>
              </div>

              <div style={{ marginTop: 12, borderTop: '1px solid #f1f5f9', paddingTop: 12, paddingBottom: 8 }}>
                <div style={{ fontSize: 11, fontWeight: 800, color: '#64748b', marginBottom: 4 }}>{riwayatLengkap ? 'RIWAYAT PEMENANG PUTARAN INI:' : 'RIWAYAT TERAKHIR:'}</div>
                {latestDrawGroup.length === 0 ? <div style={{ fontSize: 12, color: '#94a3b8' }}>Belum ada kocokan.</div> : (
                  <div style={{ fontSize: 12, color: '#0f172a', display: 'flex', flexDirection: 'column', gap: 12 }}>
                    {shownDrawGroups.map((group, gi) => (
                      <div key={group.key} style={gi > 0 ? { borderTop: '1px dashed #e2e8f0', paddingTop: 10 } : undefined}>
                        <div style={{ fontWeight: 900, marginBottom: 5 }}>{drawTitle(group.items[0])}</div>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                          {[...group.items]
                            .sort((x, y) => Number(x.winner_order || x.period_no || 0) - Number(y.winner_order || y.period_no || 0))
                            .map((item, idx) => (
                              <div key={item.id || `${item.winner_id}-${idx}`} style={{ display: 'flex', alignItems: 'center', gap: 8, lineHeight: 1.35 }}>
                                <span style={{ width: 20, height: 20, borderRadius: 999, background: '#eff6ff', color: '#2563eb', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontSize: 10, fontWeight: 900, flexShrink: 0 }}>
                                  {idx + 1}
                                </span>
                                <b>{wargaList.find(w => w.id === item.winner_id)?.nama || 'Pemenang'}</b>
                              </div>
                            ))}
                        </div>
                      </div>
                    ))}
                    {drawGroupsList.length > 1 && (
                      <button
                        type="button"
                        onClick={() => setRiwayatLengkap(v => !v)}
                        style={{ alignSelf: 'flex-start', background: '#eff6ff', color: '#2563eb', border: 'none', borderRadius: 999, padding: '6px 12px', fontSize: 12, fontWeight: 800, cursor: 'pointer' }}
                      >
                        {riwayatLengkap ? 'Sembunyikan riwayat' : `Lihat bulan sebelumnya (${drawGroupsList.length - 1})`}
                      </button>
                    )}
                  </div>
                )}
              </div>
            </div>
          );
        })
      )}

      {/* Modal Buat Grup Baru (Warga) */}
      {showCreateModal && (
        <CreateModal 
          newGroup={newGroup} 
          setNewGroup={setNewGroup} 
          handleCreateSubmit={handleCreateSubmit} 
          setShowCreateModal={setShowCreateModal} 
        />
      )}
    </div>
  );
}


