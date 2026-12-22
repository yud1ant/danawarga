import { supabase, isSupabaseConfigured } from './supabase';
import { identityAccountId } from './identitySession';

// SQL 30 (ANALISIS-PRIVASI-KEUANGAN-PRIBADI-2026-12-21.md): catatan pribadi di cloud hanya bisa
// dibaca/ditulis pemiliknya yang memegang kartu identitas. HP tanpa kartu tidak mencoba
// sinkron (pasti ditolak); catatannya tetap tersimpan di HP itu.
const canSync = async () => isSupabaseConfigured() && !!(await identityAccountId());

export const getPersonalFinanceOwnerKey = (user = {}) => (
  user?.hp || user?.id || user?.warga_id || 'guest'
).toString();

const setupId = (tenantId, ownerKey) => `pf_setup_${tenantId}_${ownerKey}`;
const targetId = (tenantId, ownerKey, month) => `pf_target_${tenantId}_${ownerKey}_${month}`;

const fromSetupRow = (row) => row ? ({
  lastMonth: row.last_month,
  currentMonth: row.current_month,
  lastMonthExpenseEstimate: Number(row.last_month_expense_estimate || 0),
  currentMonthExpenseEstimate: Number(row.current_month_expense_estimate || 0),
  currentMonthExpenseBeforeApp: Number(row.current_month_expense_before_app || 0),
  lastMonthIncomeEstimate: Number(row.last_month_income_estimate || 0),
  currentMonthIncomeEstimate: Number(row.current_month_income_estimate || 0),
  note: row.note || '',
  savedAt: row.saved_at || row.updated_at || row.created_at,
}) : null;

const fromTargetRows = (rows = []) => rows.reduce((acc, row) => {
  acc[row.month] = {
    targetExpense: Number(row.target_expense || 0),
    openingExpense: Number(row.opening_expense || 0),
    incomeEstimate: Number(row.income_estimate || 0),
    source: row.source || 'monthly',
    savedAt: row.saved_at || row.updated_at || row.created_at,
  };
  return acc;
}, {});

const fromTransactionRow = (row) => ({
  id: row.id,
  type: row.type,
  date: row.date,
  amount: Number(row.amount || 0),
  category: row.category,
  note: row.note || '',
  createdAt: row.created_at,
  updatedAt: row.updated_at,
});

export async function loadPersonalFinanceData({ tenantId, ownerKey }) {
  if (!(await canSync()) || !tenantId || !ownerKey) return null;

  const [setupRes, targetsRes, txnsRes] = await Promise.all([
    supabase
      .from('personal_finance_setups')
      .select('*')
      .eq('tenant_id', tenantId)
      .eq('owner_key', ownerKey)
      .maybeSingle(),
    supabase
      .from('personal_finance_monthly_targets')
      .select('*')
      .eq('tenant_id', tenantId)
      .eq('owner_key', ownerKey)
      .order('month', { ascending: false }),
    supabase
      .from('personal_finance_transactions')
      .select('*')
      .eq('tenant_id', tenantId)
      .eq('owner_key', ownerKey)
      .order('date', { ascending: false })
      .order('created_at', { ascending: false }),
  ]);

  if (setupRes.error) throw setupRes.error;
  if (targetsRes.error) throw targetsRes.error;
  if (txnsRes.error) throw txnsRes.error;

  return {
    setup: fromSetupRow(setupRes.data),
    monthlyTargets: fromTargetRows(targetsRes.data || []),
    transactions: (txnsRes.data || []).map(fromTransactionRow),
  };
}

export async function savePersonalFinanceSetup({ tenantId, ownerKey, wargaId, setup }) {
  if (!(await canSync()) || !tenantId || !ownerKey || !setup) return;

  const { error } = await supabase.from('personal_finance_setups').upsert({
    id: setupId(tenantId, ownerKey),
    tenant_id: tenantId,
    owner_key: ownerKey,
    warga_id: wargaId || null,
    last_month: setup.lastMonth,
    current_month: setup.currentMonth,
    last_month_expense_estimate: Number(setup.lastMonthExpenseEstimate || 0),
    current_month_expense_estimate: Number(setup.currentMonthExpenseEstimate || 0),
    current_month_expense_before_app: Number(setup.currentMonthExpenseBeforeApp || 0),
    last_month_income_estimate: Number(setup.lastMonthIncomeEstimate || 0),
    current_month_income_estimate: Number(setup.currentMonthIncomeEstimate || 0),
    note: setup.note || '',
    saved_at: setup.savedAt || new Date().toISOString(),
    updated_at: new Date().toISOString(),
  }, { onConflict: 'tenant_id,owner_key' });

  if (error) throw error;
}

export async function savePersonalFinanceTarget({ tenantId, ownerKey, wargaId, month, target }) {
  if (!(await canSync()) || !tenantId || !ownerKey || !month || !target) return;

  const { error } = await supabase.from('personal_finance_monthly_targets').upsert({
    id: targetId(tenantId, ownerKey, month),
    tenant_id: tenantId,
    owner_key: ownerKey,
    warga_id: wargaId || null,
    month,
    target_expense: Number(target.targetExpense || 0),
    opening_expense: Number(target.openingExpense || 0),
    income_estimate: Number(target.incomeEstimate || 0),
    source: target.source || 'monthly',
    saved_at: target.savedAt || new Date().toISOString(),
    updated_at: new Date().toISOString(),
  }, { onConflict: 'tenant_id,owner_key,month' });

  if (error) throw error;
}

export async function savePersonalFinanceTransaction({ tenantId, ownerKey, wargaId, transaction }) {
  if (!(await canSync()) || !tenantId || !ownerKey || !transaction) return;

  const { error } = await supabase.from('personal_finance_transactions').upsert({
    id: transaction.id,
    tenant_id: tenantId,
    owner_key: ownerKey,
    warga_id: wargaId || null,
    type: transaction.type,
    date: transaction.date,
    amount: Number(transaction.amount || 0),
    category: transaction.category,
    note: transaction.note || '',
    created_at: transaction.createdAt || new Date().toISOString(),
    updated_at: transaction.updatedAt || new Date().toISOString(),
  }, { onConflict: 'id' });

  if (error) throw error;
}

export async function deletePersonalFinanceTransaction(id) {
  if (!(await canSync()) || !id) return;
  const { error } = await supabase.from('personal_finance_transactions').delete().eq('id', id);
  if (error) throw error;
}
