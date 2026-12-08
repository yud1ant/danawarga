export function payableIuranSelection(items, selection) {
  return Object.fromEntries(items.map(item => [
    item.selectionKey,
    [...new Set(selection[item.selectionKey] || [])].filter(month => item.unpaid.includes(month)),
  ]));
}

export function groupIuranMonths(items, months, selection) {
  // Current years first, with January-December order within each year.
  return [...new Set(months)].sort((a, b) => b.slice(0, 4).localeCompare(a.slice(0, 4)) || a.localeCompare(b))
    .map(month => {
      const rows = items.filter(item => item.allMonths.includes(month)).map(item => {
        const status = item.paid.has(month) ? 'paid' : item.pending.has(month) ? 'pending' : 'available';
        const available = status === 'available' && item.unpaid.includes(month);
        return { ...item, status, available, selected: available && (selection[item.selectionKey] || []).includes(month) };
      });
      const paidCount = rows.filter(row => row.status === 'paid').length;
      const pendingCount = rows.filter(row => row.status === 'pending').length;
      const selected = rows.filter(row => row.selected);
      return {
        month, rows, paidCount, pendingCount,
        allPaid: rows.length > 0 && paidCount === rows.length,
        selectedCount: selected.length,
        subtotal: selected.reduce((sum, row) => sum + row.nom, 0),
      };
    }).filter(group => group.rows.length > 0);
}

export function groupIuranPeriods(groups) {
  const labels = ['Jan-Mar', 'Apr-Jun', 'Jul-Sep', 'Okt-Des'];
  const years = [...new Set(groups.map(group => group.month.slice(0, 4)))];
  return years.flatMap(year => labels.map((label, quarter) => {
    const periodGroups = groups.filter(group => group.month.startsWith(`${year}-`)
      && Math.floor((Number(group.month.slice(5, 7)) - 1) / 3) === quarter);
    return {
      key: `${year}-${quarter}`, year, quarter, label, groups: periodGroups,
      selectedCount: periodGroups.reduce((sum, group) => sum + group.selectedCount, 0),
    };
  }));
}

export function defaultIuranPeriod(periods, currentMonth) {
  const year = currentMonth.slice(0, 4);
  const quarter = Math.floor((Number(currentMonth.slice(5, 7)) - 1) / 3);
  return (periods.find(period => period.year === year && period.quarter === quarter && period.groups.length)
    || periods.find(period => period.groups.length))?.key || '';
}

// Saat ganti tahun: tahun berjalan -> triwulan bulan ini; tahun lain -> triwulan pertama yang ada bulannya.
export function iuranPeriodForYear(periods, year, currentMonth) {
  if (year === currentMonth.slice(0, 4)) return defaultIuranPeriod(periods, currentMonth);
  return periods.find(period => period.year === year && period.groups.length)?.key || '';
}

export function setIuranMonthChecked(selection, month, rows, checked) {
  const next = { ...selection };
  rows.filter(row => row.available).forEach(row => {
    const values = new Set(next[row.selectionKey] || []);
    if (checked) values.add(month);
    else values.delete(month);
    next[row.selectionKey] = [...values];
  });
  return next;
}
