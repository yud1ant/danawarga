import { FINANCIAL_SNAPSHOT_COMPARE_ENABLED } from '../config/featureFlags';
import { fetchFinancialSnapshot } from './financialSnapshot';
import {
  buildClientFinancialSnapshot,
  compareFinancialSnapshots,
} from './financialSnapshotCompare';

const timers = new Map();

export const scheduleFinancialSnapshotComparison = (tenantId, getState, delayMs = 0) => {
  if (!FINANCIAL_SNAPSHOT_COMPARE_ENABLED || !tenantId || typeof getState !== 'function') return;

  const previousTimer = timers.get(tenantId);
  if (previousTimer) clearTimeout(previousTimer);

  const timer = setTimeout(async () => {
    timers.delete(tenantId);
    const state = getState();
    if (state?.activeCommunityId !== tenantId || typeof state?.getFin !== 'function') return;

    try {
      const clientSnapshot = buildClientFinancialSnapshot(
        tenantId,
        state.getFin(),
        state.txns?.length || 0,
      );
      const serverSnapshot = await fetchFinancialSnapshot(tenantId);
      const comparison = compareFinancialSnapshots(clientSnapshot, serverSnapshot);

      if (comparison.matches) {
        console.info('[Financial Snapshot Compare] MATCH', {
          tenantId,
          transactionCount: clientSnapshot.ledger.transaction_count,
        });
      } else {
        console.warn('[Financial Snapshot Compare] DIFFERENCE', {
          tenantId,
          differences: comparison.differences,
        });
      }
    } catch (error) {
      console.warn('[Financial Snapshot Compare] ERROR', {
        tenantId,
        message: error?.message || String(error),
      });
    }
  }, Math.max(0, Number(delayMs) || 0));

  timers.set(tenantId, timer);
};
