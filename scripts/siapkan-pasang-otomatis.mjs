// Menyalakan pemasangan otomatis dari GitHub, DIJALANKAN PEMILIK (membuat akun layanan, izin, dan pemicu). Aman diulang.
//   node scripts/siapkan-pasang-otomatis.mjs
// Syarat: repo yud1ant/danawarga sudah dihubungkan di Cloud Build proyek danawarga-id, dan .env.local ada di folder ini.
// Akun layanan `danawarga-pasang` hanya boleh merilis Firebase Hosting dan menulis log.
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

const PROYEK = 'danawarga-id';
const PEMASANG = `danawarga-pasang@${PROYEK}.iam.gserviceaccount.com`;
const NILAI = ['SUPABASE_URL', 'SUPABASE_ANON_KEY', 'CLOUDINARY_CLOUD_NAME', 'CLOUDINARY_UPLOAD_PRESET'];

function berhenti(pesan) {
  console.error(`\n${pesan}`);
  process.exit(1);
}

// Nilai publik (ikut terkirim ke browser). Dibaca dari .env.local supaya tidak tertulis di repo dan tidak perlu diketik.
if (!existsSync('.env.local')) berhenti('.env.local tidak ada di folder ini. Jalankan dari folder utama Danawarga.');
const env = Object.fromEntries(readFileSync('.env.local', 'utf8').split(/\r?\n/)
  .map((baris) => baris.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)$/)).filter(Boolean)
  .map(([, nama, isi]) => [nama, isi.trim().replace(/^(["'])(.*)\1$/, '$2')]));
const kosong = NILAI.filter((n) => !env[`VITE_${n}`]);
if (kosong.length) berhenti(`Belum terisi di .env.local: ${kosong.map((n) => `VITE_${n}`).join(', ')}`);
const mati = Object.keys(env).filter((n) => /_ENABLED$/.test(n) && env[n].toLowerCase() === 'false');
if (mati.length) berhenti(`Saklar dimatikan di .env.local tetapi belum didukung pemasangan otomatis: ${mati.join(', ')}`);

const gcloud = [path.join(process.env.LOCALAPPDATA ?? '', 'Google/Cloud SDK/google-cloud-sdk/bin/gcloud.cmd')].find(existsSync) ?? 'gcloud';
function g(args, { boleh = false } = {}) {
  const r = spawnSync(`"${gcloud}" ${args} --project ${PROYEK} --quiet`, { shell: true, encoding: 'utf8' });
  if (r.status !== 0 && !boleh) berhenti(`Gagal: gcloud ${args}\n${r.stderr.slice(-800)}`);
  return { ok: r.status === 0, out: r.stdout.trim() };
}

console.log('1/4 layanan Google');
g('services enable cloudbuild.googleapis.com iam.googleapis.com');

console.log('2/4 akun layanan pemasang');
if (!g(`iam service-accounts describe ${PEMASANG}`, { boleh: true }).ok) {
  g('iam service-accounts create danawarga-pasang --display-name="Pemasang Danawarga (Cloud Build)"');
}

console.log('3/4 izin terbatas');
const izin = 'firebasehosting.sites.get,firebasehosting.sites.update';
if (!g('iam roles describe danawargaPasang', { boleh: true }).ok) {
  g(`iam roles create danawargaPasang --title="Rilis Danawarga" --permissions=${izin}`);
}
for (const peran of [`projects/${PROYEK}/roles/danawargaPasang`, 'roles/logging.logWriter']) {
  const perintah = `projects add-iam-policy-binding ${PROYEK} --member serviceAccount:${PEMASANG} --role ${peran} --condition=None`;
  // Akun yang baru dibuat butuh beberapa detik sebelum dikenali.
  for (let i = 0; i < 6 && !g(perintah, { boleh: i < 5 }).ok; i++) await new Promise((ok) => setTimeout(ok, 5000));
}

console.log('4/4 pemicu push ke live');
const pemicu = {
  name: 'pasang-danawarga',
  description: 'Push ke live -> pasang ke danawarga.id',
  filename: 'cloudbuild.yaml',
  github: { owner: 'yud1ant', name: 'danawarga', push: { branch: '^live$' } },
  substitutions: Object.fromEntries(NILAI.map((n) => [`_${n}`, env[`VITE_${n}`]])),
  serviceAccount: `projects/${PROYEK}/serviceAccounts/${PEMASANG}`,
};
const kepala = {
  authorization: `Bearer ${g('auth print-access-token').out}`, 'x-goog-user-project': PROYEK, 'content-type': 'application/json',
};
const api = `https://cloudbuild.googleapis.com/v1/projects/${PROYEK}/triggers`;
const daftar = await fetch(api, { headers: kepala });
if (!daftar.ok) berhenti(`Daftar pemicu belum bisa dibaca (${daftar.status}): ${(await daftar.json()).error?.message}\nTunggu 1-2 menit lalu ulangi.`);
const lama = ((await daftar.json()).triggers ?? []).find((t) => t.name === pemicu.name);
const r = await fetch(lama ? `${api}/${lama.id}` : api, { method: lama ? 'PATCH' : 'POST', headers: kepala, body: JSON.stringify(pemicu) });
if (!r.ok) {
  berhenti(`Pemicu belum bisa dibuat (${r.status}): ${(await r.json()).error?.message}\n`
    + 'Pastikan repo yud1ant/danawarga sudah dihubungkan di Cloud Build, lalu ulangi perintah ini.');
}
console.log('Selesai. Push berikutnya ke branch live akan terpasang otomatis ke danawarga.id.');
