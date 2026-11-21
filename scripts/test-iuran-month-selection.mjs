import assert from 'node:assert/strict';
import { defaultIuranPeriod, groupIuranMonths, groupIuranPeriods, payableIuranSelection, setIuranMonthChecked } from '../src/lib/iuranMonthSelection.js';

const months = ['2027-03', '2027-02', '2027-01', '2026-12'];
const makeItem = (key, nom, paid = [], pending = [], applicable = months) => ({
  selectionKey: key, nama: key, nom, allMonths: applicable,
  paid: new Set(paid), pending: new Set(pending),
  unpaid: applicable.filter(month => !paid.includes(month) && !pending.includes(month)),
});
const items = [
  makeItem('parent__RT', 20000, ['2027-01', '2026-12']),
  makeItem('child__RT', 10000, ['2027-01', '2026-12'], ['2027-02']),
  { ...makeItem('parent__AR', 100000, [], [], ['2027-02', '2027-03']), arisan: { slots: 2, nominal_per_slot: 50000 } },
];
let selection = {};
let groups = groupIuranMonths(items, months, selection);
assert.deepEqual(groups.map(group => group.month), ['2027-01', '2027-02', '2027-03', '2026-12']);
assert.equal(groups[0].allPaid, true, 'Fully paid months remain visible');
assert.equal(groups[0].rows.length, 2, 'Arisan does not appear before its billing start');
assert.equal(groups[3].allPaid, true, 'Paid previous-year months remain visible');
assert.equal(groups[1].pendingCount, 1);
assert.equal(groups[1].allPaid, false, 'Pending is not paid');
selection = setIuranMonthChecked(selection, '2027-02', groups[1].rows, true);
assert.deepEqual(selection, { parent__RT: ['2027-02'], parent__AR: ['2027-02'] });
groups = groupIuranMonths(items, months, selection);
assert.equal(groups[1].selectedCount, 2);
assert.equal(groups[1].subtotal, 120000, 'Multi-slot nominal is not multiplied twice');
selection = setIuranMonthChecked(selection, '2027-03', groups[2].rows, true);
selection = setIuranMonthChecked(selection, '2027-02', groups[1].rows, false);
assert.deepEqual(selection.parent__RT, ['2027-03'], 'Deselecting one month preserves the other months');
assert.deepEqual(selection.child__RT, ['2027-03'], 'Family members have independent selection keys');
selection = setIuranMonthChecked(selection, '2027-01', groups[0].rows, true);
assert.ok(!Object.values(selection).flat().includes('2027-01'), 'Paid rows cannot be selected');
const stale = payableIuranSelection(items, { parent__RT: ['2027-01', '2027-03', '2027-03', '2028-01'], child__RT: ['2027-02'] });
assert.deepEqual(stale.parent__RT, ['2027-03'], 'Stale paid/out-of-period/duplicate selections excluded from payment');
assert.deepEqual(stale.child__RT, [], 'Pending rows excluded from payment');
const allPending = groupIuranMonths([makeItem('pending', 1000, [], ['2027-02'])], ['2027-02'], {});
assert.equal(allPending[0].allPaid, false);
assert.equal(allPending[0].pendingCount, 1);
assert.deepEqual(groupIuranMonths([], months, {}), []);
const fullYear = Array.from({ length: 12 }, (_, index) => `2027-${String(index + 1).padStart(2, '0')}`);
const allPeriodsMonths = [...fullYear, '2026-12'];
const yearItems = [makeItem('RT', 20000, ['2026-12'], [], allPeriodsMonths)];
const chosenMonths = { RT: ['2027-01', '2027-04'] };
const yearGroups = groupIuranMonths(yearItems, allPeriodsMonths, chosenMonths);
const periods = groupIuranPeriods(yearGroups);
assert.equal(periods.length, 8, 'Every year has four month groups');
assert.ok(periods.every(period => period.groups.length <= 3));
assert.deepEqual(periods.find(period => period.key === '2027-1').groups.map(group => group.month), ['2027-04', '2027-05', '2027-06']);
assert.equal(periods.find(period => period.key === '2027-0').selectedCount, 1);
assert.equal(periods.find(period => period.key === '2027-1').selectedCount, 1);
assert.equal(yearGroups.reduce((sum, group) => sum + group.subtotal, 0), 40000, 'Total includes selections in both groups');
assert.deepEqual(chosenMonths, { RT: ['2027-01', '2027-04'] }, 'Grouping does not mutate or clear selections');
assert.equal(defaultIuranPeriod(periods, '2027-08'), '2027-2', 'Default to current month group');
assert.equal(defaultIuranPeriod(periods, '2026-10'), '2026-3');
assert.equal(defaultIuranPeriod(periods, '2028-01'), '2027-0', 'Future year defaults to first available group');
assert.equal(defaultIuranPeriod([], '2027-01'), '');
assert.equal(periods.find(period => period.key === '2026-3').groups[0].allPaid, true, 'Historic paid month remains accessible');
console.log('Iuran month selection tests passed: paid/pending states, family, arisan slots, period limits, cross-month selection, totals, stale selection.');
