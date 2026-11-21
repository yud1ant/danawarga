-- DANAWARGA mixed transfer approval RPC - installation only.
-- Supports iuran/arisan, savings, loan payments, admin fees, and donations.
-- One function call is one database transaction: every item commits or all items roll back.
-- Does not create tables, alter historical data, or revoke legacy direct writes.

begin;

create or replace function public.finalize_multi_payment_report(
  p_tenant_id text,
  p_report_id text,
  p_transaction_date date,
  p_actor jsonb default '{}'::jsonb
)
returns jsonb
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_report public.transfer_reports%rowtype;
  v_item jsonb;
  v_item_index bigint;
  v_type text;
  v_amount numeric;
  v_report_total numeric;
  v_fund_id text;
  v_warga_id text;
  v_months jsonb;
  v_month_value jsonb;
  v_month_index bigint;
  v_month text;
  v_month_count integer;
  v_month_amount numeric;
  v_description text;
  v_metadata jsonb;
  v_transaction_id text;
  v_transaction_ids jsonb := '[]'::jsonb;
  v_inserted_count integer := 0;
  v_existing_transactions integer := 0;
  v_existing_payments integer := 0;
  v_loan public.loans%rowtype;
  v_admin_fee numeric;
  v_payment_id text;
  v_payment_ids jsonb := '[]'::jsonb;
  v_proporsi jsonb;
  v_ratio_total numeric;
  v_allocation_count integer;
  v_allocation_index integer;
  v_allocated numeric;
  v_allocation_amount numeric;
  v_allocation record;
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

  select * into v_report
  from public.transfer_reports
  where tenant_id = p_tenant_id and id = p_report_id
  for update;

  if not found then
    raise exception 'Laporan transfer tidak ditemukan';
  end if;

  select count(*) into v_existing_transactions
  from public.transaksi t
  where t.tenant_id = p_tenant_id
    and (
      t.metadata->>'source_report_id' = p_report_id
      or t.keterangan like concat('%[TR:', p_report_id, ']%')
    );

  select count(*) into v_existing_payments
  from public.payments p
  where p.tenant_id = p_tenant_id
    and p.keterangan like concat('%[TR:', p_report_id, ']%');

  if upper(replace(trim(coalesce(v_report.status, '')), ' ', '_')) = 'DIPROSES'
    and (v_existing_transactions > 0 or v_existing_payments > 0) then
    return jsonb_build_object(
      'success', true,
      'duplicate', true,
      'transaction_count', v_existing_transactions,
      'payment_count', v_existing_payments
    );
  end if;
  if upper(replace(trim(coalesce(v_report.status, '')), ' ', '_')) <> 'MENUNGGU_KONFIRMASI' then
    raise exception 'Laporan transfer sudah diproses atau statusnya berubah';
  end if;
  if v_existing_transactions > 0 or v_existing_payments > 0 then
    raise exception 'Laporan memiliki transaksi parsial. Proses dihentikan untuk audit';
  end if;
  if v_report.items is null or jsonb_typeof(v_report.items) <> 'array'
    or jsonb_array_length(v_report.items) = 0 or jsonb_array_length(v_report.items) > 100 then
    raise exception 'Daftar item multi-payment tidak valid';
  end if;

  if exists (
    select 1 from jsonb_array_elements(v_report.items) item
    where coalesce(item->>'jenis', '') not in (
      'iuran', 'arisan', 'simpanan', 'tabungan_keluarga',
      'simpanan_goal', 'angsuran', 'biaya_admin', 'donasi'
    )
      or jsonb_typeof(item->'nominal') <> 'number'
      or case when jsonb_typeof(item->'nominal') = 'number'
        then (item->>'nominal')::numeric <= 0 else true end
  ) then
    raise exception 'Ada jenis atau nominal item multi-payment yang tidak valid';
  end if;

  select coalesce(sum((item->>'nominal')::numeric), 0) into v_report_total
  from jsonb_array_elements(v_report.items) item;
  if v_report_total <= 0
    or (v_report.total is not null and v_report.total::numeric <> v_report_total) then
    raise exception 'Total item tidak sama dengan total laporan transfer';
  end if;

  if exists (
    select 1 from jsonb_array_elements(v_report.items) item
    where item->>'jenis' in ('angsuran', 'biaya_admin')
      and nullif(trim(item->'meta'->>'loan_id'), '') is null
  ) then
    raise exception 'Ada referensi pinjaman yang tidak valid';
  end if;
  if exists (
    select 1 from jsonb_array_elements(v_report.items) item
    where item->>'jenis' = 'biaya_admin'
      and not exists (
        select 1 from jsonb_array_elements(v_report.items) principal
        where principal->>'jenis' = 'angsuran'
          and principal->'meta'->>'loan_id' = item->'meta'->>'loan_id'
      )
  ) then
    raise exception 'Biaya admin tidak memiliki pasangan angsuran';
  end if;
  if exists (
    select 1
    from jsonb_array_elements(v_report.items) item
    where item->>'jenis' in ('angsuran', 'biaya_admin')
    group by item->>'jenis', item->'meta'->>'loan_id'
    having count(*) > 1
  ) then
    raise exception 'Item pinjaman atau biaya admin duplikat dalam laporan';
  end if;

  -- Lock every tenant fund in a stable order. Approval is brief and this prevents
  -- balance races or deadlocks across mixed items that touch several funds.
  perform 1
  from public.funds f
  where f.tenant_id = p_tenant_id
  order by f.id
  for update;

  perform 1
  from public.loans l
  where l.tenant_id = p_tenant_id
    and l.id in (
      select item->'meta'->>'loan_id'
      from jsonb_array_elements(v_report.items) item
      where item->>'jenis' = 'angsuran'
    )
  order by l.id
  for update;

  for v_item, v_item_index in
    select value, ordinality from jsonb_array_elements(v_report.items) with ordinality
  loop
    v_type := v_item->>'jenis';
    v_amount := (v_item->>'nominal')::numeric;
    v_description := coalesce(nullif(trim(v_item->>'label'), ''), 'Pembayaran')
      || concat(' [TR:', p_report_id, ']');
    v_metadata := case when jsonb_typeof(v_item->'meta') = 'object'
      then v_item->'meta' else '{}'::jsonb end;

    if v_type = 'iuran' then
      v_fund_id := coalesce(nullif(v_item->'meta'->>'dana', ''), nullif(v_item->'meta'->>'fund_id', ''));
      v_warga_id := coalesce(nullif(v_item->'meta'->>'target_warga_id', ''), nullif(v_report.warga_id, ''));
      if v_fund_id is null or v_warga_id is null then
        raise exception 'Dompet atau warga pada item iuran tidak valid';
      end if;
      perform 1 from public.funds where tenant_id = p_tenant_id and id = v_fund_id;
      if not found then raise exception 'Dompet iuran % tidak ditemukan', v_fund_id; end if;

      v_months := case when jsonb_typeof(v_item->'meta'->'bulan') = 'array'
        then v_item->'meta'->'bulan' else '[]'::jsonb end;
      if jsonb_array_length(v_months) = 0 then v_months := '[null]'::jsonb; end if;
      if exists (
        select 1 from jsonb_array_elements(v_months) month_item
        where month_item <> 'null'::jsonb and (month_item #>> '{}') !~ '^\d{4}-\d{2}$'
      ) then
        raise exception 'Bulan iuran tidak valid';
      end if;
      v_month_count := jsonb_array_length(v_months);
      v_month_amount := v_amount / v_month_count;

      for v_month_value, v_month_index in
        select value, ordinality from jsonb_array_elements(v_months) with ordinality
      loop
        v_month := nullif(v_month_value #>> '{}', '');
        perform pg_advisory_xact_lock(hashtextextended(
          concat_ws('|', p_tenant_id, v_fund_id, v_warga_id, coalesce(v_month, '')), 0
        ));
        if v_month is not null and exists (
          select 1 from public.transaksi t
          where t.tenant_id = p_tenant_id and t.jenis_txn = 'IURAN'
            and t.dana = v_fund_id and t.warga_id = v_warga_id and t.bulan = v_month
        ) then
          raise exception 'Iuran warga/fund/bulan sudah pernah tercatat';
        end if;

        v_transaction_id := 'TX-' || replace(gen_random_uuid()::text, '-', '');
        insert into public.transaksi (
          id, tenant_id, tanggal, jenis_txn, jenis, dana, jumlah, keterangan,
          warga_id, jenis_simpanan, bulan, bukti, bukti_url, arisan_id, round_no,
          metadata, idempotency_key, created_by, created_at
        ) values (
          v_transaction_id, p_tenant_id, p_transaction_date, 'IURAN', 'MASUK',
          v_fund_id, v_month_amount, v_description, v_warga_id, 'reguler', v_month,
          coalesce(v_report.bukti, ''), coalesce(v_report.bukti_url, ''),
          nullif(v_item->'meta'->>'arisan_id', ''), nullif(v_item->'meta'->>'round_no', '')::integer,
          v_metadata || jsonb_build_object('source_report_id', p_report_id, 'actor', coalesce(p_actor, '{}'::jsonb), 'posted_via', 'finalize_multi_payment_report'),
          concat('MULTI:', p_report_id, ':', v_item_index, ':', v_month_index),
          nullif(trim(coalesce(p_actor->>'id', '')), ''), now()
        );
        v_transaction_ids := v_transaction_ids || jsonb_build_array(v_transaction_id);
        v_inserted_count := v_inserted_count + 1;
      end loop;

    elsif v_type = 'arisan' then
      v_fund_id := coalesce(
        nullif(v_item->'meta'->>'fund_id', ''),
        nullif(v_item->'meta'->>'dana', ''),
        case when nullif(v_item->'meta'->>'arisan_id', '') is not null
          then concat('FUND-', v_item->'meta'->>'arisan_id') end
      );
      v_warga_id := coalesce(nullif(v_item->'meta'->>'target_warga_id', ''), nullif(v_report.warga_id, ''));
      v_month := case when jsonb_typeof(v_item->'meta'->'bulan') = 'array'
        then v_item->'meta'->'bulan'->>0 else nullif(v_item->'meta'->>'bulan', '') end;
      if v_fund_id is null or v_warga_id is null or v_month !~ '^\d{4}-\d{2}$' then
        raise exception 'Data setoran arisan tidak valid';
      end if;
      perform 1 from public.funds where tenant_id = p_tenant_id and id = v_fund_id;
      if not found then raise exception 'Dompet arisan % tidak ditemukan', v_fund_id; end if;
      perform pg_advisory_xact_lock(hashtextextended(concat_ws('|', p_tenant_id, v_fund_id, v_warga_id, v_month), 0));
      if exists (
        select 1 from public.transaksi t where t.tenant_id = p_tenant_id
          and t.jenis_txn = 'IURAN' and t.dana = v_fund_id
          and t.warga_id = v_warga_id and t.bulan = v_month
      ) then raise exception 'Setoran arisan warga/fund/bulan sudah pernah tercatat'; end if;

      v_transaction_id := 'TX-' || replace(gen_random_uuid()::text, '-', '');
      insert into public.transaksi (
        id, tenant_id, tanggal, jenis_txn, jenis, dana, jumlah, keterangan,
        warga_id, jenis_simpanan, bulan, bukti, bukti_url, arisan_id, round_no,
        metadata, idempotency_key, created_by, created_at
      ) values (
        v_transaction_id, p_tenant_id, p_transaction_date, 'IURAN', 'MASUK',
        v_fund_id, v_amount, v_description, v_warga_id, 'reguler', v_month,
        coalesce(v_report.bukti, ''), coalesce(v_report.bukti_url, ''),
        nullif(v_item->'meta'->>'arisan_id', ''), nullif(v_item->'meta'->>'round_no', '')::integer,
        v_metadata || jsonb_build_object('source_report_id', p_report_id, 'actor', coalesce(p_actor, '{}'::jsonb), 'posted_via', 'finalize_multi_payment_report'),
        concat('MULTI:', p_report_id, ':', v_item_index),
        nullif(trim(coalesce(p_actor->>'id', '')), ''), now()
      );
      v_transaction_ids := v_transaction_ids || jsonb_build_array(v_transaction_id);
      v_inserted_count := v_inserted_count + 1;

    elsif v_type in ('simpanan', 'tabungan_keluarga', 'simpanan_goal') then
      v_fund_id := 'SP';
      v_warga_id := coalesce(nullif(v_item->'meta'->>'target_warga_id', ''), nullif(v_report.warga_id, ''));
      if v_warga_id is null then raise exception 'Warga pada item simpanan tidak valid'; end if;
      perform 1 from public.funds where tenant_id = p_tenant_id and id = v_fund_id;
      if not found then raise exception 'Dompet Simpan Pinjam tidak ditemukan'; end if;

      v_transaction_id := 'TX-' || replace(gen_random_uuid()::text, '-', '');
      insert into public.transaksi (
        id, tenant_id, tanggal, jenis_txn, jenis, dana, jumlah, keterangan,
        warga_id, jenis_simpanan, bulan, bukti, bukti_url, metadata,
        idempotency_key, created_by, created_at
      ) values (
        v_transaction_id, p_tenant_id, p_transaction_date, 'SIMPANAN', 'MASUK',
        v_fund_id, v_amount, v_description, v_warga_id,
        case when v_type = 'tabungan_keluarga' then 'keluarga'
          when v_type = 'simpanan_goal' then coalesce(nullif(v_item->'meta'->>'goal_id', ''), 'reguler')
          else 'reguler' end,
        null, coalesce(v_report.bukti, ''), coalesce(v_report.bukti_url, ''),
        v_metadata || jsonb_build_object('source_report_id', p_report_id, 'actor', coalesce(p_actor, '{}'::jsonb), 'posted_via', 'finalize_multi_payment_report'),
        concat('MULTI:', p_report_id, ':', v_item_index),
        nullif(trim(coalesce(p_actor->>'id', '')), ''), now()
      );
      v_transaction_ids := v_transaction_ids || jsonb_build_array(v_transaction_id);
      v_inserted_count := v_inserted_count + 1;

    elsif v_type = 'donasi' then
      v_fund_id := 'DONASI';
      v_warga_id := nullif(v_report.warga_id, '');
      if v_warga_id is null then raise exception 'Warga donatur tidak valid'; end if;
      perform 1 from public.funds where tenant_id = p_tenant_id and id = v_fund_id;
      if not found then raise exception 'Dompet Donasi tidak ditemukan'; end if;

      v_transaction_id := 'TX-' || replace(gen_random_uuid()::text, '-', '');
      insert into public.transaksi (
        id, tenant_id, tanggal, jenis_txn, jenis, dana, jumlah, keterangan,
        warga_id, jenis_simpanan, bulan, bukti, bukti_url, metadata,
        idempotency_key, created_by, created_at
      ) values (
        v_transaction_id, p_tenant_id, p_transaction_date, 'LAIN_LAIN', 'MASUK',
        v_fund_id, v_amount, concat('Donasi: ', v_description), v_warga_id,
        'reguler', null, coalesce(v_report.bukti, ''), coalesce(v_report.bukti_url, ''),
        v_metadata || jsonb_build_object(
          'kontribusi', jsonb_build_object('jenis', 'DONASI', 'metode', 'TRANSFER', 'status', 'TERVERIFIKASI', 'diverifikasi_pada', now()),
          'source_report_id', p_report_id, 'actor', coalesce(p_actor, '{}'::jsonb), 'posted_via', 'finalize_multi_payment_report'
        ),
        concat('MULTI:', p_report_id, ':', v_item_index),
        nullif(trim(coalesce(p_actor->>'id', '')), ''), now()
      );
      v_transaction_ids := v_transaction_ids || jsonb_build_array(v_transaction_id);
      v_inserted_count := v_inserted_count + 1;

    elsif v_type = 'angsuran' then
      select * into v_loan from public.loans
      where tenant_id = p_tenant_id and id = v_item->'meta'->>'loan_id';
      if not found then raise exception 'Pinjaman tidak ditemukan'; end if;
      if coalesce(v_loan.status, '') not in ('AKTIF', 'TERLAMBAT') or v_amount > coalesce(v_loan.sisa, 0) then
        raise exception 'Nominal atau status angsuran sudah berubah';
      end if;

      select coalesce(sum((fee->>'nominal')::numeric), 0) into v_admin_fee
      from jsonb_array_elements(v_report.items) fee
      where fee->>'jenis' = 'biaya_admin'
        and fee->'meta'->>'loan_id' = v_loan.id;
      if v_admin_fee > 0 and coalesce(v_loan.admin_fee_lunas, false) then
        raise exception 'Biaya admin pinjaman sudah pernah dilunasi';
      end if;

      v_proporsi := case when jsonb_typeof(v_loan.proporsi) = 'object'
        then v_loan.proporsi else '{}'::jsonb end;
      select coalesce(sum((value #>> '{}')::numeric), 0), count(*)
      into v_ratio_total, v_allocation_count
      from jsonb_each(v_proporsi)
      where jsonb_typeof(value) = 'number' and (value #>> '{}')::numeric > 0;

      if v_ratio_total <= 0 or v_allocation_count = 0 then
        v_ratio_total := 1;
        v_allocation_count := 1;
        v_proporsi := jsonb_build_object('SP', 1);
      end if;
      v_allocation_index := 0;
      v_allocated := 0;
      for v_allocation in
        select key as fund_id, (value #>> '{}')::numeric as ratio
        from jsonb_each(v_proporsi)
        where jsonb_typeof(value) = 'number' and (value #>> '{}')::numeric > 0
        order by key
      loop
        v_allocation_index := v_allocation_index + 1;
        v_allocation_amount := case when v_allocation_index = v_allocation_count
          then v_amount - v_allocated
          else round(v_amount * (v_allocation.ratio / v_ratio_total)) end;
        v_allocated := v_allocated + v_allocation_amount;
        if v_allocation_amount <= 0 then continue; end if;
        perform 1 from public.funds where tenant_id = p_tenant_id and id = v_allocation.fund_id;
        if not found then raise exception 'Dompet sumber pinjaman % tidak ditemukan', v_allocation.fund_id; end if;

        v_transaction_id := 'TX-' || replace(gen_random_uuid()::text, '-', '');
        insert into public.transaksi (
          id, tenant_id, tanggal, jenis_txn, jenis, dana, jumlah, keterangan,
          warga_id, jenis_simpanan, bulan, bukti, bukti_url, loan_id, metadata,
          idempotency_key, created_by, created_at
        ) values (
          v_transaction_id, p_tenant_id, p_transaction_date, 'ANGSURAN', 'MASUK',
          v_allocation.fund_id, v_allocation_amount, v_description, v_loan.warga_id,
          'reguler', null, coalesce(v_report.bukti, ''), coalesce(v_report.bukti_url, ''),
          v_loan.id, jsonb_build_object(
            'payment', jsonb_build_object('loan_id', v_loan.id, 'metode', 'transfer'),
            'source_report_id', p_report_id, 'actor', coalesce(p_actor, '{}'::jsonb), 'posted_via', 'finalize_multi_payment_report'
          ), concat('MULTI:', p_report_id, ':', v_item_index, ':', v_allocation_index),
          nullif(trim(coalesce(p_actor->>'id', '')), ''), now()
        );
        v_transaction_ids := v_transaction_ids || jsonb_build_array(v_transaction_id);
        v_inserted_count := v_inserted_count + 1;
      end loop;

      v_payment_id := 'PAY-' || md5(concat_ws('|', p_tenant_id, p_report_id, v_loan.id));
      insert into public.payments (
        id, tenant_id, loan_id, warga_id, jumlah, tanggal, metode, bukti_url, keterangan, created_at
      ) values (
        v_payment_id, p_tenant_id, v_loan.id, v_loan.warga_id, v_amount,
        p_transaction_date, 'transfer', coalesce(nullif(v_report.bukti_url, ''), v_report.bukti, ''),
        concat('Pembayaran pinjaman [TR:', p_report_id, ']'), now()
      );
      v_payment_ids := v_payment_ids || jsonb_build_array(v_payment_id);

      update public.loans
      set sisa = greatest(0, coalesce(sisa, 0) - v_amount),
          status = case when coalesce(sisa, 0) - v_amount <= 0 then 'LUNAS' else status end,
          admin_fee_lunas = case when v_admin_fee > 0 then true else admin_fee_lunas end,
          updated_at = now()
      where tenant_id = p_tenant_id and id = v_loan.id;

    elsif v_type = 'biaya_admin' then
      v_fund_id := 'JASA_ADMIN';
      perform 1 from public.funds where tenant_id = p_tenant_id and id = v_fund_id;
      if not found then raise exception 'Dompet Jasa Admin tidak ditemukan'; end if;
      v_transaction_id := 'TX-' || replace(gen_random_uuid()::text, '-', '');
      insert into public.transaksi (
        id, tenant_id, tanggal, jenis_txn, jenis, dana, jumlah, keterangan,
        warga_id, jenis_simpanan, bulan, bukti, bukti_url, loan_id, metadata,
        idempotency_key, created_by, created_at
      ) values (
        v_transaction_id, p_tenant_id, p_transaction_date, 'LAIN_LAIN', 'MASUK',
        v_fund_id, v_amount, v_description, nullif(v_report.warga_id, ''),
        'reguler', null, coalesce(v_report.bukti, ''), coalesce(v_report.bukti_url, ''),
        v_item->'meta'->>'loan_id', jsonb_build_object(
          'payment', jsonb_build_object('loan_id', v_item->'meta'->>'loan_id', 'metode', 'transfer'),
          'source_report_id', p_report_id, 'actor', coalesce(p_actor, '{}'::jsonb), 'posted_via', 'finalize_multi_payment_report'
        ), concat('MULTI:', p_report_id, ':', v_item_index),
        nullif(trim(coalesce(p_actor->>'id', '')), ''), now()
      );
      v_transaction_ids := v_transaction_ids || jsonb_build_array(v_transaction_id);
      v_inserted_count := v_inserted_count + 1;
    end if;
  end loop;

  -- Loan principal transactions do not change book balance; they convert receivable to cash.
  update public.funds f
  set saldo = coalesce(f.saldo, 0) + totals.amount,
      updated_at = now()
  from (
    select t.dana as fund_id, sum(t.jumlah) as amount
    from public.transaksi t
    where t.tenant_id = p_tenant_id
      and t.metadata->>'source_report_id' = p_report_id
      and t.jenis = 'MASUK'
      and t.jenis_txn <> 'ANGSURAN'
    group by t.dana
  ) totals
  where f.tenant_id = p_tenant_id and f.id = totals.fund_id;

  update public.transfer_reports
  set status = 'DIPROSES', diproses_at = now(), read = false
  where tenant_id = p_tenant_id and id = p_report_id;

  return jsonb_build_object(
    'success', true,
    'duplicate', false,
    'transaction_count', v_inserted_count,
    'transaction_ids', v_transaction_ids,
    'payment_ids', v_payment_ids,
    'total', v_report_total
  );
end;
$$;

revoke all on function public.finalize_multi_payment_report(text, text, date, jsonb) from public;
grant execute on function public.finalize_multi_payment_report(text, text, date, jsonb) to anon, authenticated;

commit;

-- Deliberately unchanged:
-- 1. Pure iuran reports still use finalize_iuran_transfer_report.
-- 2. Rejection and submission flows remain unchanged.
-- 3. Legacy clients retain their current write permissions.
