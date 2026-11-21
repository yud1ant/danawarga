import { useEffect, useRef, useState } from 'react';
import { fmt, fmtMonth } from '../utils';
import { defaultIuranPeriod, groupIuranMonths, groupIuranPeriods, setIuranMonthChecked } from '../lib/iuranMonthSelection';
import './IuranMonthPicker.css';

function SelectMonthCheckbox({ checked, mixed, onChange }) {
  const ref = useRef(null);
  useEffect(() => { if (ref.current) ref.current.indeterminate = mixed; }, [mixed]);
  return (
    <label className="iuran-month-select-all">
      <input ref={ref} type="checkbox" checked={checked} onChange={onChange} />
      <span>Pilih semua iuran bulan ini</span>
    </label>
  );
}

export default function IuranMonthPicker({ items, months, selection, onChange }) {
  const now = new Date();
  const currentMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  const groups = groupIuranMonths(items, months, selection);
  const periods = groupIuranPeriods(groups);
  const years = [...new Set(periods.map(period => period.year))];
  const [periodKey, setPeriodKey] = useState(() => defaultIuranPeriod(periods, currentMonth));
  const activePeriod = periods.find(period => period.key === periodKey && period.groups.length)
    || periods.find(period => period.key === defaultIuranPeriod(periods, currentMonth));
  const [openMonths, setOpenMonths] = useState(() => new Set([currentMonth]));
  const visibleGroups = activePeriod?.groups || [];
  return (
    <div className="iuran-month-picker">
      {activePeriod && (
        <>
          <div className="iuran-period-year">
            {years.length > 1 ? (
              <label>
                Tahun
                <select value={activePeriod.year} onChange={event => {
                  const year = event.target.value;
                  const next = periods.find(period => period.year === year && period.quarter === activePeriod.quarter && period.groups.length)
                    || periods.find(period => period.year === year && period.groups.length);
                  if (next) setPeriodKey(next.key);
                }}>
                  {years.map(year => <option key={year} value={year}>{year}</option>)}
                </select>
              </label>
            ) : <h3 className="iuran-month-year">{activePeriod.year}</h3>}
          </div>
          <div className="iuran-period-tabs" role="group" aria-label="Kelompok bulan iuran">
            {periods.filter(period => period.year === activePeriod.year).map(period => (
              <button type="button" key={period.key} aria-pressed={period.key === activePeriod.key}
                disabled={!period.groups.length} onClick={() => setPeriodKey(period.key)}>
                <span>{period.label}</span>
                {period.selectedCount > 0 && <small>{period.selectedCount} dipilih</small>}
              </button>
            ))}
          </div>
        </>
      )}
      {visibleGroups.map(group => {
        const { month, rows, allPaid, selectedCount, subtotal, paidCount, pendingCount } = group;
        const available = rows.filter(row => row.available);
        const checkedAll = available.length > 0 && selectedCount === available.length;
        const header = (
          <div className="iuran-month-heading">
            <span className="iuran-month-name">{fmtMonth(month)}</span>
            {allPaid ? <span className="iuran-month-status paid">Lunas</span> : (
              <span className="iuran-month-summary">
                {selectedCount > 0 && <strong>{selectedCount} dipilih · {fmt(subtotal)}</strong>}
                {paidCount > 0 && <span>{paidCount} dari {rows.length} iuran lunas</span>}
                {pendingCount > 0 && <span className="iuran-month-pending">{pendingCount} menunggu verifikasi</span>}
                {!paidCount && !pendingCount && !selectedCount && <span>{available.length} iuran belum dibayar</span>}
              </span>
            )}
          </div>
        );
        return (
          <div key={month}>
              <details className={`iuran-month-section${allPaid ? ' iuran-month-settled' : ''}`} open={openMonths.has(month)} onToggle={event => {
                const open = event.currentTarget.open;
                setOpenMonths(previous => {
                  if (previous.has(month) === open) return previous;
                  const next = new Set(previous);
                  if (open) next.add(month); else next.delete(month);
                  return next;
                });
              }}>
                <summary>{header}</summary>
                <div className="iuran-month-body">
                  {available.length > 0 && <SelectMonthCheckbox
                    checked={checkedAll}
                    mixed={selectedCount > 0 && !checkedAll}
                    onChange={event => {
                      const checked = event.target.checked;
                      onChange(previous => setIuranMonthChecked(previous, month, rows, checked));
                    }}
                  />}
                  {rows.map(row => (
                    <label className={`iuran-month-row${row.selected ? ' selected' : ''}${!row.available ? ' unavailable' : ''}`} key={row.selectionKey}>
                      <input type="checkbox" checked={row.status === 'paid' || row.selected} disabled={!row.available}
                        onChange={event => {
                          const checked = event.target.checked;
                          onChange(previous => setIuranMonthChecked(previous, month, [row], checked));
                        }}
                      />
                      <span className="iuran-month-item-name">
                        <strong>{row.nama}</strong>
                        {row.scope !== 'kepala' && <small>{row.scope === 'anggota' ? `Untuk ${row.target_nama}` : 'Untuk akun ini'}</small>}
                        {row.arisan?.slots > 1 && <small>{row.arisan.slots} slot x {fmt(row.arisan.nominal_per_slot || 0)}</small>}
                      </span>
                      <span className="iuran-month-item-value">
                        {row.status === 'paid' ? <span className="iuran-month-status paid">Lunas</span>
                          : row.status === 'pending' ? <span className="iuran-month-status pending">Menunggu verifikasi</span>
                            : fmt(row.nom)}
                      </span>
                    </label>
                  ))}
                  {selectedCount > 0 && <div className="iuran-month-subtotal"><span>Subtotal dipilih</span><strong>{fmt(subtotal)}</strong></div>}
                </div>
              </details>
          </div>
        );
      })}
    </div>
  );
}
