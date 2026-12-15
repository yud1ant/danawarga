-- DANAWARGA financial balance RPC - installation only.
-- STATUS: BELUM DIJALANKAN KE SUPABASE PRODUKSI.
-- This migration installs the atomic posting path for SALDO_AWAL and
-- PENYESUAIAN_REKONSILIASI. It does not change existing balances or revoke
-- legacy direct-write permissions.

begin;

alter table public.transaksi
  add column if not exists idempotency_key text;

create unique index if not exists transaksi_tenant_idempotency_uidx
  on public.transaksi (tenant_id, idempotency_key)
  where idempotency_key is not null;

create or replace function public.post_balance_transaction(
  p_tenant_id text,
  p_idempotency_key text,
  p_transaction_date date,
  p_transaction_type text,
  p_direction text,
  p_fund_id text,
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
  v_existing public.transaksi%rowtype;
  v_inserted public.transaksi%rowtype;
  v_transaction_id text;
  v_signed_amount numeric;
  v_current_balance numeric;
  v_metadata jsonb;
begin
  if nullif(trim(p_tenant_id), '') is null or p_tenant_id in ('default', 'local') then
    raise exception 'Komunitas tidak valid';
  end if;
  if nullif(trim(p_idempotency_key), '') is null or length(p_idempotency_key) > 240 then
    raise exception 'Idempotency key tidak valid';
  end if;
  if p_transaction_type not in ('SALDO_AWAL', 'PENYESUAIAN_REKONSILIASI') then
    raise exception 'Jenis transaksi saldo tidak valid';
  end if;
  if p_direction not in ('MASUK', 'KELUAR') then
    raise exception 'Arah transaksi tidak valid';
  end if;
  if p_transaction_type = 'SALDO_AWAL' and p_direction <> 'MASUK' then
    raise exception 'Saldo awal hanya boleh berupa dana masuk';
  end if;
  if p_amount is null or p_amount <= 0 then
    raise exception 'Nominal harus lebih dari nol';
  end if;
  if p_transaction_date is null then
    raise exception 'Tanggal transaksi wajib diisi';
  end if;
  if p_transaction_type = 'PENYESUAIAN_REKONSILIASI' and length(trim(coalesce(p_description, ''))) < 5 then
    raise exception 'Alasan penyesuaian wajib diisi';
  end if;

  select * into v_existing
  from public.transaksi
  where tenant_id = p_tenant_id
    and idempotency_key = p_idempotency_key
  limit 1;

  if found then
    return jsonb_build_object(
      'success', true,
      'duplicate', true,
      'transaction', to_jsonb(v_existing)
    );
  end if;

  select coalesce(saldo, 0) into v_current_balance
  from public.funds
  where tenant_id = p_tenant_id and id = p_fund_id
  for update;

  if not found then
    raise exception 'Dompet dana tidak ditemukan';
  end if;
  if p_direction = 'KELUAR' and p_amount > v_current_balance then
    raise exception 'Dana keluar tidak boleh melebihi saldo dompet saat ini';
  end if;

  if p_transaction_type = 'SALDO_AWAL' and exists (
    select 1
    from public.transaksi
    where tenant_id = p_tenant_id
      and dana = p_fund_id
      and jenis_txn = 'SALDO_AWAL'
  ) then
    raise exception 'Dompet sudah memiliki transaksi saldo awal';
  end if;

  v_transaction_id := 'TX-' || replace(gen_random_uuid()::text, '-', '');
  v_signed_amount := case when p_direction = 'KELUAR' then -p_amount else p_amount end;
  v_metadata := coalesce(p_metadata, '{}'::jsonb) || jsonb_build_object(
    'balance_transaction', true,
    'actor', coalesce(p_actor, '{}'::jsonb),
    'posted_via', 'post_balance_transaction'
  );

  begin
    insert into public.transaksi (
      id,
      tenant_id,
      tanggal,
      jenis_txn,
      jenis,
      dana,
      jumlah,
      keterangan,
      metode,
      metadata,
      idempotency_key,
      created_at
    ) values (
      v_transaction_id,
      p_tenant_id,
      p_transaction_date,
      p_transaction_type,
      p_direction,
      p_fund_id,
      p_amount,
      nullif(trim(p_description), ''),
      'admin',
      v_metadata,
      p_idempotency_key,
      now()
    )
    returning * into v_inserted;
  exception when unique_violation then
    select * into v_existing
    from public.transaksi
    where tenant_id = p_tenant_id
      and idempotency_key = p_idempotency_key
    limit 1;

    if found then
      return jsonb_build_object(
        'success', true,
        'duplicate', true,
        'transaction', to_jsonb(v_existing)
      );
    end if;
    raise;
  end;

  update public.funds
  set saldo = coalesce(saldo, 0) + v_signed_amount,
      updated_at = now()
  where tenant_id = p_tenant_id and id = p_fund_id;

  return jsonb_build_object(
    'success', true,
    'duplicate', false,
    'transaction', to_jsonb(v_inserted)
  );
end;
$$;

revoke all on function public.post_balance_transaction(
  text, text, date, text, text, text, numeric, text, jsonb, jsonb
) from public;

grant execute on function public.post_balance_transaction(
  text, text, date, text, text, text, numeric, text, jsonb, jsonb
) to anon, authenticated;

commit;

-- Deliberately omitted from this installation migration:
-- 1. Revoking legacy direct writes to transaksi/funds.
-- 2. Rebuilding funds.saldo from the ledger.
-- 3. Creating reconciliation transactions for existing differences.
