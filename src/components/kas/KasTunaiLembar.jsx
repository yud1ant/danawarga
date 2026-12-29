import { useState } from 'react';
import { createPortal } from 'react-dom';
import useAppStore from '../../store/appStore';
import useAuthStore from '../../store/authStore';
import RupiahInput from '../RupiahInput';
import KembaliTutup from '../KembaliTutup';
import KembaliTutupForm from '../KembaliTutupForm';
import { fmt, fmtDate, todayStr } from '../../utils';
import { getExpenseFunds } from '../../lib/adminPengeluaran';
import { postFinancialTransaction } from '../../lib/financialTransactionRpc';
import { hitungKas, labelAsal, penyebabUntuk, pindahKas, rapikanKet, riwayatTempat, transaksiSelisih } from '../../lib/kasTunai';

// Nomor kiriman tetap sama selama lembarnya terbuka, jadi menekan ulang tidak mencatat dua kali.
const idBaru = () => globalThis.crypto.randomUUID();

function Lembar({ label, sibuk = false, isian = true, onSubmit, onClose, children }) {
  const Kembali = isian ? KembaliTutupForm : KembaliTutup;
  return createPortal(
    <div className="kb-lembar" role="dialog" aria-modal="true" aria-label={label} data-sibuk={sibuk ? 'true' : undefined}>
      <Kembali onTutup={onClose} />
      <form onSubmit={e => { e.preventDefault(); if (!sibuk) onSubmit?.(); }}>{children}</form>
    </div>,
    document.body,
  );
}

const Aksi = ({ sibuk, siap = true, tombol, onClose }) => (
  <div className="kb-aksi">
    <button type="button" className="kb-btn garis" disabled={sibuk} onClick={onClose}>Batal</button>
    <button type="submit" className="kb-btn" disabled={sibuk || !siap}>{sibuk ? 'Menyimpan…' : tombol}</button>
  </div>
);

const Beda = ({ isi, catatan }) => {
  if (isi === '') return null;
  const beda = Number(isi) - catatan;
  return <p className="kb-ket">Menurut catatan {fmt(catatan)}{beda === 0 ? ', cocok.' : `, ${beda < 0 ? 'kurang' : 'lebih'} ${fmt(Math.abs(beda))}.`}</p>;
};

// Isi awal dan mencocokkan memakai lembar yang sama: dua angka hasil hitungan sendiri.
export function LembarHitung({ tenant, data, r, muat, onClose, onSelesai }) {
  const awal = !data.siap;
  const [id] = useState(idBaru);
  const [tunai, setTunai] = useState('');
  const [bank, setBank] = useState('');
  const [salah, setSalah] = useState('');
  const [sibuk, setSibuk] = useState(false);
  const siap = tunai !== '' && bank !== '';
  const kirim = async () => {
    if (!siap) return;
    setSibuk(true);
    setSalah('');
    const h = await hitungKas(tenant, { id, tunai: Number(tunai), bank: Number(bank), ...(awal ? {} : { tunaiLihat: r.tunai, bankLihat: r.bank }) });
    if (h.ok) await onSelesai(Number(tunai) + Number(bank) !== r.seharusnya);
    else {
      if (h.alasan === 'berubah') await muat();
      setSalah(h.pesan);
    }
    setSibuk(false);
  };
  return (
    <Lembar label={awal ? 'Isi tunai dan bank' : 'Cocokkan uang'} sibuk={sibuk} onSubmit={kirim} onClose={onClose}>
      <h2>{awal ? 'Isi tunai dan bank' : 'Cocokkan uang'}</h2>
      <p className="kb-ket">Hitung uang tunai di tangan dan lihat saldo rekening, lalu tulis apa adanya. Angkanya boleh berbeda dari catatan, dan saldo dompet tidak berubah.</p>
      <p className="kb-pesan"><b>Catat dulu semua transaksi yang belum masuk aplikasi.</b>Uang yang sudah ikut dihitung di sini lalu baru dicatat belakangan akan terhitung dua kali.</p>
      <div className="field">
        <label className="lbl" htmlFor="kb-tunai">Uang tunai di tangan (Rp)</label>
        <RupiahInput id="kb-tunai" value={tunai} onChange={e => setTunai(e.target.value)} placeholder="0" />
        {!awal && <Beda isi={tunai} catatan={r.tunai} />}
      </div>
      <div className="field">
        <label className="lbl" htmlFor="kb-bank">Saldo rekening (Rp)</label>
        <RupiahInput id="kb-bank" value={bank} onChange={e => setBank(e.target.value)} placeholder="0" />
        {!awal && <Beda isi={bank} catatan={r.bank} />}
      </div>
      <p className="kb-ket">Tulis 0 kalau tidak ada.</p>
      {salah && <p className="kb-pesan salah" role="alert">{salah}</p>}
      <Aksi sibuk={sibuk} siap={siap} tombol="Simpan" onClose={onClose} />
    </Lembar>
  );
}

export function LembarPindah({ tenant, r, onClose, onSelesai }) {
  const [id] = useState(idBaru);
  const [arah, setArah] = useState('');
  const [jumlah, setJumlah] = useState('');
  const [tanggal, setTanggal] = useState(todayStr());
  const [catatan, setCatatan] = useState('');
  const [pesan, setPesan] = useState('');
  const [sibuk, setSibuk] = useState(false);
  const ada = arah === 'setor' ? r.tunai : r.bank;
  const nilai = Number(jumlah) || 0;
  const lebih = arah && nilai > ada;
  const kirim = async () => {
    setSibuk(true);
    setPesan('');
    const h = await pindahKas(tenant, { id, arah, jumlah: nilai, tanggal, catatan: catatan.trim() });
    if (h.ok) await onSelesai();
    else setPesan(h.alasan === 'kurang' ? `Yang tercatat tinggal ${fmt(h.ada)}.` : h.pesan);
    setSibuk(false);
  };
  return (
    <Lembar label="Pindah uang" sibuk={sibuk} onSubmit={kirim} onClose={onClose}>
      <h2>Pindah uang</h2>
      <p className="kb-ket">Uangnya hanya pindah tempat. Total kas dan saldo dompet tidak berubah.</p>
      <div className="kb-pilih" role="group" aria-label="Arah pindah uang">
        <button type="button" aria-pressed={arah === 'tarik'} onClick={() => setArah('tarik')}>Tarik dari bank<small>Bank berkurang, tunai bertambah</small></button>
        <button type="button" aria-pressed={arah === 'setor'} onClick={() => setArah('setor')}>Setor ke bank<small>Tunai berkurang, bank bertambah</small></button>
      </div>
      <div className="field">
        <label className="lbl" htmlFor="kb-jumlah">Jumlah (Rp)</label>
        <RupiahInput id="kb-jumlah" value={jumlah} onChange={e => setJumlah(e.target.value)} placeholder="0" />
        {arah && <p className="kb-ket">{arah === 'setor' ? 'Tunai' : 'Bank'} yang tercatat {fmt(ada)}.</p>}
        {lebih && <p className="kb-pesan salah" role="alert">Jumlahnya melebihi yang tercatat. Kalau uangnya memang ada, tekan Cocokkan dulu.</p>}
      </div>
      <div className="field">
        <label className="lbl" htmlFor="kb-tanggal">Tanggal</label>
        <input id="kb-tanggal" type="date" value={tanggal} max={todayStr()} onChange={e => setTanggal(e.target.value)} />
      </div>
      <div className="field">
        <label className="lbl" htmlFor="kb-catatan">Catatan (boleh kosong)</label>
        <input id="kb-catatan" value={catatan} maxLength={200} onChange={e => setCatatan(e.target.value)} placeholder="Contoh: untuk belanja kerja bakti" />
      </div>
      <p className="kb-ket">Biaya ATM atau transfer dicatat terpisah sebagai pengeluaran.</p>
      {pesan && <p className="kb-pesan salah" role="alert">{pesan}</p>}
      <Aksi sibuk={sibuk} siap={Boolean(arah && nilai > 0 && !lebih && tanggal)} tombol="Pindahkan" onClose={onClose} />
    </Lembar>
  );
}

export function LembarSelisih({ tenant, fin, selisih, onClose, onSelesai }) {
  const user = useAuthStore(s => s.user);
  const funds = useAppStore(s => s.funds);
  const [id] = useState(idBaru);
  const pilihan = penyebabUntuk(selisih);
  const [penyebab, setPenyebab] = useState('');
  const [jumlah, setJumlah] = useState(String(Math.abs(selisih)));
  const [ket, setKet] = useState('');
  const [dana, setDana] = useState('');
  const [salah, setSalah] = useState('');
  const [sibuk, setSibuk] = useState(false);
  const keluar = selisih < 0;
  const nilai = Number(jumlah) || 0;
  const dompet = getExpenseFunds(fin.funds || funds, fin).filter(f => !String(f.id).startsWith('FUND-') && (!keluar || f.efektif > 0));
  const kurang = keluar && dana && nilai > (dompet.find(f => f.id === dana)?.efektif || 0);
  const kirim = async () => {
    setSibuk(true);
    setSalah('');
    try {
      await postFinancialTransaction(transaksiSelisih({
        tenant, id, penyebab, dana, jumlah: nilai, ket: ket.trim(), tanggal: todayStr(),
        actor: { id: user?.account_id || user?.warga_id || user?.id || '', nama: user?.nama || '', roles: user?.roles || [] },
      }));
      await useAppStore.getState().refreshCommunityFromCloud(tenant).catch(() => {});
      await onSelesai();
    } catch (error) {
      setSalah(error?.message || 'Belum tersimpan. Periksa sinyal lalu coba lagi.');
    }
    setSibuk(false);
  };
  return (
    <Lembar label="Catat selisih" sibuk={sibuk} onSubmit={kirim} onClose={onClose}>
      <h2>Uangnya {keluar ? 'kurang' : 'lebih'} {fmt(Math.abs(selisih))}</h2>
      <p className="kb-ket">Pilih penyebabnya kalau sudah tahu. Kalau belum, tutup saja. Selisihnya tetap terlihat di kartu.</p>
      <div className="kb-pilih" role="group" aria-label="Penyebab selisih">
        {pilihan.map(p => <button key={p.id} type="button" aria-pressed={penyebab === p.id} onClick={() => { setPenyebab(p.id); setKet(p.ket); }}>{p.nama}</button>)}
      </div>
      {penyebab && (
        <>
          <div className="field">
            <label className="lbl" htmlFor="kb-nilai">Jumlah (Rp)</label>
            <RupiahInput id="kb-nilai" value={jumlah} onChange={e => setJumlah(e.target.value)} placeholder="0" />
          </div>
          <div className="field">
            <label className="lbl" htmlFor="kb-ket">Keterangan</label>
            <input id="kb-ket" value={ket} maxLength={200} onChange={e => setKet(e.target.value)} placeholder={keluar ? 'Contoh: beli sapu' : 'Contoh: iuran warga yang belum dicatat'} />
          </div>
          <div className="field">
            <label className="lbl" htmlFor="kb-dana">{keluar ? 'Diambil dari dompet' : 'Masuk ke dompet'}</label>
            <select id="kb-dana" value={dana} onChange={e => setDana(e.target.value)}>
              <option value="">-- Pilih dompet --</option>
              {dompet.map(f => <option key={f.id} value={f.id}>{f.nama} ({fmt(f.efektif)})</option>)}
            </select>
          </div>
          <p className="kb-pesan">Saldo dompet yang dipilih akan {keluar ? 'berkurang' : 'bertambah'} {fmt(nilai)}.</p>
        </>
      )}
      {kurang && <p className="kb-pesan salah" role="alert">Saldo dompet itu tidak cukup. Pilih dompet lain.</p>}
      {salah && <p className="kb-pesan salah" role="alert">{salah}</p>}
      <Aksi sibuk={sibuk} siap={Boolean(penyebab && dana && nilai > 0 && nilai <= Math.abs(selisih) && ket.trim() && !kurang)} tombol="Catat" onClose={onClose} />
    </Lembar>
  );
}

export function LembarBelum({ daftar, sibuk, onPilih, onClose }) {
  return (
    <Lembar label="Transaksi belum jelas" sibuk={sibuk} isian={false} onClose={onClose}>
      <h2>Tunai atau bank?</h2>
      <p className="kb-ket">{daftar.length ? 'Transaksi ini tidak punya keterangan cara bayar. Saldo dompet tidak berubah.' : 'Semua transaksi sudah jelas.'}</p>
      <ul className="kb-daftar">
        {daftar.map(t => (
          <li key={t.id}>
            <div><span>{rapikanKet(t.ket)}<small>{fmtDate(t.tanggal)} · {labelAsal(t.asal)}</small></span><Nilai n={t.nilai} /></div>
            <div className="kb-pilih dua" style={{ display: 'grid' }}>
              <button type="button" disabled={sibuk} onClick={() => onPilih(t.id, 'tunai')}>💵 Tunai</button>
              <button type="button" disabled={sibuk} onClick={() => onPilih(t.id, 'bank')}>🏦 Bank</button>
            </div>
          </li>
        ))}
      </ul>
      <button type="button" className="kb-btn garis penuh" style={{ marginTop: 14 }} onClick={onClose}>Tutup</button>
    </Lembar>
  );
}

const Nilai = ({ n }) => <strong className={Number(n) < 0 ? 'kb-keluar' : 'kb-masuk'}>{Number(n) < 0 ? '− ' : '+ '}{fmt(Math.abs(Number(n)))}</strong>;

export function LembarRiwayat({ tempat, jumlah, data, sibuk, onTandai, onBatal, onClose }) {
  const daftar = riwayatTempat(data.riwayat, tempat);
  const nama = tempat === 'tunai' ? '💵 Tunai di bendahara' : '🏦 Uang di bank';
  const [buka, setBuka] = useState('');
  return (
    <Lembar label={nama} sibuk={sibuk} isian={false} onClose={onClose}>
      <h2>{nama}</h2>
      <p className="kb-besar" style={{ marginTop: 4 }}>{fmt(jumlah)}</p>
      {daftar.length > 0 && <p className="kb-ket">Salah tempat? Ketuk transaksinya untuk memindahkan.</p>}
      <ul className="kb-daftar">
        {daftar.map(t => (
          <li key={t.id}>
            <div role="button" tabIndex={0} style={{ cursor: 'pointer' }} aria-expanded={buka === t.id} onClick={() => setBuka(b => (b === t.id ? '' : t.id))}
              onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setBuka(b => (b === t.id ? '' : t.id)); } }}>
              <span>{t.judul}<small>{fmtDate(t.tanggal)} · {t.sub}</small></span><Nilai n={t.nilai} />
            </div>
            {buka === t.id && (t.pindah
              ? <button type="button" className="kb-link" disabled={sibuk} onClick={() => onBatal(t.id)}>Batalkan pindah uang ini</button>
              : <button type="button" className="kb-link" disabled={sibuk} onClick={() => onTandai(t.id, tempat === 'tunai' ? 'bank' : 'tunai')}>Sebenarnya lewat {tempat === 'tunai' ? 'bank' : 'tunai'}, pindahkan</button>)}
          </li>
        ))}
        <li><div><span>Hasil hitungan<small>{fmtDate(String(data.hitung?.at || '').slice(0, 10))}</small></span><strong>{fmt(data.hitung?.[tempat] || 0)}</strong></div></li>
      </ul>
      <button type="button" className="kb-btn garis penuh" style={{ marginTop: 14 }} onClick={onClose}>Tutup</button>
    </Lembar>
  );
}
