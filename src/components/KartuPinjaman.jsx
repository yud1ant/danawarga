import { useMemo, useState } from 'react';
import { fmt, fmtDate, resolveImageUrl, stripBatchMarker, todayStr } from '../utils';
import { getKartuPinjaman } from '../lib/kartuPinjaman';
import { KunciPinjamanAdmin } from './KunciPinjaman';
import { MASA_TENGGANG_HARI, getJadwalCicilan, getTanggalMulaiCicilan, getTanggalTampilPinjaman, getTunggakan } from '../lib/tunggakanPinjaman';
import KembaliTutup from './KembaliTutup';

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

export function TunggakanBadge({ tunggakan, style }) {
  if (!tunggakan?.nunggak) return null;
  return (
    <div style={{ display: 'inline-block', fontSize: 11, fontWeight: 800, color: '#b91c1c', background: '#fef2f2', border: '1px solid #fecaca', borderRadius: 8, padding: '3px 8px', ...style }}>
      ⚠️ Nunggak {tunggakan.kali}× · {fmt(tunggakan.nominal)} · {tunggakan.hariTerlambat} hari
      {tunggakan.lewatAkhir && ' · lewat jatuh tempo akhir'}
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

const PILL_CLS = {
  PENDING: 'pill pill-yellow', MENUNGGU_BENDAHARA: 'pill pill-blue',
  DISETUJUI: 'pill pill-blue', AKTIF: 'pill pill-green',
  TERLAMBAT: 'pill pill-red', LUNAS: 'pill pill-gray', DITOLAK: 'pill pill-gray',
};

const dateOf = (value) => (value ? fmtDate(String(value).slice(0, 10)) : '-');
const tanggalLoan = (loan) => {
  const t = getTanggalTampilPinjaman(loan);
  return `${t.label} ${dateOf(t.tanggal)}`;
};
const loanLabel = (loan) => `${tanggalLoan(loan)} (${fmt(loan?.jumlah || 0)})`;

const Stat = ({ label, value, note, color = '#0f172a' }) => (
  <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: 12, padding: '10px 8px', minWidth: 0 }}>
    <div style={{ fontSize: 10, fontWeight: 800, color: '#64748b', textTransform: 'uppercase' }}>{label}</div>
    <div style={{ fontSize: 13, fontWeight: 900, color, overflowWrap: 'anywhere' }}>{value}</div>
    {note && <div style={{ fontSize: 10, color: '#94a3b8' }}>{note}</div>}
  </div>
);

// Isi kartu pinjaman satu warga: ringkasan, daftar pinjaman, riwayat cicilan.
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
  ].filter(Boolean).join(' · ');

  if (kartu.loans.length === 0) return <div className="empty">Belum ada pinjaman</div>;

  return (
    <div style={{ display: 'grid', gap: 12 }}>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 8 }}>
        <Stat label="Total Dipinjam" value={fmt(kartu.totalDipinjam)} />
        <Stat label="Sudah Dibayar" value={fmt(kartu.totalDibayar)} color="#15803d" />
        <Stat label="Sisa" value={fmt(kartu.totalSisa)} color={kartu.totalSisa > 0 ? '#dc2626' : '#15803d'} />
      </div>
      <div style={{ fontSize: 12, color: '#475569', lineHeight: 1.6 }}>
        <b>{kartu.loans.length} pinjaman:</b> {countText}
        {kartu.countJasa > 0 && <div>Jasa/admin dibayar: <b>{fmt(kartu.totalJasa)}</b> ({kartu.countJasa}×)</div>}
      </div>
      {totalTunggakan.nunggak && <TunggakanBadge tunggakan={totalTunggakan} style={{ display: 'block', fontSize: 12, padding: '8px 10px' }} />}

      <div>
        <div style={{ fontSize: 11, fontWeight: 800, color: '#64748b', textTransform: 'uppercase', marginBottom: 4 }}>Pinjaman</div>
        {kartu.loans.map(({ loan, jumlah, sisa, pct }) => (
          <div
            key={loan.id}
            className="list-item"
            role={onOpenLoan ? 'button' : undefined}
            tabIndex={onOpenLoan ? 0 : undefined}
            onClick={onOpenLoan ? () => onOpenLoan(loan.id) : undefined}
            onKeyDown={onOpenLoan ? e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onOpenLoan(loan.id); } } : undefined}
            style={{ cursor: onOpenLoan ? 'pointer' : 'default' }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
              <div style={{ minWidth: 0 }}>
                <div style={{ fontSize: 13, fontWeight: 700 }}>{tanggalLoan(loan)} · {fmt(jumlah)}</div>
                <div style={{ fontSize: 11, color: '#94a3b8', overflowWrap: 'anywhere' }}>{loan.tujuan || 'Pinjaman'}</div>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0 }}>
                <span className={PILL_CLS[loan.status] || 'pill pill-gray'}>{loan.status}</span>
                {onOpenLoan && <span style={{ color: '#cbd5e1', fontSize: 14 }}>›</span>}
              </div>
            </div>
            {['AKTIF', 'TERLAMBAT', 'LUNAS'].includes(loan.status) && (
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 10, color: '#94a3b8', marginTop: 4 }}>
                <span>Terbayar {pct}%</span>
                <span>{loan.status === 'LUNAS' ? 'Lunas ✓' : `Sisa ${fmt(sisa)}`}</span>
              </div>
            )}
            <TunggakanBadge tunggakan={tunggakanByLoan.get(loan.id)} style={{ marginTop: 6 }} />
            {['AKTIF', 'TERLAMBAT'].includes(loan.status) && (
              <>
                <button
                  type="button"
                  onClick={e => { e.stopPropagation(); setOpenJadwal(openJadwal === loan.id ? '' : loan.id); }}
                  onKeyDown={e => e.stopPropagation()}
                  style={{ display: 'block', marginTop: 6, background: 'none', border: 'none', padding: 0, fontSize: 11, fontWeight: 700, color: '#2563eb', cursor: 'pointer' }}
                >
                  {openJadwal === loan.id ? 'Tutup jadwal cicilan ▴' : 'Lihat jadwal cicilan ▾'}
                </button>
                {openJadwal === loan.id && <JadwalCicilan loan={loan} jadwal={getJadwalCicilan(loan, payments, today)} />}
              </>
            )}
          </div>
        ))}
      </div>

      <div>
        <div style={{ fontSize: 11, fontWeight: 800, color: '#64748b', textTransform: 'uppercase', marginBottom: 4 }}>Riwayat Cicilan</div>
        {kartu.cicilan.length === 0 ? <div className="empty">Belum ada cicilan</div> : (
          <>
            {kartu.cicilan.map(row => {
              const isOpen = openCicilan === row.id;
              const p = row.payment;
              return (
                <div
                  key={row.id}
                  className="list-item"
                  onClick={p ? () => setOpenCicilan(isOpen ? '' : row.id) : undefined}
                  style={{ cursor: p ? 'pointer' : 'default' }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontSize: 11, color: '#64748b' }}>
                        {row.sebelumAplikasi ? 'Dibayar sebelum aplikasi' : dateOf(row.tanggal)}
                      </div>
                      <div style={{ fontSize: 12, fontWeight: 700, color: '#1e293b' }}>Pinjaman {loanLabel(row.loan)}</div>
                    </div>
                    <div style={{ textAlign: 'right', flexShrink: 0 }}>
                      <div style={{ fontSize: 13, fontWeight: 800, color: '#16a34a' }}>{fmt(row.jumlah)}</div>
                      <div style={{ fontSize: 10, color: '#64748b' }}>{row.sisa > 0 ? `Sisa ${fmt(row.sisa)}` : 'Lunas ✓'}</div>
                    </div>
                  </div>
                  {isOpen && p && (
                    <div style={{ marginTop: 8, padding: 10, background: '#f8fafc', borderRadius: 8, fontSize: 12, color: '#475569', display: 'grid', gap: 4 }}>
                      <div>Metode: <b>{p.metode || '-'}</b></div>
                      {stripBatchMarker(p.keterangan) && <div style={{ overflowWrap: 'anywhere' }}>Keterangan: {stripBatchMarker(p.keterangan)}</div>}
                      {(p.bukti || p.bukti_url) && (
                        <img src={resolveImageUrl(p.bukti || p.bukti_url)} alt="Bukti cicilan" style={{ width: '100%', borderRadius: 8, marginTop: 4 }} />
                      )}
                    </div>
                  )}
                </div>
              );
            })}
            <div style={{ display: 'flex', justifyContent: 'space-between', padding: '12px 4px 4px', borderTop: '2px solid #e2e8f0', fontSize: 12, fontWeight: 800, color: '#334155' }}>
              <span>Jumlah dibayar</span>
              <span style={{ color: '#16a34a' }}>{fmt(kartu.totalDibayar)}</span>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

// Jendela kartu pinjaman (admin/bendahara). Di bawah lapisan modal aplikasi (z-index 100),
// supaya detail pinjaman yang dibuka dari kartu tampil di atasnya.
export default function KartuPinjamanModal({ warga, loans, payments, txns, today, kunci, canBukaKunci = false, onBukaKunci, onOpenLoan, onClose }) {
  const kartu = useMemo(
    () => getKartuPinjaman(loans, payments, txns, warga?.warga_id || warga?.id),
    [loans, payments, txns, warga],
  );
  if (!warga) return null;
  return (
    <div
      role="dialog"
      aria-label={`Kartu pinjaman ${warga.nama || ''}`}
      className="kartu-sheet-bg"
        style={{ position: 'fixed', inset: 0, background: 'rgba(15,23,42,0.6)', backdropFilter: 'blur(6px)', zIndex: 90, display: 'flex', justifyContent: 'center' }}
    >
      <KembaliTutup onTutup={onClose} />
      <div
        className="card"
        style={{ width: '100%', maxWidth: 520, maxHeight: '100%', display: 'flex', flexDirection: 'column', padding: 0, overflow: 'hidden', boxShadow: '0 20px 25px -5px rgba(0,0,0,0.1)' }}
      >
        <div style={{ padding: '16px 20px', borderBottom: '1px solid #f1f5f9', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, background: '#fff', flexShrink: 0 }}>
          <div style={{ minWidth: 0 }}>
            <div style={{ fontSize: 11, fontWeight: 800, color: '#dc2626', textTransform: 'uppercase' }}>🤝 Kartu Pinjaman</div>
            <h3 style={{ margin: 0, fontSize: 16, fontWeight: 800, overflowWrap: 'anywhere' }}>{warga.nama || '-'}</h3>
          </div>
          <button type="button" aria-label="Tutup" onClick={onClose} style={{ background: '#f1f5f9', border: 'none', borderRadius: '50%', width: 32, height: 32, cursor: 'pointer', fontSize: 18, color: '#64748b', flexShrink: 0 }}>×</button>
        </div>
        <div style={{ padding: 16, flex: 1, minHeight: 0, overflowY: 'auto', background: '#fff', display: 'grid', gap: 12 }}>
          <KunciPinjamanAdmin status={kunci} canBukaKunci={canBukaKunci} onBukaKunci={onBukaKunci} />
          <KartuPinjamanContent kartu={kartu} payments={payments} today={today || todayStr()} onOpenLoan={onOpenLoan} />
        </div>
      </div>
    </div>
  );
}
