export function transactionSearchParams({ tenantId, query, allPeriods, from, to, type, fundId, basis, page, pageSize }) {
  return {
    p_tenant_id: tenantId,
    p_query: query.trim(),
    p_from: allPeriods ? null : from,
    p_to: allPeriods ? null : to,
    p_type: type === 'SEMUA' ? null : type,
    p_fund_id: type === 'IURAN' && fundId !== 'SEMUA' ? fundId : null,
    p_period_basis: type === 'IURAN' ? basis : 'PAYMENT',
    p_page: page,
    p_page_size: pageSize,
  };
}
