import { useState } from 'react';
import {
  fmt, fmtDate, getArisanAcceptedParticipants, getArisanParticipantSlots, getArisanPayoutDue,
  getArisanRoundNo, getArisanTotalSlots, getArisanWinCount,
} from '../../utils';
import {
  barisPencairan, kocokanBerikutnya, namaBulan, namaTanggal, riwayatPemenang, setoranBulan, sisaTiket, tunggakanSaya,
} from '../../lib/arisanView';
import { PilStatus, RiwayatPemenang } from './ArisanParts';

const PIL = { paid: ['ok', 'Lunas'], pending: ['info', 'Menunggu konfirmasi'], unpaid: ['awas', 'Belum setor'] };

function Undangan({ undangan, onJawab }) {
  return undangan.map(a => (
    <section key={a.id} className="ar-card" style={{ borderColor: '#fcd34d', background: '#fffbeb' }}>
      <h2>Anda diundang ikut {a.nama}</h2>
      <p className="ar-ket">Setoran {fmt(a.nominal)} per bulan. Undangan berlaku 3 hari.</p>
      <div className="dw-actions">
        <button type="button" className="dw-btn no" onClick={() => onJawab(a.id, 'REJECTED')}>Tolak</button>
        <button type="button" className="dw-btn ok" onClick={() => onJawab(a.id, 'ACCEPTED')}>Ikut arisan</button>
      </div>
    </section>
  ));
}

function Jadwal({ arisan, today }) {
  const jadwal = kocokanBerikutnya(arisan, today);
  if (!jadwal) return <p>Semua giliran putaran ini sudah selesai</p>;
  return <p>{jadwal.lewat ? `Kocokan ${namaBulan(jadwal.tanggal)} belum dilakukan (jadwal ${namaTanggal(jadwal.tanggal)})` : `Kocokan berikutnya ${namaTanggal(jadwal.tanggal)}`}</p>;
}

function Detail({ arisan: a, wargaId, today, txns, transferReports, wargaList, onBayar, onKembali }) {
  const [lihatPeserta, setLihatPeserta] = useState(false);
  const month = today.slice(0, 7);
  const roundNo = getArisanRoundNo(a);
  const saya = setoranBulan({ arisan: a, month, txns, transferReports, wargaList }).find(r => r.id === wargaId);
  const tunggakan = tunggakanSaya({ arisan: a, wargaId, today, txns, transferReports });
  const menang = barisPencairan({ arisan: a, txns, wargaList }).filter(r => r.winner_id === wargaId);
  const sisaSaya = Math.max(0, saya.slots - saya.menang);
  const peserta = getArisanAcceptedParticipants(a)
    .map(p => ({ id: p.warga_id, nama: wargaList.find(w => w.id === p.warga_id)?.nama || 'Warga', slots: getArisanParticipantSlots(p), dapat: getArisanWinCount(a, p.warga_id, roundNo) }))
    .sort((x, y) => x.nama.localeCompare(y.nama, 'id-ID'));
  const berjalan = a.status !== 'CLOSED';
  const perluBayar = berjalan && (saya.status === 'unpaid' || tunggakan.length > 0);

  return (
    <>
      {onKembali && <button type="button" className="ar-back" onClick={onKembali}>‹ Semua arisan</button>}
      <header className="dw-head">
        <div><h1>{a.nama}</h1><Jadwal arisan={a} today={today} /></div>
        <PilStatus status={a.status} />
      </header>

      {(berjalan || saya.status !== 'unpaid') && (
        <section className="ar-card">
          <div className="ar-top"><h2>Setoran saya, {namaBulan(month).split(' ')[0]}</h2><span className={`ar-pil ${PIL[saya.status][0]}`}>{PIL[saya.status][1]}</span></div>
          <p className="ar-besar">{fmt(saya.status === 'paid' ? saya.masuk : saya.status === 'pending' ? saya.pending : saya.kurang)}</p>
          <p className="ar-ket">
            {saya.status === 'paid' ? `Sudah diterima${saya.tanggal ? ` ${fmtDate(saya.tanggal)}` : ''}.`
              : saya.status === 'pending' ? 'Bukti transfer Anda sedang diperiksa pengurus.'
                : saya.masuk > 0 ? `Sudah masuk ${fmt(saya.masuk)} dari ${fmt(saya.wajib)}.`
                  : saya.slots > 1 ? `${saya.slots} slot/nama, masing-masing ${fmt(a.nominal)}.` : 'Belum ada setoran tercatat untuk bulan ini.'}
          </p>
          {berjalan && tunggakan.length > 0 && <p className="ar-ket awas">Bulan sebelumnya yang belum lunas: {tunggakan.map(namaBulan).join(', ')}.</p>}
          {perluBayar && <button type="button" className="dw-btn main ar-full" onClick={onBayar}>Bayar sekarang</button>}
        </section>
      )}

      <section className="ar-card">
        <div className="ar-top">
          <h2>Giliran saya</h2>
          <span className={`ar-pil ${saya.menang > 0 ? 'ok' : ''}`}>{saya.menang === 0 ? 'Belum dapat' : saya.slots > 1 ? `Dapat ${saya.menang} dari ${saya.slots}` : 'Sudah dapat'}</span>
        </div>
        {menang.map(r => (
          <p key={r.key} className="ar-ket">
            {r.bulan ? namaBulan(r.bulan) : 'Putaran ini'}: {r.manual && r.paid === 0 ? 'ditandai pengurus sudah dapat.' : r.sisa <= 0 ? `sudah cair ${fmt(r.paid)}.` : r.paid > 0 ? `cair ${fmt(r.paid)}, sisa ${fmt(r.sisa)}.` : `jatah ${fmt(r.due)}, menunggu pencairan.`}
          </p>
        ))}
        {sisaSaya > 0 && berjalan && (
          <p className="ar-ket">Masih ada {sisaTiket(a)} tiket di kocokan, {sisaSaya} milik Anda. Jatah satu pemenang {fmt(getArisanPayoutDue(a))}.</p>
        )}
        {sisaSaya === 0 && berjalan && <p className="ar-ket">Setoran tetap berjalan sampai putaran selesai.</p>}
      </section>

      <RiwayatPemenang key={a.id} grup={riwayatPemenang(a, wargaList)} wargaId={wargaId} />

      <section className="ar-card">
        <div className="ar-top"><h2>Peserta</h2><button type="button" className="dw-link" aria-expanded={lihatPeserta} onClick={() => setLihatPeserta(v => !v)}>{lihatPeserta ? 'Tutup' : 'Lihat'}</button></div>
        <p className="ar-ket">{peserta.length} orang, {getArisanTotalSlots(a)} slot/nama, putaran {roundNo}</p>
        {lihatPeserta && (
          <ul className="ar-list">
            {peserta.map(p => (
              <li key={p.id}>
                <span><b>{p.nama}{p.id === wargaId ? ' (Anda)' : ''}</b>{p.slots > 1 && <small>{p.slots} slot/nama</small>}</span>
                <span className={`ar-pil ${p.dapat >= p.slots ? 'ok' : p.dapat > 0 ? 'info' : ''}`}>{p.dapat === 0 ? 'Belum dapat' : p.slots > 1 ? `Dapat ${p.dapat} dari ${p.slots}` : 'Sudah dapat'}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}

export default function ArisanWarga({ arisans, wargaId, today, txns, transferReports, wargaList, onJawab, onBayar }) {
  const [bukaId, setBukaId] = useState(null);
  const statusSaya = (a) => (a.participants || []).find(p => p.warga_id === wargaId)?.status;
  const undangan = arisans.filter(a => statusSaya(a) === 'INVITED');
  const lewat = arisans.filter(a => statusSaya(a) === 'EXPIRED');
  const ikut = arisans.filter(a => statusSaya(a) === 'ACCEPTED');
  const dibuka = ikut.find(a => a.id === bukaId) || (ikut.length === 1 ? ikut[0] : null);
  const data = { wargaId, today, txns, transferReports, wargaList };

  return (
    <div className="dw">
      {!dibuka && <header className="dw-head"><div><h1>Arisan saya</h1></div></header>}
      <Undangan undangan={undangan} onJawab={onJawab} />
      {lewat.map(a => <div key={a.id} className="dw-panel">Undangan {a.nama} sudah lewat 3 hari. Hubungi pengurus bila masih ingin ikut.</div>)}
      {dibuka ? (
        <Detail key={dibuka.id} arisan={dibuka} {...data} onBayar={onBayar} onKembali={ikut.length > 1 ? () => setBukaId(null) : null} />
      ) : ikut.length > 0 ? ikut.map(a => {
        const saya = setoranBulan({ arisan: a, month: today.slice(0, 7), txns, transferReports, wargaList }).find(r => r.id === wargaId);
        return (
          <button key={a.id} type="button" className="ar-card" onClick={() => setBukaId(a.id)}>
            <span className="ar-top"><b style={{ fontSize: 16, fontWeight: 900, color: '#0f172a' }}>{a.nama}</b><span className={`ar-pil ${PIL[saya.status][0]}`}>{PIL[saya.status][1]}</span></span>
            <span className="ar-ket" style={{ display: 'block' }}>{fmt(saya.wajib)} per bulan, {saya.menang > 0 ? 'sudah dapat giliran' : 'belum dapat giliran'}</span>
          </button>
        );
      }) : undangan.length === 0 && (
        <div className="dw-empty">
          <strong>Anda belum ikut arisan</strong>
          Hubungi pengurus bila ingin bergabung. Setelah ikut, setoran, jadwal kocokan, dan pemenang tampil di sini.
        </div>
      )}
    </div>
  );
}
