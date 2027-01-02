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
import HalamanForm, { Angka, Kolom, Pilihan } from './HalamanForm';
import './simpin/SimpinAdmin.css';

const STATUS = {
  PENDING: ['Menunggu', 'tunggu'], MENUNGGU_BENDAHARA: ['Menunggu bendahara', 'tunggu'], DISETUJUI: ['Disetujui, belum cair', 'tunggu'],
  AKTIF: ['Berjalan', 'jalan'], TERLAMBAT: ['Terlambat', 'gagal'], LUNAS: ['Lunas', 'lunas'], DITOLAK: ['Ditolak', 'gagal'],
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
        <div style={{ fontWeight: 900, fontSize: 15, marginBottom: 4, color: '#0f172a' }}>Ubah cara melunasi</div>
        <div style={{ fontSize: 12, color: '#64748b', marginBottom: 14 }}>Perubahan ini hanya mengatur komitmen pembayaran ke depan. Sisa pinjaman dan riwayat pembayaran tidak diubah.</div>

        <CustomSelect
          label="Cara melunasi"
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
          }}>Simpan perubahan</button>
        </div>
      </div>
    </div>,
    document.body
  );
}

export default function PinjamanDetail({ loan, payments, isAdmin, isBendahara, settings, onApprove, onApproveBendahara, onReject, onPayment, onOpenMultiPayment, onRestructure }) {
  const [showTolak, setShowTolak] = useState(false);
  const [showRestructure, setShowRestructure] = useState(false);
  const [payForm, setPayForm] = useState({ jumlah: '', tgl: todayStr(), metode: metodeAwal(settings), bukti: '' });
  const [uploadingPaymentProof, setUploadingPaymentProof] = useState(false);
  const batchRef = useRef({ sig: '', id: '' });
  if (!loan) return <HalamanForm judul="Detail pinjaman"><p className="hf-ingat">Pinjaman ini tidak ditemukan. Kembali, lalu coba lagi.</p></HalamanForm>;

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

  const pengurus = isAdmin || isBendahara;
  const berjalan = ['AKTIF', 'TERLAMBAT'].includes(loan.status);
  const cair = berjalan || loan.status === 'LUNAS';
  const [status, warnaStatus] = STATUS[loan.status] || [loan.status, ''];
  const lewat = loan.metode === 'transfer' ? 'Transfer' : 'Tunai';
  const jasaDipotong = loan.admin_fee_dipotong === true ? Number(loan.admin_fee) || 0 : 0;
  const pinjamanLain = (useAppStore.getState().loans || [])
    .filter(l => l.warga_id === loan.warga_id && l.id !== loan.id && ['AKTIF', 'TERLAMBAT'].includes(l.status))
    .reduce((sum, l) => sum + l.sisa, 0);
  const tanggal = loan.tanggal_dicairkan ? `cair ${fmtDate(String(loan.tanggal_dicairkan).slice(0, 10))}` : `diajukan ${fmtDate(loan.tanggal)}`;
  const isiLangsung = berjalan && pengurus && !onOpenMultiPayment; // setoran gabungan mati: angsuran dicatat di sini
  const melebihi = nomInput > loan.sisa && loan.sisa > 0;

  const simpanAngsuran = () => {
    if (uploadingPaymentProof) return alert('Tunggu upload bukti selesai');
    if (!payForm.jumlah || nomInput <= 0) return alert('Masukkan nominal');
    if (!metodeSah(payForm.metode)) return alert(PESAN_METODE);
    if (melebihi) return alert('Nominal melebihi sisa pokok pinjaman (' + fmt(loan.sisa) + ').');
    const data = { jumlah: nomInput, admin: adminFeeTagih, bunga: bungaTagih, tgl: payForm.tgl, metode: payForm.metode, bukti: payForm.bukti };
    // Isi yang sama = ID yang sama, supaya kirim ulang tidak tercatat dua kali.
    const sig = JSON.stringify([loan.id, data.jumlah, data.tgl, data.metode, data.bukti]);
    if (batchRef.current.sig !== sig) batchRef.current = { sig, id: createAdminBatchId() };
    onPayment({ ...data, batchId: batchRef.current.id });
  };

  let kaki = null;
  if (canApproveInitial || canApproveSecond) kaki = <>
    <button type="button" className="hd-garis" onClick={() => setShowTolak(true)}>Tolak</button>
    <button type="button" className="hd-buat" onClick={canApproveInitial ? onApprove : onApproveBendahara}>Setujui</button>
  </>;
  else if (canDisburse) kaki = <button type="button" className="hd-buat" onClick={() => useAppStore.getState().setModal({ type: 'pinjaman_cairkan', id: loan.id })}>Cairkan pinjaman</button>;
  else if (isiLangsung) kaki = <>
    <div><small>{isLunas ? 'Total pelunasan' : 'Total diterima'}</small><b>{fmt(totalTagih)}</b></div>
    <button type="button" className="hd-buat" disabled={melebihi || uploadingPaymentProof} onClick={simpanAngsuran}>{uploadingPaymentProof ? 'Menunggu foto...' : isLunas ? 'Catat pelunasan' : 'Catat angsuran'}</button>
  </>;
  else if (berjalan && pengurus) kaki = <button type="button" className="hd-buat" onClick={onOpenMultiPayment}>Catat angsuran</button>;

  return (
    <HalamanForm judul="Detail pinjaman" ket={pengurus ? `${loan.nama_peminjam}, ${tanggal}` : tanggal[0].toUpperCase() + tanggal.slice(1)} kaki={kaki}>
      {showTolak && <TolakModal judul="Tolak Pengajuan Pinjaman" onClose={() => setShowTolak(false)} onConfirm={alasan => { setShowTolak(false); onReject(alasan); }} />}
      {showRestructure && <RestructureModal loan={loan} settings={settings} onClose={() => setShowRestructure(false)} onConfirm={(data) => { setShowRestructure(false); onRestructure?.(data); }} />}

      <section className="hf-kartu">
        <div className="hf-nominal">
          <div className="hf-ujung"><small>{cair ? 'Sisa pinjaman' : loan.status === 'DISETUJUI' ? 'Jumlah disetujui' : 'Jumlah pengajuan'}</small><span className={`sim-tanda ${warnaStatus}`}>{status}</span></div>
          <b>{fmt(cair ? loan.sisa : loan.jumlah)}</b>
          {cair && <>
            <div className="hf-batang"><i style={{ width: `${pct}%` }} /></div>
            <div className="hf-ujung"><small>Sudah dibayar {fmt((Number(loan.jumlah) || 0) - (Number(loan.sisa) || 0))}</small><small>dari {fmt(loan.jumlah)}</small></div>
          </>}
        </div>
        {cair && paidBeforeSystem > 0 && <Angka baris={[['Dibayar sebelum pakai aplikasi', fmt(paidBeforeSystem)], ['Dibayar lewat aplikasi', fmt(systemPaidTotal)]]} />}
      </section>

      {loan.status === 'TERLAMBAT' && <p className="hf-ingat hf-bahaya">Terlambat {daysLate} hari dari batas {fmtDate(loan.tgl_lunas)}.</p>}
      {loan.alasan_tolak && <p className="hf-ingat hf-bahaya">Alasan ditolak: {loan.alasan_tolak}</p>}
      {loan.status === 'DISETUJUI' && (
        <p className="hf-ingat">{pengurus ? `Sudah disetujui, uang belum diserahkan. ${loan.nama_peminjam} meminta ${lewat}.` : `Pinjaman Anda disetujui. Tunggu pengurus menyerahkan uangnya lewat ${lewat}.`}</p>
      )}
      {kunciPengaju?.terkunci && (
        <div className="hf-ingat">
          Warga ini tercatat telat {kunciPengaju.kali} kali (batas kunci {kunciPengaju.batas} kali). Pengajuan tetap bisa diproses; keputusan di admin.
          <RincianTelat rincian={kunciPengaju.rincian} color="var(--dw-kuning)" />
        </div>
      )}

      {isiLangsung && (
        <section className="hf-kartu">
          <Kolom label="Pokok yang dibayar" salah={melebihi ? `Melebihi sisa pinjaman ${fmt(loan.sisa)}.` : ''}>{id => <RupiahInput id={id} inputMode="numeric" value={payForm.jumlah} onChange={e => setPayForm(p => ({ ...p, jumlah: e.target.value }))} placeholder="0" />}</Kolom>
          <Kolom label="Tanggal">{id => <input id={id} type="date" value={payForm.tgl} min={loan.tanggal_dicairkan || loan.tanggal_disetujui || loan.tanggal} max={todayStr()} onChange={e => setPayForm(p => ({ ...p, tgl: e.target.value }))} />}</Kolom>
          <Pilihan label="Dibayar lewat" nilai={payForm.metode} daftar={[['cash', 'Tunai'], ['transfer', 'Transfer']]} onPilih={metode => setPayForm(p => ({ ...p, metode }))} />
          <TransactionProofUpload value={payForm.bukti} onChange={bukti => setPayForm(p => ({ ...p, bukti }))} onUploadingChange={setUploadingPaymentProof} folder="danawarga/angsuran" />
          {nomInput > 0 && <Angka baris={[
            ['Pokok pinjaman', fmt(Math.min(nomInput, loan.sisa))],
            bungaTagih > 0 && [isLunas ? 'Sisa bunga' : 'Bunga', fmt(bungaTagih)],
            adminFeeTagih > 0 && ['Biaya admin', fmt(adminFeeTagih)],
            ['Total diterima', fmt(totalTagih), 'jumlah'],
          ]} />}
        </section>
      )}

      {loanPayments.length > 0 && (
        <section className="hd-kartu">
          <h3 className="hf-judul">Riwayat pembayaran</h3>
          <ul className="hd-daftar">
            {loanPayments.map(p => (
              <li key={p.id}><div className="hd-baris">
                <span className="hd-isi"><b>{fmtDate(p.tanggal)}</b>{stripBatchMarker(p.keterangan) && <small>{stripBatchMarker(p.keterangan)}</small>}</span>
                <span className="hf-kanan"><span className="hd-uang">{fmt(getPaymentAmount(p))}</span>{Number(p.bunga_bayar) > 0 && <small>+ bunga {fmt(p.bunga_bayar)}</small>}</span>
              </div></li>
            ))}
          </ul>
        </section>
      )}

      <section className="hf-kartu">
        <Angka baris={[
          ['Tujuan', loan.tujuan || '-'],
          ['Cara melunasi', loan.jenis_pelunasan === 'angsur' ? `Dicicil ${loan.jumlah_cicilan} kali` : 'Sekaligus'],
          ['Lunas paling lambat', fmtDate(loan.tgl_lunas)],
          ['Dicairkan lewat', lewat],
          loan.metode === 'transfer' && ['Rekening', <>{loan.rek_bank || '-'} {loan.rek_nomor}{loan.rek_nama && <><br />a.n. {loan.rek_nama}</>}</>],
          jasaDipotong > 0 && ['Biaya admin, dipotong saat cair', `${fmt(jasaDipotong)}${loan.admin_fee_lunas ? ' (lunas)' : ''}`],
          jasaDipotong > 0 && ['Uang yang diterima', fmt(Math.max(0, (Number(loan.jumlah) || 0) - jasaDipotong))],
          ['Penjamin', loan.penjamin_nama || '-'],
          loan.penjamin_hp && ['HP penjamin', <a href={`tel:${loan.penjamin_hp}`}>{loan.penjamin_hp}</a>],
          loan.keterangan && ['Keterangan', loan.keterangan],
          ['Pinjaman lain yang berjalan', fmt(pinjamanLain)],
        ]} />
        {berjalan && isAdmin && <button type="button" className="hf-taut" onClick={() => setShowRestructure(true)}>Ubah cara melunasi</button>}
      </section>

      {bungaInfo && (
        <section className="hf-kartu">
          <Angka baris={[
            [`Bunga ${bungaInfo.persen}% per bulan`, fmt(bungaInfo.perBulan)],
            ['Total bunga', fmt(bungaInfo.total)],
            ['Bunga sudah dibayar', fmt(bungaInfo.terbayar)],
            ['Sisa bunga', fmt(bungaInfo.sisa), 'jumlah'],
          ]} />
          <p className="hf-teks">Bunga ikut ditagih setiap bayar angsuran. Jika dilunasi lebih cepat, sisa bunga tetap dibayar penuh.</p>
        </section>
      )}
    </HalamanForm>
  );
}
