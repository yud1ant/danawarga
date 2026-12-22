-- DANAWARGA SQL 34 — Bunga pinjaman flat (21 Des 2026).
-- STATUS: BELUM DIJALANKAN. Dijalankan bos sendiri di Supabase SQL Editor (sekali, seluruh isi file).
--
-- Isi:
--   1. Kolom setelan: settings.bunga_aktif, settings.bunga_persen (kosong = bunga mati).
--   2. Kolom pinjaman: loans.bunga_persen, bunga_per_bulan, bunga_total, bunga_terbayar
--      (kosong = pinjaman tanpa bunga; semua pinjaman lama tetap kosong).
--   3. Trigger pengaman loans: angka bunga terkunci setelah cair, bunga terbayar tidak bisa turun,
--      dan pinjaman berbunga tidak bisa LUNAS sebelum bunganya lunas.
--   4. finalize_multi_payment_report (SQL 09) dan post_admin_multi_payment (SQL 17) menerima item
--      'bunga' (masuk dompet BUNGA). Selain item bunga, isi fungsi SAMA PERSIS dengan versi live
--      (sudah dicek: hash isi fungsi live = file SQL 09 & 17 di repo).
--
-- TIDAK mengubah saldo, transaksi, pinjaman, atau pembayaran yang sudah ada. Tidak membuat dompet.
-- Pinjaman tanpa bunga melewati alur yang sama persis dengan sebelumnya. Aman diulang.

begin;
set local lock_timeout = '5s';

alter table public.settings add column if not exists bunga_aktif boolean;
alter table public.settings add column if not exists bunga_persen numeric;
alter table public.loans add column if not exists bunga_persen numeric;
alter table public.loans add column if not exists bunga_per_bulan numeric;
alter table public.loans add column if not exists bunga_total numeric;
alter table public.loans add column if not exists bunga_terbayar numeric;

create or replace function danawarga_private.guard_loan_bunga()
returns trigger
language plpgsql
set search_path = pg_catalog, public
as $$
begin
  if coalesce(current_setting('danawarga.koreksi_status', true), '') = 'on' then
    return new;
  end if;
  -- Setelah cair: angka bunga yang disepakati tetap, bunga terbayar hanya boleh naik.
  if old.status in ('AKTIF', 'TERLAMBAT', 'LUNAS') then
    new.bunga_persen := old.bunga_persen;
    new.bunga_per_bulan := old.bunga_per_bulan;
    new.bunga_total := old.bunga_total;
    if new.bunga_terbayar is null or new.bunga_terbayar < coalesce(old.bunga_terbayar, 0) then
      new.bunga_terbayar := old.bunga_terbayar;
    end if;
  end if;
  if coalesce(new.bunga_terbayar, 0) > coalesce(new.bunga_total, 0) and coalesce(new.bunga_terbayar, 0) > 0 then
    raise exception 'Bunga terbayar melebihi total bunga pinjaman. Muat ulang data.';
  end if;
  if new.status = 'LUNAS' and old.status is distinct from 'LUNAS'
    and coalesce(new.bunga_total, 0) > coalesce(new.bunga_terbayar, 0) then
    raise exception 'Pinjaman belum bisa lunas: sisa bunga % belum dibayar.',
      coalesce(new.bunga_total, 0) - coalesce(new.bunga_terbayar, 0);
  end if;
  return new;
end;
$$;

drop trigger if exists zz_guard_loan_bunga on public.loans;
create trigger zz_guard_loan_bunga
before update on public.loans
for each row execute function danawarga_private.guard_loan_bunga();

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
  v_bunga numeric;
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
      'simpanan_goal', 'angsuran', 'biaya_admin', 'bunga', 'donasi'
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
    where item->>'jenis' in ('angsuran', 'biaya_admin', 'bunga')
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
    where item->>'jenis' in ('angsuran', 'biaya_admin', 'bunga')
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
      where item->>'jenis' in ('angsuran', 'bunga')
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

      -- SQL 34: bunga flat yang dibayar bersama angsuran ini.
      select coalesce(sum((b->>'nominal')::numeric), 0) into v_bunga
      from jsonb_array_elements(v_report.items) b
      where b->>'jenis' = 'bunga' and b->'meta'->>'loan_id' = v_loan.id;
      if v_bunga > greatest(0, coalesce(v_loan.bunga_total, 0) - coalesce(v_loan.bunga_terbayar, 0)) then
        raise exception 'Bunga melebihi sisa bunga pinjaman. Muat ulang data.';
      end if;
      if coalesce(v_loan.sisa, 0) - v_amount <= 0
        and coalesce(v_loan.bunga_terbayar, 0) + v_bunga < coalesce(v_loan.bunga_total, 0) then
        raise exception 'Pelunasan wajib termasuk sisa bunga. Muat ulang aplikasi lalu ulangi.';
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
          bunga_terbayar = case when v_bunga > 0 then coalesce(bunga_terbayar, 0) + v_bunga else bunga_terbayar end,
          updated_at = now()
      where tenant_id = p_tenant_id and id = v_loan.id;

    elsif v_type = 'bunga' then
      -- SQL 34: pendapatan bunga pinjaman ke dompet BUNGA.
      v_fund_id := 'BUNGA';
      perform 1 from public.funds where tenant_id = p_tenant_id and id = v_fund_id;
      if not found then raise exception 'Dompet Pendapatan Bunga tidak ditemukan'; end if;
      select * into v_loan from public.loans
      where tenant_id = p_tenant_id and id = v_item->'meta'->>'loan_id';
      if not found then raise exception 'Pinjaman tidak ditemukan'; end if;
      -- Bunga tanpa angsuran di laporan yang sama: catat bunga terbayar di sini.
      if not exists (
        select 1 from jsonb_array_elements(v_report.items) principal
        where principal->>'jenis' = 'angsuran' and principal->'meta'->>'loan_id' = v_loan.id
      ) then
        if coalesce(v_loan.status, '') not in ('AKTIF', 'TERLAMBAT')
          or v_amount > greatest(0, coalesce(v_loan.bunga_total, 0) - coalesce(v_loan.bunga_terbayar, 0)) then
          raise exception 'Bunga melebihi sisa bunga pinjaman. Muat ulang data.';
        end if;
        update public.loans
        set bunga_terbayar = coalesce(bunga_terbayar, 0) + v_amount, updated_at = now()
        where tenant_id = p_tenant_id and id = v_loan.id;
      end if;
      v_transaction_id := 'TX-' || replace(gen_random_uuid()::text, '-', '');
      insert into public.transaksi (
        id, tenant_id, tanggal, jenis_txn, jenis, dana, jumlah, keterangan,
        warga_id, jenis_simpanan, bulan, bukti, bukti_url, loan_id, metadata,
        idempotency_key, created_by, created_at
      ) values (
        v_transaction_id, p_tenant_id, p_transaction_date, 'LAIN_LAIN', 'MASUK',
        v_fund_id, v_amount, v_description, nullif(v_report.warga_id, ''),
        'reguler', null, coalesce(v_report.bukti, ''), coalesce(v_report.bukti_url, ''),
        v_loan.id, jsonb_build_object(
          'payment', jsonb_build_object('loan_id', v_loan.id, 'metode', 'transfer'),
          'source_report_id', p_report_id, 'actor', coalesce(p_actor, '{}'::jsonb), 'posted_via', 'finalize_multi_payment_report'
        ), concat('MULTI:', p_report_id, ':', v_item_index),
        nullif(trim(coalesce(p_actor->>'id', '')), ''), now()
      );
      v_transaction_ids := v_transaction_ids || jsonb_build_array(v_transaction_id);
      v_inserted_count := v_inserted_count + 1;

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

revoke all on function public.finalize_multi_payment_report(text, text, date, jsonb) from public;
grant execute on function public.finalize_multi_payment_report(text, text, date, jsonb) to anon, authenticated;

create or replace function public.post_admin_multi_payment(
  p_tenant_id text,
  p_batch_id text,
  p_warga_id text,
  p_transaction_date date,
  p_method text,
  p_items jsonb,
  p_proof text default '',
  p_actor jsonb default '{}'::jsonb
)
returns jsonb
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_marker text;
  v_method text;
  v_method_label text;
  v_item jsonb;
  v_item_index bigint;
  v_type text;
  v_amount numeric;
  v_total numeric;
  v_fund_id text;
  v_warga_id text;
  v_months jsonb;
  v_month_value jsonb;
  v_month_index bigint;
  v_month text;
  v_month_count integer;
  v_month_amount numeric;
  v_label text;
  v_description text;
  v_base_meta jsonb;
  v_transaction_id text;
  v_transaction_ids jsonb := '[]'::jsonb;
  v_inserted_count integer := 0;
  v_existing integer := 0;
  v_loan public.loans%rowtype;
  v_arisan public.arisan%rowtype;
  v_arisan_id text;
  v_arisan_slots integer;
  v_arisan_start text;
  v_arisan_meta jsonb;
  v_admin_fee numeric;
  v_bunga numeric;
  v_payment_id text;
  v_payment_ids jsonb := '[]'::jsonb;
  v_proporsi jsonb;
  v_ratio_total numeric;
  v_allocation_count integer;
  v_allocation_index integer;
  v_allocated numeric;
  v_allocation_amount numeric;
  v_allocation record;
  v_month_names text[] := array['Jan','Feb','Mar','Apr','Mei','Jun','Jul','Ags','Sep','Okt','Nov','Des'];
begin
  -- ── Validasi dasar ──
  if nullif(trim(p_tenant_id), '') is null or p_tenant_id in ('default', 'local') then
    raise exception 'Komunitas tidak valid';
  end if;
  if nullif(trim(p_batch_id), '') is null or length(p_batch_id) > 120 then
    raise exception 'ID setoran tidak valid';
  end if;
  if nullif(trim(p_warga_id), '') is null then
    raise exception 'Warga wajib dipilih';
  end if;
  if p_transaction_date is null then
    raise exception 'Tanggal transaksi wajib diisi';
  end if;
  v_method := lower(coalesce(nullif(trim(p_method), ''), 'cash'));
  if v_method not in ('cash', 'transfer') then
    raise exception 'Metode pembayaran tidak valid';
  end if;
  v_method_label := case when v_method = 'transfer' then 'Transfer' else 'Cash' end;
  v_marker := concat('[AMP:', p_batch_id, ']');

  -- ── Anti dobel: setoran yang sama (tombol ketekan 2x / kirim ulang) ──
  perform pg_advisory_xact_lock(hashtextextended(concat_ws('|', 'AMP', p_tenant_id, p_batch_id), 0));
  select count(*) into v_existing
  from public.transaksi t
  where t.tenant_id = p_tenant_id
    and t.metadata->>'source_admin_batch' = p_batch_id;
  if v_existing = 0 then
    select count(*) into v_existing
    from public.payments p
    where p.tenant_id = p_tenant_id
      and p.keterangan like concat('%', v_marker, '%');
  end if;
  if v_existing > 0 then
    return jsonb_build_object('success', true, 'duplicate', true, 'transaction_count', v_existing);
  end if;

  perform 1 from public.warga w where w.tenant_id = p_tenant_id and w.id = p_warga_id;
  if not found then raise exception 'Warga tidak ditemukan di komunitas ini'; end if;

  -- ── Validasi item ──
  if p_items is null or jsonb_typeof(p_items) <> 'array'
    or jsonb_array_length(p_items) = 0 or jsonb_array_length(p_items) > 100 then
    raise exception 'Daftar item setoran tidak valid';
  end if;
  if exists (
    select 1 from jsonb_array_elements(p_items) item
    where coalesce(item->>'jenis', '') not in (
      'iuran', 'simpanan', 'tabungan_keluarga', 'simpanan_goal',
      'angsuran', 'biaya_admin', 'bunga', 'lain_lain'
    )
      or jsonb_typeof(item->'nominal') <> 'number'
      or case when jsonb_typeof(item->'nominal') = 'number'
        then (item->>'nominal')::numeric <= 0 else true end
  ) then
    raise exception 'Ada jenis atau nominal item yang tidak valid';
  end if;
  if exists (
    select 1 from jsonb_array_elements(p_items) item
    where item->>'jenis' in ('angsuran', 'biaya_admin', 'bunga')
      and nullif(trim(item->'meta'->>'loan_id'), '') is null
  ) then
    raise exception 'Ada referensi pinjaman yang tidak valid';
  end if;
  if exists (
    select 1 from jsonb_array_elements(p_items) item
    where item->>'jenis' = 'biaya_admin'
      and not exists (
        select 1 from jsonb_array_elements(p_items) principal
        where principal->>'jenis' = 'angsuran'
          and principal->'meta'->>'loan_id' = item->'meta'->>'loan_id'
      )
  ) then
    raise exception 'Biaya admin tidak memiliki pasangan angsuran';
  end if;
  if exists (
    select 1 from jsonb_array_elements(p_items) item
    where item->>'jenis' in ('angsuran', 'biaya_admin', 'bunga')
    group by item->>'jenis', item->'meta'->>'loan_id'
    having count(*) > 1
  ) then
    raise exception 'Item pinjaman atau biaya admin duplikat';
  end if;

  select coalesce(sum((item->>'nominal')::numeric), 0) into v_total
  from jsonb_array_elements(p_items) item;

  -- ── Kunci dompet & pinjaman (urutan tetap, cegah balapan/deadlock) ──
  perform 1 from public.funds f
  where f.tenant_id = p_tenant_id
  order by f.id
  for update;

  perform 1 from public.loans l
  where l.tenant_id = p_tenant_id
    and l.id in (
      select item->'meta'->>'loan_id' from jsonb_array_elements(p_items) item
      where item->>'jenis' in ('angsuran', 'bunga')
    )
  order by l.id
  for update;

  v_base_meta := jsonb_build_object(
    'source_admin_batch', p_batch_id,
    'entry_source', 'ADMIN_MANUAL',
    'payment_method', v_method,
    'actor', coalesce(p_actor, '{}'::jsonb),
    'posted_via', 'post_admin_multi_payment'
  );

  for v_item, v_item_index in
    select value, ordinality from jsonb_array_elements(p_items) with ordinality
  loop
    v_type := v_item->>'jenis';
    v_amount := (v_item->>'nominal')::numeric;
    v_label := coalesce(nullif(trim(v_item->>'label'), ''), 'Setoran');

    -- ── IURAN ──
    if v_type = 'iuran' then
      v_fund_id := nullif(v_item->'meta'->>'dana', '');
      v_warga_id := coalesce(nullif(v_item->'meta'->>'target_warga_id', ''), p_warga_id);
      if v_fund_id is null then raise exception 'Dompet iuran tidak valid'; end if;
      perform 1 from public.funds where tenant_id = p_tenant_id and id = v_fund_id;
      if not found then raise exception 'Dompet iuran % tidak ditemukan', v_fund_id; end if;
      if v_warga_id <> p_warga_id then
        perform 1 from public.warga w where w.tenant_id = p_tenant_id and w.id = v_warga_id;
        if not found then raise exception 'Warga tujuan iuran tidak ditemukan'; end if;
      end if;

      v_months := case when jsonb_typeof(v_item->'meta'->'bulan') = 'array'
        then v_item->'meta'->'bulan' else '[]'::jsonb end;
      v_month_count := jsonb_array_length(v_months);
      if v_month_count = 0 then raise exception 'Bulan iuran wajib dipilih'; end if;
      if exists (
        select 1 from jsonb_array_elements(v_months) m
        where jsonb_typeof(m) <> 'string' or (m #>> '{}') !~ '^\d{4}-(0[1-9]|1[0-2])$'
      ) then
        raise exception 'Bulan iuran tidak valid';
      end if;
      if (select count(distinct m #>> '{}') from jsonb_array_elements(v_months) m) <> v_month_count then
        raise exception 'Bulan iuran dobel dalam satu item';
      end if;
      v_month_amount := v_amount / v_month_count;

      -- Arisan: semua aturan diambil dari data arisan di server, bukan dari HP.
      v_arisan_id := nullif(trim(coalesce(v_item->'meta'->>'arisan_id', '')), '');
      v_arisan_meta := '{}'::jsonb;
      if v_arisan_id is not null then
        select * into v_arisan from public.arisan
        where tenant_id = p_tenant_id and id = v_arisan_id;
        if not found then raise exception 'Arisan tidak ditemukan'; end if;
        if upper(coalesce(v_arisan.status, '')) = 'CLOSED' then
          raise exception 'Arisan % sudah ditutup', v_arisan.nama;
        end if;
        if v_fund_id <> coalesce(nullif(v_arisan.fund_id, ''), concat('FUND-', v_arisan.id)) then
          raise exception 'Dompet arisan tidak cocok';
        end if;
        select greatest(1, case when (p->>'slots') ~ '^\d+(\.\d+)?$' then floor((p->>'slots')::numeric)::integer else 1 end)
        into v_arisan_slots
        from jsonb_array_elements(case when jsonb_typeof(v_arisan.participants) = 'array' then v_arisan.participants else '[]'::jsonb end) p
        where p->>'warga_id' = v_warga_id and p->>'status' = 'ACCEPTED'
        limit 1;
        if v_arisan_slots is null then
          raise exception 'Warga bukan peserta aktif arisan %', v_arisan.nama;
        end if;
        if v_month_amount <> coalesce(v_arisan.nominal, 0) * v_arisan_slots then
          raise exception 'Nominal arisan % harus % per bulan', v_arisan.nama, coalesce(v_arisan.nominal, 0) * v_arisan_slots;
        end if;
        v_arisan_start := case when v_arisan.round_started_at is not null
          then to_char(v_arisan.round_started_at at time zone 'UTC', 'YYYY-MM') end;
        if v_arisan_start is not null and exists (
          select 1 from jsonb_array_elements(v_months) m where (m #>> '{}') < v_arisan_start
        ) then
          raise exception 'Bulan sebelum putaran arisan berjalan tidak bisa dibayar';
        end if;
        v_arisan_meta := jsonb_build_object('arisan', jsonb_build_object(
          'arisan_id', v_arisan.id, 'arisan_nama', v_arisan.nama,
          'round_no', coalesce(v_arisan.current_round, 1), 'fund_id', v_fund_id,
          'jenis_iuran_id', coalesce(v_arisan.jenis_iuran_id, v_item->'meta'->>'jenis_id'),
          'slots', v_arisan_slots, 'nominal_per_slot', v_arisan.nominal
        ));
      elsif exists (
        select 1 from public.arisan a
        where a.tenant_id = p_tenant_id and coalesce(nullif(a.fund_id, ''), concat('FUND-', a.id)) = v_fund_id
      ) then
        raise exception 'Dompet % milik arisan; kirim sebagai setoran arisan', v_fund_id;
      end if;

      for v_month_value, v_month_index in
        select value, ordinality from jsonb_array_elements(v_months) with ordinality
      loop
        v_month := v_month_value #>> '{}';
        perform pg_advisory_xact_lock(hashtextextended(
          concat_ws('|', p_tenant_id, v_fund_id, v_warga_id, v_month), 0
        ));
        if exists (
          select 1 from public.transaksi t
          where t.tenant_id = p_tenant_id and t.jenis_txn = 'IURAN'
            and t.dana = v_fund_id and t.warga_id = v_warga_id and t.bulan = v_month
        ) then
          raise exception 'Iuran % bulan % sudah pernah tercatat', v_label, v_month;
        end if;

        v_description := concat('Iuran ', v_label, ' ',
          v_month_names[substr(v_month, 6, 2)::integer], ' ', substr(v_month, 1, 4),
          ' - ', v_method_label, ' ', v_marker);
        v_transaction_id := 'TX-' || replace(gen_random_uuid()::text, '-', '');
        insert into public.transaksi (
          id, tenant_id, tanggal, jenis_txn, jenis, dana, jumlah, keterangan,
          warga_id, metode, jenis_simpanan, bulan, bukti, bukti_url, arisan_id, round_no, metadata,
          idempotency_key, created_by, created_at
        ) values (
          v_transaction_id, p_tenant_id, p_transaction_date, 'IURAN', 'MASUK',
          v_fund_id, v_month_amount, v_description, v_warga_id, v_method, 'reguler', v_month,
          coalesce(p_proof, ''), coalesce(p_proof, ''),
          v_arisan_id, case when v_arisan_id is not null then coalesce(v_arisan.current_round, 1) end,
          v_base_meta || jsonb_build_object('jenis_iuran_id', v_item->'meta'->>'jenis_id') || v_arisan_meta,
          concat('AMP:', p_batch_id, ':', v_item_index, ':', v_month_index),
          nullif(trim(coalesce(p_actor->>'id', '')), ''), now()
        );
        v_transaction_ids := v_transaction_ids || jsonb_build_array(v_transaction_id);
        v_inserted_count := v_inserted_count + 1;
      end loop;

    -- ── SIMPANAN / KAS KELUARGA / KANTONG ──
    elsif v_type in ('simpanan', 'tabungan_keluarga', 'simpanan_goal') then
      v_fund_id := 'SP';
      v_warga_id := coalesce(nullif(v_item->'meta'->>'target_warga_id', ''), p_warga_id);
      if v_warga_id <> p_warga_id then
        perform 1 from public.warga w where w.tenant_id = p_tenant_id and w.id = v_warga_id;
        if not found then raise exception 'Warga tujuan simpanan tidak ditemukan'; end if;
      end if;
      if v_type = 'simpanan_goal' and nullif(v_item->'meta'->>'goal_id', '') is null then
        raise exception 'Kantong tabungan tidak valid';
      end if;
      perform 1 from public.funds where tenant_id = p_tenant_id and id = v_fund_id;
      if not found then raise exception 'Dompet Simpan Pinjam tidak ditemukan'; end if;

      v_transaction_id := 'TX-' || replace(gen_random_uuid()::text, '-', '');
      insert into public.transaksi (
        id, tenant_id, tanggal, jenis_txn, jenis, dana, jumlah, keterangan,
        warga_id, metode, jenis_simpanan, bulan, bukti, bukti_url, metadata,
        idempotency_key, created_by, created_at
      ) values (
        v_transaction_id, p_tenant_id, p_transaction_date, 'SIMPANAN', 'MASUK',
        v_fund_id, v_amount, concat(v_label, ' - ', v_method_label, ' ', v_marker), v_warga_id, v_method,
        case when v_type = 'tabungan_keluarga' then 'keluarga'
          when v_type = 'simpanan_goal' then v_item->'meta'->>'goal_id'
          else 'reguler' end,
        null, coalesce(p_proof, ''), coalesce(p_proof, ''), v_base_meta,
        concat('AMP:', p_batch_id, ':', v_item_index),
        nullif(trim(coalesce(p_actor->>'id', '')), ''), now()
      );
      v_transaction_ids := v_transaction_ids || jsonb_build_array(v_transaction_id);
      v_inserted_count := v_inserted_count + 1;

    -- ── LAIN-LAIN (dompet LL, sama seperti form Lain-Lain admin) ──
    elsif v_type = 'lain_lain' then
      v_fund_id := 'LL';
      perform 1 from public.funds where tenant_id = p_tenant_id and id = v_fund_id;
      if not found then raise exception 'Dompet Lain-Lain tidak ditemukan'; end if;

      v_transaction_id := 'TX-' || replace(gen_random_uuid()::text, '-', '');
      insert into public.transaksi (
        id, tenant_id, tanggal, jenis_txn, jenis, dana, jumlah, keterangan,
        warga_id, metode, jenis_simpanan, bulan, bukti, bukti_url, metadata,
        idempotency_key, created_by, created_at
      ) values (
        v_transaction_id, p_tenant_id, p_transaction_date, 'LAIN_LAIN', 'MASUK',
        v_fund_id, v_amount, concat(v_label, ' ', v_marker), p_warga_id, v_method,
        'reguler', null, coalesce(p_proof, ''), coalesce(p_proof, ''),
        v_base_meta || jsonb_build_object('source', 'admin_other_income')
          || case when coalesce(v_item->'meta'->>'donasi', '') = 'true'
            then jsonb_build_object('kontribusi', jsonb_build_object('jenis', 'DONASI', 'status', 'TERVERIFIKASI'))
            else '{}'::jsonb end,
        concat('AMP:', p_batch_id, ':', v_item_index),
        nullif(trim(coalesce(p_actor->>'id', '')), ''), now()
      );
      v_transaction_ids := v_transaction_ids || jsonb_build_array(v_transaction_id);
      v_inserted_count := v_inserted_count + 1;

    -- ── ANGSURAN ──
    elsif v_type = 'angsuran' then
      select * into v_loan from public.loans
      where tenant_id = p_tenant_id and id = v_item->'meta'->>'loan_id';
      if not found then raise exception 'Pinjaman tidak ditemukan'; end if;
      if coalesce(v_loan.warga_id, '') <> p_warga_id then
        raise exception 'Pinjaman bukan milik warga yang dipilih';
      end if;
      if coalesce(v_loan.status, '') not in ('AKTIF', 'TERLAMBAT') or v_amount > coalesce(v_loan.sisa, 0) then
        raise exception 'Nominal atau status angsuran sudah berubah. Muat ulang data.';
      end if;

      select coalesce(sum((fee->>'nominal')::numeric), 0) into v_admin_fee
      from jsonb_array_elements(p_items) fee
      where fee->>'jenis' = 'biaya_admin' and fee->'meta'->>'loan_id' = v_loan.id;
      if v_admin_fee > 0 and coalesce(v_loan.admin_fee_lunas, false) then
        raise exception 'Biaya admin pinjaman ini sudah pernah dilunasi';
      end if;

      -- SQL 34: bunga flat yang dibayar bersama angsuran ini.
      select coalesce(sum((b->>'nominal')::numeric), 0) into v_bunga
      from jsonb_array_elements(p_items) b
      where b->>'jenis' = 'bunga' and b->'meta'->>'loan_id' = v_loan.id;
      if v_bunga > greatest(0, coalesce(v_loan.bunga_total, 0) - coalesce(v_loan.bunga_terbayar, 0)) then
        raise exception 'Bunga melebihi sisa bunga pinjaman. Muat ulang data.';
      end if;
      if coalesce(v_loan.sisa, 0) - v_amount <= 0
        and coalesce(v_loan.bunga_terbayar, 0) + v_bunga < coalesce(v_loan.bunga_total, 0) then
        raise exception 'Pelunasan wajib termasuk sisa bunga. Muat ulang aplikasi lalu ulangi.';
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

      v_description := concat('Angsuran: ', coalesce(nullif(v_loan.tujuan, ''), 'Pinjaman'),
        ' (', coalesce(v_loan.nama_peminjam, ''), ') - ', v_method_label, ' ', v_marker);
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
          warga_id, metode, jenis_simpanan, bulan, bukti, bukti_url, loan_id, metadata,
          idempotency_key, created_by, created_at
        ) values (
          v_transaction_id, p_tenant_id, p_transaction_date, 'ANGSURAN', 'MASUK',
          v_allocation.fund_id, v_allocation_amount, v_description, v_loan.warga_id, v_method,
          'reguler', null, coalesce(p_proof, ''), coalesce(p_proof, ''), v_loan.id,
          v_base_meta || jsonb_build_object('payment', jsonb_build_object('loan_id', v_loan.id, 'metode', v_method)),
          concat('AMP:', p_batch_id, ':', v_item_index, ':', v_allocation_index),
          nullif(trim(coalesce(p_actor->>'id', '')), ''), now()
        );
        v_transaction_ids := v_transaction_ids || jsonb_build_array(v_transaction_id);
        v_inserted_count := v_inserted_count + 1;
      end loop;

      v_payment_id := 'PAY-' || md5(concat_ws('|', p_tenant_id, 'AMP', p_batch_id, v_loan.id));
      insert into public.payments (
        id, tenant_id, loan_id, warga_id, jumlah, jumlah_bayar, admin_fee_bayar, total_bayar,
        tanggal, metode, bukti, bukti_url, keterangan, created_at
      ) values (
        v_payment_id, p_tenant_id, v_loan.id, v_loan.warga_id, v_amount, v_amount, v_admin_fee,
        v_amount + v_admin_fee + v_bunga, p_transaction_date, v_method, coalesce(p_proof, ''), coalesce(p_proof, ''),
        concat('Pembayaran pinjaman ', v_marker), now()
      );
      v_payment_ids := v_payment_ids || jsonb_build_array(v_payment_id);

      update public.loans
      set sisa = greatest(0, coalesce(sisa, 0) - v_amount),
          status = case when coalesce(sisa, 0) - v_amount <= 0 then 'LUNAS' else status end,
          admin_fee_lunas = case when v_admin_fee > 0 then true else admin_fee_lunas end,
          bunga_terbayar = case when v_bunga > 0 then coalesce(bunga_terbayar, 0) + v_bunga else bunga_terbayar end,
          updated_at = now()
      where tenant_id = p_tenant_id and id = v_loan.id;

    -- ── BUNGA PINJAMAN (SQL 34) ──
    elsif v_type = 'bunga' then
      v_fund_id := 'BUNGA';
      perform 1 from public.funds where tenant_id = p_tenant_id and id = v_fund_id;
      if not found then raise exception 'Dompet Pendapatan Bunga tidak ditemukan'; end if;
      select * into v_loan from public.loans
      where tenant_id = p_tenant_id and id = v_item->'meta'->>'loan_id';
      if not found then raise exception 'Pinjaman tidak ditemukan'; end if;
      if coalesce(v_loan.warga_id, '') <> p_warga_id then
        raise exception 'Pinjaman bukan milik warga yang dipilih';
      end if;
      -- Bunga tanpa angsuran di setoran yang sama: catat bunga terbayar di sini.
      if not exists (
        select 1 from jsonb_array_elements(p_items) principal
        where principal->>'jenis' = 'angsuran' and principal->'meta'->>'loan_id' = v_loan.id
      ) then
        if coalesce(v_loan.status, '') not in ('AKTIF', 'TERLAMBAT')
          or v_amount > greatest(0, coalesce(v_loan.bunga_total, 0) - coalesce(v_loan.bunga_terbayar, 0)) then
          raise exception 'Bunga melebihi sisa bunga pinjaman. Muat ulang data.';
        end if;
        update public.loans
        set bunga_terbayar = coalesce(bunga_terbayar, 0) + v_amount, updated_at = now()
        where tenant_id = p_tenant_id and id = v_loan.id;
      end if;

      v_transaction_id := 'TX-' || replace(gen_random_uuid()::text, '-', '');
      insert into public.transaksi (
        id, tenant_id, tanggal, jenis_txn, jenis, dana, jumlah, keterangan,
        warga_id, metode, jenis_simpanan, bulan, bukti, bukti_url, loan_id, metadata,
        idempotency_key, created_by, created_at
      ) values (
        v_transaction_id, p_tenant_id, p_transaction_date, 'LAIN_LAIN', 'MASUK',
        v_fund_id, v_amount,
        concat('Pendapatan Bunga: ', coalesce(nullif(v_loan.tujuan, ''), 'Pinjaman'),
          ' (', coalesce(v_loan.nama_peminjam, ''), ') - ', v_method_label, ' ', v_marker),
        p_warga_id, v_method, 'reguler', null, coalesce(p_proof, ''), coalesce(p_proof, ''),
        v_loan.id,
        v_base_meta || jsonb_build_object('payment', jsonb_build_object('loan_id', v_loan.id, 'metode', v_method)),
        concat('AMP:', p_batch_id, ':', v_item_index),
        nullif(trim(coalesce(p_actor->>'id', '')), ''), now()
      );
      v_transaction_ids := v_transaction_ids || jsonb_build_array(v_transaction_id);
      v_inserted_count := v_inserted_count + 1;

    -- ── BIAYA ADMIN (pasangan angsuran) ──
    elsif v_type = 'biaya_admin' then
      v_fund_id := 'JASA_ADMIN';
      perform 1 from public.funds where tenant_id = p_tenant_id and id = v_fund_id;
      if not found then raise exception 'Dompet Jasa Admin tidak ditemukan'; end if;
      select * into v_loan from public.loans
      where tenant_id = p_tenant_id and id = v_item->'meta'->>'loan_id';

      v_transaction_id := 'TX-' || replace(gen_random_uuid()::text, '-', '');
      insert into public.transaksi (
        id, tenant_id, tanggal, jenis_txn, jenis, dana, jumlah, keterangan,
        warga_id, metode, jenis_simpanan, bulan, bukti, bukti_url, loan_id, metadata,
        idempotency_key, created_by, created_at
      ) values (
        v_transaction_id, p_tenant_id, p_transaction_date, 'LAIN_LAIN', 'MASUK',
        v_fund_id, v_amount,
        concat('Pendapatan Jasa Admin: ', coalesce(nullif(v_loan.tujuan, ''), 'Pinjaman'),
          ' (', coalesce(v_loan.nama_peminjam, ''), ') - ', v_method_label, ' ', v_marker),
        p_warga_id, v_method, 'reguler', null, coalesce(p_proof, ''), coalesce(p_proof, ''),
        v_item->'meta'->>'loan_id',
        v_base_meta || jsonb_build_object('payment', jsonb_build_object('loan_id', v_item->'meta'->>'loan_id', 'metode', v_method)),
        concat('AMP:', p_batch_id, ':', v_item_index),
        nullif(trim(coalesce(p_actor->>'id', '')), ''), now()
      );
      v_transaction_ids := v_transaction_ids || jsonb_build_array(v_transaction_id);
      v_inserted_count := v_inserted_count + 1;
    end if;
  end loop;

  -- Sama dengan RPC 09: angsuran pokok tidak mengubah saldo (piutang -> kas).
  -- Untuk komunitas yang sudah dijaga trigger SQL 10, update ini dikunci ke hasil buku besar.
  update public.funds f
  set saldo = coalesce(f.saldo, 0) + totals.amount,
      updated_at = now()
  from (
    select t.dana as fund_id, sum(t.jumlah) as amount
    from public.transaksi t
    where t.tenant_id = p_tenant_id
      and t.metadata->>'source_admin_batch' = p_batch_id
      and t.jenis = 'MASUK'
      and t.jenis_txn <> 'ANGSURAN'
    group by t.dana
  ) totals
  where f.tenant_id = p_tenant_id and f.id = totals.fund_id;

  return jsonb_build_object(
    'success', true,
    'duplicate', false,
    'transaction_count', v_inserted_count,
    'transaction_ids', v_transaction_ids,
    'payment_ids', v_payment_ids,
    'total', v_total
  );
end;
$$;

revoke all on function public.post_admin_multi_payment(text, text, text, date, text, jsonb, text, jsonb) from public;
grant execute on function public.post_admin_multi_payment(text, text, text, date, text, jsonb, text, jsonb) to anon, authenticated;

revoke all on function public.post_admin_multi_payment(text, text, text, date, text, jsonb, text, jsonb) from public;
grant execute on function public.post_admin_multi_payment(text, text, text, date, text, jsonb, text, jsonb) to anon, authenticated;

notify pgrst, 'reload schema';
commit;

-- Pengecekan (Supabase hanya menampilkan hasil perintah terakhir: semua dalam satu SELECT).
-- Harapan: kolom_settings 2, kolom_loans 4, trigger 1, fungsi_bunga 2, pinjaman_berbunga 0,
--          total saldo sama dengan sebelum dijalankan.
select
  (select count(*) from information_schema.columns where table_schema = 'public' and table_name = 'settings'
     and column_name in ('bunga_aktif', 'bunga_persen')) as kolom_settings,
  (select count(*) from information_schema.columns where table_schema = 'public' and table_name = 'loans'
     and column_name in ('bunga_persen', 'bunga_per_bulan', 'bunga_total', 'bunga_terbayar')) as kolom_loans,
  (select count(*) from pg_trigger where tgname = 'zz_guard_loan_bunga') as trigger_bunga,
  (select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
     where n.nspname = 'public' and p.proname in ('finalize_multi_payment_report', 'post_admin_multi_payment')
       and p.prosrc like '%''bunga''%') as fungsi_bunga,
  (select count(*) from public.loans where coalesce(bunga_total, 0) > 0) as pinjaman_berbunga,
  (select sum(saldo) from public.funds) as total_saldo_semua_dana;
