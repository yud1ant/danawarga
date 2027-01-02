import { PESAN_METODE, isKasTunaiAktif, lihatKas, metodeAwal, metodeSah } from '../lib/kasTunai';
import { PerluKas } from './StatusKas';
import { simpanTempatUang } from '../lib/tempatUangAwal';
import { wajibTransferPinjaman } from '../lib/batasCashPinjaman';
import PilihCaraCair from './kas/PilihCaraCair';
import { STATUS_PESERTA } from '../lib/arisanView';
import { isIuranAktif } from '../lib/fiturKomunitas';
import { useEffect, useMemo, useState } from 'react';
import useAppStore from '../store/appStore';
import { changedColumns, mergeObjectChange } from '../lib/changedRows';
import { useShallow } from 'zustand/react/shallow';
import useAuthStore from '../store/authStore';
import { fmt, fmtDate, fmtDateLong, fmtMonth, genMonths, resolveImageUrl, getBirthdayValue, resolveIuranNominal, getEffectiveDawis, getUserEffectiveDawis, getArisanParticipantSlots, getArisanWinCount, todayStr, getBulanAwalTagihan, isIuranMonthBilled } from '../utils';
import { uploadImage } from '../lib/mediaUpload';
import {
  cacheAccount,
  cacheMemberships,
  hasUsernameChanged,
  mirrorUsernameToCachedTenantWarga,
  shouldValidateUsernameForWargaSave,
  updateCachedAccountUsername,
  updateCachedMembershipByAccountTenant,
} from '../lib/accountMembership';
import { DEFAULT_JENIS_IURAN } from '../constants';
import CustomSelect from './CustomSelect';

// Form components
import IuranForm from './IuranForm';
import SimpananForm from './SimpananForm';
import TransactionProofUpload from './TransactionProofUpload';
import InfaqForm from './masjid/InfaqForm';
import DanaMasjidSheet from './masjid/DanaMasjidSheet';
import { danaMasjid, dataMasjid, isMasjid, jenisKeluarMasjid } from '../lib/masjid';
import { infoAnggaran } from '../lib/rencanaMasjid';
import PengeluaranForm from './PengeluaranForm';
import PinjamanForm from './PinjamanForm';
import PinjamanAwalForm from './PinjamanAwalForm';
import AjukanAtasNama from './AjukanAtasNama';
import { bisaAjukanPenarikanWarga, bisaAjukanPinjamanWarga, catatanPengurus } from '../lib/pengajuanPengurus';
import PinjamanDetail from './PinjamanDetail';
import WargaForm from './WargaForm';
import TarikSimpananForm from './TarikSimpananForm';
import GantiPasswordForm from './GantiPasswordForm';
import BayarTransferForm from './BayarTransferForm';
import ConfirmActionModal from './ConfirmActionModal';
import BalanceTransactionForm from './BalanceTransactionForm';
import TabunganLamaForm from './TabunganLamaForm';
import { simpanTabunganLama } from '../lib/simpanSpLama';
import { readOnboardingFlags, writeOnboardingFlags } from '../lib/onboardingFlags';
import FundTransferForm from './FundTransferForm';
import { notifyApprovers } from '../lib/pushNotifications';
import { ADMIN_MULTI_PAYMENT_ENABLED, FINANCIAL_BALANCE_ADMIN_ENABLED, FINANCIAL_TRANSACTION_RPC_ENABLED, FUND_TRANSFER_ENABLED } from '../config/featureFlags';
import AdminMultiPaymentPage from './AdminMultiPaymentPage';
import AdminPengeluaranPage from './AdminPengeluaranPage';
import {
  BALANCE_DIRECTIONS,
  BALANCE_TRANSACTION_TYPES,
  getBalanceAfterAdjustment,
} from '../lib/financialBalanceTransactions';
import { postBalanceTransaction } from '../lib/financialLedgerRpc';
import { postFinancialTransaction } from '../lib/financialTransactionRpc';
import { getFundEffectiveCash } from '../lib/fundTransfer';
import { postFundTransfer } from '../lib/fundTransferRpc';
import RupiahInput from './RupiahInput';
import { hasFamilyData } from '../lib/familySavings';
import { tanpaAplikasi } from '../lib/wargaTanpaAplikasi';
import { idPercobaan, simpanWargaBaru } from '../lib/simpanWargaBaru';
import KembaliTutupForm from './KembaliTutupForm';

// IuranWargaModal — admin view iuran satu warga
function IuranWargaModal({ warga, txns, settings, onClose }) {
  const months = genMonths(getBulanAwalTagihan(settings, [warga]));
  const ji = settings?.jenis_iuran || DEFAULT_JENIS_IURAN;
  const myIuran = txns.filter(t => t.jenis_txn === 'IURAN' && t.warga_id === warga.id);
  const iuranStats = ji.map(j => {
    const aktif = warga.iuran?.[j.id]?.aktif !== false;
    const myT = myIuran.filter(t => t.dana === j.fund_id);
    const paid = new Set(myT.map(t => t.bulan).filter(Boolean));
    const ditagih = m => isIuranMonthBilled(warga, settings, m, j);
    const belum = aktif ? months.filter(m => ditagih(m) && !paid.has(m)).length : 0;
    return { ...j, aktif, myT, paid, belum, ditagih, total: myT.reduce((s, t) => s + t.jumlah, 0) };
  }).filter(s => s.aktif);

  return (
    <div>
      <div style={{ marginBottom: 14 }}>
        <h2 style={{ fontSize: 16, fontWeight: 700 }}>{warga.nama}</h2>
        <div style={{ fontSize: 12, color: '#64748b', marginTop: 2 }}>{[warga.alamat, tanpaAplikasi(warga) ? 'Tidak memakai aplikasi' : warga.hp].filter(Boolean).join(' · ')}</div>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginBottom: 12 }}>
        {iuranStats.map(s => (
          <div key={s.id} className="stat-card" style={{ borderLeft: '3px solid ' + (s.warna || '#64748b') }}>
            <div className="stat-lbl">{s.nama}</div>
            <div className="stat-val" style={{ color: s.warna || '#1e293b', fontSize: 13 }}>{fmt(s.total)}</div>
            <div className="stat-sub">{s.belum > 0 ? s.belum + ' bulan belum' : 'Semua lunas ✓'}</div>
          </div>
        ))}
      </div>
      <div className="card" style={{ marginBottom: 12 }}>
        <div className="sec-title" style={{ marginBottom: 6 }}>Riwayat Status Iuran Bulanan</div>
        <div style={{ fontSize: 11, color: '#64748b', lineHeight: 1.5, marginBottom: 10 }}>
          Menampilkan status pembayaran iuran warga setiap bulan. Tanda centang berarti sudah dibayar, tanda silang berarti belum dibayar, dan garis berarti tidak ditagih.
        </div>
        {months.map(m => (
          <div key={m} className="list-item">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontSize: 13, fontWeight: 600 }}>{fmtMonth(m)}</span>
              <div style={{ display: 'flex', gap: 10 }}>
                {iuranStats.map(s => (
                  <div key={s.id} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 1 }}>
                    <span style={{ fontSize: 9, color: '#64748b', fontWeight: 600 }}>{s.nama.replace('Iuran ', '')}</span>
                    {s.paid.has(m)
                      ? <span style={{ fontSize: 14, color: '#16a34a' }}>✓</span>
                      : s.ditagih(m) ? <span style={{ fontSize: 14, color: '#dc2626' }}>✗</span>
                        : <span style={{ fontSize: 14, color: '#94a3b8' }} aria-label="Tidak ditagih">–</span>}
                  </div>
                ))}
              </div>
            </div>
          </div>
        ))}
      </div>
      <button className="btn-ghost btn-block" style={{ padding: 10 }} onClick={onClose}>Tutup</button>
    </div>
  );
}

// WargaDetailModal — detail lengkap warga termasuk data dinamis
function WargaDetailModal({ warga, settings, wargaList, familyGroups, setModal, onClose, isAdmin = false }) {
  const fields = settings?.custom_fields || [];
  const family = (familyGroups || []).find(f => (f.anggota || []).some(a => a.id === warga.id && a.status === 'active'));
  const isKepalaKeluarga = family?.admin_id === warga.id;
  const kepalaKeluarga = family ? wargaList.find(w => w.id === family.admin_id) : null;
  const anggotaCount = Math.max(0, (family?.anggota || []).filter(a => a.id !== warga.id && a.status === 'active').length);
  const tanggalLahir = getBirthdayValue(warga);
  return (
    <div>
      <div style={{ textAlign: 'center', marginBottom: 20 }}>
        <div style={{ width: 80, height: 80, borderRadius: '50%', background: '#f1f5f9', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 32, margin: '0 auto 12px', overflow: 'hidden', border: '2px solid #e2e8f0' }}>
          {warga.foto ? <img src={resolveImageUrl(warga.foto, 'thumb')} style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : '👤'}
        </div>
        <h2 style={{ fontSize: 18, fontWeight: 800, color: '#0f172a' }}>{warga.nama}</h2>
        <div style={{ fontSize: 12, color: '#64748b' }}>{tanpaAplikasi(warga) ? 'Tidak memakai aplikasi' : warga.hp}</div>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <div className="card" style={{ padding: 14 }}>
          <div style={{ fontSize: 10, color: '#94a3b8', fontWeight: 800, textTransform: 'uppercase', marginBottom: 6 }}>Informasi Dasar</div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <div><label className="lbl" style={{ fontSize: 10 }}>Alamat</label><div style={{ fontSize: 13, fontWeight: 600 }}>{warga.alamat || '-'}</div></div>
            <div><label className="lbl" style={{ fontSize: 10 }}>HP 2</label><div style={{ fontSize: 13, fontWeight: 600 }}>{warga.hp2 || '-'}</div></div>
            {isAdmin && <div><label className="lbl" style={{ fontSize: 10 }}>Tanggal Lahir</label><div style={{ fontSize: 13, fontWeight: 600 }}>{tanggalLahir ? fmtDate(tanggalLahir) : '-'}</div></div>}
            <div><label className="lbl" style={{ fontSize: 10 }}>Status</label><div><span className={`pill pill-${warga.aktif !== false ? 'green' : 'gray'}`}>{warga.aktif !== false ? 'Aktif' : 'Non-Aktif'}</span></div></div>
            <div><label className="lbl" style={{ fontSize: 10 }}>Roles</label><div style={{ display: 'flex', gap: 4 }}>{(warga.roles || ['warga']).map(r => <span key={r} className="pill pill-blue" style={{ fontSize: 9 }}>{r}</span>)}</div></div>
          </div>
        </div>

        {family && (
          <div className="card" style={{ padding: 14 }}>
            <div style={{ fontSize: 10, color: '#94a3b8', fontWeight: 800, textTransform: 'uppercase', marginBottom: 8 }}>Keluarga</div>
            <div style={{ fontSize: 13, fontWeight: 700, color: '#0f172a' }}>
              {isKepalaKeluarga
                ? `${warga.nama} tercatat sebagai Kepala Keluarga`
                : `${warga.nama} adalah anggota keluarga ${kepalaKeluarga?.nama || family.nama || ''}`}
            </div>
            <div style={{ fontSize: 12, color: '#64748b', marginTop: 4, lineHeight: 1.6 }}>
              {isKepalaKeluarga
                ? `Ada ${anggotaCount} anggota keluarga aktif yang bisa ikut dikenai iuran keluarga bila jenis iurannya diatur berlaku untuk anggota.`
                : `Koordinator dan tagihan keluarga mengikuti kepala keluarga: ${kepalaKeluarga?.nama || '-'}.`}
            </div>
            {isAdmin && (
              <button
                className="btn-ghost btn-block"
                style={{ marginTop: 12, borderColor: '#bfdbfe', color: '#1d4ed8', fontWeight: 800 }}
                onClick={() => setModal({ type: 'family_head_change', data: warga })}
              >
                {isKepalaKeluarga ? 'Ganti Kepala Keluarga' : 'Jadikan Kepala Keluarga'}
              </button>
            )}
            {isKepalaKeluarga && (
              <button
                className="btn-ghost btn-block"
                style={{ marginTop: 8, borderColor: '#fecdd3', color: '#be123c', fontWeight: 800 }}
                onClick={() => setModal({ type: 'family_iuran_scope', data: warga })}
              >
                Atur Iuran Anggota Keluarga
              </button>
            )}
          </div>
        )}

        {/* Hanya bila komunitas punya data keluarga (ANALISIS-MODE-KELUARGA). */}
        {isAdmin && hasFamilyData(familyGroups) && (
          <div className="card" style={{ padding: 14 }}>
            <div style={{ fontSize: 10, color: '#94a3b8', fontWeight: 800, textTransform: 'uppercase', marginBottom: 8 }}>Manajemen Keluarga</div>
            <div style={{ fontSize: 12, color: '#64748b', lineHeight: 1.6 }}>
              {family
                ? 'Pindahkan warga ini ke keluarga lain jika data KK perlu dikoreksi.'
                : 'Warga ini belum masuk keluarga. Masukkan ke keluarga yang sesuai.'}
            </div>
            <button
              className="btn-ghost btn-block"
              style={{ marginTop: 12, borderColor: '#bbf7d0', color: '#15803d', fontWeight: 800 }}
              onClick={() => setModal({ type: 'family_member_assign', data: warga })}
            >
              {family ? 'Pindahkan ke Keluarga Lain' : 'Masukkan ke Keluarga'}
            </button>
          </div>
        )}

        {fields.length > 0 && (
          <div className="card" style={{ padding: 14 }}>
            <div style={{ fontSize: 10, color: '#94a3b8', fontWeight: 800, textTransform: 'uppercase', marginBottom: 6 }}>Data Dinamis / Tambahan</div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {fields.map(cf => (
                <div key={cf.id}>
                  <label className="lbl" style={{ fontSize: 10 }}>{cf.label}</label>
                  <div style={{ fontSize: 13, fontWeight: 600, color: '#1e293b' }}>{warga.custom_values?.[cf.id] || '-'}</div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      <div style={{ marginTop: 20 }}>
        <button className="btn-primary btn-block" onClick={onClose}>Tutup</button>
      </div>
    </div>
  );
}

function FamilyIuranManagerModal({ kepala, settings, wargaList, familyGroups, setWargaList, onClose }) {
  const anggotaIuran = useMemo(() => (
    (settings?.jenis_iuran || DEFAULT_JENIS_IURAN).filter(j => j?.berlaku_anggota === true)
  ), [settings]);

  const family = useMemo(() => (
    (familyGroups || []).find(f => f.admin_id === kepala.id)
  ), [familyGroups, kepala.id]);

  const anggotaList = useMemo(() => {
    if (!family) return [];
    return (family.anggota || [])
      .filter(a => a.id !== kepala.id && a.status === 'active')
      .map(a => wargaList.find(w => w.id === a.id))
      .filter(Boolean);
  }, [family, wargaList, kepala.id]);

  const buildState = () => {
    const base = {};
    anggotaList.forEach(w => {
      base[w.id] = {};
      anggotaIuran.forEach(j => {
        const cur = w.iuran?.[j.id] || {};
        base[w.id][j.id] = {
          aktif: cur.aktif === true,
          nominal: cur.nominal || '',
        };
      });
    });
    return base;
  };

  const [draft, setDraft] = useState(buildState);

  const toggleIuran = (wargaId, jenisId, checked) => {
    setDraft(prev => ({
      ...prev,
      [wargaId]: {
        ...(prev[wargaId] || {}),
        [jenisId]: {
          ...((prev[wargaId] || {})[jenisId] || {}),
          aktif: checked,
        }
      }
    }));
  };

  const setNominal = (wargaId, jenisId, value) => {
    setDraft(prev => ({
      ...prev,
      [wargaId]: {
        ...(prev[wargaId] || {}),
        [jenisId]: {
          ...((prev[wargaId] || {})[jenisId] || {}),
          nominal: value ? Math.max(0, Number(value) || 0) : '',
        }
      }
    }));
  };

  const handleSave = () => {
    setWargaList(prev => prev.map(w => {
      const row = draft[w.id];
      if (!row) return w;

      const nextIuran = { ...(w.iuran || {}) };
      Object.entries(row).forEach(([jenisId, cfg]) => {
        nextIuran[jenisId] = {
          ...(nextIuran[jenisId] || {}),
          aktif: cfg.aktif === true,
          nominal: cfg.nominal || '',
        };
      });

      return { ...w, iuran: nextIuran };
    }));

    onClose();
  };

  return (
    <div>
      <div style={{ marginBottom: 14 }}>
        <h2 style={{ fontSize: 16, fontWeight: 800 }}>Atur Iuran Anggota Keluarga</h2>
        <div style={{ fontSize: 12, color: '#64748b', marginTop: 4 }}>
          Pengaturan ini berlaku untuk anggota keluarga dari <b>{kepala.nama}</b>. Pembayaran nantinya tetap bisa kita agregasikan ke kepala keluarga di langkah berikutnya.
        </div>
      </div>

      {anggotaIuran.length === 0 ? (
        <div className="card" style={{ padding: 16, textAlign: 'center' }}>
          <div style={{ fontSize: 14, fontWeight: 800, color: '#0f172a', marginBottom: 6 }}>Belum ada iuran khusus anggota</div>
          <div style={{ fontSize: 12, color: '#64748b', lineHeight: 1.6 }}>
            Centang dulu opsi <b>Berlaku untuk Anggota Keluarga</b> di Pengaturan Jenis Iuran, baru pengaturan anggota bisa muncul di sini.
          </div>
        </div>
      ) : anggotaList.length === 0 ? (
        <div className="card" style={{ padding: 16, textAlign: 'center' }}>
          <div style={{ fontSize: 14, fontWeight: 800, color: '#0f172a', marginBottom: 6 }}>Belum ada anggota keluarga aktif</div>
          <div style={{ fontSize: 12, color: '#64748b', lineHeight: 1.6 }}>
            Tambahkan anggota keluarga dulu, lalu nominal iurannya bisa diatur dari sini.
          </div>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12, maxHeight: '60vh', overflowY: 'auto', paddingRight: 2 }}>
          {anggotaList.map(w => (
            <div key={w.id} className="card" style={{ padding: 14 }}>
              <div style={{ marginBottom: 10 }}>
                <div style={{ fontSize: 14, fontWeight: 800, color: '#0f172a' }}>{w.nama}</div>
                <div style={{ fontSize: 11, color: '#64748b', marginTop: 2 }}>{tanpaAplikasi(w) ? 'Tidak memakai aplikasi' : (w.hp || 'Tanpa username')}</div>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {anggotaIuran.map(j => {
                  const cfg = draft[w.id]?.[j.id] || { aktif: false, nominal: '' };
                  return (
                    <div key={j.id} style={{ borderTop: '1px solid #f1f5f9', paddingTop: 10 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: cfg.aktif ? 8 : 0 }}>
                        <input
                          type="checkbox"
                          checked={cfg.aktif === true}
                          onChange={e => toggleIuran(w.id, j.id, e.target.checked)}
                        />
                        <div style={{ flex: 1 }}>
                          <div style={{ fontSize: 13, fontWeight: 700, color: '#0f172a' }}>{j.nama}</div>
                          <div style={{ fontSize: 11, color: '#64748b' }}>
                            Berlaku untuk anggota keluarga
                          </div>
                        </div>
                      </div>

                      {cfg.aktif && (
                        <RupiahInput
                          inputMode="numeric"
                          value={cfg.nominal || ''}
                          onChange={e => setNominal(w.id, j.id, e.target.value)}
                          placeholder={resolveIuranNominal({}, j) > 0 ? fmt(resolveIuranNominal({}, j)) : 'Nominal iuran'}
                          style={{ width: '100%', padding: '10px 12px', fontSize: 13, border: '1px solid #e2e8f0', borderRadius: 10 }}
                        />
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginTop: 18 }}>
        <button className="btn-ghost" onClick={onClose}>Batal</button>
        <button className="btn-primary" onClick={handleSave}>Simpan</button>
      </div>
    </div>
  );
}

// ArisanParticipantModal — kelola peserta arisan
function ArisanParticipantModal({ arisan, wargaList, addParticipant, setArisans, markArisanWinner, unmarkArisanWinner, onClose }) {
  const [showAdd, setShowAdd] = useState(false);
  const [search, setSearch] = useState('');
  const parts = arisan?.participants || [];
  const ptMap = Object.fromEntries(parts.map(p => [p.warga_id, p]));
  const searchTerm = search.trim().toLowerCase();
  const availableWarga = wargaList
    .filter(w => !ptMap[w.id] && w.aktif !== false)
    .sort((a, b) => (a.nama || '').localeCompare(b.nama || '', 'id-ID'));
  const filteredWarga = availableWarga.filter(w => {
    if (!searchTerm) return true;
    return [w.nama, w.hp, w.alamat].some(value => String(value || '').toLowerCase().includes(searchTerm));
  });
  const sortedParts = parts
    .map(p => ({ ...p, warga: wargaList.find(x => x.id === p.warga_id) }))
    .sort((a, b) => (a.warga?.nama || '').localeCompare(b.warga?.nama || '', 'id-ID'));
  const roundNo = Math.max(1, Number(arisan?.current_round || 1) || 1);
  const roundHistory = (arisan?.history || []).filter(h => Number(h.round_no || 1) === roundNo);
  const winnerMap = new Map(roundHistory.map(h => [h.winner_id, h]));

  const updateSlots = (wid, value) => {
    const currentWins = getArisanWinCount(arisan, wid, roundNo);
    const slots = Math.max(1, currentWins, Math.floor(Number(value) || 1));
    setArisans(list => list.map(a => a.id === arisan.id ? {
      ...a,
      participants: (a.participants || []).map(pt => pt.warga_id === wid ? { ...pt, slots } : pt),
      updated_at: new Date().toISOString(),
    } : a));
  };
  
  const handleAdd = (wid) => {
    addParticipant(arisan.id, wid);
  };

  const handleRemove = (wid) => {
    const sudahDapat = getArisanWinCount(arisan, wid, roundNo) > 0;
    if (confirm(sudahDapat
      ? 'Peserta ini SUDAH DAPAT giliran pada putaran ini. Bila dikeluarkan, uang terkumpul dan jatah pemenang berikutnya berkurang. Tetap keluarkan?'
      : 'Keluarkan warga ini dari grup arisan?')) {
      setArisans(p => p.map(a => a.id === arisan.id ? { ...a, participants: a.participants.filter(pt => pt.warga_id !== wid) } : a));
    }
  };

  const handleMarkWinner = (wid) => {
    const result = markArisanWinner?.(arisan.id, wid, { source: 'manual_offline', note: 'Riwayat offline sebelum aplikasi' });
    if (result && !result.success) alert(result.msg || 'Gagal menandai peserta.');
  };

  const handleUnmarkWinner = (wid) => {
    if (!confirm('Batalkan status sudah dapat untuk peserta ini? Ia akan ikut dikocok lagi. Uang yang sudah dicairkan tidak ikut dibatalkan.')) return;
    const result = unmarkArisanWinner?.(arisan.id, wid);
    if (result && !result.success) alert(result.msg || 'Gagal membatalkan tanda.');
  };

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
        <h2 style={{ fontSize: 16, fontWeight: 700 }}>Peserta: {arisan?.nama}</h2>
        <button className="btn-sm btn-primary" onClick={() => setShowAdd(!showAdd)}>{showAdd ? 'Tutup' : '+ Tambah'}</button>
      </div>

      <div style={{ marginBottom: 12, background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: 12, padding: '10px 12px' }}>
        <div style={{ fontSize: 11, fontWeight: 900, color: '#64748b' }}>PUTARAN {roundNo}</div>
        <div style={{ fontSize: 12, color: '#334155', marginTop: 2 }}>{roundHistory.length} slot/nama sudah pernah dapat pada putaran ini.</div>
      </div>

      {showAdd && (
        <div className="card" style={{ marginBottom: 16, background: '#f8fafc' }}>
          <div style={{ fontSize: 11, fontWeight: 800, marginBottom: 8 }}>PILIH WARGA UNTUK DITAMBAHKAN:</div>
          <input
            type="search"
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Cari nama / HP warga..."
            style={{ width: '100%', marginBottom: 10, padding: '10px 12px', border: '1px solid #e2e8f0', borderRadius: 10, fontSize: 13 }}
          />
          <div style={{ maxHeight: 200, overflowY: 'auto' }}>
            {filteredWarga.map(w => (
              <div key={w.id} className="list-item" style={{ padding: '8px 0', borderBottom: '1px solid #e2e8f0', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: 13 }}>{w.nama}</span>
                <button className="btn-sm btn-success" onClick={() => handleAdd(w.id)}>Pilih</button>
              </div>
            ))}
            {availableWarga.length === 0 && <div className="empty">Semua warga sudah masuk.</div>}
            {availableWarga.length > 0 && filteredWarga.length === 0 && <div className="empty">Tidak ada warga yang cocok.</div>}
          </div>
        </div>
      )}

      <div style={{ maxHeight: '52dvh', overflowY: 'auto' }}>
        {parts.length === 0 ? <div className="empty">Belum ada peserta.</div> :
          sortedParts.map(p => {
            const w = p.warga;
            const win = winnerMap.get(p.warga_id);
            const slots = getArisanParticipantSlots(p);
            const winCount = getArisanWinCount(arisan, p.warga_id, roundNo);
            return (
              <div key={p.warga_id} className="list-item" style={{ display: 'grid', gridTemplateColumns: '1fr auto', gap: 10, alignItems: 'center' }}>
                <div>
                  <div style={{ fontSize: 13, fontWeight: 600 }}>{w?.nama || 'Warga'}</div>
                  <div style={{ fontSize: 11, color: '#64748b' }}>
                    {winCount > 0 ? `Sudah dapat ${winCount}/${slots}${win ? ' - ' + (String(win.date || '').slice(0, 10) || 'manual') : ''}` : (w?.hp || 'Belum dapat')}
                  </div>
                  {p.status === 'ACCEPTED' && (
                    <div style={{ marginTop: 6, display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                      <span style={{ fontSize: 10, color: '#64748b', fontWeight: 800 }}>Slot/nama</span>
                      {/* Disimpan setelah selesai mengetik, bukan setiap angka. */}
                      <input
                        key={slots}
                        type="number"
                        inputMode="numeric"
                        min="1"
                        aria-label={`Jumlah slot/nama ${w?.nama || 'peserta'}`}
                        defaultValue={slots}
                        onBlur={e => {
                          const nilai = Math.max(1, winCount, Math.floor(Number(e.target.value) || 1));
                          e.target.value = nilai;
                          if (nilai !== slots) updateSlots(p.warga_id, nilai);
                        }}
                        onKeyDown={e => { if (e.key === 'Enter') e.currentTarget.blur(); }}
                        style={{ width: 64, padding: '8px', border: '1px solid #cbd5e1', borderRadius: 8, fontSize: 16, fontWeight: 800 }}
                      />
                    </div>
                  )}
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <span className={`pill pill-${p.status === 'ACCEPTED' ? 'green' : p.status === 'INVITED' ? 'yellow' : 'gray'}`} style={{ fontSize: 11 }}>{STATUS_PESERTA[p.status] || p.status}</span>
                  {p.status === 'ACCEPTED' && winCount > 0 && (
                    <button className="btn-ghost" style={{ padding: 4, color: '#64748b', fontSize: 12, fontWeight: 800 }} onClick={() => handleUnmarkWinner(p.warga_id)}>Batalkan</button>
                  )}
                  {p.status === 'ACCEPTED' && winCount < slots && (
                    <button className="btn-ghost" style={{ padding: 4, color: '#16a34a', fontSize: 12, fontWeight: 800 }} onClick={() => handleMarkWinner(p.warga_id)}>Tandai dapat</button>
                  )}
                  {p.status === 'INVITED' && (
                    <button className="btn-ghost" style={{ padding: 4, color: '#16a34a' }} onClick={() => handleAdd(p.warga_id)} title="Konfirmasi Paksa">✅</button>
                  )}
                  <button className="btn-ghost" style={{ padding: 4, color: '#ef4444' }} aria-label={`Keluarkan ${w?.nama || 'peserta'}`} onClick={() => handleRemove(p.warga_id)}>🗑️</button>
                </div>
              </div>
            );
          })
        }
      </div>

      <button className="btn-ghost btn-block" style={{ marginTop: 16 }} onClick={onClose}>Tutup</button>
    </div>
  );
}

// Kartu besar menu Dana Masuk (Multi Payment admin / Iuran Warga koordinator).
function MultiPaymentCard({ title, subtitle, points = [], note = '', onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      style={{ background: '#fff', color: '#0f172a', padding: 0, display: 'block', width: '100%', borderRadius: 16, border: '2px solid #e11d48', cursor: 'pointer', textAlign: 'left', overflow: 'hidden' }}
    >
      <span style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '16px 16px 14px', background: '#e11d48', color: '#fff' }}>
        <span style={{ fontSize: 26, lineHeight: 1 }}>🧾</span>
        <span style={{ flex: 1 }}>
          <span style={{ display: 'block', fontSize: 17, lineHeight: 1.25, fontWeight: 900 }}>{title}</span>
          <span style={{ display: 'block', fontSize: 12, fontWeight: 600, opacity: 0.9, marginTop: 2 }}>{subtitle}</span>
        </span>
        <span style={{ fontSize: 22, fontWeight: 900 }}>›</span>
      </span>
      <span style={{ display: 'block', padding: '6px 16px 12px' }}>
        {points.map(([icon, pointTitle, info]) => (
          <span key={pointTitle} style={{ display: 'flex', alignItems: 'flex-start', gap: 10, padding: '8px 0', borderBottom: '1px solid #f1f5f9' }}>
            <span style={{ fontSize: 16, width: 22, textAlign: 'center' }}>{icon}</span>
            <span>
              <span style={{ display: 'block', fontSize: 13, fontWeight: 800, color: '#1e293b' }}>{pointTitle}</span>
              <span style={{ display: 'block', fontSize: 11, color: '#64748b', marginTop: 1 }}>{info}</span>
            </span>
          </span>
        ))}
        {note && <span style={{ display: 'block', fontSize: 11, color: '#be123c', fontWeight: 700, marginTop: 10 }}>{note}</span>}
      </span>
    </button>
  );
}

// MasukPilihForm — pilih jenis transaksi masuk
function MasukPilihForm({ setModal, closeModal, isKolektor, isAdmin, isBendahara, settings }) {
  const canManageBalances = isAdmin || isBendahara;
  // Admin/Bendahara memakai Multi Payment untuk semua setoran warga; form lama tetap untuk koordinator.
  const iuranOn = isIuranAktif(settings);
  // Tanpa iuran, simpan pinjam, dan arisan tidak ada setoran warga: Multi Payment tidak perlu.
  const useMultiPayment = ADMIN_MULTI_PAYMENT_ENABLED && canManageBalances
    && (iuranOn || settings?.sp_aktif === true || settings?.arisan_aktif === true);
  // Koordinator: tampilan sama, tapi hanya iuran dan masuk Kas Dawis.
  const useDawisPage = ADMIN_MULTI_PAYMENT_ENABLED && isKolektor && !canManageBalances && iuranOn;
  const spOn = settings?.sp_aktif !== false;
  // Daftar isi kartu mengikuti fitur komunitas, sama persis dengan bagian yang muncul di halaman Multi Payment.
  const mpSpOn = settings?.sp_aktif === true;
  const arisanOn = settings?.arisan_aktif !== false;
  const multiPoints = [
    ...(iuranOn || arisanOn ? [['🏘', [iuranOn && 'Iuran', arisanOn && 'arisan'].filter(Boolean).join(' & ').replace(/^a/, 'A'), 'Pilih bulannya, yang sudah lunas terkunci']] : []),
    ...(mpSpOn ? [['💰', 'Tabungan', 'Pribadi, kas keluarga, kantong impian'], ['💳', 'Angsuran', 'Muncul bila warga punya pinjaman aktif']] : []),
    ['📋', 'Sumbangan dari warga', 'Dari warga yang Anda pilih'],
  ];

  return (
    <div>
      <h2 style={{ fontSize: 16, fontWeight: 700, marginBottom: 6 }}>Pilih Jenis Transaksi Masuk</h2>
      <p style={{ fontSize: 12, color: '#64748b', marginBottom: 16 }}>Pilih jenis dana yang akan dicatat</p>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        {useMultiPayment && (
          <MultiPaymentCard
            title="Catat pembayaran warga"
            subtitle="Satu atau beberapa sekaligus (Multi Payment)"
            points={multiPoints}
            note="Tersimpan sekaligus: kalau satu item gagal, tidak ada yang tercatat."
            onClick={() => setModal({ type: 'multi_admin' })}
          />
        )}
        {useDawisPage && (
          <MultiPaymentCard
            title="Iuran Warga"
            subtitle="Catat iuran warga dawis Anda sekaligus"
            points={[
              ['🏘', 'Iuran & arisan', 'Pilih bulan per triwulan, bulan lunas terkunci'],
              ['👨‍👩‍👧', 'Satu keluarga sekaligus', 'Iuran anggota keluarga ikut muncul'],
              ['🧺', 'Masuk Kas Dawis', 'Setorkan ke bendahara supaya masuk saldo kas'],
            ]}
            onClick={() => setModal({ type: 'multi_dawis' })}
          />
        )}
        {!useMultiPayment && !useDawisPage && iuranOn && (
          <button className="btn-primary btn-block" onClick={() => setModal({ type: 'iuran' })}>🏘 Catat Iuran Warga</button>
        )}
        {!useMultiPayment && spOn && !isKolektor && (
          <button className="btn-success btn-block" onClick={() => setModal({ type: 'simpanan' })}>💰 Simpanan Warga (Dana SP)</button>
        )}
        {!useMultiPayment && spOn && !isKolektor && (
          <button style={{ background: '#2563eb', color: '#fff', padding: '10px 16px', display: 'block', width: '100%', borderRadius: 8, fontWeight: 700, border: 'none', cursor: 'pointer' }} onClick={() => setModal({ type: 'angsuran_pilih' })}>💳 Pembayaran Angsuran</button>
        )}
        {useMultiPayment && (
          <div style={{ fontSize: 11, fontWeight: 800, color: '#64748b', textTransform: 'uppercase', letterSpacing: 0.4, marginTop: 6 }}>Penerimaan lain</div>
        )}
        {/* Sumbangan/hibah hanya dicatat admin/bendahara; koordinator cukup iuran. */}
        {!(isKolektor && !canManageBalances) && (
          <button style={{ background: '#7c3aed', color: '#fff', padding: '10px 16px', display: 'block', width: '100%', borderRadius: 8, fontWeight: 500, border: 'none', cursor: 'pointer', textAlign: useMultiPayment ? 'left' : 'center' }} onClick={() => setModal({ type: 'lainlain' })}>
            📋 {isMasjid(settings) ? 'Infaq, donatur, dan pemasukan lain' : !iuranOn ? 'Pemasukan kas (infaq, sumbangan, hibah)' : useMultiPayment ? 'Pemasukan lain (Lain-Lain)' : 'Lain-Lain (Sumbangan, Hibah, dll)'}
            {useMultiPayment && <span style={{ display: 'block', fontSize: 11, opacity: 0.85, marginTop: 2 }}>Hibah, sewa, atau uang yang bukan dari warga tertentu</span>}
          </button>
        )}
        {canManageBalances && (
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, paddingTop: 4, borderTop: '1px solid #e2e8f0' }}>
            <button
              type="button"
              className="btn-ghost"
              disabled={!FINANCIAL_BALANCE_ADMIN_ENABLED}
              onClick={() => setModal({ type: 'saldo_awal_admin' })}
              title="Akan diaktifkan setelah penyimpanan Supabase RPC siap"
              style={{ minHeight: 52, borderColor: '#cbd5e1', color: FINANCIAL_BALANCE_ADMIN_ENABLED ? '#166534' : '#64748b', cursor: FINANCIAL_BALANCE_ADMIN_ENABLED ? 'pointer' : 'not-allowed', opacity: FINANCIAL_BALANCE_ADMIN_ENABLED ? 1 : 0.72, fontWeight: 800 }}
            >
              Saldo Awal
            </button>
            <button
              type="button"
              className="btn-ghost"
              disabled={!FINANCIAL_BALANCE_ADMIN_ENABLED}
              onClick={() => setModal({ type: 'penyesuaian_saldo_admin' })}
              title="Akan diaktifkan setelah penyimpanan Supabase RPC siap"
              style={{ minHeight: 52, borderColor: '#cbd5e1', color: FINANCIAL_BALANCE_ADMIN_ENABLED ? '#1d4ed8' : '#64748b', cursor: FINANCIAL_BALANCE_ADMIN_ENABLED ? 'pointer' : 'not-allowed', opacity: FINANCIAL_BALANCE_ADMIN_ENABLED ? 1 : 0.72, fontWeight: 800 }}
            >
              Penyesuaian Saldo
            </button>
          </div>
        )}
        <button className="btn-ghost btn-block" style={{ marginTop: 4 }} onClick={closeModal}>Batal</button>
      </div>
    </div>
  );
}

function AngsuranPilihForm({ loans, setModal, onClose }) {
  const activeLoans = (loans || [])
    .filter(loan => ['AKTIF', 'TERLAMBAT'].includes(loan.status) && Number(loan.sisa || 0) > 0)
    .sort((a, b) => String(a.nama_peminjam || '').localeCompare(String(b.nama_peminjam || '')));
  const options = activeLoans.map(loan => ({
    id: loan.id,
    nama: loan.nama_peminjam || 'Tanpa Nama',
    sub: `${loan.tujuan || 'Pinjaman'} - Sisa ${fmt(Number(loan.sisa || 0))}`,
    status: loan.status,
  }));

  return (
    <div>
      <h2 style={{ fontSize: 16, fontWeight: 700, marginBottom: 6 }}>Pembayaran Angsuran</h2>
      <p style={{ fontSize: 12, color: '#64748b', marginBottom: 16 }}>Pilih pinjaman aktif yang akan dibayar.</p>
      {options.length === 0 ? (
        <div className="empty">Belum ada pinjaman aktif yang perlu dibayar.</div>
      ) : (
        <CustomSelect
          label="Pinjaman"
          placeholder="-- Pilih pinjaman --"
          searchable={true}
          searchPlaceholder="Cari nama peminjam..."
          dropdownMaxHeight="min(420px, 52vh)"
          options={options}
          onChange={id => setModal({ type: 'pinjaman_detail', id })}
          renderOption={opt => (
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                <span>{opt.nama}</span>
                <span style={{ fontSize: 10, color: opt.status === 'TERLAMBAT' ? '#dc2626' : '#16a34a', fontWeight: 900 }}>{opt.status}</span>
              </div>
            </div>
          )}
        />
      )}
      <button className="btn-ghost btn-block" style={{ marginTop: 14 }} onClick={onClose}>Batal</button>
    </div>
  );
}

// LainLainForm
function LainLainForm({ wargaList, onSubmit, onClose }) {
  const [f, setF] = useState({ jenisPenerimaan: '', jumlah: '', ket: '', tgl: todayStr(), warga_id: '', nama_pemberi: '', metode: metodeAwal(useAppStore.getState().settings), bukti: '' });
  const [uploadingProof, setUploadingProof] = useState(false);
  const filteredWarga = (wargaList || []).filter(w => w.aktif !== false);
  const submit = () => {
    if (uploadingProof) return alert('Tunggu upload bukti selesai');
    if (!f.jenisPenerimaan) return alert('Pilih jenis penerimaan');
    if (!f.ket.trim()) return alert('Masukkan keterangan');
    if (!f.jumlah || +f.jumlah <= 0) return alert('Masukkan jumlah');
    if (!metodeSah(f.metode)) return alert(PESAN_METODE);
    const ket = f.ket + (f.nama_pemberi ? ' - dari: ' + f.nama_pemberi : '');
    onSubmit({ ...f, ket });
  };
  return (
    <div>
      <h2 style={{ fontSize: 16, fontWeight: 700, marginBottom: 4 }}>Dana Lain-Lain</h2>
      <p style={{ fontSize: 12, color: '#64748b', marginBottom: 16 }}>Sumbangan, hibah, atau penerimaan lainnya</p>
      <CustomSelect
        label="Jenis Penerimaan"
        placeholder="-- Pilih jenis penerimaan --"
        options={[{ id: 'UMUM', nama: 'Umum / Lain-Lain' }, { id: 'DONASI', nama: 'Donasi / Sumbangan' }]}
        value={f.jenisPenerimaan}
        onChange={val => setF(p => ({ ...p, jenisPenerimaan: val }))}
      />
      <div className="field"><label className="lbl">Keterangan</label><input type="text" value={f.ket} onChange={e => setF(p => ({ ...p, ket: e.target.value }))} placeholder="Sumbangan, Hibah, Arisan..." /></div>
      <div className="field">
        <label className="lbl">Nama Pemberi Dana</label>
        <CustomSelect 
          placeholder="-- Pilih dari daftar warga --"
          searchable={true}
          searchPlaceholder="Cari nama warga..."
          options={filteredWarga.map(w => ({ id: w.id, nama: w.nama, sub: tanpaAplikasi(w) ? '' : w.hp }))}
          value={f.warga_id}
          onChange={val => {
            const w = wargaList.find(x => x.id === val);
            setF(p => ({ ...p, warga_id: val, nama_pemberi: w ? w.nama : p.nama_pemberi }));
          }}
        />
      </div>
      <div className="field"><label className="lbl">Atau ketik nama pemberi</label><input type="text" value={f.nama_pemberi} onChange={e => setF(p => ({ ...p, nama_pemberi: e.target.value, warga_id: '' }))} placeholder="Nama pemberi / donatur..." /></div>
      <div className="field"><label className="lbl">Jumlah (Rp)</label><RupiahInput inputMode="numeric" value={f.jumlah} onChange={e => setF(p => ({ ...p, jumlah: e.target.value }))} placeholder="0" /></div>
      <div className="field">
        <label className="lbl">Tanggal</label>
        <input 
          type="date" 
          value={f.tgl} 
          onChange={e => setF(p => ({ ...p, tgl: e.target.value }))} 
        />
      </div>
      <CustomSelect
        label="Metode"
        options={[{ id: 'cash', nama: 'Cash' }, { id: 'transfer', nama: 'Transfer' }]}
        value={f.metode}
        onChange={metode => setF(p => ({ ...p, metode }))}
      />
      <TransactionProofUpload value={f.bukti} onChange={bukti => setF(p => ({ ...p, bukti }))} onUploadingChange={setUploadingProof} folder="danawarga/lain-lain" />
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginTop: 20 }}>
        <button className="btn-ghost" onClick={onClose}>Batal</button>
        <button disabled={uploadingProof} style={{ padding: '10px 16px', background: '#7c3aed', color: '#fff', borderRadius: 8, fontWeight: 500, border: 'none', cursor: uploadingProof ? 'not-allowed' : 'pointer', opacity: uploadingProof ? 0.5 : 1 }} onClick={submit}>{uploadingProof ? 'Tunggu Upload Selesai' : 'Simpan'}</button>
      </div>
    </div>
  );
}

function FamilyHeadChangeModal({ warga, wargaList, familyGroups, setFamilyGroups, onClose }) {
  const family = (familyGroups || []).find(f =>
    (f.anggota || []).some(a => a.id === warga.id && a.status === 'active')
  );
  const activeMembers = (family?.anggota || [])
    .filter(a => a.status === 'active')
    .map(a => wargaList.find(w => w.id === a.id))
    .filter(Boolean);
  const [selectedId, setSelectedId] = useState(warga.id);
  const selected = wargaList.find(w => w.id === selectedId);
  const currentHead = family ? wargaList.find(w => w.id === family.admin_id) : null;

  if (!family) {
    return (
      <div>
        <h2 style={{ fontSize: 16, fontWeight: 800, marginBottom: 8 }}>Keluarga Tidak Ditemukan</h2>
        <p style={{ fontSize: 12, color: '#64748b', lineHeight: 1.6 }}>Warga ini belum tergabung dalam keluarga aktif.</p>
        <button className="btn-primary btn-block" style={{ marginTop: 16 }} onClick={onClose}>Tutup</button>
      </div>
    );
  }

  const save = () => {
    if (!selectedId) return alert('Pilih kepala keluarga baru');
    if (!selected) return alert('Warga tidak ditemukan');

    setFamilyGroups(prev => prev.map(f => {
      if (f.id !== family.id) return f;
      const anggota = (f.anggota || []).map(a => ({
        ...a,
        role: a.id === selectedId ? 'admin' : 'member',
      }));
      return {
        ...f,
        admin_id: selectedId,
        nama: f.nama || `Keluarga ${selected.nama}`,
        anggota,
      };
    }));

    alert(`${selected.nama} sekarang menjadi Kepala Keluarga.`);
    onClose();
  };

  return (
    <div>
      <h2 style={{ fontSize: 16, fontWeight: 800, marginBottom: 6 }}>Ganti Kepala Keluarga</h2>
      <p style={{ fontSize: 12, color: '#64748b', lineHeight: 1.6, marginBottom: 16 }}>
        Kepala keluarga saat ini: <b>{currentHead?.nama || '-'}</b>. Pilih anggota aktif yang akan menjadi kepala keluarga baru.
      </p>

      <CustomSelect
        label="Kepala Keluarga Baru"
        placeholder="-- Pilih warga --"
        searchable
        searchPlaceholder="Cari nama..."
        options={activeMembers.map(w => ({ id: w.id, nama: w.nama }))}
        value={selectedId}
        onChange={setSelectedId}
      />

      <div style={{ background: '#eff6ff', border: '1px solid #bfdbfe', color: '#1e40af', borderRadius: 12, padding: 12, fontSize: 12, lineHeight: 1.55, marginBottom: 16 }}>
        Setelah disimpan, koordinator efektif dan tagihan keluarga akan mengikuti kepala keluarga baru.
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
        <button className="btn-ghost" onClick={onClose}>Batal</button>
        <button className="btn-primary" onClick={save}>Simpan</button>
      </div>
    </div>
  );
}

function FamilyMemberAssignModal({ warga, wargaList, familyGroups, setFamilyGroups, onClose }) {
  const currentFamily = (familyGroups || []).find(f =>
    (f.anggota || []).some(a => a.id === warga.id && a.status === 'active')
  );
  const familyOptions = (familyGroups || [])
    .map(f => {
      const kepala = wargaList.find(w => w.id === f.admin_id);
      return {
        id: f.id,
        nama: kepala?.nama ? `Keluarga ${kepala.nama}` : (f.nama || 'Keluarga Tanpa Kepala'),
        sub: kepala?.hp || '',
      };
    })
    .filter(opt => opt.id !== currentFamily?.id);
  const [familyId, setFamilyId] = useState('');
  const targetFamily = (familyGroups || []).find(f => f.id === familyId);
  const targetHead = targetFamily ? wargaList.find(w => w.id === targetFamily.admin_id) : null;

  const save = () => {
    if (!familyId) return alert('Pilih keluarga tujuan');
    if (!targetFamily) return alert('Keluarga tujuan tidak ditemukan');

    if (currentFamily?.admin_id === warga.id) {
      const activeOthers = (currentFamily.anggota || []).filter(a => a.id !== warga.id && a.status === 'active');
      if (activeOthers.length > 0) {
        return alert('Warga ini masih Kepala Keluarga. Ganti kepala keluarga dulu sebelum dipindahkan.');
      }
    }

    setFamilyGroups(prev => prev.map(f => {
      const withoutWarga = {
        ...f,
        anggota: (f.anggota || []).filter(a => a.id !== warga.id),
      };

      if (f.id !== familyId) return withoutWarga;

      return {
        ...withoutWarga,
        anggota: [
          ...(withoutWarga.anggota || []),
          { id: warga.id, role: 'member', status: 'active' },
        ],
      };
    }));

    alert(`${warga.nama} dimasukkan ke ${targetHead?.nama ? `keluarga ${targetHead.nama}` : 'keluarga tujuan'}.`);
    onClose();
  };

  return (
    <div>
      <h2 style={{ fontSize: 16, fontWeight: 800, marginBottom: 6 }}>
        {currentFamily ? 'Pindahkan Anggota Keluarga' : 'Masukkan ke Keluarga'}
      </h2>
      <p style={{ fontSize: 12, color: '#64748b', lineHeight: 1.6, marginBottom: 16 }}>
        Pilih keluarga tujuan untuk <b>{warga.nama}</b>. Warga hanya akan berada di satu keluarga aktif.
      </p>

      <CustomSelect
        label="Keluarga Tujuan"
        placeholder="-- Pilih keluarga --"
        searchable
        searchPlaceholder="Cari kepala keluarga..."
        options={familyOptions}
        value={familyId}
        onChange={setFamilyId}
      />

      {familyOptions.length === 0 && (
        <div style={{ background: '#fff7ed', border: '1px solid #fed7aa', color: '#9a3412', borderRadius: 12, padding: 12, fontSize: 12, lineHeight: 1.55, marginBottom: 16 }}>
          Belum ada keluarga tujuan lain. Buat keluarga/KK terlebih dahulu atau pastikan data keluarga sudah terbentuk dari import.
        </div>
      )}

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
        <button className="btn-ghost" onClick={onClose}>Batal</button>
        <button className="btn-primary" onClick={save} disabled={!familyId} style={{ opacity: familyId ? 1 : 0.5, cursor: familyId ? 'pointer' : 'not-allowed' }}>
          Simpan
        </button>
      </div>
    </div>
  );
}

// Formulir uang menghitung saldo, bulan yang sudah lunas, dan sisa pinjaman dari transaksi,
// jadi baru dibuka sesudah datanya ada. Bila belum, isinya bisa salah (mis. bulan lunas tampak belum dibayar).
const BUTUH_KAS = new Set([
  'masuk_pilih', 'multi_dawis', 'multi_admin', 'pengeluaran', 'lainlain', 'iuran', 'iuran_warga', 'simpanan', 'setor_simpanan',
  'angsuran_pilih', 'saldo_awal_admin', 'penyesuaian_saldo_admin', 'transfer_dana_admin', 'pinjaman_baru', 'pinjaman_atas_nama',
  'tarik_atas_nama', 'tarik_simpanan', 'pinjaman_edit', 'pinjaman_awal_info', 'pinjaman_awal', 'tabungan_lama', 'pinjaman_detail',
  'pinjaman_cairkan', 'bayar_transfer', 'arisan_round_confirm',
]);

// Formulir satu layar penuh (HalamanForm): punya kepala dan tombol bawahnya sendiri.
const LAYAR_PENUH = new Set(['pinjaman_baru', 'pinjaman_edit', 'pinjaman_atas_nama', 'tarik_simpanan', 'tarik_atas_nama']);

export default function Modal() {
  const tunggu = useAppStore(s => s.kasStatus !== 'siap' && BUTUH_KAS.has(s.modal?.type));
  const closeModal = useAppStore(s => s.closeModal);
  if (!tunggu) return <IsiModal />;
  return (
    <div className="modal-bg" onClick={closeModal}>
      <div className="modal" role="dialog" aria-modal="true" onClick={e => e.stopPropagation()}>
        <KembaliTutupForm key="menunggu" onTutup={closeModal} hitungKlik={false} />
        <div className="modal-handle" />
        <PerluKas />
        <button type="button" className="btn-ghost btn-block" style={{ marginTop: 12 }} onClick={closeModal}>Tutup</button>
      </div>
    </div>
  );
}

function IsiModal() {
  const { 
    modal, closeModal, setModal, settings, wargaList, activeCommunityId,
    loans, payments, txns, withdrawals, arisans, familyGroups, setFamilyGroups
  } = useAppStore(useShallow(s => ({ modal: s.modal, closeModal: s.closeModal, setModal: s.setModal, settings: s.settings, wargaList: s.wargaList, activeCommunityId: s.activeCommunityId, loans: s.loans, payments: s.payments, txns: s.txns, withdrawals: s.withdrawals, arisans: s.arisans, familyGroups: s.familyGroups, setFamilyGroups: s.setFamilyGroups })));
  const { user } = useAuthStore();
  const store = useAppStore(useShallow(s => ({ activeCommunityId: s.activeCommunityId, addDawisCollectionItem: s.addDawisCollectionItem, addDawisCollectionItems: s.addDawisCollectionItems, addParticipant: s.addParticipant, bayarAngsuran: s.bayarAngsuran, addTxn: s.addTxn, applyCommittedBalanceTransaction: s.applyCommittedBalanceTransaction, applyCommittedFundTransfer: s.applyCommittedFundTransfer, approveLoan: s.approveLoan, cairkanLoan: s.cairkanLoan, dawisCollections: s.dawisCollections, editLoan: s.editLoan, funds: s.funds, getFin: s.getFin, importInitialLoan: s.importInitialLoan, isUsernameTakenGlobal: s.isUsernameTakenGlobal, loanDisbursements: s.loanDisbursements, markArisanWinner: s.markArisanWinner, normalizeUsername: s.normalizeUsername, refreshCommunityFromCloud: s.refreshCommunityFromCloud, rejectLoan: s.rejectLoan, restructureLoan: s.restructureLoan, setArisans: s.setArisans, setSettings: s.setSettings, setWargaList: s.setWargaList, setWargaListLocal: s.setWargaListLocal, startNewArisanRound: s.startNewArisanRound, submitLoan: s.submitLoan, loanUnlocks: s.loanUnlocks, submitWithdrawal: s.submitWithdrawal, transferReports: s.transferReports, unmarkArisanWinner: s.unmarkArisanWinner, loans: s.loans, settings: s.settings, txns: s.txns, withdrawals: s.withdrawals, arisans: s.arisans })));
  const finance = store.getFin();
  const effectiveCashByFund = Object.fromEntries((finance?.funds || []).map(fund => [
    fund.id,
    getFundEffectiveCash(fund.saldo, finance?.piutangByFund?.[fund.id]),
  ]));
  // 'kolektor' diperlakukan sama dengan koordinator (setoran masuk Kas Dawis), sama seperti AppLayout.
  const isKolektor = !!(user?.roles?.includes('koordinator') || user?.roles?.includes('kolektor'));
  const isAdmin = user?.roles?.includes('admin');
  const isBendahara = user?.roles?.includes('bendahara');
  // Saldo awal menanyakan tunai/bank bila Kas & Bank sudah berjalan, atau bila ini uang pertama komunitasnya.
  // Komunitas yang sudah punya catatan lain tidak dinyalakan dari satu kas, karena uang lainnya belum disebut.
  const bukaSaldoAwal = modal?.type === 'saldo_awal_admin';
  const kasBankAktif = isKasTunaiAktif(settings);
  const [kasBankSiap, setKasBankSiap] = useState(''); // komunitas yang tunai dan banknya sudah diisi
  useEffect(() => {
    if (!bukaSaldoAwal || !kasBankAktif) return undefined;
    let hidup = true;
    lihatKas(activeCommunityId).then(h => { if (hidup) setKasBankSiap(h.ok && h.siap ? activeCommunityId : ''); });
    return () => { hidup = false; };
  }, [bukaSaldoAwal, kasBankAktif, activeCommunityId]);
  const uangPertama = !(txns || []).some(t => !t?.tenant_id || t.tenant_id === activeCommunityId);
  const tanyaTempat = (kasBankAktif && kasBankSiap === activeCommunityId) || (uangPertama && (kasBankAktif || isAdmin));
  const coordinatorDawis = getUserEffectiveDawis(user, wargaList, familyGroups, activeCommunityId);
  const coordinatorUser = { ...user, dawis: coordinatorDawis };
  const [buktiCair, setBuktiCair] = useState('');
  const [caraCair, setCaraCair] = useState({ id: '', metode: '' }); // per pinjaman, supaya pilihan lama tidak terbawa
  const [confirmDialog, setConfirmDialog] = useState(null);
  const [menyimpan, setMenyimpan] = useState(false); // selama true, tombol Kembali HP tidak menutup dialog
  const requestTransactionConfirm = (message = 'Apakah Anda sudah yakin data transaksi ini benar dan siap disimpan?', onConfirm) => {
    if (!(isAdmin || isBendahara || isKolektor)) return onConfirm?.();
    setConfirmDialog({ message, onConfirm });
  };
  const saveLoanDisbursement = async (loanId, proof = '', metode = '') => {
    const result = await store.cairkanLoan(loanId, proof, metode);
    if (!result?.success) return alert(result?.msg || 'Pencairan gagal disimpan.');
    if (result.duplicate) alert('Pinjaman ini sudah dicairkan. Tidak ada transaksi pencairan baru.');
    closeModal();
  };

  const saveBalanceTransaction = async ({ tempatUang, ...payload }) => {
    const adaTempat = !!tempatUang && !tempatUang.nanti;
    const selectedFund = (store.funds || []).find(fund => fund.id === payload.fundId);
    const currentBalance = Number(selectedFund?.saldo) || 0;
    const nextBalance = getBalanceAfterAdjustment(currentBalance, payload.direction, payload.amount);
    const directionLabel = payload.direction === BALANCE_DIRECTIONS.OUT ? 'Dana Keluar' : 'Dana Masuk';
    const confirmed = window.confirm(
      payload.transactionType === BALANCE_TRANSACTION_TYPES.OPENING
        ? [
            'Simpan saldo awal ini?',
            '',
            `Kas: ${selectedFund?.nama || payload.fundId}`,
            `Nominal: ${fmt(payload.amount)}`,
            `Tanggal: ${fmtDateLong(payload.date)}`,
            ...(adaTempat ? [`Tunai: ${fmt(tempatUang.tunai)}`, `Bank: ${fmt(tempatUang.bank)}`] : []),
            '',
            'Saldo awal hanya bisa dicatat sekali untuk kas ini.',
          ].join('\n')
        : [
            'Simpan penyesuaian saldo ini ke ledger?',
            '',
            `Kas: ${selectedFund?.nama || payload.fundId}`,
            `Arah: ${directionLabel}`,
            `Nominal: ${fmt(payload.amount)}`,
            `Saldo sebelum: ${fmt(currentBalance)}`,
            `Saldo sesudah: ${fmt(nextBalance)}`,
          ].join('\n'),
    );
    if (!confirmed) return;

    const result = await postBalanceTransaction({
      ...payload,
      actor: {
        id: user?.account_id || user?.warga_id || user?.id || '',
        nama: user?.nama || user?.name || '',
        roles: user?.roles || [],
      },
      metadata: { source: 'admin_balance_transaction' },
    }, txns);

    store.applyCommittedBalanceTransaction?.(result?.transaction);

    // Saldonya sudah tersimpan. Gagal mencatat tempat uangnya tidak membatalkan saldo, cukup diisi lagi.
    let pesanTempat = '';
    if (adaTempat && !result?.duplicate) {
      const h = await simpanTempatUang(activeCommunityId, { id: crypto.randomUUID(), ...tempatUang, tambah: true });
      if (!h?.ok) pesanTempat = 'Saldo tersimpan, tetapi tunai dan banknya belum. Isi lagi di daftar kas atau di Dashboard, Kas & Bank.';
    }

    let refreshFailed = false;
    try {
      const refreshResult = await store.refreshCommunityFromCloud(activeCommunityId);
      refreshFailed = refreshResult?.success === false;
    } catch (error) {
      console.warn('[Balance Transaction] Saved, but refresh failed:', error);
      refreshFailed = true;
    }
    // Dibuka dari kartu Mulai: kembali ke daftar kas supaya kas berikutnya bisa langsung diisi.
    if (modal.data?.kembali && !refreshFailed) {
      useAppStore.getState().setToast(pesanTempat || `Saldo awal ${selectedFund?.nama || 'kas'} tersimpan`, pesanTempat ? 'error' : 'success');
      setModal(modal.data.kembali);
      return;
    }
    setModal({
      type: 'success_msg',
      msg: result?.duplicate
        ? 'Transaksi sudah pernah diproses.'
        : refreshFailed
          ? 'Transaksi berhasil disimpan. Data tampilan belum diperbarui; silakan muat ulang halaman.'
          : pesanTempat || 'Transaksi saldo berhasil disimpan.',
    });
  };

  const saveFundTransfer = async (payload) => {
    const sourceFund = (finance?.funds || []).find(fund => fund.id === payload.sourceFundId);
    const targetFund = (finance?.funds || []).find(fund => fund.id === payload.targetFundId);
    const sourceEffectiveCash = Number(effectiveCashByFund[payload.sourceFundId]) || 0;
    const amount = Number(payload.amount) || 0;
    const confirmed = window.confirm([
      'Transfer antar kas ini?',
      '',
      `Dari: ${sourceFund?.nama || payload.sourceFundId}`,
      `Ke: ${targetFund?.nama || payload.targetFundId}`,
      `Nominal: ${fmt(amount)}`,
      `Kas efektif asal sebelum: ${fmt(sourceEffectiveCash)}`,
      `Kas efektif asal sesudah: ${fmt(sourceEffectiveCash - amount)}`,
      `Saldo tujuan sesudah: ${fmt((Number(targetFund?.saldo) || 0) + amount)}`,
    ].join('\n'));
    if (!confirmed) return;

    const result = await postFundTransfer({
      ...payload,
      sourceEffectiveCash,
      actor: {
        id: user?.account_id || user?.warga_id || user?.id || '',
        nama: user?.nama || user?.name || '',
        roles: user?.roles || [],
      },
      metadata: { source: 'admin_fund_transfer' },
    });

    store.applyCommittedFundTransfer?.(result);

    let refreshFailed = false;
    try {
      const refreshResult = await store.refreshCommunityFromCloud(activeCommunityId);
      refreshFailed = refreshResult?.success === false;
    } catch (error) {
      console.warn('[Fund Transfer] Saved, but refresh failed:', error);
      refreshFailed = true;
    }
    setModal({
      type: 'success_msg',
      msg: result?.duplicate
        ? 'Transfer ini sudah pernah diproses.'
        : refreshFailed
          ? 'Transfer berhasil disimpan. Saldo lokal sudah diperbarui; sinkronisasi cloud dapat dilanjutkan dengan memuat ulang halaman.'
          : 'Transfer antar kas berhasil disimpan.',
    });
  };

  const saveOtherIncome = async (data) => {
    const metadata = {
      source: 'admin_other_income',
      entry_source: 'ADMIN_MANUAL',
      payment_method: data.metode || 'cash',
      ...(data.jenisPenerimaan === 'DONASI' ? {
        kontribusi: { jenis: 'DONASI', status: 'TERVERIFIKASI' },
      } : {}),
      // Khusus masjid (InfaqForm). Komunitas lain tidak mengirim ini, jadi tetap ke Dana Lain-Lain.
      ...(data.income_category ? { income_category: data.income_category } : {}),
    };
    await postFinancialTransaction({
      tenantId: activeCommunityId,
      transactionType: 'LAIN_LAIN',
      direction: 'MASUK',
      fundId: data.dana || 'LL',
      amount: data.jumlah,
      date: data.tgl,
      description: data.ket,
      proof: data.bukti,
      wargaId: data.warga_id || null,
      actor: {
        id: user?.account_id || user?.warga_id || user?.id || '',
        nama: user?.nama || user?.name || '',
        roles: user?.roles || [],
      },
      metadata,
    });
    await store.refreshCommunityFromCloud(activeCommunityId);
  };
  const closeConfirmDialog = () => setConfirmDialog(null);
  const runConfirmedAction = async () => {
    const action = confirmDialog?.onConfirm;
    closeConfirmDialog();
    setMenyimpan(true);
    try {
      await action?.();
    } catch (error) {
      alert(error?.message || 'Transaksi gagal disimpan.');
    } finally {
      setMenyimpan(false);
    }
  };

  // Filter daftar warga berdasarkan role untuk form transaksi
  const allowedWargaList = (isAdmin || isBendahara) 
    ? wargaList 
    : isKolektor 
      ? wargaList.filter(w => getEffectiveDawis(w, familyGroups, wargaList) === coordinatorDawis)
      : wargaList.filter(w => w.id === (user?.id || user?.warga_id));

  if (!modal) return null;
  if (modal.type === 'multi_dawis') {
    if (!ADMIN_MULTI_PAYMENT_ENABLED || !isKolektor || isAdmin || isBendahara) return null;
    return (
      <AdminMultiPaymentPage
        mode="dawis"
        tenantId={activeCommunityId}
        user={user}
        settings={settings}
        wargaList={allowedWargaList}
        familyGroups={familyGroups}
        txns={txns}
        transferReports={store.transferReports}
        dawisCollections={store.dawisCollections}
        arisans={arisans}
        onSaveDawis={rows => store.addDawisCollectionItems(rows.map(row => ({ ...row, dawis: coordinatorDawis })), coordinatorUser)}
        onClose={closeModal}
      />
    );
  }
  if (modal.type === 'pengeluaran' && ADMIN_MULTI_PAYMENT_ENABLED && (isAdmin || isBendahara)) {
    // Dana Keluar halaman penuh (ANALISIS-UIUX-DANA-KELUAR-2026-12-12.md). Penyimpanan sama dengan form lama.
    const saveExpenseTypes = (update) => store.setSettings(previous => ({
      ...previous,
      jenis_pengeluaran: update(previous?.jenis_pengeluaran || []),
    }));
    return (
      <AdminPengeluaranPage
        settings={settings}
        tenantId={activeCommunityId}
        funds={store.funds}
        fin={store.getFin()}
        txns={txns}
        expenseTypes={isMasjid(settings) ? jenisKeluarMasjid(settings?.jenis_pengeluaran) : (settings?.jenis_pengeluaran || [])}
        contohJenis={isMasjid(settings) ? 'Contoh: Honor marbot' : undefined}
        cekAnggaran={isMasjid(settings) ? (jenisNama, jumlah) => infoAnggaran({ anggaran: dataMasjid(settings).anggaran, txns, tahun: new Date().getFullYear(), jenisNama, jumlah }) : undefined}
        user={user}
        onAddExpenseType={category => saveExpenseTypes(list => [...list.filter(item => item?.id !== category.id), category])}
        onUpdateExpenseType={category => saveExpenseTypes(list => [...list.filter(item => item?.id !== category.id), category])}
        onDeleteExpenseType={category => saveExpenseTypes(list => [...list.filter(item => item?.id !== category.id), { ...category, aktif: false }])}
        onSave={d => store.addTxn('PENGELUARAN', d.dana, d.jumlah, d.ket, d.tgl, null, 'reguler', null, d.bukti, {
          metode: d.metode,
          metadata: { expense_category: d.expense_category },
          input_by: {
            id: user?.warga_id || user?.id || user?.account_id || user?.hp || '',
            nama: user?.nama || user?.name || user?.username || (isAdmin ? 'Administrator' : 'Bendahara'),
            roles: user?.roles || [],
          },
        })}
        onClose={closeModal}
      />
    );
  }
  if (modal.type === 'multi_admin') {
    if (!ADMIN_MULTI_PAYMENT_ENABLED || !(isAdmin || isBendahara)) return null;
    return (
      <AdminMultiPaymentPage
        tenantId={activeCommunityId}
        user={user}
        settings={settings}
        wargaList={wargaList}
        familyGroups={familyGroups}
        txns={txns}
        loans={loans}
        payments={payments}
        transferReports={store.transferReports}
        dawisCollections={store.dawisCollections}
        arisans={arisans}
        initialWargaId={modal.wargaId || ''}
        onRefresh={() => store.refreshCommunityFromCloud(activeCommunityId)}
        onClose={closeModal}
      />
    );
  }
  const explicitCloseTypes = new Set([
    'iuran',
    'simpanan',
    'setor_simpanan',
    'angsuran_pilih',
    'pengeluaran',
    'lainlain',
    'saldo_awal_admin',
    'penyesuaian_saldo_admin',
    'transfer_dana_admin',
    'pinjaman_baru',
    'pinjaman_edit',
    'pinjaman_awal',
    'tabungan_lama',
    'pinjaman_detail',
    'tarik_simpanan',
    'pinjaman_atas_nama',
    'tarik_atas_nama',
    'warga_form',
    'bayar_transfer',
  ]);
  const closeFromBackdrop = () => {
    if (explicitCloseTypes.has(modal.type)) return;
    closeModal();
  };
  const mobileSafeTypes = new Set(['iuran', 'simpanan', 'pinjaman_atas_nama', 'tarik_atas_nama', 'setor_simpanan', 'angsuran_pilih', 'pengeluaran', 'lainlain', 'saldo_awal_admin', 'penyesuaian_saldo_admin', 'transfer_dana_admin', 'tarik_simpanan', 'pinjaman_detail', 'pinjaman_awal', 'tabungan_lama']);
  const penuh = LAYAR_PENUH.has(modal.type);
  const modalClassName = penuh ? 'hf-kotak' : [
    'modal',
    modal.type === 'iuran' ? 'modal-iuran' : '',
    modal.type === 'angsuran_pilih' ? 'modal-angsuran-pilih' : '',
    mobileSafeTypes.has(modal.type) ? 'modal-mobile-safe' : '',
  ].filter(Boolean).join(' ');
  const modalBgClassName = penuh ? 'hf-latar' : [
    'modal-bg',
    mobileSafeTypes.has(modal.type) ? 'modal-bg-mobile-safe' : '',
  ].filter(Boolean).join(' ');

  return (
    <div className={modalBgClassName} onClick={closeFromBackdrop}>
      <div className={modalClassName} data-sibuk={menyimpan} onClick={e => e.stopPropagation()}>
        <KembaliTutupForm key={modal.type || 'isi'} onTutup={closeModal} hitungKlik={explicitCloseTypes.has(modal.type) && modal.type !== 'pinjaman_detail' && !modal.type.endsWith('_atas_nama')} />
        {!penuh && <div className="modal-handle" />}

        {/* Generic Content Support */}
        {modal.content && (
          <div style={{ padding: '0 4px' }}>
            {modal.content}
          </div>
        )}

        {modal.type === 'masuk_pilih' && (
          <MasukPilihForm
            setModal={setModal}
            closeModal={closeModal}
            isKolektor={isKolektor}
            isAdmin={isAdmin}
            isBendahara={isBendahara}
            settings={settings}
          />
        )}

        {modal.type === 'saldo_awal_admin' && FINANCIAL_BALANCE_ADMIN_ENABLED && (isAdmin || isBendahara) && (
          <BalanceTransactionForm
            mode={BALANCE_TRANSACTION_TYPES.OPENING}
            tenantId={activeCommunityId}
            funds={store.funds}
            settings={settings}
            transactions={txns}
            initialFundId={modal.data?.fundId || ''}
            initialDate={modal.data?.tanggal || ''}
            tanyaTempat={tanyaTempat}
            onSubmit={saveBalanceTransaction}
            onClose={modal.data?.kembali ? () => setModal(modal.data.kembali) : closeModal}
          />
        )}

        {modal.type === 'penyesuaian_saldo_admin' && FINANCIAL_BALANCE_ADMIN_ENABLED && (isAdmin || isBendahara) && (
          <BalanceTransactionForm
            mode={BALANCE_TRANSACTION_TYPES.RECONCILIATION}
            tenantId={activeCommunityId}
            funds={store.funds}
            settings={settings}
            transactions={txns}
            onSubmit={saveBalanceTransaction}
            onClose={closeModal}
          />
        )}

        {modal.type === 'transfer_dana_admin' && FUND_TRANSFER_ENABLED && (isAdmin || isBendahara) && (
          <FundTransferForm
            tenantId={activeCommunityId}
            funds={finance?.funds || []}
            effectiveCashByFund={effectiveCashByFund}
            onSubmit={saveFundTransfer}
            onClose={closeModal}
          />
        )}

        {modal.type === 'iuran' && (
          <IuranForm
            settings={settings} wargaList={allowedWargaList} txns={txns} transferReports={store.transferReports} familyGroups={familyGroups} dawisCollections={store.dawisCollections}
            arisans={arisans}
              requestConfirmSave={(save) => requestTransactionConfirm('Apakah Anda sudah yakin data iuran ini benar dan siap disimpan?', save)}
            onSubmit={async (d) => {
              if (isKolektor && !(isAdmin || isBendahara)) {
                const result = store.addDawisCollectionItem({ ...d, itemType: 'iuran', dawis: coordinatorDawis }, coordinatorUser);
                if (!result?.success) alert(result?.msg || 'Gagal menyimpan ke Kas Dawis');
                return;
              }
              store.addTxn('IURAN', d.dana, d.jumlah, d.ket, d.tgl, d.warga_id || null, 'reguler', d.bulan, d.bukti || '', {
                metode: d.metode || 'cash',
                arisan_id: d.arisan_id || null,
                round_no: d.round_no || null,
                metadata: { ...(d.metadata || {}), entry_source: 'ADMIN_MANUAL', payment_method: d.metode || 'cash' },
              });
            }}
            onSubmitMany={(rows) => {
              if (isKolektor && !(isAdmin || isBendahara)) {
                const result = store.addDawisCollectionItems(
                  rows.map(row => ({ ...row, itemType: 'iuran', dawis: coordinatorDawis })),
                  coordinatorUser
                );
                if (!result?.success) alert(result?.msg || 'Gagal menyimpan ke Kas Dawis');
                return;
              }
              rows.forEach(d => {
                store.addTxn('IURAN', d.dana, d.jumlah, d.ket, d.tgl, d.warga_id || null, 'reguler', d.bulan, d.bukti || '', {
                  metode: d.metode || 'cash',
                  arisan_id: d.arisan_id || null,
                  round_no: d.round_no || null,
                  metadata: { ...(d.metadata || {}), entry_source: 'ADMIN_MANUAL', payment_method: d.metode || 'cash' },
                });
              });
            }}
            onClose={closeModal}
          />
        )}

        {modal.type === 'simpanan' && (
          <SimpananForm
            wargaList={allowedWargaList}
            onSubmit={(d) => requestTransactionConfirm('Apakah Anda sudah yakin data simpanan ini benar dan siap disimpan?', () => { store.addTxn('SIMPANAN', 'SP', d.jumlah, d.ket, d.tgl, d.warga_id, d.jenis_simpanan, null, d.bukti || '', { metode: d.metode || 'cash', metadata: { entry_source: 'ADMIN_MANUAL', payment_method: d.metode || 'cash' } }); closeModal(); })}
            onClose={closeModal}
          />
        )}

        {modal.type === 'setor_simpanan' && (
          <SimpananForm
            wargaList={wargaList.filter(w => w.id === (user?.id || user?.warga_id))}
            onSubmit={(d) => requestTransactionConfirm('Apakah Anda sudah yakin data setoran simpanan ini benar dan siap disimpan?', () => { store.addTxn('SIMPANAN', 'SP', d.jumlah, d.ket || 'Setoran simpanan', d.tgl, user?.id || user?.warga_id, d.jenis_simpanan, null, d.bukti || '', { metode: d.metode || 'cash', metadata: { entry_source: (isAdmin || isBendahara) ? 'ADMIN_MANUAL' : 'WARGA_SELF_SERVICE', payment_method: d.metode || 'cash' } }); closeModal(); })}
            onClose={closeModal}
          />
        )}

        {modal.type === 'angsuran_pilih' && (
          <AngsuranPilihForm
            loans={loans}
            setModal={setModal}
            onClose={closeModal}
          />
        )}

        {modal.type === 'pengeluaran' && (
          <PengeluaranForm
            funds={store.funds}
            fin={store.getFin()}
            txns={txns}
            expenseTypes={settings?.jenis_pengeluaran || []}
            onAddExpenseType={(category) => store.setSettings(previous => ({
              ...previous,
              jenis_pengeluaran: [
                ...(previous?.jenis_pengeluaran || []).filter(item => item?.id !== category.id),
                category,
              ],
            }))}
            onUpdateExpenseType={(category) => store.setSettings(previous => ({
              ...previous,
              jenis_pengeluaran: [
                ...(previous?.jenis_pengeluaran || []).filter(item => item?.id !== category.id),
                category,
              ],
            }))}
            onDeleteExpenseType={(category) => store.setSettings(previous => ({
              ...previous,
              jenis_pengeluaran: [
                ...(previous?.jenis_pengeluaran || []).filter(item => item?.id !== category.id),
                { ...category, aktif: false },
              ],
            }))}
            onSubmit={(d) => requestTransactionConfirm('Apakah Anda sudah yakin data pengeluaran ini benar dan siap disimpan?', () => {
              store.addTxn('PENGELUARAN', d.dana, d.jumlah, d.ket, d.tgl, null, 'reguler', null, d.bukti, {
                metode: d.metode,
                metadata: { expense_category: d.expense_category },
                input_by: {
                  id: user?.warga_id || user?.id || user?.account_id || user?.hp || '',
                  nama: user?.nama || user?.name || user?.username || (isAdmin ? 'Administrator' : 'Bendahara'),
                  roles: user?.roles || [],
                },
              });
              closeModal();
            })}
            onClose={closeModal}
          />
        )}

        {modal.type === 'lainlain' && isMasjid(settings) && (isAdmin || isBendahara) && (
          <InfaqForm
            dana={danaMasjid({ funds: store.funds, txns, settings })}
            wargaList={(wargaList || []).filter(w => w.aktif !== false && w.status !== 'pending_join')}
            sebutan={settings?.sebutan_anggota || 'Jamaah'}
            onSubmit={d => requestTransactionConfirm(`Simpan ${d.income_category.name} ${fmt(d.jumlah)} ke dana ${store.funds.find(f => f.id === d.dana)?.nama || d.dana}?`, async () => {
              await saveOtherIncome(d);
              closeModal();
            })}
            onPilihDana={() => setModal({ type: 'dana_masjid', content: <DanaMasjidSheet /> })}
            onClose={closeModal}
          />
        )}

        {modal.type === 'lainlain' && !(isMasjid(settings) && (isAdmin || isBendahara)) && (
          <LainLainForm
            wargaList={allowedWargaList}
            onSubmit={(d) => requestTransactionConfirm('Apakah Anda sudah yakin data penerimaan lain-lain ini benar dan siap disimpan?', async () => {
              if (isKolektor && !(isAdmin || isBendahara)) {
                const result = store.addDawisCollectionItem({
                  itemType: 'lain_lain',
                  dawis: coordinatorDawis,
                  dana: 'LL',
                  jumlah: d.jumlah,
                  ket: d.ket,
                  label: 'Lain-lain',
                  tgl: d.tgl,
                  warga_id: d.warga_id || null,
                  bukti: d.bukti || '',
                  metode: d.metode || 'cash',
                }, coordinatorUser);
                if (!result?.success) return alert(result?.msg || 'Gagal menyimpan ke Kas Dawis');
                closeModal();
                return;
              }
              if (FINANCIAL_TRANSACTION_RPC_ENABLED && (isAdmin || isBendahara)) {
                await saveOtherIncome(d);
              } else {
                store.addTxn('LAIN_LAIN', 'LL', d.jumlah, d.ket, d.tgl, d.warga_id || null, 'reguler', null, d.bukti || '', {
                  metode: d.metode || 'cash',
                  metadata: {
                    source: 'admin_other_income',
                    entry_source: 'ADMIN_MANUAL',
                    payment_method: d.metode || 'cash',
                    ...(d.jenisPenerimaan === 'DONASI' ? {
                      kontribusi: { jenis: 'DONASI', status: 'TERVERIFIKASI' },
                    } : {}),
                  },
                });
              }
              closeModal();
            })}
            onClose={closeModal}
          />
        )}

        {modal.type === 'pinjaman_baru' && (
          <PinjamanForm
            user={user} settings={settings} fin={store.getFin()}
            terapkanAturan
            saldoTabungan={Number(modal.saldoTabungan) || 0}
            onSubmit={(d) => {
              const res = store.submitLoan(d, user);
              if (res?.success === false) return;
              notifyApprovers({
                tenantId: activeCommunityId,
                sender: user,
                roles: settings?.approval_2tahap ? ['admin'] : ['admin', 'bendahara'],
                title: 'Pengajuan Pinjaman Baru',
                body: `${user?.nama || 'Warga'} mengajukan pinjaman dan menunggu approval.`,
                url: '/simpan-pinjam',
              });
              closeModal();
            }}
            onClose={closeModal}
          />
        )}

        {modal.type === 'pinjaman_atas_nama' && bisaAjukanPinjamanWarga(user) && (
          <AjukanAtasNama
            jenis="pinjaman" settings={settings} fin={store.getFin()} wargaList={wargaList}
            loans={loans} payments={payments} loanUnlocks={store.loanUnlocks} txns={txns} familyGroups={familyGroups}
            onSubmit={(d, warga) => {
              const res = store.submitLoan({ ...d, keterangan: catatanPengurus(d.keterangan, user) }, warga);
              if (res?.success === false) return;
              notifyApprovers({
                tenantId: activeCommunityId,
                sender: user,
                roles: settings?.approval_2tahap ? ['admin'] : ['admin', 'bendahara'],
                title: 'Pengajuan Pinjaman Baru',
                body: `${user?.nama || 'Pengurus'} mengajukan pinjaman atas nama ${warga.nama} dan menunggu approval.`,
                url: '/simpan-pinjam',
              });
              setModal({ type: 'success_msg', msg: `Pengajuan pinjaman ${warga.nama} tersimpan. Saldo belum berubah. Setelah disetujui, pinjaman dicairkan dari halaman Pinjaman.` });
            }}
            onClose={closeModal}
          />
        )}

        {modal.type === 'tarik_atas_nama' && bisaAjukanPenarikanWarga(user) && (
          <AjukanAtasNama
            jenis="penarikan" settings={settings} fin={store.getFin()} wargaList={wargaList}
            txns={txns} withdrawals={withdrawals} familyGroups={familyGroups}
            onSubmit={(d, warga) => requestTransactionConfirm(`Ajukan penarikan tabungan ${fmt(+d.jumlah)} atas nama ${warga.nama}?`, () => {
              const res = store.submitWithdrawal(d.target_id, d.target_nama, d.jumlah, catatanPengurus(d.ket, user), d.metode, d.nama_rek, d.no_rek, d.bank, d.allocation, d.jenis_simpanan);
              if (res?.success === false) return;
              notifyApprovers({
                tenantId: activeCommunityId,
                sender: user,
                roles: ['admin', 'bendahara'],
                title: 'Pengajuan Penarikan Simpanan',
                body: `${user?.nama || 'Pengurus'} mengajukan penarikan simpanan atas nama ${warga.nama}.`,
                url: '/transaksi',
              });
              setModal({ type: 'success_msg', msg: `Pengajuan penarikan ${warga.nama} tersimpan. Saldo belum berubah. Admin menyetujui, lalu bendahara mencairkannya di halaman Transaksi.` });
            })}
            onClose={closeModal}
          />
        )}

        {modal.type === 'pinjaman_edit' && (
          <PinjamanForm
            user={user} settings={settings} fin={store.getFin()}
            data={modal.data}
            onSubmit={(d) => { store.editLoan(modal.data.id, d); closeModal(); }}
            onClose={closeModal}
          />
        )}

        {modal.type === 'pinjaman_awal_info' && (
          <div>
            <h2 style={{ fontSize: 16, fontWeight: 900, marginBottom: 8, color: '#0f172a' }}>
              Input Pinjaman Awal
            </h2>
            <p style={{ fontSize: 13, color: '#475569', lineHeight: 1.65, margin: '0 0 12px' }}>
              Menu ini hanya untuk mencatat pinjaman yang sudah aktif sebelum komunitas mulai memakai DANAWARGA.
              Untuk pinjaman baru setelah aplikasi digunakan, gunakan alur Pengajuan Pinjaman agar approval,
              pencairan, angsuran, dan riwayatnya tercatat rapi.
            </p>
            <div style={{ background: '#fff7ed', border: '1px solid #fed7aa', color: '#9a3412', borderRadius: 12, padding: 12, fontSize: 12, lineHeight: 1.55, fontWeight: 700, marginBottom: 16 }}>
              Gunakan hanya untuk migrasi data awal atau koreksi saldo pinjaman sebelum sistem dipakai.
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
              <button className="btn-ghost" onClick={closeModal}>Batal</button>
              <button className="btn-primary" onClick={() => setModal({ type: 'pinjaman_awal' })}>
                Lanjut Input
              </button>
            </div>
          </div>
        )}

        {modal.type === 'pinjaman_awal' && (
          <PinjamanAwalForm
            wargaList={wargaList}
            jasaAdminAktif={settings?.admin_fee_aktif === true}
            onSubmit={async (d) => {
              const res = await store.importInitialLoan(d);
              if (!res?.success) return res;
              useAppStore.getState().setToast(`Pinjaman ${res.loan.nama_peminjam} tercatat`);
              if (modal.data?.kembali) setModal(modal.data.kembali); else closeModal();
              return res;
            }}
            onClose={modal.data?.kembali ? () => setModal(modal.data.kembali) : closeModal}
          />
        )}

        {modal.type === 'tabungan_lama' && isAdmin && (
          <TabunganLamaForm
            wargaList={wargaList} txns={txns} tanggal={modal.data?.tanggal || todayStr()} nolAwal={readOnboardingFlags(activeCommunityId).spNol || []}
            onSubmit={async (d) => {
              // Rp 0 tidak dicatat sebagai transaksi, cukup ditandai supaya namanya tidak ditanyakan lagi.
              const nol = (readOnboardingFlags(activeCommunityId).spNol || []).filter(id => id !== d.warga_id);
              if (d.jumlah === 0) {
                writeOnboardingFlags(activeCommunityId, { spNol: [...nol, d.warga_id] });
                useAppStore.getState().setToast('Ditandai tidak punya tabungan');
                return { ok: true };
              }
              const h = await simpanTabunganLama(activeCommunityId, { ...d, tanggal: modal.data?.tanggal || todayStr(), user });
              if (h.ok) {
                writeOnboardingFlags(activeCommunityId, { spNol: nol });
                useAppStore.getState().setToast('Tabungan tercatat');
              }
              return h;
            }}
            onClose={modal.data?.kembali ? () => setModal(modal.data.kembali) : closeModal}
          />
        )}

        {modal.type === 'pinjaman_detail' && (
          <PinjamanDetail
            loan={loans.find(l => l.id === modal.id)}
            payments={payments} fin={store.getFin()}
            isAdmin={isAdmin} isBendahara={isBendahara}
            settings={settings}
            onApprove={() => { store.approveLoan(modal.id, false); closeModal(); }}
            onApproveBendahara={() => { store.approveLoan(modal.id, true); closeModal(); }}
            onReject={(alasan) => { store.rejectLoan(modal.id, alasan); closeModal(); }}
            onPayment={(d) => requestTransactionConfirm('Apakah Anda sudah yakin data pembayaran angsuran ini benar dan siap disimpan?', async () => {
              const result = await store.bayarAngsuran(modal.id, d);
              if (!result?.success) return alert(result?.msg || 'Angsuran gagal disimpan.');
              if (result.duplicate) alert('Angsuran ini sudah tercatat. Tidak ada pembayaran baru.');
              closeModal();
            })}
            onOpenMultiPayment={ADMIN_MULTI_PAYMENT_ENABLED && (isAdmin || isBendahara)
              ? () => setModal({ type: 'multi_admin', wargaId: loans.find(l => l.id === modal.id)?.warga_id || '' })
              : undefined}
            onCairkan={() => requestTransactionConfirm('Apakah Anda sudah yakin pencairan pinjaman ini benar dan siap diproses?', () => saveLoanDisbursement(modal.id))}
            onRestructure={(d) => requestTransactionConfirm('Apakah Anda sudah yakin ingin mengubah skema pembayaran pinjaman ini?', () => {
              const res = store.restructureLoan(modal.id, d);
              if (!res?.success) return alert(res?.msg || 'Gagal mengubah skema pembayaran');
              closeModal();
            })}
            onClose={closeModal}
          />
        )}

        {modal.type === 'pinjaman_tolak' && (
          <div style={{ padding: '10px 0' }}>
            <h2 style={{ fontSize: 16, fontWeight: 700, marginBottom: 4, color: '#b91c1c' }}>⛔ Tolak Pengajuan</h2>
            <p style={{ fontSize: 12, color: '#64748b', marginBottom: 16 }}>Sampaikan alasan penolakan kepada warga.</p>
            <textarea 
              autoFocus
              id="alasan-tolak"
              placeholder="Contoh: Saldo kas tidak mencukupi / Data penjamin tidak valid"
              rows={4}
              style={{ width: '100%', padding: '12px', fontSize: 14, border: '2px solid #fee2e2', borderRadius: 12, outline: 'none', fontFamily: 'inherit', boxSizing: 'border-box', marginBottom: 16 }}
            />
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
              <button className="btn-ghost" onClick={closeModal}>Batal</button>
              <button 
                className="btn-primary" 
                style={{ background: '#dc2626' }}
                onClick={() => {
                  const val = document.getElementById('alasan-tolak').value;
                  if (!val.trim()) return alert('Masukkan alasan penolakan');
                  store.rejectLoan(modal.id, val);
                  closeModal();
                }}
              >
                Tolak
              </button>
            </div>
          </div>
        )}

        {modal.type === 'pinjaman_cairkan' && (() => {
          const loan = loans.find(l => l.id === modal.id);
          const bukti = buktiCair;
          const setBukti = setBuktiCair;
          const wajibTransfer = wajibTransferPinjaman(loan?.jumlah, settings);
          const cara = caraCair.id === modal.id ? caraCair.metode : '';
          const handleFile = async (e) => {
            const file = e.target.files[0];
            if (!file) return;
            try {
              const media = await uploadImage(file, { folder: 'danawarga/pinjaman', maxW: 1000, maxH: 1000 });
              setBukti(media);
            } catch { alert('Gagal mengupload gambar'); }
          };
          return (
            <div style={{ padding: '10px 0' }}>
              <h2 style={{ fontSize: 16, fontWeight: 700, marginBottom: 4, color: '#15803d' }}>💸 Cairkan Dana Pinjaman</h2>
              <p style={{ fontSize: 12, color: '#64748b', marginBottom: 16 }}>Siapkan bukti transfer atau dokumentasi penyerahan tunai.</p>
              
              <div className="card" style={{ background: '#f0fdf4', border: '1px solid #bcf0da', padding: 12, marginBottom: 16 }}>
                {(() => {
                  const jasaPotong = loan?.admin_fee_dipotong === true && !loan?.admin_fee_lunas ? (Number(loan?.admin_fee) || 0) : 0;
                  if (jasaPotong <= 0) return (<>
                    <div style={{ fontSize: 11, color: '#15803d', fontWeight: 700 }}>NOMINAL PENCAIRAN:</div>
                    <div style={{ fontSize: 20, fontWeight: 900, color: '#166534' }}>{fmt(loan?.jumlah || 0)}</div>
                  </>);
                  return (<>
                    <div style={{ fontSize: 11, color: '#15803d', fontWeight: 700 }}>SERAHKAN / TRANSFER KE PEMINJAM:</div>
                    <div style={{ fontSize: 20, fontWeight: 900, color: '#166534' }}>{fmt(Math.max(0, (Number(loan?.jumlah) || 0) - jasaPotong))}</div>
                    <div style={{ fontSize: 11, color: '#166534', marginTop: 6, lineHeight: 1.5 }}>
                      Pokok pinjaman {fmt(loan?.jumlah || 0)} − jasa admin {fmt(jasaPotong)} (dipotong saat cair, masuk kas Jasa Admin).
                      Peminjam tetap mencicil {fmt(loan?.jumlah || 0)}.
                    </div>
                  </>);
                })()}
              </div>

              <PilihCaraCair value={cara} onChange={metode => setCaraCair({ id: modal.id, metode })} diminta={loan?.metode} wajibTransfer={wajibTransfer} />

              <div className="field">
                <label className="lbl">Upload Bukti (Kamera/Galeri)</label>
                <input type="file" accept="image/*" onChange={handleFile} style={{ display: 'none' }} id="up-bukti-cair" />
                <button 
                  onClick={() => document.getElementById('up-bukti-cair').click()}
                  style={{ width: '100%', padding: '16px', border: '2px dashed #16a34a', borderRadius: 12, background: bukti ? '#f0fdf4' : '#fff', color: '#16a34a', fontWeight: 700, cursor: 'pointer' }}
                >
                  {bukti ? '✅ Bukti Terpilih (Ganti?)' : '📷 Ambil Foto / Pilih File'}
                </button>
                {bukti && <img src={resolveImageUrl(bukti, 'thumb')} style={{ width: '100%', height: 120, objectFit: 'cover', borderRadius: 8, marginTop: 10, border: '1px solid #e2e8f0' }} />}
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginTop: 20 }}>
                <button className="btn-ghost" onClick={closeModal}>Batal</button>
                <button 
                  className="btn-primary" 
                  style={{ background: '#16a34a' }}
                  disabled={!!store.loanDisbursements[modal.id]}
                  onClick={() => {
                    if (!metodeSah(cara)) return alert(PESAN_METODE);
                    if (!bukti) return alert('Mohon upload bukti pencairan (foto/struk)');
                    requestTransactionConfirm('Apakah Anda sudah yakin pencairan pinjaman ini benar dan siap disimpan?', () => saveLoanDisbursement(modal.id, bukti, cara));
                  }}
                >
                  {store.loanDisbursements[modal.id] ? 'Memproses...' : 'Konfirmasi'}
                </button>
              </div>
            </div>
          );
        })()}

        {modal.type === 'tarik_simpanan' && (
          <TarikSimpananForm
            saldo={modal.saldo} user={user} fin={store.getFin()}
            txns={txns} withdrawals={withdrawals} familyGroups={familyGroups} wargaList={wargaList}
            onSubmit={(d) => {
              const res = store.submitWithdrawal(d.target_id, d.target_nama, d.jumlah, d.ket, d.metode, d.nama_rek, d.no_rek, d.bank, d.allocation, d.jenis_simpanan);
              if (res?.success === false) return;
              notifyApprovers({
                tenantId: activeCommunityId,
                sender: user,
                roles: ['admin', 'bendahara'],
                title: 'Pengajuan Penarikan Simpanan',
                body: `${d.target_nama || user?.nama || 'Warga'} mengajukan penarikan simpanan.`,
                url: '/transaksi',
              });
              closeModal();
            }}
            onClose={closeModal}
          />
        )}

        {modal.type === 'iuran_warga' && modal.data && (
          <IuranWargaModal warga={modal.data} txns={txns} settings={settings} onClose={closeModal} />
        )}

        {modal.type === 'warga_form' && (
          <WargaForm
            data={modal.data} settings={settings}
            isAdmin={isAdmin}
            isSelf={!!modal.data?.id && (
              modal.data.id === user?.warga_id
              || modal.data.id === user?.id
              || (!!user?.account_id && modal.data.account_id === user.account_id)
            )}
            editScope={modal.scope || 'community'}
            mulaiTanpaAplikasi={modal.tanpaAplikasi === true}
            bagian={modal.bagian}
            familyGroups={familyGroups}
            wargaList={wargaList}
            onSubmit={async (d, isiAwal, percobaanWarga) => {
              const isFamilyAdminScope = modal.scope === 'family_admin';
              if (isFamilyAdminScope && !isAdmin) {
                const userId = user?.warga_id || user?.id;
                const family = (familyGroups || []).find(f =>
                  f.admin_id === userId &&
                  (f.anggota || []).some(a => a.id === modal.data?.id && a.status === 'active')
                );

                if (!family) {
                  alert('Anda hanya bisa mengedit anggota keluarga sendiri.');
                  return;
                }

                store.setWargaList(p => p.map(w => w.id === modal.data.id ? {
                  ...w,
                  nama: d.nama,
                  alamat: d.alamat,
                  hp2: d.hp2,
                  foto: d.foto,
                } : w));
                closeModal();
                return;
              }

              // Tambah/edit warga komunitas (termasuk username, peran, reset password) hanya admin.
              if (!isAdmin) {
                alert('Hanya admin yang bisa menambah atau mengubah data warga.');
                return;
              }

              const isPenabungOnly = (d.roles || []).includes('penabung') && !(d.roles || []).includes('warga');
              const cleanUsername = store.normalizeUsername(d.hp);
              const cleanPhone = isPenabungOnly ? '' : store.normalizeUsername(d.hp2);
              const usernameChanged = !!modal.data?.id && !!cleanUsername && hasUsernameChanged(modal.data.hp, cleanUsername);
              const shouldValidateGlobalUsername = shouldValidateUsernameForWargaSave({
                wargaId: modal.data?.id,
                previousUsername: modal.data?.hp,
                nextUsername: cleanUsername,
              });
              // Edit warga: password hanya bisa DIATUR ULANG (admin mengisi password baru +
              // password admin sendiri), dicek di server. Password lama tidak pernah ditampilkan.
              const passwordChanged = !!modal.data?.id && !!d.password;
              if (passwordChanged && !d.admin_password) {
                alert('Untuk mengatur ulang password warga, isi juga password Anda (admin) sebagai konfirmasi.');
                return;
              }
              // Warga baru yang tersimpan sebagian pada percobaan sebelumnya bukan duplikat dirinya sendiri.
              const idSendiri = modal.data?.id || percobaanWarga?.get(cleanUsername)?.wargaId || null;
              const phoneDuplicate = cleanPhone && (wargaList || []).some(w =>
                w.id !== idSendiri &&
                (store.normalizeUsername(w.hp) === cleanPhone || store.normalizeUsername(w.hp2) === cleanPhone)
              );
              if (phoneDuplicate) {
                alert('No HP sudah terdaftar. Gunakan No HP lain atau cek data warga yang sudah ada.');
                return;
              }
              if (cleanPhone) {
                try {
                  const { isSupabaseConfigured, supabase } = await import('../lib/supabase');
                  if (isSupabaseConfigured()) {
                    const { data: phoneMatches, error: phoneErr } = await supabase
                      .from('warga')
                      .select('id')
                      .eq('tenant_id', store.activeCommunityId)
                      .or(`hp.eq.${cleanPhone},hp2.eq.${cleanPhone}`)
                      .limit(5);
                    if (phoneErr) throw phoneErr;
                    const hasRemoteDuplicate = (phoneMatches || []).some(row => row.id !== idSendiri);
                    if (hasRemoteDuplicate) {
                      alert('No HP sudah terdaftar. Gunakan No HP lain atau cek data warga yang sudah ada.');
                      return;
                    }
                  }
                } catch (err) {
                  alert('Gagal memvalidasi No HP: ' + (err?.message || err));
                  return;
                }
              }

              if (modal.data?.account_id && usernameChanged) {
                try {
                  const { accountsDb, isSupabaseConfigured, supabase } = await import('../lib/supabase');
                  if (usernameChanged) {
                    if (isSupabaseConfigured()) {
                      try {
                        await accountsDb.updateUsername(modal.data.account_id, cleanUsername);
                      } catch (err) {
                        if (err?.code !== '23505') throw err;
                        alert('Username sudah terdaftar di sistem.'); // dijaga server: satu username satu akun
                        return;
                      }
                      await supabase
                        .from('warga')
                        .update({ hp: cleanUsername })
                        .eq('account_id', modal.data.account_id);
                    } else if (store.isUsernameTakenGlobal(cleanUsername, { excludeId: modal.data?.id || null })) {
                      alert('Username sudah terdaftar di sistem.');
                      return;
                    }
                    updateCachedAccountUsername(modal.data.account_id, cleanUsername);
                    mirrorUsernameToCachedTenantWarga(modal.data.account_id, cleanUsername);
                  }
                } catch (err) {
                  alert('Gagal menyinkronkan akun global: ' + (err?.message || err));
                  return;
                }
              } else if (shouldValidateGlobalUsername && store.isUsernameTakenGlobal(cleanUsername, { excludeId: idSendiri })) {
                alert('Username sudah terdaftar di sistem.');
                return;
              }

              if (passwordChanged) {
                const { adminSetMemberPassword } = await import('../lib/passwordAuth');
                const result = await adminSetMemberPassword({
                  adminUsername: useAuthStore.getState().account?.username || user?.username || user?.hp,
                  adminPassword: d.admin_password,
                  tenantId: store.activeCommunityId,
                  targetUsername: cleanUsername,
                  newPassword: d.password,
                });
                if (!result.ok) {
                  alert(result.error || 'Password warga gagal diatur ulang.');
                  return;
                }
              }

              const { admin_password: _adminPassword, ...formData } = d;
              void _adminPassword;
              const payload = { ...formData, hp: cleanUsername, hp2: cleanPhone };
              // Warga lama: password tidak ikut disimpan ulang dari form (sudah diatur lewat server).
              if (modal.data?.id) delete payload.password;
              if (modal.data?.id) {
                // Hanya yang diubah di form ini, di atas data terbaru. Kolom lain tidak ikut
                // dikirim supaya perubahan dari HP lain tidak tertimpa.
                const terbaru = (useAppStore.getState().wargaList || []).find(w => w.id === modal.data.id) || modal.data;
                const awal = { ...isiAwal, hp: store.normalizeUsername(isiAwal.hp), hp2: store.normalizeUsername(isiAwal.hp2) };
                delete awal.password;
                delete awal.admin_password;
                const patch = changedColumns(awal, payload);
                ['iuran', 'custom_values'].forEach(kolom => {
                  if (patch[kolom]) patch[kolom] = mergeObjectChange(awal[kolom], payload[kolom], terbaru[kolom]);
                });
                const updatedWarga = { ...terbaru, ...patch };
                delete updatedWarga.password;
                delete updatedWarga.pin;
                if (Object.keys(patch).length) {
                  const { sync } = await import('../lib/supabaseSync');
                  const saved = await sync.wargaPatch(updatedWarga, patch, store.activeCommunityId);
                  if (!saved.success) {
                    alert('Data warga belum tersimpan di server (koneksi bermasalah). Periksa sinyal, lalu tekan Simpan lagi.');
                    return;
                  }
                  store.setWargaListLocal(p => p.map(w => w.id === modal.data.id ? { ...w, ...patch } : w));
                }
                if (modal.data.account_id) {
                  // Peran/status dipakai aturan keamanan server (memberships). Bila berubah, simpanan ke server
                  // DITUNGGU; gagal → form tetap terbuka supaya bisa disimpan ulang (ANALISIS-ADMIN-JUGA-WARGA A).
                  // Peran dan status yang tidak diubah tidak dikirim ulang.
                  const nextRoles = payload.roles || ['warga'];
                  const sameRoles = [...(modal.data.roles || ['warga'])].sort().join(',') === [...nextRoles].sort().join(',');
                  const nextAktif = payload.aktif !== false;
                  const aktifChanged = (modal.data.aktif !== false) !== nextAktif;
                  const membershipUpdates = {
                    ...(sameRoles ? {} : { roles: nextRoles }),
                    ...(aktifChanged ? { aktif: nextAktif, status: modal.data.status || 'approved' } : {}),
                  };
                  const accessChanged = Object.keys(membershipUpdates).length > 0;
                  const pushMembership = async () => {
                    const { isSupabaseConfigured, membershipsDb } = await import('../lib/supabase');
                    if (!isSupabaseConfigured()) return;
                    await membershipsDb.updateByAccountTenant(modal.data.account_id, store.activeCommunityId, membershipUpdates);
                  };
                  if (accessChanged) {
                    try {
                      await pushMembership();
                    } catch (err) {
                      console.warn('[WargaForm] Membership edit sync failed:', err);
                      alert('Peran atau status belum tersimpan di server (koneksi bermasalah). Periksa sinyal, lalu tekan Simpan lagi.');
                      return;
                    }
                    updateCachedMembershipByAccountTenant(modal.data.account_id, store.activeCommunityId, membershipUpdates);
                  }
                }
              } else {
                const percobaan = idPercobaan(percobaanWarga, cleanUsername, () => {
                  const idBaru = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
                  return { wargaId: idBaru(), accountId: cleanUsername ? `acc_${idBaru()}` : '', membershipId: `mem_${idBaru()}` };
                });
                const { wargaId: newWargaId, accountId, membershipId } = percobaan;
                const now = new Date().toISOString();
                const newWarga = {
                  ...payload,
                  id: newWargaId,
                  account_id: accountId || undefined,
                  tenant_id: store.activeCommunityId,
                  aktif: d.aktif !== false,
                  status: d.status || 'approved',
                  created_at: d.created_at || now,
                };
                // Password warga baru dikirim lewat akunnya (server membuat hash), tidak disimpan di data warga.
                if (accountId) delete newWarga.password;
                const account = accountId ? {
                  id: accountId,
                  username: cleanUsername,
                  password: d.password || '123456',
                  nama: d.nama || '',
                  no_hp: d.hp2 || cleanUsername,
                  created_at: now,
                  updated_at: now,
                } : null;
                const membership = accountId ? {
                  id: membershipId,
                  account_id: accountId,
                  tenant_id: store.activeCommunityId,
                  warga_id: newWargaId,
                  roles: d.roles || ['warga'],
                  status: newWarga.status,
                  aktif: newWarga.aktif,
                  joined_at: now,
                  created_at: now,
                  updated_at: now,
                } : null;

                // Tunggu server dulu: warga yang ditolak server tidak boleh tampak tersimpan di HP ini.
                const [{ accountsDb, membershipsDb, isSupabaseConfigured }, { sync }] = await Promise.all([
                  import('../lib/supabase'),
                  import('../lib/supabaseSync'),
                ]);
                if (isSupabaseConfigured()) {
                  const hasil = await simpanWargaBaru(
                    { account, membership, warga: newWarga, tenantId: newWarga.tenant_id, percobaan },
                    { accountsDb, membershipsDb, sync },
                  );
                  if (!hasil.success) {
                    alert(hasil.msg);
                    return;
                  }
                }
                if (account && membership) {
                  cacheAccount(account);
                  cacheMemberships([membership]);
                }
                // Komunitas bisa berganti, dan warga ini bisa sudah masuk lewat realtime selama menunggu.
                if (useAppStore.getState().activeCommunityId === newWarga.tenant_id) {
                  store.setWargaListLocal(p => [...p.filter(w => w.id !== newWargaId), newWarga]);
                }
              }
              closeModal();
            }}
            onClose={closeModal}
          />
        )}

        {modal.type === 'ganti_password' && (
          <GantiPasswordForm
            user={user} wargaList={wargaList}
            onSuccess={async (newPass, oldPass) => {
              // Dicek & disimpan di server (wajib password lama). Password tidak disimpan di HP.
              const loginUsername = useAuthStore.getState().account?.username || user?.username || user?.hp;
              const { changeOwnPassword } = await import('../lib/passwordAuth');
              const result = await changeOwnPassword(loginUsername, oldPass, newPass);
              if (!result.ok) return { error: result.error || 'Password gagal diubah.' };
              useAuthStore.getState().markPasswordChanged();
              alert('Password berhasil diubah!');
              closeModal();
              return null;
            }}
            onClose={closeModal}
          />
        )}

        {modal.type === 'bayar_transfer' && (
          <BayarTransferForm items={modal.items} total={modal.total} onClose={closeModal} />
        )}

        {modal.type === 'warga_detail' && modal.data && (
          <WargaDetailModal warga={modal.data} settings={settings} wargaList={wargaList} familyGroups={familyGroups} setModal={setModal} onClose={closeModal} isAdmin={isAdmin} />
        )}

        {modal.type === 'family_head_change' && modal.data && (
          <FamilyHeadChangeModal
            warga={modal.data}
            wargaList={wargaList}
            familyGroups={familyGroups}
            setFamilyGroups={setFamilyGroups}
            onClose={closeModal}
          />
        )}

        {modal.type === 'family_member_assign' && modal.data && (
          <FamilyMemberAssignModal
            warga={modal.data}
            wargaList={wargaList}
            familyGroups={familyGroups}
            setFamilyGroups={setFamilyGroups}
            onClose={closeModal}
          />
        )}

        {modal.type === 'family_iuran_scope' && modal.data && (
          <FamilyIuranManagerModal
            kepala={modal.data}
            settings={settings}
            wargaList={wargaList}
            familyGroups={familyGroups}
            setWargaList={store.setWargaList}
            onClose={closeModal}
          />
        )}

        {modal.type === 'arisan_participants' && modal.arisan && (
          <ArisanParticipantModal 
            arisan={arisans.find(a => a.id === modal.arisan.id)} 
            wargaList={wargaList} 
            addParticipant={store.addParticipant}
            setArisans={store.setArisans}
            markArisanWinner={store.markArisanWinner}
            unmarkArisanWinner={store.unmarkArisanWinner}
            onClose={closeModal}
          />
        )}

        {modal.type === 'arisan_round_confirm' && (() => {
          const arisan = arisans.find(a => a.id === modal.arisanId);
          const accepted = (arisan?.participants || []).filter(p => p.status === 'ACCEPTED');
          const totalSlots = accepted.reduce((sum, p) => sum + getArisanParticipantSlots(p), 0);
          const handleStartRound = () => {
            const result = store.startNewArisanRound(modal.arisanId);
            if (!result?.success) return alert(result?.msg || 'Belum bisa mulai putaran baru.');
            setModal({ type: 'success_msg', msg: `Putaran ${result.round_no} dimulai.` });
          };

          return (
            <div style={{ padding: '6px 2px' }}>
              <div style={{ width: 48, height: 48, borderRadius: 16, background: '#ecfdf5', color: '#059669', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 24, marginBottom: 14 }}>↻</div>
              <h2 style={{ fontSize: 18, fontWeight: 900, color: '#0f172a', marginBottom: 8 }}>Mulai Putaran Baru?</h2>
              <p style={{ fontSize: 13, color: '#475569', lineHeight: 1.6, marginBottom: 14 }}>
                Putaran baru akan dimulai dengan skema dan peserta yang sama dari grup <b>{arisan?.nama || 'arisan ini'}</b>.
              </p>
              <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: 14, padding: 12, marginBottom: 16 }}>
                <div style={{ fontSize: 12, color: '#334155', lineHeight: 1.7 }}>
                  <div>• Nominal tetap {fmt(Number(arisan?.nominal || 0))} / bulan.</div>
                  <div>• Peserta tetap {accepted.length} orang / {totalSlots} slot/nama.</div>
                  <div>• Setelah dimulai, admin masih bisa mengelola peserta jika diperlukan.</div>
                </div>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                <button className="btn-ghost" onClick={closeModal}>Batal</button>
                <button className="btn-primary" onClick={handleStartRound} style={{ background: '#059669', borderColor: '#059669' }}>Mulai Putaran</button>
              </div>
            </div>
          );
        })()}

        {modal.type === 'success_msg' && (
          <div style={{ textAlign: 'center', padding: '20px 10px' }}>
            <div style={{ fontSize: 48, marginBottom: 16 }}>✅</div>
            <h3 style={{ fontSize: 18, fontWeight: 800, marginBottom: 8 }}>Berhasil!</h3>
            <p style={{ fontSize: 14, color: '#64748b', marginBottom: 24 }}>{modal.msg}</p>
            <button className="btn-primary btn-block" onClick={closeModal}>Tutup</button>
          </div>
        )}
        <ConfirmActionModal
          open={!!confirmDialog}
          title="Cek Sebelum Simpan"
          message={confirmDialog?.message}
          onCancel={closeConfirmDialog}
          onConfirm={runConfirmedAction}
        />
      </div>
    </div>
  );
}
