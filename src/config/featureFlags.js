// Menyala secara bawaan. Matikan hanya dengan mengisi 'false', supaya pengaturan yang
// lupa diisi di Netlify tidak ikut mematikan fitur (terjadi 22 Des 2026).
const isEnabled = (value) => String(value ?? '').trim().toLowerCase() !== 'false';

export const FINANCIAL_BALANCE_ADMIN_ENABLED = isEnabled(
  import.meta.env.VITE_FINANCIAL_BALANCE_ADMIN_ENABLED,
);

export const FINANCIAL_TRANSACTION_RPC_ENABLED = isEnabled(
  import.meta.env.VITE_FINANCIAL_TRANSACTION_RPC_ENABLED,
);

export const FUND_TRANSFER_ENABLED = isEnabled(
  import.meta.env.VITE_FUND_TRANSFER_ENABLED,
);

export const IURAN_TRANSFER_RPC_ENABLED = isEnabled(
  import.meta.env.VITE_IURAN_TRANSFER_RPC_ENABLED,
);

export const MULTI_PAYMENT_RPC_ENABLED = isEnabled(
  import.meta.env.VITE_MULTI_PAYMENT_RPC_ENABLED,
);

// Setoran gabungan Admin/Bendahara. Nyalakan SETELAH SQL 17 dijalankan.
export const ADMIN_MULTI_PAYMENT_ENABLED = isEnabled(
  import.meta.env.VITE_ADMIN_MULTI_PAYMENT_ENABLED,
);

export const DAWIS_COLLECTION_RPC_ENABLED = isEnabled(
  import.meta.env.VITE_DAWIS_COLLECTION_RPC_ENABLED,
);

export const FINANCIAL_SNAPSHOT_COMPARE_ENABLED = isEnabled(
  import.meta.env.VITE_FINANCIAL_SNAPSHOT_COMPARE_ENABLED,
);
