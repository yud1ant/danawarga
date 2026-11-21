-- DANAWARGA generic financial transaction RPC - installation only.
-- STATUS: BELUM DIJALANKAN KE SUPABASE.
-- Tidak membuat tabel, tidak mengubah saldo lama, dan tidak mencabut direct write.

begin;

create or replace function public.post_financial_transaction(
  p_tenant_id text,
  p_idempotency_key text,
  p_transaction_date date,
  p_transaction_type text,
  p_direction text,
  p_fund_id text,
  p_amount numeric,
  p_description text default '',
  p_warga_id text default null,
  p_savings_type text default 'reguler',
  p_month text default null,
  p_proof text default '',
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
  v_balance_effect numeric;
  v_metadata jsonb;
begin
  if nullif(trim(p_tenant_id), '') is null or p_tenant_id in ('default', 'local') then
    raise exception 'Komunitas tidak valid';
  end if;
  if nullif(trim(p_idempotency_key), '') is null or length(p_idempotency_key) > 240 then
    raise exception 'Idempotency key tidak valid';
  end if;
  if nullif(trim(p_transaction_type), '') is null then
    raise exception 'Jenis transaksi wajib diisi';
  end if;
  if p_transaction_type in ('SALDO_AWAL', 'PENYESUAIAN_REKONSILIASI') then
    raise exception 'Gunakan RPC transaksi saldo khusus';
  end if;
  if p_direction not in ('MASUK', 'KELUAR') then
    raise exception 'Arah transaksi tidak valid';
  end if;
  if p_amount is null or p_amount <= 0 then
    raise exception 'Nominal harus lebih dari nol';
  end if;
  if p_transaction_date is null then
    raise exception 'Tanggal transaksi wajib diisi';
  end if;

  select * into v_existing
  from public.transaksi
  where tenant_id = p_tenant_id
    and idempotency_key = p_idempotency_key
  limit 1;

  if found then
    return jsonb_build_object('success', true, 'duplicate', true, 'transaction', to_jsonb(v_existing));
  end if;

  perform 1
  from public.funds
  where tenant_id = p_tenant_id and id = p_fund_id
  for update;

  if not found then
    raise exception 'Dompet dana tidak ditemukan';
  end if;

  -- Angsuran pokok dan pencairan pinjaman memindahkan nilai kas/piutang,
  -- sehingga tidak mengubah saldo kekayaan fund SP.
  v_balance_effect := case
    when p_transaction_type = 'ANGSURAN' then 0
    when p_transaction_type = 'PENGELUARAN'
      and lower(coalesce(p_description, '')) like '%pencairan pinjaman%' then 0
    when p_direction = 'KELUAR' then -p_amount
    else p_amount
  end;

  v_transaction_id := 'TX-' || replace(gen_random_uuid()::text, '-', '');
  v_metadata := coalesce(p_metadata, '{}'::jsonb) || jsonb_build_object(
    'actor', coalesce(p_actor, '{}'::jsonb),
    'posted_via', 'post_financial_transaction'
  );

  begin
    insert into public.transaksi (
      id, tenant_id, tanggal, jenis_txn, jenis, dana, jumlah, keterangan,
      warga_id, jenis_simpanan, bulan, bukti, metadata, idempotency_key,
      created_by, created_at
    ) values (
      v_transaction_id, p_tenant_id, p_transaction_date, p_transaction_type,
      p_direction, p_fund_id, p_amount, nullif(trim(p_description), ''),
      nullif(trim(coalesce(p_warga_id, '')), ''),
      coalesce(nullif(trim(p_savings_type), ''), 'reguler'),
      nullif(trim(coalesce(p_month, '')), ''), coalesce(p_proof, ''),
      v_metadata, p_idempotency_key,
      nullif(trim(coalesce(p_actor->>'id', '')), ''), now()
    )
    returning * into v_inserted;
  exception when unique_violation then
    select * into v_existing
    from public.transaksi
    where tenant_id = p_tenant_id and idempotency_key = p_idempotency_key
    limit 1;
    if found then
      return jsonb_build_object('success', true, 'duplicate', true, 'transaction', to_jsonb(v_existing));
    end if;
    raise;
  end;

  if v_balance_effect <> 0 then
    update public.funds
    set saldo = coalesce(saldo, 0) + v_balance_effect,
        updated_at = now()
    where tenant_id = p_tenant_id and id = p_fund_id;
  end if;

  return jsonb_build_object('success', true, 'duplicate', false, 'transaction', to_jsonb(v_inserted));
end;
$$;

revoke all on function public.post_financial_transaction(
  text, text, date, text, text, text, numeric, text, text, text, text, text, jsonb, jsonb
) from public;

grant execute on function public.post_financial_transaction(
  text, text, date, text, text, text, numeric, text, text, text, text, text, jsonb, jsonb
) to anon, authenticated;

commit;

-- Sengaja belum dilakukan:
-- 1. Mengalihkan seluruh jenis transaksi ke RPC.
-- 2. Mencabut direct write aplikasi lama.
-- 3. Mengubah atau menghitung ulang saldo yang sudah ada.
