// Transaction events update history only. Only the server's funds row owns saldo.
export const mergeFinancialFundDefaults = (serverFunds = [], defaults = []) => {
  const ids = new Set(serverFunds.map(fund => fund.id));
  return [...serverFunds, ...defaults.filter(fund => !ids.has(fund.id))];
};

export const applyFinancialRealtimeEvent = (state, table, eventType, newRow, oldRow) => {
  if (table === 'funds') {
    const funds = state.funds || [];
    if (eventType === 'DELETE') return { funds: funds.filter(fund => fund.id !== oldRow?.id) };
    if (!newRow?.id) return {};
    const current = funds.find(fund => fund.id === newRow.id);
    if (current && Number(newRow.balance_revision || 0) < Number(current.balance_revision || 0)) return {};
    return { funds: current ? funds.map(fund => fund.id === newRow.id ? newRow : fund) : [...funds, newRow] };
  }
  if (table === 'transaksi') {
    const txns = state.txns || [];
    if (eventType === 'DELETE') return { txns: txns.filter(txn => txn.id !== oldRow?.id) };
    if (!newRow?.id) return {};
    const exists = txns.some(txn => txn.id === newRow.id);
    return { txns: exists ? txns.map(txn => txn.id === newRow.id ? newRow : txn) : [newRow, ...txns] };
  }
  return {};
};
