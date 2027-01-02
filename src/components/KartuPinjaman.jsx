import { useMemo, useState } from 'react';
import { fmt, fmtDate, resolveImageUrl, stripBatchMarker, todayStr } from '../utils';
import { getKartuPinjaman } from '../lib/kartuPinjaman';
import { KunciPinjamanAdmin } from './KunciPinjaman';
import { MASA_TENGGANG_HARI, getJadwalCicilan, getTanggalMulaiCicilan, getTanggalTampilPinjaman, getTunggakan } from '../lib/tunggakanPinjaman';
import KembaliTutup from './KembaliTutup';
import HalamanForm from './HalamanForm';
import { Panah } from './HalamanDaftar';

// Keterangan status satu cicilan di jadwal: [teks, warna].
const labelJadwal = (item) => {
  switch (item.status) {
    case 'dibayar':
      return item.tertutup
        ? ['✓ Tertutup pembayaran sebelumnya', '#15803d']
        : [`✓ Dibayar ${dateOf(item.tanggalBayar)} · ${fmt(item.jumlahBayar)}`, '#15803d'];
    case 'telat_dibayar': return [`⚠️ Telat, baru dibayar ${dateOf(item.tanggalLunas)}${item.jumlahBayar > 0 ? ` · ${fmt(item.jumlahBayar)}` : ''}`, '#b45309'];
    case 'lunas': return [`✓ Lunas ${dateOf(item.tanggalLunas)}`, '#15803d'];
    case 'lunas_telat': return [`⚠️ Lunas terlambat ${dateOf(item.tanggalLunas)}`, '#b45309'];
    case 'belum': return item.akhir ? [`⚠️ Sisa ${fmt(item.kurang)} belum lunas`, '#dc2626'] : ['⚠️ Belum ada pembayaran', '#dc2626'];
    case 'tenggang': return ['⏳ Masa tenggang', '#b45309'];
    default: return ['Belum jatuh tempo', '#94a3b8'];
  }
};

const teksTunggakan = t => `Nunggak ${t.kali} kali, ${fmt(t.nominal)}, ${t.hariTerlambat} hari${t.lewatAkhir ? ', lewat jatuh tempo akhir' : ''}`;

export function TunggakanBadge({ tunggakan, style }) {
  if (!tunggakan?.nunggak) return null;
  return (
    <div style={{ display: 'inline-block', fontSize: 13, fontWeight: 800, color: '#b91c1c', background: '#fef2f2', border: '1px solid #fecaca', borderRadius: 8, padding: '3px 8px', ...style }}>
      {teksTunggakan(tunggakan)}
    </div>
  );
}

export function JadwalCicilan({ loan, jadwal }) {
  const mulai = getTanggalMulaiCicilan(loan);
  const angsur = loan.jenis_pelunasan === 'angsur';
  const ikutTarget = !angsur && jadwal[0]?.jatuhTempo === String(loan.tgl_lunas || '').slice(0, 10);
  return (
    <div style={{ marginTop: 8, padding: '8px 10px', background: '#f8fafc', borderRadius: 8, display: 'grid', gap: 6 }}>
      <div style={{ fontSize: 13, color: '#64748b' }}>
        {ikutTarget ? 'Mengikuti target pelunasan yang dipilih.' : `Dihitung dari tanggal cair ${dateOf(mulai)}.`}
      </div>
      {jadwal.map(item => {
        const [label, color] = labelJadwal(item);
        return (
          <div key={item.ke} style={{ display: 'flex', justifyContent: 'space-between', gap: 8, fontSize: 13 }}>
            <span style={{ color: '#475569' }}>
              <b>Ke-{item.ke}</b>{item.akhir && jadwal.length > 1 ? ' (pelunasan)' : ''} · {dateOf(item.jatuhTempo)} · {fmt(item.nominal)}
            </span>
            <span style={{ color, fontWeight: 700, textAlign: 'right' }}>{label}</span>
          </div>
        );
      })}
      <div style={{ fontSize: 13, color: '#64748b', lineHeight: 1.5 }}>
        {angsur
          ? `Tiap bulan cukup ada pembayaran (boleh kurang dari nominal), paling lambat ${MASA_TENGGANG_HARI} hari setelah jatuh tempo. Sisa pinjaman harus lunas di cicilan terakhir.`
          : `Pinjaman harus lunas paling lambat ${MASA_TENGGANG_HARI} hari setelah jatuh tempo.`}
      </div>
    </div>
  );
}

const PROSES = { PENDING: 'Menunggu', MENUNGGU_BENDAHARA: 'Menunggu bendahara', DISETUJUI: 'Disetujui, belum cair', DITOLAK: 'Ditolak' };

const dateOf = (value) => (value ? fmtDate(String(value).slice(0, 10)) : '-');
const tanggalLoan = (loan) => {
  const t = getTanggalTampilPinjaman(loan);
  return `${t.label} ${dateOf(t.tanggal)}`;
};
const NAMA_METODE = { cash: 'Tunai', transfer: 'Transfer', qris: 'QRIS' };

// Isi kartu pinjaman satu warga: ringkasan, daftar pinjaman, riwayat cicilan (terbaru di atas).
export function KartuPinjamanContent({ kartu, payments = [], today = todayStr(), onOpenLoan }) {
  const [openCicilan, setOpenCicilan] = useState('');
  const [openJadwal, setOpenJadwal] = useState('');
  const tunggakanByLoan = new Map(kartu.loans.map(({ loan }) => [loan.id, getTunggakan(loan, payments, today)]));
  const totalTunggakan = [...tunggakanByLoan.values()].reduce((acc, t) => (
    t.nunggak
      ? { nunggak: true, kali: acc.kali + t.kali, nominal: acc.nominal + t.nominal, hariTerlambat: Math.max(acc.hariTerlambat, t.hariTerlambat), lewatAkhir: acc.lewatAkhir || t.lewatAkhir }
      : acc
  ), { nunggak: false, kali: 0, nominal: 0, hariTerlambat: 0, lewatAkhir: false });
  const countText = [
    `${kartu.countAktif} aktif`,
    `${kartu.countLunas} lunas`,
    kartu.countProses > 0 ? `${kartu.countProses} diproses` : '',
    kartu.countDitolak > 0 ? `${kartu.countDitolak} ditolak (tidak dihitung)` : '',
  ].filter(Boolean).join(', ');

  if (kartu.loans.length === 0) return <div className="hd-kartu hd-kosong">Belum ada pinjaman.</div>;

  return (
    <>
      <section className="hf-kartu">
        <div className="hf-nominal"><small>Sisa semua pinjaman</small><b>{fmt(kartu.totalSisa)}</b></div>
        <div className="hf-dua">
          <div><small>Total dipinjam</small><b>{fmt(kartu.totalDipinjam)}</b></div>
          <div><small>Sudah dibayar</small><b>{fmt(kartu.totalDibayar)}</b></div>
        </div>
        <p className="hf-teks">{countText}.{kartu.countJasa > 0 && ` Jasa/admin dibayar ${fmt(kartu.totalJasa)} (${kartu.countJasa} kali).`}</p>
      </section>
      {totalTunggakan.nunggak && <p className="hf-ingat hf-bahaya">{teksTunggakan(totalTunggakan)}</p>}

      <section className="hd-kartu">
        <h3 className="hf-judul">Daftar pinjaman</h3>
        <ul className="hd-daftar">
          {[...kartu.loans].reverse().map(({ loan, jumlah, sisa }) => {
            const tunggakan = tunggakanByLoan.get(loan.id);
            const isi = <>
              <span className="hd-isi"><b>{loan.tujuan || 'Pinjaman'}</b><small>{tanggalLoan(loan)}</small></span>
              <span className="hf-kanan"><span className="hd-uang sisa">{fmt(jumlah)}</span>{loan.status === 'LUNAS' ? <small className="hf-beres">Lunas</small> : <small>{PROSES[loan.status] || `Sisa ${fmt(sisa)}`}</small>}</span>
            </>;
            return (
              <li key={loan.id}>
                {onOpenLoan ? <button type="button" className="hd-baris" onClick={() => onOpenLoan(loan.id)}>{isi}<Panah /></button> : <div className="hd-baris">{isi}</div>}
                {tunggakan?.nunggak && kartu.loans.length > 1 && <div className="hf-rinci"><TunggakanBadge tunggakan={tunggakan} style={{ fontSize: 13 }} /></div>}
                {['AKTIF', 'TERLAMBAT'].includes(loan.status) && <>
                  <button type="button" className="hf-buka" aria-expanded={openJadwal === loan.id} onClick={() => setOpenJadwal(openJadwal === loan.id ? '' : loan.id)}>
                    {openJadwal === loan.id ? 'Tutup jadwal cicilan' : 'Lihat jadwal cicilan'}
                  </button>
                  {openJadwal === loan.id && <div className="hf-rinci"><JadwalCicilan loan={loan} jadwal={getJadwalCicilan(loan, payments, today)} /></div>}
                </>}
              </li>
            );
          })}
        </ul>
      </section>

      {kartu.cicilan.length === 0 ? <div className="hd-kartu hd-kosong">Belum ada cicilan.</div> : (
        <section className="hd-kartu">
          <h3 className="hf-judul">Riwayat cicilan</h3>
          <ul className="hd-daftar">
            {[...kartu.cicilan].reverse().map(row => {
              const p = row.payment;
              const isOpen = openCicilan === row.id;
              const isi = <>
                <span className="hd-isi"><b>{row.sebelumAplikasi ? 'Dibayar sebelum aplikasi' : dateOf(row.tanggal)}</b><small>{row.loan?.tujuan || 'Pinjaman'}</small></span>
                <span className="hf-kanan"><span className="hd-uang">{fmt(row.jumlah)}</span>{row.sisa > 0 ? <small>Sisa {fmt(row.sisa)}</small> : <small className="hf-beres">Lunas</small>}</span>
              </>;
              return (
                <li key={row.id}>
                  {p ? <button type="button" className="hd-baris" aria-expanded={isOpen} onClick={() => setOpenCicilan(isOpen ? '' : row.id)}>{isi}</button> : <div className="hd-baris">{isi}</div>}
                  {isOpen && p && (
                    <div className="hf-rinci">
                      <div>Dibayar lewat: <b>{NAMA_METODE[p.metode] || p.metode || '-'}</b></div>
                      {stripBatchMarker(p.keterangan) && <div>Keterangan: {stripBatchMarker(p.keterangan)}</div>}
                      {(p.bukti || p.bukti_url) && <img src={resolveImageUrl(p.bukti || p.bukti_url)} alt="Bukti cicilan" />}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </>
  );
}

// Kartu pinjaman satu warga (admin/bendahara). Detail pinjaman yang dibuka dari sini tampil di atasnya.
export default function KartuPinjamanModal({ warga, loans, payments, txns, today, kunci, canBukaKunci = false, onBukaKunci, onOpenLoan, onClose }) {
  const kartu = useMemo(
    () => getKartuPinjaman(loans, payments, txns, warga?.warga_id || warga?.id),
    [loans, payments, txns, warga],
  );
  if (!warga) return null;
  return (
    <div className="hf-latar hf-halaman">
      <KembaliTutup onTutup={onClose} />
      <HalamanForm judul="Kartu pinjaman" ket={`${warga.nama || '-'}, ${kartu.loans.length} pinjaman`}>
        <KunciPinjamanAdmin status={kunci} canBukaKunci={canBukaKunci} onBukaKunci={onBukaKunci} />
        <KartuPinjamanContent kartu={kartu} payments={payments} today={today || todayStr()} onOpenLoan={onOpenLoan} />
      </HalamanForm>
    </div>
  );
}
