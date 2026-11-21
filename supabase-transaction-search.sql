-- Install once before using transaction search. Read-only RPC, no new tables.
-- SECURITY INVOKER preserves the caller's existing table/RLS permissions.
begin;

create or replace function public.search_community_transactions(
  p_tenant_id text,
  p_query text,
  p_from text default null,
  p_to text default null,
  p_type text default null,
  p_fund_id text default null,
  p_period_basis text default 'PAYMENT',
  p_page integer default 1,
  p_page_size integer default 10
)
returns jsonb
language plpgsql
stable
security invoker
set search_path = public
as $$
declare
  v_query text := lower(trim(coalesce(p_query, '')));
  v_size integer := greatest(1, least(coalesce(p_page_size, 10), 50));
  v_page integer := greatest(1, coalesce(p_page, 1));
  v_result jsonb;
begin
  if nullif(trim(p_tenant_id), '') is null or p_tenant_id in ('default', 'local') then
    raise exception 'Komunitas tidak valid';
  end if;
  if length(v_query) < 2 or length(v_query) > 120 then
    raise exception 'Kata pencarian harus 2 sampai 120 karakter';
  end if;
  if (p_from is not null and p_from !~ '^\d{4}-(0[1-9]|1[0-2])$')
    or (p_to is not null and p_to !~ '^\d{4}-(0[1-9]|1[0-2])$')
    or (p_from is not null and p_to is not null and p_from > p_to) then
    raise exception 'Periode tidak valid';
  end if;

  with matching as materialized (
    select t.*, w.nama as search_warga_name
    from public.transaksi t
    left join public.warga w on w.id = t.warga_id and w.tenant_id = t.tenant_id
    where t.tenant_id = p_tenant_id
      and (p_type is null or t.jenis_txn = p_type)
      and (p_fund_id is null or t.dana = p_fund_id)
      and (p_from is null or (
        case when p_type = 'IURAN' and p_period_basis = 'IURAN'
          then t.bulan::text else left(t.tanggal::text, 7) end
      ) >= p_from)
      and (p_to is null or (
        case when p_type = 'IURAN' and p_period_basis = 'IURAN'
          then t.bulan::text else left(t.tanggal::text, 7) end
      ) <= p_to)
      and (strpos(lower(coalesce(t.keterangan, '')), v_query) > 0
        or strpos(lower(coalesce(w.nama, '')), v_query) > 0)
  ), summary as (
    select count(*) as total,
      coalesce(sum(jumlah) filter (where jenis = 'MASUK' and jenis_txn is distinct from 'TRANSFER_ANTAR_DANA'), 0) as total_masuk,
      coalesce(sum(jumlah) filter (where jenis = 'KELUAR' and jenis_txn is distinct from 'TRANSFER_ANTAR_DANA'), 0) as total_keluar
    from matching
  ), paged as (
    select * from matching order by tanggal desc, created_at desc nulls last, id desc
    limit v_size offset ((v_page::bigint - 1) * v_size)
  )
  select jsonb_build_object(
    'total', s.total, 'total_masuk', s.total_masuk, 'total_keluar', s.total_keluar,
    'rows', coalesce((select jsonb_agg(to_jsonb(p) order by p.tanggal desc, p.created_at desc nulls last, p.id desc) from paged p), '[]'::jsonb)
  ) into v_result from summary s;
  return v_result;
end;
$$;

commit;
