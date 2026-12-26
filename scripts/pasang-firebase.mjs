// Memasang folder dist ke Firebase Hosting tanpa firebase-tools. Di komputer memakai login gcloud yang aktif;
// di Cloud Build (cloudbuild.yaml) memakai akun layanan pemasang.
// Aturan halaman, header, dan masa simpan dibaca dari firebase.json.
//   npm run build
//   node scripts/pasang-firebase.mjs <id-proyek> [id-situs]
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { gzipSync } from 'node:zlib';
import { halamanBerubah, kirimIndexNow, sitemapLive } from './indexnow.mjs';

const [PROYEK, SITUS = PROYEK] = process.argv.slice(2);
if (!PROYEK) throw new Error('Tulis id proyek: node scripts/pasang-firebase.mjs <id-proyek> [id-situs]');
if (PROYEK === 'devkon-511316') throw new Error('devkon-511316 adalah proyek WebPajak, bukan Danawarga.');

const { hosting } = JSON.parse(readFileSync('firebase.json', 'utf8'));
const DIST = hosting.public;
const TIDAK_IKUT = new Set(hosting.ignore);

const berkas = readdirSync(DIST, { recursive: true, withFileTypes: true })
  .filter((f) => f.isFile() && !f.name.startsWith('.') && !TIDAK_IKUT.has(f.name))
  .map((f) => path.join(f.parentPath, f.name));

// Pernah terjadi (22 Des 2026): build tanpa variabel VITE_* tetap terpasang dan mematikan fitur.
const kode = berkas.filter((f) => f.endsWith('.js')).map((f) => readFileSync(f, 'utf8')).join('\n');
const supabase = kode.match(/https:\/\/[a-z0-9]+\.supabase\.co/)?.[0];
if (!supabase) throw new Error('dist tidak memuat alamat Supabase. Periksa .env.local lalu build ulang.');
if (!kode.includes('api.cloudinary.com')) throw new Error('dist tidak memuat pengaturan Cloudinary. Periksa .env.local lalu build ulang.');
const kunci = kode.match(/eyJ[\w-]+\.[\w-]+\.[\w-]+|sb_publishable_[\w-]+/)?.[0];
const cekKunci = kunci && await fetch(`${supabase}/auth/v1/settings`, { headers: { apikey: kunci } });
if (!cekKunci?.ok) throw new Error(`Kunci publik Supabase di dist ditolak (${cekKunci?.status ?? 'kosong'}). Periksa VITE_SUPABASE_ANON_KEY lalu build ulang.`);

const gcloud = [path.join(process.env.LOCALAPPDATA ?? '', 'Google/Cloud SDK/google-cloud-sdk/bin/gcloud.cmd')].find(existsSync);
const token = gcloud
  ? spawnSync(`"${gcloud}" auth print-access-token`, { shell: true, encoding: 'utf8' }).stdout.trim()
  : (await (await fetch('http://metadata.google.internal/computeMetadata/v1/instance/service-accounts/default/token', { headers: { 'metadata-flavor': 'Google' } })).json()).access_token;
if (!token) throw new Error('Belum login gcloud.');
const kepala = { authorization: `Bearer ${token}`, ...(gcloud ? { 'x-goog-user-project': PROYEK } : {}) };

async function api(method, jalur, body) {
  const r = await fetch(`https://firebasehosting.googleapis.com/v1beta1/${jalur}`, {
    method, headers: { ...kepala, 'content-type': 'application/json' }, body: body && JSON.stringify(body),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(`${method} ${jalur}: ${r.status} ${j.error?.message ?? ''}`);
  return j;
}

const versi = await api('POST', `sites/${SITUS}/versions`, {
  config: {
    rewrites: hosting.rewrites.map((a) => ({ glob: a.source, path: a.destination })),
    headers: hosting.headers.map((a) => ({
      glob: a.source, headers: Object.fromEntries(a.headers.map((h) => [h.key, h.value])),
    })),
  },
});

const isi = new Map();
const files = {};
for (const f of berkas) {
  const gz = gzipSync(readFileSync(f), { level: 9 });
  const hash = createHash('sha256').update(gz).digest('hex');
  isi.set(hash, gz);
  files[`/${path.relative(DIST, f).replaceAll('\\', '/')}`] = hash;
}
const { uploadUrl, uploadRequiredHashes = [] } = await api('POST', `${versi.name}:populateFiles`, { files });
const antre = [...uploadRequiredHashes];
await Promise.all(Array.from({ length: 8 }, async () => {
  while (antre.length) {
    const hash = antre.pop();
    const r = await fetch(`${uploadUrl}/${hash}`, {
      method: 'POST', headers: { ...kepala, 'content-type': 'application/octet-stream' }, body: isi.get(hash),
    });
    if (!r.ok) throw new Error(`Unggah gagal: ${r.status} ${await r.text()}`);
  }
}));
await api('PATCH', `${versi.name}?update_mask=status`, { status: 'FINALIZED' });
const sitemapLama = SITUS === 'danawarga-id' ? await sitemapLive() : '';
await api('POST', `sites/${SITUS}/releases?versionName=${versi.name}`, {});

const { build } = JSON.parse(readFileSync(path.join(DIST, 'version.json'), 'utf8'));
let tampil;
for (let i = 0; i < 12 && tampil !== build; i++) {
  if (i) await new Promise((r) => setTimeout(r, 5000));
  tampil = (await fetch(`https://${SITUS}.web.app/version.json?${Date.now()}`).then((r) => r.json()).catch(() => ({}))).build;
}
if (tampil !== build) throw new Error(`Rilis dibuat, tetapi https://${SITUS}.web.app masih menampilkan build ${tampil}.`);
console.log(`Terpasang ${Object.keys(files).length} berkas (${uploadRequiredHashes.length} baru), build ${build}: https://${SITUS}.web.app`);
if (SITUS === 'danawarga-id') console.log(await kirimIndexNow(halamanBerubah(sitemapLama, readFileSync(path.join(DIST, 'sitemap.xml'), 'utf8'))));
