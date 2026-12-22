import { useState } from 'react';
import { fmt, fmtDate, fmtMonth } from '../../utils';
import TalanganSpCard from '../TalanganSpCard';
import BukuTabunganModal from '../BukuTabungan';
import { buildPengingatGrup, buildPengingatWarga } from '../../lib/tunggakanIuran';

// Tampilan 4 jenis laporan (ANALISIS-REDESIGN-LAPORAN-2026-12-21.md). Hanya menampilkan data.

const C = {
  masuk: '#15803d',
  keluar: '#dc2626',
  biru: '#1d4ed8',
  abu: '#64748b',
  garis: '#f1f5f9',
};

export function Metric({ label, value, color }) {
  return (
    <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: 12, padding: '10px 12px', minWidth: 0 }}>
      <div style={{ fontSize: 11, color: C.abu, fontWeight: 700 }}>{label}</div>
      <div style={{ fontSize: 15, fontWeight: 900, color: color || '#0f172a', marginTop: 2, overflowWrap: 'anywhere' }}>{value}</div>
    </div>
  );
}

export function MetricGrid({ children }) {
  return <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 8 }}>{children}</div>;
}

function Section({ title, total, totalColor, children, note }) {
  return (
    <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 8, padding: '12px 14px 8px' }}>
        <span style={{ fontSize: 13, fontWeight: 900, color: '#0f172a' }}>{title}</span>
        {total !== undefined && <span style={{ fontSize: 13, fontWeight: 900, color: totalColor || '#0f172a', whiteSpace: 'nowrap' }}>{total}</span>}
      </div>
      {note && <div style={{ fontSize: 11, color: C.abu, padding: '0 14px 8px' }}>{note}</div>}
      <div>{children}</div>
    </div>
  );
}

function Line({ title, sub, value, valueColor, onClick, chevron }) {
  const clickable = typeof onClick === 'function';
  return (
    <div
      role={clickable ? 'button' : undefined}
      tabIndex={clickable ? 0 : undefined}
      onClick={onClick}
      onKeyDown={clickable ? (e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onClick(); } }) : undefined}
      style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, padding: '9px 14px', borderTop: `1px solid ${C.garis}`, cursor: clickable ? 'pointer' : 'default' }}
    >
      <div style={{ minWidth: 0 }}>
        <div style={{ fontSize: 13, fontWeight: 600, color: '#1e293b', overflowWrap: 'anywhere' }}>{title}</div>
        {sub && <div style={{ fontSize: 11, color: C.abu, marginTop: 1 }}>{sub}</div>}
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 6, flex: 'none' }}>
        <span style={{ fontSize: 13, fontWeight: 800, color: valueColor || '#0f172a', whiteSpace: 'nowrap' }}>{value}</span>
        {chevron && <span style={{ color: '#cbd5e1', fontSize: 14 }}>›</span>}
      </div>
    </div>
  );
}

const Empty = ({ children }) => <div className="empty" style={{ padding: '12px 14px', borderTop: `1px solid ${C.garis}` }}>{children}</div>;

export function Chips({ items, value, onChange }) {
  return (
    <div style={{ display: 'flex', gap: 6, overflowX: 'auto', paddingBottom: 2 }}>
      {items.map(item => {
        const active = item.id === value;
        return (
          <button
            key={item.id}
            type="button"
            onClick={() => onChange(item.id)}
            style={{
              border: 'none', borderRadius: 999, padding: '7px 13px', fontSize: 12, fontWeight: 800, whiteSpace: 'nowrap', cursor: 'pointer',
              background: active ? C.biru : '#fff', color: active ? '#fff' : '#334155',
              boxShadow: active ? 'none' : 'inset 0 0 0 1px #cbd5e1',
            }}
          >
            {item.label}
          </button>
        );
      })}
    </div>
  );
}

// ── Kas bulanan ──
export function KasView({ kas, sebutanWarga = 'Warga' }) {
  const monthLabel = kas.months.length === 1 ? fmtMonth(kas.months[0]) : 'semua bulan periode';
  return (
    <>
      <MetricGrid>
        <Metric label="Saldo awal" value={fmt(kas.saldoAwal)} />
        <Metric label="Saldo akhir" value={fmt(kas.saldoAkhir)} color={kas.saldoAkhir >= 0 ? C.biru : C.keluar} />
        <Metric label="Masuk" value={fmt(kas.masuk)} color={C.masuk} />
        <Metric label="Keluar" value={fmt(kas.keluar)} color={C.keluar} />
      </MetricGrid>
      <div className="card" style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '10px 14px', fontSize: 13 }}>
        <span aria-hidden="true">👥</span>
        <span>{sebutanWarga} terdaftar</span>
        <span style={{ marginLeft: 'auto', fontWeight: 900 }}>{kas.wargaTerdaftar} aktif</span>
      </div>

      <Section title="Pemasukan per jenis iuran" total={fmt(kas.masuk)} totalColor={C.masuk} note="Uang yang diterima pada periode ini, termasuk bayaran bulan sebelumnya.">
        {kas.pemasukanIuran.length === 0 && kas.pemasukanLain.length === 0 && <Empty>Belum ada pemasukan pada periode ini.</Empty>}
        {kas.pemasukanIuran.map(g => (
          <Line
            key={g.id}
            title={g.name}
            sub={g.wajib > 0 ? `${g.lunas} dari ${g.wajib} ${sebutanWarga.toLowerCase()} lunas ${monthLabel}` : `${g.pembayar} pembayar`}
            value={fmt(g.total)}
            valueColor={C.masuk}
          />
        ))}
        {kas.pemasukanLain.map(g => (
          <Line key={g.name} title={g.name} sub={`${g.transaksi} transaksi`} value={fmt(g.total)} valueColor={C.masuk} />
        ))}
      </Section>

      <Section title="Rincian pengeluaran" total={fmt(kas.keluar)} totalColor={C.keluar}>
        {kas.pengeluaran.length === 0 && <Empty>Tidak ada pengeluaran pada periode ini.</Empty>}
        {kas.pengeluaran.map((r, idx) => (
          <Line
            key={r.id || idx}
            title={r.description}
            sub={`${fmtDate(r.date)} · ${r.fundName}`}
            value={`−${fmt(r.amount)}`}
            valueColor={C.keluar}
          />
        ))}
      </Section>

      <Section title="Saldo per dana" total={fmt(kas.saldoAkhir)} totalColor={C.biru} note="Dana simpan pinjam dan arisan punya laporan sendiri.">
        {kas.fundRows.length === 0 && <Empty>Belum ada dana.</Empty>}
        {kas.fundRows.map(r => {
          const diff = r.saldoAkhir - r.saldoAwal;
          return (
            <Line
              key={r.id}
              title={r.name}
              sub={`Awal ${fmt(r.saldoAwal)} · +${fmt(r.kasMasuk)} · −${fmt(r.kasKeluar)}`}
              value={<>{fmt(r.saldoAkhir)} <span style={{ color: diff >= 0 ? C.masuk : C.keluar }}>{diff > 0 ? '▲' : diff < 0 ? '▼' : '•'}</span></>}
            />
          );
        })}
      </Section>
    </>
  );
}

// ── Simpan pinjam ──
export function SpView({ sp, txns, withdrawals, financeFunds, kasSp, isAdmin, onLunasi, endMonth, wName, fundNames, sebutanWarga = 'Warga' }) {
  const [bukuWarga, setBukuWarga] = useState(null);
  return (
    <>
      <MetricGrid>
        <Metric label="Saldo dana SP" value={fmt(sp.saldoAkhir)} color={C.biru} />
        <Metric label="Sisa piutang" value={fmt(sp.piutang)} color={C.keluar} />
        <Metric label="Angsuran masuk" value={fmt(sp.angsuranMasuk)} color={C.masuk} />
        <Metric label="Pinjaman baru" value={`${fmt(sp.pinjamanBaru)}${sp.pinjamanBaruCount ? ` (${sp.pinjamanBaruCount})` : ''}`} />
        {sp.pendapatanBunga > 0 && <Metric label="Pendapatan bunga" value={fmt(sp.pendapatanBunga)} color={C.masuk} />}
      </MetricGrid>

      <Section title="Dana simpan pinjam" total={fmt(sp.saldoAkhir)} totalColor={C.biru}>
        <Line title="Saldo awal periode" value={fmt(sp.saldoAwal)} />
        <Line title="Total pemasukan" value={`+${fmt(sp.masuk)}`} valueColor={C.masuk} />
        <Line title="Total pengeluaran" value={`−${fmt(sp.keluar)}`} valueColor={C.keluar} />
        {sp.pengeluaran.map((r, idx) => (
          <Line key={r.id || idx} title={<span style={{ paddingLeft: 10, fontWeight: 500 }}>{r.description}</span>} sub={<span style={{ paddingLeft: 10 }}>{fmtDate(r.date)}</span>} value={`−${fmt(r.amount)}`} valueColor={C.keluar} />
        ))}
      </Section>

      <Section title="Pinjaman berjalan" total={fmt(sp.piutang)} totalColor={C.keluar} note="Keadaan hari ini.">
        {sp.pinjamanBerjalan.length === 0 && <Empty>Tidak ada pinjaman berjalan.</Empty>}
        {sp.pinjamanBerjalan.map(l => (
          <Line
            key={l.id}
            title={l.nama}
            sub={`${l.tenor ? `Cicilan ${l.dibayar} dari ${l.tenor}` : `${l.dibayar}x bayar`} · pinjam ${fmt(l.jumlah)}${l.status === 'TERLAMBAT' ? ' · terlambat' : ''}`}
            value={fmt(l.sisa)}
            valueColor={C.keluar}
          />
        ))}
      </Section>

      <TalanganSpCard txns={txns} funds={financeFunds} withdrawals={withdrawals} kasSp={kasSp} isAdmin={isAdmin} onLunasi={onLunasi} />

      <Section title={`Simpanan per ${sebutanWarga.toLowerCase()}`} total={fmt(sp.totalSimpanan)} totalColor={C.masuk} note="Ketuk nama untuk melihat buku tabungan.">
        {sp.rekapSimpanan.length === 0 && <Empty>Tidak ada saldo simpanan.</Empty>}
        {sp.rekapSimpanan.map(w => (
          <Line
            key={w.id}
            title={w.nama}
            sub={`Setor ${fmt(w.totalMasuk)} · Tarik ${fmt(w.totalTarik)}`}
            value={fmt(w.saldo)}
            valueColor={C.masuk}
            chevron
            onClick={() => setBukuWarga(w)}
          />
        ))}
      </Section>
      <BukuTabunganModal
        warga={bukuWarga}
        txns={txns}
        withdrawals={withdrawals}
        sampaiBulan={endMonth}
        wName={wName}
        fundNames={fundNames}
        onClose={() => setBukuWarga(null)}
      />
    </>
  );
}

// ── Tunggakan ──
const waNumber = (hp) => {
  const digits = String(hp || '').replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('0')) return `62${digits.slice(1)}`;
  return digits;
};

async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    try {
      const area = document.createElement('textarea');
      area.value = text;
      area.setAttribute('readonly', '');
      area.style.position = 'absolute';
      area.style.left = '-9999px';
      document.body.appendChild(area);
      area.select();
      const ok = document.execCommand('copy');
      area.remove();
      return ok;
    } catch {
      return false;
    }
  }
}

export function TunggakanView({ rows, jenisIuran, scopeLabel, sampaiLabel, organizationName, onToast }) {
  const [filter, setFilter] = useState('semua');
  const [open, setOpen] = useState('');
  const jenisWithDebt = (jenisIuran || []).filter(j => rows.some(w => w.tPerJenis.some(x => x.id === j.id && x.total > 0)));
  const shown = rows
    .map(w => {
      if (filter === 'semua') return w;
      const j = w.tPerJenis.find(x => x.id === filter);
      return j && j.total > 0 ? { ...w, total: j.total, tPerJenis: [j] } : null;
    })
    .filter(Boolean);
  const total = shown.reduce((s, w) => s + w.total, 0);

  const copy = async (text, label) => {
    const ok = await copyText(text);
    onToast?.(ok ? `${label} disalin. Tempel di WhatsApp.` : 'Gagal menyalin. Coba tekan lama teksnya.', ok ? 'success' : 'error');
  };

  return (
    <>
      <MetricGrid>
        <Metric label="Total tunggakan" value={fmt(total)} color={C.keluar} />
        <Metric label="Warga menunggak" value={`${shown.length} orang`} />
      </MetricGrid>
      <div style={{ fontSize: 11, color: C.abu }}>{scopeLabel} · tagihan sampai {sampaiLabel}</div>
      {jenisWithDebt.length > 1 && (
        <Chips items={[{ id: 'semua', label: 'Semua iuran' }, ...jenisWithDebt.map(j => ({ id: j.id, label: j.nama }))]} value={filter} onChange={setFilter} />
      )}
      {shown.length > 0 && (
        <button
          type="button"
          className="btn-sm btn-ghost"
          onClick={() => copy(buildPengingatGrup({ jumlahWarga: shown.length, sampaiBulanLabel: sampaiLabel, organizationName }), 'Pengingat grup')}
          style={{ alignSelf: 'flex-start' }}
        >
          📋 Salin pengingat untuk grup WA (tanpa nama)
        </button>
      )}
      <Section title="Daftar tunggakan" total={fmt(total)} totalColor={C.keluar} note="Ketuk nama untuk menyalin pengingat WhatsApp pribadi.">
        {shown.length === 0 && <Empty>Semua sudah lunas. 🎉</Empty>}
        {shown.map(w => {
          const isOpen = open === w.id;
          const text = isOpen ? buildPengingatWarga({ warga: w, organizationName, fmtMonth, fmtRupiah: fmt }) : '';
          const wa = waNumber(w.hp || w.no_hp || w.telepon);
          const bulan = w.tPerJenis.reduce((s, j) => s + j.tunggakan.length, 0);
          return (
            <div key={w.id}>
              <Line
                title={w.nama}
                sub={`${w.alamat ? `${w.alamat} · ` : ''}${w.tPerJenis.filter(j => j.tunggakan.length).map(j => `${j.nama} ${j.tunggakan.length} bln`).join(', ') || `${bulan} bln`}`}
                value={fmt(w.total)}
                valueColor={C.keluar}
                chevron
                onClick={() => setOpen(isOpen ? '' : w.id)}
              />
              {isOpen && (
                <div style={{ padding: '0 14px 12px' }}>
                  <pre style={{ whiteSpace: 'pre-wrap', fontFamily: 'inherit', fontSize: 12, background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: 10, padding: 10, margin: 0, color: '#334155' }}>{text}</pre>
                  <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
                    <button type="button" className="btn-sm btn-primary" onClick={() => copy(text, 'Pengingat')}>Salin teks</button>
                    {wa && (
                      <a className="btn-sm btn-ghost" href={`https://wa.me/${wa}?text=${encodeURIComponent(text)}`} target="_blank" rel="noreferrer" style={{ textDecoration: 'none' }}>
                        Buka WhatsApp
                      </a>
                    )}
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </Section>
    </>
  );
}

// ── Arisan ──
export function ArisanView({ report, month }) {
  if (!report) return <div className="card empty">Belum ada arisan.</div>;
  const monthLabel = fmtMonth(month);
  return (
    <>
      <MetricGrid>
        <Metric label="Putaran" value={`${report.roundNo} · undian ${report.undianKe}x`} />
        <Metric label="Setoran per slot" value={fmt(report.nominal)} />
        <Metric label={`Sudah setor ${monthLabel}`} value={`${report.sudahSetor} dari ${report.pesertaCount}`} color={report.sudahSetor >= report.pesertaCount ? C.masuk : C.keluar} />
        <Metric label="Belum menang" value={`${report.belumMenang} orang`} />
      </MetricGrid>
      <Section title="Pemenang" note={`Total ${report.pesertaCount} peserta, ${report.totalSlots} slot. Pot per undian ${fmt(report.pot)}.`}>
        {report.pemenang.length === 0 && <Empty>Belum ada pemenang.</Empty>}
        {report.pemenang.map((w, idx) => (
          <Line key={`${w.round}-${w.bulan}-${idx}`} title={w.nama} sub={`Putaran ${w.round}${w.bulan ? ` · ${fmtMonth(w.bulan)}` : ''}`} value={w.nominal ? fmt(w.nominal) : ''} />
        ))}
      </Section>
      <Section title={`Setoran ${monthLabel}`} total={fmt(report.setoranBulan)} totalColor={C.masuk}>
        {report.peserta.length === 0 && <Empty>Belum ada peserta.</Empty>}
        {report.peserta.map(p => (
          <Line
            key={p.wargaId}
            title={p.nama}
            sub={`${p.slots} slot${p.sisaSlot === 0 ? ' · sudah menang' : ''}`}
            value={p.sudahSetor ? 'Sudah' : 'Belum'}
            valueColor={p.sudahSetor ? C.masuk : C.keluar}
          />
        ))}
      </Section>
    </>
  );
}
