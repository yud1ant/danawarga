-- DANAWARGA 15 — Talangan penarikan simpanan SP.
-- Analisa: ANALISIS-TALANGAN-PENARIKAN-SP-2026-12-02.md
--
-- Yang dipasang:
--   1. Kolom withdrawals.talangan_plan (rencana talangan pilihan admin).
--   2. RPC dw_cairkan_penarikan_talangan: talangan + penarikan dalam SATU transaksi.
--   3. Trigger pengembalian otomatis dari setiap ANGSURAN yang masuk ke SP.
--   4. RPC dw_lunasi_talangan_sp: pelunasan manual oleh admin.
--
-- Yang TIDAK dilakukan:
--   - Tidak mengubah saldo dompet mana pun saat dipasang.
--   - Tidak mengubah atau menghapus transaksi lama.
--   - Tidak mengubah alur penarikan tanpa talangan.
-- Aman dijalankan ulang.

begin;

alter table public.withdrawals
  add column if not exists talangan_plan jsonb;

-- Kolom ini sudah dipasang oleh SQL 08; diulang supaya file ini berdiri sendiri.
alter table public.transaksi
  add column if not exists metadata jsonb default '{}'::jsonb,
  add column if not exists idempotency_key text;

create unique index if not exists transaksi_tenant_idempotency_uidx
  on public.transaksi (tenant_id, idempotency_key)
  where idempotency_key is not null;

create schema if not exists danawarga_private;
revoke all on schema danawarga_private from public, anon, authenticated;

-- ── Piutang (pinjaman warga) per dompet — sama dengan post_fund_transfer (SQL 08) ──
create or replace function danawarga_private.talangan_fund_receivable(p_tenant_id text, p_fund_id text)
returns numeric
language sql stable security definer
set search_path = pg_catalog, public
as $$
  with active_loan_ratios as (
    select l.sisa, l.proporsi,
      case when jsonb_typeof(l.proporsi) = 'object' then (
        select coalesce(sum(case when value ~ '^[0-9]+([.][0-9]+)?$' then value::numeric else 0 end), 0)
        from jsonb_each_text(l.proporsi)
      ) else 0 end as ratio_total
    from public.loans l
    where l.tenant_id = p_tenant_id
      and l.status in ('AKTIF', 'TERLAMBAT', 'DISETUJUI')
      and coalesce(l.sisa, 0) > 0
  )
  select coalesce(sum(
    case
      when ratio_total > 0 then coalesce(sisa, 0)
        * case when coalesce(proporsi ->> p_fund_id, '') ~ '^[0-9]+([.][0-9]+)?$'
            then (proporsi ->> p_fund_id)::numeric else 0 end
        / ratio_total
      when p_fund_id = 'SP' then coalesce(sisa, 0)
      else 0
    end), 0)
  from active_loan_ratios;
$$;

-- ── Saldo buku SP dari buku besar — sama dengan deriveSpFundSaldo di aplikasi ──
create or replace function danawarga_private.talangan_sp_ledger_saldo(p_tenant_id text)
returns numeric
language sql stable security definer
set search_path = pg_catalog, public
as $$
  with rows as (
    select t.jenis, t.jumlah
    from public.transaksi t
    where t.tenant_id = p_tenant_id
      and t.dana = 'SP'
      and t.jenis_txn <> 'ANGSURAN'
      and not (t.jenis_txn = 'PENGELUARAN' and lower(coalesce(t.keterangan, '')) like '%pencairan pinjaman%')
  )
  select case
    when (select count(*) from rows) = 0 then
      coalesce((select f.saldo from public.funds f where f.tenant_id = p_tenant_id and f.id = 'SP'), 0)
    else
      (select coalesce(sum(case when jenis = 'KELUAR' then -coalesce(jumlah, 0) else coalesce(jumlah, 0) end), 0) from rows)
  end;
$$;

-- ── Sisa talangan per catatan (FIFO), dihitung dari buku besar ──
-- Talangan = transfer MASUK ke SP bertanda talangan_sp.kind = TALANGAN.
-- Pengembalian = transfer KELUAR dari SP bertanda talangan_sp.kind = PENGEMBALIAN.
create or replace function danawarga_private.talangan_sp_outstanding(p_tenant_id text)
returns table(fund_id text, txn_id text, tanggal date, created_at timestamptz, sisa numeric)
language sql stable security definer
set search_path = pg_catalog, public
as $$
  with given as (
    select t.metadata #>> '{talangan_sp,fund_id}' as fund_id, t.id as txn_id, t.tanggal, t.created_at,
      coalesce(t.jumlah, 0) as jumlah,
      sum(coalesce(t.jumlah, 0)) over (
        partition by t.metadata #>> '{talangan_sp,fund_id}'
        order by t.created_at, t.id
        rows between unbounded preceding and current row
      ) as kumulatif
    from public.transaksi t
    where t.tenant_id = p_tenant_id
      and t.jenis_txn = 'TRANSFER_ANTAR_DANA'
      and t.dana = 'SP' and t.jenis = 'MASUK'
      and t.metadata #>> '{talangan_sp,kind}' = 'TALANGAN'
  ),
  repaid as (
    select t.metadata #>> '{talangan_sp,fund_id}' as fund_id, sum(coalesce(t.jumlah, 0)) as total
    from public.transaksi t
    where t.tenant_id = p_tenant_id
      and t.jenis_txn = 'TRANSFER_ANTAR_DANA'
      and t.dana = 'SP' and t.jenis = 'KELUAR'
      and t.metadata #>> '{talangan_sp,kind}' = 'PENGEMBALIAN'
    group by 1
  )
  select g.fund_id, g.txn_id, g.tanggal, g.created_at,
    least(g.jumlah, g.kumulatif - coalesce(r.total, 0)) as sisa
  from given g
  left join repaid r on r.fund_id = g.fund_id
  where g.kumulatif - coalesce(r.total, 0) > 0
  order by g.created_at, g.txn_id;
$$;

-- ── Satu pasang transfer (KELUAR dari asal, MASUK ke tujuan) + update saldo dompet ──
-- Bentuk metadata sama dengan post_fund_transfer, ditambah talangan_sp.
-- Mengembalikan baris yang dibuat; kosong kalau kunci sudah pernah dipakai.
create or replace function danawarga_private.talangan_post_pair(
  p_tenant_id text, p_key text, p_date date, p_source text, p_target text,
  p_amount numeric, p_description text, p_actor jsonb, p_talangan jsonb
)
returns setof public.transaksi
language plpgsql security definer
set search_path = pg_catalog, public
as $$
declare
  v_source public.funds%rowtype;
  v_target public.funds%rowtype;
  v_transfer_id text := 'FT-' || replace(gen_random_uuid()::text, '-', '');
  v_meta jsonb;
  v_out public.transaksi%rowtype;
  v_in public.transaksi%rowtype;
begin
  if p_amount is null or p_amount <= 0 then
    return;
  end if;
  if exists (select 1 from public.transaksi where tenant_id = p_tenant_id and idempotency_key = p_key || ':OUT') then
    return;
  end if;

  select * into v_source from public.funds where tenant_id = p_tenant_id and id = p_source;
  select * into v_target from public.funds where tenant_id = p_tenant_id and id = p_target;
  if v_source.id is null or v_target.id is null then
    raise exception 'Dompet talangan tidak ditemukan';
  end if;

  v_meta := jsonb_build_object(
    'internal_transfer', true,
    'actor', coalesce(p_actor, '{}'::jsonb),
    'posted_via', 'talangan_sp',
    'talangan_sp', p_talangan
  );

  insert into public.transaksi (
    id, tenant_id, tanggal, jenis_txn, jenis, dana, jumlah, keterangan,
    metode, metadata, idempotency_key, created_at
  ) values (
    'TX-' || replace(gen_random_uuid()::text, '-', ''), p_tenant_id, p_date,
    'TRANSFER_ANTAR_DANA', 'KELUAR', p_source, p_amount,
    'Transfer dana ke ' || v_target.nama || ': ' || p_description, 'admin',
    v_meta || jsonb_build_object('fund_transfer', jsonb_build_object(
      'id', v_transfer_id, 'direction', 'OUT',
      'source_fund_id', p_source, 'source_fund_name', v_source.nama,
      'target_fund_id', p_target, 'target_fund_name', v_target.nama,
      'counterpart_fund_id', p_target, 'counterpart_fund_name', v_target.nama)),
    p_key || ':OUT', clock_timestamp()
  ) returning * into v_out;

  insert into public.transaksi (
    id, tenant_id, tanggal, jenis_txn, jenis, dana, jumlah, keterangan,
    metode, metadata, idempotency_key, created_at
  ) values (
    'TX-' || replace(gen_random_uuid()::text, '-', ''), p_tenant_id, p_date,
    'TRANSFER_ANTAR_DANA', 'MASUK', p_target, p_amount,
    'Transfer dana dari ' || v_source.nama || ': ' || p_description, 'admin',
    v_meta || jsonb_build_object('fund_transfer', jsonb_build_object(
      'id', v_transfer_id, 'direction', 'IN',
      'source_fund_id', p_source, 'source_fund_name', v_source.nama,
      'target_fund_id', p_target, 'target_fund_name', v_target.nama,
      'counterpart_fund_id', p_source, 'counterpart_fund_name', v_source.nama)),
    p_key || ':IN', clock_timestamp()
  ) returning * into v_in;

  -- Sama dengan post_fund_transfer: saldo diubah relatif. Di komunitas yang memakai
  -- balance guard (SQL 10), guard menimpa nilainya dengan hasil buku besar.
  update public.funds set saldo = coalesce(saldo, 0) - p_amount, updated_at = now()
  where tenant_id = p_tenant_id and id = p_source;
  update public.funds set saldo = coalesce(saldo, 0) + p_amount, updated_at = now()
  where tenant_id = p_tenant_id and id = p_target;

  return next v_out;
  return next v_in;
end;
$$;

-- ── Bayar talangan dari SP (FIFO). Dipakai trigger angsuran dan pelunasan manual. ──
create or replace function danawarga_private.talangan_sp_repay(
  p_tenant_id text, p_amount numeric, p_mode text, p_ref text, p_date date,
  p_actor jsonb, p_only_fund text default null
)
returns setof public.transaksi
language plpgsql security definer
set search_path = pg_catalog, public
as $$
declare
  v_left numeric := coalesce(p_amount, 0);
  v_row record;
  v_pay numeric;
  v_paid_by_fund jsonb := '{}'::jsonb;
  v_fund text;
  v_total numeric;
  v_fund_name text;
begin
  if v_left <= 0 then
    return;
  end if;

  -- Kunci baris dompet SP supaya dua angsuran yang masuk bersamaan diproses bergiliran.
  perform 1 from public.funds where tenant_id = p_tenant_id and id = 'SP' for update;

  for v_row in
    select o.fund_id, o.sisa from danawarga_private.talangan_sp_outstanding(p_tenant_id) o
    where p_only_fund is null or o.fund_id = p_only_fund
  loop
    exit when v_left <= 0;
    v_pay := least(v_left, v_row.sisa);
    v_paid_by_fund := jsonb_set(v_paid_by_fund, array[v_row.fund_id],
      to_jsonb(coalesce((v_paid_by_fund ->> v_row.fund_id)::numeric, 0) + v_pay));
    v_left := v_left - v_pay;
  end loop;

  -- Satu pasang transfer per dompet, urut sesuai talangan tertua.
  for v_fund in
    select o.fund_id from danawarga_private.talangan_sp_outstanding(p_tenant_id) o
    where v_paid_by_fund ? o.fund_id
    group by o.fund_id order by min(o.created_at)
  loop
    v_total := (v_paid_by_fund ->> v_fund)::numeric;
    select nama into v_fund_name from public.funds where tenant_id = p_tenant_id and id = v_fund;
    return query select * from danawarga_private.talangan_post_pair(
      p_tenant_id,
      'TALANGAN_SP_BALIK:' || p_ref || ':' || v_fund,
      p_date, 'SP', v_fund, v_total,
      case when p_mode = 'MANUAL' then 'Pelunasan talangan SP (manual)'
           else 'Pengembalian talangan SP dari angsuran' end,
      p_actor,
      jsonb_build_object('kind', 'PENGEMBALIAN', 'fund_id', v_fund, 'mode', p_mode, 'ref', p_ref)
    );
  end loop;
end;
$$;

-- ── Trigger: setiap ANGSURAN yang masuk ke SP otomatis membayar talangan ──
-- Tidak pernah menggagalkan angsuran: kalau pengembalian gagal, angsuran tetap tersimpan
-- dan sisa talangan bisa dilunasi manual.
create or replace function danawarga_private.talangan_sp_after_angsuran()
returns trigger
language plpgsql security definer
set search_path = pg_catalog, public
as $$
begin
  if coalesce(new.jumlah, 0) <= 0 or new.tenant_id is null then
    return null;
  end if;
  if not exists (
    select 1 from public.transaksi t
    where t.tenant_id = new.tenant_id and t.jenis_txn = 'TRANSFER_ANTAR_DANA'
      and t.dana = 'SP' and t.metadata #>> '{talangan_sp,kind}' = 'TALANGAN'
  ) then
    return null;
  end if;
  begin
    perform 1 from danawarga_private.talangan_sp_repay(
      new.tenant_id, new.jumlah, 'OTOMATIS', new.id,
      coalesce(new.tanggal, current_date),
      jsonb_build_object('id', 'system', 'nama', 'Otomatis (angsuran)')
    );
  exception when others then
    raise warning 'Pengembalian talangan SP gagal untuk angsuran %: %', new.id, sqlerrm;
  end;
  return null;
end;
$$;

drop trigger if exists zz_talangan_sp_after_angsuran on public.transaksi;
create trigger zz_talangan_sp_after_angsuran
  after insert on public.transaksi
  for each row
  when (new.jenis_txn = 'ANGSURAN' and new.dana = 'SP')
  execute function danawarga_private.talangan_sp_after_angsuran();

-- ── RPC: cairkan penarikan dengan talangan ──
create or replace function public.dw_cairkan_penarikan_talangan(
  p_tenant_id text, p_withdrawal_id text, p_date date, p_proof text, p_actor jsonb default '{}'::jsonb
)
returns jsonb
language plpgsql security definer
set search_path = pg_catalog, public
as $$
declare
  v_wd public.withdrawals%rowtype;
  v_plan jsonb;
  v_item jsonb;
  v_fund public.funds%rowtype;
  v_amount numeric;
  v_plan_total numeric := 0;
  v_targets jsonb;
  v_target jsonb;
  v_target_total numeric := 0;
  v_saldo_warga numeric;
  v_sp_cash numeric;
  v_cash numeric;
  v_txns jsonb := '[]'::jsonb;
  v_row public.transaksi%rowtype;
  v_idx int := 0;
  v_proof text := coalesce(p_proof, '');
  v_date date := coalesce(p_date, current_date);
  v_label text;
begin
  if nullif(trim(p_tenant_id), '') is null or p_tenant_id in ('default', 'local') then
    raise exception 'Komunitas tidak valid';
  end if;

  select * into v_wd from public.withdrawals
  where id = p_withdrawal_id and tenant_id = p_tenant_id
  for update;
  if v_wd.id is null then
    raise exception 'Pengajuan penarikan tidak ditemukan';
  end if;

  -- Sudah pernah dicairkan lewat RPC ini: kembalikan hasil lama.
  if exists (select 1 from public.transaksi where tenant_id = p_tenant_id
             and starts_with(idempotency_key, 'PENARIKAN_WD:' || p_withdrawal_id || ':')) then
    select coalesce(jsonb_agg(to_jsonb(t) order by t.created_at, t.id), '[]'::jsonb) into v_txns
    from public.transaksi t
    where t.tenant_id = p_tenant_id
      and (starts_with(t.idempotency_key, 'PENARIKAN_WD:' || p_withdrawal_id || ':')
        or starts_with(t.idempotency_key, 'TALANGAN_SP:' || p_withdrawal_id || ':'));
    return jsonb_build_object('success', true, 'duplicate', true,
      'withdrawal', to_jsonb(v_wd), 'transactions', v_txns);
  end if;

  if v_wd.status <> 'DISETUJUI' then
    raise exception 'Penarikan belum disetujui atau sudah diproses';
  end if;
  if length(trim(v_proof)) = 0 then
    raise exception 'Wajib upload bukti pencairan';
  end if;

  v_plan := coalesce(v_wd.talangan_plan, '[]'::jsonb);
  if jsonb_typeof(v_plan) <> 'array' or jsonb_array_length(v_plan) = 0 then
    raise exception 'Penarikan ini tidak memakai talangan';
  end if;

  -- Kunci semua dompet yang terlibat, urut id supaya tidak saling menunggu.
  perform 1 from public.funds
  where tenant_id = p_tenant_id
    and id in (select 'SP' union select x ->> 'fund_id' from jsonb_array_elements(v_plan) x)
  order by id
  for update;

  -- Validasi rencana talangan.
  if (select count(*) from jsonb_array_elements(v_plan) x)
     <> (select count(distinct x ->> 'fund_id') from jsonb_array_elements(v_plan) x) then
    raise exception 'Dompet talangan tidak boleh dobel';
  end if;
  for v_item in select * from jsonb_array_elements(v_plan) loop
    v_amount := case when coalesce(v_item ->> 'jumlah', '') ~ '^[0-9]+([.][0-9]+)?$'
      then (v_item ->> 'jumlah')::numeric else 0 end;
    if v_amount <= 0 then
      raise exception 'Nominal talangan harus lebih dari nol';
    end if;
    select * into v_fund from public.funds where tenant_id = p_tenant_id and id = v_item ->> 'fund_id';
    if v_fund.id is null then
      raise exception 'Dompet talangan tidak ditemukan';
    end if;
    if v_fund.id = 'SP' or v_fund.id like 'FUND-%' or coalesce(v_fund.is_arisan, false)
       or v_fund.bisa_dipinjam is false then
      raise exception 'Dompet % tidak boleh dipakai untuk talangan', v_fund.nama;
    end if;
    v_cash := greatest(0, coalesce(v_fund.saldo, 0)
      - danawarga_private.talangan_fund_receivable(p_tenant_id, v_fund.id));
    if v_amount > v_cash then
      raise exception 'Kas dompet % tidak cukup untuk talangan. Tersedia: %', v_fund.nama, v_cash;
    end if;
    v_plan_total := v_plan_total + v_amount;
  end loop;

  -- Rincian penarikan per warga (alokasi keluarga atau satu warga).
  v_targets := case when jsonb_typeof(v_wd.allocation) = 'array' and jsonb_array_length(v_wd.allocation) > 0
    then v_wd.allocation
    else jsonb_build_array(jsonb_build_object(
      'warga_id', v_wd.warga_id, 'nama', coalesce(v_wd.nama_penarik, v_wd.nama),
      'jumlah', v_wd.jumlah, 'jenis_simpanan', coalesce(v_wd.jenis_simpanan, 'reguler')))
    end;
  for v_target in select * from jsonb_array_elements(v_targets) loop
    v_amount := coalesce((v_target ->> 'jumlah')::numeric, 0);
    if v_amount <= 0 or nullif(v_target ->> 'warga_id', '') is null then
      raise exception 'Rincian penarikan tidak valid';
    end if;
    select coalesce(sum(case when t.jenis_txn = 'SIMPANAN' and t.jenis = 'MASUK' then t.jumlah
                             when t.jenis_txn = 'PENARIKAN' then -t.jumlah else 0 end), 0)
      into v_saldo_warga
    from public.transaksi t
    where t.tenant_id = p_tenant_id and t.dana = 'SP' and t.warga_id = v_target ->> 'warga_id';
    if v_amount > v_saldo_warga then
      raise exception 'Saldo simpanan % tidak cukup', coalesce(v_target ->> 'nama', 'warga');
    end if;
    v_target_total := v_target_total + v_amount;
  end loop;

  if v_plan_total > v_target_total then
    raise exception 'Talangan melebihi nominal penarikan';
  end if;

  -- Kas SP dihitung minimal 0, sama dengan aplikasi (getFundEffectiveCash).
  -- Kalau buku SP lebih kecil dari piutangnya (data lama), talangan penuh tetap bisa:
  -- saldo SP tidak berubah karena talangan masuk lalu keluar lagi sebagai penarikan.
  v_sp_cash := greatest(0, danawarga_private.talangan_sp_ledger_saldo(p_tenant_id)
    - danawarga_private.talangan_fund_receivable(p_tenant_id, 'SP'));
  if v_sp_cash + v_plan_total < v_target_total then
    raise exception 'Kas SP ditambah talangan belum cukup. Kas SP: %, talangan: %, penarikan: %',
      v_sp_cash, v_plan_total, v_target_total;
  end if;

  v_label := coalesce(nullif(v_wd.nama_penarik, ''), nullif(v_wd.nama, ''), 'warga');

  -- 1) Talangan: dompet penalang -> SP.
  for v_item in select * from jsonb_array_elements(v_plan) loop
    for v_row in select * from danawarga_private.talangan_post_pair(
      p_tenant_id, 'TALANGAN_SP:' || p_withdrawal_id || ':' || (v_item ->> 'fund_id'),
      v_date, v_item ->> 'fund_id', 'SP', (v_item ->> 'jumlah')::numeric,
      'Talangan penarikan simpanan ' || v_label, p_actor,
      jsonb_build_object('kind', 'TALANGAN', 'fund_id', v_item ->> 'fund_id',
        'withdrawal_id', p_withdrawal_id, 'warga_id', v_wd.warga_id)
    ) loop
      v_txns := v_txns || to_jsonb(v_row);
    end loop;
  end loop;

  -- 2) Penarikan simpanan dari SP (sama dengan pencatatan aplikasi).
  for v_target in select * from jsonb_array_elements(v_targets) loop
    v_idx := v_idx + 1;
    insert into public.transaksi (
      id, tenant_id, tanggal, jenis_txn, jenis, dana, jumlah, keterangan,
      warga_id, jenis_simpanan, bukti, metadata, idempotency_key, created_by, created_at
    ) values (
      'TX-' || replace(gen_random_uuid()::text, '-', ''), p_tenant_id, v_date,
      'PENARIKAN', 'KELUAR', 'SP', (v_target ->> 'jumlah')::numeric,
      'Penarikan Simpanan: ' || coalesce(nullif(v_wd.keterangan, ''), v_label)
        || ' (' || coalesce(v_target ->> 'nama', v_label) || ')',
      v_target ->> 'warga_id', coalesce(nullif(v_target ->> 'jenis_simpanan', ''), 'reguler'), v_proof,
      jsonb_build_object('actor', coalesce(p_actor, '{}'::jsonb), 'withdrawal_id', p_withdrawal_id,
        'posted_via', 'dw_cairkan_penarikan_talangan'),
      'PENARIKAN_WD:' || p_withdrawal_id || ':' || v_idx,
      coalesce(p_actor ->> 'id', ''), clock_timestamp()
    ) returning * into v_row;
    v_txns := v_txns || to_jsonb(v_row);
  end loop;

  update public.funds set saldo = coalesce(saldo, 0) - v_target_total, updated_at = now()
  where tenant_id = p_tenant_id and id = 'SP';

  update public.withdrawals
  set status = 'APPROVED', tanggal_dicairkan = v_date, bukti_admin = v_proof,
      talangan_plan = (
        select jsonb_agg(x || jsonb_build_object('dicairkan', true)) from jsonb_array_elements(v_plan) x
      ),
      updated_at = now()
  where id = p_withdrawal_id and tenant_id = p_tenant_id
  returning * into v_wd;

  return jsonb_build_object('success', true, 'duplicate', false,
    'withdrawal', to_jsonb(v_wd), 'transactions', v_txns);
end;
$$;

-- ── RPC: pelunasan talangan manual oleh admin ──
create or replace function public.dw_lunasi_talangan_sp(
  p_tenant_id text, p_request_id text, p_fund_id text, p_amount numeric,
  p_date date, p_actor jsonb default '{}'::jsonb
)
returns jsonb
language plpgsql security definer
set search_path = pg_catalog, public
as $$
declare
  v_outstanding numeric;
  v_sp_cash numeric;
  v_txns jsonb := '[]'::jsonb;
  v_row public.transaksi%rowtype;
begin
  if nullif(trim(p_tenant_id), '') is null or p_tenant_id in ('default', 'local') then
    raise exception 'Komunitas tidak valid';
  end if;
  if nullif(trim(p_request_id), '') is null or length(p_request_id) > 120 then
    raise exception 'Permintaan pelunasan tidak valid';
  end if;
  if p_amount is null or p_amount <= 0 then
    raise exception 'Nominal pelunasan harus lebih dari nol';
  end if;

  -- Permintaan yang sama dikirim ulang: kembalikan hasil lama.
  if exists (select 1 from public.transaksi where tenant_id = p_tenant_id
             and idempotency_key = 'TALANGAN_SP_BALIK:MANUAL-' || p_request_id || ':' || p_fund_id || ':OUT') then
    select coalesce(jsonb_agg(to_jsonb(t)), '[]'::jsonb) into v_txns from public.transaksi t
    where t.tenant_id = p_tenant_id
      and starts_with(t.idempotency_key, 'TALANGAN_SP_BALIK:MANUAL-' || p_request_id || ':');
    return jsonb_build_object('success', true, 'duplicate', true, 'transactions', v_txns);
  end if;

  perform 1 from public.funds where tenant_id = p_tenant_id and id in ('SP', p_fund_id)
  order by id for update;

  select coalesce(sum(o.sisa), 0) into v_outstanding
  from danawarga_private.talangan_sp_outstanding(p_tenant_id) o where o.fund_id = p_fund_id;
  if v_outstanding <= 0 then
    raise exception 'Tidak ada talangan yang belum kembali ke dompet ini';
  end if;
  if p_amount > v_outstanding then
    raise exception 'Nominal melebihi sisa talangan. Sisa: %', v_outstanding;
  end if;

  v_sp_cash := danawarga_private.talangan_sp_ledger_saldo(p_tenant_id)
    - danawarga_private.talangan_fund_receivable(p_tenant_id, 'SP');
  if p_amount > v_sp_cash then
    raise exception 'Kas SP tidak cukup. Tersedia: %', greatest(v_sp_cash, 0);
  end if;

  for v_row in select * from danawarga_private.talangan_sp_repay(
    p_tenant_id, p_amount, 'MANUAL', 'MANUAL-' || p_request_id, coalesce(p_date, current_date),
    coalesce(p_actor, '{}'::jsonb), p_fund_id
  ) loop
    v_txns := v_txns || to_jsonb(v_row);
  end loop;

  return jsonb_build_object('success', true, 'duplicate', false, 'transactions', v_txns);
end;
$$;

revoke all on function danawarga_private.talangan_fund_receivable(text, text) from public, anon, authenticated;
revoke all on function danawarga_private.talangan_sp_ledger_saldo(text) from public, anon, authenticated;
revoke all on function danawarga_private.talangan_sp_outstanding(text) from public, anon, authenticated;
revoke all on function danawarga_private.talangan_post_pair(text, text, date, text, text, numeric, text, jsonb, jsonb) from public, anon, authenticated;
revoke all on function danawarga_private.talangan_sp_repay(text, numeric, text, text, date, jsonb, text) from public, anon, authenticated;
revoke all on function danawarga_private.talangan_sp_after_angsuran() from public, anon, authenticated;

revoke all on function public.dw_cairkan_penarikan_talangan(text, text, date, text, jsonb) from public;
grant execute on function public.dw_cairkan_penarikan_talangan(text, text, date, text, jsonb) to anon, authenticated;
revoke all on function public.dw_lunasi_talangan_sp(text, text, text, numeric, date, jsonb) from public;
grant execute on function public.dw_lunasi_talangan_sp(text, text, text, numeric, date, jsonb) to anon, authenticated;

commit;

-- Cek cepat setelah dijalankan (hanya membaca):
-- select count(*) from pg_trigger where tgname = 'zz_talangan_sp_after_angsuran';  -- harus 1
-- select count(*) from public.transaksi where metadata ? 'talangan_sp';           -- harus 0 sebelum fitur dipakai
