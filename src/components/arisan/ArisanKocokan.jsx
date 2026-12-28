import { useEffect, useRef, useState } from 'react';
import ArisanBottle from '../ArisanBottle';
import HitungMundur from './HitungMundur';
import ConfirmActionModal from '../ConfirmActionModal';
import { copyText } from '../../lib/inviteLink';
import {
  fmt, getArisanAcceptedParticipants, getArisanDrawTickets, getArisanMonthlyDrawHistory,
  getArisanParticipantSlotTickets, getArisanPayoutDue, getArisanRoundNo, getArisanWinnersPerDraw,
} from '../../utils';
import { namaBulan, pesanHasil } from '../../lib/arisanView';
import { PUTARAN_LIVE, aturLive, kocokanDipegangLain } from '../../lib/arisanLive';
import { idBaru } from '../../lib/lelang';
import { sendPushBroadcast } from '../../lib/pushNotifications';

const acakSatu = (items = []) => {
  if (items.length === 0) return null;
  if (globalThis.crypto?.getRandomValues) {
    const value = new Uint32Array(1);
    globalThis.crypto.getRandomValues(value);
    return items[value[0] % items.length];
  }
  return items[Math.floor(Math.random() * items.length)];
};
const susunBotol = tiket => tiket.map(t => ({ id: t.ticket_id, name: t.nama, slotNo: t.slot_no, totalSlots: t.total_slots }));
const sebutan = (urutan, total) => (total > 1 ? `pemenang ke-${urutan}` : 'pemenang');

// Layar kocokan. Pemenang baru dinyatakan sah setelah server menyimpannya (tombol "Sah, simpan");
// saat simulasi tidak ada yang disimpan.
export default function ArisanKocokan({ tenantId, arisan, month, simulasi = false, wargaList = [], drawWinner, setToast, onClose }) {
  const [percobaan, setPercobaan] = useState(0);
  const [berhenti, setBerhenti] = useState(false);
  const [hasil, setHasil] = useState(null);
  const [lewati, setLewati] = useState([]);
  const [tanyaKeluar, setTanyaKeluar] = useState(false);
  const [tayang, setTayang] = useState(!simulasi); // saklar live
  const [live, setLive] = useState(null); // null | { ok, live } | { ok: false, pesan }
  const [mulaiPada, setMulaiPada] = useState(null); // hitung mundur sedang berjalan
  const [mengirim, setMengirim] = useState(false);
  const [notif, setNotif] = useState('');
  const [menyimpan, setMenyimpan] = useState(false);
  const [gagalSimpan, setGagalSimpan] = useState(false);
  const sesi = useRef(null);
  const antrean = useRef(Promise.resolve());
  const jam = useRef(null);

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
  // Susunan nama dikunci sejak botol diputar, supaya botol tetap menunjuk pemenang setelah hasilnya disimpan.
  const botol = hasil?.botol || susunBotol(tiket);
  const selesai = pemenangBulanIni.length >= jumlahPemenang;
  const terkunci = tayang && kocokanDipegangLain(live); // HP lain sedang mengocok grup ini
  const belumDisimpan = !simulasi && (mulaiPada || (hasil && !hasil.tersimpan));

  // Kiriman ke ruang live dijalankan berurutan supaya "tutup" tidak mendahului "sah".
  const kirimLive = (aksi, data) => {
    const id = sesi.current;
    const janji = antrean.current.then(() => aturLive(tenantId, arisan.id, id, aksi, data));
    antrean.current = janji;
    return janji;
  };
  const isiLive = () => ({
    judul: `${namaBulan(month)}${jumlahPemenang > 1 ? `, pemenang ${Math.min(urutan, jumlahPemenang)} dari ${jumlahPemenang}` : ''}`,
    peserta: tiket.map(t => ({ id: t.ticket_id, warga_id: t.warga_id, name: t.nama, slotNo: t.slot_no, totalSlots: t.total_slots })),
  });

  useEffect(() => {
    if (!tayang || !tenantId) return undefined;
    let hidup = true;
    sesi.current = idBaru();
    kirimLive('buka', isiLive()).then(r => { if (hidup) setLive(r); });
    const pantau = setInterval(() => {
      if (document.hidden) return;
      kirimLive('pantau').then(r => { if (hidup) setLive(l => (r.ok || (l?.ok && r.alasan !== 'gagal') ? r : l)); });
    }, 4000);
    return () => { hidup = false; clearInterval(pantau); kirimLive('tutup'); };
    // Ruang dibuka sekali per layar kocokan; daftar peserta terbaru dikirim lagi saat botol diputar.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tayang, tenantId, arisan.id]);
  useEffect(() => () => clearTimeout(jam.current), []);

  // Susunan botol diambil dari daftar tiket yang sama dengan yang dikirim ke HP peserta.
  const mulaiBotol = (terpilih, susunan) => {
    setMulaiPada(null);
    setBerhenti(false);
    setPercobaan(n => n + 1);
    setHasil({ tiket: terpilih, nama: terpilih.nama, urutan, tersimpan: false, botol: susunan, riwayatId: `WIN-${idBaru()}` });
    setGagalSimpan(false);
  };
  const putar = async () => {
    if (mengirim || mulaiPada || terkunci) return;
    const terpilih = acakSatu(tiket);
    if (!terpilih) { alert('Tidak ada peserta yang masih berhak pada kocokan ini.'); return; }
    const susunan = susunBotol(tiket);
    if (!tayang || !live?.ok) { mulaiBotol(terpilih, susunan); return; }
    setMengirim(true);
    const r = await kirimLive('putar', { ...isiLive(), tiket: terpilih.ticket_id });
    setMengirim(false);
    if (!r.ok) {
      setToast(r.pesan, 'error');
      if (r.alasan === 'berjalan') return;
      setLive(r);
      if (!kocokanDipegangLain(r)) mulaiBotol(terpilih, susunan);
      return;
    }
    setLive(r);
    setMulaiPada(r.live.mulaiPada);
    jam.current = setTimeout(() => mulaiBotol(terpilih, susunan), Math.max(0, r.live.mulaiPada - Date.now()));
  };
  const kabari = async () => {
    setNotif('kirim');
    try {
      const r = await sendPushBroadcast({
        tenant_id: tenantId, type: 'arisan_live', target_mode: 'user_ids',
        user_ids: getArisanAcceptedParticipants(arisan).map(p => p.warga_id),
        title: 'Kocokan arisan segera dimulai', body: `${arisan.nama}: buka DANAWARGA untuk menonton botolnya berputar.`, url: '/arisan',
      });
      setNotif('sudah');
      setToast(`Notifikasi terkirim ke ${r?.success_count || 0} HP.`, 'success');
    } catch (error) {
      setNotif('');
      setToast(error?.message || 'Notifikasi belum terkirim.', 'error');
    }
  };
  const putarLagi = () => {
    setHasil(null);
    setTimeout(putar, 0);
  };
  const simpan = async () => {
    if (menyimpan) return;
    setMenyimpan(true);
    const r = await drawWinner(arisan.id, {
      month, winner_id: hasil.tiket.warga_id, winner_slot_no: hasil.tiket.slot_no, winner_ticket_id: hasil.tiket.ticket_id, history_id: hasil.riwayatId,
    });
    setMenyimpan(false);
    setGagalSimpan(!r.ok && r.alasan === 'gagal');
    if (r.ok) {
      setHasil(h => ({ ...h, tersimpan: true, jatah: r.payout_due }));
      if (tayang) kabariSah(hasil.tiket.ticket_id);
    } else if (r.alasan !== 'gagal') {
      if (tayang) kirimLive('ulang');
      alert(`${hasil.nama} tidak tersimpan sebagai pemenang karena data arisan sudah diubah dari HP lain. Data terbaru sudah dimuat. Periksa riwayat pemenang sebelum mengocok lagi.`);
      setPercobaan(n => n + 1);
      setHasil(null);
      setBerhenti(false);
    }
  };
  // Pengesahan ditayangkan hanya bila tiket di HP peserta memang tiket yang baru disimpan.
  const kabariSah = async (tiketId) => {
    const r = await kirimLive('pantau');
    if (r.ok && r.live?.status === 'putar') kirimLive(r.live.tiket === tiketId ? 'sah' : 'ulang');
  };
  const ambilAlih = () => { setLive(null); kirimLive('buka', isiLive()).then(setLive); };
  const tidakSah = () => {
    setLewati(list => [...new Set([...list, hasil.tiket.warga_id])]);
    if (tayang) kirimLive('ulang');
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
      <button type="button" className="ar-back" disabled={menyimpan} onClick={() => (belumDisimpan ? setTanyaKeluar(true) : onClose())}>‹ Kembali</button>
      <div>
        <h1>Kocokan {arisan.nama}</h1>
        <p className="ar-ket">{simulasi ? 'Mencoba animasi' : `${namaBulan(month)}${jumlahPemenang > 1 ? `, pemenang ${Math.min(hasil?.urutan || urutan, jumlahPemenang)} dari ${jumlahPemenang}` : ''}`}</p>
        {simulasi && <span className="ar-pil awas">Percobaan, hasil tidak disimpan</span>}
      </div>

      {!simulasi && !hasil && !mulaiPada && (
        <div className="ar-tayang">
          <label>
            <input type="checkbox" checked={tayang} disabled={mengirim || terkunci} onChange={e => { setTayang(e.target.checked); setLive(null); }} />
            <span><b>Tayangkan live ke HP peserta</b><small>{!tayang ? 'Botol hanya berputar di HP ini.'
              : !live ? 'Menyambungkan...'
                : live.ok ? `${live.live.penonton} HP sedang menonton. Peserta cukup membuka halaman Arisan.` : live.pesan}</small></span>
          </label>
          {terkunci && <button type="button" className="dw-btn ghost ar-full" onClick={ambilAlih}>Kocok dari HP ini</button>}
          {tayang && live?.ok && (
            <button type="button" className="dw-btn ghost ar-full" disabled={notif !== ''} onClick={kabari}>
              {notif === 'sudah' ? 'Peserta sudah dikabari' : notif === 'kirim' ? 'Mengirim...' : 'Kabari peserta lewat notifikasi'}
            </button>
          )}
        </div>
      )}

      {mulaiPada ? <HitungMundur mulaiPada={mulaiPada} /> : <ArisanBottle
        key={`${arisan.id}-${month}-${percobaan}`}
        participants={botol}
        targetWinnerId={hasil?.tiket.ticket_id}
        onFinish={() => setBerhenti(true)}
        putaranPenuh={tayang && live?.ok ? PUTARAN_LIVE : null}
      />}

      {mulaiPada && <p className="ar-ket">Hitung mundur yang sama sedang tampil di HP peserta.</p>}
      {!hasil && !mulaiPada && (
        <div>
          <button type="button" className="dw-btn main ar-full" style={{ minHeight: 54, fontSize: 16 }} disabled={mengirim || terkunci || (tayang && !live)} onClick={putar}>
            {simulasi ? 'Putar botol' : `Putar botol, cari ${sebutan(urutan, jumlahPemenang)}`}
          </button>
          <p className="ar-ket">{tiket.length} tiket milik {jumlahOrang} peserta{simulasi ? '.' : ' yang masih berhak.'}{tayang && live?.ok ? ' Setelah ditekan ada hitung mundur 10 detik.' : ''}</p>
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
              <p className="ar-ket" role={gagalSimpan ? 'alert' : undefined}>{gagalSimpan
                ? 'Belum dipastikan tersimpan di server, jadi belum diumumkan sah ke peserta. Periksa internet, lalu coba lagi. Pemenangnya tidak akan tercatat dua kali.'
                : 'Hasil belum tersimpan sampai Anda menekan Sah.'}</p>
              <div className="dw-actions">
                {!gagalSimpan && <button type="button" className="dw-btn ghost" disabled={menyimpan} onClick={tidakSah}>Tidak hadir, ulangi</button>}
                <button type="button" className="dw-btn ok" disabled={menyimpan} onClick={simpan}>{menyimpan ? 'Menyimpan...' : gagalSimpan ? 'Coba simpan lagi' : 'Sah, simpan'}</button>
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
        message={`Kocokan untuk ${hasil?.nama || 'pemenang'} ${gagalSimpan ? 'belum dipastikan tersimpan. Bila keluar sekarang, periksa riwayat pemenang sebelum mengocok lagi.' : 'belum disahkan. Bila keluar sekarang, hasil ini hilang.'}`}
        confirmLabel="Keluar"
        cancelLabel="Kembali"
        onCancel={() => setTanyaKeluar(false)}
        onConfirm={onClose}
      />
    </div>
  );
}
