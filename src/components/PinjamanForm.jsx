import { useState } from 'react';
import { fmt, fmtDate, todayStr } from '../utils';
import CustomSelect from './CustomSelect';
import { getBatasCashPinjaman } from '../lib/batasCashPinjaman';
import RupiahInput from './RupiahInput';
import { MAKS_HARI_SEKALIGUS, batasSekaligus, cekJumlahPinjaman, cekTargetSekaligus, isPenjaminWajib, plafonPinjaman } from '../lib/aturanPinjaman';
import { bungaUntukEdit, bungaUntukPengajuan, tenorBulan } from '../lib/bungaPinjaman';
import { rincianPinjaman } from '../lib/rincianPinjaman';
import { addMonths } from '../lib/tunggakanPinjaman';
import ReviewPinjaman from './ReviewPinjaman';

const TUJUAN = ['Kebutuhan rumah tangga', 'Pendidikan', 'Kesehatan', 'Usaha', 'Lainnya'];

export default function PinjamanForm({ onSubmit, onClose, user, settings, fin, data, terapkanAturan = false, saldoTabungan = 0, atasNama = '', onReview }) {
  const [f, setF] = useState(data ? {
    jumlah: String(data.jumlah || ''), tujuan: data.tujuan || '',
    jenis_pelunasan: data.jenis_pelunasan || 'sekaligus',
    jumlah_cicilan: data.jumlah_cicilan || '',
    siklus_angsuran: 'bulanan', // server, jadwal, dan pengingat hanya mengenal cicilan bulanan
    tanggal: data.tanggal || todayStr(), tgl_lunas: data.tgl_lunas || '',
    penjamin_nama: data.penjamin_nama || '', penjamin_hp: data.penjamin_hp || '',
    metode: (data.metode || 'cash') === 'cash' && (+data.jumlah || 0) > getBatasCashPinjaman(settings) ? 'transfer' : (data.metode || 'cash'),
    setuju: true,
    rek_bank: data.rek_bank || '', rek_nomor: data.rek_nomor || '', rek_nama: data.rek_nama || '',
    keterangan: data.keterangan || '',
  } : {
    jumlah: '', tujuan: '', jenis_pelunasan: '',
    jumlah_cicilan: '', siklus_angsuran: 'bulanan',
    tanggal: todayStr(), tgl_lunas: '',
    penjamin_nama: '', penjamin_hp: '', metode: 'cash',
    rek_bank: '', rek_nomor: '', rek_nama: '', keterangan: '',
  });

  // Helper: Auto calculate target date
  const updateTargetDate = (jenis, count, startDate) => {
    setF(p => ({ ...p, tgl_lunas: jenis === 'angsur' ? addMonths(startDate || todayStr(), parseInt(count) || 1) : '' }));
  };

  const feeAktif = settings?.admin_fee_aktif;
  // Pengajuan baru ikut setting; edit memakai pilihan yang terkunci di pinjaman.
  const feeDipotong = feeAktif && (data?.id ? data?.admin_fee_dipotong === true : settings?.admin_fee_waktu === 'awal');
  const feePct = settings?.admin_fee_persen || 0;
  const feeMin = settings?.admin_fee_minimal || 0;
  const calculatedFee = +f.jumlah > 0 ? Math.round(+f.jumlah * (feePct / 100)) : 0;
  const feeRp = +f.jumlah > 0 ? Math.max(calculatedFee, feeMin) : 0;
  const danaArsedia = Math.max(0, fin?.danaArsedia || 0);
  const maxCicilan = Math.max(1, Number(settings?.pinjaman_max_cicilan) || 12);
  const jumlahCicilan = Math.max(1, Number(f.jumlah_cicilan) || 0);
  const cicilanOptions = Array.from({ length: maxCicilan }, (_, i) => i + 1);
  const batasCash = getBatasCashPinjaman(settings);
  const wajibTransfer = (+f.jumlah || 0) > batasCash;
  const [autoTransferInfo, setAutoTransferInfo] = useState(false);
  // Aturan Setting (minimal, kelipatan, plafon) hanya untuk pengajuan baru.
  const aturanError = terapkanAturan ? cekJumlahPinjaman(f.jumlah, settings, { saldoTabungan, fmt }) : null;
  const plafon = terapkanAturan ? plafonPinjaman(settings, saldoTabungan) : null;
  const penjaminWajib = isPenjaminWajib(settings);
  const targetError = cekTargetSekaligus(f);
  // Bunga flat: pengajuan baru memakai % dari Setting, edit memakai % yang terkunci di pinjaman.
  const bungaDraft = { ...f, jumlah_cicilan: jumlahCicilan };
  const bungaPreview = terapkanAturan
    ? bungaUntukPengajuan(bungaDraft, settings)
    : (data?.bunga_total ? { bunga_persen: data.bunga_persen, ...bungaUntukEdit(data, bungaDraft) } : {});
  const bungaTotal = Number(bungaPreview.bunga_total) || 0;
  const [review, setReview] = useState(false);
  const bukaReview = (buka) => { setReview(buka); onReview?.(buka); };

  const changeJumlah = (value) => {
    const pindahKeTransfer = f.metode === 'cash' && (+value || 0) > batasCash;
    setF(p => ({ ...p, jumlah: value, ...(pindahKeTransfer ? { metode: 'transfer' } : {}) }));
    if (pindahKeTransfer) setAutoTransferInfo(true);
  };

  const periksa = () => {
    if (!f.jumlah || +f.jumlah <= 0) return alert('Masukkan jumlah pinjaman');
    if (aturanError) return alert(aturanError);
    if (+f.jumlah > danaArsedia) return alert(`Jumlah pinjaman (${fmt(+f.jumlah)}) melebihi dana yang tersedia (${fmt(danaArsedia)}).`);
    if (f.metode === 'cash' && wajibTransfer) return alert(`Pinjaman di atas ${fmt(batasCash)} wajib dicairkan lewat Transfer. Pilih Transfer dan isi data rekening.`);
    if (!f.tujuan) return alert('Pilih tujuan pinjaman');
    if (f.jenis_pelunasan === 'angsur' && !f.jumlah_cicilan) return alert('Pilih jumlah cicilan');
    if (f.jenis_pelunasan === 'angsur' && jumlahCicilan > maxCicilan) return alert(`Jumlah cicilan maksimal ${maxCicilan} kali.`);
    if (!f.tgl_lunas) return alert('Masukkan target pelunasan');
    if (f.tgl_lunas < f.tanggal) return alert('Target pelunasan tidak boleh lebih awal dari tanggal pengajuan!');
    if (targetError) return alert(targetError);
    if (penjaminWajib && !f.penjamin_nama.trim()) return alert('Masukkan nama penjamin / penanggung jawab');
    if (penjaminWajib && !f.penjamin_hp.trim()) return alert('Masukkan nomor HP penjamin');
    if (f.metode === 'transfer') {
      if (!f.rek_bank.trim()) return alert('Masukkan nama bank');
      if (!f.rek_nomor.trim()) return alert('Masukkan nomor rekening');
      if (!f.rek_nama.trim()) return alert('Masukkan nama pemilik rekening');
    }
    bukaReview(true);
  };

  if (review) {
    return (
      <ReviewPinjaman
        data={f} atasNama={atasNama} edit={Boolean(data)}
        nama={atasNama || data?.nama_peminjam || user?.nama}
        rincian={rincianPinjaman({ data: bungaDraft, bunga: bungaPreview, biayaAdmin: feeAktif ? feeRp : 0, dipotong: feeDipotong })}
        ketentuan={settings?.sk_pinjaman}
        onUbah={() => bukaReview(false)}
        onKirim={setuju_teks => onSubmit({ ...f, setuju_teks })}
      />
    );
  }

  return (
    <div>
      {!atasNama && <h2 style={{ fontSize: 16, fontWeight: 700, marginBottom: 16 }}>{data ? '✏️ Edit Pengajuan' : 'Ajukan Pinjaman'}</h2>}

      <div className="field">
        <label className="lbl">Jumlah Pinjaman (Rp)</label>
        <RupiahInput inputMode="numeric" value={f.jumlah} onChange={e => changeJumlah(e.target.value)} placeholder="0" />
        {fin && <div style={{ fontSize: 11, color: +f.jumlah > danaArsedia ? '#dc2626' : '#64748b', marginTop: 4 }}>
          Dana tersedia: {fmt(danaArsedia)}{+f.jumlah > danaArsedia ? ' ⚠ Melebihi batas' : ''}
        </div>}
        {plafon && !aturanError && (
          <div style={{ fontSize: 11, color: '#64748b', marginTop: 2 }}>
            Batas pinjaman {atasNama || 'Anda'}: {fmt(plafon.nilai)}{plafon.sumber === 'tabungan' ? ` (${plafon.kali}× saldo tabungan)` : ''}
          </div>
        )}
        {aturanError && <div style={{ fontSize: 11, color: '#dc2626', fontWeight: 700, marginTop: 2 }}>⚠ {aturanError}</div>}
      </div>

      <CustomSelect 
        label="Tujuan Pinjaman"
        placeholder="-- Pilih tujuan --"
        options={TUJUAN.map(t => ({ id: t, nama: t }))}
        value={f.tujuan}
        onChange={val => setF(p => ({ ...p, tujuan: val }))}
      />

      <div className="field">
        <label className="lbl">Tanggal Pengajuan</label>
        <input type="date" value={f.tanggal} disabled style={{ background: '#f1f5f9', color: '#64748b', cursor: 'not-allowed' }} />
        <div style={{ fontSize: 10, color: '#1e293b', fontWeight: 700, marginTop: 4, textTransform: 'uppercase' }}>
          🗓️ {fmtDate(f.tanggal)}
        </div>
      </div>

      <CustomSelect 
        label="Jenis Pelunasan"
        placeholder="-- Pilih Jenis Pelunasan --"
        options={[
          { id: 'sekaligus', nama: `SEKALIGUS MAKS ${MAKS_HARI_SEKALIGUS} HARI` },
          { id: 'angsur', nama: 'CICILAN' }
        ]}
        value={f.jenis_pelunasan}
        onChange={val => {
          setF(p => ({ ...p, jenis_pelunasan: val }));
          updateTargetDate(val, f.jumlah_cicilan, f.tanggal);
        }}
      />

      {f.jenis_pelunasan === 'angsur' && (
        <>
          <CustomSelect 
            label="Jumlah Cicilan"
            placeholder="-- Pilih jumlah cicilan --"
            options={cicilanOptions.map(n => ({ id: String(n), nama: `${n} KALI (${n} BULAN)` }))}
            value={String(f.jumlah_cicilan)}
            onChange={val => {
              setF(p => ({ ...p, jumlah_cicilan: val }));
              updateTargetDate(f.jenis_pelunasan, val, f.tanggal);
            }}
          />
        </>
      )}

      <div className="field">
        <label className="lbl">Target Pelunasan</label>
        <input 
          type="date" 
          value={f.tgl_lunas} 
          min={f.tanggal}
          max={f.jenis_pelunasan === 'sekaligus' ? batasSekaligus(f.tanggal) : undefined}
          onChange={e => setF(p => ({ ...p, tgl_lunas: e.target.value }))} 
        />
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 4 }}>
          <div style={{ fontSize: 10, color: '#1e293b', fontWeight: 700, textTransform: 'uppercase' }}>
            🏁 {f.tgl_lunas ? fmtDate(f.tgl_lunas) : 'BELUM DIISI'}
          </div>
          {f.jenis_pelunasan === 'angsur' && <div style={{ fontSize: 9, color: '#64748b' }}>* Otomatis</div>}
        </div>
        {targetError
          ? <div role="alert" style={{ fontSize: 12, color: '#dc2626', fontWeight: 700, marginTop: 4 }}>{targetError}</div>
          : f.jenis_pelunasan === 'sekaligus' && <div style={{ fontSize: 12, color: '#64748b', marginTop: 4 }}>Paling lambat {fmtDate(batasSekaligus(f.tanggal))}.</div>}
      </div>

      <div className="field">
        <label className="lbl">Penjamin / Penanggung Jawab{penjaminWajib ? '' : ' (opsional)'}</label>
        <input type="text" value={f.penjamin_nama} onChange={e => setF(p => ({ ...p, penjamin_nama: e.target.value }))} placeholder="Nama penjamin..." />
      </div>

      <div className="field">
        <label className="lbl">No. HP Penjamin{penjaminWajib ? '' : ' (opsional)'}</label>
        <input type="tel" inputMode="numeric" value={f.penjamin_hp} onChange={e => setF(p => ({ ...p, penjamin_hp: e.target.value }))} placeholder="0812..." />
      </div>

      <div className="field">
        <label className="lbl">Keterangan Tambahan (Opsional)</label>
        <textarea 
          value={f.keterangan} 
          onChange={e => setF(p => ({ ...p, keterangan: e.target.value }))} 
          placeholder="Contoh: Urgent untuk biaya RS, mohon segera diproses..." 
          rows={3}
          style={{ width: '100%', padding: '12px', borderRadius: 12, border: '1px solid #e2e8f0', fontSize: 14, fontFamily: 'inherit', outline: 'none' }}
        />
      </div>

      <div className="field">
        <label className="lbl">Metode Pencairan Dana</label>
        <div style={{ display: 'flex', gap: 8 }}>
          {['cash', 'transfer'].map(m => {
            const terkunci = m === 'cash' && wajibTransfer;
            const aktif = f.metode === m;
            return (
              <button key={m} type="button" disabled={terkunci}
                aria-disabled={terkunci}
                onClick={() => { setF(p => ({ ...p, metode: m })); setAutoTransferInfo(false); }}
                style={{ flex: 1, padding: '8px', borderRadius: 8, border: '2px solid', cursor: terkunci ? 'not-allowed' : 'pointer', fontWeight: 600, fontSize: 13, borderColor: aktif ? '#dc2626' : '#e2e8f0', background: terkunci ? '#f1f5f9' : aktif ? '#fef2f2' : '#fff', color: terkunci ? '#94a3b8' : aktif ? '#dc2626' : '#64748b', opacity: terkunci ? 0.7 : 1 }}>
                {m === 'cash' ? (terkunci ? '🔒 Cash' : '💵 Cash') : '🏦 Transfer'}
              </button>
            );
          })}
        </div>
        {wajibTransfer ? (
          <div style={{ fontSize: 11, color: '#b45309', marginTop: 6, lineHeight: 1.5 }}>
            {autoTransferInfo ? 'Metode otomatis dipindah ke Transfer. ' : ''}
            Pinjaman di atas {fmt(batasCash)} wajib dicairkan lewat Transfer.
          </div>
        ) : (
          <div style={{ fontSize: 11, color: '#64748b', marginTop: 6 }}>
            Cash hanya untuk pinjaman sampai {fmt(batasCash)}.
          </div>
        )}
      </div>

      {f.metode === 'transfer' && (
        <div>
          <div className="alert-i" style={{ fontSize: 11, marginBottom: 10 }}>Dana akan ditransfer ke rekening {atasNama || 'Anda'}.</div>
          <div className="field"><label className="lbl">Nama Bank</label><input type="text" value={f.rek_bank} onChange={e => setF(p => ({ ...p, rek_bank: e.target.value }))} placeholder="BCA, Mandiri, BRI..." /></div>
          <div className="field"><label className="lbl">Nomor Rekening</label><input type="text" inputMode="numeric" value={f.rek_nomor} onChange={e => setF(p => ({ ...p, rek_nomor: e.target.value }))} placeholder="1234567890" /></div>
          <div className="field"><label className="lbl">Nama Pemilik Rekening</label><input type="text" value={f.rek_nama} onChange={e => setF(p => ({ ...p, rek_nama: e.target.value }))} placeholder="Sesuai buku tabungan" /></div>
        </div>
      )}

      {feeAktif && +f.jumlah > 0 && (
        <div style={{ background: '#fefce8', border: '1px solid #fde047', borderRadius: 8, padding: '10px 12px', marginBottom: 12 }}>
          <div style={{ fontSize: 12, fontWeight: 700, color: '#854d0e', marginBottom: 4 }}>💰 Biaya Administrasi</div>
          <div style={{ fontSize: 12, color: '#713f12' }}>
            Dikenakan biaya admin <strong>{feePct}%</strong> {feeMin > 0 ? `(Min. ${fmt(feeMin)})` : ''} sebesar <strong>{fmt(feeRp)}</strong> {feeDipotong
              ? <>dipotong saat pencairan. Dana yang diterima: <strong>{fmt(Math.max(0, +f.jumlah - feeRp))}</strong>, cicilan tetap {fmt(+f.jumlah)}.</>
              : 'dibayar saat pelunasan.'}
          </div>
        </div>
      )}

      {bungaTotal > 0 && +f.jumlah > 0 && (
        <div style={{ background: '#fffbeb', border: '1px solid #fcd34d', borderRadius: 12, padding: '12px 14px', marginBottom: 12, fontSize: 12, color: '#78350f' }}>
          <div style={{ fontSize: 12, fontWeight: 800, marginBottom: 8 }}>📊 Rincian Pinjaman Berbunga</div>
          <div style={{ display: 'flex', justifyContent: 'space-between' }}><span>Pokok pinjaman</span><b>{fmt(+f.jumlah)}</b></div>
          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
            <span>Bunga {bungaPreview.bunga_persen}%/bln × {tenorBulan(bungaDraft)} bln</span><b>{fmt(bungaTotal)}</b>
          </div>
          {feeAktif && <div style={{ display: 'flex', justifyContent: 'space-between' }}><span>Jasa admin ({feeDipotong ? 'dipotong saat cair' : 'saat lunas'})</span><b>{fmt(feeRp)}</b></div>}
          <div style={{ display: 'flex', justifyContent: 'space-between', borderTop: '1px dashed #f59e0b', marginTop: 6, paddingTop: 6, fontSize: 13 }}>
            <span style={{ fontWeight: 800 }}>Total dibayar</span><b>{fmt(+f.jumlah + bungaTotal + (feeAktif && !feeDipotong ? feeRp : 0))}</b>
          </div>
          <div style={{ marginTop: 8, fontSize: 11, lineHeight: 1.5 }}>
            ⚠ Bunga flat dihitung dari pokok awal. Jika dilunasi lebih cepat, bunga tetap dibayar penuh.
          </div>
        </div>
      )}

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginTop: 20 }}>
        <button className="btn-ghost" onClick={onClose}>Batal</button>
        {(() => {
          const hasJumlah = f.jumlah && +f.jumlah > 0 && +f.jumlah <= danaArsedia && !aturanError;
          const hasTujuan = f.tujuan !== '';
          const hasCicilan = f.jenis_pelunasan !== 'angsur' || (Boolean(f.jumlah_cicilan) && jumlahCicilan <= maxCicilan);
          const hasTglLunas = f.tgl_lunas && f.tgl_lunas >= f.tanggal && !targetError;
          const hasPenjamin = !penjaminWajib || (f.penjamin_nama.trim() && f.penjamin_hp.trim());
          const hasBank = (f.metode === 'cash' && !wajibTransfer) || (f.rek_bank.trim() && f.rek_nomor.trim() && f.rek_nama.trim());
          
          const canSubmit = hasJumlah && hasTujuan && hasCicilan && hasTglLunas && hasPenjamin && hasBank;

          return (
            <button 
              className="btn-primary" 
              disabled={!canSubmit}
              onClick={periksa}
              style={{ 
                opacity: canSubmit ? 1 : 0.5,
                cursor: canSubmit ? 'pointer' : 'not-allowed',
                filter: canSubmit ? 'none' : 'grayscale(1)',
                transition: 'all 0.3s'
              }}
            >
              {!hasJumlah && f.jumlah && +f.jumlah > danaArsedia ? 'Dana Tidak Cukup' : canSubmit ? 'Periksa Rincian' : 'Lengkapi Data'}
            </button>
          );
        })()}
      </div>
    </div>
  );
}
