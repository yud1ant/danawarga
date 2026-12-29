import { PESAN_METODE, metodeAwal, metodeSah } from '../lib/kasTunai';
import { useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { fmt, fmtDate, todayStr, isLoanAdminFeePaid, stripBatchMarker } from '../utils';
import useAppStore from '../store/appStore';
import CustomSelect from './CustomSelect';
import TransactionProofUpload from './TransactionProofUpload';
import { getPaymentAmount } from '../lib/kartuPinjaman';
import { getStatusKunci } from '../lib/kunciPinjaman';
import { RincianTelat } from './KunciPinjaman';
import RupiahInput from './RupiahInput';
import { batasSekaligus, cekTargetUbahSkema } from '../lib/aturanPinjaman';
import { bungaJatuhTempo, ringkasBunga } from '../lib/bungaPinjaman';
import { createAdminBatchId } from '../lib/adminMultiPayment';
import KembaliTutupForm from './KembaliTutupForm';

const PILL_CLS = {
  PENDING: 'pill pill-yellow', MENUNGGU_BENDAHARA: 'pill pill-blue',
  DISETUJUI: 'pill pill-blue', AKTIF: 'pill pill-green',
  TERLAMBAT: 'pill pill-red', LUNAS: 'pill pill-gray', DITOLAK: 'pill pill-gray',
};

const isTrueValue = (value) => value === true || value === 'true' || value === 1 || value === '1';

const getAdminFeeDue = (loan = {}, settings = {}, payments = [], txns = []) => {
  if (!settings?.admin_fee_aktif) return 0;

  if (isLoanAdminFeePaid(loan, payments, txns)) return 0;

  const baseFee = Number(loan.admin_fee) || 0;
  if (baseFee > 0 && !isTrueValue(loan.admin_fee_lunas)) return baseFee;

  const isInitialLoan = loan.is_initial_loan === true
    || /pinjaman sebelum sistem/i.test(loan.tujuan || '')
    || /migrasi pinjaman awal/i.test(loan.keterangan || '');
  if (!isInitialLoan && isTrueValue(loan.admin_fee_lunas)) return 0;

  const calculated = Math.round((Number(loan.jumlah) || 0) * ((Number(settings.admin_fee_persen) || 0) / 100));
  return Math.max(calculated, Number(settings.admin_fee_minimal) || 0);
};

function TolakModal({ judul, onConfirm, onClose }) {
  const [alasan, setAlasan] = useState('');
  // Di luar jendela detail: backdrop-filter di .modal membuat position fixed ikut tergulung.
  return createPortal(
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,.5)', zIndex: 1200, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
      <KembaliTutupForm onTutup={onClose} />
      <div style={{ background: '#fff', borderRadius: 16, padding: 20, width: '100%', maxWidth: 360, maxHeight: '100%', overflowY: 'auto', boxSizing: 'border-box' }}>
        <div style={{ fontWeight: 700, fontSize: 15, marginBottom: 4, color: '#b91c1c' }}>⛔ {judul}</div>
        <div style={{ fontSize: 12, color: '#64748b', marginBottom: 14 }}>Masukkan alasan penolakan.</div>
        <textarea value={alasan} onChange={e => setAlasan(e.target.value)} placeholder="Alasan penolakan..." rows={3}
          style={{ width: '100%', padding: '8px 10px', fontSize: 13, border: '1px solid #fca5a5', borderRadius: 8, resize: 'vertical', outline: 'none', fontFamily: 'inherit', boxSizing: 'border-box' }} />
        <div className="g2" style={{ marginTop: 14 }}>
          <button className="btn-ghost" onClick={onClose}>Batal</button>
          <button className="btn-primary" style={{ background: '#dc2626' }} onClick={() => { if (!alasan.trim()) return alert('Masukkan alasan'); onConfirm(alasan.trim()); }}>Tolak & Simpan</button>
        </div>
      </div>
    </div>,
    document.body
  );
}

function RestructureModal({ loan, settings, onConfirm, onClose }) {
  const [form, setForm] = useState({
    jenis_pelunasan: loan?.jenis_pelunasan || 'sekaligus',
    jumlah_cicilan: loan?.jumlah_cicilan || 2,
    siklus_angsuran: 'bulanan',
    tgl_lunas: loan?.tgl_lunas || '',
    catatan: '',
  });
  const isAngsur = form.jenis_pelunasan === 'angsur';
  const hariIni = todayStr();
  const targetError = cekTargetUbahSkema(form, hariIni);
  const maxCicilan = Math.max(1, Number(settings?.pinjaman_max_cicilan) || 12);
  const cicilan = Math.max(1, Number(form.jumlah_cicilan) || 1);
  const saran = isAngsur ? Math.ceil((Number(loan?.sisa) || 0) / cicilan) : Number(loan?.sisa) || 0;
  // Di luar jendela detail: backdrop-filter di .modal membuat position fixed ikut tergulung.
  return createPortal(
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,.5)', zIndex: 1200, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
      <KembaliTutupForm onTutup={onClose} hitungKlik />
      <div style={{ background: '#fff', borderRadius: 16, padding: 20, width: '100%', maxWidth: 380, maxHeight: '100%', overflowY: 'auto', boxSizing: 'border-box' }}>
        <div style={{ fontWeight: 900, fontSize: 15, marginBottom: 4, color: '#0f172a' }}>Ubah Skema Pembayaran</div>
        <div style={{ fontSize: 12, color: '#64748b', marginBottom: 14 }}>Perubahan ini hanya mengatur komitmen pembayaran ke depan. Sisa pinjaman dan riwayat pembayaran tidak diubah.</div>

        <CustomSelect
          label="Skema Baru"
          options={[
            { id: 'sekaligus', nama: 'Sekali Lunas' },
            { id: 'angsur', nama: 'Diangsur' },
          ]}
          value={form.jenis_pelunasan}
          onChange={val => setForm(p => ({ ...p, jenis_pelunasan: val }))}
        />

        {isAngsur && (
          <>
            <div className="field">
              <label className="lbl">Jumlah Cicilan Sisa</label>
              <input
                type="number"
                inputMode="numeric"
                min="1"
                max={maxCicilan}
                value={form.jumlah_cicilan}
                onChange={e => setForm(p => ({ ...p, jumlah_cicilan: e.target.value }))}
              />
              <div style={{ fontSize: 11, color: '#64748b', marginTop: 4 }}>Maksimal {maxCicilan} kali, dibayar tiap bulan.</div>
            </div>
          </>
        )}

        <div className="field">
          <label className="lbl">Target Pelunasan</label>
          <input
            type="date"
            value={form.tgl_lunas}
            min={isAngsur ? undefined : hariIni}
            max={isAngsur ? undefined : batasSekaligus(hariIni)}
            onChange={e => setForm(p => ({ ...p, tgl_lunas: e.target.value }))}
          />
          {targetError
            ? <div role="alert" style={{ fontSize: 12, color: '#dc2626', fontWeight: 700, marginTop: 4 }}>{targetError}</div>
            : !isAngsur && <div style={{ fontSize: 12, color: '#64748b', marginTop: 4 }}>Paling lambat {fmtDate(batasSekaligus(hariIni))}.</div>}
        </div>

        <div className="field">
          <label className="lbl">Catatan Perubahan</label>
          <textarea
            value={form.catatan}
            onChange={e => setForm(p => ({ ...p, catatan: e.target.value }))}
            rows={3}
            placeholder="Contoh: Disetujui karena warga meminta keringanan pembayaran."
            style={{ width: '100%', padding: 10, border: '1px solid #e2e8f0', borderRadius: 10, fontFamily: 'inherit', fontSize: 12, boxSizing: 'border-box' }}
          />
        </div>

        <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: 12, padding: 12, fontSize: 12, marginBottom: 14 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}><span>Sisa pinjaman</span><b>{fmt(loan?.sisa || 0)}</b></div>
          <div style={{ display: 'flex', justifyContent: 'space-between' }}><span>{isAngsur ? 'Saran per cicilan' : 'Komitmen bayar'}</span><b style={{ color: '#2563eb' }}>{fmt(saran)}</b></div>
        </div>

        <div className="g2">
          <button className="btn-ghost" onClick={onClose}>Batal</button>
          <button className="btn-primary" onClick={() => {
            if (isAngsur && cicilan <= 0) return alert('Masukkan jumlah cicilan');
            if (isAngsur && cicilan > maxCicilan) return alert(`Jumlah cicilan maksimal ${maxCicilan} kali.`);
            if (targetError) return alert(targetError);
            onConfirm({ ...form, jumlah_cicilan: cicilan });
          }}>Simpan Skema</button>
        </div>
      </div>
    </div>,
    document.body
  );
}

export default function PinjamanDetail({ loan, payments, isAdmin, isBendahara, settings, onApprove, onApproveBendahara, onReject, onPayment, onOpenMultiPayment, onRestructure, onClose }) {
  const [showTolak, setShowTolak] = useState(false);
  const [showRestructure, setShowRestructure] = useState(false);
  const [payForm, setPayForm] = useState({ jumlah: '', tgl: todayStr(), metode: metodeAwal(settings), bukti: '' });
  const [uploadingPaymentProof, setUploadingPaymentProof] = useState(false);
  const batchRef = useRef({ sig: '', id: '' });
  if (!loan) return null;

  const loanPayments = (payments || []).filter(p => p.loan_id === loan.id).sort((a, b) => b.tanggal.localeCompare(a.tanggal));
  const systemPaidTotal = loanPayments.reduce((sum, p) => sum + getPaymentAmount(p), 0);
  const paidBeforeSystem = Math.max(0, (Number(loan.jumlah) || 0) - (Number(loan.sisa) || 0) - systemPaidTotal);
  const pct = loan.jumlah > 0 ? Math.round((loan.jumlah - loan.sisa) / loan.jumlah * 100) : 100;
  const nomInput = +payForm.jumlah || 0;
  const isLunas = nomInput >= loan.sisa && loan.sisa > 0;
  const adminFeeNominal = getAdminFeeDue(loan, settings, payments, useAppStore.getState().txns || []);
  const adminFeeTagih = isLunas ? adminFeeNominal : 0;
  // Bunga flat (pinjaman berbunga saja): bunga jatuh tempo ikut ditagih bersama pokok.
  const bungaInfo = ringkasBunga(loan);
  const bungaTagih = nomInput > 0 ? bungaJatuhTempo(loan, Math.min(nomInput, loan.sisa)) : 0;
  const totalTagih = Math.min(nomInput, loan.sisa) + adminFeeTagih + bungaTagih;
  const daysLate = loan.status === 'TERLAMBAT' ? Math.floor((new Date(todayStr()) - new Date(loan.tgl_lunas)) / (1000 * 60 * 60 * 24)) : 0;
  const canApproveInitial = loan.status === 'PENDING' && (isAdmin || (!settings?.approval_2tahap && isBendahara));
  const canApproveSecond = settings?.approval_2tahap && loan.status === 'MENUNGGU_BENDAHARA' && isBendahara && onApproveBendahara;
  const canDisburse = loan.status === 'DISETUJUI' && (settings?.approval_2tahap ? isBendahara : (isAdmin || isBendahara));
  // Pengajuan dari warga yang tercatat sering telat (mis. masuk sebelum aturan kunci dinyalakan).
  const kunciPengaju = (isAdmin || isBendahara) && ['PENDING', 'MENUNGGU_BENDAHARA', 'DISETUJUI'].includes(loan.status)
    ? getStatusKunci({
      loans: useAppStore.getState().loans || [],
      payments,
      unlocks: useAppStore.getState().loanUnlocks || [],
      settings,
      wargaId: loan.warga_id,
      today: todayStr(),
    })
    : null;

  return (
    <div>
      {showTolak && <TolakModal judul="Tolak Pengajuan Pinjaman" onClose={() => setShowTolak(false)} onConfirm={alasan => { setShowTolak(false); onReject(alasan); }} />}
      {showRestructure && <RestructureModal loan={loan} settings={settings} onClose={() => setShowRestructure(false)} onConfirm={(data) => { setShowRestructure(false); onRestructure?.(data); }} />}

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 12 }}>
        <div>
          <div style={{ fontSize: 16, fontWeight: 700 }}>{loan.nama_peminjam}</div>
          <div style={{ fontSize: 12, color: '#64748b', marginTop: 2 }}>
            Diajukan {fmtDate(loan.tanggal)}
            {loan.tanggal_dicairkan && <> · <b style={{ color: '#0f172a' }}>Cair {fmtDate(String(loan.tanggal_dicairkan).slice(0, 10))}</b></>}
          </div>
          {loan.admin_fee_dipotong === true && Number(loan.admin_fee) > 0 && (
            <div style={{ fontSize: 11, color: '#0369a1', marginTop: 2 }}>
              Jasa admin {fmt(loan.admin_fee)} dipotong saat cair{loan.admin_fee_lunas ? ' (lunas)' : ''} · diterima {fmt(Math.max(0, (Number(loan.jumlah) || 0) - Number(loan.admin_fee)))}
            </div>
          )}
        </div>
        <span className={PILL_CLS[loan.status] || 'pill pill-gray'}>{loan.status}</span>
      </div>

      {loan.alasan_tolak && <div className="alert-d" style={{ fontSize: 12, marginBottom: 12 }}><strong>Alasan penolakan: </strong>{loan.alasan_tolak}</div>}

      {kunciPengaju?.terkunci && (
        <div className="alert-w" style={{ fontSize: 12, marginBottom: 12 }}>
          <strong>⚠️ Warga ini tercatat telat {kunciPengaju.kali} kali</strong> (batas kunci {kunciPengaju.batas} kali). Pengajuan tetap bisa diproses; keputusan di admin.
          <RincianTelat rincian={kunciPengaju.rincian} color="#78350f" />
        </div>
      )}

      {loan.status === 'DISETUJUI' && (
        <div className="card" style={{ background: 'linear-gradient(135deg, #f0fdf4 0%, #dcfce7 100%)', border: '1px solid #bcf0da', padding: '14px 16px', marginBottom: 12, display: 'flex', gap: 12, alignItems: 'center' }}>
          <div style={{ fontSize: 24 }}>🎉</div>
          <div>
            <div style={{ fontSize: 13, fontWeight: 800, color: '#166534', marginBottom: 2 }}>Pinjaman Anda Disetujui!</div>
            <div style={{ fontSize: 11, color: '#15803d', lineHeight: 1.4 }}>
              Saat ini menunggu proses pencairan dana oleh Admin sesuai metode yang Anda pilih (**{loan.metode?.toUpperCase()}**). Mohon ditunggu ya! 😊
            </div>
          </div>
        </div>
      )}

      <div className="card" style={{ padding: 14, marginBottom: 12, background: '#f8fafc', border: '1px solid #e2e8f0' }}>
        {/* Prominent Nominal Display */}
        <div style={{ background: 'linear-gradient(135deg, #1e293b 0%, #334155 100%)', borderRadius: 12, padding: '16px', marginBottom: 16, color: '#fff', textAlign: 'center', boxShadow: '0 4px 12px rgba(0,0,0,0.1)' }}>
          <div style={{ fontSize: 10, fontWeight: 800, opacity: 0.8, textTransform: 'uppercase', letterSpacing: '1.5px', marginBottom: 4 }}>NILAI PENGAJUAN</div>
          <div style={{ fontSize: 28, fontWeight: 900, letterSpacing: '-0.5px' }}>{fmt(loan.jumlah)}</div>
        </div>

        {bungaInfo && (
          <div style={{ background: '#fffbeb', border: '1px solid #fde68a', borderRadius: 12, padding: '10px 12px', marginBottom: 14, fontSize: 12 }}>
            <div style={{ fontSize: 10, fontWeight: 800, color: '#b45309', textTransform: 'uppercase', marginBottom: 6 }}>Bunga flat {bungaInfo.persen}% / bulan</div>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}><span>Bunga per bulan</span><b>{fmt(bungaInfo.perBulan)}</b></div>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}><span>Total bunga</span><b>{fmt(bungaInfo.total)}</b></div>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}><span>Bunga terbayar</span><b style={{ color: '#16a34a' }}>{fmt(bungaInfo.terbayar)}</b></div>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}><span>Sisa bunga</span><b style={{ color: bungaInfo.sisa > 0 ? '#b45309' : '#16a34a' }}>{fmt(bungaInfo.sisa)}</b></div>
            <div style={{ fontSize: 11, color: '#92400e', marginTop: 6, lineHeight: 1.4 }}>Bunga ikut ditagih setiap bayar angsuran. Jika dilunasi lebih cepat, sisa bunga tetap dibayar penuh.</div>
          </div>
        )}

        <div style={{ fontSize: 10, color: '#94a3b8', fontWeight: 800, textTransform: 'uppercase', marginBottom: 10 }}>Rincian Pelunasan & Penjamin</div>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
          <div>
            <label className="lbl" style={{ fontSize: 10 }}>Metode Pelunasan</label>
            <div style={{ fontSize: 13, fontWeight: 700, color: '#1e293b' }}>
              {loan.jenis_pelunasan === 'angsur' ? `Cicilan ${loan.jumlah_cicilan}x (bulanan)` : 'Sekaligus'}
            </div>
          </div>
          <div>
            <label className="lbl" style={{ fontSize: 10 }}>Target Pelunasan</label>
            <div style={{ fontSize: 13, fontWeight: 700, color: '#be123c' }}>{fmtDate(loan.tgl_lunas)}</div>
          </div>
          <div>
            <label className="lbl" style={{ fontSize: 10 }}>Penanggung Jawab</label>
            <div style={{ fontSize: 13, fontWeight: 700, color: '#1e293b' }}>{loan.penjamin_nama || '-'}</div>
          </div>
          <div>
            <label className="lbl" style={{ fontSize: 10 }}>HP Penanggung Jawab</label>
            <div style={{ fontSize: 13, fontWeight: 700 }}>
              {loan.penjamin_hp ? (
                <a href={`tel:${loan.penjamin_hp}`} style={{ color: '#2563eb', textDecoration: 'none' }}>📞 {loan.penjamin_hp}</a>
              ) : '-'}
            </div>
          </div>
          <div>
            <label className="lbl" style={{ fontSize: 10 }}>Metode Pencairan</label>
            <div style={{ fontSize: 13, fontWeight: 700, color: loan.metode === 'transfer' ? '#0284c7' : '#059669' }}>
              {loan.metode === 'transfer' ? '🏦 TRANSFER BANK' : '💵 TUNAI (CASH)'}
            </div>
          </div>
        </div>

        {loan.metode === 'transfer' && (
          <div style={{ marginTop: 12, padding: '12px', background: '#fff', borderRadius: 10, border: '1px solid #bae6fd' }}>
            <div style={{ fontSize: 10, fontWeight: 800, color: '#0369a1', textTransform: 'uppercase', marginBottom: 8, display: 'flex', alignItems: 'center', gap: 4 }}>
              <span>🏦</span> Detail Rekening Tujuan
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1.5fr', gap: 8 }}>
              <div><label className="lbl" style={{ fontSize: 9 }}>Bank</label><div style={{ fontSize: 12, fontWeight: 700 }}>{loan.rek_bank || '-'}</div></div>
              <div><label className="lbl" style={{ fontSize: 9 }}>No. Rekening</label><div style={{ fontSize: 12, fontWeight: 700, letterSpacing: '0.5px' }}>{loan.rek_nomor || '-'}</div></div>
              <div style={{ gridColumn: 'span 2' }}><label className="lbl" style={{ fontSize: 9 }}>Atas Nama</label><div style={{ fontSize: 12, fontWeight: 700 }}>{loan.rek_nama || '-'}</div></div>
            </div>
          </div>
        )}
        
      </div>

      <div style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: 16, padding: '16px', marginBottom: 12 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
          <div style={{ fontSize: 11, fontWeight: 800, color: '#64748b', textTransform: 'uppercase' }}>🎯 Tujuan & Alasan</div>
          <span style={{ background: '#f1f5f9', color: '#475569', fontSize: 10, fontWeight: 800, padding: '4px 10px', borderRadius: 100 }}>{loan.tujuan}</span>
        </div>
        <div style={{ fontSize: 14, color: '#1e293b', fontWeight: 600, lineHeight: 1.5, background: '#f8fafc', padding: '12px', borderRadius: 12, border: '1px dashed #cbd5e1' }}>
          {loan.keterangan ? `"${loan.keterangan}"` : 'Tidak ada keterangan tambahan.'}
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 12, fontSize: 11, color: '#64748b' }}>
          <span>Pinjaman aktif lainnya:</span>
          {(() => {
            const allLoans = useAppStore.getState().loans || [];
            const otherLoans = allLoans.filter(l => l.warga_id === loan.warga_id && l.id !== loan.id && ['AKTIF', 'TERLAMBAT'].includes(l.status));
            const totalHutang = otherLoans.reduce((sum, l) => sum + l.sisa, 0);
            return (
              <span style={{ fontWeight: 800, color: totalHutang > 0 ? '#dc2626' : '#16a34a' }}>
                {totalHutang > 0 ? fmt(totalHutang) : 'Rp 0'}
              </span>
            );
          })()}
        </div>
        {['AKTIF', 'TERLAMBAT', 'LUNAS'].includes(loan.status) && (
          <div style={{ marginTop: 10, paddingTop: 10, borderTop: '1px solid #f1f5f9' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 10, color: '#94a3b8', marginBottom: 4 }}>
              <span>Terbayar {pct}%</span>
              <span>Sisa {fmt(loan.sisa)}</span>
            </div>
            <div className="progress-bar">
              <div style={{ height: '100%', width: pct + '%', background: loan.status === 'TERLAMBAT' ? '#dc2626' : loan.status === 'LUNAS' ? '#16a34a' : '#2563eb', borderRadius: 2 }} />
            </div>
            {paidBeforeSystem > 0 && (
              <div style={{ marginTop: 10, background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: 10, padding: '9px 10px', fontSize: 11 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                  <span style={{ color: '#64748b' }}>Terbayar sebelum sistem</span>
                  <b style={{ color: '#0f172a' }}>{fmt(paidBeforeSystem)}</b>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ color: '#64748b' }}>Terbayar lewat sistem</span>
                  <b style={{ color: '#16a34a' }}>{fmt(systemPaidTotal)}</b>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {canApproveInitial && (
        <div className="g2" style={{ marginBottom: 10 }}>
          <button className="btn-success btn-block" onClick={onApprove}>
            {settings?.approval_2tahap ? 'Setujui (Admin)' : `Setujui (${isAdmin ? 'Admin' : 'Bendahara'})`}
          </button>
          <button className="btn-danger btn-block" onClick={() => setShowTolak(true)}>Tolak</button>
        </div>
      )}

      {canApproveSecond && (
        <div>
          <div className="alert-w" style={{ marginBottom: 10, fontSize: 12 }}>⏳ Menunggu persetujuan Bendahara</div>
          <div className="g2" style={{ marginBottom: 10 }}>
            <button className="btn-success btn-block" onClick={onApproveBendahara}>✓ Setujui (Bendahara)</button>
            <button className="btn-danger btn-block" onClick={() => setShowTolak(true)}>✗ Tolak</button>
          </div>
        </div>
      )}

      {loan.status === 'TERLAMBAT' && (
        <div style={{ background: '#fef2f2', border: '1px solid #fca5a5', borderRadius: 8, padding: '10px 12px', marginBottom: 10 }}>
          <div style={{ fontSize: 13, fontWeight: 700, color: '#b91c1c', marginBottom: 2 }}>Melewati Jatuh Tempo</div>
          <div style={{ fontSize: 12, color: '#64748b' }}>Jatuh tempo: {fmtDate(loan.tgl_lunas)}</div>
          <div style={{ fontSize: 12, fontWeight: 600, color: '#b91c1c' }}>{daysLate} hari terlambat</div>
        </div>
      )}

      {canDisburse && (
        <div style={{ marginBottom: 10 }}>
          <div className="alert-i" style={{ fontSize: 11, marginBottom: 6 }}>
            {settings?.approval_2tahap ? 'Bendahara dapat melanjutkan pencairan setelah approval lengkap.' : 'Admin atau Bendahara dapat melanjutkan pencairan pinjaman ini.'}
          </div>
          <button className="btn-primary btn-block" style={{ background: '#15803d' }}
            onClick={() => {
              useAppStore.getState().setModal({ type: 'pinjaman_cairkan', id: loan.id });
            }}>Cairkan Pinjaman</button>
        </div>
      )}

      {['AKTIF', 'TERLAMBAT'].includes(loan.status) && isAdmin && (
        <div style={{ marginBottom: 10 }}>
          <button className="btn-ghost btn-block" style={{ borderColor: '#bfdbfe', color: '#1d4ed8', fontWeight: 800 }} onClick={() => setShowRestructure(true)}>
            Ubah Skema Pembayaran
          </button>
        </div>
      )}

      {/* Satu pintu: bila Multi Payment aktif, angsuran dicatat di sana (form lama tetap untuk flag mati). */}
      {['AKTIF', 'TERLAMBAT'].includes(loan.status) && (isAdmin || isBendahara) && onOpenMultiPayment && (
        <div style={{ marginBottom: 10 }}>
          <button type="button" className="btn-primary btn-block" style={{ background: '#e11d48' }} onClick={onOpenMultiPayment}>
            🧾 Bayar Angsuran lewat Multi Payment
            <span style={{ display: 'block', fontSize: 11, fontWeight: 600, opacity: 0.9, marginTop: 2 }}>Cicilan atau lunasi, biaya admin pelunasan ikut otomatis</span>
          </button>
        </div>
      )}
      {['AKTIF', 'TERLAMBAT'].includes(loan.status) && (isAdmin || isBendahara) && !onOpenMultiPayment && (
        <div style={{ marginBottom: 10 }}>
          <div style={{ fontSize: 12, fontWeight: 600, marginBottom: 8 }}>Input Pembayaran Angsuran</div>
          <div className="g2">
            <RupiahInput inputMode="numeric" value={payForm.jumlah} onChange={e => setPayForm(p => ({ ...p, jumlah: e.target.value }))} placeholder="Nominal pokok..." />
            <input 
              type="date" 
              value={payForm.tgl} 
              min={loan.tanggal_dicairkan || loan.tanggal_disetujui || loan.tanggal}
              max={todayStr()}
              onChange={e => setPayForm(p => ({ ...p, tgl: e.target.value }))} 
            />
          </div>
          <CustomSelect
            label="Metode"
            options={[{ id: 'cash', nama: 'Cash' }, { id: 'transfer', nama: 'Transfer' }]}
            value={payForm.metode}
            onChange={metode => setPayForm(p => ({ ...p, metode }))}
          />
          {nomInput > loan.sisa && loan.sisa > 0 && <div className="alert-d" style={{ marginTop: 6, fontSize: 12 }}>⚠️ Nominal ({fmt(nomInput)}) melebihi sisa ({fmt(loan.sisa)}). Sesuaikan nominal.</div>}
          <TransactionProofUpload value={payForm.bukti} onChange={bukti => setPayForm(p => ({ ...p, bukti }))} onUploadingChange={setUploadingPaymentProof} folder="danawarga/angsuran" />
          {nomInput > 0 && (
            <div style={{ background: (isLunas && adminFeeTagih > 0) || bungaTagih > 0 ? '#fefce8' : '#f0fdf4', border: '1px solid ' + ((isLunas && adminFeeTagih > 0) || bungaTagih > 0 ? '#fde047' : '#86efac'), borderRadius: 8, padding: '10px 12px', marginTop: 8 }}>
              {(isLunas && adminFeeTagih > 0) || bungaTagih > 0 ? (
                <div>
                  <div style={{ fontSize: 11, fontWeight: 700, color: '#713f12', marginBottom: 6 }}>💰 {isLunas ? 'PELUNASAN — ' : ''}Rincian Tagihan</div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, marginBottom: 3 }}><span>Pokok pinjaman</span><span>{fmt(Math.min(nomInput, loan.sisa))}</span></div>
                  {bungaTagih > 0 && <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, color: '#b45309', marginBottom: 3 }}><span>Bunga{isLunas ? ' (sisa bunga)' : ''}</span><span style={{ fontWeight: 700 }}>+{fmt(bungaTagih)}</span></div>}
                  {isLunas && adminFeeTagih > 0 && <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, color: '#b45309', marginBottom: 3 }}><span>Biaya admin</span><span style={{ fontWeight: 700 }}>+{fmt(adminFeeTagih)}</span></div>}
                  <div style={{ borderBottom: '1px solid #fde047', marginBottom: 6, paddingBottom: 3 }} />
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 14, fontWeight: 800, color: '#713f12' }}><span>Total diterima</span><span>{fmt(totalTagih)}</span></div>
                </div>
              ) : (
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, fontWeight: 700, color: '#15803d' }}>
                  <span>{isLunas ? 'Total pelunasan' : 'Total bayar'}</span><span>{fmt(Math.min(nomInput, loan.sisa))}</span>
                </div>
              )}
            </div>
          )}
          <button className="btn-primary btn-block" disabled={(nomInput > loan.sisa && loan.sisa > 0) || uploadingPaymentProof} style={{ marginTop: 8, background: isLunas ? '#15803d' : '#dc2626', opacity: uploadingPaymentProof ? 0.5 : 1 }}
            onClick={() => {
              if (uploadingPaymentProof) return alert('Tunggu upload bukti selesai');
              if (!payForm.jumlah || nomInput <= 0) return alert('Masukkan nominal');
              if (!metodeSah(payForm.metode)) return alert(PESAN_METODE);
              if (nomInput > loan.sisa && loan.sisa > 0) return alert('Nominal melebihi sisa pokok pinjaman (' + fmt(loan.sisa) + ').');
              const data = { jumlah: nomInput, admin: adminFeeTagih, bunga: bungaTagih, tgl: payForm.tgl, metode: payForm.metode, bukti: payForm.bukti };
              // Isi yang sama = ID yang sama, supaya kirim ulang tidak tercatat dua kali.
              const sig = JSON.stringify([loan.id, data.jumlah, data.tgl, data.metode, data.bukti]);
              if (batchRef.current.sig !== sig) batchRef.current = { sig, id: createAdminBatchId() };
              onPayment({ ...data, batchId: batchRef.current.id });
            }}>
            {uploadingPaymentProof ? 'Tunggu Upload Selesai' : isLunas && (adminFeeTagih > 0 || bungaTagih > 0) ? '✓ Catat Pelunasan — Terima ' + fmt(totalTagih) : isLunas ? '✓ Catat Pelunasan' : bungaTagih > 0 ? 'Catat Pembayaran — Terima ' + fmt(totalTagih) : 'Catat Pembayaran'}
          </button>
        </div>
      )}

      {loanPayments.length > 0 && (
        <div>
          <div style={{ fontSize: 11, fontWeight: 700, color: '#64748b', marginBottom: 6, textTransform: 'uppercase' }}>Riwayat Pembayaran</div>
          {loanPayments.map(p => (
            <div key={p.id} style={{ display: 'flex', justifyContent: 'space-between', padding: '6px 0', borderBottom: '1px solid #f1f5f9', fontSize: 12 }}>
              <span>
                {fmtDate(p.tanggal)}
                {stripBatchMarker(p.keterangan) && <span style={{ color: '#94a3b8' }}> - {stripBatchMarker(p.keterangan)}</span>}
              </span>
              <span style={{ fontWeight: 700, color: '#16a34a', textAlign: 'right' }}>
                {fmt(getPaymentAmount(p))}
                {Number(p.bunga_bayar) > 0 && <span style={{ display: 'block', fontSize: 10, fontWeight: 600, color: '#b45309' }}>+ bunga {fmt(p.bunga_bayar)}</span>}
              </span>
            </div>
          ))}
        </div>
      )}

      <button className="btn-ghost btn-block" style={{ marginTop: 10 }} onClick={onClose}>Tutup</button>
    </div>
  );
}
