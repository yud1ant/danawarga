-- DANAWARGA Kas Dawis finalization RPC - installation only.
-- STATUS: BELUM DIJALANKAN KE SUPABASE.
-- Tidak membuat tabel, tidak mengubah data lama, dan tidak mencabut direct write.

begin;

create or replace function public.finalize_dawis_collection(
  p_tenant_id text,
  p_batch_id text,
  p_transaction_date date,
  p_receiver_name text default '',
  p_actor jsonb default '{}'::jsonb
)
returns jsonb
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_batch public.dawis_collections%rowtype;
  v_item jsonb;
  v_item_type text;
  v_txn_type text;
  v_fund_id text;
  v_month text;
  v_description text;
  v_transaction_id text;
  v_transaction_ids jsonb := '[]'::jsonb;
  v_existing_count integer;
  v_requested_funds integer;
  v_found_funds integer;
  v_inserted_count integer := 0;
  v_total numeric := 0;
  v_accepted_at timestamptz := now();
  v_receiver_label text;
begin
  if nullif(trim(p_tenant_id), '') is null or p_tenant_id in ('default', 'local') then
    raise exception 'Komunitas tidak valid';
  end if;
  if nullif(trim(p_batch_id), '') is null then
    raise exception 'ID batch Kas Dawis tidak valid';
  end if;
  if p_transaction_date is null then
    raise exception 'Tanggal transaksi wajib diisi';
  end if;

  select * into v_batch
  from public.dawis_collections
  where tenant_id = p_tenant_id and id = p_batch_id
  for update;

  if not found then
    raise exception 'Batch Kas Dawis tidak ditemukan';
  end if;

  select count(*) into v_existing_count
  from public.transaksi t
  where t.tenant_id = p_tenant_id
    and t.metadata->'dawisCollection'->>'batchId' = p_batch_id;

  if v_batch.status = 'accepted' and v_existing_count > 0 then
    return jsonb_build_object(
      'success', true,
      'duplicate', true,
      'transaction_count', v_existing_count,
      'transaction_ids', v_batch.transaction_ids
    );
  end if;
  if v_batch.status <> 'submitted' then
    raise exception 'Setoran Kas Dawis sudah diproses atau statusnya berubah';
  end if;
  if v_existing_count > 0 then
    raise exception 'Batch memiliki transaksi parsial. Proses dihentikan untuk audit';
  end if;
  if v_batch.items is null or jsonb_typeof(v_batch.items) <> 'array'
    or jsonb_array_length(v_batch.items) = 0 or jsonb_array_length(v_batch.items) > 500 then
    raise exception 'Daftar item Kas Dawis tidak valid';
  end if;

  if exists (
    select 1
    from jsonb_array_elements(v_batch.items) item
    where coalesce(item->>'itemType', 'iuran') not in ('iuran', 'arisan', 'lain_lain')
      or nullif(trim(item->>'id'), '') is null
      or nullif(trim(item->>'dana'), '') is null
      or jsonb_typeof(item->'jumlah') <> 'number'
      or case when jsonb_typeof(item->'jumlah') = 'number' then (item->>'jumlah')::numeric <= 0 else true end
      or (coalesce(item->>'itemType', 'iuran') <> 'lain_lain' and nullif(trim(item->>'warga_id'), '') is null)
      or (coalesce(item->>'itemType', 'iuran') = 'iuran' and coalesce(item->>'bulan', '') !~ '^\d{4}-\d{2}$')
  ) then
    raise exception 'Ada item Kas Dawis yang tidak valid';
  end if;

  if exists (
    select 1 from jsonb_array_elements(v_batch.items) item
    group by item->>'id'
    having count(*) > 1
  ) then
    raise exception 'ID item Kas Dawis duplikat';
  end if;

  select count(distinct case when coalesce(item->>'itemType', 'iuran') = 'lain_lain' then 'LL' else item->>'dana' end)
  into v_requested_funds
  from jsonb_array_elements(v_batch.items) item;
  select count(*) into v_found_funds
  from public.funds f
  where f.tenant_id = p_tenant_id
    and f.id in (
      select distinct case when coalesce(item->>'itemType', 'iuran') = 'lain_lain' then 'LL' else item->>'dana' end
      from jsonb_array_elements(v_batch.items) item
    );
  if v_found_funds <> v_requested_funds then
    raise exception 'Salah satu fund Kas Dawis tidak ditemukan';
  end if;

  perform 1
  from public.funds f
  where f.tenant_id = p_tenant_id
    and f.id in (
      select distinct case when coalesce(item->>'itemType', 'iuran') = 'lain_lain' then 'LL' else item->>'dana' end
      from jsonb_array_elements(v_batch.items) item
    )
  order by f.id
  for update;

  v_receiver_label := coalesce(nullif(trim(p_receiver_name), ''), nullif(trim(p_actor->>'nama'), ''), 'Bendahara');

  for v_item in select value from jsonb_array_elements(v_batch.items)
  loop
    v_item_type := coalesce(v_item->>'itemType', 'iuran');
    v_txn_type := case when v_item_type = 'lain_lain' then 'LAIN_LAIN' else 'IURAN' end;
    v_fund_id := case when v_item_type = 'lain_lain' then 'LL' else v_item->>'dana' end;
    v_month := case when v_item_type in ('iuran', 'arisan') then nullif(v_item->>'bulan', '') else null end;

    perform pg_advisory_xact_lock(hashtextextended(
      concat_ws('|', p_tenant_id, v_fund_id, coalesce(v_item->>'warga_id', ''), coalesce(v_month, '')),
      0
    ));

    if v_txn_type = 'IURAN' and v_month is not null and exists (
      select 1 from public.transaksi t
      where t.tenant_id = p_tenant_id
        and t.jenis_txn = 'IURAN'
        and t.dana = v_fund_id
        and t.warga_id = v_item->>'warga_id'
        and t.bulan = v_month
    ) then
      raise exception 'Iuran/arisan warga, fund, dan bulan sudah pernah tercatat';
    end if;

    v_description := coalesce(
      nullif(trim(v_item->>'ket'), ''),
      case
        when v_item_type = 'arisan' then concat('Setoran Arisan: ', coalesce(nullif(v_item->>'arisan_nama', ''), nullif(v_item->>'label', ''), 'Arisan'))
        when v_item_type = 'lain_lain' then coalesce(nullif(v_item->>'label', ''), 'Penerimaan lain-lain')
        else concat('Setoran Kas Dawis ', coalesce(v_batch.dawis, ''))
      end
    );
    v_transaction_id := 'TX-' || replace(gen_random_uuid()::text, '-', '');

    insert into public.transaksi (
      id, tenant_id, tanggal, jenis_txn, jenis, dana, jumlah, keterangan,
      warga_id, jenis_simpanan, bulan, bukti, arisan_id, round_no, metadata,
      idempotency_key, created_by, created_at
    ) values (
      v_transaction_id, p_tenant_id,
      coalesce(nullif(v_item->>'tgl', '')::date, p_transaction_date),
      v_txn_type, 'MASUK', v_fund_id, (v_item->>'jumlah')::numeric, v_description,
      nullif(v_item->>'warga_id', ''), 'reguler', v_month, coalesce(v_batch.payment_proof, ''),
      nullif(coalesce(v_item->>'arisan_id', v_item->'metadata'->'arisan'->>'arisan_id'), ''),
      nullif(coalesce(v_item->>'round_no', v_item->'metadata'->'arisan'->>'round_no'), '')::integer,
      case
        when jsonb_typeof(v_item->'metadata') = 'object' then v_item->'metadata'
        else '{}'::jsonb
      end || jsonb_build_object(
        'dawisCollection', jsonb_build_object(
          'batchId', p_batch_id,
          'itemId', v_item->>'id',
          'dawis', coalesce(v_batch.dawis, ''),
          'coordinatorId', coalesce(v_batch.coordinator_id, ''),
          'coordinatorName', coalesce(v_batch.coordinator_name, concat('Koordinator ', coalesce(v_batch.dawis, ''))),
          'depositorName', coalesce(v_batch.depositor_name, v_batch.coordinator_name, ''),
          'paymentMethod', coalesce(v_batch.payment_method, 'cash'),
          'submittedAt', coalesce(v_batch.submitted_at::text, ''),
          'acceptedAt', v_accepted_at,
          'acceptedById', coalesce(p_actor->>'id', ''),
          'acceptedByName', v_receiver_label,
          'acceptedByRoles', coalesce(p_actor->'roles', '["bendahara"]'::jsonb)
        ),
        'posted_via', 'finalize_dawis_collection'
      ),
      concat('DAWIS:', p_batch_id, ':', v_item->>'id'),
      nullif(trim(coalesce(p_actor->>'id', '')), ''), now()
    );

    v_transaction_ids := v_transaction_ids || jsonb_build_array(v_transaction_id);
    v_inserted_count := v_inserted_count + 1;
    v_total := v_total + (v_item->>'jumlah')::numeric;
  end loop;

  update public.funds f
  set saldo = coalesce(f.saldo, 0) + totals.amount,
      updated_at = now()
  from (
    select
      case when coalesce(item->>'itemType', 'iuran') = 'lain_lain' then 'LL' else item->>'dana' end as fund_id,
      sum((item->>'jumlah')::numeric) as amount
    from jsonb_array_elements(v_batch.items) item
    group by 1
  ) totals
  where f.tenant_id = p_tenant_id and f.id = totals.fund_id;

  update public.dawis_collections
  set status = 'accepted',
      accepted_at = v_accepted_at,
      accepted_by = v_receiver_label,
      transaction_ids = v_transaction_ids,
      items = (
        select jsonb_agg(item || jsonb_build_object('status', 'accepted'))
        from jsonb_array_elements(v_batch.items) item
      ),
      updated_at = v_accepted_at
  where tenant_id = p_tenant_id and id = p_batch_id;

  return jsonb_build_object(
    'success', true,
    'duplicate', false,
    'transaction_count', v_inserted_count,
    'transaction_ids', v_transaction_ids,
    'total', v_total
  );
end;
$$;

revoke all on function public.finalize_dawis_collection(text, text, date, text, jsonb) from public;
grant execute on function public.finalize_dawis_collection(text, text, date, text, jsonb) to anon, authenticated;

commit;

-- Sengaja belum dilakukan:
-- 1. Mengubah submit/reject batch Dawis.
-- 2. Mencabut direct write aplikasi lama.
-- 3. Mengubah transaksi atau saldo lama.
