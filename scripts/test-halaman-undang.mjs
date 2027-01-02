// Halaman Undang: pesan yang dilihat sama dengan yang dikirim, dan sebutan anggotanya ikut pengaturan.
import assert from 'node:assert/strict';
import { createElement as h } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createServer } from 'vite';

const simpanan = new Map();
globalThis.localStorage = globalThis.sessionStorage = { getItem: k => simpanan.get(k) ?? null, setItem: (k, v) => simpanan.set(k, v), removeItem: k => simpanan.delete(k) };
const vite = await createServer({ configFile: false, logLevel: 'error', server: { middlewareMode: true, hmr: false, ws: false }, appType: 'custom', esbuild: { jsx: 'automatic' } });
try {
  const S = (await vite.ssrLoadModule('/src/store/appStore.js')).default.getInitialState(), A = (await vite.ssrLoadModule('/src/store/authStore.js')).default.getInitialState();
  const { default: Undang } = await vite.ssrLoadModule('/src/pages/InvitePage.jsx');
  const { buildInvite } = await vite.ssrLoadModule('/src/lib/inviteLink.js');
  const teks = s => s.replace(/<[^>]+>/g, '').replace(/&amp;/g, '&');
  A.user = { id: 'w1', nama: 'Ahmad' }; S.activeCommunityId = 'rt-uji';
  const cek = (settings, sebutan) => {
    S.settings = settings;
    globalThis.window = { location: { origin: 'https://danawarga.id' } };
    const { joinUrl, whatsappText } = buildInvite({ user: A.user, settings, tenantId: 'rt-uji' });
    const s = renderToStaticMarkup(h(Undang));
    delete globalThis.window;
    assert.equal(teks(s.match(/undang-pesan">([\s\S]*?)<\/p>/)[1]), whatsappText.replaceAll('*', ''));
    assert.ok(s.includes(`https://wa.me/?text=${encodeURIComponent(whatsappText)}`.replaceAll("'", '&#x27;')), 'yang dikirim teks asli');
    assert.ok(s.includes('<b>Ahmad</b>') && teks(s).includes(joinUrl));
    assert.ok(s.includes(`<h1>Undang ${sebutan}</h1>`) && s.includes(`lalu ${sebutan.toLowerCase()} mendaftar`), sebutan);
    assert.equal((s.match(/hd-buat/g) || []).length, 1); assert.match(s, /Salin link saja/);
  };
  cek({ nama_komunitas: 'RT 08' }, 'Warga');
  cek({ nama_komunitas: 'Al Uji', jenis_komunitas: 'Masjid', sebutan_anggota: 'Jamaah' }, 'Jamaah');
  console.log('OK test-halaman-undang');
} catch (e) { console.error(e); process.exitCode = 1; } finally { await vite.close(); }
process.exit();
