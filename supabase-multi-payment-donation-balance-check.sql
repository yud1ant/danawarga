-- Read-only diagnosis for donation report mty87u0ty6j3.
-- This query does not insert, update, or delete any data.
with target_report as (
  select tr.id, tr.tenant_id, tr.status, tr.total, tr.items
  from public.transfer_reports tr
  where tr.id = 'mty87u0ty6j3'
  limit 1
),
donation_ledger as (
  select
    t.tenant_id,
    coalesce(sum(t.jumlah) filter (where t.jenis = 'MASUK'), 0) as total_masuk,
    coalesce(sum(t.jumlah) filter (where t.jenis = 'KELUAR'), 0) as total_keluar,
    coalesce(sum(case when t.jenis = 'KELUAR' then -t.jumlah else t.jumlah end), 0) as ledger_netto
  from public.transaksi t
  join target_report tr on tr.tenant_id = t.tenant_id
  where t.dana = 'DONASI'
  group by t.tenant_id
),
report_transaction as (
  select
    t.tenant_id,
    count(*) as jumlah_baris,
    coalesce(sum(t.jumlah), 0) as nominal_tercatat,
    jsonb_agg(jsonb_build_object(
      'id', t.id,
      'tanggal', t.tanggal,
      'jenis', t.jenis,
      'dana', t.dana,
      'jumlah', t.jumlah,
      'warga_id', t.warga_id,
      'posted_via', t.metadata->>'posted_via',
      'source_report_id', t.metadata->>'source_report_id',
      'kontribusi', t.metadata->'kontribusi',
      'keterangan', t.keterangan
    ) order by t.created_at) as rincian
  from public.transaksi t
  join target_report tr on tr.tenant_id = t.tenant_id
  where t.metadata->>'source_report_id' = tr.id
     or t.keterangan like concat('%[TR:', tr.id, ']%')
  group by t.tenant_id
)
select
  tr.id as report_id,
  tr.tenant_id,
  tr.status as report_status,
  tr.total as report_total,
  f.saldo as saldo_dompet_database,
  coalesce(dl.total_masuk, 0) as seluruh_donasi_masuk,
  coalesce(dl.total_keluar, 0) as seluruh_donasi_keluar,
  coalesce(dl.ledger_netto, 0) as saldo_menurut_ledger,
  coalesce(rt.jumlah_baris, 0) as transaksi_dari_report,
  coalesce(rt.nominal_tercatat, 0) as nominal_dari_report,
  coalesce(rt.rincian, '[]'::jsonb) as rincian_report,
  tr.items as item_laporan
from target_report tr
left join public.funds f
  on f.tenant_id = tr.tenant_id and f.id = 'DONASI'
left join donation_ledger dl on dl.tenant_id = tr.tenant_id
left join report_transaction rt on rt.tenant_id = tr.tenant_id;
