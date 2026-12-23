-- DANAWARGA 44 — Pencairan penarikan simpanan dalam satu langkah server.
--
-- Yang dipasang:
--   1. Fungsi baru dw_cairkan_penarikan: status penarikan dan transaksi keluar tersimpan
--      BERSAMAAN (penarikan tanpa talangan). Gagal di tengah = tidak ada yang tersimpan.
--      Kirim ulang tidak mencatat dua kali.
--   2. dw_cairkan_penarikan_talangan (SQL 15): saldo warga dicek dari TOTAL rincian,
--      dan rincian harus sama dengan nominal pengajuan. Selebihnya sama persis.
--
-- Yang TIDAK dilakukan:
--   - Tidak mengubah saldo, transaksi, atau penarikan apa pun saat dipasang.
-- Aman dijalankan ulang. Butuh SQL 15.

begin;

-- Berhenti kalau fungsi talangan di database bukan versi yang dikenal.
do $cek$
declare v_md5 text;
begin
  select md5(replace(p.prosrc, chr(13), '')) into v_md5
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public' and p.proname = 'dw_cairkan_penarikan_talangan';
  if v_md5 is null or v_md5 not in ('e2b6a93492587181f35947ab22649e14', '58b3f18329ea3922cf2849290c12af4a') then
    raise exception 'Fungsi talangan berbeda dari yang dikenal (SQL 15). Tidak ada yang diubah.';
  end if;
end;
$cek$;

-- ── 1. Penarikan tanpa talangan ──
create or replace function public.dw_cairkan_penarikan(
  p_tenant_id text, p_withdrawal_id text, p_date date, p_proof text, p_actor jsonb default '{}'::jsonb
)
returns jsonb
language plpgsql security definer
set search_path = pg_catalog, public
as $$
declare
  v_wd public.withdrawals%rowtype;
  v_amount numeric;
  v_targets jsonb;
  v_target jsonb;
  v_target_total numeric := 0;
  v_saldo_warga numeric;
  v_sp_cash numeric;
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

  -- Sudah pernah dicairkan lewat server: kembalikan hasil lama.
  if exists (select 1 from public.transaksi where tenant_id = p_tenant_id
             and starts_with(idempotency_key, 'PENARIKAN_WD:' || p_withdrawal_id || ':')) then
    select coalesce(jsonb_agg(to_jsonb(t) order by t.created_at, t.id), '[]'::jsonb) into v_txns
    from public.transaksi t
    where t.tenant_id = p_tenant_id
      and starts_with(t.idempotency_key, 'PENARIKAN_WD:' || p_withdrawal_id || ':');
    return jsonb_build_object('success', true, 'duplicate', true,
      'withdrawal', to_jsonb(v_wd), 'transactions', v_txns);
  end if;

  if v_wd.status <> 'DISETUJUI' then
    raise exception 'Penarikan belum disetujui atau sudah diproses';
  end if;
  if length(trim(v_proof)) = 0 then
    raise exception 'Wajib upload bukti pencairan';
  end if;

  if jsonb_typeof(v_wd.talangan_plan) = 'array' and jsonb_array_length(v_wd.talangan_plan) > 0 then
    raise exception 'Penarikan ini memakai talangan. Muat ulang data lalu ulangi pencairan.';
  end if;

  -- Kunci dompet SP: dua pencairan bersamaan diproses bergiliran, saldo dibaca setelahnya.
  perform 1 from public.funds where tenant_id = p_tenant_id and id = 'SP' for update;
  if not found then
    raise exception 'Dompet Simpan Pinjam tidak ditemukan';
  end if;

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
    v_target_total := v_target_total + v_amount;
  end loop;

  -- SQL 44: rincian harus sama dengan nominal pengajuan, dan saldo dicek dari TOTAL per warga
  -- (satu warga bisa muncul di beberapa baris rincian).
  if v_target_total <> coalesce(v_wd.jumlah, 0) then
    raise exception 'Rincian penarikan tidak sama dengan nominal pengajuan';
  end if;
  for v_target in
    select jsonb_build_object('warga_id', x ->> 'warga_id', 'nama', max(x ->> 'nama'),
      'jumlah', sum((x ->> 'jumlah')::numeric))
    from jsonb_array_elements(v_targets) x
    group by x ->> 'warga_id'
  loop
    v_amount := (v_target ->> 'jumlah')::numeric;
    select coalesce(sum(case when t.jenis_txn = 'SIMPANAN' and t.jenis = 'MASUK' then t.jumlah
                             when t.jenis_txn = 'PENARIKAN' then -t.jumlah else 0 end), 0)
      into v_saldo_warga
    from public.transaksi t
    where t.tenant_id = p_tenant_id and t.dana = 'SP' and t.warga_id = v_target ->> 'warga_id';
    if v_amount > v_saldo_warga then
      raise exception 'Saldo simpanan % tidak cukup', coalesce(v_target ->> 'nama', 'warga');
    end if;
  end loop;

  -- Kas SP = saldo buku SP dikurangi uang yang sedang dipinjam warga.
  v_sp_cash := greatest(0, danawarga_private.talangan_sp_ledger_saldo(p_tenant_id)
    - danawarga_private.talangan_fund_receivable(p_tenant_id, 'SP'));
  if v_sp_cash < v_target_total then
    raise exception 'Kas SP tidak cukup. Kas SP: %, penarikan: %', v_sp_cash, v_target_total;
  end if;

  v_label := coalesce(nullif(v_wd.nama_penarik, ''), nullif(v_wd.nama, ''), 'warga');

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
        'posted_via', 'dw_cairkan_penarikan'),
      'PENARIKAN_WD:' || p_withdrawal_id || ':' || v_idx,
      coalesce(p_actor ->> 'id', ''), clock_timestamp()
    ) returning * into v_row;
    v_txns := v_txns || to_jsonb(v_row);
  end loop;

  update public.funds set saldo = coalesce(saldo, 0) - v_target_total, updated_at = now()
  where tenant_id = p_tenant_id and id = 'SP';

  update public.withdrawals
  set status = 'APPROVED', tanggal_dicairkan = v_date, bukti_admin = v_proof,
      updated_at = now()
  where id = p_withdrawal_id and tenant_id = p_tenant_id
  returning * into v_wd;

  return jsonb_build_object('success', true, 'duplicate', false,
    'withdrawal', to_jsonb(v_wd), 'transactions', v_txns);
end;
$$;

revoke all on function public.dw_cairkan_penarikan(text, text, date, text, jsonb) from public;
grant execute on function public.dw_cairkan_penarikan(text, text, date, text, jsonb) to anon, authenticated;

-- ── 2. Penarikan dengan talangan (SQL 15 + cek total per warga) ──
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
    v_target_total := v_target_total + v_amount;
  end loop;

  -- SQL 44: rincian harus sama dengan nominal pengajuan, dan saldo dicek dari TOTAL per warga
  -- (satu warga bisa muncul di beberapa baris rincian).
  if v_target_total <> coalesce(v_wd.jumlah, 0) then
    raise exception 'Rincian penarikan tidak sama dengan nominal pengajuan';
  end if;
  for v_target in
    select jsonb_build_object('warga_id', x ->> 'warga_id', 'nama', max(x ->> 'nama'),
      'jumlah', sum((x ->> 'jumlah')::numeric))
    from jsonb_array_elements(v_targets) x
    group by x ->> 'warga_id'
  loop
    v_amount := (v_target ->> 'jumlah')::numeric;
    select coalesce(sum(case when t.jenis_txn = 'SIMPANAN' and t.jenis = 'MASUK' then t.jumlah
                             when t.jenis_txn = 'PENARIKAN' then -t.jumlah else 0 end), 0)
      into v_saldo_warga
    from public.transaksi t
    where t.tenant_id = p_tenant_id and t.dana = 'SP' and t.warga_id = v_target ->> 'warga_id';
    if v_amount > v_saldo_warga then
      raise exception 'Saldo simpanan % tidak cukup', coalesce(v_target ->> 'nama', 'warga');
    end if;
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

revoke all on function public.dw_cairkan_penarikan_talangan(text, text, date, text, jsonb) from public;
grant execute on function public.dw_cairkan_penarikan_talangan(text, text, date, text, jsonb) to anon, authenticated;

notify pgrst, 'reload schema';
commit;

-- Pengecekan. Harapan: fungsi_baru 1, talangan_diperbarui 1, bisa_dipakai true,
-- total saldo dan jumlah transaksi sama dengan sebelumnya.
select
  (select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
     where n.nspname = 'public' and p.proname = 'dw_cairkan_penarikan') as fungsi_baru,
  (select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
     where n.nspname = 'public' and p.proname = 'dw_cairkan_penarikan_talangan' and p.prosrc like '%SQL 44%') as talangan_diperbarui,
  has_function_privilege('anon', 'public.dw_cairkan_penarikan(text, text, date, text, jsonb)', 'execute') as bisa_dipakai,
  (select sum(saldo) from public.funds) as total_saldo_semua_dana,
  (select count(*) from public.transaksi) as jumlah_transaksi;
