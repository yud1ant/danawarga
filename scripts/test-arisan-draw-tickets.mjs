import assert from 'node:assert/strict';

import {
  getArisanDrawTickets,
  getArisanParticipantSlotTickets,
} from '../src/utils.js';

const arisan = {
  current_round: 1,
  participants: [
    { warga_id: 'A', status: 'ACCEPTED', slots: 2 },
    { warga_id: 'B', status: 'ACCEPTED', slots: 1 },
    { warga_id: 'C', status: 'ACCEPTED', slots: 1 },
    { warga_id: 'D', status: 'INVITED', slots: 2 },
  ],
  history: [],
};

assert.deepEqual(
  getArisanParticipantSlotTickets(arisan.participants[0], 0, 1).map(ticket => ticket.ticket_id),
  ['A:R1:S1', 'A:R1:S2'],
);
assert.equal(getArisanDrawTickets(arisan, '2026-09', 1).length, 4);
assert.equal(getArisanDrawTickets(arisan, '2026-09', 1).filter(ticket => ticket.warga_id === 'A').length, 2);

const afterPriorMonthWin = {
  ...arisan,
  history: [{ winner_id: 'A', round_no: 1, bulan: '2026-08', source: 'draw' }],
};
assert.deepEqual(
  getArisanDrawTickets(afterPriorMonthWin, '2026-09', 1)
    .filter(ticket => ticket.warga_id === 'A')
    .map(ticket => ticket.slot_no),
  [2],
);

const afterCurrentMonthWin = {
  ...afterPriorMonthWin,
  history: [
    ...afterPriorMonthWin.history,
    { winner_id: 'A', round_no: 1, bulan: '2026-09', source: 'draw' },
  ],
};
assert.equal(getArisanDrawTickets(afterCurrentMonthWin, '2026-09', 1).some(ticket => ticket.warga_id === 'A'), false);
assert.deepEqual(
  getArisanDrawTickets(afterCurrentMonthWin, '2026-09', 1).map(ticket => ticket.warga_id),
  ['B', 'C'],
);

const afterTwoWinnersThisMonth = {
  ...afterCurrentMonthWin,
  history: [
    ...afterCurrentMonthWin.history,
    { winner_id: 'B', round_no: 1, bulan: '2026-09', source: 'draw' },
  ],
};
assert.deepEqual(
  getArisanDrawTickets(afterTwoWinnersThisMonth, '2026-09', 1).map(ticket => ticket.warga_id),
  ['C'],
);
assert.deepEqual(
  getArisanDrawTickets(afterTwoWinnersThisMonth, '2026-10', 1).map(ticket => ticket.ticket_id),
  ['C:R1:S1'],
);
assert.equal(getArisanDrawTickets(arisan, '2026-09', 1, ['A']).some(ticket => ticket.warga_id === 'A'), false);
assert.equal(getArisanDrawTickets(arisan, '2026-09', 1, ['D']).some(ticket => ticket.warga_id === 'D'), false);

console.log('Arisan draw ticket tests passed.');
