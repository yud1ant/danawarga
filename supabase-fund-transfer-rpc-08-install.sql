-- DANAWARGA atomic transfer between funds - installation only.
-- STATUS: BELUM DIJALANKAN KE SUPABASE PRODUKSI.
-- Installs one RPC that posts a linked OUT/IN ledger pair and updates both
-- fund balances in one database transaction. Existing balances are untouched.

begin;

alter table public.transaksi
  add column if not exists metadata jsonb default '{}'::jsonb,
  add column if not exists idempotency_key text;

create unique index if not exists transaksi_tenant_idempotency_uidx
  on public.transaksi (tenant_id, idempotency_key)
  where idempotency_key is not null;

create or replace function public.post_fund_transfer(
  p_tenant_id text,
  p_idempotency_key text,
  p_transaction_date date,
  p_source_fund_id text,
  p_target_fund_id text,
  p_amount numeric,
  p_description text default '',
  p_actor jsonb default '{}'::jsonb,
  p_metadata jsonb default '{}'::jsonb
)
returns jsonb
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_source public.funds%rowtype;
  v_target public.funds%rowtype;
  v_existing_out public.transaksi%rowtype;
  v_existing_in public.transaksi%rowtype;
  v_out public.transaksi%rowtype;
  v_in public.transaksi%rowtype;
  v_transfer_id text;
  v_source_receivable numeric := 0;
  v_source_effective_cash numeric := 0;
  v_out_key text;
  v_in_key text;
  v_base_metadata jsonb;
begin
  if nullif(trim(p_tenant_id), '') is null or p_tenant_id in ('default', 'local') then
    raise exception 'Komunitas tidak valid';
  end if;
  if nullif(trim(p_idempotency_key), '') is null or length(p_idempotency_key) > 220 then
    raise exception 'Idempotency key transfer tidak valid';
  end if;
  if nullif(trim(p_source_fund_id), '') is null or nullif(trim(p_target_fund_id), '') is null then
    raise exception 'Dompet asal dan tujuan wajib dipilih';
  end if;
  if p_source_fund_id = p_target_fund_id then
    raise exception 'Dompet asal dan tujuan harus berbeda';
  end if;
  if p_amount is null or p_amount <= 0 then
    raise exception 'Nominal transfer harus lebih dari nol';
  end if;
  if p_transaction_date is null then
    raise exception 'Tanggal transfer wajib diisi';
  end if;
  if length(trim(coalesce(p_description, ''))) < 5 then
    raise exception 'Alasan transfer wajib diisi minimal 5 karakter';
  end if;

  v_out_key := p_idempotency_key || ':OUT';
  v_in_key := p_idempotency_key || ':IN';

  select * into v_existing_out
  from public.transaksi
  where tenant_id = p_tenant_id and idempotency_key = v_out_key
  limit 1;

  if found then
    select * into v_existing_in
    from public.transaksi
    where tenant_id = p_tenant_id and idempotency_key = v_in_key
    limit 1;

    select * into v_source
    from public.funds
    where tenant_id = p_tenant_id and id = p_source_fund_id;

    select * into v_target
    from public.funds
    where tenant_id = p_tenant_id and id = p_target_fund_id;

    return jsonb_build_object(
      'success', true,
      'duplicate', true,
      'transfer_id', v_existing_out.metadata #>> '{fund_transfer,id}',
      'transactions', jsonb_build_array(to_jsonb(v_existing_out), to_jsonb(v_existing_in)),
      'balances', jsonb_build_object(
        p_source_fund_id, coalesce(v_source.saldo, 0),
        p_target_fund_id, coalesce(v_target.saldo, 0)
      )
    );
  end if;

  -- Lock both rows in deterministic order to keep concurrent transfers safe.
  perform 1
  from public.funds
  where tenant_id = p_tenant_id
    and id in (p_source_fund_id, p_target_fund_id)
  order by id
  for update;

  select * into v_source
  from public.funds
  where tenant_id = p_tenant_id and id = p_source_fund_id;

  select * into v_target
  from public.funds
  where tenant_id = p_tenant_id and id = p_target_fund_id;

  if v_source.id is null then
    raise exception 'Dompet asal tidak ditemukan';
  end if;
  if v_target.id is null then
    raise exception 'Dompet tujuan tidak ditemukan';
  end if;

  -- Match the dashboard definition: Kas Efektif = Saldo Buku - Piutang.
  with active_loan_ratios as (
    select
      l.sisa,
      l.proporsi,
      case
        when jsonb_typeof(l.proporsi) = 'object' then (
          select coalesce(sum(
            case when value ~ '^[0-9]+([.][0-9]+)?$' then value::numeric else 0 end
          ), 0)
          from jsonb_each_text(l.proporsi)
        )
        else 0
      end as ratio_total
    from public.loans l
    where l.tenant_id = p_tenant_id
      and l.status in ('AKTIF', 'TERLAMBAT', 'DISETUJUI')
      and coalesce(l.sisa, 0) > 0
  )
  select coalesce(sum(
    case
      when ratio_total > 0 then
        coalesce(sisa, 0)
        * case
            when coalesce(proporsi ->> p_source_fund_id, '') ~ '^[0-9]+([.][0-9]+)?$'
              then (proporsi ->> p_source_fund_id)::numeric
            else 0
          end
        / ratio_total
      when p_source_fund_id = 'SP' then coalesce(sisa, 0)
      else 0
    end
  ), 0)
  into v_source_receivable
  from active_loan_ratios;

  v_source_effective_cash := greatest(0, coalesce(v_source.saldo, 0) - v_source_receivable);
  if p_amount > v_source_effective_cash then
    raise exception 'Nominal transfer melebihi kas efektif dompet asal. Tersedia: %', v_source_effective_cash;
  end if;

  v_transfer_id := 'FT-' || replace(gen_random_uuid()::text, '-', '');
  v_base_metadata := coalesce(p_metadata, '{}'::jsonb) || jsonb_build_object(
    'internal_transfer', true,
    'actor', coalesce(p_actor, '{}'::jsonb),
    'posted_via', 'post_fund_transfer'
  );

  begin
    insert into public.transaksi (
      id, tenant_id, tanggal, jenis_txn, jenis, dana, jumlah, keterangan,
      metode, metadata, idempotency_key, created_at
    ) values (
      'TX-' || replace(gen_random_uuid()::text, '-', ''),
      p_tenant_id,
      p_transaction_date,
      'TRANSFER_ANTAR_DANA',
      'KELUAR',
      p_source_fund_id,
      p_amount,
      'Transfer dana ke ' || v_target.nama || ': ' || trim(p_description),
      'admin',
      v_base_metadata || jsonb_build_object('fund_transfer', jsonb_build_object(
        'id', v_transfer_id,
        'direction', 'OUT',
        'source_fund_id', p_source_fund_id,
        'source_fund_name', v_source.nama,
        'target_fund_id', p_target_fund_id,
        'target_fund_name', v_target.nama,
        'counterpart_fund_id', p_target_fund_id,
        'counterpart_fund_name', v_target.nama
      )),
      v_out_key,
      now()
    ) returning * into v_out;

    insert into public.transaksi (
      id, tenant_id, tanggal, jenis_txn, jenis, dana, jumlah, keterangan,
      metode, metadata, idempotency_key, created_at
    ) values (
      'TX-' || replace(gen_random_uuid()::text, '-', ''),
      p_tenant_id,
      p_transaction_date,
      'TRANSFER_ANTAR_DANA',
      'MASUK',
      p_target_fund_id,
      p_amount,
      'Transfer dana dari ' || v_source.nama || ': ' || trim(p_description),
      'admin',
      v_base_metadata || jsonb_build_object('fund_transfer', jsonb_build_object(
        'id', v_transfer_id,
        'direction', 'IN',
        'source_fund_id', p_source_fund_id,
        'source_fund_name', v_source.nama,
        'target_fund_id', p_target_fund_id,
        'target_fund_name', v_target.nama,
        'counterpart_fund_id', p_source_fund_id,
        'counterpart_fund_name', v_source.nama
      )),
      v_in_key,
      now()
    ) returning * into v_in;
  exception when unique_violation then
    select * into v_existing_out
    from public.transaksi
    where tenant_id = p_tenant_id and idempotency_key = v_out_key
    limit 1;

    select * into v_existing_in
    from public.transaksi
    where tenant_id = p_tenant_id and idempotency_key = v_in_key
    limit 1;

    if v_existing_out.id is not null and v_existing_in.id is not null then
      return jsonb_build_object(
        'success', true,
        'duplicate', true,
        'transfer_id', v_existing_out.metadata #>> '{fund_transfer,id}',
        'transactions', jsonb_build_array(to_jsonb(v_existing_out), to_jsonb(v_existing_in)),
        'balances', jsonb_build_object(
          p_source_fund_id, coalesce(v_source.saldo, 0),
          p_target_fund_id, coalesce(v_target.saldo, 0)
        )
      );
    end if;
    raise;
  end;

  update public.funds
  set saldo = coalesce(saldo, 0) - p_amount,
      updated_at = now()
  where tenant_id = p_tenant_id and id = p_source_fund_id;

  update public.funds
  set saldo = coalesce(saldo, 0) + p_amount,
      updated_at = now()
  where tenant_id = p_tenant_id and id = p_target_fund_id;

  return jsonb_build_object(
    'success', true,
    'duplicate', false,
    'transfer_id', v_transfer_id,
    'transactions', jsonb_build_array(to_jsonb(v_out), to_jsonb(v_in)),
    'balances', jsonb_build_object(
      p_source_fund_id, coalesce(v_source.saldo, 0) - p_amount,
      p_target_fund_id, coalesce(v_target.saldo, 0) + p_amount
    ),
    'source_effective_cash_before', v_source_effective_cash,
    'source_effective_cash_after', v_source_effective_cash - p_amount
  );
end;
$$;

revoke all on function public.post_fund_transfer(
  text, text, date, text, text, numeric, text, jsonb, jsonb
) from public;

grant execute on function public.post_fund_transfer(
  text, text, date, text, text, numeric, text, jsonb, jsonb
) to anon, authenticated;

commit;

-- Deliberately omitted:
-- 1. Any transfer of existing balances.
-- 2. Any update to historical transactions.
-- 3. Any new table or direct-write permission change.
