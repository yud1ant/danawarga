const numericFields = [
  'total_kas',
  'total_piutang',
  'kas_efektif',
  'total_cadangan',
  'dana_tersedia',
  'reservasi_simpanan_jangka_pendek',
  'pool_saldo',
  'jumlah_peminjam',
];

const normalizeNumber = value => Number(value) || 0;

export const buildClientFinancialSnapshot = (tenantId, fin, transactionCount = 0) => ({
  schema_version: 1,
  tenant_id: tenantId,
  ledger: { transaction_count: Number(transactionCount) || 0 },
  financial: {
    total_kas: normalizeNumber(fin?.totalKas),
    total_piutang: normalizeNumber(fin?.totalPiutang),
    kas_efektif: normalizeNumber(fin?.kasPhysical),
    total_cadangan: normalizeNumber(fin?.cadangan),
    dana_tersedia: normalizeNumber(fin?.danaArsedia),
    reservasi_simpanan_jangka_pendek: normalizeNumber(fin?.reservasiJP),
    pool_saldo: normalizeNumber(fin?.poolSaldo),
    jumlah_peminjam: normalizeNumber(fin?.jumlahPeminjam),
  },
  funds: (fin?.funds || []).map(fund => ({
    id: fund.id,
    nama: fund.nama,
    saldo: normalizeNumber(fund.saldo),
    piutang: normalizeNumber(fin?.piutangByFund?.[fund.id]),
    cadangan: normalizeNumber(fin?.cadanganByFund?.[fund.id]),
    batas_pinjaman: normalizeNumber(fin?.loanCapacityByFund?.[fund.id]),
  })),
});

export const compareFinancialSnapshots = (clientSnapshot, serverSnapshot, tolerance = 0.01) => {
  const differences = [];
  const compareNumber = (path, clientValue, serverValue) => {
    const client = normalizeNumber(clientValue);
    const server = normalizeNumber(serverValue);
    if (Math.abs(client - server) > tolerance) differences.push({ path, client, server, difference: server - client });
  };

  if (clientSnapshot?.tenant_id !== serverSnapshot?.tenant_id) {
    differences.push({
      path: 'tenant_id',
      client: clientSnapshot?.tenant_id || null,
      server: serverSnapshot?.tenant_id || null,
    });
  }

  compareNumber(
    'ledger.transaction_count',
    clientSnapshot?.ledger?.transaction_count,
    serverSnapshot?.ledger?.transaction_count,
  );
  numericFields.forEach(field => compareNumber(
    `financial.${field}`,
    clientSnapshot?.financial?.[field],
    serverSnapshot?.financial?.[field],
  ));

  const clientFunds = new Map((clientSnapshot?.funds || []).map(fund => [fund.id, fund]));
  const serverFunds = new Map((serverSnapshot?.funds || []).map(fund => [fund.id, fund]));
  const fundIds = [...new Set([...clientFunds.keys(), ...serverFunds.keys()])].sort();

  fundIds.forEach(fundId => {
    const clientFund = clientFunds.get(fundId);
    const serverFund = serverFunds.get(fundId);
    if (!clientFund || !serverFund) {
      differences.push({ path: `funds.${fundId}`, client: Boolean(clientFund), server: Boolean(serverFund) });
      return;
    }
    ['saldo', 'piutang', 'cadangan', 'batas_pinjaman'].forEach(field => compareNumber(
      `funds.${fundId}.${field}`,
      clientFund[field],
      serverFund[field],
    ));
  });

  return { matches: differences.length === 0, differences };
};
