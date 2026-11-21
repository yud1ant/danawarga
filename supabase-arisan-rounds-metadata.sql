-- DanaWarga - Arisan rounds and metadata support
-- Jalankan di Supabase SQL Editor sebelum deploy fitur putaran arisan.
-- Tujuan:
-- 1. Menyimpan current_round, fund_id, jenis_iuran_id, participants, dan history pada tabel arisan.
-- 2. Menyimpan metadata arisan pada transaksi iuran arisan.
-- 3. Backfill ringan data lama agar aman dipakai untuk putaran 1.

begin;

-- ---------------------------------------------------------------------------
-- 1. Kolom tambahan untuk grup/putaran arisan
-- ---------------------------------------------------------------------------

alter table public.arisan
  add column if not exists current_round integer default 1,
  add column if not exists winners_per_draw integer default 1,
  add column if not exists fund_id text,
  add column if not exists jenis_iuran_id text,
  add column if not exists participants jsonb default '[]'::jsonb,
  add column if not exists history jsonb default '[]'::jsonb,
  add column if not exists round_started_at timestamptz,
  add column if not exists updated_at timestamptz default now();

update public.arisan
set
  current_round = coalesce(nullif(current_round, 0), 1),
  winners_per_draw = coalesce(nullif(winners_per_draw, 0), 1),
  fund_id = coalesce(nullif(fund_id, ''), 'FUND-' || id),
  jenis_iuran_id = coalesce(nullif(jenis_iuran_id, ''), 'IURAN-' || id),
  participants = coalesce(participants, '[]'::jsonb),
  history = coalesce(history, '[]'::jsonb),
  updated_at = coalesce(updated_at, now());

-- Pastikan item history lama minimal punya round_no dan source.
update public.arisan a
set history = normalized.history
from (
  select
    id,
    coalesce(
      jsonb_agg(
        case
          when jsonb_typeof(item) = 'object' then
            item
            || jsonb_build_object(
              'round_no', coalesce(nullif(item->>'round_no', '')::integer, 1),
              'source', coalesce(nullif(item->>'source', ''), 'draw')
            )
          else item
        end
        order by ord
      ),
      '[]'::jsonb
    ) as history
  from public.arisan
  left join lateral jsonb_array_elements(coalesce(history, '[]'::jsonb)) with ordinality as h(item, ord) on true
  group by id
) normalized
where a.id = normalized.id;

-- ---------------------------------------------------------------------------
-- 2. Kolom metadata pada transaksi
-- ---------------------------------------------------------------------------

alter table public.transaksi
  add column if not exists arisan_id text,
  add column if not exists round_no integer,
  add column if not exists metadata jsonb;

create index if not exists idx_transaksi_arisan_round
  on public.transaksi (tenant_id, arisan_id, round_no, warga_id, bulan);

create index if not exists idx_transaksi_metadata_arisan
  on public.transaksi using gin (metadata);

-- Backfill transaksi arisan lama berdasarkan dompet FUND-{arisan_id}.
update public.transaksi t
set
  arisan_id = a.id,
  round_no = coalesce(t.round_no, a.current_round, 1),
  metadata = coalesce(t.metadata, '{}'::jsonb)
    || jsonb_build_object(
      'arisan',
      jsonb_build_object(
        'arisan_id', a.id,
        'arisan_nama', a.nama,
        'round_no', coalesce(t.round_no, a.current_round, 1),
        'fund_id', coalesce(a.fund_id, 'FUND-' || a.id),
        'jenis_iuran_id', coalesce(a.jenis_iuran_id, 'IURAN-' || a.id)
      )
    )
from public.arisan a
where t.tenant_id = a.tenant_id
  and t.dana = coalesce(a.fund_id, 'FUND-' || a.id)
  and t.jenis_txn = 'IURAN'
  and t.arisan_id is null;

-- ---------------------------------------------------------------------------
-- 3. Index bantu untuk transfer report JSON items
-- ---------------------------------------------------------------------------

create index if not exists idx_transfer_reports_items_gin
  on public.transfer_reports using gin (items);

-- ---------------------------------------------------------------------------
-- 4. Verifikasi cepat
-- ---------------------------------------------------------------------------

select
  'arisan_columns_ready' as check_name,
  count(*) as total_arisan,
  count(*) filter (where current_round is not null and fund_id is not null and jenis_iuran_id is not null) as ready_count
from public.arisan;

select
  'transaksi_arisan_metadata' as check_name,
  count(*) as total_transaksi_arisan
from public.transaksi
where arisan_id is not null;

commit;
