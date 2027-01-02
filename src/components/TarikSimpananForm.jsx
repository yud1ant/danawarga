import { useState, useMemo } from 'react';
import { fmt } from '../utils';
import HalamanForm, { Kolom, Pilihan, Rekening } from './HalamanForm';
import { getWithdrawalCapacity } from '../lib/withdrawalLiquidity';
import RupiahInput from './RupiahInput';
import { bagianPenarikan, penarikanMenyangkut } from '../lib/bukuTabungan';

export default function TarikSimpananForm({ user, fin, txns, withdrawals, familyGroups, wargaList, onSubmit, atasNama = '', judul = '', pembuka = null }) {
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
  const [f, setF] = useState({ jumlah: '', ket: '', metode: '', nama_rek: '', no_rek: '', bank: '' });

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

  const submit = () => {
    if (selectedIds.length === 0) return alert('Pilih minimal satu rekening penarik');
    const locked = memberData.find(d => selectedIds.includes(d.id) && d.activeWithdrawal);
    if (locked) return alert(`${locked.nama} masih punya penarikan yang sedang diproses. Tunggu selesai dulu sebelum mengajukan penarikan baru.`);
    if (!f.jumlah || +f.jumlah <= 0) return alert('Masukkan jumlah penarikan');
    if (+f.jumlah > activeSaldo) return alert('Jumlah melebihi total saldo terpilih (' + fmt(activeSaldo) + ')');
    if (+f.jumlah > cashSpTersedia) {
      return alert(`Kas Simpan Pinjam saat ini belum mencukupi untuk penarikan tersebut. Silakan ajukan nominal maksimal ${fmt(cashSpTersedia)}, atau hubungi Admin/Bendahara.`);
    }
    
    if (!f.metode) return alert('Pilih Tunai atau Transfer');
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

  const ubah = (k, v) => setF(p => ({ ...p, [k]: v }));
  const diproses = memberData.find(d => selectedIds.includes(d.id) && d.activeWithdrawal);
  const jumlah = +f.jumlah || 0;
  const bankOk = f.metode === 'cash' || (f.metode === 'transfer' && f.bank.trim() && f.no_rek.trim() && f.nama_rek.trim());
  const canSubmit = Boolean(jumlah > 0 && jumlah <= maxBisaTarik && !diproses && bankOk);
  const salah = jumlah > activeSaldo ? `Melebihi saldo tabungan, ${fmt(activeSaldo)}.`
    : jumlah > cashSpTersedia ? `Kas simpan pinjam belum cukup. Paling banyak ${fmt(cashSpTersedia)}, atau hubungi pengurus.` : '';
  const tombol = jumlah > activeSaldo ? 'Saldo tidak cukup' : jumlah > cashSpTersedia ? 'Kas belum cukup' : canSubmit ? 'Ajukan penarikan' : 'Lengkapi data';
  const sumber = [['reguler', 'Tabungan pribadi'], ...(myFamily ? [['keluarga', 'Tabungan keluarga']] : []), ...(myFamily?.goals || []).map(g => [g.id, `Kantong: ${g.nama}`])];

  return (
    <HalamanForm
      judul={judul || 'Tarik simpanan'} ket="Saldo belum berubah sampai dicairkan"
      kaki={<>
        <div><small>Jumlah penarikan</small><b>{fmt(jumlah)}</b></div>
        <button type="button" className="hd-buat" disabled={!canSubmit} onClick={submit}>{tombol}</button>
      </>}
    >
      {pembuka}
      <section className="hf-kartu">
        <dl className="hf-angka">
          <div><dt>Saldo tabungan</dt><dd>{fmt(activeSaldo)}</dd></div>
          <div><dt>Kas yang siap ditarik</dt><dd>{fmt(cashSpTersedia)}</dd></div>
        </dl>
      </section>
      {diproses && <p className="hf-ingat" role="alert">{diproses.nama} masih punya penarikan {fmt(diproses.activeWithdrawal.jumlah)} yang sedang diproses. Tunggu selesai dulu.</p>}

      <section className="hf-kartu">
        <Kolom label="Ambil dari">{id => (
          <select id={id} value={sumberDana} onChange={e => setSumberDana(e.target.value)}>{sumber.map(([k, nama]) => <option key={k} value={k}>{nama}</option>)}</select>
        )}</Kolom>
        <Kolom label="Jumlah penarikan" salah={salah} ket={`Paling banyak ${fmt(maxBisaTarik)}.`}>{id => (
          <div className="hf-uang">
            <RupiahInput id={id} className="hf-besar" value={f.jumlah} onChange={e => ubah('jumlah', e.target.value)} placeholder="0" />
            <button type="button" disabled={maxBisaTarik <= 0} onClick={() => ubah('jumlah', maxBisaTarik)}>Tarik semua</button>
          </div>
        )}</Kolom>
        {breakdown?.length > 1 && <dl className="hf-angka">{breakdown.map((b, i) => <div key={i}><dt>Dari {b.nama}</dt><dd>{fmt(b.jumlah)}</dd></div>)}</dl>}
      </section>

      {familyMembers.length > 1 && (
        <section className="hd-kartu" aria-label="Tabungan milik siapa">
          <ul className="hd-daftar">{memberData.map(d => {
            const saya = d.id === (user?.id || user?.warga_id), dipilih = selectedIds.includes(d.id);
            return (
              <li key={d.id}><button type="button" className="hd-baris" aria-pressed={dipilih} disabled={!(isKK || saya) || Boolean(d.activeWithdrawal)} onClick={() => toggleMember(d.id)}>
                <span className="hd-isi"><b>{d.nama}{saya && !atasNama ? ' (Anda)' : ''}</b><small>Saldo {fmt(d.saldo)}{d.activeWithdrawal && `, penarikan ${fmt(d.activeWithdrawal.jumlah)} sedang diproses`}</small></span>
                <span className="hf-tanda" aria-hidden="true">{dipilih && '✓'}</span>
              </button></li>
            );
          })}</ul>
        </section>
      )}

      <section className="hf-kartu">
        <Pilihan label="Uang dicairkan lewat" nilai={f.metode} daftar={[['cash', 'Tunai'], ['transfer', 'Transfer']]} onPilih={m => ubah('metode', m)} />
        {f.metode === 'transfer' && <Rekening nama={atasNama || 'Anda'} nilai={{ bank: f.bank, nomor: f.no_rek, nama: f.nama_rek }} onUbah={(k, v) => ubah({ bank: 'bank', nomor: 'no_rek', nama: 'nama_rek' }[k], v)} />}
        <Kolom label="Keterangan (boleh kosong)">{id => <input id={id} type="text" value={f.ket} onChange={e => ubah('ket', e.target.value)} placeholder="Keperluan" />}</Kolom>
      </section>
    </HalamanForm>
  );
}
