// Mengabari Bing dan mesin pencari lain peserta IndexNow (Google tidak ikut) tentang halaman yang baru atau berubah.
// Dipanggil pasang-firebase.mjs sesudah rilis tampil. Halaman dianggap berubah kalau <lastmod> di sitemap berubah,
// jadi dateModified di src/seo harus ikut diperbarui saat isi artikel berubah.
// Kirim manual: node scripts/indexnow.mjs /alamat-halaman/ [/alamat-lain/]
import { pathToFileURL } from 'node:url';

export const HOST = 'danawarga.id';
// Bukan rahasia: IndexNow mewajibkan kunci ini terbuka di https://danawarga.id/<kunci>.txt
export const KUNCI = 'db632c7098859abeda5b7888d13b715c';
const TUJUAN = 'https://api.indexnow.org/indexnow';

export function bacaSitemap(xml) {
  return new Map([...String(xml).matchAll(/<url>\s*<loc>([^<]+)<\/loc>\s*<lastmod>([^<]+)<\/lastmod>/g)].map((m) => [m[1], m[2]]));
}

export async function sitemapLive(ambil = fetch) {
  try {
    const r = await ambil(`https://${HOST}/sitemap.xml?${Date.now()}`, { signal: AbortSignal.timeout(10000) });
    return r.ok ? await r.text() : '';
  } catch { return ''; }
}

// Sitemap lama kosong = tidak ada pembanding, jadi tidak mengirim apa pun (bukan mengirim semuanya).
export function halamanBerubah(xmlLama, xmlBaru) {
  const lama = bacaSitemap(xmlLama);
  if (!lama.size) return [];
  return [...bacaSitemap(xmlBaru)].filter(([url, tgl]) => lama.get(url) !== tgl).map(([url]) => url);
}

// Hanya halaman publik. Link warga (bukti, tamu, undangan) dan halaman masuk tidak pernah dikirim.
export function bolehDikirim(url) {
  const u = URL.parse(url);
  return u?.origin === `https://${HOST}` && !u.search && !u.hash && !/^\/(bukti|tamu|join|login)(\/|$)/.test(u.pathname);
}

// Tidak pernah melempar galat: pemasangan yang sudah berhasil tidak boleh dianggap gagal karena ini.
export async function kirimIndexNow(urls, ambil = fetch) {
  const urlList = [...new Set(urls)].filter(bolehDikirim);
  if (!urlList.length) return 'IndexNow: tidak ada halaman baru atau berubah.';
  try {
    const r = await ambil(TUJUAN, {
      method: 'POST',
      headers: { 'content-type': 'application/json; charset=utf-8' },
      body: JSON.stringify({ host: HOST, key: KUNCI, urlList }),
      signal: AbortSignal.timeout(15000),
    });
    return r.ok
      ? `IndexNow: ${urlList.length} halaman dikirim (${r.status}).\n${urlList.join('\n')}`
      : `IndexNow: DITOLAK ${r.status}, ${urlList.length} halaman belum terkirim.`;
  } catch (e) {
    return `IndexNow: gagal menghubungi (${e.message}), ${urlList.length} halaman belum terkirim.`;
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  // Git Bash mengubah "/alamat/" menjadi path Windows, jadi garis miring depan boleh tidak ditulis.
  const urls = process.argv.slice(2).map((a) => new URL(a, `https://${HOST}/`).href);
  if (!urls.length) throw new Error('Tulis alamat halamannya: node scripts/indexnow.mjs alamat-halaman/');
  console.log(await kirimIndexNow(urls));
}
