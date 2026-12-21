// Tes SQL 29: saklar wajib kartu di app_min_version. PGlite, tanpa Supabase.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';

const source = file => readFileSync(new URL(`../supabase/sql/${file}`, import.meta.url), 'utf8');
const db = new PGlite();
let passed = 0;
const eq = (a, b, msg) => { assert.deepEqual(a, b, msg); passed++; };
const one = async (sql) => (await db.query(sql)).rows[0];

// Bentuk tabel sama dengan SQL 19.
await db.exec(`
  CREATE ROLE anon; CREATE ROLE authenticated;
  CREATE TABLE public.app_min_version (
    id integer PRIMARY KEY DEFAULT 1 CHECK (id = 1),
    min_build text NOT NULL DEFAULT '',
    pesan text NOT NULL DEFAULT 'x',
    updated_at timestamptz NOT NULL DEFAULT now()
  );
  INSERT INTO public.app_min_version (id, min_build) VALUES (1, '20261219151057014');
  GRANT SELECT ON public.app_min_version TO anon, authenticated;
`);

// Sebelum pasang: file cek tetap bisa dijalankan (kolom belum ada).
let c = await one(source('supabase-wajib-kartu-29-check.sql'));
eq([c.ada_kolom, c.wajib_kartu ?? null], [false, null], 'cek sebelum pasang');

await db.exec(source('supabase-wajib-kartu-29-install.sql'));
await db.exec(source('supabase-wajib-kartu-29-install.sql'));
c = await one(source('supabase-wajib-kartu-29-check.sql'));
eq([c.ada_kolom, c.wajib_kartu, c.min_build], [true, false, '20261219151057014'], 'bawaan mati, versi minimal tidak berubah');

// anon hanya boleh baca.
eq((await one(`SELECT has_table_privilege('anon','public.app_min_version','SELECT') s,
  has_table_privilege('anon','public.app_min_version','UPDATE') u`)), { s: true, u: false }, 'anon baca saja');

// Menyalakan & mematikan seperti petunjuk.
await db.exec(`UPDATE public.app_min_version SET min_build = '20261221999999999', wajib_kartu = true WHERE id = 1`);
eq((await one(`SELECT wajib_kartu FROM public.app_min_version`)).wajib_kartu, true);
await db.exec(`UPDATE public.app_min_version SET wajib_kartu = false WHERE id = 1`);
eq((await one(`SELECT wajib_kartu FROM public.app_min_version`)).wajib_kartu, false);

// Rollback membuang kolom, baris tetap.
await db.exec(source('supabase-wajib-kartu-29-rollback.sql'));
c = await one(source('supabase-wajib-kartu-29-check.sql'));
eq([c.ada_kolom, c.min_build], [false, '20261221999999999'], 'rollback buang kolom saja');

console.log(`[test-wajib-kartu-sql] lolos ${passed} cek, gagal=0`);
