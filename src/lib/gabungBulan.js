import { fmtMonth } from '../utils';

const berikutnya = ym => { const [y, m] = ym.split('-').map(Number); return m === 12 ? `${y + 1}-01` : `${y}-${String(m + 1).padStart(2, '0')}`; };

// ['2026-06','2026-07','2026-08','2027-01'] menjadi "Jun sampai Ags 2026, Jan 2027". Hanya untuk dibaca.
export const gabungBulan = bulan => {
  const deret = [];
  [...new Set(bulan)].sort().forEach(b => {
    const akhir = deret[deret.length - 1];
    if (akhir && berikutnya(akhir[1]) === b) akhir[1] = b; else deret.push([b, b]);
  });
  return deret.map(([a, b]) => (a === b ? fmtMonth(a)
    : `${a.slice(0, 4) === b.slice(0, 4) ? fmtMonth(a).split(' ')[0] : fmtMonth(a)} sampai ${fmtMonth(b)}`)).join(', ');
};
