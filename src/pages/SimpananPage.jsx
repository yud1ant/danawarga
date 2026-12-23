import { useState } from 'react';
import { useOutletContext, useNavigate } from 'react-router-dom';
import { isFamilySavingsEnabled } from '../lib/familySavings';
import useAppStore from '../store/appStore';
import { useShallow } from 'zustand/react/shallow';
import useAuthStore from '../store/authStore';
import { fmt, fmtDate, stripBatchMarker } from '../utils';
import TxnDetailModal from '../components/TxnDetailModal';
import BukuTabunganModal, { BukuTabunganList } from '../components/BukuTabungan';
import { getBukuTabungan } from '../lib/bukuTabungan';
import { ADMIN_MULTI_PAYMENT_ENABLED } from '../config/featureFlags';

const WDPILL = {
  PENDING: 'pill pill-yellow',
  DISETUJUI: 'pill pill-blue',
  APPROVED: 'pill pill-green',
  DITOLAK: 'pill pill-red'
};

const PAGE_SIZE = 10;

export default function SimpananPage() {
  const navigate = useNavigate();
  const { txns, withdrawals, wargaList, setModal, settings, familyGroups, funds, communities, activeCommunityId } = useAppStore(useShallow(s => ({ txns: s.txns, withdrawals: s.withdrawals, wargaList: s.wargaList, setModal: s.setModal, settings: s.settings, familyGroups: s.familyGroups, funds: s.funds, communities: s.communities, activeCommunityId: s.activeCommunityId })));
  const { user } = useAuthStore();
  const [selectedItem, setSelectedItem] = useState(null);
  const [rekapPage, setRekapPage] = useState(1);
  const [bukuWarga, setBukuWarga] = useState(null);
  const { isAdmin, isBendahara } = useOutletContext() || {};
  const canManageSimpanan = isAdmin || isBendahara;
  const activeCommunity = (communities || []).find((community) => community.id === activeCommunityId);
  const rawCommunityName = String(settings?.nama_komunitas || '').trim();
  const communityName = rawCommunityName && rawCommunityName.toUpperCase() !== 'DANAWARGA'
    ? rawCommunityName
    : activeCommunity?.nama || 'komunitas ini';

  if (settings?.sp_aktif === false) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 20, padding: '20px 0' }}>
        <div className="card" style={{ padding: '60px 24px', textAlign: 'center', background: 'linear-gradient(135deg, #fff 0%, #f8fafc 100%)', position: 'relative', overflow: 'hidden' }}>
          <div style={{ position: 'absolute', top: -20, right: -20, fontSize: 120, opacity: 0.05 }}>🏦</div>
          <div style={{ fontSize: 64, marginBottom: 24, filter: 'drop-shadow(0 10px 15px rgba(0,0,0,0.1))' }}>🏦</div>
          <h2 style={{ fontSize: 22, fontWeight: 900, color: '#0f172a', marginBottom: 12 }}>Modul Simpan Pinjam</h2>
          
          {isAdmin ? (
            <>
              <p style={{ fontSize: 14, color: '#64748b', lineHeight: 1.6, maxWidth: 300, margin: '0 auto 24px' }}>
                Kelola dana simpanan dan pinjaman warga secara otomatis, transparan, dan profesional dalam satu aplikasi.
              </p>
              <div className="alert-i" style={{ fontSize: 12, marginBottom: 24, textAlign: 'left', background: '#eff6ff', border: '1px solid #bfdbfe', color: '#1e40af' }}>
                <strong>Tip Admin:</strong> Anda belum mengaktifkan modul ini. Aktifkan melalui menu Pengaturan untuk mulai menggunakan fitur ini.
              </div>
              <button 
                onClick={() => navigate('/settings')}
                className="btn-primary" 
                style={{ padding: '12px 32px', borderRadius: 100, fontSize: 14, fontWeight: 800 }}
              >
                ⚙️ Aktifkan di Pengaturan
              </button>
            </>
          ) : (
            <>
              <p style={{ fontSize: 14, color: '#64748b', lineHeight: 1.6, maxWidth: 300, margin: '0 auto 20px' }}>
                Fitur ini belum aktif di komunitas <strong>{communityName}</strong>. Dengan <strong>Simpan Pinjam komunitas</strong>, Anda bisa menikmati fasilitas finansial modern langsung dari aplikasi:
              </p>
              <div style={{ textAlign: 'left', background: '#f8fafc', padding: 20, borderRadius: 20, border: '1px solid #e2e8f0', marginBottom: 20 }}>
                <div style={{ fontSize: 13, marginBottom: 10, display: 'flex', gap: 10 }}><span>💎</span> <b>Tabungan Pribadi & Keluarga:</b> Pisahkan tabungan pribadi atau gabung dengan akun keluarga.</div>
                <div style={{ fontSize: 13, marginBottom: 10, display: 'flex', gap: 10 }}><span>💳</span> <b>Pembayaran Online:</b> Setor iuran dan tabungan bisa dilakukan secara online maupun offline, sesuai kebiasaan komunitas.</div>
                <div style={{ fontSize: 13, marginBottom: 10, display: 'flex', gap: 10 }}><span>📱</span> <b>Penarikan Dana Online:</b> Tarik dana simpanan bisa diajukan secara online maupun diproses offline, sesuai alur komunitas.</div>
                <div style={{ fontSize: 13, display: 'flex', gap: 10 }}><span>⚡</span> <b>Pinjaman Darurat:</b> Solusi dana cepat untuk kebutuhan mendesak warga.</div>
              </div>
              <p style={{ fontSize: 12, color: '#64748b', lineHeight: 1.6, margin: '0 0 12px' }}>
                Modul Simpan Pinjam juga dapat diatur atau disesuaikan dengan kebutuhan serta kebijakan komunitas <strong>{communityName}</strong>.
              </p>
              <p style={{ fontSize: 12, color: '#94a3b8', fontStyle: 'italic' }}>
                Tertarik menggunakan fitur ini? Silakan hubungi <b>Admin/Pengurus</b> komunitas Anda untuk mengaktifkan modul Simpan Pinjam.
              </p>
            </>
          )}
        </div>

        {/* Feature Highlights for Admin */}
        {isAdmin && (
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <div className="card" style={{ padding: 16 }}>
               <div style={{ fontSize: 20, marginBottom: 8 }}>📈</div>
               <div style={{ fontSize: 13, fontWeight: 800, marginBottom: 4 }}>Bunga & Biaya</div>
               <div style={{ fontSize: 11, color: '#64748b' }}>Atur bagi hasil atau biaya admin secara otomatis.</div>
            </div>
            <div className="card" style={{ padding: 16 }}>
               <div style={{ fontSize: 20, marginBottom: 8 }}>📑</div>
               <div style={{ fontSize: 13, fontWeight: 800, marginBottom: 4 }}>Laporan Otomatis</div>
               <div style={{ fontSize: 11, color: '#64748b' }}>Rekap simpanan dan sisa piutang warga tanpa ribet.</div>
            </div>
          </div>
        )}
      </div>
    );
  }

  // Warga view
  if (!canManageSimpanan) {
    const wargaId = user?.warga_id || user?.id;
    
    // 1. Ambil data setoran (Hanya yang MASUK & Punya ID kita)
    const myDeposits = txns.filter(t => t.jenis_txn === 'SIMPANAN' && t.warga_id === wargaId && t.jenis === 'MASUK');
    const totalPribadiMasuk = myDeposits.filter(t => t.jenis_simpanan !== 'keluarga').reduce((s, t) => s + t.jumlah, 0);
    const totalKeluargaMasuk = myDeposits.filter(t => t.jenis_simpanan === 'keluarga').reduce((s, t) => s + t.jumlah, 0);

    // 2. Ambil data penarikan (Yang sudah APPROVED/CAIR + Yang masih DISETUJUI)
    const myWd = withdrawals.filter(w => w.warga_id === wargaId);
    const totalTarikCair = myWd.filter(w => w.status === 'APPROVED').reduce((s, w) => s + w.jumlah, 0);
    const totalTarikPending = myWd.filter(w => w.status === 'DISETUJUI').reduce((s, w) => s + w.jumlah, 0);
    const totalDeduction = totalTarikCair + totalTarikPending;

    // 3. Gabungkan untuk Mutasi (Tampilan Riwayat)
    const myTxns = [
      ...myDeposits,
      ...txns.filter(t => t.jenis_txn === 'PENARIKAN' && t.warga_id === wargaId)
    ].sort((a, b) => (b.tanggal || '').localeCompare(a.tanggal || ''));

    // 4. Waterfall Logic (Bapak Dulu Baru Keluarga)
    const saldoPribadi = Math.max(0, totalPribadiMasuk - totalDeduction);
    const sisaTarik = Math.max(0, totalDeduction - totalPribadiMasuk);
    const saldoKeluarga = Math.max(0, totalKeluargaMasuk - sisaTarik);
    
    const totalSaldo = saldoPribadi + saldoKeluarga;
    
    const myFamily = familyGroups.find(f => f.anggota.some(a => a.id === wargaId));
    const wargaData = wargaList.find(w => w.id === wargaId);
    const namaTabungan = wargaData?.nama_tabungan || '';
    const targetNominal = wargaData?.target_nominal || 0;
    const progPct = targetNominal > 0 ? Math.min(100, Math.round(saldoPribadi / targetNominal * 100)) : 0;
    
    const pendingWd = myWd.find(w => w.status === 'PENDING');

    const WDPILL = { PENDING: 'pill pill-yellow', DISETUJUI: 'pill pill-blue', APPROVED: 'pill pill-green', DITOLAK: 'pill pill-gray' };

    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        
        {/* Info Tabungan Keluarga (Hanya jika belum punya keluarga) */}
        {!myFamily && isFamilySavingsEnabled(settings) && (
          <div className="card" style={{ background: 'linear-gradient(135deg, #fdf4ff 0%, #fae8ff 100%)', border: '1px solid #f5d0fe', padding: '16px 20px', borderRadius: 20 }}>
            <div style={{ display: 'flex', gap: 14, alignItems: 'center' }}>
              <div style={{ fontSize: 28 }}>👨‍👩‍👧‍👦</div>
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: 14, fontWeight: 800, color: '#701a75', marginBottom: 4 }}>Tabungan Keluarga</div>
                <div style={{ fontSize: 12, color: '#86198f', lineHeight: 1.5 }}>
                  Tahukah Anda? Anda juga bisa membuat akun tabungan keluarga yang dikelola bersama. Mulai menabung bersama untuk rencana masa depan keluarga Anda!
                </div>
                <button 
                  onClick={() => navigate('/keluarga')}
                  style={{ marginTop: 8, background: '#f5d0fe', color: '#701a75', border: 'none', padding: '4px 12px', borderRadius: 100, fontSize: 11, fontWeight: 700, cursor: 'pointer' }}
                >
                  Cek Menu Keluarga →
                </button>
              </div>
            </div>
          </div>
        )}
        
        {/* Card Saldo Split */}
        <div className="card" style={{ padding: 0, overflow: 'hidden', border: '1px solid #e2e8f0' }}>
          <div style={{ padding: '20px', background: 'linear-gradient(135deg, #16a34a 0%, #15803d 100%)', color: '#fff' }}>
            <div style={{ fontSize: 12, opacity: 0.9, fontWeight: 600, marginBottom: 4 }}>TOTAL SALDO SIMPANAN</div>
            <div style={{ fontSize: 28, fontWeight: 900 }}>{fmt(totalSaldo)}</div>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr' }}>
            <div style={{ padding: '16px', borderRight: '1px solid #f1f5f9' }}>
              <div style={{ fontSize: 10, color: '#64748b', fontWeight: 800, textTransform: 'uppercase', marginBottom: 4 }}>🔒 Saldo Pribadi</div>
              <div style={{ fontSize: 15, fontWeight: 800, color: '#1e293b' }}>{fmt(saldoPribadi)}</div>
              <div style={{ fontSize: 10, color: '#94a3b8', marginTop: 2 }}>Siap ditarik</div>
            </div>
            <div style={{ padding: '16px' }}>
              <div style={{ fontSize: 10, color: '#64748b', fontWeight: 800, textTransform: 'uppercase', marginBottom: 4 }}>🏠 Kontribusi Keluarga</div>
              <div style={{ fontSize: 15, fontWeight: 800, color: '#2563eb' }}>{fmt(saldoKeluarga)}</div>
              <div style={{ fontSize: 10, color: '#94a3b8', marginTop: 2 }}>Aset bersama</div>
            </div>
          </div>
          <div style={{ padding: '10px 16px', background: '#f8fafc', borderTop: '1px solid #f1f5f9', fontSize: 11, color: '#64748b', textAlign: 'center' }}>
            Total Setor: {fmt(totalPribadiMasuk + totalKeluargaMasuk)} · Ditarik: {fmt(totalDeduction)}
          </div>
        </div>

        {/* Motivational Card */}
        <div className="card" style={{ background: myTxns.length === 0 ? 'linear-gradient(135deg, #f0fdf4 0%, #dcfce7 100%)' : 'linear-gradient(135deg, #eff6ff 0%, #dbeafe 100%)', border: 'none', padding: '16px 20px' }}>
          <div style={{ display: 'flex', gap: 14, alignItems: 'center' }}>
            <div style={{ fontSize: 28 }}>{myTxns.length === 0 ? '🌱' : '🚀'}</div>
            <div style={{ flex: 1 }}>
              <div style={{ fontSize: 14, fontWeight: 800, color: '#0f172a', marginBottom: 4 }}>
                {myTxns.length === 0 ? `Ayo mulai menabung di komunitas ${communityName}!` : 'Wah, tabunganmu makin oke!'}
              </div>
              <div style={{ fontSize: 12, color: '#475569', lineHeight: 1.5 }}>
                {myTxns.length === 0 
                  ? 'Menabung sedikit demi sedikit lama-lama jadi bukit (atau jadi Honda Beat). Dana simpananmu aman, bisa diambil kapan saja, dan bisa membantu putaran dana untuk warga lain.'
                  : 'Yuk, rutin menabung tiap bulan biar makin cepat mencapai targetmu. Sedikit demi sedikit, lama-lama menjadi Honda Beat! 🛵💨'}
              </div>
            </div>
          </div>
        </div>

        {(namaTabungan || targetNominal > 0) && (
          <div className="card" style={{ padding: 14 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: targetNominal > 0 ? 8 : 0 }}>
              <div>
                <div style={{ fontSize: 11, fontWeight: 700, color: '#64748b', textTransform: 'uppercase' }}>Tujuan Menabung</div>
                {namaTabungan && <div style={{ fontSize: 13, color: '#15803d', fontWeight: 700, marginTop: 2 }}>🎯 {namaTabungan}</div>}
              </div>
              {targetNominal > 0 && (
                <div style={{ textAlign: 'right' }}>
                  <div style={{ fontSize: 11, color: '#64748b' }}>Target</div>
                  <div style={{ fontSize: 13, fontWeight: 700 }}>{fmt(targetNominal)}</div>
                </div>
              )}
            </div>
            {targetNominal > 0 && (
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, color: '#64748b', marginBottom: 4 }}>
                  <span>{progPct}% tercapai</span><span>{fmt(saldoPribadi)} / {fmt(targetNominal)}</span>
                </div>
                <div className="progress-bar" style={{ height: 8, borderRadius: 4 }}>
                  <div style={{ height: '100%', width: progPct + '%', background: progPct >= 100 ? '#16a34a' : '#3b82f6', borderRadius: 4, transition: 'width .4s' }} />
                </div>
                {progPct >= 100 && <div style={{ fontSize: 12, color: '#15803d', fontWeight: 700, marginTop: 6, textAlign: 'center' }}>🎉 Target tercapai! Selamat!</div>}
              </div>
            )}
          </div>
        )}

        <div className="g2">
          <button className="btn-success btn-block" onClick={() => navigate('/transaksi', { state: { mode: 'tabungan' } })} disabled={settings?.sp_aktif === false}>+ Setor</button>
          {pendingWd
            ? <div className="alert-w" style={{ fontSize: 11, margin: 0, padding: '8px 10px', display: 'flex', alignItems: 'center', borderRadius: 8 }}>⏳ Penarikan {fmt(pendingWd.jumlah)} menunggu</div>
            : <button className="btn-danger btn-block" onClick={() => setModal({ type: 'tarik_simpanan', saldo: saldoPribadi })} disabled={saldoPribadi <= 0}>− Tarik</button>
          }
        </div>

        {/* Mutasi Tabungan: buku tabungan dengan saldo berjalan (sama dengan yang dilihat admin) */}
        <div className="card">
          <div className="sec-title">Mutasi Tabungan</div>
          <BukuTabunganList buku={getBukuTabungan(txns, withdrawals, wargaId)} onSelect={setSelectedItem} />
        </div>

        {/* Pengajuan penarikan yang belum cair atau ditolak */}
        {(() => {
          const pengajuan = withdrawals
            .filter(w => w.warga_id === wargaId && w.status !== 'APPROVED')
            .sort((a, b) => String(b.tanggal || b.created_at || '').localeCompare(String(a.tanggal || a.created_at || '')) || String(b.id || '').localeCompare(String(a.id || '')));
          if (pengajuan.length === 0) return null;
          return (
            <div className="card">
              <div className="sec-title">Pengajuan Penarikan</div>
              {pengajuan.map(t => (
                <div key={t.id} className="list-item" onClick={() => setSelectedItem(t)} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', cursor: 'pointer' }}>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontSize: 13, fontWeight: 700, color: '#1e293b' }}>{stripBatchMarker(t.keterangan) || 'Penarikan Dana'}</div>
                    <div style={{ fontSize: 11, color: '#64748b', marginTop: 3, display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 6 }}>
                      {fmtDate(t.tanggal)}
                      <span className={WDPILL[t.status] || 'pill pill-gray'} style={{ zoom: 0.8 }}>{t.status}</span>
                      {t.status === 'DITOLAK' && t.alasan_tolak && (
                        <span style={{ fontSize: 9, color: '#ef4444', fontStyle: 'italic' }}>({t.alasan_tolak})</span>
                      )}
                    </div>
                  </div>
                  <div style={{ textAlign: 'right', display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span style={{ fontSize: 13, fontWeight: 800, color: t.status === 'DITOLAK' ? '#94a3b8' : '#dc2626' }}>-{fmt(t.jumlah)}</span>
                    <span style={{ color: '#cbd5e1', fontSize: 14 }}>›</span>
                  </div>
                </div>
              ))}
            </div>
          );
        })()}

        <TxnDetailModal 
          item={selectedItem} 
          wName={id => wargaList.find(w => w.id === id)?.nama || '-'} 
          fundNames={Object.fromEntries([...(funds || []).map(f => [f.id, f.nama]), ['SP', 'Simpan Pinjam']])}
          onClose={() => setSelectedItem(null)} 
        />
      </div>
    );
  }

  // Admin view — rekap simpanan semua warga
  const rekapSimpanan = wargaList.map(w => {
    const totalMasuk = txns.filter(t => t.dana === 'SP' && t.warga_id === w.id && t.jenis_txn === 'SIMPANAN' && t.jenis === 'MASUK').reduce((s, t) => s + t.jumlah, 0);
    const totalTarik = txns.filter(t => t.dana === 'SP' && t.warga_id === w.id && t.jenis_txn === 'PENARIKAN').reduce((s, t) => s + t.jumlah, 0);
    return { ...w, totalMasuk, totalTarik, saldo: totalMasuk - totalTarik };
  }).filter(w => w.saldo > 0 || w.totalMasuk > 0).sort((a, b) => b.saldo - a.saldo);
  const totalSaldoSimpanan = rekapSimpanan.reduce((total, warga) => total + warga.saldo, 0);
  const totalRekapPages = Math.max(1, Math.ceil(rekapSimpanan.length / PAGE_SIZE));
  const safeRekapPage = Math.min(rekapPage, totalRekapPages);
  const pagedRekapSimpanan = rekapSimpanan.slice((safeRekapPage - 1) * PAGE_SIZE, safeRekapPage * PAGE_SIZE);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      {/* Satu pintu: setoran tabungan admin/bendahara lewat Multi Payment (form lama bila flag mati). */}
      {ADMIN_MULTI_PAYMENT_ENABLED && canManageSimpanan ? (
        <button className="btn-success btn-block" onClick={() => setModal({ type: 'multi_admin' })}>
          🧾 Setoran Tabungan lewat Multi Payment
          <span style={{ display: 'block', fontSize: 11, fontWeight: 600, opacity: 0.85, marginTop: 2 }}>Pilih warga, isi Tabungan, bisa sekalian iuran & angsuran</span>
        </button>
      ) : (
        <button className="btn-success btn-block" onClick={() => setModal({ type: 'simpanan' })}>+ Input Simpanan Warga</button>
      )}
      <button className="btn-danger btn-block" onClick={() => setModal({ type: 'tarik_atas_nama' })}>− Tarik Tabungan Atas Nama Warga</button>

      <div className="card">
        <div className="sec-title">Rekap Simpanan per Warga</div>
        <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 8, padding: '16px 20px', background: '#f0fdf4', borderBottom: '1px solid #dcfce7' }}>
          <span style={{ fontSize: 13, fontWeight: 700, color: '#166534' }}>Total Simpanan</span>
          <strong style={{ fontSize: 20, color: '#15803d', overflowWrap: 'anywhere', minWidth: 0 }}>{fmt(totalSaldoSimpanan)}</strong>
        </div>
        {rekapSimpanan.length === 0 ? <div className="empty">Belum ada simpanan</div> : (
          <>
          {pagedRekapSimpanan.map(w => (
            <div
              key={w.id}
              className="list-item"
              role="button"
              tabIndex={0}
              title="Lihat buku tabungan"
              onClick={() => setBukuWarga(w)}
              onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setBukuWarga(w); } }}
              style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', cursor: 'pointer' }}
            >
              <div>
                <div style={{ fontSize: 13, fontWeight: 600 }}>{w.nama}</div>
                <div style={{ fontSize: 11, color: '#64748b', marginTop: 2 }}>Setor: {fmt(w.totalMasuk)} · Tarik: {fmt(w.totalTarik)}</div>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span style={{ fontSize: 13, fontWeight: 700, color: '#15803d' }}>{fmt(w.saldo)}</span>
                <span style={{ color: '#cbd5e1', fontSize: 14 }}>›</span>
              </div>
            </div>
          ))}
          {totalRekapPages > 1 && (
            <div style={{ display: 'grid', gridTemplateColumns: '1fr auto 1fr', gap: 8, alignItems: 'center', padding: '12px 0 2px' }}>
              <button className="btn-sm btn-ghost" disabled={safeRekapPage <= 1} onClick={() => setRekapPage(p => Math.max(1, p - 1))} style={{ opacity: safeRekapPage <= 1 ? 0.45 : 1 }}>
                Sebelumnya
              </button>
              <div style={{ fontSize: 12, fontWeight: 800, color: '#64748b', whiteSpace: 'nowrap' }}>
                {safeRekapPage} / {totalRekapPages}
              </div>
              <button className="btn-sm btn-ghost" disabled={safeRekapPage >= totalRekapPages} onClick={() => setRekapPage(p => Math.min(totalRekapPages, p + 1))} style={{ opacity: safeRekapPage >= totalRekapPages ? 0.45 : 1 }}>
                Berikutnya
              </button>
            </div>
          )}
          </>
        )}
      </div>

      {/* Pending withdrawals */}
      {withdrawals.filter(w => w.status === 'PENDING').length > 0 && (
        <div className="card">
          <div className="sec-title" style={{ color: '#854d0e', background: '#fefce8' }}>⏳ Pengajuan Penarikan ({withdrawals.filter(w => w.status === 'PENDING').length})</div>
          {withdrawals.filter(w => w.status === 'PENDING').map(w => (
            <div key={w.id} className="list-item" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <div style={{ fontSize: 13, fontWeight: 600 }}>{w.nama}</div>
                <div style={{ fontSize: 11, color: '#64748b' }}>{fmt(w.jumlah)} · {fmtDate(w.tanggal)}</div>
              </div>
              <div style={{ display: 'flex', gap: 6 }}>
                <span className="pill pill-yellow">Pending</span>
              </div>
            </div>
          ))}
          <div className="alert-i" style={{ fontSize: 11, margin: '8px 14px' }}>Kelola penarikan dari halaman Transaksi.</div>
        </div>
      )}

      <BukuTabunganModal
        warga={bukuWarga}
        txns={txns}
        withdrawals={withdrawals}
        wName={id => wargaList.find(w => w.id === id)?.nama || '-'}
        fundNames={Object.fromEntries([...(funds || []).map(f => [f.id, f.nama]), ['SP', 'Simpan Pinjam']])}
        onClose={() => setBukuWarga(null)}
      />
    </div>
  );
}


