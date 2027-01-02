import { useState } from 'react';
import { fmt, fmtDate, todayStr } from '../utils';
import HalamanForm, { Kolom, Pilihan, Rekening } from './HalamanForm';
import { getBatasCashPinjaman } from '../lib/batasCashPinjaman';
import RupiahInput from './RupiahInput';
import { MAKS_HARI_SEKALIGUS, batasSekaligus, cekJumlahPinjaman, cekTargetSekaligus, isPenjaminWajib, plafonPinjaman } from '../lib/aturanPinjaman';
import { bungaUntukEdit, bungaUntukPengajuan, tenorBulan } from '../lib/bungaPinjaman';
import { rincianPinjaman } from '../lib/rincianPinjaman';
import { addMonths } from '../lib/tunggakanPinjaman';
import ReviewPinjaman from './ReviewPinjaman';

const TUJUAN = ['Kebutuhan rumah tangga', 'Pendidikan', 'Kesehatan', 'Usaha', 'Lainnya'];

export default function PinjamanForm({ onSubmit, user, settings, fin, data, terapkanAturan = false, saldoTabungan = 0, atasNama = '', judul = '', pembuka = null }) {
  const [f, setF] = useState(data ? {
    jumlah: String(data.jumlah || ''), tujuan: data.tujuan || '',
    jenis_pelunasan: data.jenis_pelunasan || 'sekaligus',
    jumlah_cicilan: data.jumlah_cicilan || '',
    siklus_angsuran: 'bulanan', // server, jadwal, dan pengingat hanya mengenal cicilan bulanan
    tanggal: data.tanggal || todayStr(), tgl_lunas: data.tgl_lunas || '',
    penjamin_nama: data.penjamin_nama || '', penjamin_hp: data.penjamin_hp || '',
    metode: (data.metode || 'cash') === 'cash' && (+data.jumlah || 0) > getBatasCashPinjaman(settings) ? '' : (data.metode || 'cash'),
    setuju: true,
    rek_bank: data.rek_bank || '', rek_nomor: data.rek_nomor || '', rek_nama: data.rek_nama || '',
    keterangan: data.keterangan || '',
  } : {
    jumlah: '', tujuan: '', jenis_pelunasan: '',
    jumlah_cicilan: '', siklus_angsuran: 'bulanan',
    tanggal: todayStr(), tgl_lunas: '',
    penjamin_nama: '', penjamin_hp: '', metode: '', // Tunai atau Transfer selalu dipilih sendiri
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

  const changeJumlah = (value) => {
    // Tunai yang tadinya dipilih dilepas bila jumlahnya melewati batas tunai.
    setF(p => ({ ...p, jumlah: value, ...(p.metode === 'cash' && (+value || 0) > batasCash ? { metode: '' } : {}) }));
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
    if (!f.metode) return alert('Pilih Tunai atau Transfer');
    if (f.metode === 'transfer') {
      if (!f.rek_bank.trim()) return alert('Masukkan nama bank');
      if (!f.rek_nomor.trim()) return alert('Masukkan nomor rekening');
      if (!f.rek_nama.trim()) return alert('Masukkan nama pemilik rekening');
    }
    setReview(true);
  };

  if (review) {
    return (
      <ReviewPinjaman
        data={f} atasNama={atasNama} edit={Boolean(data)}
        nama={atasNama || data?.nama_peminjam || user?.nama}
        rincian={rincianPinjaman({ data: bungaDraft, bunga: bungaPreview, biayaAdmin: feeAktif ? feeRp : 0, dipotong: feeDipotong })}
        ketentuan={settings?.sk_pinjaman}
        onUbah={() => setReview(false)}
        onKirim={setuju_teks => onSubmit({ ...f, setuju_teks })}
      />
    );
  }

  const ubah = (k, v) => setF(p => ({ ...p, [k]: v }));
  const kurangDana = +f.jumlah > danaArsedia;
  const hasJumlah = f.jumlah && +f.jumlah > 0 && !kurangDana && !aturanError;
  const hasCicilan = f.jenis_pelunasan !== 'angsur' || (Boolean(f.jumlah_cicilan) && jumlahCicilan <= maxCicilan);
  const hasTglLunas = f.tgl_lunas && f.tgl_lunas >= f.tanggal && !targetError;
  const hasPenjamin = !penjaminWajib || (f.penjamin_nama.trim() && f.penjamin_hp.trim());
  const hasBank = (f.metode === 'cash' && !wajibTransfer) || (f.metode === 'transfer' && f.rek_bank.trim() && f.rek_nomor.trim() && f.rek_nama.trim());
  const canSubmit = Boolean(hasJumlah && f.tujuan && hasCicilan && hasTglLunas && hasPenjamin && hasBank);
  const boleh = penjaminWajib ? '' : ' (boleh kosong)';
  const tujuan = f.tujuan && !TUJUAN.includes(f.tujuan) ? [f.tujuan, ...TUJUAN] : TUJUAN;

  return (
    <HalamanForm
      judul={judul || (data ? 'Ubah pengajuan pinjaman' : 'Ajukan pinjaman')} ket="Saldo belum berubah sampai dicairkan"
      kaki={<>
        <div><small>Jumlah pinjaman</small><b>{fmt(+f.jumlah || 0)}</b></div>
        <button type="button" className="hd-buat" disabled={!canSubmit} onClick={periksa}>{kurangDana ? 'Dana tidak cukup' : canSubmit ? 'Periksa rincian' : 'Lengkapi data'}</button>
      </>}
    >
      {pembuka}
      <section className="hf-kartu">
        <Kolom
          label="Jumlah pinjaman" salah={kurangDana ? `Melebihi dana yang tersedia, ${fmt(danaArsedia)}.` : aturanError}
          ket={<>{fin && `Dana tersedia ${fmt(danaArsedia)}.`}{plafon && ` Batas pinjaman ${atasNama || 'Anda'} ${fmt(plafon.nilai)}${plafon.sumber === 'tabungan' ? ` (${plafon.kali}× saldo tabungan)` : ''}.`}</>}
        >{id => <RupiahInput id={id} className="hf-besar" value={f.jumlah} onChange={e => changeJumlah(e.target.value)} placeholder="0" />}</Kolom>
        <Kolom label="Tujuan pinjaman">{id => (
          <select id={id} className={f.tujuan ? '' : 'kosong'} value={f.tujuan} onChange={e => ubah('tujuan', e.target.value)}>
            <option value="" disabled>Pilih tujuan</option>{tujuan.map(t => <option key={t} value={t}>{t}</option>)}
          </select>
        )}</Kolom>
        <Pilihan label="Cara melunasi" nilai={f.jenis_pelunasan} daftar={[['angsur', 'Dicicil'], ['sekaligus', 'Sekaligus']]}
          onPilih={val => { if (val === f.jenis_pelunasan) return; ubah('jenis_pelunasan', val); updateTargetDate(val, f.jumlah_cicilan, f.tanggal); }} />
        {f.jenis_pelunasan === 'angsur' && (
          <Kolom label="Jumlah cicilan" salah={targetError} ket={f.jumlah_cicilan && f.tgl_lunas ? `Lunas ${fmtDate(f.tgl_lunas)}, dihitung otomatis.` : ''}>{id => (
            <select id={id} className={f.jumlah_cicilan ? '' : 'kosong'} value={String(f.jumlah_cicilan)} onChange={e => { ubah('jumlah_cicilan', e.target.value); updateTargetDate(f.jenis_pelunasan, e.target.value, f.tanggal); }}>
              <option value="" disabled>Pilih jumlah cicilan</option>{cicilanOptions.map(n => <option key={n} value={String(n)}>{n} kali ({n} bulan)</option>)}
            </select>
          )}</Kolom>
        )}
        {f.jenis_pelunasan === 'sekaligus' && (
          <Kolom label="Dilunasi tanggal" salah={targetError} ket={`Paling lambat ${fmtDate(batasSekaligus(f.tanggal))} (${MAKS_HARI_SEKALIGUS} hari).`}>{id => (
            <input id={id} type="date" value={f.tgl_lunas} min={f.tanggal} max={batasSekaligus(f.tanggal)} onChange={e => ubah('tgl_lunas', e.target.value)} />
          )}</Kolom>
        )}
      </section>

      {feeAktif && +f.jumlah > 0 && !(bungaTotal > 0) && (
        <p className="hf-ingat">
          Biaya admin {feePct}%{feeMin > 0 ? ` (minimal ${fmt(feeMin)})` : ''} sebesar {fmt(feeRp)} {feeDipotong
            ? `dipotong saat pencairan. Uang yang diterima ${fmt(Math.max(0, +f.jumlah - feeRp))}, cicilan tetap ${fmt(+f.jumlah)}.`
            : 'dibayar saat pelunasan.'}
        </p>
      )}
      {bungaTotal > 0 && +f.jumlah > 0 && (
        <section className="hf-kartu" aria-label="Yang harus dibayar">
          <dl className="hf-angka">
            <div><dt>Pokok pinjaman</dt><dd>{fmt(+f.jumlah)}</dd></div>
            <div><dt>Bunga {bungaPreview.bunga_persen}% × {tenorBulan(bungaDraft)} bulan</dt><dd>{fmt(bungaTotal)}</dd></div>
            {feeAktif && <div><dt>Biaya admin ({feeDipotong ? 'dipotong saat cair' : 'saat lunas'})</dt><dd>{fmt(feeRp)}</dd></div>}
            <div className="jumlah"><dt>Total dibayar</dt><dd>{fmt(+f.jumlah + bungaTotal + (feeAktif && !feeDipotong ? feeRp : 0))}</dd></div>
          </dl>
          <p className="hf-teks">Bunga dihitung dari pokok awal. Kalau dilunasi lebih cepat, bunga tetap dibayar penuh.</p>
        </section>
      )}

      <section className="hf-kartu">
        <Pilihan
          label="Uang dicairkan lewat" nilai={f.metode} daftar={[['cash', 'Tunai', wajibTransfer], ['transfer', 'Transfer']]} onPilih={m => ubah('metode', m)}
          ket={wajibTransfer ? `Pinjaman di atas ${fmt(batasCash)} wajib lewat Transfer.` : `Tunai hanya untuk pinjaman sampai ${fmt(batasCash)}.`}
        />
        {f.metode === 'transfer' && <Rekening nama={atasNama || 'Anda'} nilai={{ bank: f.rek_bank, nomor: f.rek_nomor, nama: f.rek_nama }} onUbah={(k, v) => ubah(`rek_${k}`, v)} />}
      </section>

      <section className="hf-kartu">
        <Kolom label={`Nama penjamin${boleh}`}>{id => <input id={id} type="text" value={f.penjamin_nama} onChange={e => ubah('penjamin_nama', e.target.value)} placeholder="Nama penjamin" />}</Kolom>
        <Kolom label={`No. HP penjamin${boleh}`}>{id => <input id={id} type="tel" inputMode="numeric" value={f.penjamin_hp} onChange={e => ubah('penjamin_hp', e.target.value)} placeholder="0812..." />}</Kolom>
        <Kolom label="Keterangan (boleh kosong)">{id => <textarea id={id} rows={2} value={f.keterangan} onChange={e => ubah('keterangan', e.target.value)} placeholder="Contoh: biaya rumah sakit" />}</Kolom>
      </section>
    </HalamanForm>
  );
}
