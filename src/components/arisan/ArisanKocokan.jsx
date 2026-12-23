import { useState } from 'react';
import ArisanBottle from '../ArisanBottle';
import ConfirmActionModal from '../ConfirmActionModal';
import { copyText } from '../../lib/inviteLink';
import {
  fmt, getArisanAcceptedParticipants, getArisanDrawTickets, getArisanMonthlyDrawHistory,
  getArisanParticipantSlotTickets, getArisanPayoutDue, getArisanRoundNo, getArisanWinnersPerDraw,
} from '../../utils';
import { namaBulan, pesanHasil } from '../../lib/arisanView';

const acakSatu = (items = []) => {
  if (items.length === 0) return null;
  if (globalThis.crypto?.getRandomValues) {
    const value = new Uint32Array(1);
    globalThis.crypto.getRandomValues(value);
    return items[value[0] % items.length];
  }
  return items[Math.floor(Math.random() * items.length)];
};
const sebutan = (urutan, total) => (total > 1 ? `pemenang ke-${urutan}` : 'pemenang');

// Layar kocokan. Hasil baru tersimpan setelah pengurus menekan "Sah, simpan";
// saat simulasi tidak ada yang disimpan.
export default function ArisanKocokan({ arisan, month, simulasi = false, wargaList = [], drawWinner, setToast, onClose }) {
  const [percobaan, setPercobaan] = useState(0);
  const [berhenti, setBerhenti] = useState(false);
  const [hasil, setHasil] = useState(null);
  const [lewati, setLewati] = useState([]);
  const [tanyaKeluar, setTanyaKeluar] = useState(false);

  const roundNo = getArisanRoundNo(arisan);
  const jumlahPemenang = getArisanWinnersPerDraw(arisan);
  const pemenangBulanIni = getArisanMonthlyDrawHistory(arisan, month, roundNo);
  const urutan = pemenangBulanIni.length + 1;
  const namaOf = (id) => wargaList.find(w => w.id === id)?.nama || 'Warga';
  const tiket = (simulasi
    ? getArisanAcceptedParticipants(arisan).flatMap(p => getArisanParticipantSlotTickets(p, 0, roundNo))
    : getArisanDrawTickets(arisan, month, roundNo, lewati)
  ).map(t => ({ ...t, nama: namaOf(t.warga_id) }));
  const jumlahOrang = new Set(tiket.map(t => t.warga_id)).size;
  const botol = tiket.map(t => ({ id: t.ticket_id, name: t.nama, slotNo: t.slot_no, totalSlots: t.total_slots }));
  if (hasil && !botol.some(b => b.id === hasil.tiket.ticket_id)) {
    botol.unshift({ id: hasil.tiket.ticket_id, name: hasil.nama, slotNo: hasil.tiket.slot_no, totalSlots: hasil.tiket.total_slots });
  }
  const selesai = pemenangBulanIni.length >= jumlahPemenang;
  const belumDisimpan = !simulasi && hasil && !hasil.tersimpan;

  const putar = () => {
    const terpilih = acakSatu(tiket);
    if (!terpilih) return alert('Tidak ada peserta yang masih berhak pada kocokan ini.');
    setBerhenti(false);
    setPercobaan(n => n + 1);
    setHasil({ tiket: terpilih, nama: terpilih.nama, urutan, tersimpan: false });
  };
  const putarLagi = () => {
    setHasil(null);
    setTimeout(putar, 0);
  };
  const simpan = () => {
    const tersimpan = drawWinner(arisan.id, {
      month, winner_id: hasil.tiket.warga_id, winner_slot_no: hasil.tiket.slot_no, winner_ticket_id: hasil.tiket.ticket_id,
    });
    if (!tersimpan) {
      alert('Pemenang tidak bisa disimpan. Data mungkin sudah berubah, silakan kocok ulang.');
      setHasil(null);
      return;
    }
    setHasil(h => ({ ...h, tersimpan: true, jatah: tersimpan.payout_due }));
  };
  const tidakSah = () => {
    setLewati(list => [...new Set([...list, hasil.tiket.warga_id])]);
    setPercobaan(n => n + 1); // botol kembali ke awal, nama sebelumnya hilang
    setHasil(null);
    setBerhenti(false);
  };
  const salinHasil = async () => {
    const winners = pemenangBulanIni.map(h => ({ nama: namaOf(h.winner_id), due: h.payout_due }));
    const ok = await copyText(pesanHasil({ arisan, month, winners }));
    setToast(ok ? 'Hasil kocokan disalin. Tempel di grup WhatsApp.' : 'Gagal menyalin.', ok ? 'success' : 'error');
  };

  return (
    <div className="dw ar-kocok">
      <button type="button" className="ar-back" onClick={() => (belumDisimpan ? setTanyaKeluar(true) : onClose())}>‹ Kembali</button>
      <div>
        <h1>Kocokan {arisan.nama}</h1>
        <p className="ar-ket">{simulasi ? 'Mencoba animasi' : `${namaBulan(month)}${jumlahPemenang > 1 ? `, pemenang ${Math.min(hasil?.urutan || urutan, jumlahPemenang)} dari ${jumlahPemenang}` : ''}`}</p>
        {simulasi && <span className="ar-pil awas">Percobaan, hasil tidak disimpan</span>}
      </div>

      <ArisanBottle
        key={`${arisan.id}-${month}-${percobaan}`}
        participants={botol}
        targetWinnerId={hasil?.tiket.ticket_id}
        onFinish={() => setBerhenti(true)}
      />

      {!hasil && (
        <div>
          <button type="button" className="dw-btn main ar-full" style={{ minHeight: 54, fontSize: 16 }} onClick={putar}>
            {simulasi ? 'Putar botol' : `Putar botol, cari ${sebutan(urutan, jumlahPemenang)}`}
          </button>
          <p className="ar-ket">{tiket.length} tiket milik {jumlahOrang} peserta{simulasi ? '.' : ' yang masih berhak.'}</p>
        </div>
      )}
      {hasil && !berhenti && <p className="ar-ket">Tunggu sampai botol berhenti.</p>}
      {hasil && berhenti && (
        <div aria-live="polite">
          {simulasi ? (
            <div className="dw-actions">
              <button type="button" className="dw-btn ghost" onClick={onClose}>Selesai mencoba</button>
              <button type="button" className="dw-btn main" onClick={putarLagi}>Putar lagi</button>
            </div>
          ) : !hasil.tersimpan ? (
            <>
              <p className="ar-tanya">Apakah {hasil.nama} sah sebagai {sebutan(hasil.urutan, jumlahPemenang)}?</p>
              <p className="ar-ket">Hasil belum tersimpan sampai Anda menekan Sah.</p>
              <div className="dw-actions">
                <button type="button" className="dw-btn ghost" onClick={tidakSah}>Tidak hadir, ulangi</button>
                <button type="button" className="dw-btn ok" onClick={simpan}>Sah, simpan</button>
              </div>
            </>
          ) : (
            <>
              <p className="ar-tanya">{hasil.nama} tersimpan sebagai {sebutan(hasil.urutan, jumlahPemenang)}.</p>
              <p className="ar-ket">Jatah {fmt(hasil.jatah || getArisanPayoutDue(arisan))}. Pencairan dilakukan di halaman arisan.</p>
              {!selesai && tiket.length > 0 && (
                <button type="button" className="dw-btn main ar-full" onClick={putarLagi}>Kocok {sebutan(urutan, jumlahPemenang)}</button>
              )}
              <div className="dw-actions">
                <button type="button" className="dw-btn ghost" onClick={salinHasil}>Salin hasil</button>
                <button type="button" className={`dw-btn ${selesai ? 'main' : 'ghost'}`} onClick={onClose}>{selesai ? 'Selesai' : 'Tutup'}</button>
              </div>
            </>
          )}
        </div>
      )}
      <ConfirmActionModal
        open={tanyaKeluar}
        title="Hasil belum disimpan"
        message={`Kocokan untuk ${hasil?.nama || 'pemenang'} belum disahkan. Bila keluar sekarang, hasil ini hilang.`}
        confirmLabel="Keluar"
        cancelLabel="Kembali"
        onCancel={() => setTanyaKeluar(false)}
        onConfirm={onClose}
      />
    </div>
  );
}
