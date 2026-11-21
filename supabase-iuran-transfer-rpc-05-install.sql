-- DANAWARGA iuran transfer approval RPC - installation only.
-- STATUS: BELUM DIJALANKAN KE SUPABASE.
-- Tahap awal hanya menerima laporan yang seluruh itemnya berjenis iuran.
-- Tidak membuat tabel, tidak mengubah data lama, dan tidak mencabut direct write.

begin;

create or replace function public.finalize_iuran_transfer_report(
  p_tenant_id text,
  p_report_id text,
  p_transaction_date date,
  p_rows jsonb,
  p_actor jsonb default '{}'::jsonb
)
returns jsonb
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_report public.transfer_reports%rowtype;
  v_row jsonb;
  v_existing_count integer;
  v_requested_funds integer;
  v_found_funds integer;
  v_report_total numeric;
  v_rows_total numeric;
  v_inserted_count integer := 0;
  v_transaction_id text;
begin
  if nullif(trim(p_tenant_id), '') is null or p_tenant_id in ('default', 'local') then
    raise exception 'Komunitas tidak valid';
  end if;
  if nullif(trim(p_report_id), '') is null then
    raise exception 'ID laporan transfer tidak valid';
  end if;
  if p_transaction_date is null then
    raise exception 'Tanggal transaksi wajib diisi';
  end if;
  if p_rows is null or jsonb_typeof(p_rows) <> 'array'
    or jsonb_array_length(p_rows) = 0 or jsonb_array_length(p_rows) > 100 then
    raise exception 'Daftar transaksi iuran tidak valid';
  end if;

  select * into v_report
  from public.transfer_reports
  where tenant_id = p_tenant_id and id = p_report_id
  for update;

  if not found then
    raise exception 'Laporan transfer tidak ditemukan';
  end if;

  select count(*) into v_existing_count
  from public.transaksi
  where tenant_id = p_tenant_id
    and (
      metadata->>'source_report_id' = p_report_id
      or keterangan like concat('%[TR:', p_report_id, ']%')
    );

  if upper(replace(trim(coalesce(v_report.status, '')), ' ', '_')) = 'DIPROSES'
    and v_existing_count > 0 then
    return jsonb_build_object('success', true, 'duplicate', true, 'transaction_count', v_existing_count);
  end if;

  if upper(replace(trim(coalesce(v_report.status, '')), ' ', '_')) <> 'MENUNGGU_KONFIRMASI' then
    raise exception 'Laporan transfer sudah diproses atau statusnya berubah';
  end if;
  if v_existing_count > 0 then
    raise exception 'Laporan memiliki transaksi parsial. Proses dihentikan untuk audit';
  end if;
  if v_report.items is null or jsonb_typeof(v_report.items) <> 'array'
    or jsonb_array_length(v_report.items) = 0
    or exists (
      select 1 from jsonb_array_elements(v_report.items) item
      where coalesce(item->>'jenis', '') <> 'iuran'
    ) then
    raise exception 'Tahap RPC ini hanya menerima laporan iuran murni';
  end if;

  select coalesce(sum((item->>'nominal')::numeric), 0) into v_report_total
  from jsonb_array_elements(v_report.items) item;
  select coalesce(sum((row_item->>'amount')::numeric), 0) into v_rows_total
  from jsonb_array_elements(p_rows) row_item;
  if v_report_total <= 0 or v_rows_total <> v_report_total then
    raise exception 'Total transaksi tidak sama dengan total laporan transfer';
  end if;

  if exists (
    select 1
    from jsonb_array_elements(p_rows) row_item
    where nullif(trim(row_item->>'row_key'), '') is null
      or nullif(trim(row_item->>'fund_id'), '') is null
      or nullif(trim(row_item->>'warga_id'), '') is null
      or coalesce((row_item->>'amount')::numeric, 0) <= 0
      or (nullif(row_item->>'month', '') is not null and (row_item->>'month') !~ '^\d{4}-\d{2}$')
  ) then
    raise exception 'Ada baris transaksi iuran yang tidak valid';
  end if;

  if exists (
    select 1
    from jsonb_array_elements(p_rows) row_item
    group by row_item->>'row_key'
    having count(*) > 1
  ) then
    raise exception 'Kunci baris transaksi iuran duplikat';
  end if;

  select count(distinct row_item->>'fund_id') into v_requested_funds
  from jsonb_array_elements(p_rows) row_item;
  select count(*) into v_found_funds
  from public.funds f
  where f.tenant_id = p_tenant_id
    and f.id in (select distinct row_item->>'fund_id' from jsonb_array_elements(p_rows) row_item);
  if v_found_funds <> v_requested_funds then
    raise exception 'Salah satu fund iuran tidak ditemukan';
  end if;

  -- Kunci fund dengan urutan tetap untuk mencegah race dan deadlock.
  perform 1
  from public.funds f
  where f.tenant_id = p_tenant_id
    and f.id in (select distinct row_item->>'fund_id' from jsonb_array_elements(p_rows) row_item)
  order by f.id
  for update;

  for v_row in select value from jsonb_array_elements(p_rows)
  loop
    perform pg_advisory_xact_lock(hashtextextended(
      concat_ws('|', p_tenant_id, v_row->>'fund_id', v_row->>'warga_id', coalesce(v_row->>'month', '')),
      0
    ));

    if nullif(v_row->>'month', '') is not null and exists (
      select 1 from public.transaksi t
      where t.tenant_id = p_tenant_id
        and t.jenis_txn = 'IURAN'
        and t.dana = v_row->>'fund_id'
        and t.warga_id = v_row->>'warga_id'
        and t.bulan = v_row->>'month'
    ) then
      raise exception 'Iuran warga/fund/bulan sudah pernah tercatat';
    end if;

    v_transaction_id := 'TX-' || replace(gen_random_uuid()::text, '-', '');
    insert into public.transaksi (
      id, tenant_id, tanggal, jenis_txn, jenis, dana, jumlah, keterangan,
      warga_id, jenis_simpanan, bulan, bukti, bukti_url,
      arisan_id, round_no, metadata, idempotency_key, created_by, created_at
    ) values (
      v_transaction_id, p_tenant_id, p_transaction_date, 'IURAN', 'MASUK',
      v_row->>'fund_id', (v_row->>'amount')::numeric, nullif(trim(v_row->>'description'), ''),
      v_row->>'warga_id', 'reguler', nullif(v_row->>'month', ''),
      coalesce(v_report.bukti, ''), coalesce(v_report.bukti_url, ''),
      nullif(v_row->>'arisan_id', ''), nullif(v_row->>'round_no', '')::integer,
      coalesce(v_row->'metadata', '{}'::jsonb) || jsonb_build_object(
        'source_report_id', p_report_id,
        'actor', coalesce(p_actor, '{}'::jsonb),
        'posted_via', 'finalize_iuran_transfer_report'
      ),
      concat('TRANSFER:', p_report_id, ':', v_row->>'row_key'),
      nullif(trim(coalesce(p_actor->>'id', '')), ''), now()
    );
    v_inserted_count := v_inserted_count + 1;
  end loop;

  update public.funds f
  set saldo = coalesce(f.saldo, 0) + totals.amount,
      updated_at = now()
  from (
    select row_item->>'fund_id' as fund_id, sum((row_item->>'amount')::numeric) as amount
    from jsonb_array_elements(p_rows) row_item
    group by row_item->>'fund_id'
  ) totals
  where f.tenant_id = p_tenant_id and f.id = totals.fund_id;

  update public.transfer_reports
  set status = 'DIPROSES', diproses_at = p_transaction_date, read = false
  where tenant_id = p_tenant_id and id = p_report_id;

  return jsonb_build_object(
    'success', true,
    'duplicate', false,
    'transaction_count', v_inserted_count,
    'total', v_rows_total
  );
end;
$$;

revoke all on function public.finalize_iuran_transfer_report(text, text, date, jsonb, jsonb) from public;
grant execute on function public.finalize_iuran_transfer_report(text, text, date, jsonb, jsonb) to anon, authenticated;

commit;

-- Sengaja belum dilakukan:
-- 1. Menangani laporan campuran, simpanan, angsuran, donasi, atau arisan mandiri.
-- 2. Mengubah approval Dawis.
-- 3. Mencabut direct write aplikasi lama.
