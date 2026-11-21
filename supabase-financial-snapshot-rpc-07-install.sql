-- DANAWARGA financial snapshot RPC - read-only installation.
-- STATUS: BELUM DIJALANKAN KE SUPABASE.
-- Fungsi ini hanya membaca data dan tidak mengubah tabel, saldo, atau transaksi.

begin;

create or replace function public.get_financial_snapshot(p_tenant_id text)
returns jsonb
language plpgsql
stable
security invoker
set search_path = public
as $$
declare
  v_result jsonb;
begin
  if nullif(trim(p_tenant_id), '') is null or p_tenant_id in ('default', 'local') then
    raise exception 'Komunitas tidak valid';
  end if;

  with
  cfg as (
    select
      coalesce(s.sp_aktif, true) as sp_aktif,
      coalesce(s.jenis_iuran, '[]'::jsonb) as jenis_iuran
    from (select 1) seed
    left join public.settings s on s.tenant_id = p_tenant_id
    limit 1
  ),
  settings_funds as (
    select
      item->>'fund_id' as fund_id,
      nullif(item->>'arisan_id', '') as arisan_id,
      coalesce((item->>'is_arisan')::boolean, false) as is_arisan
    from cfg
    cross join lateral jsonb_array_elements(cfg.jenis_iuran) item
    where nullif(item->>'fund_id', '') is not null
  ),
  txn_by_fund as (
    select t.dana as fund_id, count(*)::bigint as transaction_count
    from public.transaksi t
    where t.tenant_id = p_tenant_id and t.dana is not null
    group by t.dana
  ),
  sp_ledger as (
    select
      count(*)::bigint as transaction_count,
      coalesce(sum(case when t.jenis = 'KELUAR' then -t.jumlah else t.jumlah end), 0) as saldo
    from public.transaksi t
    where t.tenant_id = p_tenant_id
      and t.dana = 'SP'
      and t.jenis_txn <> 'ANGSURAN'
      and not (
        t.jenis_txn = 'PENGELUARAN'
        and lower(coalesce(t.keterangan, '')) like '%pencairan pinjaman%'
      )
  ),
  fund_base as (
    select
      f.*,
      lower(regexp_replace(trim(coalesce(f.nama, '')), '\s+', ' ', 'g')) as normalized_name,
      case
        when f.id = 'SP' and sl.transaction_count > 0 then sl.saldo
        else coalesce(f.saldo, 0)
      end as effective_saldo,
      coalesce(tbf.transaction_count, 0) as transaction_count,
      exists (select 1 from settings_funds sf where sf.fund_id = f.id) as used_in_settings,
      exists (
        select 1 from public.arisan a
        where a.tenant_id = p_tenant_id
          and (
            a.fund_id = f.id
            or f.id = concat('FUND-', a.id)
            or (f.arisan_id is not null and a.id = f.arisan_id)
            or exists (
              select 1 from settings_funds sf
              where sf.fund_id = f.id and sf.arisan_id = a.id
            )
          )
      ) as linked_to_active_arisan,
      (
        coalesce(f.is_arisan, false)
        or f.id like 'FUND-%'
        or lower(trim(coalesce(f.nama, ''))) = 'arisan'
        or lower(trim(coalesce(f.nama, ''))) like 'arisan %'
        or lower(trim(coalesce(f.nama, ''))) = 'dana arisan'
        or lower(trim(coalesce(f.nama, ''))) like 'dana arisan %'
        or exists (
          select 1 from settings_funds sf
          where sf.fund_id = f.id and (sf.is_arisan or sf.arisan_id is not null)
        )
      ) as is_arisan_like
    from public.funds f
    cross join sp_ledger sl
    left join txn_by_fund tbf on tbf.fund_id = f.id
    where f.tenant_id = p_tenant_id
  ),
  effective_funds as (
    select fb.*
    from fund_base fb
    where not (
      lower(trim(coalesce(fb.nama, ''))) like 'arsip -%'
      and not fb.used_in_settings
    )
    and not (
      fb.is_arisan_like
      and round(abs(fb.effective_saldo)) = 0
      and fb.transaction_count = 0
      and not fb.linked_to_active_arisan
    )
    and not (
      not fb.used_in_settings
      and fb.transaction_count = 0
      and exists (
        select 1
        from fund_base peer
        where peer.id <> fb.id
          and peer.normalized_name = fb.normalized_name
          and (peer.used_in_settings or peer.transaction_count > 0)
      )
    )
  ),
  active_loans as (
    select l.*
    from public.loans l
    where l.tenant_id = p_tenant_id
      and l.status in ('AKTIF', 'TERLAMBAT', 'DISETUJUI')
  ),
  loan_weights as (
    select
      l.id as loan_id,
      f.id as fund_id,
      coalesce(l.sisa, 0) as sisa,
      coalesce((l.proporsi->>f.id)::numeric, 0) as weight
    from active_loans l
    cross join effective_funds f
  ),
  loan_weight_totals as (
    select loan_id, sum(weight) as total_weight
    from loan_weights
    group by loan_id
  ),
  piutang_by_fund as (
    select
      lw.fund_id,
      coalesce(sum(
        case
          when lwt.total_weight > 0 then lw.sisa * lw.weight / lwt.total_weight
          when lw.fund_id = 'SP' then lw.sisa
          else 0
        end
      ), 0) as piutang
    from loan_weights lw
    join loan_weight_totals lwt on lwt.loan_id = lw.loan_id
    group by lw.fund_id
  ),
  short_term_savings_by_warga as (
    select t.warga_id, sum(t.jumlah) as total_masuk
    from public.transaksi t
    where t.tenant_id = p_tenant_id
      and t.dana = 'SP'
      and t.jenis_txn = 'SIMPANAN'
      and t.jenis_simpanan = 'jangka_pendek'
      and t.warga_id is not null
    group by t.warga_id
  ),
  approved_withdrawals_by_warga as (
    select w.warga_id, sum(w.jumlah) as total_tarik
    from public.withdrawals w
    where w.tenant_id = p_tenant_id
      and w.status = 'APPROVED'
      and w.warga_id is not null
    group by w.warga_id
  ),
  reservation as (
    select case when cfg.sp_aktif then coalesce(sum(greatest(
      0,
      st.total_masuk - coalesce(aw.total_tarik, 0)
    )), 0) else 0 end as reservasi_jangka_pendek
    from cfg
    left join short_term_savings_by_warga st on true
    left join approved_withdrawals_by_warga aw on aw.warga_id = st.warga_id
    group by cfg.sp_aktif
  ),
  fund_metrics as (
    select
      f.id,
      f.nama,
      f.effective_saldo as saldo,
      coalesce(pbf.piutang, 0) as piutang,
      case
        when f.bisa_dipinjam is not false and f.id not like 'FUND-%'
          then coalesce(f.persen_cadangan, 0) / 100 * f.effective_saldo
        else f.effective_saldo
      end as target_cadangan,
      f.bisa_dipinjam is not false and f.id not like 'FUND-%' as bisa_dipinjam
    from effective_funds f
    left join piutang_by_fund pbf on pbf.fund_id = f.id
  ),
  fund_metrics_final as (
    select
      fm.*,
      least(
        greatest(0, fm.target_cadangan),
        greatest(0, fm.saldo - fm.piutang)
      ) as cadangan,
      case when fm.bisa_dipinjam then greatest(
        0,
        fm.saldo - fm.piutang - least(
          greatest(0, fm.target_cadangan),
          greatest(0, fm.saldo - fm.piutang)
        )
          - case when fm.id = 'SP' then r.reservasi_jangka_pendek else 0 end
      ) else 0 end as batas_pinjaman
    from fund_metrics fm
    cross join reservation r
  ),
  totals as (
    select
      coalesce(sum(fm.saldo), 0) as total_kas,
      coalesce(sum(fm.cadangan), 0) as total_cadangan,
      coalesce(sum(case when fm.bisa_dipinjam then fm.saldo - fm.target_cadangan else 0 end), 0) as pool_saldo,
      coalesce(sum(fm.batas_pinjaman), 0) as dana_tersedia
    from fund_metrics_final fm
  ),
  loan_totals as (
    select coalesce(sum(l.sisa), 0) as total_piutang, count(*)::integer as jumlah_peminjam
    from active_loans l
  ),
  ledger_stats as (
    select
      count(*)::bigint as transaction_count,
      min(t.tanggal) as oldest_transaction_date,
      max(t.tanggal) as newest_transaction_date
    from public.transaksi t
    where t.tenant_id = p_tenant_id
  )
  select jsonb_build_object(
    'schema_version', 1,
    'tenant_id', p_tenant_id,
    'generated_at', now(),
    'ledger', jsonb_build_object(
      'transaction_count', ls.transaction_count,
      'oldest_transaction_date', ls.oldest_transaction_date,
      'newest_transaction_date', ls.newest_transaction_date
    ),
    'financial', jsonb_build_object(
      'total_kas', totals.total_kas,
      'total_piutang', lt.total_piutang,
      'kas_efektif', totals.total_kas - lt.total_piutang,
      'total_cadangan', totals.total_cadangan,
      'dana_tersedia', case when cfg.sp_aktif then totals.dana_tersedia else 0 end,
      'reservasi_simpanan_jangka_pendek', r.reservasi_jangka_pendek,
      'pool_saldo', totals.pool_saldo,
      'jumlah_peminjam', lt.jumlah_peminjam
    ),
    'funds', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', fm.id,
        'nama', fm.nama,
        'saldo', fm.saldo,
        'piutang', fm.piutang,
        'cadangan', fm.cadangan,
        'batas_pinjaman', fm.batas_pinjaman
      ) order by fm.nama, fm.id)
      from fund_metrics_final fm
    ), '[]'::jsonb)
  ) into v_result
  from cfg
  cross join reservation r
  cross join totals
  cross join loan_totals lt
  cross join ledger_stats ls;

  return v_result;
end;
$$;

revoke all on function public.get_financial_snapshot(text) from public;
grant execute on function public.get_financial_snapshot(text) to anon, authenticated;

commit;

-- Verifikasi read-only setelah instalasi:
-- select public.get_financial_snapshot('mp5qe6rt1c1k');
--
-- Rollback fungsi (tidak mengubah data):
-- drop function if exists public.get_financial_snapshot(text);
