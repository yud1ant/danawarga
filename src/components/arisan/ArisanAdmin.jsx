import { useState } from 'react';
import ConfirmActionModal from '../ConfirmActionModal';
import { copyText } from '../../lib/inviteLink';
import {
  fmt, fmtDate, getArisanAcceptedParticipants, getArisanDrawTickets, getArisanMonthlyDrawHistory,
  getArisanPayoutDue, getArisanRoundNo, getArisanTargetPot, getArisanTotalSlots, getArisanWinnersPerDraw,
} from '../../utils';
import { barisPencairan, belumCair, namaBulan, namaTanggal, pesanHasil, pesanPengingat, riwayatPemenang, setoranBulan, sisaTiket, tanggalKocok, bulanMulaiArisan } from '../../lib/arisanView';
import { PilStatus, PilihBulan, RiwayatPemenang } from './ArisanParts';
import KembaliTutup from '../KembaliTutup';
import TipsHalaman from '../TipsHalaman';
import { tipsArisan } from '../../lib/tipsHalaman';
import PermintaanArisan from '../PermintaanGabung';
import { arisanSudahDikocok } from '../../lib/arisanLama';

const PIL_SETORAN = { paid: ['ok', 'Lunas'], pending: ['info', 'Menunggu'], unpaid: ['awas', 'Belum setor'] };

export function DaftarArisanAdmin({ arisans, month, txns, transferReports, wargaList, onBuka }) {
  return arisans.map(a => {
    const rows = setoranBulan({ arisan: a, month, txns, transferReports, wargaList });
    const lunas = rows.filter(r => r.status === 'paid').length;
    const pemenang = getArisanMonthlyDrawHistory(a, month).length;
    return (
      <button key={a.id} type="button" className="ar-card" onClick={() => onBuka(a.id)}>
        <span className="ar-top"><b style={{ fontSize: 16, fontWeight: 900, color: '#0f172a' }}>{a.nama}</b><PilStatus status={a.status} /></span>
        <span className="ar-ket" style={{ display: 'block' }}>{fmt(a.nominal)} per slot/nama, {rows.length ? `${rows.length} peserta` : 'belum ada peserta'}</span>
        {rows.length > 0 && (
          <span className="ar-angka" style={{ marginTop: 10 }}>
            <span>{namaBulan(month)}: <b>{lunas} dari {rows.length} lunas</b></span>
            <span>{pemenang >= getArisanWinnersPerDraw(a) ? 'Sudah dikocok' : 'Belum dikocok'}</span>
          </span>
        )}
      </button>
    );
  });
}

export default function ArisanAdmin({
  arisan: a, saldo, month, bulanIni, isAdmin, wargaList, txns, transferReports, setToast,
  jumlah = 0, onBulan, onKembali, onGrupBaru, onEdit, onPeserta, onTempelNama, onUndangWa, onCatat, onUndangSemua, onHapus, onKocok, onCoba, onCairkan, onPutaranBaru,
}) {
  const [menu, setMenu] = useState(false);
  const [tanya, setTanya] = useState(null);

  const peserta = getArisanAcceptedParticipants(a);
  const totalSlots = getArisanTotalSlots(a);
  const jumlahPemenang = getArisanWinnersPerDraw(a);
  const pot = getArisanTargetPot(a);
  const jatah = getArisanPayoutDue(a);
  const rows = setoranBulan({ arisan: a, month, txns, transferReports, wargaList });
  const belum = rows.filter(r => r.status === 'unpaid');
  const menunggu = rows.filter(r => r.status === 'pending');
  const lunas = rows.filter(r => r.status === 'paid');
  const masuk = rows.reduce((s, r) => s + r.masuk, 0);

  const menangBulan = getArisanMonthlyDrawHistory(a, month);
  const baris = barisPencairan({ arisan: a, txns, wargaList });
  const manualBulan = baris.filter(r => r.manual && r.bulan === month);
  const kandidat = getArisanDrawTickets(a, month);
  const kocokSelesai = menangBulan.length >= jumlahPemenang;
  const mulai = bulanMulaiArisan(a);
  const belumMulai = mulai > bulanIni && month < mulai;
  const kurangOrang = jumlah > peserta.length ? jumlah - peserta.length : 0;
  const bolehKocok = a.status !== 'CLOSED' && totalSlots > 1 && !kocokSelesai && kandidat.length > 0 && !kurangOrang;
  const jadwal = tanggalKocok(a, month);
  const namaOf = (id) => wargaList.find(w => w.id === id)?.nama || 'Pemenang';

  const cairTampil = baris.filter(r => (r.bulan === month && (!r.manual || r.paid > 0)) || belumCair(r));
  const sisaCair = baris.filter(belumCair).reduce((s, r) => s + r.sisa, 0);
  const adaSisaJatah = baris.some(r => r.sisa > 0);

  const bisaUndang = !arisanSudahDikocok(a);
  const adaTransaksi = (txns || []).some(t => t.arisan_id === a.id || t.dana === (a.fund_id || `FUND-${a.id}`) || t.metadata?.arisan_id === a.id);
  const bolehHapus = isAdmin && a.status === 'RECRUITING' && peserta.length === 0 && !adaTransaksi;
  const belumMasuk = (wargaList || []).filter(w => w.aktif !== false && !(a.participants || []).some(p => p.warga_id === w.id));

  const salin = async (teks, pesan) => {
    const ok = await copyText(teks);
    setToast(ok ? pesan : 'Gagal menyalin.', ok ? 'success' : 'error');
  };
  const tanyaKocok = () => {
    const catatan = [];
    if (month !== bulanIni) catatan.push(`Perhatian: ini kocokan untuk ${namaBulan(month)}, bukan bulan ini.`);
    catatan.push(belum.length + menunggu.length > 0
      ? `Masih ada ${belum.length + menunggu.length} peserta yang setorannya belum lunas. Terkumpul ${fmt(masuk)} dari ${fmt(pot)}.`
      : `Setoran ${namaBulan(month)} sudah lengkap, ${fmt(masuk)}.`);
    catatan.push(`Jatah ${jumlahPemenang > 1 ? 'setiap pemenang' : 'pemenang'} ${fmt(jatah)}.`);
    setTanya({ title: 'Mulai kocokan?', message: catatan.join(' '), confirmLabel: 'Buka kocokan', cancelLabel: 'Nanti', jalan: onKocok });
  };
  const menuItem = (label, jalan) => <button type="button" onClick={() => { setMenu(false); jalan(); }}>{label}</button>;

  return (
    <div className="dw">
      {onKembali && <button type="button" className="ar-back" onClick={onKembali}>‹ Semua grup</button>}
      <header className="dw-head">
        <div>
          <h1>{a.nama}</h1>
          <p>{fmt(a.nominal)} per slot/nama setiap bulan, putaran {getArisanRoundNo(a)}</p>
        </div>
        <div className="dw-menu-wrap">
          <button type="button" className="dw-btn ghost icon" aria-label="Menu lain" aria-expanded={menu} onClick={() => setMenu(v => !v)}>⋯</button>
          {menu && (
            <>
              <KembaliTutup onTutup={() => setMenu(false)} />
              <button type="button" className="dw-menu-bg" aria-label="Tutup menu" onClick={() => setMenu(false)} />
              <div className="dw-menu">
                {bisaUndang && menuItem('Undang lewat WhatsApp', onUndangWa)}
                {isAdmin && bisaUndang && menuItem('Ketik atau tempel nama', onTempelNama)}
                {menuItem('Kelola peserta', onPeserta)}
                {a.status === 'RECRUITING' && menuItem('Undang semua warga', () => (belumMasuk.length === 0
                  ? setToast('Semua warga aktif sudah ada di daftar.', 'info')
                  : setTanya({ title: 'Undang semua warga?', message: `${belumMasuk.length} warga aktif yang belum ada di daftar akan diundang ke ${a.nama}. Undangan berlaku 3 hari.`, confirmLabel: 'Undang', cancelLabel: 'Batal', jalan: () => onUndangSemua(belumMasuk.map(w => w.id)) })))}
                {menuItem('Edit grup', onEdit)}
                {peserta.length > 0 && menuItem('Coba animasi kocokan', onCoba)}
                {menuItem('Buat grup baru', onGrupBaru)}
                {bolehHapus && menuItem('Hapus grup', () => setTanya({ title: 'Hapus grup ini?', message: `${a.nama} belum punya peserta dan transaksi. Grup yang dihapus tidak bisa dikembalikan.`, confirmLabel: 'Hapus', cancelLabel: 'Batal', jalan: onHapus }))}
              </div>
            </>
          )}
        </div>
      </header>

      <div className="ar-angka">
        <PilStatus status={a.status} />
        <span style={{ alignSelf: 'center' }}><b>{peserta.length}</b>{jumlah ? ` dari ${jumlah}` : ''} peserta, <b>{totalSlots}</b> slot/nama, <b>{sisaTiket(a)}</b> belum dapat</span>
      </div>

      <PermintaanArisan arisanId={a.id} isAdmin={isAdmin} />
      {peserta.length > 0 && <TipsHalaman halaman="arisan" judul="Pilihan lain ada di tombol ⋯" isi={tipsArisan({ bisaUndang })} tombol="Coba lihat" onTombol={() => { window.scrollTo({ top: 0, behavior: 'smooth' }); setMenu(true); }} />}

      {peserta.length === 0 ? (
        <div className="dw-empty">
          <strong>Belum ada peserta</strong>
          Kirim undangan ke grup WhatsApp, atau isi sendiri siapa saja yang ikut.
          <button type="button" className="dw-btn main ar-full" onClick={isAdmin ? onTempelNama : onPeserta}>{isAdmin ? 'Ketik atau tempel nama' : 'Tambah peserta'}</button>
          {isAdmin && <button type="button" className="dw-btn ghost ar-full" onClick={onPeserta}>Pilih dari daftar anggota</button>}
          {bisaUndang && <button type="button" className="dw-btn ghost ar-full" onClick={onUndangWa}>Undang lewat WhatsApp</button>}
        </div>
      ) : (
        <>
          {a.status === 'CLOSED' && (
            <section className="ar-card">
              <h2>Putaran {getArisanRoundNo(a)} selesai</h2>
              <p className="ar-ket">Semua slot/nama sudah dapat giliran. Putaran baru bisa dimulai setelah saldo arisan Rp0{saldo > 0 ? `, sekarang masih ${fmt(saldo)}` : ''}.</p>
              <button type="button" className="dw-btn ok ar-full" onClick={onPutaranBaru}>Mulai putaran baru</button>
            </section>
          )}

          <PilihBulan month={month} bulanIni={bulanIni} onChange={onBulan} />

          {belumMulai ? (
            <section className="ar-card">
              <h2>Arisan ini mulai {namaBulan(mulai)}</h2>
              <p className="ar-ket">Belum ada setoran dan kocokan untuk {namaBulan(month)}.</p>
              <button type="button" className="dw-btn main ar-full" onClick={() => onBulan(mulai)}>Lihat {namaBulan(mulai)}</button>
            </section>
          ) : (<>
          <section className="ar-card">
            <div className="ar-top">
              <h2>1. Setoran</h2>
              <span className={`ar-pil ${belum.length ? 'awas' : menunggu.length ? 'info' : 'ok'}`}>
                {belum.length ? `${belum.length} belum setor` : menunggu.length ? `${menunggu.length} menunggu` : 'Lengkap'}
              </span>
            </div>
            <div className="ar-bar"><i style={{ width: `${pot > 0 ? Math.min(100, Math.round((masuk / pot) * 100)) : 0}%` }} /></div>
            <div className="ar-angka">
              <span>Sudah setor {lunas.length} dari {rows.length} orang</span>
              <span><b>{fmt(masuk)}</b> dari {fmt(pot)}</span>
            </div>
            {menunggu.length > 0 && <p className="ar-ket">{menunggu.length} bukti transfer menunggu konfirmasi di menu Transaksi.</p>}
            {belum.length > 0 && <button type="button" className="dw-btn main ar-full" onClick={onCatat}>Catat setoran</button>}
            {belum.length > 0 && (
              <button type="button" className="dw-btn ghost ar-full" onClick={() => salin(pesanPengingat({ arisan: a, month, rows }), 'Pengingat disalin. Tempel di grup WhatsApp.')}>
                Salin pengingat untuk WhatsApp
              </button>
            )}
          </section>

          <section className="ar-card">
            <div className="ar-top">
              <h2>2. Kocokan</h2>
              <span className={`ar-pil ${kocokSelesai ? 'ok' : ''}`}>
                {kocokSelesai ? 'Selesai' : jumlahPemenang > 1 ? `${menangBulan.length} dari ${jumlahPemenang} pemenang` : 'Belum dikocok'}
              </span>
            </div>
            {(menangBulan.length > 0 || manualBulan.length > 0) && (
              <div className="ar-grup"><ol>
                {menangBulan.map((h, i) => <li key={h.id || i}><i>{i + 1}</i><span>{namaOf(h.winner_id)}</span></li>)}
                {manualBulan.map((r, i) => <li key={r.key}><i>{menangBulan.length + i + 1}</i><span>{r.nama} <span className="ar-ket">(ditandai manual)</span></span></li>)}
              </ol></div>
            )}
            {!kocokSelesai && (
              <p className="ar-ket">{jadwal ? `Jadwal ${namaTanggal(jadwal)}. ` : ''}{jumlahPemenang} pemenang, jatah {jumlahPemenang > 1 ? 'masing-masing ' : ''}{fmt(jatah)}.</p>
            )}
            {kurangOrang > 0 && !kocokSelesai && (
              <>
                <p className="ar-ket awas">Baru {peserta.length} dari {jumlah} orang. Lengkapi dulu sebelum dikocok.</p>
                <button type="button" className="dw-btn ghost ar-full" onClick={onEdit}>Ubah jumlah orang</button>
              </>
            )}
            {bolehKocok && (
              <button type="button" className={`dw-btn ${month === bulanIni ? 'main' : 'ghost'} ar-full`} onClick={tanyaKocok}>
                {jumlahPemenang > 1 ? `Kocok pemenang ke-${menangBulan.length + 1}` : 'Kocok pemenang'}
              </button>
            )}
            {menangBulan.length > 0 && (
              <button type="button" className="dw-btn ghost ar-full" onClick={() => salin(pesanHasil({ arisan: a, month, winners: menangBulan.map(h => ({ nama: namaOf(h.winner_id), due: h.payout_due })) }), 'Hasil kocokan disalin. Tempel di grup WhatsApp.')}>
                Salin hasil untuk WhatsApp
              </button>
            )}
          </section>

          </>)}

          <section className="ar-card">
            <div className="ar-top">
              <h2>3. Pencairan</h2>
              <span className={`ar-pil ${sisaCair > 0 ? 'awas' : cairTampil.length ? 'ok' : ''}`}>
                {sisaCair > 0 ? `Sisa ${fmt(sisaCair)}` : cairTampil.length ? 'Sudah cair' : 'Menunggu kocokan'}
              </span>
            </div>
            <p className="ar-ket">Saldo arisan {fmt(saldo)}</p>
            {cairTampil.length > 0 && (
              <ul className="ar-list">
                {cairTampil.map(r => (
                  <li key={r.key}>
                    <span><b>{r.nama}</b><small>{r.bulan && r.bulan !== month ? `${namaBulan(r.bulan)}, ` : ''}cair {fmt(r.paid)} dari {fmt(r.due)}</small></span>
                    {r.sisa <= 0 ? <span className="ar-pil ok">Cair</span>
                      : saldo > 0 ? <button type="button" className="dw-btn main" onClick={() => onCairkan(r.key)}>Cairkan</button>
                        : <span className="ar-pil awas">Belum cair</span>}
                  </li>
                ))}
              </ul>
            )}
            {sisaCair > 0 && saldo <= 0 && <p className="ar-ket awas">Saldo arisan kosong. Catat setoran dulu sebelum mencairkan.</p>}
            {sisaCair === 0 && adaSisaJatah && saldo > 0 && (
              <button type="button" className="dw-link" onClick={() => onCairkan('')}>Cairkan untuk pemenang yang ditandai manual</button>
            )}
          </section>

          <section className="ar-card">
            <div className="ar-top"><h2>Peserta</h2><button type="button" className="dw-link" onClick={onPeserta}>Kelola</button></div>
            <ul className="ar-list" style={{ marginTop: 4 }}>
              {rows.map(r => {
                const [warna, label] = PIL_SETORAN[r.status];
                const ket = [
                  r.status === 'paid' ? `${fmt(r.masuk)}${r.tanggal ? `, ${fmtDate(r.tanggal)}` : ''}` : r.status === 'pending' ? `${fmt(r.pending)} menunggu konfirmasi` : r.masuk > 0 ? `Kurang ${fmt(r.kurang)}` : fmt(r.wajib),
                  r.slots > 1 ? `${r.slots} slot/nama` : '',
                  r.menang > 0 ? (r.slots > 1 ? `dapat ${r.menang} dari ${r.slots}` : 'sudah dapat') : '',
                ].filter(Boolean).join(' · ');
                return <li key={r.id}><span><b>{r.nama}</b><small>{ket}</small></span><span className={`ar-pil ${warna}`}>{label}</span></li>;
              })}
            </ul>
          </section>

          <RiwayatPemenang key={a.id} grup={riwayatPemenang(a, wargaList)} />
        </>
      )}

      <ConfirmActionModal
        open={Boolean(tanya)}
        title={tanya?.title}
        message={tanya?.message}
        confirmLabel={tanya?.confirmLabel}
        cancelLabel={tanya?.cancelLabel}
        onCancel={() => setTanya(null)}
        onConfirm={() => { const { jalan } = tanya; setTanya(null); jalan(); }}
      />
    </div>
  );
}
