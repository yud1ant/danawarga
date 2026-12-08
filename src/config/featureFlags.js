const isEnabled = (value) => String(value || '').trim().toLowerCase() === 'true';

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

// Pendaftaran komunitas baru. DITUTUP secara default (7 Nov 2026) selama perbaikan
// keamanan password/RLS. Buka lagi dengan VITE_COMMUNITY_REGISTRATION_ENABLED=true.
// Catatan: ini hanya menutup alur di aplikasi; database masih menerima tulis dari
// anon key sampai Fase A/B keamanan selesai.
export const COMMUNITY_REGISTRATION_ENABLED = isEnabled(
  import.meta.env.VITE_COMMUNITY_REGISTRATION_ENABLED,
);
